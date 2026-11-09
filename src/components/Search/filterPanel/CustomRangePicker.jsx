import { useCallback, useContext, useRef, useState } from "react";

import { AnimatePresence } from "framer-motion";

import { AccentColorContext } from "../../../App";
import CalendarIcon from "../../../assets/icons/CalendarIcon";
import DatePopover from "../../CreateEvent/parts/DatePopover";
import { formatDate } from "../../CreateEvent/formatters";
import { ACCENT_SELECTED, accentClass } from "../../common/accentStyles";
import { SHEET_FIELD, SHEET_FIELD_SHAPE } from "./filterPanelConstants";

// One From/To chip with the create-event sheet's floating month calendar
// (DatePopover), so both date pickers behave the same. Picking a day applies
// it and closes the calendar.
const DateChip = ({ value, placeholder, minDate, rangeStart, onPick, language, focusRingClass, t }) => {
  const { accentColor } = useContext(AccentColorContext);
  const anchorRef = useRef(null);
  const [isOpen, setIsOpen] = useState(false);
  const close = useCallback(() => setIsOpen(false), []);

  return (
    <div ref={anchorRef} className="flex-1 min-w-0">
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-label={placeholder}
        aria-expanded={isOpen}
        className={`w-full flex items-center gap-1.5 px-2.5 text-left ${focusRingClass} ${
          isOpen ? `${SHEET_FIELD_SHAPE} ${accentClass(ACCENT_SELECTED, accentColor)}` : SHEET_FIELD
        }`}
      >
        <CalendarIcon width={12} height={12} className="shrink-0 text-gray-400 dark:text-[#8a93a6]" />
        <span
          className={`truncate tabular-nums ${value ? "text-gray-800 dark:text-[#edeff4]" : "text-gray-400 dark:text-[#8a93a6]"}`}
        >
          {value ? formatDate(value, language, { withWeekday: false, withYear: false }) : placeholder}
        </span>
      </button>
      <AnimatePresence>
        {isOpen && (
          <DatePopover
            anchorRef={anchorRef}
            value={value}
            minDate={minDate}
            rangeStart={rangeStart}
            language={language}
            labels={{
              title: placeholder,
              previousMonth: t("previousMonth"),
              nextMonth: t("nextMonth"),
            }}
            onSelect={(date) => {
              onPick(date);
              close();
            }}
            onClose={close}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

// The When tab's custom range: From and To date chips in one row, with the
// tab's own actions (Apply, clear) after them. To can't be before From
// (earlier days are greyed out, and the days between are banded, like the
// create-event end date); moving From past To drags To along with it. Dates
// are "YYYY-MM-DD", the same as buildCustomDateRangeValue takes.
const CustomRangePicker = ({ from, to, onChange, language, focusRingClass, t, children }) => (
  <div className="flex items-center gap-1.5">
    <DateChip
      value={from}
      placeholder={t("fromDate")}
      onPick={(date) => onChange(date, to && to < date ? date : to)}
      language={language}
      focusRingClass={focusRingClass}
      t={t}
    />
    <DateChip
      value={to}
      placeholder={t("toDate")}
      minDate={from || undefined}
      rangeStart={from || undefined}
      onPick={(date) => onChange(from || date, date)}
      language={language}
      focusRingClass={focusRingClass}
      t={t}
    />
    {children}
  </div>
);

export default CustomRangePicker;
