/**
 * Calendario background service worker (Manifest V3).
 *
 * Keeps the toolbar icon badge in sync with the signed-in user's Google
 * Calendar: shows "NOW" while an event is in progress, otherwise shows the
 * start time (HH:MM) of the next event happening today. The badge is cleared
 * when the user is signed out or has no more events left today.
 *
 * Two mechanisms keep the badge fresh:
 *  1. A 1-minute poll alarm (`BADGE_ALARM_NAME`) that re-fetches events from
 *     the Calendar API, catching edits made outside the extension (e.g.
 *     directly in Google Calendar).
 *  2. A precise one-shot "transition" alarm (`TRANSITION_ALARM_NAME`) set to
 *     fire exactly when the current NOW-event ends or the next event starts,
 *     so that swap doesn't have to wait for the next poll tick.
 * The popup also calls `chrome.runtime.sendMessage` with its freshly fetched
 * events right after it loads them, so edits are reflected the moment the
 * user reopens the extension instead of waiting on either alarm.
 *
 * This file intentionally avoids any bundler/import syntax so it can be
 * shipped to `dist/` as-is and registered directly as a classic service
 * worker in manifest.json.
 */

const ACCESS_TOKEN_KEY = "google_access_token";
const ENABLED_CALENDAR_IDS_KEY = "enabled_calendar_ids";
const OUTLOOK_ACCESS_TOKEN_KEY = "outlook_access_token";
const OUTLOOK_REFRESH_TOKEN_KEY = "outlook_refresh_token";
const OUTLOOK_TOKEN_EXPIRES_AT_KEY = "outlook_token_expires_at";
const OUTLOOK_ENABLED_CALENDAR_IDS_KEY = "outlook_enabled_calendar_ids";
const TIME_FORMAT_KEY = "time_format"; // "12" | "24" — mirrors src/utils/timeFormat.js
const OUTLOOK_AUTHORIZE_ENDPOINT =
  "https://login.microsoftonline.com/common/oauth2/v2.0/authorize";
const OUTLOOK_TOKEN_ENDPOINT =
  "https://login.microsoftonline.com/common/oauth2/v2.0/token";
const OUTLOOK_SCOPES =
  "openid profile email offline_access User.Read Calendars.ReadWrite";
const BADGE_ALARM_NAME = "calendario-badge-refresh";
const TRANSITION_ALARM_NAME = "calendario-badge-transition";
const BADGE_BG_COLOR = "#524cfc"; // matches the Calendario icon's blue-violet face
const BADGE_TEXT_COLOR = "#ffffff";

const getStorageValue = (key, fallback) =>
  new Promise((resolve) => {
    chrome.storage.local.get([key], (result) => {
      resolve(
        Object.prototype.hasOwnProperty.call(result, key)
          ? result[key]
          : fallback,
      );
    });
  });

const getStoredToken = () =>
  new Promise((resolve) => {
    chrome.storage.local.get([ACCESS_TOKEN_KEY], (result) => {
      resolve(result[ACCESS_TOKEN_KEY] || null);
    });
  });

const setStoredToken = (token) =>
  new Promise((resolve) => {
    chrome.storage.local.set({ [ACCESS_TOKEN_KEY]: token }, () => resolve());
  });

const removeCachedToken = (token) =>
  new Promise((resolve) => {
    if (!token || !chrome.identity?.removeCachedAuthToken) {
      resolve();
      return;
    }
    chrome.identity.removeCachedAuthToken({ token }, () => resolve());
  });

const getAuthToken = ({ interactive = false } = {}) =>
  new Promise((resolve, reject) => {
    if (!chrome.identity?.getAuthToken) {
      reject(new Error("Chrome Identity API is not available"));
      return;
    }
    chrome.identity.getAuthToken({ interactive }, (token) => {
      if (chrome.runtime.lastError || !token) {
        reject(chrome.runtime.lastError || new Error("No token returned"));
        return;
      }
      resolve(token);
    });
  });

