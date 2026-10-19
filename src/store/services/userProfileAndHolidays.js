import axios from 'axios';

import store from '../reducers';
import { selectActiveAccounts } from '../selectors/accounts';
import { getAuthHeaders, handleRefreshFailure, isUnauthorizedError, refreshAuthAndRetry } from './accountAuth';

// The holiday calendar is public, so any connected Google account can read
// it — the first one (the default account, when connected) does. Resolves
// the raw API response without touching the store; `{ items: [] }` when no
// Google account is connected.
export const fetchHolidayItems = async ({ timeMin, timeMax }) => {
  const account = selectActiveAccounts(store.getState(), "google")[0];
  if (!account) return { items: [] };

  const request = () =>
    axios.get(
      "https://www.googleapis.com/calendar/v3/calendars/en.indian%23holiday@group.v.calendar.google.com/events/",
      {
        headers: getAuthHeaders("google", account.id),
        params: { timeMin, timeMax },
      }
    );

  try {
    return (await request()).data;
  } catch (error) {
    if (!isUnauthorizedError(error)) throw error;
    try {
      return (await refreshAuthAndRetry("google", account.id, request)).data;
    } catch (refreshError) {
      await handleRefreshFailure("google", account.id, refreshError, "holidays-refresh-failed");
      throw refreshError;
    }
  }
};
