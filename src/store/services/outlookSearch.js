import axios from "axios";

import { mergeCalendarProgress } from "./progress";
import { fetchOutlookCalendars } from "./outlookEventFetching";
import { buildEventSearchFilter, calendarViewUrl, eventsCollectionUrl } from "./outlookHelpers";

// Neither search request uses $orderby: Graph can reject it combined with
// $filter as "too complex", and results get re-sorted client-side anyway.

// Expanded occurrences matching the query inside [timeMin, timeMax] — also
// called on its own when the user asks for more months of a recurring match.
export const searchOutlookEventOccurrences = ({
  searchText,
  timeMin,
  timeMax,
  top = 250,
  calendarIds,
  onCalendarProgress,
  signal,
  accountId,
}) =>
  fetchOutlookCalendars({
    urlFor: calendarViewUrl,
    params: {
      startDateTime: timeMin,
      endDateTime: timeMax,
      $filter: buildEventSearchFilter(searchText),
      $top: top,
    },
    calendarIds,
    onCalendarProgress,
    signal,
    accountId,
    failureReason: "event-search-401-after-refresh",
  });

// Single events and series masters matching the query with no date bounds —
// the whole-calendar half of the search.
export const searchOutlookEventMasters = ({
  searchText,
  top = 250,
  calendarIds,
  onCalendarProgress,
  signal,
  accountId,
}) =>
  fetchOutlookCalendars({
    urlFor: eventsCollectionUrl,
    params: {
      $filter: buildEventSearchFilter(searchText),
      $top: top,
    },
    calendarIds,
    onCalendarProgress,
    signal,
    accountId,
    failureReason: "event-search-401-after-refresh",
  });

// Whole-calendar Outlook search: windowed occurrence expansion + unbounded
// masters. The two sources are independent — if one endpoint chokes on the
// filter (Graph is touchy about $filter and can 500), still return whatever
// the other one found. Duplicates across the sources (and masters superseded
// by an expanded occurrence) are dropped provider-agnostically in
// searchEventItems.
export const searchOutlookEvents = async ({
  searchText,
  timeMin,
  timeMax,
  calendarIds,
  onCalendarProgress,
  signal,
  accountId,
}) => {
  // Both halves below hit the same calendars, so a caller watching per-
  // calendar progress should only be told "done" once, not twice.
  const mergedProgress = mergeCalendarProgress(onCalendarProgress, 2);

  const [viewResult, mastersResult] = await Promise.allSettled([
    searchOutlookEventOccurrences({
      searchText,
      timeMin,
      timeMax,
      calendarIds,
      onCalendarProgress: mergedProgress,
      signal,
      accountId,
    }),
    searchOutlookEventMasters({ searchText, calendarIds, onCalendarProgress: mergedProgress, signal, accountId }),
  ]);

  if (viewResult.status === "rejected" && !axios.isCancel(viewResult.reason)) {
    console.log("Outlook calendarView search failed:", viewResult.reason);
  }
  if (mastersResult.status === "rejected" && !axios.isCancel(mastersResult.reason)) {
    console.log("Outlook events search failed:", mastersResult.reason);
  }
  if (viewResult.status === "rejected" && mastersResult.status === "rejected") {
    throw viewResult.reason;
  }

  return [
    ...(viewResult.status === "fulfilled" ? viewResult.value : []),
    ...(mastersResult.status === "fulfilled" ? mastersResult.value : []),
  ];
};
