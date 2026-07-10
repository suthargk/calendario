import axios from 'axios';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';

import {
  ADD_EVENTS,
  ADD_HOLIDAYS,
  SET_USER_AUTH,
} from '../actions';
import store from '../reducers';
import { getRequestHeaders } from './axios';
import { notifyBackgroundOfEvents } from './badge';
import { clearStoredAuth, refreshAccessToken } from './googleAuth';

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

export const fetchEvents = async ({
  timeMin = dayjs().startOf("month").utc().format(),
  timeMax = dayjs().endOf("month").utc().format(),
  setIsEventSectionLoading,
}) => {
  setIsEventSectionLoading(true);
  const request = () =>
    axios.get("https://www.googleapis.com/calendar/v3/calendars/primary/events/", {
      headers: getRequestHeaders(),
      params: {
        timeMin,
        timeMax,
        singleEvents: true,
        orderBy: "startTime",
      },
    });

  try {
    const res = await request();
    store.dispatch({
      type: ADD_EVENTS,
      payload: res.data,
    });
    notifyBackgroundOfEvents(res.data.items);
  } catch (error) {
    if (isUnauthorizedError(error)) {
      try {
        const res = await refreshAuthAndRetry(request);
        store.dispatch({
          type: ADD_EVENTS,
          payload: res.data,
        });
        notifyBackgroundOfEvents(res.data.items);
        return;
      } catch (refreshError) {
        console.log("Unable to refresh Google token, clearing authentication");
        await signOutAfterAuthFailure();
        throw refreshError;
      }
    }

    throw error;
  } finally {
    setIsEventSectionLoading(false);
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
  userSelectedDateFormat,
  deleteType,
}) => {
  setIsLoading(true);
  return axios
    .delete(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events/${eventId}${
        deleteType === "this_event" ? "_" + userSelectedDateFormat : ""
      }`,
      {
        headers: getRequestHeaders(),
      }
    )
    .catch((err) => {
      console.log(err);
    })
    .finally(() => setIsLoading(false));
};

export const deleteFollowingEvents = ({
  setIsLoading,
  recurrenceCondition,
  eventId,
}) => {
  setIsLoading(true);
  return axios.patch(
    ` https://www.googleapis.com/calendar/v3/calendars/primary/events/${eventId}`,
    {
      recurrence: recurrenceCondition,
    },
    {
      headers: getRequestHeaders(),
    }
  );
};

export const respondToEvent = async ({
  eventId,
  attendees = [],
  responseStatus, // "accepted" | "declined" | "tentative" | "needsAction"
  sendUpdates = "all", // Google Calendar API: "all" | "externalOnly" | "none"
}) => {
  const request = () =>
    axios.patch(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events/${eventId}`,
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
