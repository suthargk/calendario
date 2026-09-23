import axios from 'axios';

import { getRequestHeaders } from './axios';
import { isUnauthorizedError, refreshAuthAndRetry, signOutAfterAuthFailure, withRateLimitRetry } from './serviceHelpers';

// Takes the events.insert body and query options built from the create-event
// form (see CreateEvent/createEventPayload.js); resolves with the created event.
export const createGoogleEvent = async ({ calendarId, body, conferenceDataVersion, sendUpdates, supportsAttachments }) => {
  const send = () =>
    axios.post(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`,
      body,
      {
        headers: getRequestHeaders(),
        params: { conferenceDataVersion, sendUpdates, supportsAttachments },
      }
    );

  try {
    return (await withRateLimitRetry(send)).data;
  } catch (error) {
    if (!isUnauthorizedError(error)) throw error;

    try {
      return (await refreshAuthAndRetry(send)).data;
    } catch (refreshError) {
      console.log("Unable to refresh Google token, clearing authentication");
      await signOutAfterAuthFailure();
      throw refreshError;
    }
  }
};
