import AlertCircleIcon from "../../../assets/icons/AlertCircleIcon";
import useReminderNotificationsEnabled from "../../../hooks/useReminderNotificationsEnabled";
import { useCreateEvent } from "../CreateEventContext";

// A heads-up (not a blocker) shown under the reminder timings when the
// global "Reminder notifications" switch in Settings is off: the reminders
// are still saved on the event, but Calendario won't pop anything up for
// them. `hasReminders` is whether the person has actually added a timing.
const ReminderNotificationsOffNotice = ({ hasReminders }) => {
  const { t } = useCreateEvent();
  const enabled = useReminderNotificationsEnabled();

  if (enabled || !hasReminders) return null;

  return (
    <div
      role="status"
      className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
    >
      <AlertCircleIcon width={16} height={16} className="mt-px shrink-0" />
      <p className="text-[12px] leading-snug">{t("reminderNotificationsOffNotice")}</p>
    </div>
  );
};

export default ReminderNotificationsOffNotice;
