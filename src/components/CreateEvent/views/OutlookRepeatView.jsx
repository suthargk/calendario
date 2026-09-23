import { useMemo } from "react";

import dayjs from "dayjs";

import {
  CUSTOM_UNITS,
  getCustomOccurrences,
  getCustomRepeatError,
  MAX_REPEAT_NUMBER,
  REPEAT_TYPES,
} from "../../../utils/eventRecurrence";
import { useCreateEvent } from "../CreateEventContext";
import { formatDate } from "../formatters";
import DateChipPicker from "../parts/DateChipPicker";
import SubHeader from "../parts/SubHeader";
import WeekdayPicker from "../parts/WeekdayPicker";
import {
  AutoHeightSheetBody,
  ChoiceRow,
  Group,
  IosSwitch,
  PrimaryButton,
  RadioRow,
  SectionLabel,
  SelectField,
  SheetFooter,
  Stepper,
} from "../parts/ui";
import {
  fill,
  getCustomSummary,
  getMonthDayText,
  getMonthName,
  getNthWeekdayText,
  getUnitLabel,
  getWeekdayName,
} from "../repeatLabels";

// The next few dates the rule produces, so a mistake shows before Done.
const Upcoming = ({ dates, language, t }) => {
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

// Outlook's recurrence editor: unlike Google's Repeat sheet, there's no
// preset list — a single toggle turns the series on, and the same "every N
// day/week/month/year" fields as Google's custom rule are always right
// there. The only shape difference from CustomRepeatView is a third
// "on the last {weekday}" pattern choice (Graph's `index: "last"`) and no
// missing-date question, since Graph has no "move to last day" option.
const OutlookRepeatView = () => {
  const { form, dispatch, back, t, language } = useCreateEvent();
  const { repeat } = form;
  const { custom } = repeat;
  const start = dayjs(form.startDate);
  const isOn = repeat.type !== REPEAT_TYPES.NONE;
  const error = isOn ? getCustomRepeatError(custom, form.startDate) : null;
  const interval = Number(custom.interval) || 1;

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
    () => (isOn && !error ? getCustomOccurrences(custom, form.startDate, 3) : []),
    [isOn, error, custom, form.startDate],
  );

  const nthText = getNthWeekdayText(start, t, language);
  const lastText = `${t("ordinalLast")} ${getWeekdayName(start.day(), language)}`;
  const isYear = custom.unit === "year";
  const showsPattern = custom.unit === "month" || isYear;

  return (
    <>
      <SubHeader title={t("repeat")} centered />
      <AutoHeightSheetBody>
        <div className="flex items-start justify-between gap-3">
          <span className="min-w-0 flex-1 text-[13px] font-semibold leading-snug text-gray-900 dark:text-slate-50">
            {isOn ? getCustomSummary(custom, form.startDate, t, language) : t("repeatNone")}
          </span>
          <span className="shrink-0 pt-0.5">
            <IosSwitch
              label={t("repeat")}
              checked={isOn}
              onChange={(checked) =>
                dispatch({
                  type: "setRepeat",
                  patch: { type: checked ? REPEAT_TYPES.CUSTOM : REPEAT_TYPES.NONE },
                })
              }
            />
          </span>
        </div>

        {isOn && (
          <>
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
                  <RadioRow
                    label={
                      isYear
                        ? fill(t("repeatNthOfYear"), {
                            when: lastText,
                            month: getMonthName(start, language),
                          })
                        : fill(t("repeatNthOfMonth"), { when: lastText })
                    }
                    selected={custom.pattern === "lastWeekday"}
                    onSelect={() => update({ pattern: "lastWeekday" })}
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
              </Group>
            </div>

            {error ? (
              <p role="alert" className="text-[12px] text-red-600 dark:text-red-400">
                {t(error)}
              </p>
            ) : (
              <Upcoming dates={occurrences} language={language} t={t} />
            )}
          </>
        )}
      </AutoHeightSheetBody>
      <SheetFooter>
        <PrimaryButton disabled={Boolean(error)} onClick={() => back(1)}>
          {t("done")}
        </PrimaryButton>
      </SheetFooter>
    </>
  );
};

export default OutlookRepeatView;
