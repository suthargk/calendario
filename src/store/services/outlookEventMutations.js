import axios from "axios";

import { getOutlookRequestHeaders } from "./axios";
import { GRAPH_BASE, isUnauthorizedError, refreshAuthAndRetry, signOutAfterAuthFailure } from "./outlookHelpers";

export const deleteOutlookEvent = ({ setIsLoading, eventId }) => {
  setIsLoading(true);
  return axios
    .delete(`${GRAPH_BASE}/me/events/${eventId}`, {
      headers: getOutlookRequestHeaders(),
    })
    .catch((err) => {
      console.log(err);
    })
    .finally(() => setIsLoading(false));
};

const fetchOutlookEventById = async (eventId) => {
  const request = () =>
    axios.get(`${GRAPH_BASE}/me/events/${eventId}`, {
      headers: getOutlookRequestHeaders(),
    });

  try {
    const res = await request();
    return res.data;
  } catch (error) {
    if (isUnauthorizedError(error)) {
      try {
        const res = await refreshAuthAndRetry(request);
        return res.data;
      } catch (refreshError) {
        if (refreshError.signedOut) {
          console.log(
            "Outlook refresh token rejected, clearing authentication",
          );
          await signOutAfterAuthFailure("event-by-id-refresh-rejected");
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

// Graph has no single call to truncate a series the way Google's RRULE
// UNTIL patch does — the series master's own `recurrence` has to be read
// first so its `pattern` can be carried over while only `range` is
// shortened to end the day before the selected occurrence.
export const deleteFollowingOutlookEvents = ({
  setIsLoading,
  seriesMasterId,
  untilDate, // "YYYY-MM-DD" — last date the series should still occur on
}) => {
  setIsLoading(true);

  return fetchOutlookEventById(seriesMasterId)
    .then((seriesMaster) => {
      const { pattern, range } = seriesMaster.recurrence;

      const request = () =>
        axios.patch(
          `${GRAPH_BASE}/me/events/${seriesMasterId}`,
          {
            recurrence: {
              pattern,
              range: {
                type: "endDate",
                startDate: range.startDate,
                endDate: untilDate,
                recurrenceTimeZone: range.recurrenceTimeZone,
              },
            },
          },
          { headers: getOutlookRequestHeaders() },
        );

      return request().catch((error) => {
        if (isUnauthorizedError(error)) return refreshAuthAndRetry(request);
        throw error;
      });
    })
    .catch((err) => {
      console.log(err);
    })
    .finally(() => setIsLoading(false));
};
