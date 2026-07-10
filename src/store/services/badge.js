/**
 * Lets the background service worker (background.js) know about events the
 * popup just fetched, so it can update the toolbar badge immediately instead
 * of waiting for its own poll alarm to catch up with edits made directly in
 * Google Calendar.
 */
export const notifyBackgroundOfEvents = (events = []) => {
  if (typeof chrome === "undefined" || !chrome.runtime?.sendMessage) return;

  try {
    chrome.runtime.sendMessage(
      { type: "CALENDARIO_EVENTS_UPDATED", events },
      () => {
        // Swallow "Could not establish connection" style errors — the
        // background worker may be asleep momentarily; its own poll alarm
        // will catch up regardless.
        void chrome.runtime.lastError;
      },
    );
  } catch {
    // Ignore — the background worker's periodic poll will still pick this up.
  }
};
