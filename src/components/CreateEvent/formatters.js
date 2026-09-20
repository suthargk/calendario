import dayjs from "dayjs";

import { toDayjs } from "./createEventForm";

export const formatDate = (
  dateString,
  language,
  { withYear = true, withWeekday = true } = {},
) =>
  new Intl.DateTimeFormat(language, {
    ...(withWeekday && { weekday: "short" }),
    month: "short",
    day: "numeric",
    ...(withYear && { year: "numeric" }),
  }).format(dayjs(dateString).toDate());

export const formatTime = (timeString, language, timeFormat) =>
  new Intl.DateTimeFormat(language, {
    hour: "2-digit",
    minute: "2-digit",
    hour12: timeFormat !== "24",
  }).format(toDayjs("2000-01-01", timeString).toDate());

export const formatMinutesAsTime = (minutes, language, timeFormat) =>
  formatTime(
    dayjs("2000-01-01").add(minutes, "minute").format("HH:mm"),
    language,
    timeFormat,
  );

export const getZonePart = (timeZone, timeZoneName, language, date = new Date()) =>
  new Intl.DateTimeFormat(language, { timeZone, timeZoneName })
    .formatToParts(date)
    .find((part) => part.type === "timeZoneName")?.value;

// "India Standard Time", "Pacific Time" — the generic name, so it doesn't
// flip between "Pacific Standard Time" and "Pacific Daylight Time" with the
// season; zones with no generic name (UTC comes back as "GMT") use the full one.
export const getZoneName = (timeZone, language, date) => {
  const generic = getZonePart(timeZone, "longGeneric", language, date);
  return generic && !generic.startsWith("GMT")
    ? generic
    : getZonePart(timeZone, "long", language, date) || timeZone;
};

// "(GMT+05:30) India Standard Time"
export const formatTimeZone = (timeZone, language) => {
  const offset = getZonePart(timeZone, "longOffset", "en") || "GMT";

  return `(${offset === "GMT" ? "GMT+00:00" : offset}) ${getZoneName(timeZone, language)}`;
};

// "Client Call", "Standup" — quoted so an event title can't run into the
// sentence around it.
export const formatConflictTitles = (conflicts, t) =>
  conflicts.map((item) => `"${item.title || t("busy")}"`).join(", ");
