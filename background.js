/**
 * Calendario background service worker (Manifest V3).
 *
 * Keeps the toolbar icon badge in sync with the signed-in user's Google
 * Calendar: shows "NOW" while an event is in progress, otherwise shows the
 * start time (HH:MM) of the next event happening today. The badge is cleared
 * when the user is signed out or has no more events left today.
 *
 * It also shows a system notification when an event's reminder comes due —
 * see background/notifications.js.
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
 * worker in manifest.json. It's split into background/*.js instead, loaded
 * via importScripts — the classic-worker equivalent of a module import —
 * each kept under ~200 lines. All of them share this file's global scope,
 * so anything declared in one is a plain global to the rest.
 */

importScripts(
  "background/constants.js",
  "background/storage.js",
  "background/pkce.js",
  "background/googleAuth.js",
  "background/googleEvents.js",
  "background/outlookDebugLog.js",
  "background/outlookTokenRefresh.js",
  "background/outlookAuthFlow.js",
  "background/outlookReauth.js",
  "background/outlookTokenValidate.js",
  "background/outlookEvents.js",
  "background/zoomAuth.js",
  "background/zoomEvents.js",
  "background/badge.js",
  "background/reminderSound.js",
  "background/notifications.js",
  "background/openEvent.js",
  "background/openMode.js",
  "background/sidePanel.js",
);

chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create(BADGE_ALARM_NAME, { periodInMinutes: 1 });
  refreshBadge();
  applyOpenMode();
  syncReminders();
});

chrome.runtime.onStartup.addListener(() => {
  refreshBadge();
  applyOpenMode();
  syncReminders();
});

// Alarms outlive the worker, but one added by an update to an install that
// predates it has to be created somewhere — every worker start checks.
ensureReminderSyncAlarm();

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
    // Backstop for the precise reminder alarm below: catches a reminder that
    // came due while the machine slept or the alarm was cleared.
    if (alarm.name === BADGE_ALARM_NAME) {
      checkDueReminders();
      closeDueNotifications();
    }
  } else if (alarm.name === REMINDER_SYNC_ALARM_NAME) {
    syncReminders();
  } else if (alarm.name === REMINDER_FIRE_ALARM_NAME) {
    checkDueReminders();
  } else if (alarm.name === REMINDER_CLOSE_ALARM_NAME) {
    closeDueNotifications();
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
  // Signing in/out (or a token refresh) changes what there is to remind
  // about: forget a provider's reminders once its token is gone, then rescan.
  if (areaName === "local") {
    handleReminderSettingsChange(changes);
    if (ACCESS_TOKEN_KEY in changes && !changes[ACCESS_TOKEN_KEY].newValue) {
      dropRemindersForProvider("google");
    }
    if (
      OUTLOOK_ACCESS_TOKEN_KEY in changes &&
      !changes[OUTLOOK_ACCESS_TOKEN_KEY].newValue
    ) {
      dropRemindersForProvider("outlook");
    }
    if (ACCESS_TOKEN_KEY in changes || OUTLOOK_ACCESS_TOKEN_KEY in changes) {
      syncReminders();
    }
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
    // Also the moment a just-created event's reminders get scheduled: the
    // popup refetches right after creating one, which lands here.
    syncReminders();
  }
});

chrome.notifications.onClicked.addListener(openReminderEvent);

// "Open event" on an in-page reminder card (content-script/reminderCards.js).
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== "CALENDARIO_OPEN_EVENT" || !message.eventId) return;

  openEventInApp({
    eventId: message.eventId,
    startMs: message.startMs,
    openMode: message.openMode,
    tabId: sender.tab?.id,
    windowId: sender.tab?.windowId,
  }).then((opened) => sendResponse({ opened }));
  return true; // async response
});

// Sent by the settings page when the user switches the side panel over to the
// popup (OpenMode.jsx). The popup has to open *after* the panel has closed: a
// popup dismisses itself the moment it loses focus, and closing the panel
// hands focus back to the page — so opening it from the panel's own page,
// right before that page closes, made it flash open and vanish. The panel
// page can't wait around for this (it is closing), hence the worker does it.
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== "CALENDARIO_OPEN_POPUP") return;

  // Acknowledge right away so the panel can close itself.
  sendResponse({ ok: true });

  (async () => {
    try {
      // Make sure the toolbar popup is set before opening it (chrome.action
      // .openPopup needs one), then give the closing panel time to hand focus
      // back.
      await applyOpenMode();
      await new Promise((resolve) => setTimeout(resolve, 300));
      await chrome.action.openPopup(
        message.windowId != null ? { windowId: message.windowId } : undefined,
      );
    } catch (error) {
      // Older Chrome (< 127) or the window wasn't focused: the next toolbar
      // click opens the popup instead.
      console.error("Calendario: failed to open popup after mode switch", error);
    }
  })();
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
