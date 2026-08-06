import { useContext } from "react";

import dayjs from "dayjs";

import { AccentColorContext } from "../../App";
import {
  bgColor,
  outlineColor,
  ringColor,
  subtleBgColor,
  textColor,
} from "../../color";
import { getRowDates } from "../../utils";
import CalendarWeekdays from "./CalendarWeekdays";

const ROWS = 6;

const MonthDayCell = ({ rowDate, isToday, isSelected, isInRange, onSelect }) => {
  const { accentColor } = useContext(AccentColorContext);

  return (
    <td
      className={`text-center p-0.5 ${
        rowDate.isPrevMonthDate || rowDate.isNextMonthDate ? "opacity-20" : ""
      }`}
    >
      <button
        onClick={onSelect}
        className={`relative w-6 h-6 mx-auto flex items-center justify-center rounded-full cursor-pointer transition text-xs hover:scale-125 hover:z-10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark} ${
          isSelected
            ? `${bgColor[accentColor].light} text-white hover:brightness-110`
            : isToday
            ? `font-semibold ${textColor[accentColor].dark} ring-1 ${ringColor[accentColor].dark} ${ringColor[accentColor].darkMode.dark} hover:bg-gray-100 dark:hover:bg-slate-700`
            : isInRange
            ? `${subtleBgColor[accentColor].light} ${subtleBgColor[accentColor].darkMode.dark} ${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light} hover:brightness-95`
            : "hover:bg-gray-100 dark:hover:bg-slate-700"
        }`}
      >
        {rowDate.date}
      </button>
    </td>
  );
};

// A pure, local-state-driven month grid: given only a year/month to display
// it computes its own layout (no Redux dependency), so browsing months in
// the popover never touches the app's actual selected date or triggers a
// fetch — only onSelectDay does that, in the parent.
//
// Two selection modes: the main calendar popover passes a single
// `selectedDate`; the search filters' custom-range picker instead passes
// `range` ({ from, to } dayjs values, either possibly null) — the endpoints
// render as selected pills and the days between them get a subtle tint.
const MonthGrid = ({ viewYear, viewMonth, selectedDate, onSelectDay, range }) => {
  const monthStart = dayjs(new Date(viewYear, viewMonth, 1));
  const firstDayOfMonth = Number(monthStart.format("d"));
  const daysInMonth = monthStart.daysInMonth();
  const daysInPreviousMonth = monthStart.subtract(1, "month").daysInMonth();
  const today = dayjs();

  const resolveCellDate = (rowDate) => {
    if (rowDate.isNextMonthDate) {
      return viewMonth === 11
        ? { date: rowDate.date, month: 0, year: viewYear + 1 }
        : { date: rowDate.date, month: viewMonth + 1, year: viewYear };
    }
    if (rowDate.isPrevMonthDate) {
      return viewMonth === 0
        ? { date: rowDate.date, month: 11, year: viewYear - 1 }
        : { date: rowDate.date, month: viewMonth - 1, year: viewYear };
    }
    return { date: rowDate.date, month: viewMonth, year: viewYear };
  };

  return (
    <table className="mx-auto w-full text-xs">
      <thead>
        <CalendarWeekdays />
      </thead>
      <tbody>
        {new Array(ROWS).fill(null).map((_, rowIndex) => {
          const rowDates = getRowDates(
            rowIndex,
            firstDayOfMonth,
            daysInMonth,
            daysInPreviousMonth
          );

          return (
            <tr key={rowIndex} className="text-gray-800 dark:text-slate-200">
              {rowDates.map((rowDate, index) => {
                const cellDate = resolveCellDate(rowDate);
                const cellDay = dayjs(
                  new Date(cellDate.year, cellDate.month, cellDate.date)
                );
                const isToday =
                  today.date() === cellDate.date &&
                  today.month() === cellDate.month &&
                  today.year() === cellDate.year;
                const isSelected = range
                  ? Boolean(
                      (range.from && cellDay.isSame(range.from, "day")) ||
                        (range.to && cellDay.isSame(range.to, "day"))
                    )
                  : selectedDate.date === cellDate.date &&
                    selectedDate.month === cellDate.month &&
                    selectedDate.year === cellDate.year;
                const isInRange = Boolean(
                  range?.from &&
                    range?.to &&
                    cellDay.isAfter(range.from, "day") &&
                    cellDay.isBefore(range.to, "day")
                );

                return (
                  <MonthDayCell
                    key={index}
                    rowDate={rowDate}
                    isToday={isToday}
                    isSelected={isSelected}
                    isInRange={isInRange}
                    onSelect={() => onSelectDay(cellDate)}
                  />
                );
              })}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
};

export default MonthGrid;
