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
// Cached from the ID token's `preferred_username` claim after every
// successful sign-in. Passed as `login_hint` on prompt=none requests —
// without it Microsoft can't tell which account's SSO session to check
// silently and just refuses with "interaction_required: Session information
// is not sufficient for single-sign-on", even moments after a fresh
// interactive login. See the comment above runOutlookAuthCodeFlow.
const OUTLOOK_LOGIN_HINT_KEY = "outlook_login_hint";
const TIME_FORMAT_KEY = "time_format"; // "12" | "24" — mirrors src/utils/timeFormat.js
const OPEN_MODE_KEY = "open_mode"; // "popup" | "sidepanel" — mirrors src/components/Setting/Appearance/OpenMode.jsx
const OUTLOOK_AUTHORIZE_ENDPOINT =
  "https://login.microsoftonline.com/common/oauth2/v2.0/authorize";
const OUTLOOK_TOKEN_ENDPOINT =
  "https://login.microsoftonline.com/common/oauth2/v2.0/token";
const OUTLOOK_SCOPES =
  "openid profile email offline_access User.Read Calendars.ReadWrite";
const ZOOM_ACCESS_TOKEN_KEY = "zoom_access_token";
const ZOOM_REFRESH_TOKEN_KEY = "zoom_refresh_token";
const ZOOM_TOKEN_EXPIRES_AT_KEY = "zoom_token_expires_at";
// Mirrors ZOOM_USER_ID_KEY in src/store/services/zoom.js.
const ZOOM_USER_ID_KEY = "zoom_user_id";
const ZOOM_AUTHORIZE_ENDPOINT = "https://zoom.us/oauth/authorize";
const ZOOM_TOKEN_ENDPOINT = "https://zoom.us/oauth/token";
// Granular scopes (Zoom's current scope system) — read-only: this extension
// only ever displays the signed-in user's own scheduled meetings, never
// creates or edits them.
const ZOOM_SCOPES =
  "user:read:user meeting:read:meeting meeting:read:list_meetings";
const POLL_TICK_MESSAGE_TYPE = "CALENDARIO_POLL_TICK";
const BADGE_ALARM_NAME = "calendario-badge-refresh";
const TRANSITION_ALARM_NAME = "calendario-badge-transition";
const OUTLOOK_PROBE_ALARM_2MIN = "calendario-outlook-probe-2min";
const OUTLOOK_PROBE_ALARM_30MIN = "calendario-outlook-probe-30min";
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

// Temporary diagnostics for the recurring hourly Outlook logout: a capped
// ring buffer in chrome.storage.local that survives service-worker restarts
// and popup closes, so we can see *why* a session died after the fact.
// Dump it from any extension console with:
//   chrome.storage.local.get("outlook_debug_log", (r) => console.table(r.outlook_debug_log))
const OUTLOOK_DEBUG_LOG_KEY = "outlook_debug_log";
// Guards the no-access-token log entry below so it's written once per
// transition into that state instead of every 1-minute badge-poll tick —
// otherwise an hour of identical no-op entries pushes the one interesting
// entry (why the tokens actually got cleared) out of the 100-entry ring
// buffer before anyone reads it. Persisted in storage, not a module-level
// flag, since the service worker gets torn down and respawned constantly.
const OUTLOOK_NO_TOKEN_LOGGED_KEY = "outlook_no_token_state_logged";
// Set true whenever a real token set is stored, left alone by every wipe
// path — so "no token in storage" can be told apart from "never signed in
// yet" / "user explicitly disconnected" (clearStoredAuth in outlookAuth.js
// removes this alongside the tokens on a real user-initiated sign-out).
// Only when this is true is a dead session worth automatically retrying —
// launching a real interactive Microsoft login window for someone who
// hasn't connected Outlook at all would be unwanted, not helpful.
const OUTLOOK_WAS_CONNECTED_KEY = "outlook_was_connected";
// Tracked once per signed-out episode so a still-dead session doesn't
// relaunch a real (credential-requiring) Microsoft login page every single
// time the popup asks for a token — one automatic try, then it waits for
// the user to click "Sign in with Outlook" themselves.
const OUTLOOK_AUTO_RECOVERY_ATTEMPTED_KEY = "outlook_auto_recovery_attempted";

const logOutlookDebug = (event, detail = {}) =>
  new Promise((resolve) => {
    chrome.storage.local.get([OUTLOOK_DEBUG_LOG_KEY], (result) => {
      const log = Array.isArray(result[OUTLOOK_DEBUG_LOG_KEY])
        ? result[OUTLOOK_DEBUG_LOG_KEY]
        : [];
      log.push({
        at: new Date().toISOString(),
        src: "background",
        event,
        ...detail,
      });
      chrome.storage.local.set(
        { [OUTLOOK_DEBUG_LOG_KEY]: log.slice(-100) },
        () => resolve(),
      );
    });
  });

// Last 6 chars only — enough to tell two rotations apart in the log without
// writing whole tokens into it.
const tokenTail = (token) => (token ? `…${token.slice(-6)}` : null);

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

const getOutlookClientId = () =>
  chrome.runtime.getManifest().outlook?.client_id;

