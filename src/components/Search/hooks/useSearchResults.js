import { useMemo, useSyncExternalStore } from "react";

import dayjs from "dayjs";

import { dedupeSearchResults } from "../../../store/services";
import {
  getCachedMonthEvents,
  getMonthCacheRevision,
  subscribeMonthCache,
} from "../../../store/services/monthEvents";
import {
  getEventStart,
  getSmartFilter,
  getUpcomingEvents,
  mergeEventLists,
  searchEvents,
  searchSourceKey,
  sortSearchResults,
} from "../searchUtils";
import { seriesKeyOf } from "../searchPageConstants";

// The merged local+remote matches for the current query, and their
// series-collapsed top level (one entry per recurring series, one per
// one-off event) — the foundation useResultGrouping builds its date
// sections and navigation order from.
export default function useSearchResults({
  confirmedEventList,
  remoteResults,
  trimmedQuery,
  queryChips,
  selectedCalendarKeys,
}) {
  // Every matching occurrence inside the loaded window(s), chronologically.
  // dedupeSearchResults runs again over the merged list because loading more
  // months can bring the first concrete occurrences for a series that was so
  // far only its master row.
  const searchResults = useMemo(() => {
    if (!trimmedQuery) return [];

    const localMatches = searchEvents(confirmedEventList, trimmedQuery);
    // A plain-text query's remote results already went through the
    // provider's own server-side match. A smart filter's or chip query's
    // remote fetch is an unfiltered date/candidate set instead, so it still
    // needs the same client-side filter applied here.
    const remoteMatches =
      getSmartFilter(trimmedQuery.toLowerCase()) || queryChips.length
        ? searchEvents(remoteResults, trimmedQuery)
        : remoteResults;

    const merged = sortSearchResults(
      dedupeSearchResults(mergeEventLists(localMatches, remoteMatches)),
    );

    if (selectedCalendarKeys === null) return merged;
    return merged.filter((event) =>
      selectedCalendarKeys.has(
        searchSourceKey(event.provider, event.calendarId, event.accountId),
      ),
    );
  }, [
    confirmedEventList,
    remoteResults,
    trimmedQuery,
    queryChips,
    selectedCalendarKeys,
  ]);

  // Top level of the results: recurring series collapse into one clickable
  // entry (drilling into its per-month occurrence list), one-off events stay
  // as plain rows. Each series is represented by its first occurrence on or
  // after the start of today — or its latest past one if the series is over
  // — relying on searchResults' chronological order. The boundary is the
  // start of today (not the current instant) so a series whose occurrence
  // today already started still reads as Today, matching how one-off events
  // from earlier today are grouped.
  const topLevelResults = useMemo(() => {
    const startOfToday = dayjs().startOf("day").valueOf();
    const entriesBySeries = new Map();
    const entries = [];

    searchResults.forEach((event) => {
      const seriesKey = seriesKeyOf(event);
      if (!seriesKey) {
        entries.push({ kind: "single", event });
        return;
      }

      let entry = entriesBySeries.get(seriesKey);
      if (!entry) {
        entry = {
          kind: "series",
          seriesKey,
          event,
          count: 0,
          hasUpcoming: false,
        };
        entriesBySeries.set(seriesKey, entry);
        entries.push(entry);
      }

      entry.count += 1;
      // Past occurrences keep overwriting (so the latest past one wins)
      // until the first occurrence from today onward locks the
      // representative in.
      if (!entry.hasUpcoming) {
        entry.event = event;
        entry.hasUpcoming =
          dayjs(getEventStart(event)).valueOf() >= startOfToday;
      }
    });

    return entries.sort(
      (a, b) =>
        dayjs(getEventStart(a.event)).valueOf() -
        dayjs(getEventStart(b.event)).valueOf(),
    );
  }, [searchResults]);

  // The month on screen plus this month and next from the month cache, so
  // "upcoming" doesn't stop at a month boundary (or at whatever month the
  // main calendar happens to be showing). `revision` stands for the cache.
  const cacheRevision = useSyncExternalStore(subscribeMonthCache, getMonthCacheRevision);
  const upcomingEvents = useMemo(() => {
    const today = dayjs();
    const cached = [0, 1].flatMap((offset) => {
      const month = today.add(offset, "month");
      return getCachedMonthEvents(month.year(), month.month())?.confirmed || [];
    });
    return getUpcomingEvents(mergeEventLists(confirmedEventList, cached));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [confirmedEventList, cacheRevision]);

  return { searchResults, topLevelResults, upcomingEvents };
}
