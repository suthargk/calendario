import { useContext, useEffect, useState } from "react";

import { AccentColorContext } from "../../../App";
import { outlineColor } from "../../../color";
import ToolTip from "../../common/ToolTip";

// Shared prev/next chevron button flanking the day strip. Auto-dismisses
// its own hover tooltip after a couple of seconds, same as the original
// inline timers did per-button.
const DayStripNavButton = ({ direction, Icon, tooltipText, onClick, justify }) => {
  const { accentColor } = useContext(AccentColorContext);
  const [isHovered, setIsHovered] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsHovered(false), 2000);
    return () => clearTimeout(timer);
  }, [isHovered]);

  return (
    <div
      style={{ height: "inherit" }}
      className={`flex items-center bg-white dark:bg-slate-900 w-[32px] ${justify || ""}`}
    >
      <button
        onClick={onClick}
        className={`relative p-1.5 rounded-full border border-gray-200 dark:border-slate-600 dark:bg-slate-700 bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark}`}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onFocus={() => setIsHovered(true)}
        onBlur={() => setIsHovered(false)}
      >
        <Icon width={11} height={11} />
        {isHovered && <ToolTip direction={direction} text={tooltipText} />}
      </button>
    </div>
  );
};

export default DayStripNavButton;
