import { AnimatePresence, motion } from "framer-motion";

import SearchIcon from "../../assets/icons/SearchIcon";
import BackButton from "../common/BackButton";
import SearchEventRowSkeleton from "./SearchEventRowSkeleton";
import SearchProgressPanel from "./SearchProgressPanel";
import SectionTitle from "./SectionTitle";
import SeriesResultsView from "./SeriesResultsView";
import TopLevelResultsView from "./TopLevelResultsView";
import { SKELETON_ROW_COUNT } from "./searchPageConstants";

// The whole "actively searching" branch: the clear-to-browse-page back
// button, per-calendar search progress, and either the found results
// (top-level or an opened series), loading skeletons, or the no-results
// empty state.
const ResultsSection = (props) => {
  const {
    openSeries,
    pushUndoSnapshot,
    query,
    setQuery,
    inputRef,
    searchSources,
    handleRetryFailedSources,
    googleEmail,
    outlookEmail,
    zoomEmail,
    isRemoteLoading,
    searchResults,
    t,
  } = props;

  return (
    <motion.div
      key="searching"
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.15 }}
      className="space-y-4"
    >
      {/* Clears the query to return to the browse page without closing the
          whole search overlay. The opened-series view has its own back
          button (to the top-level results), so this one only shows above
          it. Sticky (with a solid bg to cover whatever scrolls underneath)
          so it stays reachable once an expanded event's detail card pushes
          the list past one screen. */}
      {!openSeries && (
        <div className="sticky top-0 z-20 bg-white dark:bg-slate-900 will-change-transform">
          <BackButton
            accent
            onClick={() => {
              pushUndoSnapshot(query);
              setQuery("");
              inputRef.current?.focus();
            }}
          />
        </div>
      )}

      {/* Per-calendar status for the current query. Stays mounted for the
          whole query so each account/calendar's final count is still
          visible once the search has finished, not just while in flight.
          Only relevant to the top-level results. */}
      {!openSeries && searchSources.length > 0 && (
        <SearchProgressPanel
          sources={searchSources}
          onRetry={handleRetryFailedSources}
          googleEmail={googleEmail}
          outlookEmail={outlookEmail}
          zoomEmail={zoomEmail}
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
          className="text-center px-4 pt-8 space-y-2"
        >
          <SearchIcon
            width={28}
            height={28}
            className="mx-auto text-gray-300 dark:text-slate-600"
          />
          <div className="space-y-1">
            <p className="text-sm text-gray-600 dark:text-slate-200">
              {t("noResultsFound")}
            </p>
            <p className="text-xs text-gray-400 dark:text-slate-400">
              {t("noResultsDescription")}
            </p>
          </div>
        </motion.div>
      )}
    </motion.div>
  );
};

export default ResultsSection;
