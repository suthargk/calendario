import axios from 'axios';

import store from '../reducers';
import { selectActiveAccounts } from '../selectors/accounts';
import { getAuthHeaders, handleRefreshFailure, isUnauthorizedError, refreshAuthAndRetry } from './accountAuth';

// The public holiday calendar Calendario shows as holiday chips.
export const HOLIDAY_CALENDAR_ID = "en.indian#holiday@group.v.calendar.google.com";

// The holiday calendar is public, so any connected Google account can read
// it — the first one (the default account, when connected) does. Resolves
// the raw API response without touching the store; `{ items: [] }` when no
// Google account is connected.
export const fetchHolidayItems = async ({ timeMin, timeMax }) => {
  const account = selectActiveAccounts(store.getState(), "google")[0];
  if (!account) return { items: [] };

  const request = () =>
    axios.get(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(HOLIDAY_CALENDAR_ID)}/events/`,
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
