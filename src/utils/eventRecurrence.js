import dayjs from "dayjs";
import timezone from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";

dayjs.extend(utc);
dayjs.extend(timezone);

export const REPEAT_TYPES = {
  NONE: "none",
  DAILY: "daily",
  WEEKLY: "weekly",
  MONTHLY_NTH: "monthlyNth",
  MONTHLY_LAST: "monthlyLast",
  YEARLY: "yearly",
  WEEKDAYS: "weekdays",
  CUSTOM: "custom",
};

// RRULE weekday codes, indexed like dayjs().day() (0 = Sunday).
export const DAY_CODES = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
const WEEKDAY_CODES = ["MO", "TU", "WE", "TH", "FR"];
// Monday-first, like RRULE's default week start, so "every 2 weeks" groups
// days the same way Google will.
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

export const CUSTOM_UNITS = ["day", "week", "month", "year"];
export const MAX_REPEAT_NUMBER = 999;

const UNIT_FREQ = {
  day: "DAILY",
  week: "WEEKLY",
  month: "MONTHLY",
  year: "YEARLY",
};

// Which occurrence of its weekday a date is within its month (1–5), and
// whether it's also the month's last one. A 5th occurrence is always the
// last (day 29+ leaves no room for another week), and a 4th only sometimes
// (e.g. Feb 22–28), which is why "last" is offered as its own option then.
export const getWeekdayOrdinal = (date) => {
  const n = Math.ceil(date.date() / 7);
  return { n, isLast: date.date() + 7 > date.daysInMonth() };
};

// RFC 5545 BYDAY position: 1–4, or -1 for "last".
const getMonthlyPosition = (date) => {
  const { n } = getWeekdayOrdinal(date);
  return n === 5 ? -1 : n;
};

export const createDefaultCustomRepeat = (startDate) => {
  const start = dayjs(startDate);

  return {
    interval: 1,
    unit: "week",
    weekdays: [start.day()],
    // Month and year rules: repeat on the start's date ("day 21", "October
    // 21") or on its weekday position ("third Monday", "third Monday of
    // October").
    pattern: "date", // "date" | "nthWeekday"
    // A date some months (or years) don't have — the 31st, Feb 29 — is
    // either skipped there or moved to the last day it does have.
    missingDate: "skip", // "skip" | "last"
    ends: "never", // "never" | "on" | "after"
    endsOn: start.add(1, "month").format("YYYY-MM-DD"),
    count: 13,
  };
};

// A timed series' UNTIL must be a UTC date-time and an all-day series' a bare
// date (RFC 5545 requires it to match DTSTART's value type). The end day is
// inclusive, so a timed one runs to the last second of it in the event's own
// zone.
const formatUntil = (dateString, { allDay, timeZone }) =>
  allDay
    ? dateString.replaceAll("-", "")
    : dayjs
        .tz(`${dateString} 23:59:59`, timeZone)
        .utc()
        .format("YYYYMMDD[T]HHmmss[Z]");

// Whether the start's date is one that some months (day 29–31) or some years
// (Feb 29) lack — the case the "if this date doesn't exist" choice is for.
export const hasMissingDates = (custom, startDate) => {
  const start = dayjs(startDate);
  if (custom.pattern !== "date") return false;
  if (custom.unit === "month") return start.date() > 28;
  if (custom.unit === "year") return start.month() === 1 && start.date() === 29;
  return false;
};

// "The 30th, or the last day of a shorter month" as an RRULE: every day from
// 28 up to the date, of which BYSETPOS keeps the latest the month has.
const getLastDayOfMonthParts = (day) =>
  day === 31
    ? ["BYMONTHDAY=-1"]
    : [
        `BYMONTHDAY=${Array.from({ length: day - 27 }, (_, i) => 28 + i).join(",")}`,
        "BYSETPOS=-1",
      ];

const getMonthlyRuleParts = (custom, start) => {
  if (custom.pattern === "nthWeekday") {
    return [`BYDAY=${getMonthlyPosition(start)}${DAY_CODES[start.day()]}`];
  }
  return custom.missingDate === "last" && start.date() > 28
    ? getLastDayOfMonthParts(start.date())
    : [`BYMONTHDAY=${start.date()}`];
};

const getYearlyRuleParts = (custom, start) => {
  const month = `BYMONTH=${start.month() + 1}`;
  if (custom.pattern === "nthWeekday") {
    return [month, `BYDAY=${getMonthlyPosition(start)}${DAY_CODES[start.day()]}`];
  }
  return hasMissingDates(custom, start) && custom.missingDate === "last"
    ? [month, ...getLastDayOfMonthParts(29)]
    : [];
};

const buildCustomRule = (custom, start, options) => {
  const parts = [`FREQ=${UNIT_FREQ[custom.unit]}`];
  const interval = Math.max(1, Math.min(MAX_REPEAT_NUMBER, custom.interval));
  if (interval > 1) parts.push(`INTERVAL=${interval}`);

  if (custom.unit === "week") {
    const days = custom.weekdays.length ? [...custom.weekdays] : [start.day()];
    days.sort((a, b) => a - b);
    parts.push(`BYDAY=${days.map((day) => DAY_CODES[day]).join(",")}`);
  }

  if (custom.unit === "month") parts.push(...getMonthlyRuleParts(custom, start));
  if (custom.unit === "year") parts.push(...getYearlyRuleParts(custom, start));

  if (custom.ends === "on") {
    parts.push(`UNTIL=${formatUntil(custom.endsOn, options)}`);
  } else if (custom.ends === "after") {
    parts.push(`COUNT=${Math.max(1, Math.min(MAX_REPEAT_NUMBER, custom.count))}`);
  }

  return parts.join(";");
};

