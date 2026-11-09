import { AnimatePresence, motion } from "framer-motion";

import CloseSolidIcon from "../../../../assets/icons/CloseSolidIcon";
import SearchIcon from "../../../../assets/icons/SearchIcon";
import TimeClockOutlinedIcon from "../../../../assets/icons/TimeClockOutlinedIcon";
import { borderColor, subtleBgColor, textColor } from "../../../../color";
import HighlightedQueryText from "../../../Search/HighlightedQueryText";
import { clearRecentSearches, removeRecentSearch } from "../../../Search/searchUtils";

const RecentSearchesDropdown = ({
  isDropdownOpen,
  dropdownRef,
  recentSearches,
  setRecentSearches,
  activeIndex,
  setActiveIndex,
  itemRefs,
  setIsDropdownOpen,
  handleSelectRecent,
  onOpenSearch,
  accentColor,
  focusRingClass,
  t,
}) => {
  return (
    <AnimatePresence>
      {isDropdownOpen && (
        // z-40: above the day timeline's sticky "Now" pill (z-20), which
        // comes later in the page and would otherwise draw over this.
        <motion.div
          ref={dropdownRef}
          initial={{ opacity: 0, y: -6, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -6, scale: 0.98 }}
          transition={{ duration: 0.15 }}
          className="absolute left-0 right-0 top-full mt-2 z-40 rounded-xl border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg overflow-hidden"
        >
          <div className="flex items-center justify-between px-2.5 pt-2">
            <p className="text-xs font-medium uppercase tracking-wide text-gray-400 dark:text-slate-400">
              {t("recentSearches")}
            </p>
            <button
              onClick={() => {
                setRecentSearches(clearRecentSearches());
                setIsDropdownOpen(false);
              }}
              className={`text-xs font-medium ${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light} hover:opacity-80 rounded ${focusRingClass}`}
            >
              {t("clearAll")}
            </button>
          </div>
          <div className="py-1 max-h-60 overflow-y-auto">
            {recentSearches.map((recentQuery, index) => {
              const isActive = index === activeIndex;
              return (
                <div
                  key={recentQuery}
                  ref={(el) => (itemRefs.current[index] = el)}
                  onMouseEnter={() => setActiveIndex(index)}
                  className={`flex items-center rounded-lg border ${
                    isActive
                      ? `${borderColor[accentColor].light} ${borderColor[accentColor].darkMode.dark} ${subtleBgColor[accentColor].light} ${subtleBgColor[accentColor].darkMode.dark}`
                      : "border-transparent hover:bg-gray-50 dark:hover:bg-slate-800"
                  }`}
                >
                  <button
                    onClick={() => handleSelectRecent(recentQuery)}
                    className={`flex-1 min-w-0 flex items-center gap-2.5 px-2.5 py-2 text-left rounded-lg ${focusRingClass}`}
                  >
                    <TimeClockOutlinedIcon
                      width={14}
                      height={14}
                      className="shrink-0 text-gray-400 dark:text-slate-400"
                    />
                    <span className="text-sm text-gray-600 dark:text-slate-200 whitespace-nowrap overflow-hidden text-ellipsis">
                      <HighlightedQueryText query={recentQuery} />
                    </span>
                  </button>
                  <button
                    onClick={() =>
                      setRecentSearches(removeRecentSearch(recentQuery))
                    }
                    className={`shrink-0 px-2 text-gray-400 dark:text-slate-400 hover:text-gray-600 dark:hover:text-slate-200 rounded ${focusRingClass}`}
                    aria-label={`${t("cancel")} ${recentQuery}`}
                  >
                    <CloseSolidIcon className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
          <button
            onClick={() => {
              setIsDropdownOpen(false);
              onOpenSearch();
            }}
            className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-left border-t border-gray-100 dark:border-slate-800 text-sm text-gray-500 dark:text-slate-400 hover:bg-gray-50 dark:hover:bg-slate-800 ${focusRingClass}`}
          >
            <SearchIcon width={14} height={14} className="shrink-0 text-gray-400" />
            {t("searchEventsPlaceholder")}
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default RecentSearchesDropdown;
