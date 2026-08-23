import axios from "axios";

import { resolveZoomEventsInWindow } from "./zoomEventsResolve";
import { isUnauthorizedError, signOutAfterAuthFailure } from "./zoomHelpers";

export const fetchZoomEventsForRange = async ({
  timeMin,
  timeMax,
  onCalendarProgress,
  signal,
}) => {
  try {
    const items = await resolveZoomEventsInWindow({ timeMin, timeMax, signal });
    onCalendarProgress?.({ provider: "zoom", calendarId: "zoom", items });
    return items;
  } catch (error) {
    if (!axios.isCancel(error)) {
      onCalendarProgress?.({
        provider: "zoom",
        calendarId: "zoom",
        items: [],
        error: true,
      });
    }
    if (isUnauthorizedError(error)) {
      console.log("Unable to refresh Zoom token, clearing authentication");
      await signOutAfterAuthFailure();
    }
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
}) => {
  try {
    const items = await resolveZoomEventsInWindow({ timeMin, timeMax, signal });
    const needle = (query || "").trim().toLowerCase();

    const matched = needle
      ? items.filter(
          (event) =>
            event.summary.toLowerCase().includes(needle) ||
            event.description.toLowerCase().includes(needle),
        )
      : items;

    onCalendarProgress?.({
      provider: "zoom",
      calendarId: "zoom",
      items: matched,
    });
    return matched;
  } catch (error) {
    if (!axios.isCancel(error)) {
      onCalendarProgress?.({
        provider: "zoom",
        calendarId: "zoom",
        items: [],
        error: true,
      });
    }
    if (isUnauthorizedError(error)) {
      console.log("Unable to refresh Zoom token, clearing authentication");
      await signOutAfterAuthFailure();
    }
    throw error;
  }
};