// Returns the `recurrence` array Google's events.insert expects, or undefined
// for a one-off event.
export const buildRecurrence = ({ repeat, startDate, allDay, timeZone }) => {
  const start = dayjs(startDate);
  const dayCode = DAY_CODES[start.day()];

  switch (repeat.type) {
    case REPEAT_TYPES.DAILY:
      return ["RRULE:FREQ=DAILY"];
    case REPEAT_TYPES.WEEKLY:
      return [`RRULE:FREQ=WEEKLY;BYDAY=${dayCode}`];
    case REPEAT_TYPES.MONTHLY_NTH:
      return [`RRULE:FREQ=MONTHLY;BYDAY=${getMonthlyPosition(start)}${dayCode}`];
    case REPEAT_TYPES.MONTHLY_LAST:
      return [`RRULE:FREQ=MONTHLY;BYDAY=-1${dayCode}`];
    case REPEAT_TYPES.YEARLY:
      return ["RRULE:FREQ=YEARLY"];
    case REPEAT_TYPES.WEEKDAYS:
      return [`RRULE:FREQ=WEEKLY;BYDAY=${WEEKDAY_CODES.join(",")}`];
    case REPEAT_TYPES.CUSTOM:
      return [
        `RRULE:${buildCustomRule(repeat.custom, start, { allDay, timeZone })}`,
      ];
    default:
      return undefined;
  }
};

// Presets offered in the Repeat list for a given start date. "Monthly on the
// last …" only appears where it differs from the plain nth-weekday option.
export const getRepeatPresetTypes = (startDate) => {
  const { n, isLast } = getWeekdayOrdinal(dayjs(startDate));

  return [
    REPEAT_TYPES.NONE,
    REPEAT_TYPES.DAILY,
    REPEAT_TYPES.WEEKLY,
    REPEAT_TYPES.MONTHLY_NTH,
    ...(n === 4 && isLast ? [REPEAT_TYPES.MONTHLY_LAST] : []),
    REPEAT_TYPES.YEARLY,
    REPEAT_TYPES.WEEKDAYS,
  ];
};

export const getCustomRepeatError = (custom, startDate) => {
  if (!(custom.interval >= 1)) return "repeatIntervalInvalid";
  if (custom.unit === "week" && !custom.weekdays.length) {
    return "repeatPickWeekday";
  }
  if (custom.ends === "after" && !(custom.count >= 1)) {
    return "repeatCountInvalid";
  }
  if (custom.ends === "on" && dayjs(custom.endsOn).isBefore(dayjs(startDate))) {
    return "repeatEndsBeforeStart";
  }
  return null;
};

// The day of `month` (a dayjs at its 1st) that is the `position`th
// (1–4, or -1 for last) occurrence of `weekday`.
const getNthWeekdayOfMonth = (month, weekday, position) => {
  if (position === -1) {
    const last = month.endOf("month");
    return last.subtract((last.day() - weekday + 7) % 7, "day");
  }
  const first = month.add((weekday - month.day() + 7) % 7, "day");
  return first.add((position - 1) * 7, "day");
};

// The candidate dates of the `index`th period of a custom rule, in order.
// Month/year periods can yield nothing (a skipped 31st).
const getPeriodDates = (custom, start, index) => {
  const interval = Math.max(1, custom.interval || 1);
  const step = index * interval;

  switch (custom.unit) {
    case "day":
      return [start.add(step, "day")];
    case "week": {
      const weekStart = start
        .subtract((start.day() + 6) % 7, "day")
        .add(step, "week");
      const days = custom.weekdays.length ? custom.weekdays : [start.day()];
      return WEEK_ORDER.filter((day) => days.includes(day)).map((day) =>
        weekStart.add(WEEK_ORDER.indexOf(day), "day"),
      );
    }
    default: {
      const month =
        custom.unit === "year"
          ? start.startOf("month").add(step, "year")
          : start.startOf("month").add(step, "month");

      if (custom.pattern === "nthWeekday") {
        return [getNthWeekdayOfMonth(month, start.day(), getMonthlyPosition(start))];
      }
      if (custom.pattern === "lastWeekday") {
        return [getNthWeekdayOfMonth(month, start.day(), -1)];
      }
      const day = start.date();
      if (day <= month.daysInMonth()) return [month.date(day)];
      return custom.missingDate === "last" ? [month.endOf("month").startOf("day")] : [];
    }
  }
};

// The first `limit` dates a custom rule produces, as YYYY-MM-DD, honoring its
// end condition. Mirrors what buildCustomRule asks Google for, so the
// preview shows what will actually be created.
export const getCustomOccurrences = (custom, startDate, limit = 3) => {
  const start = dayjs(startDate).startOf("day");
  const last = custom.ends === "on" ? dayjs(custom.endsOn).endOf("day") : null;
  const total = custom.ends === "after" ? Math.max(1, custom.count || 1) : Infinity;
  const dates = [];
  const MAX_PERIODS = 2000;

  for (let index = 0; index < MAX_PERIODS && dates.length < Math.min(limit, total); index += 1) {
    for (const date of getPeriodDates(custom, start, index)) {
      if (date.isBefore(start)) continue;
      if (last && date.isAfter(last)) return dates;
      dates.push(date.format("YYYY-MM-DD"));
      if (dates.length >= Math.min(limit, total)) break;
    }
  }

  return dates;
};
