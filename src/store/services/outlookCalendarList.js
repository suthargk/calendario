import axios from "axios";

import { SET_OUTLOOK_CALENDAR_LIST, SET_OUTLOOK_ENABLED_CALENDAR_IDS, SET_OUTLOOK_USER_PROFILE } from "../actions";
import store from "../reducers";
import { getOutlookRequestHeaders } from "./axios";
import { getUserInfo } from "./outlookAuth";
import { GRAPH_BASE, getEnabledOutlookCalendarIds, isUnauthorizedError, refreshAuthAndRetry, signOutAfterAuthFailure } from "./outlookHelpers";
import { OUTLOOK_ENABLED_CALENDAR_IDS_KEY, getStorageValue, setStorageValue } from "./storage";

export const fetchOutlookCalendarList = async () => {
  const request = () =>
    axios.get(`${GRAPH_BASE}/me/calendars`, {
      headers: getOutlookRequestHeaders(),
    });

  const applyCalendars = async (calendars) => {
    store.dispatch({ type: SET_OUTLOOK_CALENDAR_LIST, payload: calendars });

    const storedEnabledIds = await getStorageValue(
      OUTLOOK_ENABLED_CALENDAR_IDS_KEY,
      null,
    );
    const validStoredIds = (storedEnabledIds || []).filter((id) =>
      calendars.some((calendar) => calendar.id === id),
    );

    const enabledIds = validStoredIds.length
      ? validStoredIds
      : calendars.filter((c) => c.primary).map((c) => c.id);

    store.dispatch({
      type: SET_OUTLOOK_ENABLED_CALENDAR_IDS,
      payload: enabledIds,
    });
    await setStorageValue(OUTLOOK_ENABLED_CALENDAR_IDS_KEY, enabledIds);

    return calendars;
  };

  // Normalized to the same shape as Google's calendarList entries so
  // consumers (calendar pills, the calendar info panel) don't branch on
  // provider: Graph's `owner`/`canEdit` become an `accessRole`, and its
  // per-calendar `hexColor` (empty when the mailbox uses the "auto" preset)
  // falls back to Outlook's brand blue.
  const normalizeOutlookCalendar = (calendar) => ({
    id: calendar.id,
    summary: calendar.name,
    backgroundColor: calendar.hexColor || "#0078D4",
    primary: !!calendar.isDefaultCalendar,
    accessRole:
      calendar.isDefaultCalendar || calendar.canShare
        ? "owner"
        : calendar.canEdit
          ? "writer"
          : "reader",
    ownerName: calendar.owner?.name || calendar.owner?.address || "",
    // Personal Microsoft accounts (outlook.com/hotmail.com) don't support
    // Teams meetings — Graph silently creates the event without one rather
    // than erroring, so this is checked before the Teams toggle is offered.
    allowedOnlineMeetingProviders: calendar.allowedOnlineMeetingProviders || [],
  });

  try {
    const res = await request();
    const calendars = (res.data.value || []).map(normalizeOutlookCalendar);
    return await applyCalendars(calendars);
  } catch (error) {
    if (isUnauthorizedError(error)) {
      try {
        const res = await refreshAuthAndRetry(request);
        const calendars = (res.data.value || []).map(normalizeOutlookCalendar);
        return await applyCalendars(calendars);
      } catch (refreshError) {
        if (refreshError.signedOut) {
          console.log(
            "Outlook refresh token rejected, clearing authentication",
          );
          await signOutAfterAuthFailure("calendar-list-refresh-rejected");
        } else {
          console.log(
            "Unable to refresh Outlook token (transient), keeping session:",
            refreshError,
          );
        }
        throw refreshError;
      }
    }

    console.log("Unable to fetch Outlook calendar list:", error);
    throw error;
  }
};

export const setOutlookCalendarEnabled = async (calendarId, enabled) => {
  const current = getEnabledOutlookCalendarIds().filter((id) => id !== null);
  const next = enabled
    ? Array.from(new Set([...current, calendarId]))
    : current.filter((id) => id !== calendarId);

  if (!next.length) return;

  store.dispatch({ type: SET_OUTLOOK_ENABLED_CALENDAR_IDS, payload: next });
  await setStorageValue(OUTLOOK_ENABLED_CALENDAR_IDS_KEY, next);
};

export const fetchOutlookUserProfile = async (accessToken) => {
  try {
    const info = await getUserInfo(accessToken);
    store.dispatch({
      type: SET_OUTLOOK_USER_PROFILE,
      payload: { name: info.name, email: info.email, picture: null },
    });
  } catch (error) {
    console.log("Unable to fetch Outlook user profile:", error);
  }
};
