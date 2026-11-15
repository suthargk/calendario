import dayjs from "dayjs";

import { eventEnd, eventStart, isAllDayEvent, myResponse } from "./askMatch";

// Questions about the calendar, answered from the events already on the
// device — the model only chose which question it was. Pure; every function
// takes the events of the day(s) in question.

const SLOT_STEP = 30;
const MIN_GAP = 15;

// What counts as busy: timed events not declined and not shown as free.
export const isBusy = (event) =>
  event.status !== "cancelled" &&
  !isAllDayEvent(event) &&
  myResponse(event) !== "declined" &&
  event.transparency !== "transparent";

const overlaps = (aStart, aEnd, bStart, bEnd) => aStart.isBefore(bEnd) && bStart.isBefore(aEnd);

export const busyOn = (events, from, to) =>
  events
    .filter(isBusy)
    .filter((event) => overlaps(eventStart(event), eventEnd(event), from, to))
    .sort((a, b) => eventStart(a).valueOf() - eventStart(b).valueOf());

// Free stretches between `from` and `to`, at least MIN_GAP long.
export const freeWindows = (events, from, to) => {
  const windows = [];
  let cursor = from;
  busyOn(events, from, to).forEach((event) => {
    const start = eventStart(event);
    if (start.diff(cursor, "minute") >= MIN_GAP) windows.push({ start: cursor, end: start });
    if (eventEnd(event).isAfter(cursor)) cursor = eventEnd(event);
  });
  if (to.diff(cursor, "minute") >= MIN_GAP) windows.push({ start: cursor, end: to });
  return windows;
};

const atHour = (date, hour) => dayjs(date).startOf("day").add(hour, "hour");
const atTime = (date, hhmm) => {
  const [hours, minutes] = hhmm.split(":").map(Number);
  return dayjs(date).startOf("day").hour(hours).minute(minutes);
};

// The next event that hasn't ended (and that I haven't declined), and the
// two after it.
export const answerNext = (events, now = dayjs()) => {
  const upcoming = events
    .filter((event) => event.status !== "cancelled" && myResponse(event) !== "declined")
    .filter((event) => !isAllDayEvent(event) && eventEnd(event).isAfter(now))
    .sort((a, b) => eventStart(a).valueOf() - eventStart(b).valueOf());
  if (!upcoming.length) return { event: null, later: [] };
  const [event, ...rest] = upcoming;
  return {
    event,
    startsInMinutes: Math.max(0, eventStart(event).diff(now, "minute")),
    isNow: !eventStart(event).isAfter(now),
    later: rest.slice(0, 2),
  };
};

// "Am I free Thursday at 3?" — the clashing events, and the free time
// around that moment within the day's working hours.
export const answerFreeAt = (events, date, time, { duration = 30, workingHours = { start: 9, end: 17 } } = {}) => {
  const start = atTime(date, time);
  const end = start.add(duration, "minute");
  const conflicts = busyOn(events, start, end);
  const dayFrom = atHour(date, Math.min(workingHours.start, start.hour()));
  const dayTo = atHour(date, Math.max(workingHours.end, end.hour() + 1));
  const windows = freeWindows(events, dayFrom, dayTo).filter(
    (window) => window.end.isAfter(start.subtract(3, "hour")) && window.start.isBefore(end.add(3, "hour")),
  );
  return { free: conflicts.length === 0, start, end, conflicts, windows: windows.slice(0, 3) };
};

// "How busy is tomorrow?" — counted inside working hours.
export const answerDay = (events, date, { workingHours = { start: 9, end: 17 } } = {}) => {
  const from = atHour(date, workingHours.start);
  const to = atHour(date, workingHours.end);
  const busy = busyOn(events, dayjs(date).startOf("day"), dayjs(date).endOf("day"));
  let busyMinutes = 0;
  let cursor = from;
  busyOn(events, from, to).forEach((event) => {
    const start = dayjs(Math.max(eventStart(event).valueOf(), cursor.valueOf()));
    const end = dayjs(Math.min(eventEnd(event).valueOf(), to.valueOf()));
    if (end.isAfter(start)) busyMinutes += end.diff(start, "minute");
    if (end.isAfter(cursor)) cursor = end;
  });
  const windows = freeWindows(events, from, to).sort(
    (a, b) => b.end.diff(b.start) - a.end.diff(a.start),
  );
  return {
    count: busy.length,
    busyMinutes,
    freeMinutes: Math.max(0, to.diff(from, "minute") - busyMinutes),
    longest: windows.slice(0, 2),
    from,
    to,
  };
};

// Overlapping pairs of busy events.
export const answerConflicts = (events) => {
  const busy = events.filter(isBusy).sort((a, b) => eventStart(a).valueOf() - eventStart(b).valueOf());
  const pairs = [];
  for (let i = 0; i < busy.length; i += 1) {
    for (let j = i + 1; j < busy.length; j += 1) {
      if (!eventStart(busy[j]).isBefore(eventEnd(busy[i]))) break;
      pairs.push([busy[i], busy[j]]);
    }
  }
  return pairs;
};

// Find-a-time: free starts on a half-hour grid inside the asked window
// (else working hours), long enough for `duration`, later than now on
// today. Same idea as the create sheet's Find a time.
export const findSlots = (
  events,
  date,
  { from = null, to = null, duration = 60, workingHours = { start: 9, end: 17 }, now = dayjs(), limit = 6 } = {},
) => {
  let windowStart = from ? atTime(date, from) : atHour(date, workingHours.start);
  const windowEnd = to ? atTime(date, to) : atHour(date, workingHours.end);
  if (dayjs(date).isSame(now, "day") && windowStart.isBefore(now)) {
    const minutes = now.hour() * 60 + now.minute();
    windowStart = dayjs(date).startOf("day").add(Math.ceil(minutes / SLOT_STEP) * SLOT_STEP, "minute");
  }
  const busy = busyOn(events, windowStart, windowEnd);
  const slots = [];
  for (
    let start = windowStart;
    !start.add(duration, "minute").isAfter(windowEnd) && slots.length < limit;
    start = start.add(SLOT_STEP, "minute")
  ) {
    const end = start.add(duration, "minute");
    if (!busy.some((event) => overlaps(eventStart(event), eventEnd(event), start, end))) {
      slots.push({ start, end });
    }
  }
  return slots;
};

// Busy events a new event at [start, end) would overlap.
export const findConflicts = (events, start, end, ignoreKey = null) =>
  busyOn(events, start, end).filter((event) => !ignoreKey || `${event.accountId}:${event.id}` !== ignoreKey);

// The search page's own query syntax: title words plus when:/attendee:
// filters, which the page splits back into its Filters state.
export const buildSearchQuery = ({ text, from, to, attendee }, today = dayjs().format("YYYY-MM-DD")) => {
  const parts = [];
  if (text) parts.push(text);
  if (from || to) parts.push(`when:${from || today}..${to || from || today}`);
  if (attendee) parts.push(`attendee:"${attendee.replace(/"/g, "")}"`);
  return parts.join(" ");
};
