import { motion } from "framer-motion";

import CloseSolidIcon from "../../assets/icons/CloseSolidIcon";
import TimeClockOutlinedIcon from "../../assets/icons/TimeClockOutlinedIcon";
import { textColor } from "../../color";
import { clearRecentSearches, removeRecentSearch } from "./searchUtils";
import { groupByDay } from "./dayGroups";
import DayHeading from "./DayHeading";
import HighlightedQueryText from "./HighlightedQueryText";
import NextUpCard from "./NextUpCard";
import SectionTitle from "./SectionTitle";
import UpcomingClearState from "./UpcomingClearState";

// The browse-mode shortcuts shown while the query is empty: the next-up
// card, recent searches, and the upcoming-events list. The date
// quick filters live in the tab row above (SearchQuickTabs).
const BrowseSection = ({
  accentColor,
  focusRingClass,
  handleToggleEventDetail,
  expandedCardRef,
  applyQuickQuery,
  recentSearches,
  setRecentSearches,
  upcomingEvents,
  renderEventRow,
  language,
  selectedCalendarKeys,
  filterableSources,
  setWhenFilter,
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
    <NextUpCard
      upcomingEvents={upcomingEvents}
      accentColor={accentColor}
      focusRingClass={focusRingClass}
      handleToggleEventDetail={handleToggleEventDetail}
      expandedCardRef={expandedCardRef}
      t={t}
    />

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

    {/* The upcoming events, one section per day ("TODAY · Thu, 22 Oct"). */}
    {upcomingEvents.length ? (
      groupByDay(upcomingEvents, language).map((group) => (
        <div key={group.key} className="space-y-1">
          <DayHeading group={group} t={t} />
          <div className="space-y-0.5">
            {group.items.map(({ entry, index }) => renderEventRow(entry, index))}
          </div>
        </div>
      ))
    ) : (
      <UpcomingClearState
        selectedCalendarKeys={selectedCalendarKeys}
        filterableSources={filterableSources}
        setWhenFilter={setWhenFilter}
        focusRingClass={focusRingClass}
        t={t}
      />
    )}
  </motion.div>
);

export default BrowseSection;
