// Month arithmetic for the month cache. Every month is the calendar's own
// local month — the app renders in the browser's time zone, so that's where
// a month starts and ends (DST shifts included, since this is all done with
// local Date fields rather than fixed-length offsets).

const pad = (n) => String(n).padStart(2, "0");

// "2026-10" for October 2026. Overflowing months normalize (month 12 of
// 2026 is "2027-01"), so callers can do arithmetic on `month` freely.
export const monthKey = (year, month) => {
  const date = new Date(year, month, 1);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
};

export const parseMonthKey = (key) => {
  const [year, month] = key.split("-").map(Number);
  return { year, month: month - 1 };
};

export const addMonths = (key, offset) => {
  const { year, month } = parseMonthKey(key);
  return monthKey(year, month + offset);
};

// The month as a half-open [timeMin, timeMax) range: local midnight on the
// 1st up to (not including) local midnight on the 1st of the next month.
// Google's timeMax and Graph's endDateTime are both exclusive bounds, so an
// event starting exactly at the next month's first midnight belongs to that
// month alone.
export const monthRange = (key) => {
  const { year, month } = parseMonthKey(key);
  return {
    timeMin: new Date(year, month, 1).toISOString(),
    timeMax: new Date(year, month + 1, 1).toISOString(),
  };
};

// All-day dates ("2026-10-31") are calendar days, not instants — read them
// as local midnight rather than letting Date parse them as UTC.
const parseEventTime = (time) => {
  if (!time) return null;
  if (time.dateTime) return new Date(time.dateTime);
  if (time.date) {
    const [year, month, day] = time.date.split("-").map(Number);
    return new Date(year, month - 1, day);
  }
  return null;
};

// Every month an event is on screen in. Ends are exclusive (an all-day
// event's end date is the day after its last day, and a meeting ending at
// midnight doesn't spill into the next day), so the last month is the one
// holding the instant just before the end.
export const eventMonthKeys = (event) => {
  const start = parseEventTime(event?.start);
  if (!start || Number.isNaN(start.getTime())) return [];
  const rawEnd = parseEventTime(event?.end);
  const end =
    rawEnd && rawEnd.getTime() > start.getTime() ? new Date(rawEnd.getTime() - 1) : start;

  const keys = [];
  let key = monthKey(start.getFullYear(), start.getMonth());
  const last = monthKey(end.getFullYear(), end.getMonth());
  // Bounded, in case of a malformed multi-decade event.
  for (let i = 0; i < 120; i += 1) {
    keys.push(key);
    if (key === last) break;
    key = addMonths(key, 1);
  }
  return keys;
};
