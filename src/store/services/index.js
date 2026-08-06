import axios from 'axios';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';

import {
  ADD_EVENTS,
  ADD_HOLIDAYS,
  SET_CALENDAR_LIST,
  SET_ENABLED_CALENDAR_IDS,
  SET_LAST_SYNCED,
  SET_OUTLOOK_LAST_SYNCED,
  SET_USER_AUTH,
  SET_USER_PROFILE,
  SET_ZOOM_LAST_SYNCED,
} from '../actions';
import store from '../reducers';
import { getRequestHeaders } from './axios';
import { notifyBackgroundOfEvents } from './badge';
import { clearStoredAuth, getUserInfo, refreshAccessToken } from './googleAuth';
import { extractTeamsMeetingLink, extractZoomMeetingLink } from './meetingLinks';
import { mergeCalendarProgress } from './progress';
import {
  deleteFollowingOutlookEvents,
  deleteOutlookEvent,
  fetchOutlookEventsForRange,
  respondToOutlookEvent,
  searchOutlookEventOccurrences,
  searchOutlookEvents,
} from './outlook';
import { ENABLED_CALENDAR_IDS_KEY, getStorageValue, setStorageValue } from './storage';
import { fetchZoomEventsForRange, searchZoomEvents } from './zoom';

dayjs.extend(utc);

const isUnauthorizedError = (error) => error.response && error.response.status === 401;

