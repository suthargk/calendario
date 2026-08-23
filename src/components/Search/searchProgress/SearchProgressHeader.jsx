import { AnimatePresence, motion } from "framer-motion";

import CheckedIcon from "../../../assets/icons/CheckedIcon";
import DownChevronIcon from "../../../assets/icons/DownChevronIcon";
import SpinnerIcon from "../../../assets/icons/SpinnerIcon";
import { textColor } from "../../../color";
import { useTranslation } from "../../../i18n";

const SearchProgressHeader = ({
  isLoading,
  hasFailures,
  sources,
  doneCount,
  failedCount,
  succeededCount,
  accountsCount,
  totalEventsFound,
  isExpanded,
  setIsExpanded,
  accentColor,
  focusRingClass,
}) => {
  const { t } = useTranslation();

  return (
    <div
      className={`flex items-start gap-2 px-1.5 py-1.5 rounded-lg ${
        isLoading
          ? ""
          : `border-b dark:border-slate-800 ${
              hasFailures
                ? "bg-amber-50/70 dark:bg-transparent border-amber-100"
                : "bg-green-50/70 dark:bg-transparent border-green-100"
            }`
      }`}
    >
      <span
        className={`shrink-0 flex items-center justify-center w-5 h-5 mt-0.5 rounded-full overflow-hidden transition-colors duration-200 ${
          isLoading
            ? "bg-gray-100 dark:bg-slate-700"
            : hasFailures
              ? "bg-amber-100 dark:bg-amber-500/20 dark:ring-1 dark:ring-amber-400/40"
              : "bg-green-100 dark:bg-green-500/20 dark:ring-1 dark:ring-green-400/40"
        }`}
      >
        <AnimatePresence mode="wait" initial={false}>
          {isLoading ? (
            <motion.span
              key="spinner"
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.5 }}
              transition={{ duration: 0.15 }}
              className="flex items-center justify-center"
            >
              <SpinnerIcon className="w-3 h-3 animate-spin text-gray-400 dark:text-slate-400" />
            </motion.span>
          ) : (
            <motion.span
              key="check"
              initial={{ opacity: 0, scale: 0.3, rotate: -45 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              exit={{ opacity: 0, scale: 0.3 }}
              transition={{ type: "spring", stiffness: 500, damping: 22 }}
              className="flex items-center justify-center"
            >
              <CheckedIcon
                width={10}
                height={10}
                className={
                  hasFailures
                    ? "text-amber-600 dark:text-amber-300"
                    : "text-green-600 dark:text-green-300"
                }
              />
            </motion.span>
          )}
        </AnimatePresence>
      </span>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-gray-700 dark:text-white truncate">
            {isLoading
              ? t("searchingFullCalendar")
              : hasFailures
                ? `${succeededCount} ${t("of")} ${sources.length} ${t("calendarsSearchedPartial")}`
                : t("allCalendarsSearched")}
          </p>
          {!isLoading && sources.length > 0 && (
            <button
              type="button"
              onClick={() => setIsExpanded((prev) => !prev)}
              aria-expanded={isExpanded}
              className={`shrink-0 inline-flex items-center gap-1 rounded-lg border border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-2 pr-1.5 py-1 text-[11px] font-medium hover:bg-gray-50 dark:hover:bg-slate-800 ${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light} ${focusRingClass}`}
            >
              {isExpanded ? t("hideSummary") : t("viewSummary")}
              <DownChevronIcon
                width={12}
                height={12}
                className={`shrink-0 transition-transform duration-150 ${isExpanded ? "rotate-180" : ""}`}
              />
            </button>
          )}
        </div>
        <p className="text-[10px] text-gray-400 dark:text-slate-500">
          {isLoading
            ? `${doneCount}/${sources.length} ${t("calendarsResponded")}`
            : hasFailures
              ? `${failedCount} ${failedCount === 1 ? t("calendarCouldntBeSearched") : t("calendarsCouldntBeSearched")}`
              : `${accountsCount} ${accountsCount === 1 ? t("accountWord") : t("accountsWord")} · ${sources.length} ${sources.length === 1 ? t("calendarWord") : t("calendarsWord")} · ${totalEventsFound} ${t("eventsFoundLabel")}`}
        </p>
      </div>
    </div>
  );
};

export default SearchProgressHeader;