const fetchTodayEventsForCalendar = async (accessToken, calendarId) => {
  const now = new Date();
  const timeMin = new Date(now);
  timeMin.setHours(0, 0, 0, 0);
  const timeMax = new Date(now);
  timeMax.setHours(23, 59, 59, 999);

  const params = new URLSearchParams({
    timeMin: timeMin.toISOString(),
    timeMax: timeMax.toISOString(),
    singleEvents: "true",
    orderBy: "startTime",
  });

  const response = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events?${params.toString()}`,
    { headers: { Authorization: `Bearer ${accessToken}` } },
  );

  if (!response.ok) {
    const error = new Error(`Calendar request failed with ${response.status}`);
    error.status = response.status;
    throw error;
  }

  const data = await response.json();
  return (data.items || []).map((item) => ({ ...item, calendarId }));
};

const fetchTodayEvents = async (accessToken) => {
  const storedIds = await getStorageValue(ENABLED_CALENDAR_IDS_KEY, null);
  const calendarIds = storedIds && storedIds.length ? storedIds : ["primary"];

  const results = await Promise.all(
    calendarIds.map((calendarId) =>
      fetchTodayEventsForCalendar(accessToken, calendarId),
    ),
  );

  return results.flat();
};

// Mirrors the retry-on-401 behaviour used by the popup's fetchEvents so the
// badge keeps working even when the cached token has expired.
const fetchTodayEventsWithAuth = async () => {
  let accessToken = await getStoredToken();

  if (!accessToken) {
    accessToken = await getAuthToken({ interactive: false }).catch(() => null);
    if (accessToken) await setStoredToken(accessToken);
  }

  if (!accessToken) return null;

  try {
    return await fetchTodayEvents(accessToken);
  } catch (error) {
    if (error.status !== 401) return null;

    await removeCachedToken(accessToken);
    try {
      const freshToken = await getAuthToken({ interactive: false });
      await setStoredToken(freshToken);
      return await fetchTodayEvents(freshToken);
    } catch {
      return null;
    }
  }
};

// --- Outlook (Microsoft Graph) mirror of the Google helpers above. Written
// by hand for the same reason as the rest of this file: no bundler/import
// step, and chrome.identity.getAuthToken has no Outlook equivalent, so
// refreshing goes straight to the Microsoft identity platform's token
// endpoint instead.

const getOutlookClientId = () => chrome.runtime.getManifest().outlook?.client_id;

const setOutlookTokens = (accessToken, refreshToken, expiresInSeconds) =>
  new Promise((resolve) => {
    chrome.storage.local.set(
      {
        [OUTLOOK_ACCESS_TOKEN_KEY]: accessToken,
        [OUTLOOK_REFRESH_TOKEN_KEY]: refreshToken,
        [OUTLOOK_TOKEN_EXPIRES_AT_KEY]: accessToken
          ? Date.now() + expiresInSeconds * 1000
          : null,
      },
      () => resolve(),
    );
  });

// Thrown only when Microsoft has explicitly told us the refresh token is
// dead (invalid_grant: revoked, expired, or superseded by a rotation we
// lost). Every other failure — network error, timeout, 429, 5xx — is
// transient and must NOT be treated the same way, or a momentary blip at
// the ~1hr refresh boundary wipes a perfectly good refresh token and forces
// an interactive re-login every hour.
class OutlookRefreshTokenInvalidError extends Error {}

const refreshOutlookToken = async () => {
  const refreshToken = await getStorageValue(OUTLOOK_REFRESH_TOKEN_KEY, null);
  const clientId = getOutlookClientId();

  if (!refreshToken || !clientId) return null;

  let response;
  try {
    response = await fetch(OUTLOOK_TOKEN_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        grant_type: "refresh_token",
        refresh_token: refreshToken,
        scope: OUTLOOK_SCOPES,
      }).toString(),
    });
  } catch {
    // Network error reaching Microsoft — transient, leave stored tokens alone.
    return null;
  }

  if (!response.ok) {
    const errorBody = await response.json().catch(() => null);
    if (errorBody?.error === "invalid_grant") {
      throw new OutlookRefreshTokenInvalidError(errorBody.error_description || "invalid_grant");
    }
    // Anything else (429, 5xx, malformed response, ...) is transient.
    return null;
  }

  const body = await response.json();
  await setOutlookTokens(body.access_token, body.refresh_token || refreshToken, body.expires_in);
  return body.access_token;
};

// Microsoft rotates the refresh token on every use. Both the popup and this
// worker's own alarm-driven badge refresh need a valid Outlook token, and if
// they each called refreshOutlookToken() independently, one of them could
// end up using a refresh token the other had *just* rotated away — rejected
// by Microsoft as invalid_grant, wiping the whole session. Funnelling every
// refresh through this single in-flight promise means concurrent callers
// share one request instead of racing.
let outlookRefreshPromise = null;

const refreshOutlookTokenDeduped = () => {
  if (!outlookRefreshPromise) {
    outlookRefreshPromise = refreshOutlookToken().finally(() => {
      outlookRefreshPromise = null;
    });
  }
  return outlookRefreshPromise;
};

// Single source of truth for "is the stored Outlook token still good, and if
// not, refresh it." The popup asks for tokens via a message (see the
// CALENDARIO_OUTLOOK_GET_TOKEN listener below) instead of talking to
// Microsoft's token endpoint itself, so this is the only place refreshes
// happen.
const getValidOutlookAccessToken = async ({ forceRefresh = false } = {}) => {
  const accessToken = await getStorageValue(OUTLOOK_ACCESS_TOKEN_KEY, null);
  if (!accessToken) return null;

  const expiresAt = await getStorageValue(OUTLOOK_TOKEN_EXPIRES_AT_KEY, null);
  const isExpired = !expiresAt || Date.now() > Number(expiresAt) - 60000;

  if (!forceRefresh && !isExpired) return accessToken;

  try {
    return await refreshOutlookTokenDeduped();
  } catch (error) {
    if (error instanceof OutlookRefreshTokenInvalidError) {
      // Microsoft explicitly rejected the refresh token (revoked/expired) —
      // clear it so the popup shows the sign-in screen instead of silently
      // retrying a doomed refresh forever.
      await setOutlookTokens(null, null, 0);
    }
    // Transient failures (network, 429, 5xx) fall through here too: leave
    // the existing tokens in storage untouched and let the next alarm tick
    // or manual retry try again.
    return null;
  }
};

// --- Interactive sign-in. This *must* run here rather than in the popup:
// chrome.identity.launchWebAuthFlow opens a new top-level window for the
// Microsoft sign-in page, which steals focus and causes the extension's
// action popup to close immediately (standard popup behaviour). If the flow
// ran in the popup's own JS context, that context — and the pending
// promise waiting on the auth window — would be torn down mid-flight,
// silently dropping the whole sign-in attempt. The service worker has no
// such lifecycle tie to the popup, so it can safely see the flow through
// and persist the tokens; the popup picks up the signed-in state next time
// it's opened (checkAuthStatus() runs on every mount).

const base64UrlEncode = (buffer) => {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

const generateCodeVerifier = () =>
  base64UrlEncode(crypto.getRandomValues(new Uint8Array(32)).buffer);

const generateCodeChallenge = async (codeVerifier) => {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(codeVerifier),
  );
  return base64UrlEncode(digest);
};

const performOutlookSignIn = async () => {
  const clientId = getOutlookClientId();
  if (!clientId || clientId === "YOUR_AZURE_CLIENT_ID") {
    throw new Error(
      "Outlook Client ID not configured. Please add it to manifest.json's outlook.client_id field.",
    );
  }

  const redirectURI = chrome.identity.getRedirectURL();
  const codeVerifier = generateCodeVerifier();
  const codeChallenge = await generateCodeChallenge(codeVerifier);

  const authParams = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectURI,
    response_type: "code",
    response_mode: "query",
    scope: OUTLOOK_SCOPES,
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  });

  const redirectURL = await new Promise((resolve, reject) => {
    chrome.identity.launchWebAuthFlow(
      { url: `${OUTLOOK_AUTHORIZE_ENDPOINT}?${authParams.toString()}`, interactive: true },
      (redirectURL) => {
        if (chrome.runtime.lastError || !redirectURL) {
          reject(new Error(chrome.runtime.lastError?.message || "Authentication cancelled or failed"));
          return;
        }
        resolve(redirectURL);
      },
    );
  });

  const url = new URL(redirectURL);
  const code = url.searchParams.get("code");
  const error = url.searchParams.get("error");

  if (error) {
    throw new Error(`OAuth error: ${error} - ${url.searchParams.get("error_description") || ""}`);
  }
  if (!code) {
    throw new Error("Authorization code not found in redirect URL");
  }

  const tokenResponse = await fetch(OUTLOOK_TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectURI,
      code_verifier: codeVerifier,
      scope: OUTLOOK_SCOPES,
    }).toString(),
  }).then((res) => res.json());

  if (tokenResponse.error) {
    throw new Error(tokenResponse.error_description || tokenResponse.error);
  }

  await setOutlookTokens(tokenResponse.access_token, tokenResponse.refresh_token, tokenResponse.expires_in);
  return tokenResponse.access_token;
};

const fetchTodayEventsForOutlookCalendar = async (accessToken, calendarId) => {
  const now = new Date();
  const timeMin = new Date(now);
  timeMin.setHours(0, 0, 0, 0);
  const timeMax = new Date(now);
  timeMax.setHours(23, 59, 59, 999);

  const params = new URLSearchParams({
    startDateTime: timeMin.toISOString(),
    endDateTime: timeMax.toISOString(),
  });

  const url = calendarId
    ? `https://graph.microsoft.com/v1.0/me/calendars/${encodeURIComponent(calendarId)}/calendarView?${params.toString()}`
    : `https://graph.microsoft.com/v1.0/me/calendarView?${params.toString()}`;

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Prefer: 'outlook.timezone="UTC"',
    },
  });

  if (!response.ok) {
    const error = new Error(`Outlook calendar request failed with ${response.status}`);
    error.status = response.status;
    throw error;
  }

  const data = await response.json();
  return (data.value || []).map((item) => ({
    status: item.isCancelled ? "cancelled" : "confirmed",
    start: { dateTime: item.start.dateTime.endsWith("Z") ? item.start.dateTime : `${item.start.dateTime}Z` },
    end: { dateTime: item.end.dateTime.endsWith("Z") ? item.end.dateTime : `${item.end.dateTime}Z` },
  }));
};

