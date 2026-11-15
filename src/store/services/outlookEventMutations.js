import axios from "axios";
import dayjs from "dayjs";

import { DEFAULT_ACCOUNT_ID } from "../selectors/accounts";
import { getAuthHeaders, handleRefreshFailure, isUnauthorizedError, refreshAuthAndRetry } from "./accountAuth";
import { GRAPH_BASE } from "./outlookHelpers";

// Rejects when Graph refuses, so callers can say the event is still there;
// one that's already gone (404 / 410) counts as deleted.
export const deleteOutlookEvent = ({ setIsLoading, eventId, accountId = DEFAULT_ACCOUNT_ID }) => {
  const request = () =>
    axios.delete(`${GRAPH_BASE}/me/events/${eventId}`, {
      headers: getAuthHeaders("outlook", accountId),
    });

  setIsLoading(true);
  return request()
    .catch((error) => {
      if (isUnauthorizedError(error)) return refreshAuthAndRetry("outlook", accountId, request);
      throw error;
    })
    .catch((error) => {
      if ([404, 410].includes(error?.response?.status)) return undefined;
      throw error;
    })
    .finally(() => setIsLoading(false));
};

// `timeZone` asks Graph to give start/end in that zone instead of UTC.
const fetchOutlookEventById = async (eventId, accountId, { timeZone } = {}) => {
  const request = () =>
    axios.get(`${GRAPH_BASE}/me/events/${eventId}`, {
      headers: {
        ...getAuthHeaders("outlook", accountId),
        ...(timeZone && { Prefer: `outlook.timezone="${timeZone}"` }),
      },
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

// The occurrence's date as the series itself sees it. Graph applies a
// range's `endDate` in the series' recurrence time zone, so that's the zone
// the cut has to be worked out in — not UTC (what the app fetches events
// in), and not necessarily the browser's. Falls back to the date the app
// worked out locally if Graph can't say (e.g. a custom time zone).
const fetchOccurrenceDate = async ({ occurrenceId, seriesMaster, accountId, fallbackDate }) => {
  const timeZone =
    seriesMaster.recurrence?.range?.recurrenceTimeZone || seriesMaster.originalStartTimeZone;
  if (!occurrenceId || !timeZone || timeZone.startsWith("tzone://")) return fallbackDate;
  try {
    const occurrence = await fetchOutlookEventById(occurrenceId, accountId, { timeZone });
    return occurrence.start?.dateTime?.slice(0, 10) || fallbackDate;
  } catch {
    return fallbackDate;
  }
};

// Graph has no single call to truncate a series the way Google's RRULE
// UNTIL patch does — the series master's own `recurrence` has to be read
// first so its `pattern` can be carried over while only `range` is
// shortened to end the day before the chosen occurrence.
export const deleteFollowingOutlookEvents = ({
  setIsLoading,
  seriesMasterId,
  occurrenceId,
  occurrenceDate, // "YYYY-MM-DD" (local) — the first date to delete, if Graph can't confirm it
  accountId = DEFAULT_ACCOUNT_ID,
}) => {
  setIsLoading(true);

  return fetchOutlookEventById(seriesMasterId, accountId)
    .then(async (seriesMaster) => {
      const { pattern, range } = seriesMaster.recurrence;
      const firstDeletedDate = await fetchOccurrenceDate({
        occurrenceId,
        seriesMaster,
        accountId,
        fallbackDate: occurrenceDate,
      });
      // The last date the series should still occur on.
      const untilDate = dayjs(firstDeletedDate).subtract(1, "day").format("YYYY-MM-DD");

      // Deleting from the series' first occurrence on leaves nothing to keep:
      // an `endDate` before `startDate` is a range Graph rejects (400), so
      // the whole series goes instead. Both are "YYYY-MM-DD", so they compare
      // as strings.
      const isWholeSeries = untilDate < range.startDate;

      const request = () =>
        isWholeSeries
          ? axios.delete(`${GRAPH_BASE}/me/events/${seriesMasterId}`, {
              headers: getAuthHeaders("outlook", accountId),
            })
          : axios.patch(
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
    .finally(() => setIsLoading(false));
};