const isRateLimitError = (error) => {
  const status = error.response?.status;
  if (status === 429) return true;
  if (status !== 403) return false;
  const reason = error.response?.data?.error?.errors?.[0]?.reason;
  return reason === "rateLimitExceeded" || reason === "userRateLimitExceeded";
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Google's Calendar API only ever populates `conferenceData`/`hangoutLink`
// for its own Meet integration — a Teams invite that lands on a Google
// event (calendar interop, or a link pasted by hand) has no structured
// field of its own, so it's recovered from the location/description text
// instead, the same way a Meet link is recovered from an Outlook event.
const normalizeGoogleEvent = (item, calendarId, calendarColor, calendarName) => ({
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

// Google's Calendar API enforces a per-user QPS/burst limit that a batch of
// concurrent requests (e.g. patching every occurrence of a recurring event)
// can easily blow past. Retry those with exponential backoff instead of
// letting the whole batch fail.
const withRateLimitRetry = async (request, retries = 5, attempt = 0) => {
  try {
    return await request();
  } catch (error) {
    if (isRateLimitError(error) && attempt < retries) {
      await sleep(500 * 2 ** attempt + Math.random() * 250);
      return withRateLimitRetry(request, retries, attempt + 1);
    }
    throw error;
  }
};

const signOutAfterAuthFailure = async () => {
  await clearStoredAuth();
  store.dispatch({
    type: SET_USER_AUTH,
    payload: {
      isSignedIn: false,
      access_token: null,
    },
  });
};

const refreshAuthAndRetry = async (request) => {
  const accessToken = await refreshAccessToken();

  store.dispatch({
    type: SET_USER_AUTH,
    payload: {
      isSignedIn: true,
      access_token: accessToken,
    },
  });

  return request();
};

export const getEnabledCalendarIds = () => {
  const { enabledIds } = store.getState().calendars;
  return enabledIds.length ? enabledIds : ["primary"];
};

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

const fetchGoogleEventItems = async ({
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

// Server-side event search: the query is pushed down to each provider's API
// (Google `q`, Graph `$filter`) instead of bulk-fetching events to filter
// locally. Returns matches WITHOUT touching the store — the store only ever
// holds the displayed month, and search must not clobber the main view.
//
// Skip focusTime/outOfOffice/workingLocation noise; birthdays and
// Gmail-created events (flights, reservations, ...) are welcome.
const GOOGLE_SEARCH_EVENT_TYPES = ["default", "birthday", "fromGmail"];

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
const searchGoogleEvents = async ({ query, timeMin, timeMax, calendarIds, onCalendarProgress, signal }) => {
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
    }),
    fetchGoogleEventItems({
      q: query,
      maxResults: 1000,
      eventTypes: GOOGLE_SEARCH_EVENT_TYPES,
      expandRecurring: false,
      calendarIds,
      onCalendarProgress: mergedProgress,
      signal,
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
// Exported because the search UI re-applies it after loading more months of
// occurrences on demand — a master shown initially may only then get its
// first occurrence.
export const dedupeSearchResults = (events) => {
  const seen = new Set();
  const deduped = events.filter((event) => {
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

// Occurrence-expanding search only, over an explicit window — used by the
// search UI's "show more months" to extend a recurring match beyond the
// initial window without refetching the unbounded masters half.
export const searchEventOccurrenceItems = async ({ query, timeMin, timeMax }) => {
  const isGoogleSignedIn = store.getState().user.isSignedIn;
  const isOutlookSignedIn = store.getState().outlookUser.isSignedIn;

  const [googleResult, outlookResult] = await Promise.allSettled([
    isGoogleSignedIn
      ? fetchGoogleEventItems({
          q: query,
          timeMin,
          timeMax,
          maxResults: 1000,
          eventTypes: GOOGLE_SEARCH_EVENT_TYPES,
        })
      : Promise.resolve([]),
    isOutlookSignedIn
      ? searchOutlookEventOccurrences({ searchText: query, timeMin, timeMax })
      : Promise.resolve([]),
  ]);

  if (googleResult.status === "rejected") {
    console.log("Google occurrence search failed:", googleResult.reason);
  }
  if (outlookResult.status === "rejected") {
    console.log("Outlook occurrence search failed:", outlookResult.reason);
  }
  if (googleResult.status === "rejected" && outlookResult.status === "rejected") {
    throw googleResult.reason;
  }

  return [
    ...(googleResult.status === "fulfilled" ? googleResult.value : []),
    ...(outlookResult.status === "fulfilled" ? outlookResult.value : []),
  ];
};

// Server-side event search across the whole calendar for both providers.
// Each provider fires two requests: an unbounded one for one-off events and
// recurring series masters, and a bounded occurrence-expanding one (next 6
// months) so recurring matches show up as their next concrete occurrence.
export const searchEventItems = async ({ query, onCalendarProgress, calendarIds, signal }) => {
  const isGoogleSignedIn = store.getState().user.isSignedIn;
  const isOutlookSignedIn = store.getState().outlookUser.isSignedIn;
  const isZoomSignedIn = store.getState().zoomUser.isSignedIn;

  // calendarIds, when passed (e.g. a "retry failed calendars" rerun), scopes
  // each provider to just its listed ids instead of every enabled calendar —
  // an explicit empty list for a provider means "nothing of this provider
  // needs retrying", skipping it entirely rather than refetching calendars
  // that already succeeded.
  const shouldSearchGoogle = isGoogleSignedIn && (!calendarIds || calendarIds.google?.length > 0);
  const shouldSearchOutlook = isOutlookSignedIn && (!calendarIds || calendarIds.outlook?.length > 0);
  const shouldSearchZoom = isZoomSignedIn && (!calendarIds || calendarIds.zoom?.length > 0);

  // Expansion window for recurring occurrences only — full-calendar coverage
  // comes from the unbounded requests.
  const occurrenceTimeMin = dayjs().startOf("day").utc().format();
  const occurrenceTimeMax = dayjs()
    .add(SEARCH_OCCURRENCE_WINDOW_MONTHS, "month")
    .endOf("day")
    .utc()
    .format();

  const [googleResult, outlookResult, zoomResult] = await Promise.allSettled([
    shouldSearchGoogle
      ? searchGoogleEvents({
          query,
          timeMin: occurrenceTimeMin,
          timeMax: occurrenceTimeMax,
          calendarIds: calendarIds?.google,
          onCalendarProgress,
          signal,
        })
      : Promise.resolve([]),
    shouldSearchOutlook
      ? searchOutlookEvents({
          searchText: query,
          timeMin: occurrenceTimeMin,
          timeMax: occurrenceTimeMax,
          calendarIds: calendarIds?.outlook,
          onCalendarProgress,
          signal,
        })
      : Promise.resolve([]),
    shouldSearchZoom
      ? searchZoomEvents({
          query,
          timeMin: occurrenceTimeMin,
          timeMax: occurrenceTimeMax,
          onCalendarProgress,
          signal,
        })
      : Promise.resolve([]),
  ]);

  if (googleResult.status === "rejected" && !axios.isCancel(googleResult.reason)) {
    console.log("Unable to fetch Google events for search:", googleResult.reason);
  }
  if (outlookResult.status === "rejected" && !axios.isCancel(outlookResult.reason)) {
    console.log("Unable to fetch Outlook events for search:", outlookResult.reason);
  }
  if (zoomResult.status === "rejected" && !axios.isCancel(zoomResult.reason)) {
    console.log("Unable to fetch Zoom meetings for search:", zoomResult.reason);
  }

  if (
    googleResult.status === "rejected" &&
    outlookResult.status === "rejected" &&
    zoomResult.status === "rejected"
  ) {
    throw googleResult.reason;
  }

  return dedupeSearchResults([
    ...(googleResult.status === "fulfilled" ? googleResult.value : []),
    ...(outlookResult.status === "fulfilled" ? outlookResult.value : []),
    ...(zoomResult.status === "fulfilled" ? zoomResult.value : []),
  ]);
};

// Every event (both providers) inside an explicit range, expanded to
// concrete occurrences — used by date-scoped smart search terms ("today",
// "next week", ...), where the range itself is the filter and a server-side
// text query wouldn't apply. Returns WITHOUT touching the store, same
// contract as searchEventItems.
export const fetchEventsInRange = async ({ timeMin, timeMax, onCalendarProgress, calendarIds, signal }) => {
  const isGoogleSignedIn = store.getState().user.isSignedIn;
  const isOutlookSignedIn = store.getState().outlookUser.isSignedIn;
  const isZoomSignedIn = store.getState().zoomUser.isSignedIn;

  const shouldSearchGoogle = isGoogleSignedIn && (!calendarIds || calendarIds.google?.length > 0);
  const shouldSearchOutlook = isOutlookSignedIn && (!calendarIds || calendarIds.outlook?.length > 0);
  const shouldSearchZoom = isZoomSignedIn && (!calendarIds || calendarIds.zoom?.length > 0);

  const [googleResult, outlookResult, zoomResult] = await Promise.allSettled([
    shouldSearchGoogle
      ? fetchGoogleEventItems({
          timeMin,
          timeMax,
          eventTypes: GOOGLE_SEARCH_EVENT_TYPES,
          calendarIds: calendarIds?.google,
          onCalendarProgress,
          signal,
        })
      : Promise.resolve([]),
    shouldSearchOutlook
      ? fetchOutlookEventsForRange({
          timeMin,
          timeMax,
          calendarIds: calendarIds?.outlook,
          onCalendarProgress,
          signal,
        })
      : Promise.resolve([]),
    shouldSearchZoom
      ? fetchZoomEventsForRange({ timeMin, timeMax, onCalendarProgress, signal })
      : Promise.resolve([]),
  ]);

  if (googleResult.status === "rejected" && !axios.isCancel(googleResult.reason)) {
    console.log("Unable to fetch Google events for range search:", googleResult.reason);
  }
  if (outlookResult.status === "rejected" && !axios.isCancel(outlookResult.reason)) {
    console.log("Unable to fetch Outlook events for range search:", outlookResult.reason);
  }
  if (zoomResult.status === "rejected" && !axios.isCancel(zoomResult.reason)) {
    console.log("Unable to fetch Zoom meetings for range search:", zoomResult.reason);
  }
  if (
    googleResult.status === "rejected" &&
    outlookResult.status === "rejected" &&
    zoomResult.status === "rejected"
  ) {
    throw googleResult.reason;
  }

  return [
    ...(googleResult.status === "fulfilled" ? googleResult.value : []),
    ...(outlookResult.status === "fulfilled" ? outlookResult.value : []),
    ...(zoomResult.status === "fulfilled" ? zoomResult.value : []),
  ];
};

export const fetchEvents = async ({
  timeMin = dayjs().startOf("month").utc().format(),
  timeMax = dayjs().endOf("month").utc().format(),
  setIsEventSectionLoading,
  // Scope the fetch to a single provider ("google" | "outlook" | "zoom").
  // Used by the per-account "Sync Now" button, which shouldn't also
  // re-fetch (or touch the last-synced timestamp of) the other connected
  // providers. Leave undefined for the normal "refresh whatever is signed
  // in" case.
  provider,
}) => {
  setIsEventSectionLoading(true);

  const isGoogleSignedIn = store.getState().user.isSignedIn;
  const isOutlookSignedIn = store.getState().outlookUser.isSignedIn;
  const isZoomSignedIn = store.getState().zoomUser.isSignedIn;
  const shouldFetchGoogle = isGoogleSignedIn && (!provider || provider === "google");
  const shouldFetchOutlook = isOutlookSignedIn && (!provider || provider === "outlook");
  const shouldFetchZoom = isZoomSignedIn && (!provider || provider === "zoom");

  // Fetch every provider independently — one failing shouldn't blank out
  // events from the others.
  const [googleResult, outlookResult, zoomResult] = await Promise.allSettled([
    shouldFetchGoogle
      ? fetchGoogleEventItems({ timeMin, timeMax })
      : Promise.resolve([]),
    shouldFetchOutlook
      ? fetchOutlookEventsForRange({ timeMin, timeMax })
      : Promise.resolve([]),
    shouldFetchZoom
      ? fetchZoomEventsForRange({ timeMin, timeMax })
      : Promise.resolve([]),
  ]);

  if (googleResult.status === "rejected") {
    console.log("Unable to fetch Google events:", googleResult.reason);
  }
  if (outlookResult.status === "rejected") {
    console.log("Unable to fetch Outlook events:", outlookResult.reason);
  }
  if (zoomResult.status === "rejected") {
    console.log("Unable to fetch Zoom meetings:", zoomResult.reason);
  }

  // ADD_EVENTS replaces the whole list rather than merging, so a
  // provider-scoped sync has to carry forward the other providers'
  // currently-stored events itself or they'd be wiped out.
  const preservedItems = provider
    ? [
        ...store.getState().events.confirmedEventList,
        ...store.getState().events.cancelledEventList,
      ].filter((item) => item.provider !== provider)
    : [];

  const mergedItems = [
    ...preservedItems,
    ...(googleResult.status === "fulfilled" ? googleResult.value : []),
    ...(outlookResult.status === "fulfilled" ? outlookResult.value : []),
    ...(zoomResult.status === "fulfilled" ? zoomResult.value : []),
  ];

  try {
    store.dispatch({
      type: ADD_EVENTS,
      payload: { items: mergedItems },
    });

    // Each provider's "last synced" only reflects that provider's own fetch
    // actually running and succeeding — a scoped sync must not touch the
    // other providers' timestamps either.
    const syncedAt = Date.now();
    if (shouldFetchGoogle && googleResult.status === "fulfilled") {
      store.dispatch({ type: SET_LAST_SYNCED, payload: syncedAt });
    }
    if (shouldFetchOutlook && outlookResult.status === "fulfilled") {
      store.dispatch({ type: SET_OUTLOOK_LAST_SYNCED, payload: syncedAt });
    }
    if (shouldFetchZoom && zoomResult.status === "fulfilled") {
      store.dispatch({ type: SET_ZOOM_LAST_SYNCED, payload: syncedAt });
    }

    notifyBackgroundOfEvents(mergedItems);
  } finally {
    // Guarantee the loading flag clears even if something in the dispatch
    // (e.g. a malformed event from either provider) throws — otherwise the
    // UI is stuck on the skeleton forever with no indication why.
    setIsEventSectionLoading(false);
  }

  if (
    googleResult.status === "rejected" &&
    outlookResult.status === "rejected" &&
    zoomResult.status === "rejected"
  ) {
    throw googleResult.reason;
  }
};

export const fetchCalendarList = async () => {
  const request = () =>
    axios.get("https://www.googleapis.com/calendar/v3/users/me/calendarList", {
      headers: getRequestHeaders(),
    });

  try {
    const res = await request();
    const calendars = res.data.items || [];
    store.dispatch({ type: SET_CALENDAR_LIST, payload: calendars });

    const storedEnabledIds = await getStorageValue(ENABLED_CALENDAR_IDS_KEY, null);
    const validStoredIds = (storedEnabledIds || []).filter((id) =>
      calendars.some((calendar) => calendar.id === id)
    );

    const enabledIds = validStoredIds.length
      ? validStoredIds
      : calendars.filter((c) => c.primary).map((c) => c.id);

    store.dispatch({ type: SET_ENABLED_CALENDAR_IDS, payload: enabledIds });
    await setStorageValue(ENABLED_CALENDAR_IDS_KEY, enabledIds);

    return calendars;
  } catch (error) {
    if (isUnauthorizedError(error)) {
      try {
        const res = await refreshAuthAndRetry(request);
        const calendars = res.data.items || [];
        store.dispatch({ type: SET_CALENDAR_LIST, payload: calendars });
        return calendars;
      } catch (refreshError) {
        console.log("Unable to refresh Google token, clearing authentication");
        await signOutAfterAuthFailure();
        throw refreshError;
      }
    }

    console.log("Unable to fetch calendar list:", error);
    throw error;
  }
};

export const setCalendarEnabled = async (calendarId, enabled) => {
  const current = getEnabledCalendarIds();
  const next = enabled
    ? Array.from(new Set([...current, calendarId]))
    : current.filter((id) => id !== calendarId);

  // Always keep at least one calendar syncing.
  if (!next.length) return;

  store.dispatch({ type: SET_ENABLED_CALENDAR_IDS, payload: next });
  await setStorageValue(ENABLED_CALENDAR_IDS_KEY, next);
};

export const fetchUserProfile = async (accessToken) => {
  try {
    const info = await getUserInfo(accessToken);
    store.dispatch({
      type: SET_USER_PROFILE,
      payload: {
        name: info.name,
        email: info.email,
        picture: info.picture,
      },
    });
  } catch (error) {
    console.log("Unable to fetch Google user profile:", error);
  }
};

export const fetchHolidays = async ({
  timeMin = dayjs().startOf("month").utc().format(),
  timeMax = dayjs().endOf("month").utc().format(),
  setIsHolidaySectionLoading = () => {},
}) => {
  setIsHolidaySectionLoading(true);
  const request = () =>
    axios.get(
      "https://www.googleapis.com/calendar/v3/calendars/en.indian%23holiday@group.v.calendar.google.com/events/",
      {
        headers: getRequestHeaders(),
        params: { timeMin, timeMax },
      }
    );

  try {
    const res = await request();
    store.dispatch({
      type: ADD_HOLIDAYS,
      payload: res.data,
    });
  } catch (error) {
    if (isUnauthorizedError(error)) {
      try {
        const res = await refreshAuthAndRetry(request);
        store.dispatch({
          type: ADD_HOLIDAYS,
          payload: res.data,
        });
        return;
      } catch (refreshError) {
        console.log("Unable to refresh Google token, clearing authentication");
        await signOutAfterAuthFailure();
        return;
      }
    }

    console.log(error);
  } finally {
    setIsHolidaySectionLoading(false);
  }
};

export const deleteEvent = ({
  setIsLoading,
  eventId,
  calendarId = "primary",
  provider = "google",
}) => {
  if (provider === "outlook") {
    return deleteOutlookEvent({ setIsLoading, eventId });
  }

  // Zoom is read-only here (no meeting:write scope requested — see
  // ZOOM_SCOPES in background.js), and a Zoom-sourced event's fake
  // calendarId/eventId ("zoom"/"zoom-<id>") isn't a real Google Calendar
  // resource, so it must never fall through to the Google branch below.
  if (provider === "zoom") {
    console.log("Deleting a Zoom meeting isn't supported yet.");
    return Promise.resolve();
  }

  setIsLoading(true);
  return axios
    .delete(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${eventId}`,
      {
        headers: getRequestHeaders(),
      }
    )
    .catch((err) => {
      console.log(err);
    })
    .finally(() => setIsLoading(false));
};

// Recurring instances fetched via events.list (singleEvents=true) don't carry
// the series' `recurrence` RRULE — only the series master does. Fetch it
// directly by id so callers can read/patch the actual RRULE.
export const fetchGoogleEventById = ({ eventId, calendarId = "primary" }) => {
  return axios
    .get(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${eventId}`,
      {
        headers: getRequestHeaders(),
      }
    )
    .then((res) => res.data);
};

export const deleteFollowingEvents = ({
  setIsLoading,
  recurrenceCondition,
  eventId,
  calendarId = "primary",
  provider = "google",
  untilDate,
}) => {
  if (provider === "outlook") {
    return deleteFollowingOutlookEvents({
      setIsLoading,
      seriesMasterId: eventId,
      untilDate,
    });
  }

  setIsLoading(true);
  return axios
    .patch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${eventId}`,
      {
        recurrence: recurrenceCondition,
      },
      {
        headers: getRequestHeaders(),
      }
    )
    .catch((err) => {
      console.log(err);
    })
    .finally(() => setIsLoading(false));
};

export const respondToEvent = async ({
  eventId,
  calendarId = "primary",
  attendees = [],
  responseStatus, // "accepted" | "declined" | "tentative" | "needsAction"
  sendUpdates = "all", // Google Calendar API: "all" | "externalOnly" | "none"
  provider = "google",
}) => {
  if (provider === "outlook") {
    return respondToOutlookEvent({ eventId, attendees, responseStatus });
  }

  // Zoom's "attendees" are really settings.meeting_invitees, an access list
  // with no real accept/decline concept — there's no endpoint to call, and
  // eventId/calendarId here would be Zoom's synthetic ids anyway ("zoom"/
  // "zoom-<id>"), not real Google Calendar resources. The UI never actually
  // offers this (see the isAttendee guard in CalendarEventCard/index.jsx),
  // but this stays as a safety net rather than silently misrouting to the
  // Google branch below.
  if (provider === "zoom") {
    console.log("Responding to a Zoom meeting invite isn't supported.");
    return { data: { id: eventId, attendees } };
  }

  const request = () =>
    axios.patch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${eventId}`,
      {
        attendees: attendees.map((attendee) => {
          if (attendee?.self) {
            return { ...attendee, responseStatus };
          }
          return attendee;
        }),
      },
      {
        headers: getRequestHeaders(),
        params: { sendUpdates },
      }
    );

  try {
    return await withRateLimitRetry(request);
  } catch (error) {
    if (isUnauthorizedError(error)) {
      try {
        return await refreshAuthAndRetry(request);
      } catch (refreshError) {
        console.log("Unable to refresh Google token, clearing authentication");
        await signOutAfterAuthFailure();
        throw refreshError;
      }
    }

    throw error;
  }
};

