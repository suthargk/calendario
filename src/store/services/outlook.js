import axios from "axios";

import {
  SET_OUTLOOK_CALENDAR_LIST,
  SET_OUTLOOK_ENABLED_CALENDAR_IDS,
  SET_OUTLOOK_USER_AUTH,
  SET_OUTLOOK_USER_PROFILE,
} from "../actions";
import store from "../reducers";
import { getOutlookRequestHeaders } from "./axios";
import { extractGoogleMeetLink, extractZoomMeetingLink } from "./meetingLinks";
import {
  clearStoredAuth,
  getUserInfo,
  refreshAccessToken,
} from "./outlookAuth";
import { mergeCalendarProgress } from "./progress";
import {
  OUTLOOK_ENABLED_CALENDAR_IDS_KEY,
  getStorageValue,
  setStorageValue,
} from "./storage";

const GRAPH_BASE = "https://graph.microsoft.com/v1.0";

const isUnauthorizedError = (error) =>
  error.response && error.response.status === 401;

const signOutAfterAuthFailure = async (reason = "auth-failure") => {
  await clearStoredAuth(reason);
  store.dispatch({
    type: SET_OUTLOOK_USER_AUTH,
    payload: { isSignedIn: false, access_token: null },
  });
};

const refreshAuthAndRetry = async (request) => {
  const accessToken = await refreshAccessToken();

  store.dispatch({
    type: SET_OUTLOOK_USER_AUTH,
    payload: { isSignedIn: true, access_token: accessToken },
  });

  return request();
};

const RESPONSE_STATUS_MAP = {
  none: "needsAction",
  notResponded: "needsAction",
  organizer: "accepted",
  tentativelyAccepted: "tentative",
  accepted: "accepted",
  declined: "declined",
};

const toUtcIso = (graphDateTime) =>
  graphDateTime.endsWith("Z") ? graphDateTime : `${graphDateTime}Z`;

const normalizeOutlookEvent = (event, calendarId, selfEmail, calendarColor, calendarName) => {
  const attendees = (event.attendees || []).map((attendee) => {
    const email = attendee.emailAddress?.address;
    const self =
      !!email && !!selfEmail && email.toLowerCase() === selfEmail.toLowerCase();

    // Graph only keeps each attendee's RSVP status reliably in sync inside
    // `attendees[].status` on the *organizer's* copy of the event — a
    // non-organizer's own copy doesn't get that array updated after calling
    // /accept, /decline, or /tentativelyAccept. "My own" response is instead
    // tracked on the event's top-level `responseStatus`, which is what those
    // endpoints actually update — read from there for self, so responding
    // still shows correctly after the next refetch.
    const rawResponse = self
      ? event.responseStatus?.response
      : attendee.status?.response;

    return {
      email,
      displayName: attendee.emailAddress?.name,
      responseStatus: RESPONSE_STATUS_MAP[rawResponse] || "needsAction",
      self,
    };
  });

  return {
    id: event.id,
    calendarId,
    provider: "outlook",
    // Graph's calendarView expands recurring series into occurrence
    // instances the same way Google's singleEvents=true does: each
    // occurrence carries `seriesMasterId` (the series' own event id) but not
    // its own `recurrence` object, which only lives on the series master.
    // Normalized to `recurringEventId` to match Google's shape so the rest
    // of the app can detect "is this recurring?" without branching on
    // provider.
    recurringEventId: event.seriesMasterId,
    summary: event.subject || "",
    description: event.bodyPreview || "",
    location: event.location?.displayName || "",
    status: event.isCancelled ? "cancelled" : "confirmed",
    start: { dateTime: toUtcIso(event.start.dateTime) },
    end: { dateTime: toUtcIso(event.end.dateTime) },
    organizer: {
      displayName: event.organizer?.emailAddress?.name,
      email: event.organizer?.emailAddress?.address,
      // Mirrors Google's native organizer.self, which the rest of the app
      // (e.g. an "events I organized" filter) can then read the same way
      // regardless of provider instead of branching on it.
      self:
        !!event.organizer?.emailAddress?.address &&
        !!selfEmail &&
        event.organizer.emailAddress.address.toLowerCase() === selfEmail.toLowerCase(),
    },
    attendees,
    hangoutLink:
      event.onlineMeeting?.joinUrl ||
      extractGoogleMeetLink([
        event.location?.displayName,
        event.body?.content,
        event.bodyPreview,
      ]) ||
      extractZoomMeetingLink([
        event.location?.displayName,
        event.body?.content,
        event.bodyPreview,
      ]),
    htmlLink: event.webLink,
    hasAttachments: !!event.hasAttachments,
    // Same field name/meaning as the Google half in services/index.js — the
    // calendar's own assigned color, resolved from the calendar list at
    // fetch time.
    calendarColor: calendarColor || null,
    // Same for the calendar's display name — Outlook's calendar list is
    // itself normalized to expose it as `.summary` (see line ~505 below), so
    // this reads identically to the Google half.
    calendarName: calendarName || null,
    reminders: event.isReminderOn
      ? {
          useDefault: false,
          overrides: [{ minutes: event.reminderMinutesBeforeStart }],
        }
      : { useDefault: false, overrides: [] },
  };
};

