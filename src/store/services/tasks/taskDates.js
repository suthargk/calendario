import dayjs from "dayjs";
import timezone from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";

dayjs.extend(utc);
dayjs.extend(timezone);

// Date and time-zone conversions for task due dates and reminders. Both
// services treat a due date as a calendar date, but each writes it down in
// its own way, and getting it wrong shows the task a day early or late.

export const getLocalTimeZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
};

// Graph mostly answers in "UTC", but may name a zone the Windows way.
const WINDOWS_ZONES = {
  "UTC": "UTC",
  "Coordinated Universal Time": "UTC",
  "GMT Standard Time": "Europe/London",
  "Greenwich Standard Time": "Atlantic/Reykjavik",
  "W. Europe Standard Time": "Europe/Berlin",
  "Central Europe Standard Time": "Europe/Budapest",
  "Central European Standard Time": "Europe/Warsaw",
  "Romance Standard Time": "Europe/Paris",
  "E. Europe Standard Time": "Europe/Chisinau",
  "FLE Standard Time": "Europe/Kiev",
  "GTB Standard Time": "Europe/Bucharest",
  "Russian Standard Time": "Europe/Moscow",
  "Turkey Standard Time": "Europe/Istanbul",
  "Israel Standard Time": "Asia/Jerusalem",
  "Egypt Standard Time": "Africa/Cairo",
  "South Africa Standard Time": "Africa/Johannesburg",
  "Arabian Standard Time": "Asia/Dubai",
  "Arab Standard Time": "Asia/Riyadh",
  "Iran Standard Time": "Asia/Tehran",
  "Pakistan Standard Time": "Asia/Karachi",
  "India Standard Time": "Asia/Kolkata",
  "Sri Lanka Standard Time": "Asia/Colombo",
  "Nepal Standard Time": "Asia/Kathmandu",
  "Bangladesh Standard Time": "Asia/Dhaka",
  "SE Asia Standard Time": "Asia/Bangkok",
  "Singapore Standard Time": "Asia/Singapore",
  "China Standard Time": "Asia/Shanghai",
  "Taipei Standard Time": "Asia/Taipei",
  "Tokyo Standard Time": "Asia/Tokyo",
  "Korea Standard Time": "Asia/Seoul",
  "AUS Eastern Standard Time": "Australia/Sydney",
  "E. Australia Standard Time": "Australia/Brisbane",
  "W. Australia Standard Time": "Australia/Perth",
  "Cen. Australia Standard Time": "Australia/Adelaide",
  "New Zealand Standard Time": "Pacific/Auckland",
  "Line Islands Standard Time": "Pacific/Kiritimati",
  "Dateline Standard Time": "Etc/GMT+12",
  "Hawaiian Standard Time": "Pacific/Honolulu",
  "Alaskan Standard Time": "America/Anchorage",
  "Pacific Standard Time": "America/Los_Angeles",
  "Mountain Standard Time": "America/Denver",
  "US Mountain Standard Time": "America/Phoenix",
  "Central Standard Time": "America/Chicago",
  "Eastern Standard Time": "America/New_York",
  "Atlantic Standard Time": "America/Halifax",
  "Newfoundland Standard Time": "America/St_Johns",
  "SA Pacific Standard Time": "America/Bogota",
  "E. South America Standard Time": "America/Sao_Paulo",
  "Argentina Standard Time": "America/Buenos_Aires",
  "Central Standard Time (Mexico)": "America/Mexico_City",
};

const isValidZone = (zone) => {
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
};

export const toIanaZone = (zone) => {
  if (!zone || /^(utc|gmt|z)$/i.test(zone) || /microsoft\/utc$/i.test(zone)) return "UTC";
  if (WINDOWS_ZONES[zone]) return WINDOWS_ZONES[zone];
  return isValidZone(zone) ? zone : "UTC";
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}/;

// "2026-10-10T00:00:00.0000000" (Graph's 7-digit fractions, maybe a Z) →
// "2026-10-10T00:00:00".
const toWallTime = (dateTime) => {
  const match = /^(\d{4}-\d{2}-\d{2})(?:T(\d{2}:\d{2})(?::(\d{2}))?)?/.exec(dateTime || "");
  if (!match) return null;
  return `${match[1]}T${match[2] || "00:00"}:${match[3] || "00"}`;
};

// --- Google -----------------------------------------------------------------

// Google keeps `due` as midnight UTC of the date ("2026-10-10T00:00:00.000Z")
// and drops any time. The date part *is* the due date: converting it to local
// time would put it on Oct 9 anywhere west of Greenwich.
export const googleDueToDate = (due) =>
  typeof due === "string" && DATE_RE.test(due) ? due.slice(0, 10) : null;

export const dateToGoogleDue = (date) => (date ? `${date}T00:00:00.000Z` : null);

// --- Microsoft Graph -------------------------------------------------------

// A Graph dateTimeTimeZone ({ dateTime, timeZone }) as a dayjs instant.
export const graphDateTimeToInstant = (value) => {
  const wall = toWallTime(value?.dateTime);
  if (!wall) return null;
  const instant = dayjs.tz(wall, toIanaZone(value.timeZone));
  return instant.isValid() ? instant : null;
};

export const graphDateTimeToIso = (value) => graphDateTimeToInstant(value)?.toISOString() || null;

// To Do due dates come in two forms. Midnight in the zone they're given in
// (what we write, and what some clients send as midnight UTC) is the date
// as-is. Anything else is somebody's local midnight converted to UTC — To Do's
// own apps store a task due Oct 10 in Berlin as "2026-10-09T22:00:00" UTC —
// so it's turned back into a date in the viewer's zone.
export const graphDueToDate = (value, localZone = getLocalTimeZone()) => {
  const wall = toWallTime(value?.dateTime);
  if (!wall) return null;
  if (wall.endsWith("T00:00:00")) return wall.slice(0, 10);
  const instant = graphDateTimeToInstant(value);
  return instant ? instant.tz(localZone).format("YYYY-MM-DD") : wall.slice(0, 10);
};

// Written as midnight in the user's own zone, the way To Do's apps write
// them, so those apps show the same date.
export const dateToGraphDue = (date, localZone = getLocalTimeZone()) =>
  date ? { dateTime: `${date}T00:00:00.0000000`, timeZone: localZone } : null;

// An instant (ISO string) as a Graph dateTimeTimeZone in the user's zone.
export const isoToGraphDateTime = (iso, localZone = getLocalTimeZone()) =>
  iso
    ? {
        dateTime: `${dayjs(iso).tz(localZone).format("YYYY-MM-DDTHH:mm:ss")}.0000000`,
        timeZone: localZone,
      }
    : null;

// --- Shared ----------------------------------------------------------------

export const toIso = (value) => {
  if (!value) return null;
  const instant = dayjs(value);
  return instant.isValid() ? instant.toISOString() : null;
};

// Today as "YYYY-MM-DD" in the user's zone.
export const todayDate = (now = new Date()) => dayjs(now).format("YYYY-MM-DD");