const fetchTodayOutlookEvents = async (accessToken) => {
  const storedIds = await getStorageValue(OUTLOOK_ENABLED_CALENDAR_IDS_KEY, null);
  const calendarIds = storedIds && storedIds.length ? storedIds : [null];

  const results = await Promise.all(
    calendarIds.map((calendarId) => fetchTodayEventsForOutlookCalendar(accessToken, calendarId)),
  );

  return results.flat();
};

const fetchTodayOutlookEventsWithAuth = async () => {
  const accessToken = await getValidOutlookAccessToken().catch(() => null);
  if (!accessToken) return null;

  try {
    return await fetchTodayOutlookEvents(accessToken);
  } catch (error) {
    if (error.status !== 401) return null;

    const freshToken = await refreshOutlookTokenDeduped().catch(() => null);
    if (!freshToken) return null;

    try {
      return await fetchTodayOutlookEvents(freshToken);
    } catch {
      return null;
    }
  }
};

const formatStartTime = (date, timeFormat) => {
  const minutes = date.getMinutes().toString().padStart(2, "0");

  if (timeFormat === "24") {
    const hours = date.getHours().toString().padStart(2, "0");
    return `${hours}:${minutes}`;
  }

  const hours12 = date.getHours() % 12 || 12;
  return `${hours12}:${minutes}`;
};

