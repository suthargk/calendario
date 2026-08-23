import dayjs from 'dayjs';

// All-day events carry date-only strings (`start.date`/`end.date`) instead
// of `dateTime`. Parse those with dayjs so they land on LOCAL midnight —
// `new Date("YYYY-MM-DD")` parses as UTC midnight, which shifts the event to
// the previous day in timezones west of UTC.
export const getEventStartAt = (event) =>
  event.start?.dateTime
    ? new Date(event.start.dateTime)
    : dayjs(event.start?.date).toDate();

export const getEventEndAt = (event) => {
  if (event.end?.dateTime) return new Date(event.end.dateTime);
  if (event.end?.date) {
    // An all-day `end.date` is EXCLUSIVE (the day after the event ends) —
    // pull it back a tick so a one-day event doesn't also match the next day.
    return dayjs(event.end.date).subtract(1, "millisecond").toDate();
  }
  return getEventStartAt(event);
};
