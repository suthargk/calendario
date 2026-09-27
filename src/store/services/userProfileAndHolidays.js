import axios from 'axios';
import dayjs from 'dayjs';

import { ADD_HOLIDAYS } from '../actions';
import store from '../reducers';
import { selectActiveAccounts } from '../selectors/accounts';
import { getAuthHeaders, handleRefreshFailure, isUnauthorizedError, refreshAuthAndRetry } from './accountAuth';

// The holiday calendar is public, so any connected Google account can read
// it — the first one (the default account, when connected) does.
export const fetchHolidays = async ({
  timeMin = dayjs().startOf("month").utc().format(),
  timeMax = dayjs().endOf("month").utc().format(),
  setIsHolidaySectionLoading = () => {},
}) => {
  const account = selectActiveAccounts(store.getState(), "google")[0];
  if (!account) {
    setIsHolidaySectionLoading(false);
    return;
  }

  setIsHolidaySectionLoading(true);
  const request = () =>
    axios.get(
      "https://www.googleapis.com/calendar/v3/calendars/en.indian%23holiday@group.v.calendar.google.com/events/",
      {
        headers: getAuthHeaders("google", account.id),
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
        const res = await refreshAuthAndRetry("google", account.id, request);
        store.dispatch({
          type: ADD_HOLIDAYS,
          payload: res.data,
        });
        return;
      } catch (refreshError) {
        await handleRefreshFailure("google", account.id, refreshError, "holidays-refresh-failed");
        return;
      }
    }

    console.log(error);
  } finally {
    setIsHolidaySectionLoading(false);
  }
};