const isSameLocalDay = (a, b) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

// Computes both the badge text *and* the exact timestamp the badge next
// needs to change, so callers can schedule a precise alarm instead of
// relying solely on the 1-minute poll. Events are scoped to "today" so this
// behaves the same whether it's fed today-only events from our own poll or
// a whole month's worth forwarded by the popup.
const getBadgeState = (events, now = new Date(), timeFormat = "12") => {
  const timedEvents = events
    .filter(
      (event) =>
        event.status !== "cancelled" && event.start?.dateTime && event.end?.dateTime,
    )
    .map((event) => ({
      start: new Date(event.start.dateTime),
      end: new Date(event.end.dateTime),
    }))
    .filter((event) => isSameLocalDay(event.start, now))
    .sort((a, b) => a.start - b.start);

  const ongoing = timedEvents.find((event) => now >= event.start && now < event.end);
  if (ongoing) {
    return { text: "NOW", nextTransitionAt: ongoing.end.getTime() };
  }

  const upcoming = timedEvents.find((event) => event.start > now);
  if (upcoming) {
    return {
      text: formatStartTime(upcoming.start, timeFormat),
      nextTransitionAt: upcoming.start.getTime(),
    };
  }

  return { text: "", nextTransitionAt: null };
};

const setBadge = (text) => {
  chrome.action.setBadgeText({ text });
  if (!text) return;

  chrome.action.setBadgeBackgroundColor({ color: BADGE_BG_COLOR });
  // Only available on Chrome 110+; older versions keep their default (white).
  if (chrome.action.setBadgeTextColor) {
    chrome.action.setBadgeTextColor({ color: BADGE_TEXT_COLOR });
  }
};

