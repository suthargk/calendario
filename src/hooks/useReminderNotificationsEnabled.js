import { useEffect, useState } from "react";

import { getStorageValue } from "../store/services/storage";

// Mirrors REMINDER_NOTIFICATIONS_ENABLED_KEY in Setting/Appearance/
// ReminderNotifications.jsx (not imported, to keep this hook free of UI).
const KEY = "reminder_notifications_enabled";

// The Settings > "Reminder notifications" switch, kept live: a change made
// while this is mounted (e.g. from another popup or the side panel) shows up
// without reopening anything. On until the stored value says otherwise.
const useReminderNotificationsEnabled = () => {
  const [enabled, setEnabled] = useState(true);

  useEffect(() => {
    let cancelled = false;
    getStorageValue(KEY, true).then((stored) => {
      if (!cancelled) setEnabled(stored !== false);
    });

    if (typeof chrome === "undefined" || !chrome.storage?.onChanged) {
      return () => {
        cancelled = true;
      };
    }
    const onChanged = (changes, areaName) => {
      if (areaName === "local" && KEY in changes) {
        setEnabled(changes[KEY].newValue !== false);
      }
    };
    chrome.storage.onChanged.addListener(onChanged);
    return () => {
      cancelled = true;
      chrome.storage.onChanged.removeListener(onChanged);
    };
  }, []);

  return enabled;
};

export default useReminderNotificationsEnabled;
