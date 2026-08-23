import { useState } from "react";

import dayjs from "dayjs";

import { getNextMonthDate, getPrevMonthDate } from "../../../utils";

const ISO_FORMAT = "YYYY-MM-DD";

// Drives the popover's open/closed state, which month it's showing, and the
// from/to day-click logic. Values stay ISO "YYYY-MM-DD" strings in/out — the
// exact format the native `<input type="date">`s this replaced produced —
// so buildCustomDateRangeValue, the review tab's label, and
// resolveWhenChipRange all keep working unchanged.
export default function useDateRangeSelection({ from, to, onChange }) {
  const fromDay = from ? dayjs(from) : null;
  const toDay = to ? dayjs(to) : null;

  const initialView = dayjs(from || undefined);
  // Which endpoint the next day-click fills. null = popover closed.
  const [activeField, setActiveField] = useState(null);
  const [viewMonth, setViewMonth] = useState(initialView.month());
  const [viewYear, setViewYear] = useState(initialView.year());

  const openField = (field) => {
    if (activeField === field) {
      setActiveField(null);
      return;
    }
    // Land the view on the date this trigger already holds (falling back to
    // the other endpoint, then today) so the picker opens showing context
    // instead of wherever it was last left.
    const anchor =
      (field === "from" ? fromDay : toDay) || fromDay || toDay || dayjs();
    setViewMonth(anchor.month());
    setViewYear(anchor.year());
    setActiveField(field);
  };

  const closePopover = () => setActiveField(null);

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

  const handleSelectDay = ({ date, month, year }) => {
    const picked = dayjs(new Date(year, month, date));
    const pickedIso = picked.format(ISO_FORMAT);

    if (activeField === "from") {
      // A start after the current end invalidates the end — clear it and
      // stay in a from→to flow rather than keeping an inverted range.
      onChange(pickedIso, toDay && picked.isAfter(toDay, "day") ? "" : to);
      setActiveField("to");
      return;
    }

    if (fromDay && picked.isBefore(fromDay, "day")) {
      // Clicking earlier than the start while picking the end reads as
      // restarting the range from that day, same as native pickers with a
      // min= constraint refuse the inverted value.
      onChange(pickedIso, "");
      return;
    }

    onChange(from || pickedIso, pickedIso);
    // Both endpoints set — collapse so the compact row (and its Apply
    // button) comes back into focus. Re-opening restores the range view.
    closePopover();
  };

  return {
    fromDay,
    toDay,
    activeField,
    viewMonth,
    viewYear,
    openField,
    closePopover,
    handlePrevMonth,
    handleNextMonth,
    handleSelectDay,
  };
}
