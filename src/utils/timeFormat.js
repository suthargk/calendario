export const TIME_FORMAT_STORAGE_KEY = "time_format"; // "12" | "24"
export const TIME_FORMAT_CHANGE_EVENT = "time-format-change";

// A "system"/auto-detect option was tried here but reverted: Chrome's Intl
// API only reads the OS's Language & Region *locale* (via ICU), which has
// no connection to macOS's standalone "24-Hour Time" toggle — that's a
// native-only (NSLocale) preference no web/extension API can read. So this
// stays a plain manual choice.
export const getStoredTimeFormat = () => {
  const stored = localStorage.getItem(TIME_FORMAT_STORAGE_KEY);
  return stored === "24" ? "24" : "12";
};

export const getSystemTimeZone = () =>
  Intl.DateTimeFormat().resolvedOptions().timeZone;

// Google Calendar's API always returns `dateTime` as an RFC3339 string with
// an explicit UTC offset (e.g. "2026-07-10T07:15:00-04:00"), so that offset
// alone is enough to pinpoint the exact instant in time. The accompanying
// `timeZone` field only records which zone the event was created in and
// must NOT be used to re-interpret the clock digits, otherwise the instant
// gets shifted by whatever offset difference exists between that zone and
// the one baked into the string.
const parseEventInstant = (dateTime) => {
  if (!dateTime) return null;
  const parsed = new Date(dateTime);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const formatTimeParts = (date, hourMode) => {
  const is24Hour = hourMode === "24";
  // No `timeZone` option => Intl uses the browser/OS's current system
  // timezone, so this automatically follows changes to the computer clock.
  const parts = new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    hour12: !is24Hour,
  }).formatToParts(date);

  const hour = parts.find((part) => part.type === "hour")?.value ?? "";
  const minute = parts.find((part) => part.type === "minute")?.value ?? "";
  const period = parts.find((part) => part.type === "dayPeriod")?.value ?? null;
  const hourMinute = `${hour}:${minute}`;
  const time = period ? `${hourMinute} ${period}` : hourMinute;

  return { time, hourMinute, period: is24Hour ? null : period };
};

// Returns the start/end instants of a timed event as `Date` objects (or
// `null` for all-day events, which have no `dateTime`).
export const getEventTimeBounds = (start, end) => ({
  startsAt: start?.dateTime ? new Date(start.dateTime) : null,
  endsAt: end?.dateTime ? new Date(end.dateTime) : null,
});

const isValidDate = (date) => date instanceof Date && !Number.isNaN(date.getTime());

export const isEventOngoing = (startsAt, endsAt, now = new Date()) => {
  if (!isValidDate(startsAt) || !isValidDate(endsAt)) return false;
  return now > startsAt && now < endsAt;
};

export const getEventProgressPercent = (startsAt, endsAt, now = new Date()) => {
  if (!isValidDate(startsAt) || !isValidDate(endsAt)) return 0;
  const totalDuration = endsAt.getTime() - startsAt.getTime();
  if (totalDuration <= 0) return 0;
  const elapsed = now.getTime() - startsAt.getTime();
  return Math.min(100, Math.max(0, Math.round((elapsed / totalDuration) * 100)));
};

export const getRemainingMinutes = (endsAt, now = new Date()) => {
  if (!isValidDate(endsAt)) return 0;
  return Math.max(0, Math.round((endsAt.getTime() - now.getTime()) / 60000));
};

export const isEventFinished = (endsAt, now = new Date()) => {
  if (!isValidDate(endsAt)) return false;
  return now >= endsAt;
};

export const formatDurationShort = (totalMinutes) => {
  if (totalMinutes <= 0) return "0m";
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
};

// Calendar-day span (inclusive) between two instants, ignoring time-of-day —
// e.g. Jul 30 11pm -> Aug 2 1am is 4 days, not the ~3.1 that dividing the raw
// millisecond gap by 86400000 would give, and doing it this way instead of
// via UTC-day math sidesteps DST-transition drift.
export const getCalendarDaySpan = (startDateTime, endDateTime) => {
  const start = new Date(startDateTime);
  const end = new Date(endDateTime);
  const toDayNumber = (date) =>
    Math.floor(
      Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000,
    );
  return toDayNumber(end) - toDayNumber(start) + 1;
};

export const formatEventDateTime = (dateTime, timeFormat) => {
  const hourMode = timeFormat === "24" ? "24" : "12";
  const date = parseEventInstant(dateTime);

  if (!date) {
    return {
      fullDate: "",
      shortDate: "",
      time: "",
      hourMinute: "",
      period: null,
    };
  }

  const fullDate = new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "2-digit",
    year: "numeric",
  }).format(date);

  // Year-less variant for compact spots (card time range, inline detail row)
  // that disambiguate an overnight/multi-day event without the extra width
  // a full "MMM dd, yyyy" date would take.
  const shortDate = new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
  }).format(date);

  const { time, hourMinute, period } = formatTimeParts(date, hourMode);

  return {
    fullDate,
    shortDate,
    time,
    hourMinute,
    period,
  };
};

// "9:00 AM" rather than formatEventDateTime's "09:00 AM": 12-hour times drop
// the leading zero for compact lists; 24-hour times keep theirs ("09:00").
export const formatCompactTime = (dateTime, timeFormat) => {
  const { time, period } = formatEventDateTime(dateTime, timeFormat);
  return period ? time.replace(/^0(\d)/, "$1") : time;
};
