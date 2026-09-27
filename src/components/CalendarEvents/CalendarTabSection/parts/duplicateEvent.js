import dayjs from "dayjs";

import { createGoogleEvent, createOutlookEvent, normalizeGoogleEvent } from "../../../../store/services";
import { normalizeOutlookEvent } from "../../../../store/services/outlookEventNormalize";

// A copy of `event` at new times, made from what the list already holds: its
// title, notes, place and reminders. Guests and the meeting link are left
// behind — a copy dragged out on the timeline shouldn't send anyone an
// invite; the edit sheet is where to add them. Resolves with the new event
// in the list's own shape.
export const createEventCopy = async (event, start, end) => {
  const { accountId, calendarId, calendarColor, calendarName } = event;

  if (event.provider === "outlook") {
    const toGraph = (date) => ({ dateTime: date.toISOString().slice(0, 19), timeZone: "UTC" });
    const created = await createOutlookEvent({
      calendarId,
      accountId,
      body: {
        subject: event.summary || "",
        body: { contentType: "text", content: event.description || "" },
        ...(event.location && { location: { displayName: event.location } }),
        start: toGraph(start),
        end: toGraph(end),
      },
    });
    return normalizeOutlookEvent(created, calendarId, null, calendarColor, calendarName, accountId);
  }

  const toGoogle = (date, original) => ({
    dateTime: dayjs(date).format(),
    ...(original?.timeZone && { timeZone: original.timeZone }),
  });
  const created = await createGoogleEvent({
    calendarId: calendarId || "primary",
    accountId,
    sendUpdates: "none",
    body: {
      summary: event.summary,
      description: event.description,
      location: event.location,
      colorId: event.colorId,
      transparency: event.transparency,
      visibility: event.visibility,
      reminders: event.reminders,
      start: toGoogle(start, event.start),
      end: toGoogle(end, event.end),
    },
  });
  return normalizeGoogleEvent(created, calendarId, calendarColor, calendarName, accountId);
};
