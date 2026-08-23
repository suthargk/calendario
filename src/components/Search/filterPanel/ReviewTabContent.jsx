import { useContext } from "react";

import { motion } from "framer-motion";

import { AccentColorContext } from "../../../App";
import DownChevronIcon from "../../../assets/icons/DownChevronIcon";
import NextChevron from "../../../assets/icons/NextChevron";
import SearchIcon from "../../../assets/icons/SearchIcon";
import { borderColor, subtleBgColor, textColor } from "../../../color";
import { REVIEW_VISIBLE_ROW_COUNT } from "./filterPanelConstants";

const ReviewTabContent = ({
  visibleReviewRows,
  hiddenReviewRowCount,
  reviewRows,
  reviewExpanded,
  setReviewExpanded,
  setActiveTab,
  resultCount,
  focusRingClass,
  t,
}) => {
  const { accentColor } = useContext(AccentColorContext);

  return (
    <motion.div
      key="review"
      initial={{ opacity: 0, x: 8 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -8 }}
      transition={{ duration: 0.15 }}
      className="space-y-3"
    >
      <div className="rounded-lg border border-gray-200 dark:border-slate-700 divide-y divide-gray-100 dark:divide-slate-800 overflow-hidden">
        {visibleReviewRows.map((row) => (
          <button
            key={row.key}
            type="button"
            onClick={() => setActiveTab(row.tabId)}
            className={`w-full flex items-center gap-2 px-2.5 py-2 text-left hover:bg-gray-50 dark:hover:bg-slate-800 ${focusRingClass}`}
          >
            <row.Icon width={14} height={14} className="shrink-0 text-gray-400 dark:text-slate-500" />
            <span className="min-w-0 flex-1 text-xs font-medium text-gray-700 dark:text-slate-200 truncate">
              {row.label}
            </span>
            <span className="shrink-0 max-w-[45%] text-xs text-gray-500 dark:text-slate-400 truncate">
              {row.value}
            </span>
            <NextChevron className="shrink-0 w-2 h-2.5 text-gray-300 dark:text-slate-600" />
          </button>
        ))}
        {hiddenReviewRowCount > 0 && (
          <button
            type="button"
            onClick={() => setReviewExpanded(true)}
            className={`w-full flex items-center justify-between px-2.5 py-2 text-left text-xs font-medium ${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light} hover:bg-gray-50 dark:hover:bg-slate-800 ${focusRingClass}`}
          >
            {`+${hiddenReviewRowCount} ${t("moreFiltersLabel")}`}
            <DownChevronIcon width={14} height={14} />
          </button>
        )}
        {reviewExpanded && hiddenReviewRowCount === 0 && reviewRows.length > REVIEW_VISIBLE_ROW_COUNT && (
          <button
            type="button"
            onClick={() => setReviewExpanded(false)}
            className={`w-full flex items-center justify-between px-2.5 py-2 text-left text-xs font-medium ${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light} hover:bg-gray-50 dark:hover:bg-slate-800 ${focusRingClass}`}
          >
            {t("showFewerFiltersLabel")}
            <DownChevronIcon width={14} height={14} className="rotate-180" />
          </button>
        )}
      </div>

      <div
        className={`flex items-center gap-2.5 rounded-lg border p-2.5 ${borderColor[accentColor].light} ${borderColor[accentColor].darkMode.dark} ${subtleBgColor[accentColor].light} ${subtleBgColor[accentColor].darkMode.dark}`}
      >
        <SearchIcon width={14} height={14} className={`shrink-0 ${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light}`} />
        <div className="min-w-0">
          <p className="text-xs font-semibold text-gray-700 dark:text-slate-200 truncate">
            {resultCount} {t("eventsFoundLabel")}
          </p>
          <p className="text-[10px] text-gray-500 dark:text-slate-400 truncate">
            {t("matchingAllActiveFilters")}
          </p>
        </div>
      </div>
    </motion.div>
  );
};

export default ReviewTabContent;
