import dayjs from "dayjs";

import { getEventEnd, getEventStart } from "../eventHelpers";

// All-day events carry `start.date` instead of `start.dateTime` — no clock
// time to bucket by time-of-day, and their length isn't a meaningful
// duration to compare against timed events, so both filters below treat
// them as a non-match rather than e.g. always-morning or zero-length.
// A cancelled occurrence has no `start` at all, only `originalStartTime`
// (see getEventStart in eventHelpers.js) — checking that too keeps a
// cancelled timed occurrence from reading as all-day.
export const isAllDayEvent = (event) =>
  !(event.start?.dateTime || event.originalStartTime?.dateTime);

// `time:` operator values — buckets by the local hour the event *starts*,
// half-open so the boundaries don't double-count (a 12:00 event is
// afternoon, not both morning and afternoon). "all-day" is its own bucket
// here too (see isAllDayEvent above) so a user filtering by time of day can
// still surface all-day events explicitly instead of them just silently
// failing every clock-time bucket.
export const TIME_OF_DAY_TESTS = {
  morning: (event) => {
    if (isAllDayEvent(event)) return false;
    const hour = dayjs(getEventStart(event)).hour();
    return hour >= 6 && hour < 12;
  },
  afternoon: (event) => {
    if (isAllDayEvent(event)) return false;
    const hour = dayjs(getEventStart(event)).hour();
    return hour >= 12 && hour < 17;
  },
  evening: (event) => {
    if (isAllDayEvent(event)) return false;
    const hour = dayjs(getEventStart(event)).hour();
    return hour >= 17 && hour < 22;
  },
  "all-day": isAllDayEvent,
};

export const TIME_OF_DAY_FILTER_OPTIONS = [
  { id: "morning", labelKey: "timeOfDayMorning", helperKey: "timeOfDayMorningHelper" },
  { id: "afternoon", labelKey: "timeOfDayAfternoon", helperKey: "timeOfDayAfternoonHelper" },
  { id: "evening", labelKey: "timeOfDayEvening", helperKey: "timeOfDayEveningHelper" },
  { id: "all-day", labelKey: "durationAllDay", helperKey: "timeOfDayAllDayHelper" },
];

// `duration:` operator values. "all-day" is its own bucket (rather than
// e.g. an infinite duration) since an all-day event's start/end don't
// represent real clock time at all.
const getEventDurationMinutes = (event) =>
  isAllDayEvent(event)
    ? null
    : dayjs(getEventEnd(event)).diff(dayjs(getEventStart(event)), "minute");

export const DURATION_TESTS = {
  "under-30": (event) => {
    const minutes = getEventDurationMinutes(event);
    return minutes !== null && minutes < 30;
  },
  "30-60": (event) => {
    const minutes = getEventDurationMinutes(event);
    return minutes !== null && minutes >= 30 && minutes <= 60;
  },
  "over-60": (event) => {
    const minutes = getEventDurationMinutes(event);
    return minutes !== null && minutes > 60;
  },
  "all-day": isAllDayEvent,
};

export const DURATION_FILTER_OPTIONS = [
  { id: "under-30", labelKey: "durationUnder30" },
  { id: "30-60", labelKey: "duration30To60" },
  { id: "over-60", labelKey: "durationOver60" },
  { id: "all-day", labelKey: "durationAllDay" },
];
