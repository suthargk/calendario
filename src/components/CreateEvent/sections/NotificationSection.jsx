import { useEffect, useState } from "react";

import BellOutlineIcon from "../../../assets/icons/BellOutlineIcon";
import CloseSolidIcon from "../../../assets/icons/CloseSolidIcon";
import DownChevronIcon from "../../../assets/icons/DownChevronIcon";
import PlusIcon from "../../../assets/icons/PlusIcon";
import { MAX_REMINDER_MINUTES, MAX_REMINDERS } from "../createEventForm";
import { useCreateEvent } from "../CreateEventContext";
import CollapsibleCard from "../parts/CollapsibleCard";
import ReminderNotificationsOffNotice from "../parts/ReminderNotificationsOffNotice";
import Select from "../../common/Select";
import { LinkButton } from "../parts/ui";
import useAccentClasses from "../../common/useAccentClasses";
import {
  formatReminder,
  REMINDER_PRESETS,
  REMINDER_UNITS,
  splitMinutes,
  toMinutes,
} from "../reminderUtils";
import { fill, getUnitLabel } from "../repeatLabels";

const METHODS = ["popup", "email"];

const FIELD =
  "h-8 rounded-lg border border-gray-200 bg-white text-[13px] text-gray-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-50";

const getRemindersValue = (reminders, t) => {
  if (reminders === null) return t("reminderDefault");
  if (!reminders.length) return t("reminderNone");
  return reminders.length === 1
    ? formatReminder(reminders[0].minutes, t)
    : fill(t("remindersCount"), { n: reminders.length });
};

// One reminder: an amount and unit ("10 minutes"), how it's delivered, and a
// remove button. The amount is typed, so it keeps its own text while it's
// mid-edit (empty, or a number on its way to the one meant) and only reaches
// the form once it's a valid value.
const ReminderRow = ({ reminder, onChange, onRemove }) => {
  const accent = useAccentClasses();
  const { t } = useCreateEvent();
  const { value, unit } = splitMinutes(reminder.minutes);
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);

  const maxFor = (candidate) =>
    Math.floor(
      MAX_REMINDER_MINUTES / REMINDER_UNITS.find((entry) => entry.unit === candidate).minutes,
    );

  return (
    <div className="flex items-center gap-1.5">
      <div className={`${FIELD} flex min-w-0 flex-[1.15] items-center`}>
        <input
          inputMode="numeric"
          value={text}
          aria-label={t("reminderAmount")}
          onFocus={(e) => e.target.select()}
          onBlur={() => setText(String(value))}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, "").slice(0, 4);
            setText(digits);
            if (!digits) return;
            const amount = Math.min(Number(digits), maxFor(unit));
            onChange({ minutes: toMinutes(amount, unit) });
          }}
          className={`h-full w-9 shrink-0 rounded-l-lg bg-transparent pl-2.5 text-left tabular-nums outline-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${accent.focus}`}
        />
        <Select
          value={unit}
          label={t("reminderUnit")}
          onChange={(nextUnit) =>
            onChange({ minutes: toMinutes(Math.min(value, maxFor(nextUnit)), nextUnit) })
          }
          options={REMINDER_UNITS.map((entry) => ({
            value: entry.unit,
            label: getUnitLabel(entry.unit, value, t),
          }))}
          className="h-full min-w-0 flex-1"
        >
          {({ isOpen, toggle }) => (
            <button
              type="button"
              onClick={toggle}
              aria-label={t("reminderUnit")}
              aria-expanded={isOpen}
              className={`flex h-full w-full items-center justify-between gap-1 rounded-r-lg pl-1 pr-2 text-left outline-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${accent.focus}`}
            >
              <span className="truncate">{getUnitLabel(unit, value, t)}</span>
              <DownChevronIcon width={12} height={12} className="shrink-0 text-gray-400 dark:text-slate-500" />
            </button>
          )}
        </Select>
      </div>
      <Select
        value={reminder.method}
        label={t("reminderMethod")}
        onChange={(method) => onChange({ method })}
        options={METHODS.map((method) => ({
          value: method,
          label: t(method === "email" ? "reminderEmail" : "reminderPopup"),
        }))}
        className="min-w-0 flex-1"
      >
        {({ isOpen, toggle }) => (
          <button
            type="button"
            onClick={toggle}
            aria-label={t("reminderMethod")}
            aria-expanded={isOpen}
            className={`${FIELD} flex h-8 w-full items-center justify-between gap-1 pl-2.5 pr-2 text-left outline-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 ${accent.focus}`}
          >
            <span className="truncate">
              {t(reminder.method === "email" ? "reminderEmail" : "reminderPopup")}
            </span>
            <DownChevronIcon width={14} height={14} className="shrink-0 text-gray-400 dark:text-slate-500" />
          </button>
        )}
      </Select>
      <button
        type="button"
        onClick={onRemove}
        aria-label={t("remove")}
        className={`shrink-0 rounded-full text-gray-400 hover:text-gray-600 dark:text-slate-500 dark:hover:text-slate-300 focus-visible:outline focus-visible:outline-2 ${accent.focus}`}
      >
        <CloseSolidIcon width={16} height={16} />
      </button>
    </div>
  );
};

