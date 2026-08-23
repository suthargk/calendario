import { useEffect, useRef, useState } from "react";

import { SEARCH_OCCURRENCE_WINDOW_MONTHS } from "../../../store/services";
import { REMOTE_SEARCH_DEBOUNCE_MS } from "../searchPageConstants";
import { buildSearchSources, fetchMoreEventOccurrences } from "../searchUtils";
import {
  buildRetryCalendarIds,
  computeNextOccurrenceWindow,
  executeRemoteSearch,
  hasClientSideFilterFor,
  makeCalendarProgressHandler,
} from "./remoteSearchHelpers";

// The store only covers the displayed month, so the query is also pushed
// down to the provider search APIs (debounced) to cover the whole
// calendar. Local matches from the store render instantly; provider
// matches merge in when they arrive. Owns everything about that remote
// fetch: per-calendar progress, retrying failed calendars, and loading
// further 6-month occurrence windows.
export default function useRemoteSearch({
  trimmedQuery,
  isGoogleSignedIn,
  googleCalendarList,
  googleCalendarEnabledIds,
  isOutlookSignedIn,
  outlookCalendarList,
  outlookCalendarEnabledIds,
  isZoomSignedIn,
  onQueryChangeReset,
}) {
  const [remoteResults, setRemoteResults] = useState([]);
  const [isRemoteLoading, setIsRemoteLoading] = useState(false);
  // Live per-calendar status for the in-flight remote search — one entry per
  // calendar buildSearchSources found enabled, filled in as
  // searchProviderEvents' onCalendarProgress callback reports each one done.
  const [searchSources, setSearchSources] = useState([]);
  // Number of occurrence windows loaded for the current query; the base
  // search covers the first one, "show more months" appends the next.
  const [loadedWindowCount, setLoadedWindowCount] = useState(1);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  // True right after "show next 6 months" comes back with nothing new for
  // that window — tells the user the click did something instead of the
  // list silently failing to grow.
  const [showNoMoreMonthsMessage, setShowNoMoreMonthsMessage] =
    useState(false);
  const latestQueryRef = useRef("");
  // AbortController for whichever remote search is currently in flight — a
  // new query change aborts it (see the debounce effect below) so a slow
  // response for a since-abandoned filter never wastes bandwidth/API quota
  // racing a newer one. latestQueryRef already guards state updates against
  // a stale response landing late, so this isn't needed for correctness,
  // only to actually stop the superseded request instead of just ignoring
  // its result.
  const remoteSearchAbortRef = useRef(null);

  // Fires the actual remote search for `queryToRun` and wires its per-
  // calendar progress into searchSources/remoteResults. Shared by the
  // debounced query-driven search below and handleRetryFailedSources.
  // `calendarIds`, when passed, scopes the request to just those calendars
  // instead of every enabled one — used by a "retry failed" rerun so it
  // doesn't refetch calendars that already succeeded.
  const runRemoteSearch = (queryToRun, calendarIds) => {
    const hasClientSideFilter = hasClientSideFilterFor(queryToRun);
    const handleCalendarProgress = makeCalendarProgressHandler({
      queryToRun,
      hasClientSideFilter,
      latestQueryRef,
      setSearchSources,
      setRemoteResults,
    });

    executeRemoteSearch({
      queryToRun,
      calendarIds,
      handleCalendarProgress,
      latestQueryRef,
      remoteSearchAbortRef,
      setIsRemoteLoading,
      setRemoteResults,
    });
  };

  useEffect(() => {
    latestQueryRef.current = trimmedQuery;
    setLoadedWindowCount(1);
    onQueryChangeReset();
    setShowNoMoreMonthsMessage(false);

    if (!trimmedQuery) {
      setRemoteResults([]);
      setIsRemoteLoading(false);
      setSearchSources([]);
      return;
    }

    setRemoteResults([]);
    setIsRemoteLoading(true);
    setSearchSources(
      buildSearchSources({
        isGoogleSignedIn,
        googleCalendarList,
        googleEnabledIds: googleCalendarEnabledIds,
        isOutlookSignedIn,
        outlookCalendarList,
        outlookEnabledIds: outlookCalendarEnabledIds,
        isZoomSignedIn,
      }),
    );

    const timer = setTimeout(() => {
      runRemoteSearch(trimmedQuery);
    }, REMOTE_SEARCH_DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      // Cancel whatever this query still has in flight — runs both when the
      // query changes again and on unmount. Without this, a slow response
      // for a since-abandoned filter keeps consuming bandwidth/API quota in
      // the background after nothing on screen cares about its result
      // anymore.
      remoteSearchAbortRef.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trimmedQuery]);

  // "Retry failed" banner action: flips just the errored sources back to
  // "searching" and reruns the query scoped to only those calendars —
  // calendars that already succeeded are left untouched.
  const handleRetryFailedSources = () => {
    if (!trimmedQuery) return;
    const failedSources = searchSources.filter(
      (source) => source.status === "error",
    );
    if (!failedSources.length) return;

    setSearchSources((prev) =>
      prev.map((source) =>
        source.status === "error" ? { ...source, status: "pending" } : source,
      ),
    );
    runRemoteSearch(trimmedQuery, buildRetryCalendarIds(failedSources));
  };

  // Loads the next 6-month occurrence window for the current query and
  // appends it to the existing results. Only the occurrence-expanding
  // requests fire — the unbounded masters half is already loaded.
  const handleShowMoreMonths = async () => {
    if (isLoadingMore || !trimmedQuery) return;

    const queryAtCall = trimmedQuery;
    const { timeMin, timeMax } = computeNextOccurrenceWindow(
      loadedWindowCount,
      SEARCH_OCCURRENCE_WINDOW_MONTHS,
    );

    setIsLoadingMore(true);
    setShowNoMoreMonthsMessage(false);
    try {
      const items = await fetchMoreEventOccurrences(queryAtCall, {
        timeMin,
        timeMax,
      });

      // The query may have changed while the request was in flight —
      // appending then would mix results of two different searches.
      if (latestQueryRef.current === queryAtCall) {
        setRemoteResults((prev) => [...prev, ...items]);
        setLoadedWindowCount((count) => count + 1);
        if (items.length === 0) setShowNoMoreMonthsMessage(true);
      }
    } catch (error) {
      console.log("Unable to load more months:", error);
    } finally {
      setIsLoadingMore(false);
    }
  };

  return {
    remoteResults,
    isRemoteLoading,
    searchSources,
    isLoadingMore,
    showNoMoreMonthsMessage,
    handleRetryFailedSources,
    handleShowMoreMonths,
  };
}
