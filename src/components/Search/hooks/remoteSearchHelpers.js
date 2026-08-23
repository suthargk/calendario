import axios from "axios";
import dayjs from "dayjs";

import { dedupeSearchResults } from "../../../store/services";
import {
  getSmartFilter,
  parseSearchQuery,
  searchEvents,
  searchProviderEvents,
  searchSourceKey,
} from "../searchUtils";

// A smart-filter (date range/property) or chip query's server fetch is an
// unfiltered candidate set (see searchProviderEvents), so it still needs a
// client-side filter applied to its results. A plain-text query's remote
// results already went through the provider's own server-side match.
export function hasClientSideFilterFor(queryToRun) {
  return (
    Boolean(getSmartFilter(queryToRun.trim().toLowerCase())) ||
    parseSearchQuery(queryToRun).chips.length > 0
  );
}

// Builds the onCalendarProgress callback passed to searchProviderEvents:
// updates that one calendar's status/count in searchSources and appends its
// matched items into remoteResults. latestQueryRef guards every update
// against a stale response landing late for a since-superseded query.
export function makeCalendarProgressHandler({
  queryToRun,
  hasClientSideFilter,
  latestQueryRef,
  setSearchSources,
  setRemoteResults,
}) {
  return ({ provider, calendarId, items, error }) => {
    if (latestQueryRef.current !== queryToRun) return;
    const key = searchSourceKey(provider, calendarId);
    // A non-recurring event has nothing to expand, so Google's "expanded
    // occurrences" and "series masters" halves both return it identically —
    // mergeCalendarProgress concatenates the two halves' `items` without
    // deduping, so every one-off match here arrives twice. Dedupe the same
    // way the final rendered list does, or this source's count
    // double-counts them.
    const dedupedItems = dedupeSearchResults(items);
    // `items` now always includes cancelled events so that a
    // `status:cancelled` filter has something to find. Excluding them is
    // this layer's job instead: searchEvents already does that by default
    // for the chip/smart-filter branch, so only the plain-text branch —
    // which skips searchEvents entirely, trusting the provider's own
    // server-side text match — needs its own explicit filter here.
    const matchedItems = hasClientSideFilter
      ? searchEvents(dedupedItems, queryToRun)
      : dedupedItems.filter((event) => event.status !== "cancelled");
    setSearchSources((prev) =>
      prev.map((source) =>
        source.key === key
          ? {
              ...source,
              status: error ? "error" : "done",
              count: matchedItems.length,
            }
          : source,
      ),
    );
    if (dedupedItems.length) {
      // The chip/smart-filter branch pushes the deduped (cancelled-
      // inclusive) items — safe, since searchResults' own memo re-derives
      // remoteMatches via searchEvents (cancelled-aware) on every change to
      // remoteResults. The plain-text branch has no such re-derivation
      // downstream, so it must push the already-filtered matchedItems
      // instead, or a cancelled event would leak into the results for the
      // lifetime of that search.
      setRemoteResults((prev) => [
        ...prev,
        ...(hasClientSideFilter ? dedupedItems : matchedItems),
      ]);
    }
  };
}

// Scopes a "retry failed" rerun to only the calendars that errored, grouped
// by provider the way searchProviderEvents expects.
export function buildRetryCalendarIds(failedSources) {
  return {
    google: failedSources
      .filter((source) => source.provider === "google")
      .map((source) => source.calendarId),
    outlook: failedSources
      .filter((source) => source.provider === "outlook")
      .map((source) => source.calendarId),
    zoom: failedSources
      .filter((source) => source.provider === "zoom")
      .map((source) => source.calendarId),
  };
}

// Fires searchProviderEvents for `queryToRun` and wires the promise result
// back into remoteResults/isRemoteLoading. `calendarIds`, when passed,
// scopes the request to just those calendars — used by a "retry failed"
// rerun so it doesn't refetch calendars that already succeeded. Own
// AbortController per call — a plain (unscoped) run replaces whatever the
// caller's own cleanup didn't already abort; a scoped retry run gets its
// own too, so changing the query mid-retry cancels that as well.
export function executeRemoteSearch({
  queryToRun,
  calendarIds,
  handleCalendarProgress,
  latestQueryRef,
  remoteSearchAbortRef,
  setIsRemoteLoading,
  setRemoteResults,
}) {
  const controller = new AbortController();
  remoteSearchAbortRef.current = controller;

  setIsRemoteLoading(true);
  searchProviderEvents(queryToRun, {
    onCalendarProgress: handleCalendarProgress,
    calendarIds,
    signal: controller.signal,
  })
    .then((items) => {
      if (latestQueryRef.current !== queryToRun) return;
      // A scoped retry's `items` only covers the retried calendars, not the
      // whole query — the per-calendar progress handler already merged
      // those in, so overwriting with just this subset here would drop
      // every other calendar's results. Only a full (unscoped) run's list
      // is authoritative over the complete result set.
      if (!calendarIds) setRemoteResults(items);
    })
    .catch((error) => {
      // An abort here means this exact run was superseded (query changed
      // mid-flight) — expected, not worth logging as a failure.
      if (axios.isCancel(error)) return;
      console.log("Unable to search provider events:", error);
    })
    .finally(() => {
      if (latestQueryRef.current === queryToRun) setIsRemoteLoading(false);
    });
}

// The next unfetched 6-month occurrence window, starting where
// loadedWindowCount left off.
export function computeNextOccurrenceWindow(loadedWindowCount, windowMonths) {
  const fromMonths = windowMonths * loadedWindowCount;
  return {
    timeMin: dayjs()
      .add(fromMonths, "month")
      .startOf("day")
      .utc()
      .format(),
    timeMax: dayjs()
      .add(fromMonths + windowMonths, "month")
      .endOf("day")
      .utc()
      .format(),
  };
}