const setOutlookTokens = (accessToken, refreshToken, expiresInSeconds) =>
  new Promise((resolve) => {
    chrome.storage.local.set(
      {
        [OUTLOOK_ACCESS_TOKEN_KEY]: accessToken,
        [OUTLOOK_REFRESH_TOKEN_KEY]: refreshToken,
        [OUTLOOK_TOKEN_EXPIRES_AT_KEY]: accessToken
          ? Date.now() + expiresInSeconds * 1000
          : null,
        // A real token means we've left the no-token state — let the next
        // time it's hit log again instead of staying silenced forever, and
        // clear the recovery guards so a *future* death gets its own fresh
        // automatic-retry attempt rather than being silenced by this one.
        ...(accessToken
          ? {
              [OUTLOOK_NO_TOKEN_LOGGED_KEY]: false,
              [OUTLOOK_WAS_CONNECTED_KEY]: true,
              [OUTLOOK_AUTO_RECOVERY_ATTEMPTED_KEY]: false,
            }
          : {}),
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

  if (!refreshToken || !clientId) {
    await logOutlookDebug("refresh-skipped", {
      hasRefreshToken: !!refreshToken,
      hasClientId: !!clientId,
    });
    return null;
  }

  await logOutlookDebug("refresh-attempt", { rt: tokenTail(refreshToken) });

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
  } catch (error) {
    // Network error reaching Microsoft — transient, leave stored tokens alone.
    await logOutlookDebug("refresh-network-error", { message: error?.message });
    return null;
  }

  if (!response.ok) {
    const errorBody = await response.json().catch(() => null);
    if (errorBody?.error === "invalid_grant") {
      // Microsoft rotates the refresh token on every use, and MV3 tears
      // down and respawns this service worker constantly (~30s idle
      // timeout), so `outlookRefreshPromise` only dedupes calls that land
      // in the same worker instance. Two refreshes triggered moments apart
      // (e.g. the badge alarm and a popup open, right at the ~1hr expiry
      // boundary) routinely run in separate instances, both read the same
      // still-valid refresh token, and race Microsoft: the first rotates it
      // successfully, the second gets invalid_grant for the now-consumed
      // token. If the token in storage has already changed since we read
      // it, that's what happened here — we just lost the race, the session
      // is fine, don't wipe the token the winner just saved.
      const currentRefreshToken = await getStorageValue(
        OUTLOOK_REFRESH_TOKEN_KEY,
        null,
      );
      if (currentRefreshToken !== refreshToken) {
        await logOutlookDebug("refresh-invalid-grant-lost-race", {
          rt: tokenTail(refreshToken),
          currentRt: tokenTail(currentRefreshToken),
        });
        return null;
      }
      await logOutlookDebug("refresh-invalid-grant-fatal", {
        rt: tokenTail(refreshToken),
        description: errorBody.error_description,
      });
      throw new OutlookRefreshTokenInvalidError(
        errorBody.error_description || "invalid_grant",
      );
    }
    // Anything else (429, 5xx, malformed response, ...) is transient.
    await logOutlookDebug("refresh-http-error", {
      status: response.status,
      error: errorBody?.error,
      description: errorBody?.error_description,
    });
    return null;
  }

  const body = await response.json();
  await setOutlookTokens(
    body.access_token,
    body.refresh_token || refreshToken,
    body.expires_in,
  );
  await logOutlookDebug("refresh-success", {
    oldRt: tokenTail(refreshToken),
    newRt: tokenTail(body.refresh_token || refreshToken),
    rotated: !!body.refresh_token && body.refresh_token !== refreshToken,
    expiresIn: body.expires_in,
  });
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
// Returns { accessToken, signedOut }. `signedOut` is only ever true when
// Microsoft explicitly rejected the refresh token (or there was none to
// begin with) — callers (the popup, in particular) must use it to decide
// whether to clear the user's session, rather than treating any null
// accessToken as "sign the user out." A transient failure (network error,
// 429, 5xx) also yields a null accessToken but signedOut: false, since the
// refresh token in storage is still perfectly good and the next attempt
// (alarm tick, popup reopen, manual retry) should just try again.
const getValidOutlookAccessToken = async ({
  forceRefresh = false,
  allowInteractiveFallback = false,
} = {}) => {
  const accessToken = await getStorageValue(OUTLOOK_ACCESS_TOKEN_KEY, null);
  if (!accessToken) {
    // Distinguish "signed out" from "session intact but access token
    // missing" — the latter would mean something cleared the access token
    // while leaving the refresh token behind, which shouldn't happen.
    const orphanedRt = await getStorageValue(OUTLOOK_REFRESH_TOKEN_KEY, null);
    const alreadyLogged = await getStorageValue(
      OUTLOOK_NO_TOKEN_LOGGED_KEY,
      false,
    );
    if (!alreadyLogged) {
      await logOutlookDebug("get-token-no-access-token", {
        hasRefreshToken: !!orphanedRt,
        forceRefresh,
      });
      await new Promise((resolve) =>
        chrome.storage.local.set(
          { [OUTLOOK_NO_TOKEN_LOGGED_KEY]: true },
          resolve,
        ),
      );
    }

    // The badge alarm's own silent-only calls (no popup watching) are almost
    // always what actually discovers a dead session and wipes it, well
    // before the user ever opens the popup — so by the time a popup-driven,
    // fallback-allowed call gets here, the token is already gone and this
    // branch, not the mid-refresh one below, is what needs to attempt
    // recovery. Only for a session that was genuinely connected before, and
    // only once per episode (see OUTLOOK_AUTO_RECOVERY_ATTEMPTED_KEY above).
    if (allowInteractiveFallback) {
      const wasConnected = await getStorageValue(
        OUTLOOK_WAS_CONNECTED_KEY,
        false,
      );
      const alreadyAttempted = await getStorageValue(
        OUTLOOK_AUTO_RECOVERY_ATTEMPTED_KEY,
        false,
      );
      if (wasConnected && !alreadyAttempted) {
        await new Promise((resolve) =>
          chrome.storage.local.set(
            { [OUTLOOK_AUTO_RECOVERY_ATTEMPTED_KEY]: true },
            resolve,
          ),
        );
        const recoveredToken = await attemptInteractiveOutlookRecovery();
        if (recoveredToken) {
          return { accessToken: recoveredToken, signedOut: false };
        }
      }
    }

    return { accessToken: null, signedOut: true };
  }

  const expiresAt = await getStorageValue(OUTLOOK_TOKEN_EXPIRES_AT_KEY, null);
  const isExpired = !expiresAt || Date.now() > Number(expiresAt) - 60000;

  if (!forceRefresh && !isExpired) return { accessToken, signedOut: false };

  try {
    const freshToken = await refreshOutlookTokenDeduped();
    return { accessToken: freshToken, signedOut: false };
  } catch (error) {
    if (error instanceof OutlookRefreshTokenInvalidError) {
      // Microsoft explicitly rejected the refresh token. Before giving up
      // on the session, try to mint a whole new token set silently off the
      // browser's Microsoft login cookie (prompt=none, no UI). This is the
      // documented recovery when refresh tokens hit a fixed lifetime or a
      // Conditional Access sign-in-frequency policy — the login session
      // usually outlives the refresh token.
      const silent = await silentOutlookReauth();
      if (silent.accessToken) {
        return { accessToken: silent.accessToken, signedOut: false };
      }
      if (!silent.definitive) {
        // The silent attempt failed for a non-definitive reason (network
        // dropped mid-attempt, endpoint unreachable) — don't destroy the
        // session over connectivity; retry on the next tick.
        return { accessToken: null, signedOut: false };
      }

      // Microsoft definitively refused the silent re-auth — the session
      // really is over as far as a no-UI refresh goes. Clear the tokens
      // first (a stale refresh token in storage is never useful again),
      // then — only when a human is actually waiting on this call — try
      // one real interactive window before giving up entirely.
      await logOutlookDebug("tokens-wiped-invalid-grant", {
        forceRefresh,
        description: error.message,
      });
      await setOutlookTokens(null, null, 0);

      if (allowInteractiveFallback) {
        await new Promise((resolve) =>
          chrome.storage.local.set(
            { [OUTLOOK_AUTO_RECOVERY_ATTEMPTED_KEY]: true },
            resolve,
          ),
        );
        const recoveredToken = await attemptInteractiveOutlookRecovery();
        if (recoveredToken) {
          return { accessToken: recoveredToken, signedOut: false };
        }
      }

      return { accessToken: null, signedOut: true };
    }
    // Transient failures (network, 429, 5xx): leave the existing tokens in
    // storage untouched and let the next alarm tick or manual retry try again.
    return { accessToken: null, signedOut: false };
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
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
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

// Decodes a JWT's payload without verifying the signature — fine here since
// this only reads back a token Microsoft just handed us over HTTPS, never an
// externally-supplied one.
const decodeJwtPayload = (jwt) => {
  try {
    const payload = jwt.split(".")[1];
    const json = decodeURIComponent(
      atob(payload.replace(/-/g, "+").replace(/_/g, "/"))
        .split("")
        .map((c) => `%${c.charCodeAt(0).toString(16).padStart(2, "0")}`)
        .join(""),
    );
    return JSON.parse(json);
  } catch {
    return null;
  }
};

// Runs the full Authorization Code + PKCE flow. With
// `{ interactive: true, prompt: "select_account" }` this is the normal
// user-visible sign-in. With `{ interactive: false, prompt: "none" }` it
// runs invisibly: Microsoft's login session cookie in the browser is used
// to mint a fresh authorization code with no UI at all, which is
// Microsoft's own prescribed remedy when a refresh token hits a fixed
// lifetime or a Conditional Access sign-in-frequency policy. If the silent
// variant does need user interaction (session gone, consent required),
// launchWebAuthFlow rejects instead of flashing a window.
const runOutlookAuthCodeFlow = async ({ interactive, prompt }) => {
  const clientId = getOutlookClientId();
  if (!clientId || clientId === "YOUR_AZURE_CLIENT_ID") {
    throw new Error(
      "Outlook Client ID not configured. Please add it to manifest.json's outlook.client_id field.",
    );
  }

  const redirectURI = chrome.identity.getRedirectURL();
  const codeVerifier = generateCodeVerifier();
  const codeChallenge = await generateCodeChallenge(codeVerifier);
  const loginHint = await getStorageValue(OUTLOOK_LOGIN_HINT_KEY, null);

  const authParams = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectURI,
    response_type: "code",
    response_mode: "query",
    scope: OUTLOOK_SCOPES,
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
    prompt,
    ...(loginHint ? { login_hint: loginHint } : {}),
  });

  const redirectURL = await new Promise((resolve, reject) => {
    chrome.identity.launchWebAuthFlow(
      {
        url: `${OUTLOOK_AUTHORIZE_ENDPOINT}?${authParams.toString()}`,
        interactive,
        // For the silent (prompt=none) flow: Microsoft's page may load and
        // run a few JS redirects before landing on the redirect URI. By
        // default Chrome aborts a non-interactive flow as soon as a page
        // renders ("User interaction required...") — give it a grace
        // window to finish redirecting instead. Both options are ignored
        // when interactive is true.
        abortOnLoadForNonInteractive: false,
        timeoutMsForNonInteractive: 30000,
      },
      (redirectURL) => {
        if (chrome.runtime.lastError || !redirectURL) {
          reject(
            new Error(
              chrome.runtime.lastError?.message ||
                "Authentication cancelled or failed",
            ),
          );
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
    // `oauthError` marks failures where Microsoft itself answered (e.g.
    // login_required, consent_required) — a definitive "no", as opposed to
    // a network problem where retrying later could still succeed.
    const err = new Error(
      `OAuth error: ${error} - ${url.searchParams.get("error_description") || ""}`,
    );
    err.oauthError = error;
    throw err;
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
    const err = new Error(
      tokenResponse.error_description || tokenResponse.error,
    );
    err.oauthError = tokenResponse.error;
    throw err;
  }

  await setOutlookTokens(
    tokenResponse.access_token,
    tokenResponse.refresh_token,
    tokenResponse.expires_in,
  );

  const idTokenClaims = tokenResponse.id_token
    ? decodeJwtPayload(tokenResponse.id_token)
    : null;
  const freshLoginHint =
    idTokenClaims?.preferred_username ||
    idTokenClaims?.email ||
    idTokenClaims?.upn ||
    null;
  if (freshLoginHint && freshLoginHint !== loginHint) {
    await new Promise((resolve) =>
      chrome.storage.local.set(
        { [OUTLOOK_LOGIN_HINT_KEY]: freshLoginHint },
        resolve,
      ),
    );
  }

  await logOutlookDebug("auth-code-flow-success", {
    interactive,
    rt: tokenTail(tokenResponse.refresh_token),
    hasRefreshToken: !!tokenResponse.refresh_token,
    expiresIn: tokenResponse.expires_in,
    grantedScope: tokenResponse.scope,
    usedLoginHint: !!loginHint,
    loginHintUpdated: !!freshLoginHint && freshLoginHint !== loginHint,
  });
  return tokenResponse.access_token;
};

const performOutlookSignIn = async () => {
  // prompt=consent (not select_account): the debug log showed Microsoft
  // granting every requested scope EXCEPT offline_access, which meant no
  // durable refresh token — the one returned died within 2 minutes
  // (AADSTS70000 "grant is expired") and forced a re-login every hour.
  // offline_access is only granted through the consent dialog; an earlier
  // consent to this app that predates the offline_access scope is never
  // upgraded silently, so force the dialog to get it actually granted.
  const accessToken = await runOutlookAuthCodeFlow({
    interactive: true,
    prompt: "consent",
  });
  // Diagnostic probes: exercise the brand-new refresh token at +2min and
  // +30min so the debug log shows whether it dies on a fixed clock
  // (policy-based expiry) or was never usable at all — without waiting for
  // the natural ~1hr expiry.
  chrome.alarms.create(OUTLOOK_PROBE_ALARM_2MIN, { delayInMinutes: 2 });
  chrome.alarms.create(OUTLOOK_PROBE_ALARM_30MIN, { delayInMinutes: 30 });
  return accessToken;
};

// Single-flight guard for silent re-auth, for the same reason as
// outlookRefreshPromise above: the badge alarm and a popup request can both
// hit an invalid_grant at the same moment.
let outlookSilentReauthPromise = null;

// Resolves to { accessToken, definitive }. `definitive` is only true when
// Microsoft itself refused (login_required, consent_required, ...) or
// Chrome reported that user interaction is required — the session is
// really over. A network failure (offline, DNS, timeout) resolves with
// definitive: false so callers keep the stored tokens and retry later.
const silentOutlookReauth = () => {
  if (!outlookSilentReauthPromise) {
    outlookSilentReauthPromise = (async () => {
      await logOutlookDebug("silent-reauth-attempt");
      try {
        const accessToken = await runOutlookAuthCodeFlow({
          interactive: false,
          prompt: "none",
        });
        await logOutlookDebug("silent-reauth-success");
        return { accessToken, definitive: false };
      } catch (error) {
        const definitive =
          !!error?.oauthError ||
          /interaction required/i.test(error?.message || "");
        await logOutlookDebug("silent-reauth-failed", {
          message: error?.message,
          definitive,
        });
        return { accessToken: null, definitive };
      }
    })().finally(() => {
      outlookSilentReauthPromise = null;
    });
  }
  return outlookSilentReauthPromise;
};

// Last-resort recovery when the silent (prompt=none) refresh definitively
// fails: SPA-issued refresh tokens are bound to the browser's Microsoft SSO
// session (capped ~24h, sometimes shorter), so this isn't rare. Rather than
// dropping straight to the signed-out screen, flash a real — but normally
// instant — interactive window: if the browser still holds a live Microsoft
// login cookie (the common case; only the extension's own session-bound
// token actually died), Microsoft redirects back immediately with no
// credential prompt. Only worth trying when a human is at the popup to see
// the (brief) window; the background badge alarm never calls this, since
// popping a login window while the user is off doing something else would
// just be disruptive for no visible benefit.
let outlookInteractiveRecoveryPromise = null;

const attemptInteractiveOutlookRecovery = () => {
  if (!outlookInteractiveRecoveryPromise) {
    outlookInteractiveRecoveryPromise = (async () => {
      await logOutlookDebug("auto-interactive-reauth-attempt");
      try {
        const accessToken = await runOutlookAuthCodeFlow({
          interactive: true,
          prompt: "",
        });
        await logOutlookDebug("auto-interactive-reauth-success");
        return accessToken;
      } catch (error) {
        await logOutlookDebug("auto-interactive-reauth-failed", {
          message: error?.message,
        });
        return null;
      }
    })().finally(() => {
      outlookInteractiveRecoveryPromise = null;
    });
  }
  return outlookInteractiveRecoveryPromise;
};

// --- Zoom OAuth. Zoom (like Microsoft) has no chrome.identity.getAuthToken
// equivalent, so this follows the same Authorization Code + PKCE pattern as
// the Outlook block above, via chrome.identity.launchWebAuthFlow. Zoom's
// token endpoint has no documented silent/prompt=none re-auth the way
// Microsoft's does, so — unlike Outlook — there's no silent-reauth or
// auto-interactive-recovery path here: a dead refresh token just signs the
// user out and waits for them to reconnect from Settings.

const getZoomClientId = () => chrome.runtime.getManifest().zoom?.client_id;

const setZoomTokens = (accessToken, refreshToken, expiresInSeconds) =>
  new Promise((resolve) => {
    chrome.storage.local.set(
      {
        [ZOOM_ACCESS_TOKEN_KEY]: accessToken,
        [ZOOM_REFRESH_TOKEN_KEY]: refreshToken,
        [ZOOM_TOKEN_EXPIRES_AT_KEY]: accessToken
          ? Date.now() + expiresInSeconds * 1000
          : null,
      },
      () => resolve(),
    );
  });

class ZoomRefreshTokenInvalidError extends Error {}

const refreshZoomToken = async () => {
  const refreshToken = await getStorageValue(ZOOM_REFRESH_TOKEN_KEY, null);
  const clientId = getZoomClientId();

  if (!refreshToken || !clientId) return null;

  let response;
  try {
    response = await fetch(ZOOM_TOKEN_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        grant_type: "refresh_token",
        refresh_token: refreshToken,
      }).toString(),
    });
  } catch {
    // Network error reaching Zoom — transient, leave stored tokens alone.
    return null;
  }

  if (!response.ok) {
    const errorBody = await response.json().catch(() => null);
    if (errorBody?.error === "invalid_grant") {
      throw new ZoomRefreshTokenInvalidError(
        errorBody.reason || "invalid_grant",
      );
    }
    // Anything else (429, 5xx, malformed response, ...) is transient.
    return null;
  }

  const body = await response.json();
  await setZoomTokens(
    body.access_token,
    body.refresh_token || refreshToken,
    body.expires_in,
  );
  return body.access_token;
};

// Same single-flight reasoning as outlookRefreshPromise above: the badge
// alarm and a popup request can both hit an expired token at once.
let zoomRefreshPromise = null;

const refreshZoomTokenDeduped = () => {
  if (!zoomRefreshPromise) {
    zoomRefreshPromise = refreshZoomToken().finally(() => {
      zoomRefreshPromise = null;
    });
  }
  return zoomRefreshPromise;
};

// Returns { accessToken, signedOut }, same contract as
// getValidOutlookAccessToken — signedOut is only true when Zoom explicitly
// rejected the refresh token (or there was none to begin with).
const getValidZoomAccessToken = async ({ forceRefresh = false } = {}) => {
  const accessToken = await getStorageValue(ZOOM_ACCESS_TOKEN_KEY, null);
  if (!accessToken) return { accessToken: null, signedOut: true };

  const expiresAt = await getStorageValue(ZOOM_TOKEN_EXPIRES_AT_KEY, null);
  const isExpired = !expiresAt || Date.now() > Number(expiresAt) - 60000;

  if (!forceRefresh && !isExpired) return { accessToken, signedOut: false };

  try {
    const freshToken = await refreshZoomTokenDeduped();
    return { accessToken: freshToken, signedOut: false };
  } catch (error) {
    if (error instanceof ZoomRefreshTokenInvalidError) {
      await setZoomTokens(null, null, 0);
      return { accessToken: null, signedOut: true };
    }
    // Transient failure: leave the existing tokens in storage untouched.
    return { accessToken: null, signedOut: false };
  }
};

// Interactive sign-in has to run here rather than the popup for the same
// reason as performOutlookSignIn above: launchWebAuthFlow's window steals
// focus and would tear down the popup (and this promise) mid-flight.
const runZoomAuthCodeFlow = async () => {
  const clientId = getZoomClientId();
  if (!clientId || clientId === "YOUR_ZOOM_CLIENT_ID") {
    throw new Error(
      "Zoom Client ID not configured. Please add it to manifest.json's zoom.client_id field.",
    );
  }

  const redirectURI = chrome.identity.getRedirectURL();
  const codeVerifier = generateCodeVerifier();
  const codeChallenge = await generateCodeChallenge(codeVerifier);

  const authParams = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectURI,
    response_type: "code",
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
  });

  const redirectURL = await new Promise((resolve, reject) => {
    chrome.identity.launchWebAuthFlow(
      {
        url: `${ZOOM_AUTHORIZE_ENDPOINT}?${authParams.toString()}`,
        interactive: true,
      },
      (redirectURL) => {
        if (chrome.runtime.lastError || !redirectURL) {
          reject(
            new Error(
              chrome.runtime.lastError?.message ||
                "Authentication cancelled or failed",
            ),
          );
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
    throw new Error(
      `OAuth error: ${error} - ${url.searchParams.get("error_description") || ""}`,
    );
  }
  if (!code) {
    throw new Error("Authorization code not found in redirect URL");
  }

  const tokenResponse = await fetch(ZOOM_TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectURI,
      code_verifier: codeVerifier,
    }).toString(),
  }).then((res) => res.json());

  if (tokenResponse.error) {
    throw new Error(tokenResponse.reason || tokenResponse.error);
  }

  await setZoomTokens(
    tokenResponse.access_token,
    tokenResponse.refresh_token,
    tokenResponse.expires_in,
  );
  return tokenResponse.access_token;
};

const performZoomSignIn = () => runZoomAuthCodeFlow();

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
    const error = new Error(
      `Outlook calendar request failed with ${response.status}`,
    );
    error.status = response.status;
    throw error;
  }

  const data = await response.json();
  return (data.value || []).map((item) => ({
    status: item.isCancelled ? "cancelled" : "confirmed",
    start: {
      dateTime: item.start.dateTime.endsWith("Z")
        ? item.start.dateTime
        : `${item.start.dateTime}Z`,
    },
    end: {
      dateTime: item.end.dateTime.endsWith("Z")
        ? item.end.dateTime
        : `${item.end.dateTime}Z`,
    },
  }));
};

const fetchTodayOutlookEvents = async (accessToken) => {
  const storedIds = await getStorageValue(
    OUTLOOK_ENABLED_CALENDAR_IDS_KEY,
    null,
  );
  const calendarIds = storedIds && storedIds.length ? storedIds : [null];

  const results = await Promise.all(
    calendarIds.map((calendarId) =>
      fetchTodayEventsForOutlookCalendar(accessToken, calendarId),
    ),
  );

  return results.flat();
};

const fetchTodayOutlookEventsWithAuth = async () => {
  const { accessToken } = await getValidOutlookAccessToken().catch(() => ({
    accessToken: null,
  }));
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

// Deliberately NOT passing `from`/`to`, even though the endpoint accepts
// them — see the matching comment on fetchZoomMeetingsInWindow in
// src/store/services/zoom.js: they appear to filter on a recurring
// meeting's own stored (original/creation) start_time rather than whether
// the series has an occurrence in the window, which made a recurring
// meeting disappear from the response entirely. `type=upcoming` alone is
// what actually gets every active series back; "is it today" is still
// decided by the local-time filter below.
// Only fixed-time meetings (type 2 "scheduled" and type 8 "recurring with
// fixed time") carry a usable start_time; type 3 ("recurring, no fixed
// time") is skipped since it has nothing to badge. Note this worker (unlike
// the popup's zoom.js) doesn't expand a type-8 meeting's occurrences via Get
// Meeting — it just reads the master's own start_time, so a recurring
// meeting only badges correctly on whatever single date Zoom reports there,
// not on every day it actually recurs.
const fetchTodayZoomEvents = async (accessToken) => {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const endOfToday = new Date();
  endOfToday.setHours(23, 59, 59, 999);

  const params = new URLSearchParams({
    type: "scheduled",
    page_size: "100",
  });

  // Mirrors ZOOM_USER_ID_KEY in src/store/services/zoom.js — written there
  // once fetchZoomUserProfile resolves. This worker has no Redux store of
  // its own to read the signed-in user's id from, so it's read back out of
  // chrome.storage instead; falls back to the `me` convenience value for
  // the brief window between a fresh sign-in and that profile fetch landing.
  const zoomUserId = (await getStorageValue(ZOOM_USER_ID_KEY, null)) || "me";

  const response = await fetch(
    `https://api.zoom.us/v2/users/${encodeURIComponent(zoomUserId)}/meetings?${params.toString()}`,
    { headers: { Authorization: `Bearer ${accessToken}` } },
  );

  if (!response.ok) {
    const error = new Error(
      `Zoom meetings request failed with ${response.status}`,
    );
    error.status = response.status;
    throw error;
  }

  const data = await response.json();

  return (data.meetings || [])
    .filter((meeting) => meeting.type !== 3 && meeting.start_time)
    .map((meeting) => {
      const start = new Date(meeting.start_time);
      const end = new Date(start.getTime() + (meeting.duration || 0) * 60000);
      return {
        status: "confirmed",
        start: { dateTime: start.toISOString() },
        end: { dateTime: end.toISOString() },
      };
    })
    .filter(
      (event) =>
        new Date(event.end.dateTime) > startOfToday &&
        new Date(event.start.dateTime) < endOfToday,
    );
};

const fetchTodayZoomEventsWithAuth = async () => {
  const { accessToken } = await getValidZoomAccessToken().catch(() => ({
    accessToken: null,
  }));
  if (!accessToken) return null;

  try {
    return await fetchTodayZoomEvents(accessToken);
  } catch (error) {
    if (error.status !== 401) return null;

    const freshToken = await refreshZoomTokenDeduped().catch(() => null);
    if (!freshToken) return null;

    try {
      return await fetchTodayZoomEvents(freshToken);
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

// Computes both the badge text *and* the exact timestamp the badge next
// needs to change, so callers can schedule a precise alarm instead of
// relying solely on the 1-minute poll. Events are scoped to overlap "today"
// (rather than requiring event.start to be today) so multi-day events still
// register as ongoing on days after the one they started on.
const getBadgeState = (events, now = new Date(), timeFormat = "12") => {
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);

  const timedEvents = events
    .filter(
      (event) =>
        event.status !== "cancelled" &&
        event.start?.dateTime &&
        event.end?.dateTime,
    )
    .map((event) => ({
      start: new Date(event.start.dateTime),
      end: new Date(event.end.dateTime),
    }))
    .filter((event) => event.end > startOfToday && event.start < endOfToday)
    .sort((a, b) => a.start - b.start);

  const ongoing = timedEvents.find(
    (event) => now >= event.start && now < event.end,
  );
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
  const { text, nextTransitionAt } = getBadgeState(
    events,
    new Date(),
    timeFormat,
  );
  setBadge(text);
  scheduleTransitionAlarm(nextTransitionAt);
};

// Tells an already-open popup that this tick just re-fetched from the
// Calendar APIs, so it can silently pull the same fresh data into its own
// Redux store instead of only ever refreshing on mount. This badge poll
// only covers *today* with a couple of trimmed fields (see
// fetchTodayEventsForCalendar/fetchTodayEventsForOutlookCalendar) — nowhere
// near the full event shape the popup's UI needs — so it can't just forward
// the events it fetched; the popup re-runs its own richer fetch instead.
// sendMessage rejects with "Could not establish connection" when no popup
// is listening, which is the normal case — swallow it same as
// notifyBackgroundOfEvents does for the reverse direction.
const notifyPopupOfPollTick = () => {
  try {
    chrome.runtime.sendMessage({ type: POLL_TICK_MESSAGE_TYPE }, () => {
      void chrome.runtime.lastError;
    });
  } catch {
    // No popup open — nothing to notify.
  }
};

const refreshBadge = async () => {
  try {
    // Google, Outlook, and Zoom are fetched independently — one provider
    // failing (e.g. signed out, token expired) shouldn't blank the badge if
    // another still has events today.
    const [googleEvents, outlookEvents, zoomEvents] = await Promise.all([
      fetchTodayEventsWithAuth().catch(() => null),
      fetchTodayOutlookEventsWithAuth().catch(() => null),
      fetchTodayZoomEventsWithAuth().catch(() => null),
    ]);

    const events = [
      ...(googleEvents || []),
      ...(outlookEvents || []),
      ...(zoomEvents || []),
    ];

    if (googleEvents || outlookEvents || zoomEvents) {
      await applyEventsToBadge(events);
    } else {
      setBadge("");
      chrome.alarms.clear(TRANSITION_ALARM_NAME);
    }

    notifyPopupOfPollTick();
  } catch (error) {
    console.error("Calendario: failed to refresh badge", error);
  }
};

// A toolbar click can open either the action popup or the side panel, but
// Chrome decides between them *before* any extension code runs: if a popup
// is set it always wins, and the side panel only opens when
// openPanelOnActionClick is true. So "where does the extension open" is
// implemented by flipping those two switches here whenever the stored
// preference changes, rather than by intercepting the click.
const applyOpenMode = async () => {
  // chrome.sidePanel requires Chrome 114+; on older versions stay a popup.
  if (!chrome.sidePanel) return;

  const mode = await getStorageValue(OPEN_MODE_KEY, "popup");

  // The manifest is the single source of truth for where index.html lives:
  // "./dist/index.html" when the repo root is loaded unpacked during dev,
  // plain "index.html" inside the packaged dist/ build (the build script
  // rewrites it — see scripts/build-extension.js).
  const popupPath = chrome.runtime.getManifest().action?.default_popup;

  try {
    // The ?view=sidepanel param is how the (shared) index.html knows to fill
    // the panel instead of rendering at the fixed 350x600 popup size.
    await chrome.sidePanel.setOptions({ path: `${popupPath}?view=sidepanel` });

    if (mode === "sidepanel") {
      await chrome.action.setPopup({ popup: "" });
      await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
    } else {
      await chrome.sidePanel.setPanelBehavior({
        openPanelOnActionClick: false,
      });
      await chrome.action.setPopup({ popup: popupPath });
    }
  } catch (error) {
    console.error("Calendario: failed to apply open mode", error);
  }
};

chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create(BADGE_ALARM_NAME, { periodInMinutes: 1 });
  refreshBadge();
  applyOpenMode();
});

chrome.runtime.onStartup.addListener(() => {
  refreshBadge();
  applyOpenMode();
});

// Diagnostic-only: exercises the current refresh token and records the
// outcome without ever wiping tokens — losing a probe must not cost the
// user their session.
const runOutlookRefreshProbe = async (name) => {
  try {
    const token = await refreshOutlookTokenDeduped();
    await logOutlookDebug("probe-result", { name, ok: !!token });
  } catch (error) {
    await logOutlookDebug("probe-result", {
      name,
      ok: false,
      invalidGrant: error instanceof OutlookRefreshTokenInvalidError,
      message: error?.message,
    });
  }
};

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === BADGE_ALARM_NAME || alarm.name === TRANSITION_ALARM_NAME) {
    refreshBadge();
  } else if (
    alarm.name === OUTLOOK_PROBE_ALARM_2MIN ||
    alarm.name === OUTLOOK_PROBE_ALARM_30MIN
  ) {
    runOutlookRefreshProbe(alarm.name);
  }
});

