import axios from 'axios';
import dayjs from 'dayjs';

import { ADD_HOLIDAYS, SET_USER_PROFILE } from '../actions';
import store from '../reducers';
import { getRequestHeaders } from './axios';
import { getUserInfo } from './googleAuth';
import { isUnauthorizedError, refreshAuthAndRetry, signOutAfterAuthFailure } from './serviceHelpers';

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
