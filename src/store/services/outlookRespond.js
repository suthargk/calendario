import axios from "axios";

import { getOutlookRequestHeaders } from "./axios";
import { GRAPH_BASE, isUnauthorizedError, refreshAuthAndRetry, signOutAfterAuthFailure } from "./outlookHelpers";

const RESPOND_ACTION_MAP = {
  accepted: "accept",
  declined: "decline",
  tentative: "tentativelyAccept",
};

// Graph's accept/decline/tentativelyAccept endpoints return 202 with no
// body, unlike Google's PATCH which echoes the full updated event. Build an
// equivalent partial payload here so callers can dispatch UPDATE_EVENT the
// same way for both providers.
export const respondToOutlookEvent = async ({
  eventId,
  attendees = [],
  responseStatus,
}) => {
  const action = RESPOND_ACTION_MAP[responseStatus];
  if (!action) return { data: { id: eventId, attendees } };

  const request = () =>
    axios.post(
      `${GRAPH_BASE}/me/events/${eventId}/${action}`,
      { sendResponse: true },
      { headers: getOutlookRequestHeaders() },
    );

  const buildResult = () => ({
    data: {
      id: eventId,
      attendees: attendees.map((attendee) =>
        attendee?.self ? { ...attendee, responseStatus } : attendee,
      ),
    },
  });

  try {
    await request();
    return buildResult();
  } catch (error) {
    if (isUnauthorizedError(error)) {
      try {
        await refreshAuthAndRetry(request);
        return buildResult();
      } catch (refreshError) {
        if (refreshError.signedOut) {
          console.log(
            "Outlook refresh token rejected, clearing authentication",
          );
          await signOutAfterAuthFailure("respond-event-refresh-rejected");
        } else {
          console.log(
            "Unable to refresh Outlook token (transient), keeping session:",
            refreshError,
          );
        }
        throw refreshError;
      }
    }

    throw error;
  }
};