// Graph's calendarView response only ever carries the `hasAttachments` flag
// on the event itself — the attachment list is a separate resource that has
// to be fetched per event, unlike Google's, which is inlined on the event.
const normalizeOutlookAttachment = (attachment) => {
  const isReference =
    attachment["@odata.type"] === "#microsoft.graph.referenceAttachment";

  return {
    fileId: attachment.id,
    title: attachment.name,
    contentType: attachment.contentType,
    // Graph reports attachment size directly; Google's Calendar API has no
    // equivalent field on its attachment resource at all.
    size: typeof attachment.size === "number" ? attachment.size : null,
    // Reference attachments (e.g. a shared OneDrive link) have a normal
    // browsable URL; file attachments only ever come back as inline base64
    // (contentBytes), which callers must turn into a downloadable blob.
    fileUrl: isReference ? attachment.sourceUrl : null,
    contentBytes: isReference ? null : attachment.contentBytes,
  };
};

export const fetchOutlookEventAttachments = async (eventId) => {
  const request = () =>
    axios.get(`${GRAPH_BASE}/me/events/${eventId}/attachments`, {
      headers: getOutlookRequestHeaders(),
    });

  try {
    const res = await request();
    return (res.data.value || []).map(normalizeOutlookAttachment);
  } catch (error) {
    if (isUnauthorizedError(error)) {
      try {
        const res = await refreshAuthAndRetry(request);
        return (res.data.value || []).map(normalizeOutlookAttachment);
      } catch (refreshError) {
        console.log(
          "Unable to refresh Outlook token while fetching attachments:",
          refreshError,
        );
        return [];
      }
    }

    console.log("Unable to fetch Outlook attachments:", error);
    return [];
  }
};

export const getEnabledOutlookCalendarIds = () => {
  const { enabledIds } = store.getState().outlookCalendars;
  // `null` means "the signed-in user's default calendar" — Graph has no
  // literal id for that (unlike Google's "primary"), so callers must hit
  // /me/calendarView instead of /me/calendars/{id}/calendarView for it.
  return enabledIds.length ? enabledIds : [null];
};

const calendarViewUrl = (calendarId) =>
  calendarId
    ? `${GRAPH_BASE}/me/calendars/${encodeURIComponent(calendarId)}/calendarView`
    : `${GRAPH_BASE}/me/calendarView`;

// The non-expanded events collection: single events + recurring series
// masters. Unlike calendarView it has no required time window, which is what
// makes whole-calendar search possible.
const eventsCollectionUrl = (calendarId) =>
  calendarId
    ? `${GRAPH_BASE}/me/calendars/${encodeURIComponent(calendarId)}/events`
    : `${GRAPH_BASE}/me/events`;

