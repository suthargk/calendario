import { useState } from "react";

import dayjs from "dayjs";

import { SET_CALENDAR_DATE } from "../../../store/actions";
import { fetchEventsAPI, fetchHolidayAPI } from "../../../store/services/utils";
import { getNextMonthDate, getPrevMonthDate } from "../../../utils";

// Browsing months/years here is purely local state — nothing is dispatched
// to Redux and no events/holidays are fetched until a specific day is
// clicked in MonthGrid. That keeps stepping through many months (or years,
// in the year view) free of the fetch-per-step behavior the old popover had.
// Because this component only exists while the popover is mounted (its
// parent renders it conditionally), every open starts fresh from whatever
// is actually selected — any unsaved browsing is naturally discarded on close.
export default function useCalendarNavigation({
  currentFullDate,
  dispatch,
  onClose,
  setIsEventSectionLoading,
  setIsHolidaySectionLoading,
  language,
}) {
  const [mode, setMode] = useState("month"); // "month" | "year"
  const [viewMonth, setViewMonth] = useState(currentFullDate.month);
  const [viewYear, setViewYear] = useState(currentFullDate.year);

  const today = dayjs();
  // The Today button reflects whether the actual selected date is today —
  // not just whether the browsed view happens to be sitting on today's
  // month, which would light it up even while a different day is selected.
  const isTodaySelected =
    currentFullDate.date === today.date() &&
    currentFullDate.month === today.month() &&
    currentFullDate.year === today.year();

  const handlePrevMonth = () => {
    const { prevMonth, prevYear } = getPrevMonthDate(viewMonth - 1, viewYear);
    setViewMonth(prevMonth);
    setViewYear(prevYear);
  };

  const handleNextMonth = () => {
    const { nextMonth, nextYear } = getNextMonthDate(viewMonth + 1, viewYear);
    setViewMonth(nextMonth);
    setViewYear(nextYear);
  };

  const handleSelectMonth = (monthIndex) => {
    setViewMonth(monthIndex);
    setMode("month");
  };

  const handleSelectDay = ({ date, month, year }) => {
    const target = dayjs(new Date(year, month, date));
    dispatch({ type: SET_CALENDAR_DATE, payload: target });

    // The store only holds the currently displayed month, same as the
    // "go to date" flow in Search — jumping to another month needs a
    // dedicated refetch.
    if (month !== currentFullDate.month || year !== currentFullDate.year) {
      fetchEventsAPI(year, month, setIsEventSectionLoading);
      fetchHolidayAPI(year, month, setIsHolidaySectionLoading);
    }

    onClose();
  };

  // "Today" is a decisive jump, not a browse step — it should actually
  // select today (like clicking today's cell would) rather than just
  // scrolling the view there and leaving the real selection untouched.
  const handleToday = () => {
    handleSelectDay({
      date: today.date(),
      month: today.month(),
      year: today.year(),
    });
  };

  const title =
    mode === "month"
      ? new Intl.DateTimeFormat(language, {
          month: "long",
          year: "numeric",
        }).format(new Date(viewYear, viewMonth))
      : String(viewYear);

  return {
    mode,
    setMode,
    viewMonth,
    viewYear,
    setViewYear,
    isTodaySelected,
    handlePrevMonth,
    handleNextMonth,
    handleSelectMonth,
    handleSelectDay,
    handleToday,
    title,
  };
}
