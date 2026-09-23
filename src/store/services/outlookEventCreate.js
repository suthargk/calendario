import axios from "axios";

import { getOutlookRequestHeaders } from "./axios";
import {
  eventsCollectionUrl,
  isUnauthorizedError,
  refreshAuthAndRetry,
  signOutAfterAuthFailure,
} from "./outlookHelpers";

// Takes the POST /events body built from the create-event form (see
// CreateEvent/outlookEventPayload.js); resolves with the created event.
export const createOutlookEvent = async ({ calendarId, body }) => {
  const send = () =>
    axios.post(eventsCollectionUrl(calendarId), body, {
      headers: getOutlookRequestHeaders(),
    });

  try {
    return (await send()).data;
  } catch (error) {
    if (!isUnauthorizedError(error)) throw error;

    try {
      return (await refreshAuthAndRetry(send)).data;
    } catch (refreshError) {
      if (refreshError.signedOut) {
        console.log("Outlook refresh token rejected, clearing authentication");
        await signOutAfterAuthFailure("event-create-refresh-rejected");
      } else {
        console.log(
          "Unable to refresh Outlook token (transient), keeping session:",
          refreshError,
        );
      }
      throw refreshError;
    }
  }
};
