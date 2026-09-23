const hasChromeStorage = () =>
  typeof chrome !== "undefined" && chrome.storage && chrome.storage.local;

export const getStorageValue = (key, fallback = null) =>
  new Promise((resolve) => {
    if (!hasChromeStorage()) {
      resolve(fallback);
      return;
    }

    chrome.storage.local.get([key], (result) => {
      resolve(
        Object.prototype.hasOwnProperty.call(result, key)
          ? result[key]
          : fallback
      );
    });
  });

export const setStorageValue = (key, value) =>
  new Promise((resolve) => {
    if (!hasChromeStorage()) {
      resolve();
      return;
    }

    chrome.storage.local.set({ [key]: value }, () => resolve());
  });

export const ENABLED_CALENDAR_IDS_KEY = "enabled_calendar_ids";
export const OUTLOOK_ENABLED_CALENDAR_IDS_KEY = "outlook_enabled_calendar_ids";
// The last {provider, calendarId} chosen in the create-event sheet's
// calendar picker — remembered so the sheet reopens on it next time.
export const LAST_SELECTED_CALENDAR_KEY = "last_selected_calendar";