// Graph's calendar endpoints have no free-text `$search` support (that's
// messages/people only), so event search pushes a `$filter` down instead.
// Subject only: filtering on other fields like location/displayName (a
// complex property) makes Graph return 500 Internal Server Error, and body
// text isn't filterable either. Location/description matching still happens
// client-side for events already in the store.
const buildEventSearchFilter = (searchText) => {
  const escaped = searchText.replace(/'/g, "''"); // OData single-quote escape
  return `contains(subject,'${escaped}')`;
};

// One token refresh shared by a batch of concurrent requests — several may
// 401 at once on an expired token, and racing refreshes must be avoided.
const makeRefreshOnce = () => {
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
// `urlFor` picks) and returns the normalized, flattened results.
const searchOutlookCalendars = async ({ urlFor, params, calendarIds, onCalendarProgress, signal }) => {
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
}) =>
  searchOutlookCalendars({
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
  });

// Single events and series masters matching the query with no date bounds —
// the whole-calendar half of the search.
export const searchOutlookEventMasters = ({
  searchText,
  top = 250,
  calendarIds,
  onCalendarProgress,
  signal,
}) =>
  searchOutlookCalendars({
    urlFor: eventsCollectionUrl,
    params: {
      $filter: buildEventSearchFilter(searchText),
      $top: top,
    },
    calendarIds,
    onCalendarProgress,
    signal,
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
    }),
    searchOutlookEventMasters({ searchText, calendarIds, onCalendarProgress: mergedProgress, signal }),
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

export const fetchOutlookCalendarList = async () => {
  const request = () =>
    axios.get(`${GRAPH_BASE}/me/calendars`, {
      headers: getOutlookRequestHeaders(),
    });

  const applyCalendars = async (calendars) => {
    store.dispatch({ type: SET_OUTLOOK_CALENDAR_LIST, payload: calendars });

    const storedEnabledIds = await getStorageValue(
      OUTLOOK_ENABLED_CALENDAR_IDS_KEY,
      null,
    );
    const validStoredIds = (storedEnabledIds || []).filter((id) =>
      calendars.some((calendar) => calendar.id === id),
    );

    const enabledIds = validStoredIds.length
      ? validStoredIds
      : calendars.filter((c) => c.primary).map((c) => c.id);

    store.dispatch({
      type: SET_OUTLOOK_ENABLED_CALENDAR_IDS,
      payload: enabledIds,
    });
    await setStorageValue(OUTLOOK_ENABLED_CALENDAR_IDS_KEY, enabledIds);

    return calendars;
  };

  // Normalized to the same shape as Google's calendarList entries so
  // consumers (calendar pills, the calendar info panel) don't branch on
  // provider: Graph's `owner`/`canEdit` become an `accessRole`, and its
  // per-calendar `hexColor` (empty when the mailbox uses the "auto" preset)
  // falls back to Outlook's brand blue.
  const normalizeOutlookCalendar = (calendar) => ({
    id: calendar.id,
    summary: calendar.name,
    backgroundColor: calendar.hexColor || "#0078D4",
    primary: !!calendar.isDefaultCalendar,
    accessRole:
      calendar.isDefaultCalendar || calendar.canShare
        ? "owner"
        : calendar.canEdit
          ? "writer"
          : "reader",
    ownerName: calendar.owner?.name || calendar.owner?.address || "",
  });

  try {
    const res = await request();
    const calendars = (res.data.value || []).map(normalizeOutlookCalendar);
    return await applyCalendars(calendars);
  } catch (error) {
    if (isUnauthorizedError(error)) {
      try {
        const res = await refreshAuthAndRetry(request);
        const calendars = (res.data.value || []).map(normalizeOutlookCalendar);
        return await applyCalendars(calendars);
      } catch (refreshError) {
        if (refreshError.signedOut) {
          console.log(
            "Outlook refresh token rejected, clearing authentication",
          );
          await signOutAfterAuthFailure("calendar-list-refresh-rejected");
        } else {
          console.log(
            "Unable to refresh Outlook token (transient), keeping session:",
            refreshError,
          );
        }
        throw refreshError;
      }
    }

    console.log("Unable to fetch Outlook calendar list:", error);
    throw error;
  }
};

export const setOutlookCalendarEnabled = async (calendarId, enabled) => {
  const current = getEnabledOutlookCalendarIds().filter((id) => id !== null);
  const next = enabled
    ? Array.from(new Set([...current, calendarId]))
    : current.filter((id) => id !== calendarId);

  if (!next.length) return;

  store.dispatch({ type: SET_OUTLOOK_ENABLED_CALENDAR_IDS, payload: next });
  await setStorageValue(OUTLOOK_ENABLED_CALENDAR_IDS_KEY, next);
};

export const fetchOutlookUserProfile = async (accessToken) => {
  try {
    const info = await getUserInfo(accessToken);
    store.dispatch({
      type: SET_OUTLOOK_USER_PROFILE,
      payload: { name: info.name, email: info.email, picture: null },
    });
  } catch (error) {
    console.log("Unable to fetch Outlook user profile:", error);
  }
};

export const deleteOutlookEvent = ({ setIsLoading, eventId }) => {
  setIsLoading(true);
  return axios
    .delete(`${GRAPH_BASE}/me/events/${eventId}`, {
      headers: getOutlookRequestHeaders(),
    })
    .catch((err) => {
      console.log(err);
    })
    .finally(() => setIsLoading(false));
};

const fetchOutlookEventById = async (eventId) => {
  const request = () =>
    axios.get(`${GRAPH_BASE}/me/events/${eventId}`, {
      headers: getOutlookRequestHeaders(),
    });

  try {
    const res = await request();
    return res.data;
  } catch (error) {
    if (isUnauthorizedError(error)) {
      try {
        const res = await refreshAuthAndRetry(request);
        return res.data;
      } catch (refreshError) {
        if (refreshError.signedOut) {
          console.log(
            "Outlook refresh token rejected, clearing authentication",
          );
          await signOutAfterAuthFailure("event-by-id-refresh-rejected");
        } else {
          console.log(
            "Unable to refresh Outlook token (transient), keeping session:",
            refreshError,
          );
        }
        throw refreshError;
      }
    }
    throw error;
  }
};

// Graph has no single call to truncate a series the way Google's RRULE
// UNTIL patch does — the series master's own `recurrence` has to be read
// first so its `pattern` can be carried over while only `range` is
// shortened to end the day before the selected occurrence.
export const deleteFollowingOutlookEvents = ({
  setIsLoading,
  seriesMasterId,
  untilDate, // "YYYY-MM-DD" — last date the series should still occur on
}) => {
  setIsLoading(true);

  return fetchOutlookEventById(seriesMasterId)
    .then((seriesMaster) => {
      const { pattern, range } = seriesMaster.recurrence;

      const request = () =>
        axios.patch(
          `${GRAPH_BASE}/me/events/${seriesMasterId}`,
          {
            recurrence: {
              pattern,
              range: {
                type: "endDate",
                startDate: range.startDate,
                endDate: untilDate,
                recurrenceTimeZone: range.recurrenceTimeZone,
              },
            },
          },
          { headers: getOutlookRequestHeaders() },
        );

      return request().catch((error) => {
        if (isUnauthorizedError(error)) return refreshAuthAndRetry(request);
        throw error;
      });
    })
    .catch((err) => {
      console.log(err);
    })
    .finally(() => setIsLoading(false));
};

const RESPOND_ACTION_MAP = {
  accepted: "accept",
  declined: "decline",
  tentative: "tentativelyAccept",
};

// Graph's accept/decline/tentativelyAccept endpoints return 202 with no
// body, unlike Google's PATCH which echoes the full updated event. Build an
// equivalent partial payload here so callers can dispatch UPDATE_EVENT the
// same way for both providers.
export const respondToOutlookEvent = async ({
  eventId,
  attendees = [],
  responseStatus,
}) => {
  const action = RESPOND_ACTION_MAP[responseStatus];
  if (!action) return { data: { id: eventId, attendees } };

  const request = () =>
    axios.post(
      `${GRAPH_BASE}/me/events/${eventId}/${action}`,
      { sendResponse: true },
      { headers: getOutlookRequestHeaders() },
    );

  const buildResult = () => ({
    data: {
      id: eventId,
      attendees: attendees.map((attendee) =>
        attendee?.self ? { ...attendee, responseStatus } : attendee,
      ),
    },
  });

  try {
    await request();
    return buildResult();
  } catch (error) {
    if (isUnauthorizedError(error)) {
      try {
        await refreshAuthAndRetry(request);
        return buildResult();
      } catch (refreshError) {
        if (refreshError.signedOut) {
          console.log(
            "Outlook refresh token rejected, clearing authentication",
          );
          await signOutAfterAuthFailure("respond-event-refresh-rejected");
        } else {
          console.log(
            "Unable to refresh Outlook token (transient), keeping session:",
            refreshError,
          );
        }
        throw refreshError;
      }
    }

    throw error;
  }
};
