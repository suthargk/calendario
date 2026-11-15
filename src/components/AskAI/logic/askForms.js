import dayjs from "dayjs";

import { createDefaultCustomRepeat, DAY_CODES, REPEAT_TYPES } from "../../../utils/eventRecurrence";
import { DATE_FORMAT, TIME_FORMAT, toDayjs } from "../../CreateEvent/createEventForm";
import { eventEnd, eventStart, isAllDayEvent } from "./askMatch";

// Turning a plan's EventDraft / Changes into the create-event sheet's own
// form (CreateEvent/createEventForm.js), so saving goes through the exact
// payload builders the sheet uses. Pure.

const DEFAULT_MINUTES = 60;
let idCounter = 0;
const nextId = () => {
  idCounter += 1;
  return `ask-${idCounter}`;
};

const escapeHtml = (value) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// The sheet's description is the rich-text editor's HTML.
export const notesToHtml = (text) =>
  text
    ? text
        .split(/\n{2,}/)
        .map((paragraph) => `<p>${escapeHtml(paragraph).replace(/\n/g, "<br>")}</p>`)
        .join("")
    : "";

export const isValidTimeZone = (zone) => {
  if (!zone) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
};

const dayIndexes = (codes) => codes.map((code) => DAY_CODES.indexOf(code)).filter((day) => day >= 0);

// A plan's Repeat as the form's { type, custom }. Presets when the rule is
// exactly one; otherwise a custom rule, marked touched so moving the start
// date doesn't rewrite its weekdays.
export const repeatToForm = (repeat, startDate) => {
  const base = { type: REPEAT_TYPES.NONE, custom: createDefaultCustomRepeat(startDate) };
  if (!repeat) return base;

  const start = dayjs(startDate);
  const plain = repeat.interval === 1 && !repeat.until && !repeat.count;
  const custom = {
    ...base.custom,
    interval: repeat.interval,
    ...(repeat.missing && { missingDate: repeat.missing }),
    ...(repeat.until
      ? { ends: "on", endsOn: repeat.until }
      : repeat.count
        ? { ends: "after", count: repeat.count }
        : { ends: "never" }),
  };
  const asCustom = (patch) => ({ type: REPEAT_TYPES.CUSTOM, customTouched: true, custom: { ...custom, ...patch } });

  switch (repeat.freq) {
    case "daily":
      return plain ? { ...base, type: REPEAT_TYPES.DAILY } : asCustom({ unit: "day" });
    case "weekdays":
      return plain ? { ...base, type: REPEAT_TYPES.WEEKDAYS } : asCustom({ unit: "week", weekdays: [1, 2, 3, 4, 5] });
    case "weekly": {
      const days = dayIndexes(repeat.days);
      const weekdays = days.length ? days : [start.day()];
      if (plain && weekdays.length === 1 && weekdays[0] === start.day()) return { ...base, type: REPEAT_TYPES.WEEKLY };
      return asCustom({ unit: "week", weekdays });
    }
    case "monthly":
      if (plain && repeat.monthly === "nth_weekday") return { ...base, type: REPEAT_TYPES.MONTHLY_NTH };
      if (plain && repeat.monthly === "last_weekday") return { ...base, type: REPEAT_TYPES.MONTHLY_LAST };
      return asCustom({ unit: "month", pattern: repeat.monthly === "date" ? "date" : "nthWeekday" });
    case "yearly":
      return plain ? { ...base, type: REPEAT_TYPES.YEARLY } : asCustom({ unit: "year", pattern: "date" });
    default:
      return base;
  }
};

// A weekly rule's first event is on one of its days: "gym Mon, Wed, Fri"
// asked on a Thursday starts on Friday.
export const firstRepeatDate = (date, repeat) => {
  const days = repeat && ["weekly", "weekdays"].includes(repeat.freq)
    ? repeat.freq === "weekdays"
      ? [1, 2, 3, 4, 5]
      : dayIndexes(repeat.days)
    : [];
  if (!days.length) return date;
  let day = dayjs(date);
  for (let i = 0; i < 7 && !days.includes(day.day()); i += 1) day = day.add(1, "day");
  return day.format(DATE_FORMAT);
};

const toReminders = (reminders) =>
  reminders === null || reminders === undefined
    ? null
    : reminders.map(({ minutes, method }) => ({ id: nextId(), minutes, method }));

