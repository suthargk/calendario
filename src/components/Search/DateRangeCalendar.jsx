import { useContext, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import dayjs from "dayjs";

import { AccentColorContext } from "../../App";
import CalendarIcon from "../../assets/icons/CalendarIcon";
import NextChevron from "../../assets/icons/NextChevron";
import PrevChevron from "../../assets/icons/PrevChevron";
import { borderColor, subtleBgColor, textColor } from "../../color";
import { useTranslation } from "../../i18n";
import { getNextMonthDate, getPrevMonthDate } from "../../utils";
import MonthGrid from "../Calendar/MonthGrid";

const ISO_FORMAT = "YYYY-MM-DD";
// Minimum breathing room (px) kept between the popover and the app's own
// edges when the trigger row sits near either side.
const EDGE_MARGIN = 8;
// The popover's rendered height is fixed regardless of locale or which dates
// are selected — MonthGrid always lays out the same 6 rows (see its own
// ROWS constant) plus one weekday header row and this component's month
// title bar. Measured empirically at ~229px; kept as a constant (rather
// than measuring the mounted popover, à la DropDown.jsx's menuRef) since
// there's nothing variable here to actually measure — the position needs to
// be decided in the same tick the popover starts rendering, before a ref to
// it would exist anyway.
const ESTIMATED_POPOVER_HEIGHT = 236;

// In-house replacement for the two native `<input type="date">`s the custom
// range row used to render — the browser's picker can't be styled, doesn't
// follow the app's accent color/dark mode, and shows no relationship between
// the two dates. Renders From/To trigger buttons; clicking either portals a
// floating month-grid popover (the same grid the main calendar popover uses,
// in its `range` mode) into `.app`, positioned under the trigger row.
//
// Portaled rather than rendered inline: the trigger row lives inside
// FilterPanel's `overflow-y-auto` tab content, which would clip an
// absolutely-positioned popover the moment it's taller than the remaining
// scroll viewport (as an inline version was). Portaling into `.app` — the
// same target DropDown.jsx and CalendarHeader's full-calendar popover already
// use — escapes that clipping entirely, since `.app` is a plain
// `position: relative` ancestor outside FilterPanel's own clipped subtree.
//
// Values stay ISO "YYYY-MM-DD" strings in/out — the exact format the native
// inputs produced — so buildCustomDateRangeValue, the review tab's label,
// and resolveWhenChipRange all keep working unchanged.
const DateRangeCalendar = ({ from, to, onChange, focusRingClass }) => {
  const { language, t } = useTranslation();
  const { accentColor } = useContext(AccentColorContext);

  const rowRef = useRef(null);
  // Which endpoint the next day-click fills. null = popover closed.
  const [activeField, setActiveField] = useState(null);
  const [popoverRect, setPopoverRect] = useState(null); // { top, left, width }
  const initialView = dayjs(from || undefined);
  const [viewMonth, setViewMonth] = useState(initialView.month());
  const [viewYear, setViewYear] = useState(initialView.year());

  const fromDay = from ? dayjs(from) : null;
  const toDay = to ? dayjs(to) : null;

  // Anchors the popover to the trigger row's current on-screen position,
  // expressed relative to `.app` (the portal target, itself the
  // position:relative element every coordinate here is measured against).
  // Re-run on open, on resize, and on scroll — scroll events don't bubble
  // but do reach a capture-phase window listener from any scrollable
  // ancestor, which is exactly the case here (FilterPanel's tab content
  // scrolls independently of the page).
  const measurePosition = () => {
    const rowEl = rowRef.current;
    const appEl = document.querySelector(".app");
    if (!rowEl || !appEl) return;

    const rowRect = rowEl.getBoundingClientRect();
    const appRect = appEl.getBoundingClientRect();
    const left = Math.min(
      Math.max(EDGE_MARGIN, rowRect.left - appRect.left),
      appRect.width - rowRect.width - EDGE_MARGIN
    );

    const spaceBelow = appRect.bottom - rowRect.bottom;
    const spaceAbove = rowRect.top - appRect.top;
    // Prefer opening below (natural reading direction); flip above only
    // when there isn't room below and there's more room above — same
    // heuristic DropDown.jsx already uses for its own menu placement.
    const openAbove =
      spaceBelow < ESTIMATED_POPOVER_HEIGHT + EDGE_MARGIN &&
      spaceAbove > spaceBelow;

    setPopoverRect({
      top: openAbove
        ? Math.max(
            EDGE_MARGIN,
            rowRect.top - appRect.top - ESTIMATED_POPOVER_HEIGHT - 6
          )
        : rowRect.bottom - appRect.top + 6,
      left,
      width: rowRect.width,
    });
  };

  useLayoutEffect(() => {
    if (!activeField) return undefined;
    measurePosition();
    window.addEventListener("resize", measurePosition);
    window.addEventListener("scroll", measurePosition, true);
    return () => {
      window.removeEventListener("resize", measurePosition);
      window.removeEventListener("scroll", measurePosition, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeField]);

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

  const formatTriggerDate = (day) =>
    new Intl.DateTimeFormat(language, {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(day.toDate());

  const monthTitle = new Intl.DateTimeFormat(language, {
    month: "long",
    year: "numeric",
  }).format(new Date(viewYear, viewMonth));

  const triggerClasses = (isOpen) =>
    `flex-1 min-w-0 flex items-center gap-1.5 text-xs px-2 py-1.5 border rounded-lg dark:bg-slate-800 ${focusRingClass} ${
      isOpen
        ? `${borderColor[accentColor].light} ${borderColor[accentColor].darkMode.dark} ${subtleBgColor[accentColor].light} ${subtleBgColor[accentColor].darkMode.dark}`
        : "border-gray-200 dark:border-slate-700"
    }`;

  const renderTrigger = (field, day, label) => (
    <button
      type="button"
      onClick={() => openField(field)}
      aria-label={label}
      aria-expanded={activeField === field}
      className={triggerClasses(activeField === field)}
    >
      <CalendarIcon
        width={12}
        height={12}
        className="shrink-0 text-gray-400 dark:text-slate-500"
      />
      <span
        className={`truncate ${
          day
            ? "text-gray-700 dark:text-slate-200"
            : "text-gray-400 dark:text-slate-500"
        }`}
      >
        {day ? formatTriggerDate(day) : label}
      </span>
    </button>
  );

  const appEl = document.querySelector(".app");
  const isPopoverOpen = Boolean(activeField && popoverRect && appEl);

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1.5" ref={rowRef}>
        {renderTrigger("from", fromDay, t("fromDate"))}
        <span className="text-xs text-gray-400 dark:text-slate-500">–</span>
        {renderTrigger("to", toDay, t("toDate"))}
      </div>

      {isPopoverOpen &&
        createPortal(
          <>
            {/* Click-outside-to-close backdrop — same pattern DropDown.jsx
                and CalendarHeader's full-calendar popover use. Both this and
                the popover panel carry data-filter-panel-popover: they're
                portaled outside FilterPanel's own DOM subtree (into `.app`),
                so Search/index.jsx's click-outside listener needs this
                marker to recognize clicks here as "inside" rather than
                closing the whole filter panel out from under this popover. */}
            <div
              data-filter-panel-popover
              className="absolute inset-0 z-40"
              onClick={closePopover}
            />
            <div
              data-filter-panel-popover
              style={{
                position: "absolute",
                top: popoverRect.top,
                left: popoverRect.left,
                width: Math.max(popoverRect.width, 240),
              }}
              className="z-50 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl p-2 select-none"
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.stopPropagation();
                  closePopover();
                }
              }}
            >
              <div className="flex justify-between items-center px-1 pb-1">
                <p className="text-xs font-semibold text-gray-700 dark:text-slate-200">
                  {monthTitle}
                </p>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    className={`p-1 rounded ${focusRingClass}`}
                    onClick={handlePrevMonth}
                    aria-label={t("previousMonth")}
                  >
                    <PrevChevron
                      width={9}
                      height={11}
                      className={`${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light}`}
                    />
                  </button>
                  <button
                    type="button"
                    className={`p-1 rounded ${focusRingClass}`}
                    onClick={handleNextMonth}
                    aria-label={t("nextMonth")}
                  >
                    <NextChevron
                      width={9}
                      height={11}
                      className={`${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light}`}
                    />
                  </button>
                </div>
              </div>
              <MonthGrid
                viewYear={viewYear}
                viewMonth={viewMonth}
                range={{ from: fromDay, to: toDay }}
                onSelectDay={handleSelectDay}
              />
            </div>
          </>,
          appEl
        )}
    </div>
  );
};

export default DateRangeCalendar;
