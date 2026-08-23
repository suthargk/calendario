import axios from 'axios';

import { SET_CALENDAR_LIST, SET_ENABLED_CALENDAR_IDS } from '../actions';
import store from '../reducers';
import { getRequestHeaders } from './axios';
import { getEnabledCalendarIds, isUnauthorizedError, refreshAuthAndRetry, signOutAfterAuthFailure } from './serviceHelpers';
import { ENABLED_CALENDAR_IDS_KEY, getStorageValue, setStorageValue } from './storage';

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
