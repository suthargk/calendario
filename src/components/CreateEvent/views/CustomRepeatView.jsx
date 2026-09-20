import dayjs from "dayjs";

import {
  CUSTOM_UNITS,
  getCustomRepeatError,
  getWeekdayOrdinal,
  MAX_REPEAT_NUMBER,
  REPEAT_TYPES,
} from "../../../utils/eventRecurrence";
import { useCreateEvent } from "../CreateEventContext";
import DateChipPicker from "../parts/DateChipPicker";
import SubHeader from "../parts/SubHeader";
import {
  ChoiceRow,
  FooterNote,
  Group,
  NumberField,
  PrimaryButton,
  Row,
  SecondaryButton,
  SectionLabel,
  Segmented,
  SheetBody,
  SheetFooter,
} from "../parts/ui";
import useAccentClasses from "../parts/useAccentClasses";
import { fill, getCustomSummary, getUnitLabel, getWeekdayName } from "../repeatLabels";

const ORDINAL_KEYS = ["ordinalFirst", "ordinalSecond", "ordinalThird", "ordinalFourth"];

const WeekdayPicker = ({ selected, onToggle, language }) => {
  const accent = useAccentClasses();

  return (
    <div className="flex justify-between px-3 py-2.5" role="group">
      {Array.from({ length: 7 }, (_, day) => {
        const isOn = selected.includes(day);
        return (
          <button
            key={day}
            type="button"
            aria-pressed={isOn}
            aria-label={getWeekdayName(day, language)}
            onClick={() => onToggle(day)}
            className={`h-7 w-7 rounded-full text-[12px] font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${accent.focus} ${
              isOn
                ? accent.solid
                : "bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-slate-700 dark:text-slate-300 dark:hover:bg-slate-600"
            }`}
          >
            {getWeekdayName(day, language, "narrow")}
          </button>
        );
      })}
    </div>
  );
};

const CustomRepeatView = () => {
  const { form, dispatch, back, t, language } = useCreateEvent();
  const { custom } = form.repeat;
  const start = dayjs(form.startDate);
  const error = getCustomRepeatError(custom, form.startDate);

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

  const { n } = getWeekdayOrdinal(start);
  const nthText = `${t(n === 5 ? "ordinalLast" : ORDINAL_KEYS[n - 1])} ${getWeekdayName(start.day(), language)}`;

  return (
    <>
      <SubHeader title={t("repeatCustomTitle")} centered />
      <SheetBody>
        <p className="text-center text-[12px] font-medium text-gray-500 dark:text-slate-400">
          {getCustomSummary(custom, form.startDate, t, language)}
        </p>

        <Group>
          <div className="flex min-h-[40px] items-center justify-between gap-3 px-3 py-1.5">
            <span className="text-[13px] text-gray-900 dark:text-slate-50">
              {t("repeatEvery")}
            </span>
            <NumberField
              value={custom.interval}
              onChange={(interval) => update({ interval })}
              max={MAX_REPEAT_NUMBER}
              label={t("repeatEvery")}
            />
          </div>
          <div className="px-3 py-2">
            <Segmented
              label={t("repeatUnit")}
              value={custom.unit}
              onChange={(unit) => update({ unit })}
              options={CUSTOM_UNITS.map((unit) => ({
                value: unit,
                label: getUnitLabel(unit, 1, t),
              }))}
            />
          </div>
        </Group>

        {custom.unit === "week" && (
          <div>
            <SectionLabel>{t("repeatOnWeekdays")}</SectionLabel>
            <Group>
              <WeekdayPicker
                selected={custom.weekdays}
                onToggle={toggleWeekday}
                language={language}
              />
            </Group>
          </div>
        )}

        {custom.unit === "month" && (
          <Group>
            <Row
              label={fill(t("repeatMonthlyOnDay"), { day: start.date() })}
              selected={custom.monthlyMode === "dayOfMonth"}
              onClick={() => update({ monthlyMode: "dayOfMonth" })}
            />
            <Row
              label={fill(t("repeatMonthlyOn"), { when: nthText })}
              selected={custom.monthlyMode === "nthWeekday"}
              onClick={() => update({ monthlyMode: "nthWeekday" })}
            />
          </Group>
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
              <DateChipPicker field="repeatEnd" ariaLabel={t("repeatEndsOn")} />
            </ChoiceRow>
            <ChoiceRow
              label={t("repeatAfter")}
              selected={custom.ends === "after"}
              onSelect={() => update({ ends: "after" })}
            >
              <NumberField
                value={custom.count}
                onChange={(count) => update({ count, ends: "after" })}
                max={MAX_REPEAT_NUMBER}
                label={t("repeatOccurrences")}
              />
              <span className="text-[13px] text-gray-500 dark:text-slate-400">
                {t("repeatOccurrences")}
              </span>
            </ChoiceRow>
          </Group>
          {error && (
            <p role="alert" className="pt-1.5 text-[11px] text-red-600 dark:text-red-400">
              {t(error)}
            </p>
          )}
          {!error && <FooterNote>{t("repeatCustomNote")}</FooterNote>}
        </div>
      </SheetBody>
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
