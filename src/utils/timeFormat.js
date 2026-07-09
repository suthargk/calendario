import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";

import { TIME_FORMAT_STORAGE_KEY } from "../components/Setting/Appearance/TimeFormat";

dayjs.extend(utc);
dayjs.extend(timezone);

export const getSystemHourMode = () => {
  const options = new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).resolvedOptions();

  if (options.hourCycle) {
    return options.hourCycle === "h11" || options.hourCycle === "h12"
      ? "12"
      : "24";
  }

  const hasDayPeriod = new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  })
    .formatToParts(new Date())
    .some((part) => part.type === "dayPeriod");

  return hasDayPeriod ? "12" : "24";
};

export const getStoredTimeFormat = () => {
  const stored = localStorage.getItem(TIME_FORMAT_STORAGE_KEY);
  return stored === "24" || stored === "12" || stored === "system"
    ? stored
    : "system";
};

export const resolveHourMode = (timeFormat) =>
  timeFormat === "system" ? getSystemHourMode() : timeFormat;

const parseEventInstant = (dateTime, eventTimeZone) => {
  if (!dateTime) return null;

  if (eventTimeZone) {
    const zoned = dayjs.tz(dateTime, eventTimeZone);
    return zoned.isValid() ? zoned.toDate() : null;
  }

  const parsed = dayjs(dateTime);
  return parsed.isValid() ? parsed.toDate() : null;
};

const getTimeZoneLabel = (date) =>
  new Intl.DateTimeFormat(undefined, { timeZoneName: "short" })
    .formatToParts(date)
    .find((part) => part.type === "timeZoneName")?.value ?? "";

const formatTimeParts = (date, hourMode) => {
  const is24Hour = hourMode === "24";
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

export const formatEventDateTime = (dateTime, timeFormat, eventTimeZone) => {
  const hourMode = resolveHourMode(timeFormat);
  const date = parseEventInstant(dateTime, eventTimeZone);

  if (!date) {
    return {
      fullDate: "",
      time: "",
      hourMinute: "",
      period: null,
      timeZoneLabel: "",
    };
  }

  const fullDate = new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "2-digit",
    year: "numeric",
  }).format(date);

  const { time, hourMinute, period } = formatTimeParts(date, hourMode);

  return {
    fullDate,
    time,
    hourMinute,
    period,
    timeZoneLabel: getTimeZoneLabel(date),
  };
};
