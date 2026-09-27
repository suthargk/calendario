import dayjs from 'dayjs';

import { runForActiveAccounts } from './accountFanout';
import { fetchGoogleEventItems } from './googleEventFetch';
import { dedupeSearchResults, GOOGLE_SEARCH_EVENT_TYPES, SEARCH_OCCURRENCE_WINDOW_MONTHS, searchGoogleEvents } from './googleEventSearch';
import { searchOutlookEventOccurrences, searchOutlookEvents } from './outlook';
import { searchZoomEvents } from './zoom';

// Occurrence-expanding search only, over an explicit window — used by the
// search UI's "show more months" to extend a recurring match beyond the
// initial window without refetching the unbounded masters half.
export const searchEventOccurrenceItems = async ({ query, timeMin, timeMax }) => {
  const { items } = await runForActiveAccounts({
    providers: ["google", "outlook"],
    label: "search event occurrences",
    run: (account) =>
      account.provider === "google"
        ? fetchGoogleEventItems({
            q: query,
            timeMin,
            timeMax,
            maxResults: 1000,
            eventTypes: GOOGLE_SEARCH_EVENT_TYPES,
            accountId: account.id,
          })
        : searchOutlookEventOccurrences({ searchText: query, timeMin, timeMax, accountId: account.id }),
  });

  return items;
};

// Server-side event search across the whole calendar of every connected
// account. Each calendar account fires two requests: an unbounded one for
// one-off events and recurring series masters, and a bounded
// occurrence-expanding one (next 6 months) so recurring matches show up as
// their next concrete occurrence.
//
// calendarIds, when passed (e.g. a "retry failed calendars" rerun), scopes
// each account to just its listed ids instead of every enabled calendar —
// an account missing from it is skipped entirely rather than refetching
// calendars that already succeeded.
export const searchEventItems = async ({ query, onCalendarProgress, calendarIds, signal }) => {
  // Expansion window for recurring occurrences only — full-calendar coverage
  // comes from the unbounded requests.
  const occurrenceTimeMin = dayjs().startOf("day").utc().format();
  const occurrenceTimeMax = dayjs()
    .add(SEARCH_OCCURRENCE_WINDOW_MONTHS, "month")
    .endOf("day")
    .utc()
    .format();

  const { items } = await runForActiveAccounts({
    providers: ["google", "outlook", "zoom"],
    calendarIds,
    label: "search events",
    run: (account, accountCalendarIds) => {
      const common = {
        timeMin: occurrenceTimeMin,
        timeMax: occurrenceTimeMax,
        calendarIds: accountCalendarIds,
        onCalendarProgress,
        signal,
        accountId: account.id,
      };
      if (account.provider === "google") return searchGoogleEvents({ ...common, query });
      if (account.provider === "outlook") return searchOutlookEvents({ ...common, searchText: query });
      return searchZoomEvents({ ...common, query });
    },
  });

  return dedupeSearchResults(items);
};
