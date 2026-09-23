import { WEEK_ORDER } from "../../../utils/eventRecurrence";
import { getWeekdayAbbr, getWeekdayName } from "../repeatLabels";
import useAccentClasses from "../../common/useAccentClasses";

// Mo Tu We Th Fr Sa Su. Each pill is named in full for screen readers and
// on hover, so the two Ts and Ss are never ambiguous.
const WeekdayPicker = ({ selected, onToggle, language }) => {
  const accent = useAccentClasses();

  return (
    <div className="flex gap-1" role="group">
      {WEEK_ORDER.map((day) => {
        const isOn = selected.includes(day);
        const name = getWeekdayName(day, language);
        return (
          <button
            key={day}
            type="button"
            aria-pressed={isOn}
            aria-label={name}
            title={name}
            onClick={() => onToggle(day)}
            className={`h-8 min-w-0 flex-1 rounded-lg text-[12px] font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${accent.focus} ${
              isOn
                ? accent.solid
                : "bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-slate-700 dark:text-slate-300 dark:hover:bg-slate-600"
            }`}
          >
            {getWeekdayAbbr(day, language)}
          </button>
        );
      })}
    </div>
  );
};

export default WeekdayPicker;
