import AnchoredPopover from "../../common/AnchoredPopover";
import MonthGrid from "./MonthGrid";

// A month calendar hanging from a date chip.
const DatePopover = ({
  anchorRef,
  value,
  minDate,
  rangeStart,
  language,
  labels,
  onSelect,
  onClose,
}) => (
  <AnchoredPopover anchorRef={anchorRef} label={labels.title} onClose={onClose}>
    <MonthGrid
      bare
      value={value}
      minDate={minDate}
      rangeStart={rangeStart}
      language={language}
      labels={labels}
      onChange={onSelect}
    />
  </AnchoredPopover>
);

export default DatePopover;
