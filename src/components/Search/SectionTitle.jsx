import { useContext } from "react";

import { AccentColorContext } from "../../App";
import { textColor } from "../../color";

// `accent` distinguishes a search result's date-group headers (Today,
// Tomorrow, month names) from the browse page's plain gray section titles
// (Quick filters, Recent searches, ...) — only the former pick up the user's
// accent color.
const SectionTitle = ({ children, action, accent }) => {
  const { accentColor } = useContext(AccentColorContext);

  return (
    <div className="flex items-center justify-between px-2.5">
      <h3
        className={`text-[11px] font-medium uppercase tracking-wide ${
          accent
            ? `${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light}`
            : "text-gray-400 dark:text-slate-400"
        }`}
      >
        {children}
      </h3>
      {action}
    </div>
  );
};

export default SectionTitle;
