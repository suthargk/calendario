import { AnimatePresence, motion } from "framer-motion";

import SearchIcon from "../../assets/icons/SearchIcon";
import SearchEventRowSkeleton from "./SearchEventRowSkeleton";
import SearchProgressPanel from "./SearchProgressPanel";
import SectionTitle from "./SectionTitle";
import SeriesResultsView from "./SeriesResultsView";
import TopLevelResultsView from "./TopLevelResultsView";
import { SKELETON_ROW_COUNT } from "./searchPageConstants";

// The whole "actively searching" branch: per-calendar search progress, and either the found results
// (top-level or an opened series), loading skeletons, or the no-results
// empty state.
const ResultsSection = (props) => {
  const {
    openSeries,
    searchSources,
    handleRetryFailedSources,
    isRemoteLoading,
    searchResults,
    trimmedText,
    selectedCalendarKeys,
    filterableSources,
    t,
  } = props;

  // How many calendars the search covered: the Calendars tab's selection,
  // else every one connected.
  const calendarCount = selectedCalendarKeys?.size ?? filterableSources.length;
  const emptyDescription = trimmedText
    ? calendarCount === 1
      ? t("noResultsSearchedAcrossOne")
      : t("noResultsSearchedAcross").replace("{n}", calendarCount)
    : calendarCount === 1
      ? t("noResultsFiltersAcrossOne")
      : t("noResultsFiltersAcross").replace("{n}", calendarCount);

  return (
    <motion.div
      key="searching"
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.15 }}
      className="space-y-4"
    >
      {/* Per-calendar status for the current query. Stays mounted for the
          whole query so each account/calendar's final count is still
          visible once the search has finished, not just while in flight.
          Only relevant to the top-level results. */}
      {!openSeries && searchSources.length > 0 && (
        <SearchProgressPanel
          sources={searchSources}
          onRetry={handleRetryFailedSources}
        />
      )}
      {!openSeries && isRemoteLoading && searchResults.length > 0 && (
        <SectionTitle>
          {t("resultsSoFar")} ({searchResults.length})
        </SectionTitle>
      )}
      {searchResults.length ? (
        <AnimatePresence mode="wait" initial={false}>
          {openSeries ? (
            <SeriesResultsView {...props} />
          ) : (
            <TopLevelResultsView {...props} />
          )}
        </AnimatePresence>
      ) : isRemoteLoading ? (
        // The progress panel above only shows a compact "Searching…" header
        // while a search is in flight — these skeleton rows are what
        // actually communicates "results are coming" until the first ones
        // land.
        <div className="space-y-0.5">
          {Array.from({ length: SKELETON_ROW_COUNT }).map((_, index) => (
            <SearchEventRowSkeleton key={index} />
          ))}
        </div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="text-center px-6 pt-10"
        >
          <span className="mx-auto mb-3 w-9 h-9 flex items-center justify-center rounded-xl border border-gray-200 bg-gray-50 text-gray-500 dark:border-[#262d3b] dark:bg-[#171c28] dark:text-[#a3abbd]">
            <SearchIcon width={16} height={16} />
          </span>
          <p className="text-[13px] font-semibold text-gray-900 dark:text-[#edeff4] break-words">
            {trimmedText
              ? t("noResultsForQuery").replace("{query}", trimmedText)
              : t("noResultsFound")}
          </p>
          {/* Balanced wrapping keeps the count with "calendars" rather than
              stranding the last word on its own line. */}
          <p
            className="mt-1 text-[11px] leading-relaxed text-gray-500 dark:text-[#a3abbd]"
            style={{ textWrap: "balance" }}
          >
            {emptyDescription}
          </p>
        </motion.div>
      )}
    </motion.div>
  );
};

export default ResultsSection;
