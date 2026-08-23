import { SET_OUTLOOK_USER_AUTH } from '../actions';
import store from '../reducers';
import { clearStoredAuth, refreshAccessToken } from './outlookAuth';

export const GRAPH_BASE = "https://graph.microsoft.com/v1.0";

export const isUnauthorizedError = (error) =>
  error.response && error.response.status === 401;

export const signOutAfterAuthFailure = async (reason = "auth-failure") => {
  await clearStoredAuth(reason);
  store.dispatch({
    type: SET_OUTLOOK_USER_AUTH,
    payload: { isSignedIn: false, access_token: null },
  });
};

export const refreshAuthAndRetry = async (request) => {
  const accessToken = await refreshAccessToken();

  store.dispatch({
    type: SET_OUTLOOK_USER_AUTH,
    payload: { isSignedIn: true, access_token: accessToken },
  });

  return request();
};

// One token refresh shared by a batch of concurrent requests — several may
// 401 at once on an expired token, and racing refreshes must be avoided.
export const makeRefreshOnce = () => {
  let refreshPromise = null;
  return () => {
    if (!refreshPromise) {
      refreshPromise = refreshAccessToken().then((accessToken) => {
        store.dispatch({
          type: SET_OUTLOOK_USER_AUTH,
          payload: { isSignedIn: true, access_token: accessToken },
        });
        return accessToken;
      });
    }
    return refreshPromise;
  };
};

export const getEnabledOutlookCalendarIds = () => {
  const { enabledIds } = store.getState().outlookCalendars;
  // `null` means "the signed-in user's default calendar" — Graph has no
  // literal id for that (unlike Google's "primary"), so callers must hit
  // /me/calendarView instead of /me/calendars/{id}/calendarView for it.
  return enabledIds.length ? enabledIds : [null];
};

export const calendarViewUrl = (calendarId) =>
  calendarId
    ? `${GRAPH_BASE}/me/calendars/${encodeURIComponent(calendarId)}/calendarView`
    : `${GRAPH_BASE}/me/calendarView`;

// The non-expanded events collection: single events + recurring series
// masters. Unlike calendarView it has no required time window, which is what
// makes whole-calendar search possible.
export const eventsCollectionUrl = (calendarId) =>
  calendarId
    ? `${GRAPH_BASE}/me/calendars/${encodeURIComponent(calendarId)}/events`
    : `${GRAPH_BASE}/me/events`;

// Graph's calendar endpoints have no free-text `$search` support (that's
// messages/people only), so event search pushes a `$filter` down instead.
// Subject only: filtering on other fields like location/displayName (a
// complex property) makes Graph return 500 Internal Server Error, and body
// text isn't filterable either. Location/description matching still happens
// client-side for events already in the store.
export const buildEventSearchFilter = (searchText) => {
  const escaped = searchText.replace(/'/g, "''"); // OData single-quote escape
  return `contains(subject,'${escaped}')`;
};
