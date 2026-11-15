/* exported openEventInApp, openAppWithRequest, parseReminderKey, PENDING_OPEN_EVENT_KEY, PENDING_APP_REQUEST_KEY */

/**
 * Opens Calendario (the side panel or the popup, per the user's open-mode
 * setting) showing one specific event. The panel/popup is a separate page
 * that can't be handed arguments, so the request is left in
 * chrome.storage.local under PENDING_OPEN_EVENT_KEY for the app to pick up
 * — on boot when it was closed, or live through storage.onChanged when it is
 * already open (see src/appParts/useOpenEventRequest.js).
 *
 * chrome.sidePanel.open() is only honored inside the user gesture that
 * triggered it (see the long comment at the top of sidePanel.js), so
 * nothing here may await before it: the request is written with a
 * fire-and-forget set() and the open call follows in the same tick.
 */

const PENDING_OPEN_EVENT_KEY = "pending_open_event";
// Anything else the app should do once it opens — today, text to add from
// the right-click menu or the address bar (see background/quickAdd.js).
// Mirrored in src/appParts/usePendingAppRequest.js.
const PENDING_APP_REQUEST_KEY = "pending_app_request";

// Reminder keys end in `:<eventId>:<startMs>:<minutes>` (see
// buildReminderEntries in notifications.js), which lets a notification click
// recover the event without an async storage read that would cost the click
// its user gesture. Parsed from the end because calendar ids may vary.
const parseReminderKey = (key) => {
  const parts = String(key).split(":");
  if (parts.length < 4) return null;
  const startMs = Number(parts[parts.length - 2]);
  const eventId = parts[parts.length - 3];
  return eventId && Number.isFinite(startMs) ? { eventId, startMs } : null;
};

const openSidePanelForEvent = ({ tabId, windowId }) => {
  if (!chrome.sidePanel) return Promise.reject(new Error("No side panel API"));
  // (WINDOW_ID_CURRENT is negative: not a real id to track panels by.)
  const isRealWindow = windowId != null && windowId >= 0;
  // Already (believed) open in that window: the app is listening and will
  // react to the request on its own, so don't re-set its path — that would
  // reload it. open() is still called, since the flag can be stale and it
  // does nothing to a panel that really is open.
  const isMarkedOpen = isRealWindow && openSidePanelWindowIds.has(windowId);

  const popupPath = chrome.runtime.getManifest().action?.default_popup;
  if (tabId != null && !isMarkedOpen) {
    chrome.sidePanel
      .setOptions({ tabId, enabled: true, path: `${popupPath}?view=sidepanel` })
      .catch(() => {});
  }
  if (isRealWindow) markSidePanelOpen(windowId, true);
  return chrome.sidePanel
    .open(tabId != null ? { tabId } : { windowId })
    .catch((error) => {
      if (isRealWindow) markSidePanelOpen(windowId, false);
      throw error;
    });
};

// Chrome 127+. Needs the window to be focused, and can refuse — callers fall
// back to opening the event's web page.
const openPopupForEvent = ({ windowId }) => {
  if (!chrome.action?.openPopup) {
    return Promise.reject(new Error("openPopup unavailable"));
  }
  return chrome.action.openPopup(windowId != null ? { windowId } : undefined);
};

// Resolves true once Calendario was asked to open, false if every way of
// opening it failed. The first attempt is started synchronously, in the
// caller's own tick, so it still counts as part of the user's click — see the
// file comment. Only the fallbacks (which run after an attempt has already
// failed) are chained.
const openEventInApp = ({ eventId, startMs, openMode, tabId, windowId }) => {
  chrome.storage.local.set({
    [PENDING_OPEN_EVENT_KEY]: { eventId, startMs, at: Date.now() },
  });

  return openAppSurface({ openMode, tabId, windowId }).then((opened) => {
    if (!opened) chrome.storage.local.remove(PENDING_OPEN_EVENT_KEY);
    return opened;
  });
};

// Leaves `request` for the app and opens it the way the user chose. When
// that can't be done (no user gesture left, an unfocused window), Calendario
// opens in a tab instead, so the request is never lost.
const openAppWithRequest = (request, { openMode, tabId, windowId }) => {
  chrome.storage.local.set({
    [PENDING_APP_REQUEST_KEY]: { ...request, at: Date.now() },
  });
  return openAppSurface({ openMode, tabId, windowId }).then((opened) => {
    if (opened) return true;
    const popupPath = chrome.runtime.getManifest().action?.default_popup || "index.html";
    return chrome.tabs
      .create({ url: chrome.runtime.getURL(`${popupPath}?view=sidepanel`) })
      .then(() => true, () => false);
  });
};

const openAppSurface = ({ openMode, tabId, windowId }) => {
  // Only the surface the user chose. Falling back to the other one would
  // open Calendario somewhere they've set it not to open; if this one can't
  // open, the caller falls back to the event's web page instead.
  const attempts = [
    openMode === "sidepanel" ? openSidePanelForEvent : openPopupForEvent,
  ];

  const run = (index) => {
    let attempt;
    try {
      attempt = attempts[index]({ tabId, windowId });
    } catch (error) {
      attempt = Promise.reject(error);
    }
    return attempt.then(
      () => true,
      (error) => {
        console.error(
          `Calendario: opening the app failed (${attempts[index].name}, mode ${openMode})`,
          error,
        );
        return index + 1 < attempts.length ? run(index + 1) : false;
      },
    );
  };

  return run(0);
};
