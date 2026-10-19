import { fetchEventsAPI } from "../../../../store/services/utils";
import {
  deleteEventInScope,
  getOccurrenceStart,
  removeEventsFromStore,
} from "../CalendarEventCard/EventCardDetail/parts/useDeleteEvent";

// Deletes the selected events. One-off events simply go; recurring ones are
// deleted in `scope` (see deleteEventInScope) — by default "this_event",
// which deletes just the occurrence by its own id (events.list is expanded
// with singleEvents=true, and Outlook's occurrences carry their own id too),
// leaving the rest of the series. A series is only cut short once, however
// many of its occurrences were picked — from the earliest of them, so
// every picked occurrence goes.
//
// Every selected item is gone whatever the scope, so each can come out of
// the store straight away; the background refresh afterwards takes care of
// the series' other dates and puts back anything the server refused.
export const deleteSelectedEvents = async (events, { scope = "this_event", year, month }) => {
  const seenSeries = new Set();
  const earliestFirst = [...events].sort(
    (a, b) => getOccurrenceStart(a).valueOf() - getOccurrenceStart(b).valueOf(),
  );
  const deletions = earliestFirst.flatMap((event) => {
    if (!event.recurringEventId) {
      return [deleteEventInScope({ event, scope: "this_event" })];
    }
    const seriesKey = `${event.accountId || ""}:${event.recurringEventId}`;
    if (scope !== "this_event" && seenSeries.has(seriesKey)) return [];
    seenSeries.add(seriesKey);
    return [deleteEventInScope({ event, scope })];
  });

  const results = await Promise.allSettled(deletions);
  results.forEach((result) => result.status === "rejected" && console.log(result.reason));
  removeEventsFromStore(events);
  fetchEventsAPI(year, month);
};
