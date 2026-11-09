import { useState } from "react";

import CloseSolidIcon from "../../../assets/icons/CloseSolidIcon";
import { DURATION_FILTER_OPTIONS, TIME_OF_DAY_FILTER_OPTIONS } from "../searchUtils";
import CustomRangePicker from "./CustomRangePicker";
import { SHEET_FIELD } from "./filterPanelConstants";
import { chipValues } from "./useDateActions";
import { OptionPill, OptionTile, Segmented, SheetSection, ToggleRow } from "./sheetParts";

// The segmented presets, then the extra ranges as pills.
const DATE_SEGMENTS = [
  { id: "", labelKey: "dateAny" },
  { id: "today", labelKey: "today" },
  { id: "tomorrow", labelKey: "tomorrow" },
  { id: "this-week", labelKey: "dateWeek" },
];
const DATE_PILLS = [
  { id: "next-week", labelKey: "nextWeek" },
  { id: "last-7-days", labelKey: "last7Days" },
  { id: "last-30-days", labelKey: "last30Days" },
];
// All-day lives in Time of day, so Length keeps only the clock lengths.
const LENGTH_OPTIONS = DURATION_FILTER_OPTIONS.filter(({ id }) => id !== "all-day");

const formatRange = ({ from, to }, language) => {
  const format = new Intl.DateTimeFormat(language, { month: "short", day: "numeric" });
  return `${format.format(new Date(`${from}T00:00`))} – ${format.format(new Date(`${to}T00:00`))}`;
};

const WhenTab = ({
  whenChip,
  timeChip,
  durationChip,
  conflictsChip,
  setWhen,
  applyWhen,
  toggleTimeOfDay,
  toggleDuration,
  toggleConflicts,
  customFrom,
  customTo,
  setCustomFrom,
  setCustomTo,
  activeCustomRange,
  applyCustomRange,
  clearCustomRange,
  language,
  focusRingClass,
  t,
}) => {
  const [isCustomOpen, setIsCustomOpen] = useState(false);
  const whenValue = whenChip?.value || "";
  const times = chipValues(timeChip);
  const lengths = chipValues(durationChip);

  return (
    <div className="space-y-5">
      <SheetSection title={t("dateFilterLabel")} hint={t("pickOne")}>
        <Segmented
          options={DATE_SEGMENTS.map(({ id, labelKey }) => ({ id, label: t(labelKey) }))}
          activeId={DATE_SEGMENTS.some(({ id }) => id === whenValue) ? whenValue : null}
          onSelect={setWhen}
          focusRingClass={focusRingClass}
        />
        <div className="flex flex-wrap gap-1.5">
          {DATE_PILLS.map(({ id, labelKey }) => (
            <OptionPill
              key={id}
              label={t(labelKey)}
              isActive={whenValue === id}
              onClick={() => applyWhen(id)}
              focusRingClass={focusRingClass}
            />
          ))}
          <OptionPill
            dashed
            label={
              activeCustomRange
                ? formatRange(activeCustomRange, language)
                : t("customRangeEllipsis")
            }
            isActive={Boolean(activeCustomRange)}
            onClick={() => setIsCustomOpen((open) => !open)}
            focusRingClass={focusRingClass}
          />
        </div>
        {isCustomOpen && (
          <div className="pt-1">
            <CustomRangePicker
              from={customFrom}
              to={customTo}
              onChange={(nextFrom, nextTo) => {
                setCustomFrom(nextFrom);
                setCustomTo(nextTo);
              }}
              language={language}
              focusRingClass={focusRingClass}
              t={t}
            >
              <button
                type="button"
                disabled={!customFrom || !customTo}
                onClick={() => {
                  applyCustomRange();
                  setIsCustomOpen(false);
                }}
                className={`shrink-0 px-3 font-semibold text-gray-700 disabled:opacity-40 disabled:hover:bg-white dark:text-[#edeff4] dark:disabled:hover:bg-[#171c28] ${SHEET_FIELD} ${focusRingClass}`}
              >
                {t("applyRange")}
              </button>
              {activeCustomRange && (
                <button
                  type="button"
                  onClick={() => {
                    clearCustomRange();
                    setIsCustomOpen(false);
                  }}
                  aria-label={t("clearCustomRange")}
                  className={`shrink-0 p-1.5 rounded text-gray-400 hover:text-gray-600 dark:text-[#8a93a6] dark:hover:text-white ${focusRingClass}`}
                >
                  <CloseSolidIcon className="w-3 h-3" />
                </button>
              )}
            </CustomRangePicker>
          </div>
        )}
      </SheetSection>

      <SheetSection title={t("timeOfDay")} hint={t("pickAny")}>
        <div className="grid grid-cols-4 gap-1.5">
          {TIME_OF_DAY_FILTER_OPTIONS.map(({ id, labelKey, helperKey }) => (
            <OptionTile
              key={id}
              label={t(labelKey)}
              helper={t(helperKey)}
              isActive={times.includes(id)}
              onClick={() => toggleTimeOfDay(id)}
              focusRingClass={focusRingClass}
            />
          ))}
        </div>
      </SheetSection>

      <SheetSection title={t("lengthLabel")} hint={t("pickAny")}>
        <div className="grid grid-cols-3 gap-1.5">
          {LENGTH_OPTIONS.map(({ id, labelKey }) => (
            <OptionTile
              key={id}
              label={t(labelKey)}
              isActive={lengths.includes(id)}
              onClick={() => toggleDuration(id)}
              focusRingClass={focusRingClass}
            />
          ))}
        </div>
      </SheetSection>

      <ToggleRow
        title={t("onlyConflicts")}
        helper={t("onlyConflictsHelper")}
        isOn={Boolean(conflictsChip)}
        onToggle={toggleConflicts}
        focusRingClass={focusRingClass}
      />
    </div>
  );
};

export default WhenTab;
