import { motion } from "framer-motion";

import CloseSolidIcon from "../../assets/icons/CloseSolidIcon";
import GoogleMeetIcon from "../../assets/icons/GoogleMeetIcon";
import OutlookIcon from "../../assets/icons/OutlookIcon";
import SparkleIcon from "../../assets/icons/SparkleIcon";
import TimeClockOutlinedIcon from "../../assets/icons/TimeClockOutlinedIcon";
import ZoomIcon from "../../assets/icons/ZoomIcon";
import { borderColor, subtleBgColor, textColor } from "../../color";
import { clearRecentSearches, removeRecentSearch } from "./searchUtils";
import { QUICK_FILTERS, QUICK_FILTER_ACCENT_INTERACTIVE } from "./searchPageConstants";
import HighlightedQueryText from "./HighlightedQueryText";
import SectionTitle from "./SectionTitle";

// The browse-mode shortcuts shown while the query is empty: one-click quick
// filters, recent searches, suggested searches, and the upcoming-events
// list — everything the filter panel offers at a coarser zoom level.
const BrowseSection = ({
  accentColor,
  focusRingClass,
  handleChipRowKeyDown,
  applyQuickQuery,
  recentSearches,
  setRecentSearches,
  suggestions,
  upcomingEvents,
  renderEventRow,
  t,
}) => (
  <motion.div
    key="browse"
    initial={{ opacity: 0, y: -6 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, y: -6 }}
    transition={{ duration: 0.15 }}
    className="space-y-4"
  >
    <div className="space-y-1.5">
      <SectionTitle>{t("quickFilters")}</SectionTitle>
      <div
        className="flex flex-wrap gap-1.5 px-2.5"
        onKeyDown={handleChipRowKeyDown}
      >
        {QUICK_FILTERS.map(
          ({ labelKey, query: filterQuery, Icon, isPrimary, iconColorClass }) => (
            <button
              key={labelKey}
              onClick={() => applyQuickQuery(filterQuery)}
              className={`flex items-center gap-1.5 text-[11px] font-medium px-2 py-1.5 rounded-xl border whitespace-nowrap ${focusRingClass} ${
                isPrimary
                  ? `${borderColor[accentColor].light} ${borderColor[accentColor].darkMode.dark} ${subtleBgColor[accentColor].light} ${subtleBgColor[accentColor].darkMode.dark} ${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light} ${QUICK_FILTER_ACCENT_INTERACTIVE[accentColor]}`
                  : "border-gray-200 dark:border-slate-700 text-gray-700 dark:text-slate-200 hover:bg-gray-50 dark:hover:bg-slate-800"
              }`}
            >
              <Icon
                width={14}
                height={14}
                className={`shrink-0 ${isPrimary ? "" : iconColorClass}`}
              />
              <span>{t(labelKey)}</span>
            </button>
          ),
        )}
      </div>
    </div>

    {recentSearches.length > 0 && (
      <div className="space-y-1">
        <SectionTitle
          action={
            <button
              onClick={() => setRecentSearches(clearRecentSearches())}
              className={`text-xs font-medium ${textColor[accentColor].dark} ${textColor[accentColor].darkMode.light} hover:opacity-80 rounded ${focusRingClass}`}
            >
              {t("clearAll")}
            </button>
          }
        >
          {t("recentSearches")}
        </SectionTitle>
        <div>
          {recentSearches.map((recentQuery) => (
            <div
              key={recentQuery}
              className="flex items-center rounded-lg hover:bg-gray-50 dark:hover:bg-slate-800"
            >
              <button
                onClick={() => applyQuickQuery(recentQuery)}
                className={`flex-1 min-w-0 flex items-center gap-2.5 px-2.5 py-2 text-left rounded-lg ${focusRingClass}`}
              >
                <TimeClockOutlinedIcon
                  width={14}
                  height={14}
                  className="shrink-0 text-gray-400 dark:text-slate-400"
                />
                <span className="text-xs text-gray-600 dark:text-slate-200 whitespace-nowrap overflow-hidden text-ellipsis">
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
          ))}
        </div>
      </div>
    )}

    {suggestions.length > 0 && (
      <div className="space-y-1.5">
        <SectionTitle>{t("suggestions")}</SectionTitle>
        <div
          className="flex flex-wrap gap-1.5 px-2.5"
          onKeyDown={handleChipRowKeyDown}
        >
          {suggestions.map(({ title, provider }, index) => (
            <button
              key={title}
              onClick={() => applyQuickQuery(title)}
              className={`flex items-center gap-1.5 max-w-full text-[11px] px-2 py-1.5 rounded-xl border border-gray-200 dark:border-slate-700 text-gray-600 dark:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-800 ${focusRingClass}`}
            >
              {index === 0 ? (
                <SparkleIcon
                  width={13}
                  height={13}
                  className="shrink-0 text-amber-500 dark:text-amber-400"
                />
              ) : provider === "outlook" ? (
                <OutlookIcon width={13} height={13} className="shrink-0" />
              ) : provider === "zoom" ? (
                <ZoomIcon width={13} height={13} className="shrink-0" />
              ) : (
                <GoogleMeetIcon width={13} height={13} className="shrink-0" />
              )}
              <span className="whitespace-nowrap overflow-hidden text-ellipsis">
                {title}
              </span>
            </button>
          ))}
        </div>
      </div>
    )}

    <div className="space-y-1">
      <SectionTitle>{t("upcomingEvents")}</SectionTitle>
      {upcomingEvents.length ? (
        <div className="space-y-0.5">
          {upcomingEvents.map((event, index) => renderEventRow(event, index))}
        </div>
      ) : (
        <p className="text-xs text-gray-400 dark:text-slate-400 px-2.5 py-1">
          {t("noUpcomingEvents")}
        </p>
      )}
    </div>
  </motion.div>
);

export default BrowseSection;
