import dayjs from "dayjs";

export const SLOT_STEP = 30;
const WINDOW_START = 8 * 60;
const WINDOW_END = 21 * 60;
const MIN_DURATION = 15;
const MAX_DURATION = 8 * 60;

export const overlapsAgenda = (agenda, from, to) =>
  agenda.find((item) => item.startMin < to && item.endMin > from);

// Where the form's event sits in its start day (minutes from that day's
// midnight in the form's zone), and how long it runs.
export const getEventPlacement = (form, interval) => {
  const dayStartMs = dayjs.tz(form.startDate, form.timeZone).startOf("day").valueOf();
  return {
    startMin: (interval.startMs - dayStartMs) / 60000,
    endMin: Math.min(1440, (interval.endMs - dayStartMs) / 60000),
    duration: Math.min(
      MAX_DURATION,
      Math.max(MIN_DURATION, Math.round((interval.endMs - interval.startMs) / 60000)),
    ),
  };
};

// Every half-hour slot inside working hours (from now onward when the day
// is today) that fits the event's length, each with the event it collides
// with, if any. Nearest the current start first.
export const getSlots = ({ agenda, form, placement }) => {
  const now = dayjs().tz(form.timeZone);
  const isToday = now.format("YYYY-MM-DD") === form.startDate;
  const earliest = isToday
    ? Math.max(
        WINDOW_START,
        Math.ceil((now.hour() * 60 + now.minute()) / SLOT_STEP) * SLOT_STEP,
      )
    : WINDOW_START;

  const slots = [];
  for (let start = earliest; start + placement.duration <= WINDOW_END; start += SLOT_STEP) {
    if (start === placement.startMin) continue;
    slots.push({
      start,
      end: start + placement.duration,
      conflict: overlapsAgenda(agenda, start, start + placement.duration) || null,
    });
  }

  return slots.sort(
    (a, b) =>
      Math.abs(a.start - placement.startMin) - Math.abs(b.start - placement.startMin),
  );
};

export const toClock = (minutes) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
