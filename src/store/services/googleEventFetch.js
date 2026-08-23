import axios from 'axios';

import { SET_USER_AUTH } from '../actions';
import store from '../reducers';
import { getRequestHeaders } from './axios';
import { refreshAccessToken } from './googleAuth';
import { extractTeamsMeetingLink, extractZoomMeetingLink } from './meetingLinks';
import { getEnabledCalendarIds, isUnauthorizedError, signOutAfterAuthFailure } from './serviceHelpers';

// Google's Calendar API only ever populates `conferenceData`/`hangoutLink`
// for its own Meet integration — a Teams invite that lands on a Google
// event (calendar interop, or a link pasted by hand) has no structured
// field of its own, so it's recovered from the location/description text
// instead, the same way a Meet link is recovered from an Outlook event.
export const normalizeGoogleEvent = (item, calendarId, calendarColor, calendarName) => ({
  ...item,
  calendarId,
  provider: "google",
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
}) => {
  const ids = calendarIds || getEnabledCalendarIds();

  // Multiple calendars may 401 at once (e.g. an expired token); make sure we
  // only refresh the token once instead of racing several refreshes.
  let refreshPromise = null;
  const refreshOnce = () => {
    if (!refreshPromise) {
      refreshPromise = refreshAccessToken().then((accessToken) => {
        store.dispatch({
          type: SET_USER_AUTH,
          payload: { isSignedIn: true, access_token: accessToken },
        });
        return accessToken;
      });
    }
    return refreshPromise;
  };

  const fetchForCalendar = async (calendarId) => {
    const matchingCalendar = store.getState().calendars.list.find((cal) => cal.id === calendarId);
    const calendarColor = matchingCalendar?.backgroundColor || null;
    const calendarName = matchingCalendar?.summary || null;
    const request = () =>
      axios.get(
        `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/`,
        {
          headers: getRequestHeaders(),
          params: buildGoogleEventParams({
            timeMin,
            timeMax,
            q,
            maxResults,
            eventTypes,
            expandRecurring,
          }),
          signal,
        }
      );

    try {
      let res;
      try {
        res = await request();
      } catch (error) {
        if (!isUnauthorizedError(error)) throw error;
        await refreshOnce();
        res = await request();
      }
      const items = (res.data.items || []).map((item) =>
        normalizeGoogleEvent(item, calendarId, calendarColor, calendarName)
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
        onCalendarProgress?.({ provider: "google", calendarId, items: [], error: true });
      }
      throw error;
    }
  };

  try {
    const results = await Promise.all(ids.map(fetchForCalendar));
    return results.flat();
  } catch (error) {
    if (isUnauthorizedError(error)) {
      console.log("Unable to refresh Google token, clearing authentication");
      await signOutAfterAuthFailure();
    }
    throw error;
  }
};