// `base` is createInitialForm(...) for the chosen calendar; `guests` the
// draft's guests already resolved to { email, name?, optional }.
export const buildCreateForm = (draft, base, { guests = [] } = {}) => {
  const allDay = draft.allDay || (!draft.start && !draft.findTime);
  const startDate = firstRepeatDate(draft.date, draft.repeat);
  let times;
  if (allDay) {
    const endDate = draft.endDate && draft.endDate >= startDate ? draft.endDate : startDate;
    times = { startDate, startTime: base.startTime, endDate, endTime: base.endTime };
  } else {
    const startTime = draft.start || base.startTime;
    const start = toDayjs(startDate, startTime);
    let end = draft.end ? toDayjs(startDate, draft.end) : start.add(draft.duration || DEFAULT_MINUTES, "minute");
    // "10pm to 6am" ends the next morning.
    if (!end.isAfter(start)) end = end.add(1, "day");
    times = {
      startDate,
      startTime,
      endDate: end.format(DATE_FORMAT),
      endTime: end.format(TIME_FORMAT),
    };
  }

  return {
    ...base,
    title: draft.title,
    location: draft.location || "",
    description: notesToHtml(draft.notes),
    allDay,
    ...times,
    timeZone: isValidTimeZone(draft.timeZone) ? draft.timeZone : base.timeZone,
    repeat: repeatToForm(draft.repeat, startDate),
    addMeet: base.provider === "google" && draft.video === "meet",
    addTeamsMeeting: base.provider === "outlook" && (draft.video === "teams" || draft.video === "meet"),
    guests,
    reminders: toReminders(draft.reminders),
  };
};

// Gives a form a new start at `startDate`/`startTime`, keeping its length.
export const withFormStart = (form, startDate, startTime) => {
  if (form.allDay) {
    const span = dayjs(form.endDate).diff(dayjs(form.startDate), "day");
    return { ...form, startDate, endDate: dayjs(startDate).add(span, "day").format(DATE_FORMAT) };
  }
  const minutes = toDayjs(form.endDate, form.endTime).diff(toDayjs(form.startDate, form.startTime), "minute");
  const end = toDayjs(startDate, startTime).add(minutes > 0 ? minutes : DEFAULT_MINUTES, "minute");
  return { ...form, startDate, startTime, endDate: end.format(DATE_FORMAT), endTime: end.format(TIME_FORMAT) };
};

// New start and end for an event under `changes`, from the list's copy —
// used for the preview, for moves saved straight away, and for the edit
// form. `anchor` is the event an "after"/"before" change refers to.
// Returns { start, end, allDay } as dayjs (end exclusive for all-day).
export const computeNewTimes = (event, changes, { anchor = null } = {}) => {
  const allDay = changes.allDay ?? isAllDayEvent(event);
  let start = eventStart(event);
  let end = eventEnd(event);
  const length = Math.max(end.diff(start, "minute"), 15);

  if (allDay && !isAllDayEvent(event)) {
    // Timed → all day: the whole day it was on.
    start = start.startOf("day");
    end = start.add(1, "day");
  }

  if (anchor && changes.after) {
    start = eventEnd(anchor);
    end = start.add(length, "minute");
  } else if (anchor && changes.before) {
    end = eventStart(anchor);
    start = end.subtract(length, "minute");
  }

  if (changes.date) {
    const target = dayjs(changes.date);
    const shiftDays = target.startOf("day").diff(start.startOf("day"), "day");
    start = start.add(shiftDays, "day");
    end = end.add(shiftDays, "day");
  }
  if (changes.shiftDays) {
    start = start.add(changes.shiftDays, "day");
    end = end.add(changes.shiftDays, "day");
  }

  if (!allDay) {
    if (isAllDayEvent(event) && changes.allDay === false && !changes.time) {
      // All day → timed with no time named: 9 AM for an hour.
      start = start.startOf("day").hour(9);
      end = start.add(DEFAULT_MINUTES, "minute");
    }
    if (changes.time) {
      const [hours, minutes] = changes.time.split(":").map(Number);
      const currentLength = end.diff(start, "minute");
      start = start.hour(hours).minute(minutes).second(0);
      end = start.add(currentLength > 0 ? currentLength : DEFAULT_MINUTES, "minute");
    }
    if (changes.shift) {
      start = start.add(changes.shift, "minute");
      end = end.add(changes.shift, "minute");
    }
    if (changes.duration) end = start.add(changes.duration, "minute");
    if (changes.extend) end = end.add(changes.extend, "minute");
    if (changes.end) {
      const [hours, minutes] = changes.end.split(":").map(Number);
      end = start.hour(hours).minute(minutes).second(0);
      if (!end.isAfter(start)) end = end.add(1, "day");
    }
    if (!end.isAfter(start)) end = start.add(15, "minute");
  }

  return { start, end, allDay };
};

