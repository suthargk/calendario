import axios from 'axios';

import { dropCrossAccountDuplicates } from '../../utils/crossAccountDuplicates';
import { fetchGoogleEventItems } from './googleEventFetch';
import { mergeCalendarProgress } from './progress';

// Server-side event search: the query is pushed down to each provider's API
// (Google `q`, Graph `$filter`) instead of bulk-fetching events to filter
// locally. Returns matches WITHOUT touching the store — the store only ever
// holds the displayed month, and search must not clobber the main view.
//
// Skip focusTime/outOfOffice/workingLocation noise; birthdays and
// Gmail-created events (flights, reservations, ...) are welcome.
export const GOOGLE_SEARCH_EVENT_TYPES = ["default", "birthday", "fromGmail"];

// Size of one occurrence-expansion window; the search UI loads further
// windows of this size on demand.
export const SEARCH_OCCURRENCE_WINDOW_MONTHS = 6;

// Google half of the event search, same two-source shape as
// searchOutlookEvents:
//  - unbounded, non-expanded → series masters and one-off events across the
//    whole calendar (a 5-year daily series is one item, not ~1800, so the
//    result cap stays meaningful);
//  - expanded (singleEvents) over [timeMin, timeMax] → concrete occurrences,
//    so a recurring match surfaces on a useful upcoming date.
// If one source fails the other's results still come back.
export const searchGoogleEvents = async ({ query, timeMin, timeMax, calendarIds, onCalendarProgress, signal, accountId }) => {
  // Both halves below hit the same calendars, so a caller watching per-
  // calendar progress should only be told "done" once, not twice.
  const mergedProgress = mergeCalendarProgress(onCalendarProgress, 2);

  const [expandedResult, mastersResult] = await Promise.allSettled([
    fetchGoogleEventItems({
      q: query,
      timeMin,
      timeMax,
      maxResults: 1000,
      eventTypes: GOOGLE_SEARCH_EVENT_TYPES,
      calendarIds,
      onCalendarProgress: mergedProgress,
      signal,
      accountId,
    }),
    fetchGoogleEventItems({
      q: query,
      maxResults: 1000,
      eventTypes: GOOGLE_SEARCH_EVENT_TYPES,
      expandRecurring: false,
      calendarIds,
      onCalendarProgress: mergedProgress,
      signal,
      accountId,
    }),
  ]);

  if (expandedResult.status === "rejected" && !axios.isCancel(expandedResult.reason)) {
    console.log("Google occurrence search failed:", expandedResult.reason);
  }
  if (mastersResult.status === "rejected" && !axios.isCancel(mastersResult.reason)) {
    console.log("Google masters search failed:", mastersResult.reason);
  }
  if (expandedResult.status === "rejected" && mastersResult.status === "rejected") {
    throw expandedResult.reason;
  }

  return [
    ...(expandedResult.status === "fulfilled" ? expandedResult.value : []),
    ...(mastersResult.status === "fulfilled" ? mastersResult.value : []),
  ];
};

// Merge the per-provider search sources: drop exact duplicates (a one-off
// event inside the occurrence window is returned by both sources) and drop
// series masters already represented by an expanded occurrence, so a
// recurring match surfaces as its concrete occurrence rather than the
// series' original start date. Masters survive only for series with no
// occurrence inside the window (e.g. a series that already ended).
// The same invite found in two connected accounts is kept once, too.
// Exported because the search UI re-applies it after loading more months of
// occurrences on demand — a master shown initially may only then get its
// first occurrence.
export const dedupeSearchResults = (events) => {
  const seen = new Set();
  const deduped = dropCrossAccountDuplicates(events).filter((event) => {
    const key = `${event.id}-${event.calendarId || ""}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  const seriesWithOccurrences = new Set(
    deduped
      .filter((event) => event.recurringEventId)
      .map((event) => `${event.recurringEventId}-${event.calendarId || ""}`)
  );

  return deduped.filter(
    (event) => !seriesWithOccurrences.has(`${event.id}-${event.calendarId || ""}`)
  );
};
