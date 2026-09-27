import axios from "axios";

import { DEFAULT_ACCOUNT_ID } from "../selectors/accounts";
import { markAccountAuthFailed } from "./accountAuth";
import { resolveZoomEventsInWindow } from "./zoomEventsResolve";
import { isUnauthorizedError } from "./zoomHelpers";

// Zoom has no calendar list of its own — every meeting of an account is
// reported under the single synthetic "zoom" calendarId.
const reportFailure = async (error, { accountId, onCalendarProgress }) => {
  if (!axios.isCancel(error)) {
    onCalendarProgress?.({
      provider: "zoom",
      accountId,
      calendarId: "zoom",
      items: [],
      error: true,
    });
  }
  if (isUnauthorizedError(error) || error?.signedOut) {
    console.log("Unable to refresh Zoom token, clearing authentication");
    await markAccountAuthFailed("zoom", accountId);
  }
};

export const fetchZoomEventsForRange = async ({
  timeMin,
  timeMax,
  onCalendarProgress,
  signal,
  accountId = DEFAULT_ACCOUNT_ID,
}) => {
  try {
    const items = await resolveZoomEventsInWindow({ timeMin, timeMax, signal, accountId });
    onCalendarProgress?.({ provider: "zoom", accountId, calendarId: "zoom", items });
    return items;
  } catch (error) {
    await reportFailure(error, { accountId, onCalendarProgress });
    throw error;
  }
};

// Zoom's List Meetings endpoint has no free-text search of its own (unlike
// Google's `q` or Graph's `$filter`), so a query match is just a client-side
// substring check against the topic/agenda of the same resolved event list
// fetchZoomEventsForRange builds from.
export const searchZoomEvents = async ({
  query,
  timeMin,
  timeMax,
  onCalendarProgress,
  signal,
  accountId = DEFAULT_ACCOUNT_ID,
}) => {
  try {
    const items = await resolveZoomEventsInWindow({ timeMin, timeMax, signal, accountId });
    const needle = (query || "").trim().toLowerCase();

    const matched = needle
      ? items.filter(
          (event) =>
            event.summary.toLowerCase().includes(needle) ||
            event.description.toLowerCase().includes(needle),
        )
      : items;

    onCalendarProgress?.({ provider: "zoom", accountId, calendarId: "zoom", items: matched });
    return matched;
  } catch (error) {
    await reportFailure(error, { accountId, onCalendarProgress });
    throw error;
  }
};
