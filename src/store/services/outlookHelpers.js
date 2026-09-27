export { isUnauthorizedError } from './accountAuth';

export const GRAPH_BASE = "https://graph.microsoft.com/v1.0";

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
