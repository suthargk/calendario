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
const BADGE_ALARM_NAME = "calendario-badge-refresh";
const TRANSITION_ALARM_NAME = "calendario-badge-transition";
const BADGE_BG_COLOR = "#f97316"; // Tailwind orange-500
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

const formatStartTime = (date) => {
  const hours = date.getHours().toString().padStart(2, "0");
  const minutes = date.getMinutes().toString().padStart(2, "0");
  return `${hours}:${minutes}`;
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
const getBadgeState = (events, now = new Date()) => {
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
      text: formatStartTime(upcoming.start),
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

const applyEventsToBadge = (events) => {
  const { text, nextTransitionAt } = getBadgeState(events);
  setBadge(text);
  scheduleTransitionAlarm(nextTransitionAt);
};

const refreshBadge = async () => {
  try {
    const events = await fetchTodayEventsWithAuth();
    if (events) {
      applyEventsToBadge(events);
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

// Sign-in/sign-out from the popup writes/clears this key, so react immediately
// instead of waiting for the next alarm tick.
chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === "local" && ACCESS_TOKEN_KEY in changes) {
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
