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
} from '../actions';
import store from '../reducers';
import { getRequestHeaders } from './axios';
import { notifyBackgroundOfEvents } from './badge';
import { clearStoredAuth, getUserInfo, refreshAccessToken } from './googleAuth';
import {
  deleteFollowingOutlookEvents,
  deleteOutlookEvent,
  fetchOutlookEventsForRange,
  respondToOutlookEvent,
} from './outlook';
import { ENABLED_CALENDAR_IDS_KEY, getStorageValue, setStorageValue } from './storage';

dayjs.extend(utc);

const isUnauthorizedError = (error) => error.response && error.response.status === 401;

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

const fetchGoogleEventItems = async ({ timeMin, timeMax }) => {
  const calendarIds = getEnabledCalendarIds();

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
    const request = () =>
      axios.get(
        `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/`,
        {
          headers: getRequestHeaders(),
          params: {
            timeMin,
            timeMax,
            singleEvents: true,
            orderBy: "startTime",
          },
        }
      );

    try {
      const res = await request();
      return (res.data.items || []).map((item) => ({
        ...item,
        calendarId,
        provider: "google",
      }));
    } catch (error) {
      if (isUnauthorizedError(error)) {
        await refreshOnce();
        const res = await request();
        return (res.data.items || []).map((item) => ({
          ...item,
          calendarId,
          provider: "google",
        }));
      }
      throw error;
    }
  };

  try {
    const results = await Promise.all(calendarIds.map(fetchForCalendar));
    return results.flat();
  } catch (error) {
    if (isUnauthorizedError(error)) {
      console.log("Unable to refresh Google token, clearing authentication");
      await signOutAfterAuthFailure();
    }
    throw error;
  }
};

export const fetchEvents = async ({
  timeMin = dayjs().startOf("month").utc().format(),
  timeMax = dayjs().endOf("month").utc().format(),
  setIsEventSectionLoading,
  // Scope the fetch to a single provider ("google" | "outlook"). Used by
  // the per-account "Sync Now" button, which shouldn't also re-fetch (or
  // touch the last-synced timestamp of) the other connected provider.
  // Leave undefined for the normal "refresh whatever is signed in" case.
  provider,
}) => {
  setIsEventSectionLoading(true);

  const isGoogleSignedIn = store.getState().user.isSignedIn;
  const isOutlookSignedIn = store.getState().outlookUser.isSignedIn;
  const shouldFetchGoogle = isGoogleSignedIn && provider !== "outlook";
  const shouldFetchOutlook = isOutlookSignedIn && provider !== "google";

  // Fetch both providers independently — one failing shouldn't blank out
  // events from the other.
  const [googleResult, outlookResult] = await Promise.allSettled([
    shouldFetchGoogle
      ? fetchGoogleEventItems({ timeMin, timeMax })
      : Promise.resolve([]),
    shouldFetchOutlook
      ? fetchOutlookEventsForRange({ timeMin, timeMax })
      : Promise.resolve([]),
  ]);

  if (googleResult.status === "rejected") {
    console.log("Unable to fetch Google events:", googleResult.reason);
  }
  if (outlookResult.status === "rejected") {
    console.log("Unable to fetch Outlook events:", outlookResult.reason);
  }

  // ADD_EVENTS replaces the whole list rather than merging, so a
  // provider-scoped sync has to carry forward the other provider's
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
  ];

  try {
    store.dispatch({
      type: ADD_EVENTS,
      payload: { items: mergedItems },
    });

    // Each provider's "last synced" only reflects that provider's own fetch
    // actually running and succeeding — a scoped sync must not touch the
    // other provider's timestamp either.
    const syncedAt = Date.now();
    if (shouldFetchGoogle && googleResult.status === "fulfilled") {
      store.dispatch({ type: SET_LAST_SYNCED, payload: syncedAt });
    }
    if (shouldFetchOutlook && outlookResult.status === "fulfilled") {
      store.dispatch({ type: SET_OUTLOOK_LAST_SYNCED, payload: syncedAt });
    }

    notifyBackgroundOfEvents(mergedItems);
  } finally {
    // Guarantee the loading flag clears even if something in the dispatch
    // (e.g. a malformed event from either provider) throws — otherwise the
    // UI is stuck on the skeleton forever with no indication why.
    setIsEventSectionLoading(false);
  }

  if (googleResult.status === "rejected" && outlookResult.status === "rejected") {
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
    return await request();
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

const fetchGoogleEventsInRange = async ({
  calendarId = "primary",
  timeMin,
  timeMax,
}) => {
  const request = () =>
    axios.get(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`,
      {
        headers: getRequestHeaders(),
        params: { timeMin, timeMax, singleEvents: true, orderBy: "startTime" },
      }
    );

  try {
    const res = await request();
    return res.data.items || [];
  } catch (error) {
    if (isUnauthorizedError(error)) {
      const res = await refreshAuthAndRetry(request);
      return res.data.items || [];
    }
    throw error;
  }
};

// Google has no single call for "update attendee status on this occurrence
// and all following ones" — there's no range-exception concept for
// recurring events, only individual instance exceptions. The only way to
// do it is to fetch every future occurrence and PATCH each one's attendee
// status. Capped at 12 months out so an open-ended series doesn't turn
// into an unbounded number of requests.
export const respondToFollowingEvents = async ({
  seriesMasterId,
  calendarId = "primary",
  timeMin,
  timeMax,
  responseStatus,
}) => {
  const items = await fetchGoogleEventsInRange({ calendarId, timeMin, timeMax });
  const occurrences = items.filter(
    (item) => item.recurringEventId === seriesMasterId,
  );

  await Promise.all(
    occurrences.map((occurrence) => {
      const patchedAttendees = (occurrence.attendees || []).map((attendee) =>
        attendee?.self ? { ...attendee, responseStatus } : attendee,
      );

      const request = () =>
        axios.patch(
          `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${occurrence.id}`,
          { attendees: patchedAttendees },
          { headers: getRequestHeaders() },
        );

      return request().catch((error) => {
        if (isUnauthorizedError(error)) return refreshAuthAndRetry(request);
        throw error;
      });
    }),
  );
};