export const changesTouchTimes = (changes) =>
  Boolean(
    changes &&
      (changes.date ||
        changes.time ||
        changes.shift ||
        changes.shiftDays ||
        changes.end ||
        changes.duration ||
        changes.extend ||
        changes.after ||
        changes.before ||
        changes.allDay !== null),
  );

// Anything besides times and calendar: these need the edit form.
export const changesTouchForm = (changes) =>
  Boolean(
    changes &&
      (changes.title ||
        changes.location ||
        changes.locationMode === "clear" ||
        changes.notes ||
        changes.notesMode === "clear" ||
        changes.timeZone ||
        changes.addGuests.length ||
        changes.removeGuests.length ||
        changes.optionalGuests.length ||
        changes.video ||
        changes.reminders ||
        changes.repeat ||
        changes.allDay !== null),
  );

// Only times change: these can be saved like a drag on the timeline
// (saveEventTimes), with no need to load the whole event first.
export const isTimeOnlyChange = (changes) =>
  changesTouchTimes(changes) &&
  changes.allDay === null &&
  !changes.title &&
  !changes.timeZone &&
  !changes.location &&
  changes.locationMode !== "clear" &&
  !changes.notes &&
  changes.notesMode !== "clear" &&
  !changes.addGuests.length &&
  !changes.removeGuests.length &&
  !changes.optionalGuests.length &&
  !changes.video &&
  !changes.reminders &&
  !changes.repeat &&
  !changes.stopAfter &&
  !changes.calendar;

const guestMatches = (guest, who) => {
  const needle = who.toLowerCase();
  return guest.email.includes(needle) || (guest.name || "").toLowerCase().includes(needle);
};

const editText = (current, value, mode, joiner) => {
  if (mode === "clear") return "";
  if (!value) return current;
  if (mode === "append" && current) return `${current}${joiner}${value}`;
  return value;
};

// The edit sheet's form for an event (createFormFromEvent) with `changes`
// laid over it. `newTimes` from computeNewTimes; `addGuests` already
// resolved to { email, name?, optional }.
export const applyChangesToForm = (form, changes, { newTimes = null, addGuests = [] } = {}) => {
  let next = { ...form };

  if (changes.title) next.title = changes.title;
  next.location = editText(next.location, changes.location, changes.locationMode, ", ");
  if (changes.notes || changes.notesMode === "clear") {
    next.description =
      changes.notesMode === "clear"
        ? ""
        : changes.notesMode === "append" && next.description
          ? `${next.description}${notesToHtml(changes.notes)}`
          : notesToHtml(changes.notes);
  }
  if (isValidTimeZone(changes.timeZone)) next.timeZone = changes.timeZone;

  if (newTimes) {
    next.allDay = newTimes.allDay;
    if (newTimes.allDay) {
      next.startDate = newTimes.start.format(DATE_FORMAT);
      next.endDate = newTimes.end.subtract(1, "day").format(DATE_FORMAT);
      if (next.endDate < next.startDate) next.endDate = next.startDate;
    } else {
      next.startDate = newTimes.start.format(DATE_FORMAT);
      next.startTime = newTimes.start.format(TIME_FORMAT);
      next.endDate = newTimes.end.format(DATE_FORMAT);
      next.endTime = newTimes.end.format(TIME_FORMAT);
    }
  }

  if (changes.removeGuests.length) {
    next.guests = next.guests.filter((guest) => !changes.removeGuests.some((who) => guestMatches(guest, who)));
  }
  if (changes.optionalGuests.length) {
    next.guests = next.guests.map((guest) =>
      changes.optionalGuests.some((who) => guestMatches(guest, who)) ? { ...guest, optional: true } : guest,
    );
  }
  addGuests.forEach((guest) => {
    if (!next.guests.some(({ email }) => email === guest.email)) next.guests = [...next.guests, guest];
  });

  if (changes.video === "meet" && next.provider === "google") next.addMeet = true;
  if ((changes.video === "teams" || changes.video === "meet") && next.provider === "outlook") next.addTeamsMeeting = true;
  if (changes.video === "remove") {
    next.addMeet = false;
    next.addTeamsMeeting = false;
  }
  if (changes.reminders) next.reminders = toReminders(changes.reminders);
  if (changes.repeat) next.repeat = repeatToForm(changes.repeat, next.startDate);

  return next;
};
