import { useContext } from "react";

import { AccentColorContext } from "../../../App";
import { bgColor } from "../../../color";

const FilterPanelFooter = ({
  activeTab,
  resultCount,
  hasActiveFilters,
  onClearFilters,
  onClose,
  focusRingClass,
  t,
}) => {
  const { accentColor } = useContext(AccentColorContext);

  return (
    <div className="shrink-0 border-t border-gray-100 dark:border-slate-800 px-3 py-2.5 flex items-center justify-between gap-2">
      <div className="min-w-0 leading-tight">
        {/* The Review tab shows its own richer "N events found" card inline
            above this footer — repeating the same count here too would just
            be noise. */}
        {activeTab !== "review" && (
          <>
            <p className="text-xs font-semibold text-gray-700 dark:text-slate-200 truncate">
              {resultCount} {t("eventsFoundLabel")}
            </p>
            {hasActiveFilters && (
              <p className="text-[10px] text-gray-400 dark:text-slate-500 truncate">
                {t("matchingYourFilters")}
              </p>
            )}
          </>
        )}
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onClearFilters}
          disabled={!hasActiveFilters}
          className={`text-xs font-medium px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-slate-700 text-gray-600 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-800 disabled:opacity-50 disabled:hover:bg-transparent ${focusRingClass}`}
        >
          {t("resetLabel")}
        </button>
        <button
          type="button"
          onClick={onClose}
          className={`text-xs font-semibold px-3 py-1.5 rounded-lg text-white ${bgColor[accentColor].light} ${bgColor[accentColor].darkMode} ${focusRingClass}`}
        >
          {t("applyFiltersLabel")}
        </button>
      </div>
    </div>
  );
};

export default FilterPanelFooter;