const NotificationSection = ({ spacerRef }) => {
  const { form, setField, t } = useCreateEvent();
  const reminders = form.reminders || [];
  const isFull = reminders.length >= MAX_REMINDERS;

  // A new reminder starts at the first common lead time that isn't taken.
  const addReminder = () => {
    const minutes =
      REMINDER_PRESETS.find(
        (preset) => !reminders.some((r) => r.method === "popup" && r.minutes === preset),
      ) ?? REMINDER_PRESETS[0];
    setField({
      reminders: [...reminders, { id: crypto.randomUUID(), minutes, method: "popup" }],
    });
  };

  const updateReminder = (id, patch) =>
    setField({
      reminders: reminders.map((reminder) =>
        reminder.id === id ? { ...reminder, ...patch } : reminder,
      ),
    });

  const removeReminder = (id) =>
    setField({ reminders: reminders.filter((reminder) => reminder.id !== id) });

  return (
    <CollapsibleCard
      icon={<BellOutlineIcon width={20} height={20} />}
      title={t("addNotification")}
      subtitle={t("notificationHint")}
      foldedSubtitle={getRemindersValue(form.reminders, t)}
      spacerRef={spacerRef}
    >
      {form.reminders === null ? (
        <p className="text-[11px] text-gray-500 dark:text-slate-400">{t("reminderDefaultNote")}</p>
      ) : reminders.length === 0 ? (
        <p className="text-[11px] text-gray-500 dark:text-slate-400">{t("reminderNone")}</p>
      ) : (
        <div className="space-y-1.5">
          {reminders.map((reminder) => (
            <ReminderRow
              key={reminder.id}
              reminder={reminder}
              onChange={(patch) => updateReminder(reminder.id, patch)}
              onRemove={() => removeReminder(reminder.id)}
            />
          ))}
        </div>
      )}

      <ReminderNotificationsOffNotice hasReminders={reminders.length > 0} />

      <div className="flex items-center justify-between gap-3">
        <LinkButton
          icon={<PlusIcon width={14} height={14} />}
          disabled={isFull}
          onClick={addReminder}
        >
          {t(form.reminders === null || reminders.length === 0 ? "addNotification" : "addAnotherNotification")}
        </LinkButton>
        {form.reminders !== null && (
          <button
            type="button"
            onClick={() => setField({ reminders: null })}
            className="text-[11px] font-medium text-gray-500 hover:text-gray-700 dark:text-slate-400 dark:hover:text-slate-200"
          >
            {t("reminderUseDefault")}
          </button>
        )}
      </div>

      {form.reminders !== null && (
        <p className="text-[11px] text-gray-500 dark:text-slate-400">
          {isFull ? t("reminderLimit") : t("reminderMaxNote")}
        </p>
      )}
    </CollapsibleCard>
  );
};

export default NotificationSection;
