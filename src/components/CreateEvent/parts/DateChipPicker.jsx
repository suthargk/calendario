import { useCallback, useRef, useState } from "react";

import { AnimatePresence } from "framer-motion";

import CalendarIcon from "../../../assets/icons/CalendarIcon";
import { useCreateEvent } from "../CreateEventContext";
import { getDateFieldConfig } from "../dateFields";
import { formatDate } from "../formatters";
import DatePopover from "./DatePopover";
import { FieldButton } from "./ui";

// A date field that opens a floating calendar under itself; picking a day
// applies it straight away and closes the calendar.
const DateChipPicker = ({ field, ariaLabel, compact = false }) => {
  const ctx = useCreateEvent();
  const { form, t, language } = ctx;
  const anchorRef = useRef(null);
  const [isOpen, setIsOpen] = useState(false);
  const close = useCallback(() => setIsOpen(false), []);
  const config = getDateFieldConfig(field, form);

  return (
    <div ref={anchorRef}>
      <FieldButton
        icon={<CalendarIcon width={15} height={15} />}
        onClick={() => setIsOpen((open) => !open)}
        active={isOpen}
        ariaLabel={ariaLabel}
        compact={compact}
      >
        {formatDate(config.value, language, { withWeekday: !compact })}
      </FieldButton>
      <AnimatePresence>
        {isOpen && (
          <DatePopover
            anchorRef={anchorRef}
            value={config.value}
            minDate={config.minDate}
            rangeStart={config.rangeStart}
            language={language}
            labels={{
              title: ariaLabel,
              previousMonth: t("previousMonth"),
              nextMonth: t("nextMonth"),
            }}
            onSelect={(date) => {
              config.apply(date, ctx);
              close();
            }}
            onClose={close}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default DateChipPicker;
