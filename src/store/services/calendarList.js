import axios from 'axios';

import { SET_ACCOUNT_CALENDARS, SET_ACCOUNT_ENABLED_CALENDAR_IDS } from '../actions';
import store from '../reducers';
import { DEFAULT_ACCOUNT_ID, getAccountEnabledCalendarIds, selectAccount } from '../selectors/accounts';
import { getAuthHeaders, handleRefreshFailure, isUnauthorizedError, refreshAuthAndRetry } from './accountAuth';
import { scopedKey } from './accountStorage';
import { ENABLED_CALENDAR_IDS_KEY, getStorageValue, setStorageValue } from './storage';
import { HOLIDAY_CALENDAR_ID } from './userProfileAndHolidays';

// Which calendars a new account starts with: all of them, so shared, work
// and subscribed calendars show up without a trip to Settings. Except the
// public holiday calendar Calendario already shows as holiday chips, which
// would otherwise appear twice.
const defaultEnabledIds = (calendars) =>
  calendars.filter((calendar) => calendar.id !== HOLIDAY_CALENDAR_ID).map((calendar) => calendar.id);

// Earlier versions turned on only the primary calendar. An account still on
// exactly that is moved to the new default once; a choice made since is kept.
const ALL_CALENDARS_DEFAULT_KEY = "calendars_all_default_applied";

// Stores an account's calendar list and reconciles the enabled calendar ids
// persisted for it against that list — dropping ids of calendars that no
// longer exist, and falling back to every calendar when none are left.
// Shared by the Google and Outlook calendar lists; `storageKey` is the
// provider's base key for the enabled ids.
export const applyAccountCalendars = async ({ provider, accountId, calendars, storageKey }) => {
  const id = accountId || DEFAULT_ACCOUNT_ID;
  store.dispatch({ type: SET_ACCOUNT_CALENDARS, payload: { provider, id, calendars } });

  const key = scopedKey(storageKey, id);
  const upgradeKey = scopedKey(`${ALL_CALENDARS_DEFAULT_KEY}_${provider}`, id);
  const [storedEnabledIds, upgraded] = await Promise.all([
    getStorageValue(key, null),
    getStorageValue(upgradeKey, false),
  ]);
  const validStoredIds = (storedEnabledIds || []).filter((calendarId) =>
    calendars.some((calendar) => calendar.id === calendarId)
  );
  const onlyOldDefault =
    !upgraded &&
    validStoredIds.length === 1 &&
    calendars.some((calendar) => calendar.primary && calendar.id === validStoredIds[0]);

  const enabledIds =
    validStoredIds.length && !onlyOldDefault ? validStoredIds : defaultEnabledIds(calendars);

  store.dispatch({ type: SET_ACCOUNT_ENABLED_CALENDAR_IDS, payload: { provider, id, enabledIds } });
  await setStorageValue(key, enabledIds);
  if (!upgraded && calendars.length) await setStorageValue(upgradeKey, true);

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
