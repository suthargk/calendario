import axios from 'axios';

import store from '../reducers';
import { DEFAULT_ACCOUNT_ID, getAccountEnabledCalendarIds, selectAccount } from '../selectors/accounts';
import { getAuthHeaders, isUnauthorizedError, makeRefreshOnce, markAccountAuthFailed } from './accountAuth';
import { extractTeamsMeetingLink, extractZoomMeetingLink } from './meetingLinks';
import { collectPages } from './pagination';
import { settleCalendars } from './calendarResults';

// Google's Calendar API only ever populates `conferenceData`/`hangoutLink`
// for its own Meet integration — a Teams invite that lands on a Google
// event (calendar interop, or a link pasted by hand) has no structured
// field of its own, so it's recovered from the location/description text
// instead, the same way a Meet link is recovered from an Outlook event.
export const normalizeGoogleEvent = (item, calendarId, calendarColor, calendarName, accountId = DEFAULT_ACCOUNT_ID) => ({
  ...item,
  calendarId,
  provider: "google",
  // Which connected Google account this came from — every later request
  // about the event (RSVP, delete, ...) has to use that account's token.
  accountId,
  hangoutLink:
    item.hangoutLink ||
    extractTeamsMeetingLink([item.location, item.description]) ||
    extractZoomMeetingLink([item.location, item.description]),
  // The calendar's own assigned color (not `item.colorId`, a rarely-used
  // per-event override Google's API otherwise exposes) — resolved from the
  // calendar list at fetch time since that's the "color" a user actually
  // recognizes a calendar by, same value already shown as the dot next to
  // each calendar in FilterPanel/SearchProgressPanel.
  calendarColor,
  // The calendar's display name (its `summary`), resolved the same way —
  // lets search's `calendar:` operator match on what the user actually
  // calls the calendar rather than its opaque id.
  calendarName: calendarName || null,
});

// Built as URLSearchParams (not a plain object) because `eventTypes` must be
// a repeated bare key (eventTypes=a&eventTypes=b) — axios' default array
// serialization produces `eventTypes[]=`, which Google silently ignores like
// any unknown parameter.
const buildGoogleEventParams = ({
  timeMin,
  timeMax,
  q,
  maxResults,
  eventTypes,
  expandRecurring,
  pageToken,
}) => {
  const params = new URLSearchParams();

  // With expansion off, recurring series come back as one master record
  // instead of per-occurrence items. orderBy=startTime is only valid
  // together with singleEvents=true; results are re-sorted client-side
  // anyway where it matters.
  if (expandRecurring) {
    params.set("singleEvents", "true");
    params.set("orderBy", "startTime");
  }

  if (timeMin) params.set("timeMin", timeMin);
  if (timeMax) params.set("timeMax", timeMax);
  // Free-text search (matches title, description, location, attendees, ...
  // server-side). Only set by event search.
  if (q) params.set("q", q);
  if (maxResults) params.set("maxResults", maxResults);
  (eventTypes || []).forEach((type) => params.append("eventTypes", type));
  if (pageToken) params.set("pageToken", pageToken);

  return params;
};

export const fetchGoogleEventItems = async ({
  timeMin,
  timeMax,
  q,
  maxResults,
  eventTypes,
  expandRecurring = true,
  calendarIds,
  onCalendarProgress,
  signal,
  accountId = DEFAULT_ACCOUNT_ID,
}) => {
  const account = selectAccount(store.getState(), "google", accountId);
  const ids = calendarIds || getAccountEnabledCalendarIds(account);

  // Multiple calendars may 401 at once (e.g. an expired token); make sure we
  // only refresh the token once instead of racing several refreshes.
  const refreshOnce = makeRefreshOnce("google", accountId);

  const fetchForCalendar = async (calendarId) => {
    const matchingCalendar = (account?.calendars || []).find((cal) => cal.id === calendarId);
    const calendarColor = matchingCalendar?.backgroundColor || null;
    const calendarName = matchingCalendar?.summary || null;
    const request = (pageToken) =>
      axios.get(
        `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/`,
        {
          headers: getAuthHeaders("google", accountId),
          params: buildGoogleEventParams({
            timeMin,
            timeMax,
            q,
            maxResults,
            eventTypes,
            expandRecurring,
            pageToken,
          }),
          signal,
        }
      );

    try {
      // A caller passing `maxResults` wants at most that many; anyone else
      // wants the whole range, however many pages (250 events each) it
      // takes — a busy month used to stop silently at the first page.
      const rawItems = await collectPages(async (pageToken) => {
        let res;
        try {
          res = await request(pageToken);
        } catch (error) {
          if (!isUnauthorizedError(error)) throw error;
          await refreshOnce();
          res = await request(pageToken);
        }
        return { items: res.data.items || [], next: maxResults ? null : res.data.nextPageToken };
      });
      const items = rawItems.map((item) =>
        normalizeGoogleEvent(item, calendarId, calendarColor, calendarName, accountId)
      );
      // Google always includes cancelled/deleted tombstones in a
      // singleEvents=false (masters) response regardless of `q` — it can't
      // text-match a stub that carries no summary, so it just sends every
      // one. Left unfiltered here (both in the returned `items` and this
      // progress payload) — the search page's own query-aware filtering
      // (searchEvents/searchProviderEvents in searchUtils.js) is what
      // decides whether cancelled events belong in a given search's matches
      // or count, since only that layer knows if the query actually opted
      // into seeing them via `status:cancelled`.
      onCalendarProgress?.({
        provider: "google",
        accountId,
        calendarId,
        items,
      });
      return items;
    } catch (error) {
      // A caller-initiated abort (query changed, request superseded) isn't a
      // real failure — reporting it as one would flip that calendar's row to
      // "error" in the progress panel for a search the user already moved on
      // from.
      if (!axios.isCancel(error)) {
        onCalendarProgress?.({ provider: "google", accountId, calendarId, items: [], error: true });
      }
      throw error;
    }
  };

  try {
    return await settleCalendars(
      ids.map(fetchForCalendar),
      (error) => axios.isCancel(error) || isUnauthorizedError(error) || error?.signedOut,
    );
  } catch (error) {
    // Still 401 after a refresh, or the refresh itself was refused (an added
    // account whose Google session is gone).
    if (isUnauthorizedError(error) || error?.signedOut) {
      console.log("Unable to refresh Google token, clearing authentication");
      await markAccountAuthFailed("google", accountId, "events-401-after-refresh");
    }
    throw error;
  }
};
