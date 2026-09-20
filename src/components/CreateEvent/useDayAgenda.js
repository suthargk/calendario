import { useMemo } from "react";

import dayjs from "dayjs";

import { getSelectedDateEvents } from "../../utils";
import { toDayjs } from "./createEventForm";

const MINUTE_MS = 60000;
const DAY_MINUTES = 1440;

// The instants a form's start/end refer to, in the form's own time zone.
export const getFormInterval = (form) => {
  const start = dayjs.tz(`${form.startDate}T${form.startTime}`, form.timeZone);
  const end = dayjs.tz(`${form.endDate}T${form.endTime}`, form.timeZone);
  return { startMs: start.valueOf(), endMs: end.valueOf() };
};

// Existing timed events that touch the form's start day (as that day falls in
// the form's time zone), as minute offsets from that day's midnight. Only
// what's already loaded in the store is known, so a day outside the loaded
// month simply reads as free.
export default function useDayAgenda({
  confirmedEventList,
  cancelledEventList,
  form,
}) {
  const { startDate, timeZone } = form;

  return useMemo(() => {
    const dayStart = dayjs.tz(startDate, timeZone).startOf("day");
    const dayStartMs = dayStart.valueOf();
    const dayEndMs = dayStartMs + DAY_MINUTES * MINUTE_MS;

    // The zone may put the day a calendar day either side of the local one.
    const seen = new Set();
    const candidates = [-1, 0, 1].flatMap((offset) => {
      const local = toDayjs(startDate, "00:00").add(offset, "day");
      return getSelectedDateEvents(confirmedEventList, cancelledEventList, {
        year: local.year(),
        month: local.month(),
        date: local.date(),
      }) || [];
    });

    return candidates
      .filter((event) => {
        if (!event?.start?.dateTime || !event?.end?.dateTime) return false;
        const key = `${event.calendarId}:${event.id}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .map((event) => ({
        id: event.id,
        title: event.summary || "",
        startMs: new Date(event.start.dateTime).getTime(),
        endMs: new Date(event.end.dateTime).getTime(),
      }))
      .filter((item) => item.startMs < dayEndMs && item.endMs > dayStartMs)
      .sort((a, b) => a.startMs - b.startMs)
      .map((item) => ({
        ...item,
        startMin: Math.max(0, (item.startMs - dayStartMs) / MINUTE_MS),
        endMin: Math.min(DAY_MINUTES, (item.endMs - dayStartMs) / MINUTE_MS),
      }));
  }, [confirmedEventList, cancelledEventList, startDate, timeZone]);
}

export const findConflicts = (agenda, { startMs, endMs }) =>
  agenda.filter((item) => item.startMs < endMs && item.endMs > startMs);
