import axios from 'axios';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';

import {
  ADD_EVENTS,
  ADD_HOLIDAYS,
} from '../actions';
import store from '../reducers';
import { getRequestHeaders } from './axios';

dayjs.extend(utc);

export const fetchEvents = ({
  timeMin = dayjs().startOf("month").utc().format(),
  timeMax = dayjs().endOf("month").utc().format(),
  setIsEventSectionLoading,
}) => {
  setIsEventSectionLoading(true);
  return axios
    .get("https://www.googleapis.com/calendar/v3/calendars/primary/events/", {
      headers: getRequestHeaders(),
      params: { timeMin, timeMax },
    })
    .then((res) =>
      store.dispatch({
        type: ADD_EVENTS,
        payload: res.data,
      })
    )
    .finally(() => {
      setIsEventSectionLoading(false);
    });
};

export const fetchHolidays = ({
  timeMin = dayjs().startOf("month").utc().format(),
  timeMax = dayjs().endOf("month").utc().format(),
  setIsHolidaySectionLoading = () => {},
}) => {
  setIsHolidaySectionLoading(true);
  return axios
    .get(
      "https://www.googleapis.com/calendar/v3/calendars/en.indian%23holiday@group.v.calendar.google.com/events/",
      {
        headers: getRequestHeaders(),
        params: { timeMin, timeMax },
      }
    )
    .then((res) =>
      store.dispatch({
        type: ADD_HOLIDAYS,
        payload: res.data,
      })
    )
    .finally(() => {
      setIsHolidaySectionLoading(false);
    });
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
