import { useState } from "react";

import dayjs from "dayjs";

import NextChevron from "../../../assets/icons/NextChevron";
import PrevChevron from "../../../assets/icons/PrevChevron";
import { DATE_FORMAT } from "../createEventForm";
import { getWeekdayName } from "../repeatLabels";
import useAccentClasses from "../../common/useAccentClasses";

const WEEK_ROWS = 6;

const NavButton = ({ onClick, label, children, compact }) => {
  const accent = useAccentClasses();
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`flex ${compact ? "h-5 w-5" : "h-7 w-7"} items-center justify-center rounded-full text-gray-500 transition-colors hover:bg-gray-100 dark:text-slate-300 dark:hover:bg-slate-700 focus-visible:outline focus-visible:outline-2 ${accent.focus}`}
    >
      {children}
    </button>
  );
};

// A month calendar for picking one day. `rangeStart` (an earlier date) turns
// on a range band from it to the selection, and `minDate` greys out
// anything before it.
const MonthGrid = ({
  value,
  onChange,
  language,
  minDate,
  rangeStart,
  labels,
  compact = false,
  bare = false,
}) => {
  const accent = useAccentClasses();
  // An empty value (nothing picked yet, e.g. search's custom range) opens
  // on the current month.
  const [cursor, setCursor] = useState(() => dayjs(value || undefined).startOf("month"));
  const selected = dayjs(value);
  const today = dayjs().format(DATE_FORMAT);
  const gridStart = cursor.subtract(cursor.day(), "day");

  const days = Array.from({ length: WEEK_ROWS * 7 }, (_, index) =>
    gridStart.add(index, "day"),
  );

  return (
    <div
      className={
        bare
          ? ""
          : "rounded-lg border border-gray-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800"
      }
    >
      <div className="mb-2 flex items-center justify-between">
        <NavButton
          onClick={() => setCursor(cursor.subtract(1, "month"))}
          label={labels.previousMonth}
          compact={compact}
        >
          <PrevChevron width={compact ? 5 : 7} height={compact ? 8 : 11} />
        </NavButton>
        <span
          className={`font-semibold text-gray-900 dark:text-slate-50 ${
            compact ? "text-[11px]" : "text-[14px]"
          }`}
        >
          {new Intl.DateTimeFormat(language, {
            month: "long",
            year: "numeric",
          }).format(cursor.toDate())}
        </span>
        <NavButton
          onClick={() => setCursor(cursor.add(1, "month"))}
          label={labels.nextMonth}
          compact={compact}
        >
          <NextChevron width={compact ? 5 : 7} height={compact ? 8 : 11} />
        </NavButton>
      </div>

      <div
        className={`grid grid-cols-7 text-center font-medium text-gray-400 dark:text-slate-500 ${
          compact ? "text-[9px]" : "text-[11px]"
        }`}
      >
        {Array.from({ length: 7 }, (_, day) => (
          <span key={day} className={compact ? "py-0.5" : "py-1"}>
            {getWeekdayName(day, language, "narrow")}
          </span>
        ))}
      </div>

      <div role="grid" className="grid grid-cols-7 gap-y-0.5">
        {days.map((day) => {
          const formatted = day.format(DATE_FORMAT);
          const isSelected = formatted === value;
          const isOutside = day.month() !== cursor.month();
          const isDisabled = minDate && day.isBefore(dayjs(minDate), "day");
          const isInRange =
            rangeStart &&
            day.isAfter(dayjs(rangeStart), "day") &&
            day.isBefore(selected, "day");

          return (
            <div
              key={formatted}
              className={`flex justify-center ${isInRange ? `${accent.soft} ` : ""}`}
            >
              <button
                type="button"
                disabled={isDisabled}
                aria-pressed={isSelected}
                aria-label={formatted}
                onClick={() => onChange(formatted)}
                className={`${compact ? "h-[21px] w-[21px] text-[10px]" : "h-8 w-8 text-[13px]"} rounded-full tabular-nums transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] disabled:cursor-not-allowed disabled:opacity-30 ${accent.focus} ${
                  isSelected
                    ? `${accent.solid} font-semibold`
                    : formatted === today
                      ? `${accent.text} font-semibold`
                      : isOutside
                        ? "text-gray-300 dark:text-slate-600"
                        : "text-gray-900 hover:bg-gray-100 dark:text-slate-50 dark:hover:bg-slate-700"
                }`}
              >
                {day.date()}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default MonthGrid;
