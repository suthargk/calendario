import dayjs from "dayjs";

import { freeWindows } from "../../AskAI/logic/askAnswers";

// "Share my free times": the free stretches inside working hours, worked out
// on the device from the events already loaded, and the text that goes on
// the clipboard. Pure, so Ask's answers and the Insights tab share it.

const ROUND_MINUTES = 15;

// Rounds up to the next quarter hour, so a list made at 10:07 starts at 10:15.
const roundUp = (time) => {
  const minutes = time.minute() % ROUND_MINUTES;
  const rounded = minutes ? time.add(ROUND_MINUTES - minutes, "minute") : time;
  return rounded.second(0).millisecond(0);
};

const isWeekend = (day) => day.day() === 0 || day.day() === 6;

// [{ date, windows: [{ start, end }] }] for each day from `from` to `to`
// (inclusive) that has a free stretch of at least `minMinutes`. Time that has
// already passed and (unless asked) weekends are left out.
export const freeTimesByDay = (
  events,
  { from, to, workingHours = { start: 9, end: 17 }, minMinutes = 30, now = dayjs(), includeWeekends = false },
) => {
  const days = [];
  for (let day = dayjs(from).startOf("day"); !day.isAfter(dayjs(to), "day"); day = day.add(1, "day")) {
    if (!includeWeekends && isWeekend(day)) continue;
    const dayEnd = day.hour(workingHours.end).minute(0);
    let dayStart = day.hour(workingHours.start).minute(0);
    if (!dayEnd.isAfter(now)) continue;
    if (dayStart.isBefore(now)) dayStart = roundUp(dayjs(now));
    const windows = freeWindows(events, dayStart, dayEnd).filter(
      (window) => window.end.diff(window.start, "minute") >= minMinutes,
    );
    if (windows.length) days.push({ date: day, windows });
  }
  return days;
};

const safeLocale = (locale) => {
  try {
    return Intl.DateTimeFormat.supportedLocalesOf(locale).length ? locale : "en";
  } catch {
    return "en";
  }
};

// "India Standard Time, GMT+5:30" — what a reader in another zone needs.
export const zoneLabel = (locale, date = new Date()) => {
  const part = (style) =>
    new Intl.DateTimeFormat(safeLocale(locale), { timeZoneName: style })
      .formatToParts(date)
      .find((item) => item.type === "timeZoneName")?.value;
  const long = part("long");
  let offset = null;
  try {
    offset = part("shortOffset");
  } catch {
    offset = null;
  }
  return [long, offset].filter(Boolean).filter((value, index, all) => all.indexOf(value) === index).join(", ");
};

export const formatTimeRange = (start, end, { locale = "en", timeFormat = "12" } = {}) => {
  const format = new Intl.DateTimeFormat(safeLocale(locale), {
    hour: "numeric",
    minute: "2-digit",
    hour12: timeFormat !== "24",
  });
  const a = dayjs(start).toDate();
  const b = dayjs(end).toDate();
  return typeof format.formatRange === "function" ? format.formatRange(a, b) : `${format.format(a)} – ${format.format(b)}`;
};

export const formatTime = (time, { locale = "en", timeFormat = "12" } = {}) =>
  new Intl.DateTimeFormat(safeLocale(locale), { hour: "numeric", minute: "2-digit", hour12: timeFormat !== "24" }).format(
    dayjs(time).toDate(),
  );

export const formatDay = (date, locale = "en") =>
  new Intl.DateTimeFormat(safeLocale(locale), { weekday: "short", month: "short", day: "numeric" }).format(
    dayjs(date).toDate(),
  );

// The clipboard text: an intro line naming the time zone, then one line a day.
// `intro` is the translated "Times that work for me ({zone}):".
export const formatFreeTimes = (days, { locale = "en", timeFormat = "12", intro = "Times that work for me ({zone}):" } = {}) => {
  if (!days.length) return "";
  const lines = days.map(
    ({ date, windows }) =>
      `• ${formatDay(date, locale)}: ${windows.map((window) => formatTimeRange(window.start, window.end, { locale, timeFormat })).join(", ")}`,
  );
  return [intro.replace("{zone}", zoneLabel(locale, dayjs(days[0].date).toDate())), ...lines].join("\n");
};
