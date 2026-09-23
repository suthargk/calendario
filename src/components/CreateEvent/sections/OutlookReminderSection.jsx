import { useRef, useState } from "react";

import { AnimatePresence } from "framer-motion";

import BellOutlineIcon from "../../../assets/icons/BellOutlineIcon";
import { useCreateEvent } from "../CreateEventContext";
import AnchoredPopover from "../parts/AnchoredPopover";
import CollapsibleCard from "../parts/CollapsibleCard";
import { FieldButton } from "../parts/ui";
import useAccentClasses from "../parts/useAccentClasses";
import { formatReminder } from "../reminderUtils";

// Outlook's own reminder picker offers one fixed alert time (or none) —
// Graph's event resource has only a single reminderMinutesBeforeStart, with
// no custom message and no way to set more than one reminder (unlike
// Google's list of overrides), so this mirrors Outlook's native dropdown
// instead of Google's multi-reminder builder. The preset list and minute
// values match Outlook's own "Don't remind me" … "1 week before" options.
const OUTLOOK_REMINDER_PRESETS = [0, 5, 15, 30, 60, 120, 720, 1440, 10080];

// The flyout list itself — same anchored-popover-of-buttons pattern as
// TimeField's half-hour picker, so this reads as "our own dropdown" rather
// than a native <select>.
const ReminderOptionsPopover = ({ anchorRef, value, options, label, onSelect, onClose }) => {
  const accent = useAccentClasses();

  return (
    <AnchoredPopover
      anchorRef={anchorRef}
      label={label}
      onClose={onClose}
      width={anchorRef.current?.offsetWidth}
    >
      <ul className="max-h-64 space-y-0.5 overflow-y-auto">
        {options.map((option) => {
          const isSelected = option.value === value;
          return (
            <li key={option.value}>
              <button
                type="button"
                aria-current={isSelected || undefined}
                onClick={() => onSelect(option.value)}
                className={`w-full rounded-md px-2.5 py-1.5 text-left text-[13px] ${accent.focus} ${
                  isSelected
                    ? `${accent.tint} ${accent.text} font-semibold`
                    : "text-gray-900 hover:bg-gray-100 dark:text-slate-50 dark:hover:bg-slate-700"
                }`}
              >
                {option.label}
              </button>
            </li>
          );
        })}
      </ul>
    </AnchoredPopover>
  );
};

const OutlookReminderSection = ({ spacerRef }) => {
  const { form, setField, t } = useCreateEvent();
  const anchorRef = useRef(null);
  const [isOpen, setIsOpen] = useState(false);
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
    setIsOpen(false);
  };

  return (
    <CollapsibleCard
      icon={<BellOutlineIcon width={20} height={20} />}
      title={t("addNotification")}
      subtitle={t("notificationHint")}
      value={displayValue}
      spacerRef={spacerRef}
    >
      <div ref={anchorRef}>
        <FieldButton
          icon={<BellOutlineIcon width={15} height={15} />}
          ariaLabel={t("addNotification")}
          active={isOpen}
          onClick={() => setIsOpen((open) => !open)}
        >
          {displayValue}
        </FieldButton>
      </div>

      <AnimatePresence>
        {isOpen && (
          <ReminderOptionsPopover
            anchorRef={anchorRef}
            value={value}
            options={options}
            label={t("addNotification")}
            onSelect={handleSelect}
            onClose={() => setIsOpen(false)}
          />
        )}
      </AnimatePresence>
    </CollapsibleCard>
  );
};

export default OutlookReminderSection;
