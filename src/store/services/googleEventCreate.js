import axios from 'axios';

import { DEFAULT_ACCOUNT_ID } from '../selectors/accounts';
import { getAuthHeaders, handleRefreshFailure, isUnauthorizedError, refreshAuthAndRetry } from './accountAuth';
import { withRateLimitRetry } from './serviceHelpers';

// Takes the events.insert body and query options built from the create-event
// form (see CreateEvent/createEventPayload.js); resolves with the created event.
export const createGoogleEvent = async ({ calendarId, body, conferenceDataVersion, sendUpdates, supportsAttachments, accountId = DEFAULT_ACCOUNT_ID }) => {
  const send = () =>
    axios.post(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`,
      body,
      {
        headers: getAuthHeaders("google", accountId),
        params: { conferenceDataVersion, sendUpdates, supportsAttachments },
      }
    );

  try {
    return (await withRateLimitRetry(send)).data;
  } catch (error) {
    if (!isUnauthorizedError(error)) throw error;

    try {
      return (await refreshAuthAndRetry("google", accountId, send)).data;
    } catch (refreshError) {
      await handleRefreshFailure("google", accountId, refreshError, "event-create-refresh-failed");
      throw refreshError;
    }
  }
};
