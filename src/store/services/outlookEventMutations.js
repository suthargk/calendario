import axios from "axios";

import { DEFAULT_ACCOUNT_ID } from "../selectors/accounts";
import { getAuthHeaders, handleRefreshFailure, isUnauthorizedError, refreshAuthAndRetry } from "./accountAuth";
import { GRAPH_BASE } from "./outlookHelpers";

export const deleteOutlookEvent = ({ setIsLoading, eventId, accountId = DEFAULT_ACCOUNT_ID }) => {
  setIsLoading(true);
  return axios
    .delete(`${GRAPH_BASE}/me/events/${eventId}`, {
      headers: getAuthHeaders("outlook", accountId),
    })
    .catch((err) => {
      console.log(err);
    })
    .finally(() => setIsLoading(false));
};

const fetchOutlookEventById = async (eventId, accountId) => {
  const request = () =>
    axios.get(`${GRAPH_BASE}/me/events/${eventId}`, {
      headers: getAuthHeaders("outlook", accountId),
    });

  try {
    const res = await request();
    return res.data;
  } catch (error) {
    if (isUnauthorizedError(error)) {
      try {
        const res = await refreshAuthAndRetry("outlook", accountId, request);
        return res.data;
      } catch (refreshError) {
        await handleRefreshFailure("outlook", accountId, refreshError, "event-by-id-refresh-rejected");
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
  accountId = DEFAULT_ACCOUNT_ID,
}) => {
  setIsLoading(true);

  return fetchOutlookEventById(seriesMasterId, accountId)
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
          { headers: getAuthHeaders("outlook", accountId) },
        );

      return request().catch((error) => {
        if (isUnauthorizedError(error)) return refreshAuthAndRetry("outlook", accountId, request);
        throw error;
      });
    })
    .catch((err) => {
      console.log(err);
    })
    .finally(() => setIsLoading(false));
};
