import axios from "axios";

import store from "../reducers";
import { DEFAULT_ACCOUNT_ID, getAccountEnabledCalendarIds, selectAccount } from "../selectors/accounts";
import { getAuthHeaders, isUnauthorizedError, makeRefreshOnce, markAccountAuthFailed } from "./accountAuth";
import { normalizeOutlookEvent } from "./outlookEventNormalize";
import { calendarViewUrl } from "./outlookHelpers";
import { collectPages } from "./pagination";
import { settleCalendars } from "./calendarResults";

// Runs one request per calendar of an Outlook account (against whatever
// endpoint `urlFor` picks) and returns the normalized, flattened results,
// reporting each calendar to `onCalendarProgress` as it lands. Shared by the
// range fetch below and the searches in outlookSearch.js.
export const fetchOutlookCalendars = async ({
  urlFor,
  params,
  calendarIds,
  onCalendarProgress,
  signal,
  accountId = DEFAULT_ACCOUNT_ID,
  failureReason,
  // Follow Graph's @odata.nextLink to the end of the result set, rather
  // than stopping at the first page ($top items).
  allPages = false,
}) => {
  const account = selectAccount(store.getState(), "outlook", accountId);
  const ids = calendarIds || getAccountEnabledCalendarIds(account);
  // Graph (unlike Google) doesn't flag the user's own attendee entry, so
  // it's matched against this account's email while normalizing.
  const selfEmail = account?.profile?.email;
  const refreshOnce = makeRefreshOnce("outlook", accountId);

  const fetchForCalendar = async (calendarId) => {
    const matchingCalendar = (account?.calendars || []).find((cal) => cal.id === calendarId);
    const calendarColor = matchingCalendar?.backgroundColor;
    const calendarName = matchingCalendar?.summary;
    // A next link already carries every query parameter.
    const request = (nextLink) =>
      axios.get(nextLink || urlFor(calendarId), {
        headers: {
          ...getAuthHeaders("outlook", accountId),
          Prefer: 'outlook.timezone="UTC"',
        },
        params: nextLink ? undefined : params,
        signal,
      });

    try {
      const rawItems = await collectPages(async (nextLink) => {
        let res;
        try {
          res = await request(nextLink);
        } catch (error) {
          if (!isUnauthorizedError(error)) throw error;
          await refreshOnce();
          res = await request(nextLink);
        }
        return { items: res.data.value || [], next: allPages ? res.data["@odata.nextLink"] : null };
      });
      const items = rawItems.map((item) =>
        normalizeOutlookEvent(item, calendarId, selfEmail, calendarColor, calendarName, accountId),
      );
      // Left unfiltered — same reasoning as the Google half in
      // googleEventFetch.js: the search page's own query-aware filtering
      // decides whether a cancelled event belongs in a given search's
      // matches or count, not this fetch layer.
      onCalendarProgress?.({ provider: "outlook", accountId, calendarId, items });
      return items;
    } catch (error) {
      // A caller-initiated abort (query superseded) isn't a real failure —
      // see the matching guard in googleEventFetch.js.
      if (!axios.isCancel(error)) {
        onCalendarProgress?.({ provider: "outlook", accountId, calendarId, items: [], error: true });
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
    // Still 401 after a refresh, or Microsoft definitively refused the
    // refresh itself. A transient refresh failure keeps the session.
    if (isUnauthorizedError(error) || error?.signedOut) {
      console.log("Unable to refresh Outlook token, clearing authentication");
      await markAccountAuthFailed("outlook", accountId, failureReason);
    }
    throw error;
  }
};

export const fetchOutlookEventsForRange = ({ timeMin, timeMax, calendarIds, onCalendarProgress, signal, accountId }) =>
  fetchOutlookCalendars({
    urlFor: calendarViewUrl,
    params: {
      startDateTime: timeMin,
      endDateTime: timeMax,
      $orderby: "start/dateTime",
      $top: 100,
    },
    calendarIds,
    onCalendarProgress,
    signal,
    accountId,
    failureReason: "events-range-401-after-refresh",
    allPages: true,
  });
