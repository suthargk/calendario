import { useEffect, useMemo, useState } from "react";

import { useTranslation } from "../../../i18n";
import { getStorageValue, setStorageValue } from "../../../store/services/storage";
import Switch from "../../common/Switch";
import Select from "../../common/Select";

// Both are read by the background worker (background/constants.js mirrors
// these) — it decides whether a due reminder shows at all, and when the popup
// and system notification close themselves.
export const REMINDER_NOTIFICATIONS_ENABLED_KEY = "reminder_notifications_enabled";
export const REMINDER_AUTO_CLOSE_KEY = "reminder_auto_close_seconds";

// Seconds; 0 is "never" (the reminder stays until dismissed).
const buildAutoCloseOptions = (t) => [
  { value: 0, label: t("autoCloseNever") },
  { value: 10, label: t("autoClose10Seconds") },
  { value: 30, label: t("autoClose30Seconds") },
  { value: 60, label: t("autoClose1Minute") },
  { value: 300, label: t("autoClose5Minutes") },
  { value: 600, label: t("autoClose10Minutes") },
];

const ReminderNotifications = () => {
  const { t } = useTranslation();
  const [enabled, setEnabled] = useState(true);
  const [autoCloseSeconds, setAutoCloseSeconds] = useState(0);
  const autoCloseOptions = useMemo(() => buildAutoCloseOptions(t), [t]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      getStorageValue(REMINDER_NOTIFICATIONS_ENABLED_KEY, true),
      getStorageValue(REMINDER_AUTO_CLOSE_KEY, 0),
    ]).then(([storedEnabled, storedAutoClose]) => {
      if (cancelled) return;
      setEnabled(storedEnabled !== false);
      setAutoCloseSeconds(Number(storedAutoClose) || 0);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleToggle = () => {
    const nextValue = !enabled;
    setEnabled(nextValue);
    setStorageValue(REMINDER_NOTIFICATIONS_ENABLED_KEY, nextValue);
  };

  // chrome.storage.local is the source of truth: the background worker reads
  // this number of seconds from there to decide when to close a reminder.
  const handleAutoCloseChange = (seconds) => {
    setAutoCloseSeconds(seconds);
    setStorageValue(REMINDER_AUTO_CLOSE_KEY, seconds);
  };

  return (
    <>
      <div className="flex justify-between items-start gap-4">
        <div className="min-w-0">
          <h2 className="text-sm dark:text-slate-50">{t("reminderNotifications")}</h2>
          <p className="text-xs text-gray-600 dark:text-slate-400">
            {t("reminderNotificationsDescription")}
          </p>
        </div>

        <div className="shrink-0">
          <Switch
            id="reminder_notifications_enabled"
            onChange={handleToggle}
            checked={enabled}
          />
        </div>
      </div>

      {enabled && (
        <div className="flex justify-between items-start gap-4">
          <div className="min-w-0">
            <h2 className="text-sm dark:text-slate-50">{t("reminderAutoClose")}</h2>
            <p className="text-xs text-gray-600 dark:text-slate-400">
              {t("reminderAutoCloseDescription")}
            </p>
          </div>

          <div className="w-[130px] shrink-0">
            <Select
              value={autoCloseSeconds}
              label={t("reminderAutoClose")}
              options={autoCloseOptions}
              onChange={handleAutoCloseChange}
            />
          </div>
        </div>
      )}
    </>
  );
};

export default ReminderNotifications;