// Sign-in/sign-out and time-format changes from the popup write these keys,
// so react immediately instead of waiting for the next alarm tick.
chrome.storage.onChanged.addListener((changes, areaName) => {
  if (
    areaName === "local" &&
    (ACCESS_TOKEN_KEY in changes ||
      OUTLOOK_ACCESS_TOKEN_KEY in changes ||
      ZOOM_ACCESS_TOKEN_KEY in changes ||
      TIME_FORMAT_KEY in changes)
  ) {
    refreshBadge();
  }
  if (areaName === "local" && OPEN_MODE_KEY in changes) {
    applyOpenMode();
  }
});

// The popup sends its freshly fetched events right after loading them (both
// on open and on manual refresh), so edits made directly in Google Calendar
// show up on the badge the instant the user reopens the extension instead of
// waiting on the poll alarm.
chrome.runtime.onMessage.addListener((message) => {
  if (
    message?.type === "CALENDARIO_EVENTS_UPDATED" &&
    Array.isArray(message.events)
  ) {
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
    // A human is on the other end of this message (the popup asked), unlike
    // the badge alarm's own silent-only calls — safe to fall back to a real
    // interactive window if the silent refresh is dead.
    getValidOutlookAccessToken({
      forceRefresh: !!message.forceRefresh,
      allowInteractiveFallback: true,
    })
      .then(({ accessToken, signedOut }) =>
        sendResponse({ accessToken, signedOut }),
      )
      .catch((error) => sendResponse({ error: error.message }));
    return true;
  }
});

