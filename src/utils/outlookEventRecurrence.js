import dayjs from "dayjs";

import { getWeekdayOrdinal, MAX_REPEAT_NUMBER, REPEAT_TYPES } from "./eventRecurrence";

// Microsoft Graph's recurrencePattern.daysOfWeek/index, indexed like
// dayjs().day() (0 = Sunday). Unlike RRULE's two-letter codes, Graph wants
// full lowercase weekday names.
const GRAPH_WEEKDAYS = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
];

const ORDINAL_INDEX = ["first", "second", "third", "fourth"];

// Graph's `index` has no "fifth" — a month's rare 5th occurrence of a
// weekday is always also its last one, so this falls back to "last" rather
// than emitting an invalid index.
const getGraphIndex = (start) => {
  const { n } = getWeekdayOrdinal(start);
  return ORDINAL_INDEX[n - 1] ?? "last";
};

const buildOutlookRecurrencePattern = (custom, start) => {
  const interval = Math.max(1, Math.min(MAX_REPEAT_NUMBER, custom.interval));
  const weekday = GRAPH_WEEKDAYS[start.day()];

  if (custom.unit === "day") return { type: "daily", interval };

  if (custom.unit === "week") {
    const days = custom.weekdays.length ? [...custom.weekdays] : [start.day()];
    days.sort((a, b) => a - b);
    return {
      type: "weekly",
      interval,
      daysOfWeek: days.map((day) => GRAPH_WEEKDAYS[day]),
      // Monday-first, matching this app's own WEEK_ORDER convention for
      // grouping "every N weeks".
      firstDayOfWeek: "monday",
    };
  }

  const isWeekdayPattern = custom.pattern !== "date";
  const index = custom.pattern === "lastWeekday" ? "last" : getGraphIndex(start);

  if (custom.unit === "month") {
    return isWeekdayPattern
      ? { type: "relativeMonthly", interval, daysOfWeek: [weekday], index }
      : { type: "absoluteMonthly", interval, dayOfMonth: start.date() };
  }

  // year
  const month = start.month() + 1;
  return isWeekdayPattern
    ? { type: "relativeYearly", interval, daysOfWeek: [weekday], index, month }
    : { type: "absoluteYearly", interval, dayOfMonth: start.date(), month };
};

// Outlook's recurrence editor only offers Never/On-date (no "after N
// occurrences" — see OutlookRepeatView), so "numbered" is never reached here.
const buildOutlookRecurrenceRange = (custom, startDate, timeZone) => {
  const range = { startDate, recurrenceTimeZone: timeZone };

  return custom.ends === "on"
    ? { ...range, type: "endDate", endDate: custom.endsOn }
    : { ...range, type: "noEnd" };
};

// Returns the `recurrence` object Graph's POST /events expects, or undefined
// for a one-off event. Only reachable for form.provider === "outlook" — the
// UI (OutlookRepeatView) only ever writes REPEAT_TYPES.NONE or CUSTOM into
// form.repeat.type.
export const buildOutlookRecurrence = ({ repeat, startDate, timeZone }) => {
  if (repeat.type !== REPEAT_TYPES.CUSTOM) return undefined;

  const start = dayjs(startDate);
  return {
    pattern: buildOutlookRecurrencePattern(repeat.custom, start),
    range: buildOutlookRecurrenceRange(repeat.custom, startDate, timeZone),
  };
};
