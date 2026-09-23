import { useContext } from "react";

import { AccentColorContext } from "../../App";
import { useTranslation } from "../../i18n";
import DateRangePopover from "./dateRangeCalendar/DateRangePopover";
import DateRangeTriggerRow from "./dateRangeCalendar/DateRangeTriggerRow";
import useDateRangePopoverPosition from "./dateRangeCalendar/useDateRangePopoverPosition";
import useDateRangeSelection from "./dateRangeCalendar/useDateRangeSelection";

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
// same target the shared Select and CalendarHeader's full-calendar popover use —
// escapes that clipping entirely, since `.app` is a plain
// `position: relative` ancestor outside FilterPanel's own clipped subtree.
const DateRangeCalendar = ({ from, to, onChange, focusRingClass }) => {
  const { language, t } = useTranslation();
  const { accentColor } = useContext(AccentColorContext);

  const {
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
  } = useDateRangeSelection({ from, to, onChange });

  const { rowRef, popoverRect } = useDateRangePopoverPosition(activeField);

  const monthTitle = new Intl.DateTimeFormat(language, {
    month: "long",
    year: "numeric",
  }).format(new Date(viewYear, viewMonth));

  const appEl = document.querySelector(".app");
  const isPopoverOpen = Boolean(activeField && popoverRect && appEl);

  return (
    <div className="space-y-1.5">
      <DateRangeTriggerRow
        rowRef={rowRef}
        fromDay={fromDay}
        toDay={toDay}
        activeField={activeField}
        openField={openField}
        language={language}
        t={t}
        accentColor={accentColor}
        focusRingClass={focusRingClass}
      />

      {isPopoverOpen && (
        <DateRangePopover
          appEl={appEl}
          popoverRect={popoverRect}
          viewYear={viewYear}
          viewMonth={viewMonth}
          fromDay={fromDay}
          toDay={toDay}
          monthTitle={monthTitle}
          handlePrevMonth={handlePrevMonth}
          handleNextMonth={handleNextMonth}
          handleSelectDay={handleSelectDay}
          closePopover={closePopover}
          accentColor={accentColor}
          focusRingClass={focusRingClass}
          t={t}
        />
      )}
    </div>
  );
};

export default DateRangeCalendar;
