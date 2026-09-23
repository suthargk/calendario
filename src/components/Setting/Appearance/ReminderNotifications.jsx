import { useEffect, useMemo, useState } from "react";

import { useTranslation } from "../../../i18n";
import { getStorageValue, setStorageValue } from "../../../store/services/storage";
import DropDown from "../../common/DropDown";
import Switch from "../../common/Switch";

// Both are read by the background worker (background/constants.js mirrors
// these) — it decides whether a due reminder shows at all, and when the popup
// and system notification close themselves.
export const REMINDER_NOTIFICATIONS_ENABLED_KEY = "reminder_notifications_enabled";
export const REMINDER_AUTO_CLOSE_KEY = "reminder_auto_close_seconds";

// Seconds; "0" is "never" (the reminder stays until dismissed).
const buildAutoCloseOptions = (t) => [
  { id: 1, value: "0", title: t("autoCloseNever"), default: true },
  { id: 2, value: "10", title: t("autoClose10Seconds") },
  { id: 3, value: "30", title: t("autoClose30Seconds") },
  { id: 4, value: "60", title: t("autoClose1Minute") },
  { id: 5, value: "300", title: t("autoClose5Minutes") },
  { id: 6, value: "600", title: t("autoClose10Minutes") },
];

const ReminderNotifications = () => {
  const { t } = useTranslation();
  const [enabled, setEnabled] = useState(true);
  const autoCloseOptions = useMemo(() => buildAutoCloseOptions(t), [t]);

  useEffect(() => {
    let cancelled = false;
    getStorageValue(REMINDER_NOTIFICATIONS_ENABLED_KEY, true).then((stored) => {
      if (!cancelled) setEnabled(stored !== false);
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

  // The DropDown keeps its own selection in localStorage (for the initial
  // render); the background worker can't read that, so the number of seconds
  // is mirrored into chrome.storage.local here.
  const handleAutoCloseChange = (option) => {
    setStorageValue(REMINDER_AUTO_CLOSE_KEY, Number(option?.value) || 0);
  };

  return (
    <>
      <div className="space-y-3 pt-2 flex justify-between items-center gap-3">
        <div>
          <h2 className="text-sm dark:text-slate-50">{t("reminderNotifications")}</h2>
          <p className="text-xs text-gray-600 dark:text-slate-400">
            {t("reminderNotificationsDescription")}
          </p>
        </div>

        <div>
          <Switch
            id="reminder_notifications_enabled"
            onChange={handleToggle}
            checked={enabled}
          />
        </div>
      </div>

      {enabled && (
        <div className="space-y-3 pt-2 flex justify-between items-center gap-3">
          <div>
            <h2 className="text-sm dark:text-slate-50">{t("reminderAutoClose")}</h2>
            <p className="text-xs text-gray-600 dark:text-slate-400">
              {t("reminderAutoCloseDescription")}
            </p>
          </div>

          <div className="min-w-[130px]">
            <DropDown
              options={autoCloseOptions}
              storageKey={REMINDER_AUTO_CLOSE_KEY}
              onChange={handleAutoCloseChange}
            />
          </div>
        </div>
      )}
    </>
  );
};

export default ReminderNotifications;
