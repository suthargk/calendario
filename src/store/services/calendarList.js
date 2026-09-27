import axios from 'axios';

import { SET_ACCOUNT_CALENDARS, SET_ACCOUNT_ENABLED_CALENDAR_IDS } from '../actions';
import store from '../reducers';
import { DEFAULT_ACCOUNT_ID, getAccountEnabledCalendarIds, selectAccount } from '../selectors/accounts';
import { getAuthHeaders, handleRefreshFailure, isUnauthorizedError, refreshAuthAndRetry } from './accountAuth';
import { scopedKey } from './accountStorage';
import { ENABLED_CALENDAR_IDS_KEY, getStorageValue, setStorageValue } from './storage';

// Stores an account's calendar list and reconciles the enabled calendar ids
// persisted for it against that list — dropping ids of calendars that no
// longer exist, and falling back to the primary calendar when none are
// left. Shared by the Google and Outlook calendar lists; `storageKey` is the
// provider's base key for the enabled ids.
export const applyAccountCalendars = async ({ provider, accountId, calendars, storageKey }) => {
  const id = accountId || DEFAULT_ACCOUNT_ID;
  store.dispatch({ type: SET_ACCOUNT_CALENDARS, payload: { provider, id, calendars } });

  const key = scopedKey(storageKey, id);
  const storedEnabledIds = await getStorageValue(key, null);
  const validStoredIds = (storedEnabledIds || []).filter((calendarId) =>
    calendars.some((calendar) => calendar.id === calendarId)
  );

  const enabledIds = validStoredIds.length
    ? validStoredIds
    : calendars.filter((c) => c.primary).map((c) => c.id);

  store.dispatch({ type: SET_ACCOUNT_ENABLED_CALENDAR_IDS, payload: { provider, id, enabledIds } });
  await setStorageValue(key, enabledIds);

  return calendars;
};

export const fetchCalendarList = async (accountId = DEFAULT_ACCOUNT_ID) => {
  const request = () =>
    axios.get("https://www.googleapis.com/calendar/v3/users/me/calendarList", {
      headers: getAuthHeaders("google", accountId),
    });

  const apply = (res) =>
    applyAccountCalendars({
      provider: "google",
      accountId,
      calendars: res.data.items || [],
      storageKey: ENABLED_CALENDAR_IDS_KEY,
    });

  try {
    return await apply(await request());
  } catch (error) {
    if (isUnauthorizedError(error)) {
      try {
        return await apply(await refreshAuthAndRetry("google", accountId, request));
      } catch (refreshError) {
        await handleRefreshFailure("google", accountId, refreshError, "calendar-list-refresh-failed");
        throw refreshError;
      }
    }

    console.log("Unable to fetch calendar list:", error);
    throw error;
  }
};

// Toggles one calendar's sync for an account. Shared by both calendar
// providers — `storageKey` is the provider's base key for enabled ids.
export const setAccountCalendarEnabled = async ({ provider, accountId, calendarId, enabled, storageKey }) => {
  const id = accountId || DEFAULT_ACCOUNT_ID;
  const account = selectAccount(store.getState(), provider, id);
  // Outlook's `null` "default calendar" sentinel isn't a real id to keep.
  const current = getAccountEnabledCalendarIds(account).filter((calendar) => calendar !== null);
  const next = enabled
    ? Array.from(new Set([...current, calendarId]))
    : current.filter((calendar) => calendar !== calendarId);

  // Always keep at least one calendar syncing.
  if (!next.length) return;

  store.dispatch({ type: SET_ACCOUNT_ENABLED_CALENDAR_IDS, payload: { provider, id, enabledIds: next } });
  await setStorageValue(scopedKey(storageKey, id), next);
};

export const setCalendarEnabled = (calendarId, enabled, accountId = DEFAULT_ACCOUNT_ID) =>
  setAccountCalendarEnabled({
    provider: "google",
    accountId,
    calendarId,
    enabled,
    storageKey: ENABLED_CALENDAR_IDS_KEY,
  });