// Interactive Zoom sign-in — same reason as the Outlook listener above for
// why this has to run in the background worker rather than the popup.
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "CALENDARIO_ZOOM_SIGN_IN") {
    performZoomSignIn()
      .then((accessToken) => sendResponse({ accessToken }))
      .catch((error) => sendResponse({ error: error.message }));
    return true;
  }
});

// The popup reads and refreshes its Zoom token through this message instead
// of talking to Zoom's token endpoint directly, same reasoning as the
// Outlook listener above.
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "CALENDARIO_ZOOM_GET_TOKEN") {
    getValidZoomAccessToken({ forceRefresh: !!message.forceRefresh })
      .then(({ accessToken, signedOut }) =>
        sendResponse({ accessToken, signedOut }),
      )
      .catch((error) => sendResponse({ error: error.message }));
    return true;
  }
});

// Tracks which windows currently have Calendario's side panel open, so the
// page launcher's icon can toggle it closed on a second click (chrome.
// sidePanel has no close() method of its own). Kept as a plain in-memory Set
// so the check ahead of chrome.sidePanel.open() below stays synchronous —
// that call is only honored when it runs inside the same synchronous tick as
// the click that triggered it, so it can't be preceded by an await (e.g. on
// chrome.storage) without Chrome silently refusing it once the "user
// gesture" window has passed.
//
// The Set alone would still lose its contents whenever the service worker
// is torn down and restarted (MV3 does this after a bit of idle time, or
// between alarm ticks) even though the panel itself stays open across that
// — so every mutation here also fires off a (not awaited) mirror write to
// chrome.storage.session, and SIDE_PANEL_HYDRATE below repopulates the Set
// from that on every fresh worker startup.
const openSidePanelWindowIds = new Set();
// The live port each open panel holds (see onConnect below), keyed by
// windowId — used to tell the panel to close *itself* via window.close(),
// which is reliable, instead of leaning on setOptions({enabled: false})
// (which sometimes fails to visually close an open panel). Unlike the Set,
// this can't be mirrored to storage: a port only exists in the worker
// instance it connected to. After a worker restart the panel's reconnect
// (see App.jsx) repopulates it within ~300ms.
const sidePanelPorts = new Map();
const sidePanelOpenKey = (windowId) => `calendario_sidepanel_open_${windowId}`;

