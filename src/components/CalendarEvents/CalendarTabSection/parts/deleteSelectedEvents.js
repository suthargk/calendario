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
// Only the events the provider confirmed come out of the store; the rest
// stay listed and are returned as `failed` so the caller can say so. The
// background refresh afterwards takes care of the series' other dates.
export const deleteSelectedEvents = async (events, { scope = "this_event", year, month }) => {
  const seriesJobs = new Map();
  const jobs = [];
  const earliestFirst = [...events].sort(
    (a, b) => getOccurrenceStart(a).valueOf() - getOccurrenceStart(b).valueOf(),
  );
  earliestFirst.forEach((event) => {
    if (!event.recurringEventId || scope === "this_event") {
      jobs.push({ events: [event], run: deleteEventInScope({ event, scope: "this_event" }) });
      return;
    }
    const seriesKey = `${event.accountId || ""}:${event.recurringEventId}`;
    const existing = seriesJobs.get(seriesKey);
    if (existing) {
      existing.events.push(event);
      return;
    }
    const job = { events: [event], run: deleteEventInScope({ event, scope }) };
    seriesJobs.set(seriesKey, job);
    jobs.push(job);
  });

  const results = await Promise.allSettled(jobs.map((job) => job.run));
  const deleted = [];
  const failed = [];
  results.forEach((result, index) => {
    if (result.status === "fulfilled") deleted.push(...jobs[index].events);
    else {
      console.log(result.reason);
      failed.push(...jobs[index].events);
    }
  });
  if (deleted.length) removeEventsFromStore(deleted);
  fetchEventsAPI(year, month);
  return { deleted, failed };
};
