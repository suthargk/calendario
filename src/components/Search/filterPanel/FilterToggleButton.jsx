import { useContext } from "react";

import { AccentColorContext } from "../../../App";
import { borderColor, subtleBgColor, textColor } from "../../../color";

// Each option's icon keeps its own fixed color regardless of selection —
// same convention the browse page's QUICK_FILTERS already uses — so a row
// of buttons reads as a set of distinct, memorable glyphs rather than
// turning uniformly gray/accent on state changes. Selection itself is
// communicated by the button's border/background, not by recoloring the
// icon.
const FilterToggleButton = ({ Icon, iconColorClass, label, isActive, onClick, focusRingClass }) => {
  const { accentColor } = useContext(AccentColorContext);

  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-1 text-[11px] font-medium px-2 py-1 rounded-lg border whitespace-nowrap ${focusRingClass} ${
        isActive
          ? `${borderColor[accentColor].light} ${borderColor[accentColor].darkMode.dark} ${subtleBgColor[accentColor].light} ${subtleBgColor[accentColor].darkMode.dark} ${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light}`
          : "border-gray-200 dark:border-slate-700 text-gray-600 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-800"
      }`}
    >
      {Icon && <Icon width={12} height={12} className={`shrink-0 ${iconColorClass || ""}`} />}
      {label}
    </button>
  );
};

export default FilterToggleButton;
