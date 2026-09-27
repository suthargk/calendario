import axios from "axios";

import { DEFAULT_ACCOUNT_ID } from "../selectors/accounts";
import { getAuthHeaders, handleRefreshFailure, isUnauthorizedError, refreshAuthAndRetry } from "./accountAuth";
import { applyAccountCalendars, setAccountCalendarEnabled } from "./calendarList";
import { GRAPH_BASE } from "./outlookHelpers";
import { OUTLOOK_ENABLED_CALENDAR_IDS_KEY } from "./storage";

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

export const fetchOutlookCalendarList = async (accountId = DEFAULT_ACCOUNT_ID) => {
  const request = () =>
    axios.get(`${GRAPH_BASE}/me/calendars`, {
      headers: getAuthHeaders("outlook", accountId),
    });

  const apply = (res) =>
    applyAccountCalendars({
      provider: "outlook",
      accountId,
      calendars: (res.data.value || []).map(normalizeOutlookCalendar),
      storageKey: OUTLOOK_ENABLED_CALENDAR_IDS_KEY,
    });

  try {
    return await apply(await request());
  } catch (error) {
    if (isUnauthorizedError(error)) {
      try {
        return await apply(await refreshAuthAndRetry("outlook", accountId, request));
      } catch (refreshError) {
        await handleRefreshFailure("outlook", accountId, refreshError, "calendar-list-refresh-rejected");
        throw refreshError;
      }
    }

    console.log("Unable to fetch Outlook calendar list:", error);
    throw error;
  }
};

export const setOutlookCalendarEnabled = (calendarId, enabled, accountId = DEFAULT_ACCOUNT_ID) =>
  setAccountCalendarEnabled({
    provider: "outlook",
    accountId,
    calendarId,
    enabled,
    storageKey: OUTLOOK_ENABLED_CALENDAR_IDS_KEY,
  });
