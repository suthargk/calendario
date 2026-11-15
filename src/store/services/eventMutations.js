import axios from 'axios';

import { DEFAULT_ACCOUNT_ID } from '../selectors/accounts';
import { getAuthHeaders, handleRefreshFailure, isUnauthorizedError, refreshAuthAndRetry } from './accountAuth';
import { deleteFollowingOutlookEvents, deleteOutlookEvent, respondToOutlookEvent } from './outlook';
import { withRateLimitRetry } from './serviceHelpers';

export const deleteEvent = ({
  setIsLoading,
  eventId,
  calendarId = "primary",
  provider = "google",
  // The connected account the event belongs to (event.accountId).
  accountId = DEFAULT_ACCOUNT_ID,
}) => {
  if (provider === "outlook") {
    return deleteOutlookEvent({ setIsLoading, eventId, accountId });
  }

  // Zoom is read-only here (no meeting:write scope requested — see
  // ZOOM_SCOPES in background.js), and a Zoom-sourced event's fake
  // calendarId/eventId ("zoom"/"zoom-<id>") isn't a real Google Calendar
  // resource, so it must never fall through to the Google branch below.
  if (provider === "zoom") {
    console.log("Deleting a Zoom meeting isn't supported yet.");
    return Promise.resolve();
  }

  const request = () =>
    axios.delete(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${eventId}`,
      {
        headers: getAuthHeaders("google", accountId),
      }
    );

  setIsLoading(true);
  return withGoogleAuthRetry(request, accountId, "delete-event-refresh-failed")
    .catch((error) => {
      // Already deleted (here or elsewhere): the outcome the caller wanted.
      if (isAlreadyGone(error)) return undefined;
      throw error;
    })
    .finally(() => setIsLoading(false));
};

// 404 / 410: the event (or occurrence) no longer exists.
export const isAlreadyGone = (error) => [404, 410].includes(error?.response?.status);

// One retry after refreshing an expired token; any other failure is the
// caller's to report (a delete that silently "succeeded" left events behind).
const withGoogleAuthRetry = async (request, accountId, reason) => {
  try {
    return await withRateLimitRetry(request);
  } catch (error) {
    if (!isUnauthorizedError(error)) throw error;
    try {
      return await refreshAuthAndRetry("google", accountId, request);
    } catch (refreshError) {
      await handleRefreshFailure("google", accountId, refreshError, reason);
      throw refreshError;
    }
  }
};

// Recurring instances fetched via events.list (singleEvents=true) don't carry
// the series' `recurrence` RRULE — only the series master does. Fetch it
// directly by id so callers can read/patch the actual RRULE.
export const fetchGoogleEventById = ({ eventId, calendarId = "primary", accountId = DEFAULT_ACCOUNT_ID }) => {
  return axios
    .get(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${eventId}`,
      {
        headers: getAuthHeaders("google", accountId),
      }
    )
    .then((res) => res.data);
};

export const deleteFollowingEvents = ({
  setIsLoading,
  recurrenceCondition,
  eventId,
  calendarId = "primary",
  provider = "google",
  // Outlook: the occurrence the series should end before, and its local date.
  occurrenceId,
  occurrenceDate,
  accountId = DEFAULT_ACCOUNT_ID,
}) => {
  if (provider === "outlook") {
    return deleteFollowingOutlookEvents({
      setIsLoading,
      seriesMasterId: eventId,
      occurrenceId,
      occurrenceDate,
      accountId,
    });
  }

  const request = () =>
    axios.patch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${eventId}`,
      {
        recurrence: recurrenceCondition,
      },
      {
        headers: getAuthHeaders("google", accountId),
      }
    );

  setIsLoading(true);
  return withGoogleAuthRetry(request, accountId, "delete-following-refresh-failed").finally(() =>
    setIsLoading(false),
  );
};

export const respondToEvent = async ({
  eventId,
  calendarId = "primary",
  attendees = [],
  responseStatus, // "accepted" | "declined" | "tentative" | "needsAction"
  sendUpdates = "all", // Google Calendar API: "all" | "externalOnly" | "none"
  provider = "google",
  accountId = DEFAULT_ACCOUNT_ID,
}) => {
  if (provider === "outlook") {
    return respondToOutlookEvent({ eventId, attendees, responseStatus, accountId });
  }

  // Zoom's "attendees" are really settings.meeting_invitees, an access list
  // with no real accept/decline concept — there's no endpoint to call, and
  // eventId/calendarId here would be Zoom's synthetic ids anyway ("zoom"/
  // "zoom-<id>"), not real Google Calendar resources. The UI never actually
  // offers this (see the isAttendee guard in CalendarEventCard/index.jsx),
  // but this stays as a safety net rather than silently misrouting to the
  // Google branch below.
  if (provider === "zoom") {
    console.log("Responding to a Zoom meeting invite isn't supported.");
    return { data: { id: eventId, attendees } };
  }

  const request = () =>
    axios.patch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${eventId}`,
      {
        attendees: attendees.map((attendee) => {
          if (attendee?.self) {
            return { ...attendee, responseStatus };
          }
          return attendee;
        }),
      },
      {
        headers: getAuthHeaders("google", accountId),
        params: { sendUpdates },
      }
    );

  try {
    return await withRateLimitRetry(request);
  } catch (error) {
    if (isUnauthorizedError(error)) {
      try {
        return await refreshAuthAndRetry("google", accountId, request);
      } catch (refreshError) {
        await handleRefreshFailure("google", accountId, refreshError, "respond-event-refresh-failed");
        throw refreshError;
      }
    }

    throw error;
  }
};
