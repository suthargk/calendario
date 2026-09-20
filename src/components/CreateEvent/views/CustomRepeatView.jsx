import { useMemo } from "react";

import dayjs from "dayjs";

import {
  CUSTOM_UNITS,
  getCustomOccurrences,
  getCustomRepeatError,
  hasMissingDates,
  MAX_REPEAT_NUMBER,
  REPEAT_TYPES,
  WEEK_ORDER,
} from "../../../utils/eventRecurrence";
import { useCreateEvent } from "../CreateEventContext";
import { formatDate } from "../formatters";
import DateChipPicker from "../parts/DateChipPicker";
import SubHeader from "../parts/SubHeader";
import {
  AutoHeightSheetBody,
  ChoiceRow,
  Group,
  PrimaryButton,
  RadioRow,
  SecondaryButton,
  SectionLabel,
  SelectField,
  SheetFooter,
  Stepper,
} from "../parts/ui";
import useAccentClasses from "../parts/useAccentClasses";
import {
  fill,
  getCustomSummary,
  getMonthDayText,
  getMonthName,
  getNthWeekdayText,
  getUnitLabel,
  getWeekdayAbbr,
  getWeekdayName,
} from "../repeatLabels";

// Mo Tu We Th Fr Sa Su. Each pill is named in full for screen readers and
// on hover, so the two Ts and Ss are never ambiguous.
const WeekdayPicker = ({ selected, onToggle, language }) => {
  const accent = useAccentClasses();

  return (
    <div className="flex gap-1" role="group">
      {WEEK_ORDER.map((day) => {
        const isOn = selected.includes(day);
        const name = getWeekdayName(day, language);
        return (
          <button
            key={day}
            type="button"
            aria-pressed={isOn}
            aria-label={name}
            title={name}
            onClick={() => onToggle(day)}
            className={`h-8 min-w-0 flex-1 rounded-lg text-[12px] font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${accent.focus} ${
              isOn
                ? accent.solid
                : "bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-slate-700 dark:text-slate-300 dark:hover:bg-slate-600"
            }`}
          >
            {getWeekdayAbbr(day, language)}
          </button>
        );
      })}
    </div>
  );
};

