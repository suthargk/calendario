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
// An Outlook event's attachments, without their contents: Graph only flags
// `hasAttachments` on the event, and the list (with every file's bytes, if
// left unselected) is a resource of its own. Set on the event record as
// `attachments`, where Google keeps its own.
const fetchOutlookAttachmentList = (eventId, accountId) =>
  withAuthRetry(
    "outlook",
    accountId,
    () =>
      axios.get(`${outlookEventUrl(eventId)}/attachments`, {
        headers: getAuthHeaders("outlook", accountId),
        params: { $select: "id,name,size,contentType" },
      }),
    "event-edit-attachments-refresh-rejected",
  ).then((data) => data.value || []);

export const fetchEventForEdit = async ({ provider, eventId, calendarId, accountId = DEFAULT_ACCOUNT_ID }) => {
  if (provider === "outlook") {
    const full = await withAuthRetry(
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
    // Not being able to list them shouldn't keep the event from opening —
    // the form then just has none to show (or remove).
    const attachments = full.hasAttachments
      ? await fetchOutlookAttachmentList(eventId, accountId).catch((error) => {
          console.log("Unable to list Outlook event attachments:", error);
          return [];
        })
      : [];
    return { ...full, attachments };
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

// DELETE /me/events/{id}/attachments/{attachmentId}, one by one. Stops at
// the first failure.
export const deleteOutlookEventAttachments = async (eventId, attachmentIds, accountId = DEFAULT_ACCOUNT_ID) => {
  for (const attachmentId of attachmentIds) {
    await withAuthRetry(
      "outlook",
      accountId,
      () =>
        axios.delete(`${outlookEventUrl(eventId)}/attachments/${encodeURIComponent(attachmentId)}`, {
          headers: getAuthHeaders("outlook", accountId),
        }),
      "event-attachment-delete-refresh-rejected",
    );
  }
};

// events.move: the event leaves `calendarId` for `destination` (another
// calendar of the same account), keeping its id. Only one-off events the
// account organizes can move; a recurring event's single occurrence can't.
// Resolves with the moved event.
export const moveGoogleEvent = ({ calendarId, eventId, destination, accountId = DEFAULT_ACCOUNT_ID }) =>
  withAuthRetry(
    "google",
    accountId,
    () =>
      axios.post(`${googleEventUrl(calendarId, eventId)}/move`, null, {
        headers: getAuthHeaders("google", accountId),
        params: { destination, sendUpdates: "none" },
      }),
    "event-move-refresh-failed",
  );
