import { RadioDot } from "./ui";
import useAccentClasses from "../../common/useAccentClasses";

// A time zone as a radio row: its GMT offset, the city with its country
// beneath, and a radio dot. `divider` draws a hairline above the row (the
// list leaves it off next to the chosen one).
const ZoneOption = ({ zone, selected, onSelect, divider = false }) => {
  const accent = useAccentClasses();

  return (
    <div className={divider ? "border-t border-gray-100 dark:border-slate-800" : ""}>
      <button
        type="button"
        role="radio"
        aria-checked={selected}
        onClick={onSelect}
        className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${accent.focus} ${
          selected ? accent.tint : "hover:bg-gray-50 dark:hover:bg-slate-800/60"
        }`}
      >
        <span
          className={`w-[5.25rem] shrink-0 text-[12px] tabular-nums ${
            selected ? accent.text : "text-gray-500 dark:text-slate-400"
          }`}
        >
          {zone.offset}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-medium text-gray-900 dark:text-slate-50">
            {zone.city}
          </span>
          {zone.country && (
            <span className="block truncate text-[11px] text-gray-500 dark:text-slate-400">
              {zone.country}
            </span>
          )}
        </span>
        <RadioDot selected={selected} />
      </button>
    </div>
  );
};

export default ZoneOption;
