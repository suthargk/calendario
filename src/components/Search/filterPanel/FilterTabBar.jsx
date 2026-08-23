import { useContext } from "react";

import { motion } from "framer-motion";

import { AccentColorContext } from "../../../App";
import { textColor } from "../../../color";
import { FILTER_TABS, REVIEW_TAB } from "./filterPanelConstants";

// A bespoke pill row rather than the shared Tab component
// (CalendarTabSection/Tab.jsx): that component's label span is deliberately
// `w-max` so it never clips mid-word, which is fine when there's room to
// spare (Settings' 2-3 tabs) but fitting five tabs in this popover's
// ~320px content width needs every tab to actually shrink and truncate
// instead.
const FilterTabBar = ({ activeTab, setActiveTab, showReviewTab, focusRingClass, t }) => {
  const { accentColor } = useContext(AccentColorContext);
  const visibleTabs = showReviewTab ? [...FILTER_TABS, REVIEW_TAB] : FILTER_TABS;

  return (
    <div className="shrink-0 px-3 pt-3">
      <div className="w-full p-[3px] h-9 bg-gray-50 dark:bg-slate-800 rounded-lg shadow-inner flex gap-0.5">
        {visibleTabs.map(({ id, labelKey }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`relative z-0 flex-1 min-w-0 px-1 rounded-md text-[11px] font-medium truncate ${focusRingClass} ${
                isActive
                  ? `${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light}`
                  : "text-gray-500 dark:text-slate-400 hover:text-gray-700 dark:hover:text-slate-200"
              }`}
            >
              {/* Shared layoutId makes this pill slide/resize from its
                  previous tab's position to this one rather than the old
                  instant background swap — framer-motion tracks the single
                  "active pill" across the two buttons that (un)mount it.
                  -z-10 (rather than making the label span position:relative
                  to paint over it) keeps the label a plain, unpositioned
                  span — Chrome silently drops the "…" and hard-clips
                  instead of ellipsizing when a positioned descendant sits
                  inside a truncate/text-overflow box, which a `relative`
                  label span here triggered. The button needs its own z-0
                  (on top of the existing `relative`) for that -z-10 to
                  stay scoped to this button's own stacking context —
                  without it, the pill's negative z-index escaped past the
                  button (which wasn't a stacking context on its own) and
                  rendered behind the whole tab row's background, making it
                  invisible. */}
              {isActive && (
                <motion.span
                  layoutId="filterTabActivePill"
                  className="absolute inset-0 -z-10 bg-white dark:bg-slate-900 rounded-md shadow"
                  transition={{ type: "spring", bounce: 0.2, duration: 0.4 }}
                />
              )}
              {t(labelKey)}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default FilterTabBar;
