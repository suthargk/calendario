import { useState } from "react";

import dayjs from "dayjs";

import RepeatIcon from "../../../assets/icons/RepeatIcon";
import { getWeekdayOrdinal, MAX_REPEAT_NUMBER } from "../../../utils/eventRecurrence";
import { matchPreset, normalizeRule } from "../../../store/services/tasks/taskRecurrence";
import useAccentClasses from "../../common/useAccentClasses";
import { useCreateEvent } from "../../CreateEvent/CreateEventContext";
import SubHeader from "../../CreateEvent/parts/SubHeader";
import WeekdayPicker from "../../CreateEvent/parts/WeekdayPicker";
import {
  AutoHeightSheetBody,
  Group,
  PrimaryButton,
  RadioRow,
  SecondaryButton,
  SectionLabel,
  SheetFooter,
  Stepper,
} from "../../CreateEvent/parts/ui";
import { fill, getMonthDayText, getNthWeekdayText, getUnitLabel, getWeekdayName } from "../../CreateEvent/repeatLabels";
import { repeatLabel } from "./taskSheetLabels";

const UNITS = ["day", "week", "month", "year"];

// The unit names are written for sentences ("every 2 weeks"); as buttons
// they start with a capital, in scripts that have one.
const capitalize = (text, language) => text.charAt(0).toLocaleUpperCase(language) + text.slice(1);

// Every N days / weeks / months / years; for weeks, which weekdays; for
// months and years, the date ("day 10") or the weekday ("the second
// Saturday"). Edits stay here until Save.
const TaskCustomRepeatView = () => {
  const accent = useAccentClasses();
  const { form, dispatch, back, t, language, today } = useCreateEvent();
  const dueDate = form.dueDate || today;
  const due = dayjs(dueDate);
  const [rule, setRule] = useState(() => {
    const start = form.recurrence && matchPreset(form.recurrence, dueDate) ? form.recurrence : { unit: "week", interval: 1 };
    return { weekdays: [due.day()], pattern: "date", ...start };
  });
  const interval = Number(rule.interval) || 1;
  const { isLast, n } = getWeekdayOrdinal(due);
  const update = (patch) => setRule((current) => ({ ...current, ...patch }));
  const normalized = normalizeRule(rule);
  const isValid = !!normalized && (rule.unit !== "week" || normalized.weekdays.length > 0);

  const patternOptions =
    rule.unit === "month"
      ? [
          { value: "date", label: fill(t("repeatDayOfMonth"), { day: due.date() }) },
          { value: "nthWeekday", label: fill(t("repeatNthOfMonth"), { when: getNthWeekdayText(due, t, language) }) },
          ...(isLast && n === 4
            ? [{ value: "lastWeekday", label: fill(t("repeatNthOfMonth"), { when: `${t("ordinalLast")} ${getWeekdayName(due.day(), language)}` }) }]
            : []),
        ]
      : [
          { value: "date", label: getMonthDayText(due, language) },
          {
            value: "nthWeekday",
            label: fill(t("repeatNthOfYear"), {
              when: getNthWeekdayText(due, t, language),
              month: new Intl.DateTimeFormat(language, { month: "long" }).format(due.toDate()),
            }),
          },
        ];

  return (
    <>
      <SubHeader title={t("taskCustomRepeat")} centered />
      <AutoHeightSheetBody>
        <div>
          <SectionLabel>{t("taskRepeatEvery")}</SectionLabel>
          <div className="space-y-2">
            <div className="flex">
              <Stepper
                value={rule.interval}
                onChange={(value) => update({ interval: value })}
                min={1}
                max={MAX_REPEAT_NUMBER}
                label={t("repeatEvery")}
                decreaseLabel={t("repeatDecrease")}
                increaseLabel={t("repeatIncrease")}
              />
            </div>
            <div role="radiogroup" aria-label={t("repeatUnit")} className="flex h-8 w-full rounded-lg bg-gray-100 p-[3px] dark:bg-slate-700">
              {UNITS.map((unit) => {
                const isOn = rule.unit === unit;
                return (
                  <button
                    key={unit}
                    type="button"
                    role="radio"
                    aria-checked={isOn}
                    onClick={() => update({ unit })}
                    className={`min-w-0 flex-1 truncate rounded-md px-1 text-[12px] font-semibold transition-colors ${accent.focus} ${
                      isOn ? "bg-white text-gray-900 shadow dark:bg-slate-900 dark:text-slate-50" : "text-gray-500 dark:text-slate-300"
                    }`}
                  >
                    {capitalize(getUnitLabel(unit, Math.max(interval, 2), t), language)}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {rule.unit === "week" && (
          <div>
            <SectionLabel>{t("repeatOnWeekdays")}</SectionLabel>
            <WeekdayPicker
              selected={rule.weekdays}
              language={language}
              onToggle={(day) =>
                update({
                  weekdays: rule.weekdays.includes(day) ? rule.weekdays.filter((item) => item !== day) : [...rule.weekdays, day],
                })
              }
            />
          </div>
        )}

        {(rule.unit === "month" || rule.unit === "year") && (
          <div role="radiogroup" aria-label={t("repeatOnWeekdays")}>
            <Group>
              {patternOptions.map((option) => (
                <RadioRow
                  key={option.value}
                  label={option.label}
                  selected={(rule.pattern || "date") === option.value}
                  onSelect={() => update({ pattern: option.value })}
                />
              ))}
            </Group>
          </div>
        )}

        <p
          role="status"
          className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2.5 text-[13px] text-gray-800 dark:border-slate-700 dark:text-slate-200"
        >
          <RepeatIcon width={16} height={16} aria-hidden="true" className={accent.text} />
          {isValid ? repeatLabel(normalized, dueDate, t, language) : t("repeatPickWeekday")}
        </p>
      </AutoHeightSheetBody>
      <SheetFooter>
        <SecondaryButton onClick={() => back()}>{t("cancel")}</SecondaryButton>
        <PrimaryButton
          disabled={!isValid}
          onClick={() => {
            dispatch({ type: "setRecurrence", recurrence: normalized, today });
            // Back past the Repeat list too, to the form.
            back(2);
          }}
        >
          {t("taskSave")}
        </PrimaryButton>
      </SheetFooter>
    </>
  );
};

export default TaskCustomRepeatView;
