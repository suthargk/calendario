// Temporary diagnostics for the recurring hourly Outlook logout — appends to
// the same chrome.storage ring buffer the background worker writes to, so
// one log shows both sides' decisions in order. Dump it with:
//   chrome.storage.local.get("outlook_debug_log", (r) => console.table(r.outlook_debug_log))
const OUTLOOK_DEBUG_LOG_KEY = "outlook_debug_log";

export const logOutlookDebug = (event, detail = {}) =>
  new Promise((resolve) => {
    if (!chrome?.storage?.local) {
      resolve();
      return;
    }
    chrome.storage.local.get([OUTLOOK_DEBUG_LOG_KEY], (result) => {
      const log = Array.isArray(result[OUTLOOK_DEBUG_LOG_KEY])
        ? result[OUTLOOK_DEBUG_LOG_KEY]
        : [];
      log.push({ at: new Date().toISOString(), src: "popup", event, ...detail });
      chrome.storage.local.set({ [OUTLOOK_DEBUG_LOG_KEY]: log.slice(-100) }, () =>
        resolve(),
      );
    });
  });
