import axios from "axios";

import store from "../reducers";
import { getOutlookRequestHeaders } from "./axios";
import { normalizeOutlookEvent } from "./outlookEventNormalize";
import {
  calendarViewUrl,
  getEnabledOutlookCalendarIds,
  isUnauthorizedError,
  makeRefreshOnce,
  signOutAfterAuthFailure,
} from "./outlookHelpers";

export const fetchOutlookEventsForRange = async ({ timeMin, timeMax, calendarIds, onCalendarProgress, signal }) => {
  const ids = calendarIds || getEnabledOutlookCalendarIds();
  const selfEmail = store.getState().outlookUser.profile?.email;
  const refreshOnce = makeRefreshOnce();

  const fetchForCalendar = async (calendarId) => {
    const matchingCalendar = store
      .getState()
      .outlookCalendars.list.find((cal) => cal.id === calendarId);
    const calendarColor = matchingCalendar?.backgroundColor;
    const calendarName = matchingCalendar?.summary;
    const request = () =>
      axios.get(calendarViewUrl(calendarId), {
        headers: {
          ...getOutlookRequestHeaders(),
          Prefer: 'outlook.timezone="UTC"',
        },
        params: {
          startDateTime: timeMin,
          endDateTime: timeMax,
          $orderby: "start/dateTime",
          $top: 100,
        },
        signal,
      });

    try {
      let res;
      try {
        res = await request();
      } catch (error) {
        if (!isUnauthorizedError(error)) throw error;
        await refreshOnce();
        res = await request();
      }
      const items = (res.data.value || []).map((item) =>
        normalizeOutlookEvent(item, calendarId, selfEmail, calendarColor, calendarName),
      );
      // Left unfiltered — same reasoning as the Google half in
      // services/index.js: the search page's own query-aware filtering
      // decides whether a cancelled event belongs in a given search's
      // matches or count, not this fetch layer.
      onCalendarProgress?.({
        provider: "outlook",
        calendarId,
        items,
      });
      return items;
    } catch (error) {
      // A caller-initiated abort (query superseded) isn't a real failure —
      // see the matching guard in services/index.js's fetchGoogleEventItems.
      if (!axios.isCancel(error)) {
        onCalendarProgress?.({ provider: "outlook", calendarId, items: [], error: true });
      }
      throw error;
    }
  };

  try {
    const results = await Promise.all(ids.map(fetchForCalendar));
    return results.flat();
  } catch (error) {
    if (isUnauthorizedError(error)) {
      console.log("Unable to refresh Outlook token, clearing authentication");
      await signOutAfterAuthFailure("events-range-401-after-refresh");
    }
    throw error;
  }
};

// Runs one filtered request per enabled calendar (against whatever endpoint
// `urlFor` picks) and returns the normalized, flattened results. Shared by
// searchOutlookEventOccurrences/searchOutlookEventMasters in outlookSearch.js.
export const searchOutlookCalendars = async ({ urlFor, params, calendarIds, onCalendarProgress, signal }) => {
  const ids = calendarIds || getEnabledOutlookCalendarIds();
  const selfEmail = store.getState().outlookUser.profile?.email;
  const refreshOnce = makeRefreshOnce();

  const fetchForCalendar = async (calendarId) => {
    const matchingCalendar = store
      .getState()
      .outlookCalendars.list.find((cal) => cal.id === calendarId);
    const calendarColor = matchingCalendar?.backgroundColor;
    const calendarName = matchingCalendar?.summary;
    const request = () =>
      axios.get(urlFor(calendarId), {
        headers: {
          ...getOutlookRequestHeaders(),
          Prefer: 'outlook.timezone="UTC"',
        },
        params,
        signal,
      });

    try {
      let res;
      try {
        res = await request();
      } catch (error) {
        if (!isUnauthorizedError(error)) throw error;
        await refreshOnce();
        res = await request();
      }
      const items = (res.data.value || []).map((item) =>
        normalizeOutlookEvent(item, calendarId, selfEmail, calendarColor, calendarName),
      );
      // Left unfiltered — same reasoning as the Google half in
      // services/index.js: the search page's own query-aware filtering
      // decides whether a cancelled event belongs in a given search's
      // matches or count, not this fetch layer.
      onCalendarProgress?.({
        provider: "outlook",
        calendarId,
        items,
      });
      return items;
    } catch (error) {
      // A caller-initiated abort (query superseded) isn't a real failure —
      // see the matching guard in services/index.js's fetchGoogleEventItems.
      if (!axios.isCancel(error)) {
        onCalendarProgress?.({ provider: "outlook", calendarId, items: [], error: true });
      }
      throw error;
    }
  };

  try {
    const results = await Promise.all(ids.map(fetchForCalendar));
    return results.flat();
  } catch (error) {
    if (isUnauthorizedError(error)) {
      console.log("Unable to refresh Outlook token, clearing authentication");
      await signOutAfterAuthFailure("event-search-401-after-refresh");
    }
    throw error;
  }
};