const markSidePanelOpen = (windowId, isOpen) => {
  if (isOpen) openSidePanelWindowIds.add(windowId);
  else openSidePanelWindowIds.delete(windowId);
  chrome.storage.session
    .set({ [sidePanelOpenKey(windowId)]: isOpen })
    .catch(() => {});
};

chrome.storage.session.get(null).then((items) => {
  Object.entries(items).forEach(([key, value]) => {
    const match = /^calendario_sidepanel_open_(\d+)$/.exec(key);
    if (match && value) openSidePanelWindowIds.add(Number(match[1]));
  });
});

// Secondary signal, for the panel being closed by means *other* than the
// launcher (the panel's own close affordance, or the toolbar toggle) — the
// port each side panel instance opens on mount (see the matching
// chrome.runtime.connect in App.jsx) disconnects when that happens, which is
// what corrects the stored flag back to closed in that case.
chrome.runtime.onConnect.addListener((port) => {
  const match = /^calendario_sidepanel_(\d+)$/.exec(port.name);
  if (!match) return;

  const windowId = Number(match[1]);
  markSidePanelOpen(windowId, true);
  sidePanelPorts.set(windowId, port);

  port.onDisconnect.addListener(() => {
    // Only clear state if this port is still the current one for the window
    // — a panel reload connects its new context's port before the old one's
    // disconnect fires, and unconditionally marking closed here would wipe
    // the fresh registration.
    if (sidePanelPorts.get(windowId) === port) {
      sidePanelPorts.delete(windowId);
      markSidePanelOpen(windowId, false);
    }
  });
});

