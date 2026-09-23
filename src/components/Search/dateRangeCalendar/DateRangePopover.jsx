import { createPortal } from "react-dom";

import NextChevron from "../../../assets/icons/NextChevron";
import PrevChevron from "../../../assets/icons/PrevChevron";
import { textColor } from "../../../color";
import MonthGrid from "../../Calendar/MonthGrid";

const DateRangePopover = ({
  appEl,
  popoverRect,
  viewYear,
  viewMonth,
  fromDay,
  toDay,
  monthTitle,
  handlePrevMonth,
  handleNextMonth,
  handleSelectDay,
  closePopover,
  accentColor,
  focusRingClass,
  t,
}) => {
  return createPortal(
    <>
      {/* Click-outside-to-close backdrop — same pattern the shared Select and
          CalendarHeader's full-calendar popover use. Both this and the
          popover panel carry data-filter-panel-popover: they're portaled
          outside FilterPanel's own DOM subtree (into `.app`), so
          Search/index.jsx's click-outside listener needs this marker to
          recognize clicks here as "inside" rather than closing the whole
          filter panel out from under this popover. */}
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
  );
};

export default DateRangePopover;
