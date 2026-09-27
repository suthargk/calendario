import dayjs from "dayjs";

import { updateGoogleEvent, updateOutlookEvent } from "../../../../store/services";

// The event as the list stores it, with new start/end Dates — the optimistic
// copy shown until the provider confirms (in each provider's own list shape:
// Google keeps its offset form and time zone, Outlook's normalized copy is UTC).
export const withEventTimes = (event, start, end) => {
  const format = (date) =>
    event.provider === "outlook" ? date.toISOString() : dayjs(date).format();

  return {
    ...event,
    start: { ...event.start, dateTime: format(start) },
    end: { ...event.end, dateTime: format(end) },
  };
};

// PATCHes only the times of this one event (for a repeating event, just this
// occurrence). Guests hear about it the same way as after the edit sheet.
export const saveEventTimes = (event, start, end) => {
  const { accountId } = event;

  if (event.provider === "outlook") {
    const toGraph = (date) => ({ dateTime: date.toISOString().slice(0, 19), timeZone: "UTC" });
    return updateOutlookEvent({
      eventId: event.id,
      body: { start: toGraph(start), end: toGraph(end) },
      accountId,
    });
  }

  const toGoogle = (date, original) => ({
    dateTime: dayjs(date).format(),
    ...(original?.timeZone && { timeZone: original.timeZone }),
  });
  const hasGuests = (event.attendees || []).some(({ self, resource }) => !self && !resource);
  return updateGoogleEvent({
    calendarId: event.calendarId,
    eventId: event.id,
    body: { start: toGoogle(start, event.start), end: toGoogle(end, event.end) },
    sendUpdates: hasGuests ? "all" : "none",
    accountId,
  });
};