// The page launcher (content-script.js) can't call chrome.sidePanel itself —
// that API isn't exposed to content scripts — so it messages here instead.
// sidePanel.open() must run in response to a user gesture; the click that
// triggered this message still counts as one — see the comment above
// openSidePanelWindowIds for why nothing here can await before that call.
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (
    message?.type !== "CALENDARIO_OPEN_SIDE_PANEL" ||
    !chrome.sidePanel ||
    !sender.tab?.id
  ) {
    return;
  }

  const { id: tabId, windowId } = sender.tab;
  const isOpen = openSidePanelWindowIds.has(windowId);
  sendResponse({ action: isOpen ? "closed" : "opened" });

  if (isOpen) {
    // No chrome.sidePanel.close() exists. Preferred close: tell the panel
    // over its own port to call window.close() on itself, which closes a
    // side panel reliably. The setOptions({enabled: false}) fallback (only
    // used when no port is registered, e.g. the sliver between a worker
    // restart and the panel's reconnect) is documented to close a shown
    // panel but in practice sometimes doesn't take visual effect.
    //
    // Deliberately NOT calling markSidePanelOpen(false) here either way:
    // doing so optimistically (before the close is confirmed) is what
    // caused the "second click does nothing, third click reloads" bug — if
    // the close lagged, the tracked state said "closed" while the panel was
    // still shown, so the next click took the *open* branch and re-enabled
    // the still-open panel with the same path, forcing a reload instead of
    // a close. The port's onDisconnect listener above is the only place
    // that flips this to false, since that fires exactly when the panel
    // really has closed — until then, a repeat click just retries the close
    // instead of drifting out of sync with reality.
    const panelPort = sidePanelPorts.get(windowId);
    if (panelPort) {
      try {
        panelPort.postMessage({ type: "CALENDARIO_CLOSE_SIDE_PANEL" });
      } catch (error) {
        console.error("Calendario: failed to message side panel", error);
      }
    } else {
      chrome.sidePanel
        .setOptions({ tabId, enabled: false })
        .catch((error) =>
          console.error("Calendario: failed to close side panel", error),
        );
    }
  } else {
    markSidePanelOpen(windowId, true);
    const popupPath = chrome.runtime.getManifest().action?.default_popup;
    // Both fired synchronously here, back to back with no await between
    // them (or before them) — chrome.sidePanel.open() is only honored
    // inside the same tick as the click that triggered this message; see
    // the comment above openSidePanelWindowIds.
    chrome.sidePanel
      .setOptions({ tabId, enabled: true, path: `${popupPath}?view=sidepanel` })
      .catch((error) =>
        console.error("Calendario: failed to re-enable side panel", error),
      );
    chrome.sidePanel.open({ tabId }).catch((error) => {
      console.error("Calendario: failed to open side panel", error);
      markSidePanelOpen(windowId, false);
    });
  }
});
