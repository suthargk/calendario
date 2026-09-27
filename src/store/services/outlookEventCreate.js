import axios from "axios";

import { DEFAULT_ACCOUNT_ID } from "../selectors/accounts";
import { getAuthHeaders, handleRefreshFailure, isUnauthorizedError, refreshAuthAndRetry } from "./accountAuth";
import { eventsCollectionUrl } from "./outlookHelpers";

// Takes the POST /events body built from the create-event form (see
// CreateEvent/outlookEventPayload.js); resolves with the created event.
export const createOutlookEvent = async ({ calendarId, body, accountId = DEFAULT_ACCOUNT_ID }) => {
  const send = () =>
    axios.post(eventsCollectionUrl(calendarId), body, {
      headers: getAuthHeaders("outlook", accountId),
    });

  try {
    return (await send()).data;
  } catch (error) {
    if (!isUnauthorizedError(error)) throw error;

    try {
      return (await refreshAuthAndRetry("outlook", accountId, send)).data;
    } catch (refreshError) {
      await handleRefreshFailure("outlook", accountId, refreshError, "event-create-refresh-rejected");
      throw refreshError;
    }
  }
};
