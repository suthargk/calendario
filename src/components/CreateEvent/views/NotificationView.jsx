import { useState } from "react";

import TrashIcon from "../../../assets/icons/TrashIcon";
import { MAX_REMINDER_MINUTES, MAX_REMINDERS } from "../createEventForm";
import { useCreateEvent } from "../CreateEventContext";
import {
  formatReminder,
  isValidReminderMinutes,
  REMINDER_PRESETS,
  REMINDER_UNITS,
  toMinutes,
} from "../reminderUtils";
import { getUnitLabel } from "../repeatLabels";
import SubHeader from "../parts/SubHeader";
import {
  FooterNote,
  Group,
  NumberField,
  PrimaryButton,
  SecondaryButton,
  SectionLabel,
  Segmented,
  SheetBody,
  SheetFooter,
  ValueChip,
} from "../parts/ui";
import useAccentClasses from "../parts/useAccentClasses";

const METHODS = ["popup", "email"];

const NotificationView = () => {
  const accent = useAccentClasses();
  const { form, setField, back, t } = useCreateEvent();
  const reminders = form.reminders || [];
  const [method, setMethod] = useState("popup");
  const [amount, setAmount] = useState(15);
  const [unit, setUnit] = useState("minute");
  const [error, setError] = useState(null);

  const isFull = reminders.length >= MAX_REMINDERS;

  const addReminder = (minutes) => {
    if (!isValidReminderMinutes(minutes)) {
      setError("reminderInvalid");
      return;
    }
    if (reminders.some((r) => r.minutes === minutes && r.method === method)) {
      setError("reminderDuplicate");
      return;
    }
    setError(null);
    setField({ reminders: [...reminders, { id: crypto.randomUUID(), minutes, method }] });
  };

  const removeReminder = (id) =>
    setField({ reminders: reminders.filter((reminder) => reminder.id !== id) });

  return (
    <>
      <SubHeader title={t("notifications")} />
      <SheetBody>
        <div>
          <SectionLabel>{t("reminders")}</SectionLabel>
          {form.reminders === null ? (
            <Group>
              <p className="px-3 py-2.5 text-[12px] text-gray-500 dark:text-slate-400">
                {t("reminderDefaultNote")}
              </p>
            </Group>
          ) : reminders.length === 0 ? (
            <Group>
              <p className="px-3 py-2.5 text-[12px] text-gray-500 dark:text-slate-400">
                {t("reminderNone")}
              </p>
            </Group>
          ) : (
            <Group>
              {reminders.map((reminder) => (
                <div
                  key={reminder.id}
                  className="flex min-h-[40px] items-center gap-3 px-3 py-1.5"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] text-gray-900 dark:text-slate-50">
                      {formatReminder(reminder.minutes, t)}
                    </span>
                    <span className="block text-[11px] text-gray-500 dark:text-slate-400">
                      {t(reminder.method === "email" ? "reminderEmail" : "reminderPopup")}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => removeReminder(reminder.id)}
                    aria-label={t("remove")}
                    className={`flex h-8 w-8 items-center justify-center rounded-full text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 focus-visible:outline focus-visible:outline-2 ${accent.focus}`}
                  >
                    <TrashIcon width={15} height={15} />
                  </button>
                </div>
              ))}
            </Group>
          )}
        </div>

        <div className="space-y-3">
          <SectionLabel>{t("addNotification")}</SectionLabel>
          <Segmented
            label={t("reminderMethod")}
            value={method}
            onChange={setMethod}
            options={METHODS.map((value) => ({
              value,
              label: t(value === "email" ? "reminderEmail" : "reminderPopup"),
            }))}
          />
          <div className="flex flex-wrap gap-1.5">
            {REMINDER_PRESETS.map((minutes) => (
              <ValueChip key={minutes} onClick={() => !isFull && addReminder(minutes)}>
                {formatReminder(minutes, t)}
              </ValueChip>
            ))}
          </div>

          <Group>
            <div className="flex items-center justify-between gap-2 px-3 py-2">
              <span className="text-[13px] text-gray-900 dark:text-slate-50">
                {t("reminderAmount")}
              </span>
              <NumberField
                value={amount}
                onChange={setAmount}
                min={0}
                max={MAX_REMINDER_MINUTES}
                label={t("reminderAmount")}
              />
            </div>
            <div className="px-3 py-2">
              <Segmented
                label={t("reminderUnit")}
                value={unit}
                onChange={setUnit}
                options={REMINDER_UNITS.map(({ unit: value }) => ({
                  value,
                  label: getUnitLabel(value, 2, t),
                }))}
              />
            </div>
          </Group>
          <button
            type="button"
            disabled={isFull || amount === ""}
            onClick={() => addReminder(toMinutes(Number(amount), unit))}
            className={`w-full rounded-lg border border-gray-200 bg-white py-2 text-[13px] font-semibold transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 focus-visible:outline focus-visible:outline-2 ${accent.text} ${accent.focus}`}
          >
            {t("addReminder")}
          </button>
          {error && (
            <p role="alert" className="text-[11px] text-red-600 dark:text-red-400">
              {t(error)}
            </p>
          )}
          <FooterNote>{isFull ? t("reminderLimit") : t("reminderMaxNote")}</FooterNote>
        </div>
      </SheetBody>
      <SheetFooter>
        {form.reminders !== null && (
          <SecondaryButton onClick={() => setField({ reminders: null })}>
            {t("reminderUseDefault")}
          </SecondaryButton>
        )}
        <PrimaryButton onClick={back}>{t("done")}</PrimaryButton>
      </SheetFooter>
    </>
  );
};

export default NotificationView;