// The next few dates the rule produces, so a mistake shows before Done.
const Upcoming = ({ dates, language, t }) => {
  // Years are only worth the width once the dates cross one.
  const spansYears = new Set(dates.map((date) => dayjs(date).year())).size > 1;

  return (
    <div>
      <SectionLabel>{t("repeatUpcoming")}</SectionLabel>
      {dates.length ? (
        <ul className="flex flex-wrap gap-1.5">
          {dates.map((date) => (
            <li
              key={date}
              className="rounded-md bg-gray-100 px-2 py-1 text-[12px] font-medium tabular-nums text-gray-700 dark:bg-slate-700 dark:text-slate-200"
            >
              {formatDate(date, language, { withYear: spansYears })}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[12px] text-gray-500 dark:text-slate-400">
          {t("repeatUpcomingNone")}
        </p>
      )}
    </div>
  );
};

const CustomRepeatView = () => {
  const { form, dispatch, back, t, language } = useCreateEvent();
  const { custom } = form.repeat;
  const start = dayjs(form.startDate);
  const error = getCustomRepeatError(custom, form.startDate);
  const interval = Number(custom.interval) || 1;

  // Edits write straight into the form (flagged as user-set so they stop
  // following the start date); Done only decides whether custom is the
  // active rule.
  const update = (patch) =>
    dispatch({
      type: "setRepeat",
      patch: { custom: { ...custom, ...patch }, customTouched: true },
    });

  const toggleWeekday = (day) =>
    update({
      weekdays: custom.weekdays.includes(day)
        ? custom.weekdays.filter((d) => d !== day)
        : [...custom.weekdays, day],
    });

  const occurrences = useMemo(
    () => (error ? [] : getCustomOccurrences(custom, form.startDate, 3)),
    [custom, form.startDate, error],
  );

  const nthText = getNthWeekdayText(start, t, language);
  const isYear = custom.unit === "year";
  const showsPattern = custom.unit === "month" || isYear;
  const showsMissingDate = hasMissingDates(custom, form.startDate);

  return (
    <>
      <SubHeader title={t("repeatCustomTitle")} centered />
      <AutoHeightSheetBody>
        <p
          aria-live="polite"
          className="text-center text-[13px] font-medium text-gray-900 dark:text-slate-50"
        >
          {getCustomSummary(custom, form.startDate, t, language)}
        </p>

        <div>
          <SectionLabel>{t("repeatEvery")}</SectionLabel>
          <div className="flex items-center gap-2">
            <Stepper
              value={custom.interval}
              onChange={(next) => update({ interval: next })}
              max={MAX_REPEAT_NUMBER}
              label={t("repeatEvery")}
              decreaseLabel={t("repeatDecrease")}
              increaseLabel={t("repeatIncrease")}
            />
            <div className="w-28">
              <SelectField
                label={t("repeatUnit")}
                value={custom.unit}
                onChange={(unit) => update({ unit })}
                options={CUSTOM_UNITS.map((unit) => ({
                  value: unit,
                  label: getUnitLabel(unit, interval, t),
                }))}
              />
            </div>
          </div>
        </div>

        {custom.unit === "week" && (
          <div>
            <SectionLabel>{t("repeatOnWeekdays")}</SectionLabel>
            <WeekdayPicker
              selected={custom.weekdays}
              onToggle={toggleWeekday}
              language={language}
            />
          </div>
        )}

        {showsPattern && (
          <div>
            <SectionLabel>{t("repeatOnWeekdays")}</SectionLabel>
            <Group>
              <RadioRow
                label={
                  isYear
                    ? fill(t("repeatDateOfYear"), { date: getMonthDayText(start, language) })
                    : fill(t("repeatDayOfMonth"), { day: start.date() })
                }
                selected={custom.pattern === "date"}
                onSelect={() => update({ pattern: "date" })}
              />
              <RadioRow
                label={
                  isYear
                    ? fill(t("repeatNthOfYear"), {
                        when: nthText,
                        month: getMonthName(start, language),
                      })
                    : fill(t("repeatNthOfMonth"), { when: nthText })
                }
                selected={custom.pattern === "nthWeekday"}
                onSelect={() => update({ pattern: "nthWeekday" })}
              />
            </Group>
          </div>
        )}

        {showsMissingDate && (
          <div>
            <SectionLabel>
              {t(isYear ? "repeatMissingYear" : "repeatMissingMonth")}
            </SectionLabel>
            <Group>
              <RadioRow
                label={t(isYear ? "repeatMissingSkipYear" : "repeatMissingSkipMonth")}
                selected={custom.missingDate === "skip"}
                onSelect={() => update({ missingDate: "skip" })}
              />
              <RadioRow
                label={t(isYear ? "repeatMissingFeb28" : "repeatMissingLastDay")}
                selected={custom.missingDate === "last"}
                onSelect={() => update({ missingDate: "last" })}
              />
            </Group>
          </div>
        )}

        <div>
          <SectionLabel>{t("repeatEnds")}</SectionLabel>
          <Group>
            <ChoiceRow
              label={t("repeatNever")}
              selected={custom.ends === "never"}
              onSelect={() => update({ ends: "never" })}
            />
            <ChoiceRow
              label={t("repeatEndsOnRow")}
              selected={custom.ends === "on"}
              onSelect={() => update({ ends: "on" })}
            >
              <DateChipPicker field="repeatEnd" ariaLabel={t("repeatEndsOn")} compact />
            </ChoiceRow>
            <ChoiceRow
              label={t("repeatAfter")}
              selected={custom.ends === "after"}
              onSelect={() => update({ ends: "after" })}
            >
              <Stepper
                value={custom.count}
                onChange={(count) => update({ count })}
                max={MAX_REPEAT_NUMBER}
                label={t("repeatOccurrences")}
                decreaseLabel={t("repeatDecrease")}
                increaseLabel={t("repeatIncrease")}
              />
              <span className="text-[13px] text-gray-500 dark:text-slate-400">
                {t("repeatOccurrences")}
              </span>
            </ChoiceRow>
          </Group>
        </div>

        {error ? (
          <p role="alert" className="text-[12px] text-red-600 dark:text-red-400">
            {t(error)}
          </p>
        ) : (
          <Upcoming dates={occurrences} language={language} t={t} />
        )}
      </AutoHeightSheetBody>
      <SheetFooter>
        <SecondaryButton onClick={() => back()}>{t("cancel")}</SecondaryButton>
        <PrimaryButton
          disabled={Boolean(error)}
          onClick={() => {
            dispatch({ type: "setRepeat", patch: { type: REPEAT_TYPES.CUSTOM } });
            back(2);
          }}
        >
          {t("done")}
        </PrimaryButton>
      </SheetFooter>
    </>
  );
};

export default CustomRepeatView;
