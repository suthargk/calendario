import dayjs from "dayjs";

import { freeWindows, isBusy } from "../../AskAI/logic/askAnswers";
import { eventEnd, eventStart } from "../../AskAI/logic/askMatch";

// Weekly insights, worked out on the device from the week's events. Pure:
// nothing here fetches or goes anywhere.

const FOCUS_MINUTES = 120;
const BACK_TO_BACK_GAP = 5;

const isWeekday = (day) => day.day() !== 0 && day.day() !== 6;

// Busy minutes between `from` and `to`, with overlapping meetings counted once.
const busyMinutesBetween = (events, from, to) => {
  const spans = events
    .map((event) => [Math.max(eventStart(event).valueOf(), from.valueOf()), Math.min(eventEnd(event).valueOf(), to.valueOf())])
    .filter(([start, end]) => end > start)
    .sort((a, b) => a[0] - b[0]);
  let total = 0;
  let cursor = -Infinity;
  spans.forEach(([start, end]) => {
    const begin = Math.max(start, cursor);
    if (end > begin) total += end - begin;
    cursor = Math.max(cursor, end);
  });
  return Math.round(total / 60000);
};

const personKey = (attendee) => (attendee.email || attendee.displayName || "").toLowerCase();

// {
//   days: [{ date, minutes, count }],  7 days from `weekStart`
//   meetingMinutes, meetingCount, busiest: { date, minutes } | null,
//   freeMinutes (working hours, Mon–Fri), focusBlocks: { count, minutes },
//   backToBack, people: [{ name, email, count, minutes }] (top 3),
// }
export const weekInsights = (events, { weekStart, workingHours = { start: 9, end: 17 } }) => {
  const start = dayjs(weekStart).startOf("day");
  const end = start.add(7, "day");
  const busy = events.filter(isBusy).filter((event) => eventStart(event).isBefore(end) && eventEnd(event).isAfter(start));

  const days = Array.from({ length: 7 }, (_, index) => {
    const date = start.add(index, "day");
    const next = date.add(1, "day");
    return {
      date,
      minutes: busyMinutesBetween(busy, date, next),
      count: busy.filter((event) => !eventStart(event).isBefore(date) && eventStart(event).isBefore(next)).length,
    };
  });

  let freeMinutes = 0;
  const focusBlocks = { count: 0, minutes: 0 };
  days.filter((day) => isWeekday(day.date)).forEach(({ date }) => {
    const from = date.hour(workingHours.start).minute(0);
    const to = date.hour(workingHours.end).minute(0);
    freeMinutes += Math.max(0, to.diff(from, "minute") - busyMinutesBetween(busy, from, to));
    freeWindows(busy, from, to).forEach((window) => {
      const minutes = window.end.diff(window.start, "minute");
      if (minutes >= FOCUS_MINUTES) {
        focusBlocks.count += 1;
        focusBlocks.minutes += minutes;
      }
    });
  });

  // A meeting that starts within a few minutes of the previous one ending.
  const ordered = [...busy].sort((a, b) => eventStart(a).valueOf() - eventStart(b).valueOf());
  let backToBack = 0;
  for (let i = 1; i < ordered.length; i += 1) {
    const gap = eventStart(ordered[i]).diff(eventEnd(ordered[i - 1]), "minute");
    if (gap >= 0 && gap <= BACK_TO_BACK_GAP && eventStart(ordered[i]).isSame(eventEnd(ordered[i - 1]), "day")) backToBack += 1;
  }

  const people = new Map();
  busy.forEach((event) => {
    const minutes = eventEnd(event).diff(eventStart(event), "minute");
    (event.attendees || [])
      .filter((attendee) => !attendee.self && !attendee.resource && personKey(attendee))
      .forEach((attendee) => {
        const key = personKey(attendee);
        const entry = people.get(key) || { name: attendee.displayName || attendee.email, email: attendee.email || "", count: 0, minutes: 0 };
        entry.count += 1;
        entry.minutes += minutes;
        people.set(key, entry);
      });
  });

  const busiest = days.reduce((best, day) => (day.minutes > (best?.minutes || 0) ? day : best), null);

  return {
    days,
    meetingMinutes: busyMinutesBetween(busy, start, end),
    meetingCount: busy.length,
    busiest,
    freeMinutes,
    focusBlocks,
    backToBack,
    people: [...people.values()].sort((a, b) => b.minutes - a.minutes || b.count - a.count).slice(0, 3),
  };
};
