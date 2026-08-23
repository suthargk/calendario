import axios from 'axios';

import { getRequestHeaders } from './axios';
import { deleteFollowingOutlookEvents, deleteOutlookEvent, respondToOutlookEvent } from './outlook';
import { isUnauthorizedError, refreshAuthAndRetry, signOutAfterAuthFailure, withRateLimitRetry } from './serviceHelpers';

export const deleteEvent = ({
  setIsLoading,
  eventId,
  calendarId = "primary",
  provider = "google",
}) => {
  if (provider === "outlook") {
    return deleteOutlookEvent({ setIsLoading, eventId });
  }

  // Zoom is read-only here (no meeting:write scope requested — see
  // ZOOM_SCOPES in background.js), and a Zoom-sourced event's fake
  // calendarId/eventId ("zoom"/"zoom-<id>") isn't a real Google Calendar
  // resource, so it must never fall through to the Google branch below.
  if (provider === "zoom") {
    console.log("Deleting a Zoom meeting isn't supported yet.");
    return Promise.resolve();
  }

  setIsLoading(true);
  return axios
    .delete(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${eventId}`,
      {
        headers: getRequestHeaders(),
      }
    )
    .catch((err) => {
      console.log(err);
    })
    .finally(() => setIsLoading(false));
};

// Recurring instances fetched via events.list (singleEvents=true) don't carry
// the series' `recurrence` RRULE — only the series master does. Fetch it
// directly by id so callers can read/patch the actual RRULE.
export const fetchGoogleEventById = ({ eventId, calendarId = "primary" }) => {
  return axios
    .get(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${eventId}`,
      {
        headers: getRequestHeaders(),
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
  untilDate,
}) => {
  if (provider === "outlook") {
    return deleteFollowingOutlookEvents({
      setIsLoading,
      seriesMasterId: eventId,
      untilDate,
    });
  }

  setIsLoading(true);
  return axios
    .patch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${eventId}`,
      {
        recurrence: recurrenceCondition,
      },
      {
        headers: getRequestHeaders(),
      }
    )
    .catch((err) => {
      console.log(err);
    })
    .finally(() => setIsLoading(false));
};

export const respondToEvent = async ({
  eventId,
  calendarId = "primary",
  attendees = [],
  responseStatus, // "accepted" | "declined" | "tentative" | "needsAction"
  sendUpdates = "all", // Google Calendar API: "all" | "externalOnly" | "none"
  provider = "google",
}) => {
  if (provider === "outlook") {
    return respondToOutlookEvent({ eventId, attendees, responseStatus });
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
        headers: getRequestHeaders(),
        params: { sendUpdates },
      }
    );

  try {
    return await withRateLimitRetry(request);
  } catch (error) {
    if (isUnauthorizedError(error)) {
      try {
        return await refreshAuthAndRetry(request);
      } catch (refreshError) {
        console.log("Unable to refresh Google token, clearing authentication");
        await signOutAfterAuthFailure();
        throw refreshError;
      }
    }

    throw error;
  }
};
