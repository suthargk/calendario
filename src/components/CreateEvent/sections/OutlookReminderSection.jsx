import BellOutlineIcon from "../../../assets/icons/BellOutlineIcon";
import { useCreateEvent } from "../CreateEventContext";
import CollapsibleCard from "../parts/CollapsibleCard";
import ReminderNotificationsOffNotice from "../parts/ReminderNotificationsOffNotice";
import Select from "../../common/Select";
import { FieldButton } from "../parts/ui";
import { formatReminder } from "../reminderUtils";

// Outlook's own reminder picker offers one fixed alert time (or none) —
// Graph's event resource has only a single reminderMinutesBeforeStart, with
// no custom message and no way to set more than one reminder (unlike
// Google's list of overrides), so this mirrors Outlook's native dropdown
// instead of Google's multi-reminder builder. The preset list and minute
// values match Outlook's own "Don't remind me" … "1 week before" options.
const OUTLOOK_REMINDER_PRESETS = [0, 5, 15, 30, 60, 120, 720, 1440, 10080];

const OutlookReminderSection = ({ spacerRef }) => {
  const { form, setField, t } = useCreateEvent();
  const reminders = form.reminders;

  const value =
    reminders === null ? "default" : reminders.length === 0 ? "none" : String(reminders[0].minutes);
  const displayValue =
    reminders === null
      ? t("reminderDefault")
      : reminders.length === 0
        ? t("reminderNone")
        : formatReminder(reminders[0].minutes, t);

  const options = [
    { value: "default", label: t("reminderDefault") },
    { value: "none", label: t("reminderNone") },
    ...OUTLOOK_REMINDER_PRESETS.map((minutes) => ({
      value: String(minutes),
      label: formatReminder(minutes, t),
    })),
  ];

  const handleSelect = (next) => {
    if (next === "default") setField({ reminders: null });
    else if (next === "none") setField({ reminders: [] });
    else setField({ reminders: [{ minutes: Number(next) }] });
  };

  return (
    <CollapsibleCard
      icon={<BellOutlineIcon width={20} height={20} />}
      title={t("addNotification")}
      subtitle={t("notificationHint")}
      foldedSubtitle={displayValue}
      spacerRef={spacerRef}
    >
      <Select value={value} options={options} label={t("addNotification")} onChange={handleSelect}>
        {({ isOpen, toggle }) => (
          <FieldButton
            icon={<BellOutlineIcon width={15} height={15} />}
            ariaLabel={t("addNotification")}
            active={isOpen}
            onClick={toggle}
          >
            {displayValue}
          </FieldButton>
        )}
      </Select>

      <ReminderNotificationsOffNotice hasReminders={!!reminders?.length} />
    </CollapsibleCard>
  );
};

export default OutlookReminderSection;
