import { useContext } from "react";

import { AccentColorContext } from "../../../App";
import { borderColor, subtleBgColor, textColor } from "../../../color";
import { TONE_IDLE_CLASSES } from "./filterPanelIcons";

// Larger, icon+helper-text variant of FilterToggleButton, used for the Time
// of day row (extra context on the exact hour range) and the standalone
// "Awaiting responses"/"Conflicts"/"External attendees" toggles (extra
// context on what they actually check) — both need more than a single-line
// label to read unambiguously, unlike e.g. "Meetings" or "This week"
// elsewhere in the panel.
const TimeOfDayButton = ({
  Icon,
  iconColorClass,
  label,
  helperText,
  isActive,
  onClick,
  focusRingClass,
  fullWidth,
  tone,
}) => {
  const { accentColor } = useContext(AccentColorContext);

  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg border text-left ${
        fullWidth ? "w-full" : ""
      } ${focusRingClass} ${
        isActive
          ? `${borderColor[accentColor].light} ${borderColor[accentColor].darkMode.dark} ${subtleBgColor[accentColor].light} ${subtleBgColor[accentColor].darkMode.dark}`
          : tone
            ? TONE_IDLE_CLASSES[tone]
            : "border-gray-200 dark:border-slate-700 hover:bg-gray-50 dark:hover:bg-slate-800"
      }`}
    >
      <Icon width={14} height={14} className={`shrink-0 ${iconColorClass}`} />
      <span className="min-w-0 flex flex-col leading-tight">
        <span
          className={`text-[11px] font-medium truncate ${
            isActive
              ? `${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light}`
              : "text-gray-700 dark:text-slate-200"
          }`}
        >
          {label}
        </span>
        {helperText && (
          <span className="text-[10px] text-gray-400 dark:text-slate-500 truncate">
            {helperText}
          </span>
        )}
      </span>
    </button>
  );
};

export default TimeOfDayButton;
