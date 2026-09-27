import { runForActiveAccounts } from './accountFanout';
import { fetchGoogleEventItems } from './googleEventFetch';
import { GOOGLE_SEARCH_EVENT_TYPES } from './googleEventSearch';
import { fetchOutlookEventsForRange } from './outlook';
import { fetchZoomEventsForRange } from './zoom';

// Every event (every connected account) inside an explicit range, expanded
// to concrete occurrences — used by date-scoped smart search terms
// ("today", "next week", ...), where the range itself is the filter and a
// server-side text query wouldn't apply. Returns WITHOUT touching the
// store, same contract as searchEventItems.
export const fetchEventsInRange = async ({ timeMin, timeMax, onCalendarProgress, calendarIds, signal }) => {
  const { items } = await runForActiveAccounts({
    providers: ["google", "outlook", "zoom"],
    calendarIds,
    label: "fetch events for range search",
    run: (account, accountCalendarIds) => {
      const common = {
        timeMin,
        timeMax,
        calendarIds: accountCalendarIds,
        onCalendarProgress,
        signal,
        accountId: account.id,
      };
      if (account.provider === "google") {
        return fetchGoogleEventItems({ ...common, eventTypes: GOOGLE_SEARCH_EVENT_TYPES });
      }
      if (account.provider === "outlook") return fetchOutlookEventsForRange(common);
      return fetchZoomEventsForRange(common);
    },
  });

  return items;
};
