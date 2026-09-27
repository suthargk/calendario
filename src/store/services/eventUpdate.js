import axios from "axios";

import { DEFAULT_ACCOUNT_ID } from "../selectors/accounts";
import { getAuthHeaders, handleRefreshFailure, isUnauthorizedError, refreshAuthAndRetry } from "./accountAuth";
import { GRAPH_BASE } from "./outlookHelpers";
import { withRateLimitRetry } from "./serviceHelpers";

const googleEventUrl = (calendarId, eventId) =>
  `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`;

const outlookEventUrl = (eventId) => `${GRAPH_BASE}/me/events/${encodeURIComponent(eventId)}`;

// Runs a request with the account's token, refreshing it once on a 401 —
// the same recovery createGoogleEvent/createOutlookEvent do.
const withAuthRetry = async (provider, accountId, send, reason) => {
  try {
    return (await (provider === "google" ? withRateLimitRetry(send) : send())).data;
  } catch (error) {
    if (!isUnauthorizedError(error)) throw error;

    try {
      return (await refreshAuthAndRetry(provider, accountId, send)).data;
    } catch (refreshError) {
      await handleRefreshFailure(provider, accountId, refreshError, reason);
      throw refreshError;
    }
  }
};

// The event exactly as the provider stores it. The list's copy isn't enough
// to edit from: Outlook's carries only a plain-text preview of the body, and
// neither has the fields the edit form needs (attendee types, time zones…).
export const fetchEventForEdit = ({ provider, eventId, calendarId, accountId = DEFAULT_ACCOUNT_ID }) => {
  if (provider === "outlook") {
    return withAuthRetry(
      "outlook",
      accountId,
      () =>
        axios.get(outlookEventUrl(eventId), {
          headers: {
            ...getAuthHeaders("outlook", accountId),
            // Times in UTC (converted to the local zone by the form) and the
            // body as HTML, the format the description editor works in.
            Prefer: 'outlook.timezone="UTC", outlook.body-content-type="html"',
          },
        }),
      "event-edit-fetch-refresh-rejected",
    );
  }

  return withAuthRetry(
    "google",
    accountId,
    () => axios.get(googleEventUrl(calendarId, eventId), { headers: getAuthHeaders("google", accountId) }),
    "event-edit-fetch-refresh-failed",
  );
};

// events.patch: only the fields in `body` change. Resolves with the updated
// event.
export const updateGoogleEvent = ({
  calendarId,
  eventId,
  body,
  conferenceDataVersion,
  sendUpdates,
  supportsAttachments,
  accountId = DEFAULT_ACCOUNT_ID,
}) =>
  withAuthRetry(
    "google",
    accountId,
    () =>
      axios.patch(googleEventUrl(calendarId, eventId), body, {
        headers: getAuthHeaders("google", accountId),
        params: { conferenceDataVersion, sendUpdates, supportsAttachments },
      }),
    "event-update-refresh-failed",
  );

// PATCH /me/events/{id}: only the fields in `body` change. Graph sends the
// update to attendees itself.
export const updateOutlookEvent = ({ eventId, body, accountId = DEFAULT_ACCOUNT_ID }) =>
  withAuthRetry(
    "outlook",
    accountId,
    () => axios.patch(outlookEventUrl(eventId), body, { headers: getAuthHeaders("outlook", accountId) }),
    "event-update-refresh-rejected",
  );