// Chrome clamps how soon a one-off alarm can fire, but even the clamped
// delay is far shorter than waiting for the next full 1-minute poll tick.
const scheduleTransitionAlarm = (nextTransitionAt) => {
  chrome.alarms.clear(TRANSITION_ALARM_NAME);
  if (!nextTransitionAt) return;
  chrome.alarms.create(TRANSITION_ALARM_NAME, { when: nextTransitionAt + 500 });
};

const applyEventsToBadge = async (events) => {
  const timeFormat = await getStorageValue(TIME_FORMAT_KEY, "12");
  const { text, nextTransitionAt } = getBadgeState(events, new Date(), timeFormat);
  setBadge(text);
  scheduleTransitionAlarm(nextTransitionAt);
};

const refreshBadge = async () => {
  try {
    // Google and Outlook are fetched independently — one provider failing
    // (e.g. signed out, token expired) shouldn't blank the badge if the
    // other still has events today.
    const [googleEvents, outlookEvents] = await Promise.all([
      fetchTodayEventsWithAuth().catch(() => null),
      fetchTodayOutlookEventsWithAuth().catch(() => null),
    ]);

    const events = [...(googleEvents || []), ...(outlookEvents || [])];

    if (googleEvents || outlookEvents) {
      await applyEventsToBadge(events);
    } else {
      setBadge("");
      chrome.alarms.clear(TRANSITION_ALARM_NAME);
    }
  } catch (error) {
    console.error("Calendario: failed to refresh badge", error);
  }
};

chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create(BADGE_ALARM_NAME, { periodInMinutes: 1 });
  refreshBadge();
});

chrome.runtime.onStartup.addListener(() => {
  refreshBadge();
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === BADGE_ALARM_NAME || alarm.name === TRANSITION_ALARM_NAME) {
    refreshBadge();
  }
});

// Sign-in/sign-out and time-format changes from the popup write these keys,
// so react immediately instead of waiting for the next alarm tick.
chrome.storage.onChanged.addListener((changes, areaName) => {
  if (
    areaName === "local" &&
    (ACCESS_TOKEN_KEY in changes ||
      OUTLOOK_ACCESS_TOKEN_KEY in changes ||
      TIME_FORMAT_KEY in changes)
  ) {
    refreshBadge();
  }
});

// The popup sends its freshly fetched events right after loading them (both
// on open and on manual refresh), so edits made directly in Google Calendar
// show up on the badge the instant the user reopens the extension instead of
// waiting on the poll alarm.
chrome.runtime.onMessage.addListener((message) => {
  if (message?.type === "CALENDARIO_EVENTS_UPDATED" && Array.isArray(message.events)) {
    applyEventsToBadge(message.events);
  }
});

// Interactive Outlook sign-in has to be kicked off from here rather than the
// popup — see the comment above performOutlookSignIn for why.
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "CALENDARIO_OUTLOOK_SIGN_IN") {
    performOutlookSignIn()
      .then((accessToken) => sendResponse({ accessToken }))
      .catch((error) => sendResponse({ error: error.message }));
    return true; // keep the message channel open for the async response
  }
});

// The popup reads and refreshes its Outlook token through this message
// instead of talking to Microsoft's token endpoint directly — see the
// comment above refreshOutlookTokenDeduped for why a second, independent
// refresher caused spurious logouts.
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "CALENDARIO_OUTLOOK_GET_TOKEN") {
    getValidOutlookAccessToken({ forceRefresh: !!message.forceRefresh })
      .then((accessToken) => sendResponse({ accessToken }))
      .catch((error) => sendResponse({ error: error.message }));
    return true;
  }
});
