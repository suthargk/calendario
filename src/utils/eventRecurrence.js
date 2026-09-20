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
    monthlyMode: "dayOfMonth", // "dayOfMonth" | "nthWeekday"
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

const buildCustomRule = (custom, start, options) => {
  const parts = [`FREQ=${UNIT_FREQ[custom.unit]}`];
  const interval = Math.max(1, Math.min(MAX_REPEAT_NUMBER, custom.interval));
  if (interval > 1) parts.push(`INTERVAL=${interval}`);

  if (custom.unit === "week") {
    const days = custom.weekdays.length ? [...custom.weekdays] : [start.day()];
    days.sort((a, b) => a - b);
    parts.push(`BYDAY=${days.map((day) => DAY_CODES[day]).join(",")}`);
  }

  if (custom.unit === "month") {
    parts.push(
      custom.monthlyMode === "nthWeekday"
        ? `BYDAY=${getMonthlyPosition(start)}${DAY_CODES[start.day()]}`
        : `BYMONTHDAY=${start.date()}`,
    );
  }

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
