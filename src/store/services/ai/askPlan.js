// The Plan the model returns for one request, and the code that turns its
// raw JSON into a predictable shape. Everything here is pure: the model's
// output is untrusted, so every field is checked and anything unexpected is
// dropped rather than passed on. The shapes are described to the model in
// askPrompt.js; keep the two in step.
//
//   Plan   { steps: Step[], clarify: { question, options[] } | null, assumptions: string[] }
//   Step   { op, target, event, changes, scope, rsvp, task, answer, search,
//            date, tab, setting, calendar, note }

export const OPS = [
  "create_event",
  "edit_event",
  "move_event",
  "duplicate_event",
  "delete_event",
  "rsvp",
  "open_event",
  "join_meeting",
  "copy_link",
  "open_in_provider",
  "create_task",
  "edit_task",
  "complete_task",
  "reopen_task",
  "delete_task",
  "answer",
  "search",
  "go_to_date",
  "open_tab",
  "open_settings",
  "set_setting",
  "toggle_calendar",
  "sync",
  "undo",
  "unsupported",
];

export const TARGET_KINDS = ["event", "task", "pinned", "selection", "previous"];
export const TARGET_FILTERS = [
  "declined",
  "accepted",
  "tentative",
  "needs_reply",
  "mine",
  "invited",
  "video",
  "recurring",
  "all_day",
  "completed",
  "overdue",
];
export const WHICH = ["one", "all", "next", "last", "first"];
export const SCOPES = ["auto", "this", "following", "all"];
export const RSVPS = ["accepted", "declined", "tentative"];
export const ANSWER_KINDS = ["next", "free_at", "free_time", "availability", "count", "conflicts", "attendees", "due_tasks"];
export const TABS = ["meetings", "tasks", "insights", "holidays"];
export const SETTING_KEYS = [
  "theme",
  "accent",
  "language",
  "time_format",
  "show_clock",
  "timeline",
  "timeline_zoom",
  "timeline_days",
  "working_hours",
  "buffer",
  "color_by",
  "open_mode",
  "reminder_popups",
];
const WEEKDAY_CODES = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
const FREQS = ["daily", "weekly", "weekdays", "monthly", "yearly"];

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATETIME_RE = /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/;

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const text = (value, max = 500) =>
  typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null;
const oneOf = (value, options, fallback = null) => (options.includes(value) ? value : fallback);
const date = (value) => (typeof value === "string" && DATE_RE.test(value) ? value : null);
const time = (value) => {
  if (typeof value !== "string") return null;
  const padded = /^\d:\d{2}$/.test(value) ? `0${value}` : value;
  return TIME_RE.test(padded) ? padded : null;
};
const dateTime = (value) => (typeof value === "string" && DATETIME_RE.test(value) ? value : null);
const int = (value, { min = -100000, max = 100000 } = {}) => {
  const number = typeof value === "string" ? Number(value) : value;
  if (typeof number !== "number" || !Number.isFinite(number)) return null;
  return Math.max(min, Math.min(max, Math.round(number)));
};
const bool = (value) => (typeof value === "boolean" ? value : null);
const list = (value, map, max = 50) =>
  Array.isArray(value) ? value.map(map).filter((item) => item !== null).slice(0, max) : [];
const textList = (value) => list(value, (item) => text(item, 200));

const normalizeAnchor = (raw) => {
  if (!isObject(raw)) return null;
  const anchor = {
    words: text(raw.words, 200),
    date: date(raw.date),
    which: oneOf(raw.which, WHICH, "one"),
  };
  return anchor.words || anchor.date ? anchor : null;
};

export const normalizeTarget = (raw) => {
  if (!isObject(raw)) return null;
  return {
    kind: oneOf(raw.kind, TARGET_KINDS, "event"),
    words: text(raw.words, 200),
    date: date(raw.date),
    from: date(raw.from),
    to: date(raw.to),
    time: time(raw.time),
    attendee: text(raw.attendee, 200),
    organizer: text(raw.organizer, 200),
    calendar: text(raw.calendar, 100),
    filters: list(raw.filters, (item) => oneOf(item, TARGET_FILTERS)),
    which: oneOf(raw.which, WHICH, "one"),
  };
};

export const normalizeRepeat = (raw) => {
  if (!isObject(raw)) return null;
  const freq = oneOf(raw.freq, FREQS);
  if (!freq) return null;
  return {
    freq,
    interval: int(raw.interval, { min: 1, max: 999 }) || 1,
    days: list(raw.days, (day) => oneOf(typeof day === "string" ? day.toUpperCase() : day, WEEKDAY_CODES)),
    monthly: oneOf(raw.monthly, ["date", "nth_weekday", "last_weekday"], "date"),
    missing: oneOf(raw.missing, ["skip", "last"]),
    until: date(raw.until),
    count: int(raw.count, { min: 1, max: 999 }),
  };
};

const normalizeGuests = (value) =>
  list(value, (guest) => {
    if (typeof guest === "string") return text(guest, 200) ? { who: text(guest, 200), optional: false } : null;
    if (!isObject(guest) || !text(guest.who, 200)) return null;
    return { who: text(guest.who, 200), optional: guest.optional === true };
  });

// null = leave the calendar's default reminders; [] = no reminders.
const normalizeReminders = (value) => {
  if (!Array.isArray(value)) return null;
  return list(value, (item) => {
    const minutes = int(isObject(item) ? item.minutes : item, { min: 0, max: 40320 });
    if (minutes === null) return null;
    return { minutes, method: isObject(item) && item.method === "email" ? "email" : "popup" };
  }, 5);
};

const VIDEO = ["meet", "teams", "zoom"];

export const normalizeEventDraft = (raw) => {
  if (!isObject(raw)) return null;
  const findTime = isObject(raw.find_time)
    ? { from: time(raw.find_time.from), to: time(raw.find_time.to) }
    : null;
  return {
    title: text(raw.title, 300) || "",
    date: date(raw.date),
    start: time(raw.start),
    end: time(raw.end),
    duration: int(raw.duration, { min: 5, max: 60 * 24 * 14 }),
    allDay: raw.all_day === true,
    endDate: date(raw.end_date),
    timeZone: text(raw.time_zone, 80),
    repeat: normalizeRepeat(raw.repeat),
    calendar: text(raw.calendar, 100),
    guests: normalizeGuests(raw.guests),
    video: oneOf(raw.video, VIDEO),
    location: text(raw.location, 300),
    notes: text(raw.notes, 4000),
    reminders: normalizeReminders(raw.reminders),
    attach: raw.attach === true,
    findTime,
  };
};

export const normalizeChanges = (raw) => {
  if (!isObject(raw)) return null;
  return {
    title: text(raw.title, 300),
    date: date(raw.date),
    time: time(raw.time),
    shift: int(raw.shift, { min: -60 * 24 * 30, max: 60 * 24 * 30 }),
    shiftDays: int(raw.shift_days, { min: -366, max: 366 }),
    end: time(raw.end),
    duration: int(raw.duration, { min: 5, max: 60 * 24 * 14 }),
    extend: int(raw.extend, { min: -60 * 24, max: 60 * 24 }),
    after: normalizeAnchor(raw.after),
    before: normalizeAnchor(raw.before),
    allDay: bool(raw.all_day),
    timeZone: text(raw.time_zone, 80),
    location: text(raw.location, 300),
    locationMode: oneOf(raw.location_mode, ["set", "append", "clear"], "set"),
    notes: text(raw.notes, 4000),
    notesMode: oneOf(raw.notes_mode, ["set", "append", "clear"], "append"),
    addGuests: normalizeGuests(raw.add_guests),
    removeGuests: textList(raw.remove_guests),
    optionalGuests: textList(raw.optional_guests),
    video: oneOf(raw.video, ["meet", "teams", "zoom", "remove"]),
    reminders: normalizeReminders(raw.reminders),
    repeat: normalizeRepeat(raw.repeat),
    stopAfter: date(raw.stop_after),
    calendar: text(raw.calendar, 100),
    keepGuests: raw.keep_guests === true,
  };
};

export const normalizeTaskDraft = (raw) => {
  if (!isObject(raw)) return null;
  return {
    title: text(raw.title, 300),
    notes: text(raw.notes, 4000),
    notesMode: oneOf(raw.notes_mode, ["set", "append"], "set"),
    due: date(raw.due),
    clearDue: raw.due === "none",
    dueTime: time(raw.due_time),
    remindAt: dateTime(raw.remind_at),
    important: bool(raw.important),
    repeat: normalizeRepeat(raw.repeat),
    list: text(raw.list, 100),
    service: oneOf(raw.service, ["google", "microsoft"]),
    subtasks: textList(raw.subtasks),
    completeSubtasks: textList(raw.complete_subtasks),
    beforeEvent: normalizeAnchor(raw.before_event),
    unlink: raw.unlink === true,
  };
};

const normalizeAnswer = (raw) => {
  if (!isObject(raw)) return null;
  const kind = oneOf(raw.kind, ANSWER_KINDS);
  if (!kind) return null;
  return {
    kind,
    date: date(raw.date),
    time: time(raw.time),
    from: date(raw.from),
    to: date(raw.to),
    duration: int(raw.duration, { min: 5, max: 60 * 12 }),
  };
};

const normalizeSearch = (raw) => {
  if (!isObject(raw)) return null;
  return {
    text: text(raw.text, 200) || "",
    from: date(raw.from),
    to: date(raw.to),
    attendee: text(raw.attendee, 200),
  };
};

const normalizeSetting = (raw) => {
  if (!isObject(raw)) return null;
  const key = oneOf(raw.key, SETTING_KEYS);
  const value = typeof raw.value === "number" ? String(raw.value) : text(raw.value, 40);
  return key && value ? { key, value: value.toLowerCase() } : null;
};

const normalizeCalendarToggle = (raw) => {
  if (!isObject(raw) || !text(raw.hint, 100)) return null;
  return { hint: text(raw.hint, 100), visible: raw.visible !== false };
};

export const normalizeStep = (raw) => {
  if (!isObject(raw)) return null;
  const op = oneOf(raw.op, OPS);
  if (!op) return null;
  return {
    op,
    target: normalizeTarget(raw.target),
    event: normalizeEventDraft(raw.event),
    changes: normalizeChanges(raw.changes),
    scope: oneOf(raw.scope, SCOPES, "auto"),
    rsvp: oneOf(raw.rsvp, RSVPS),
    task: normalizeTaskDraft(raw.task),
    answer: normalizeAnswer(raw.answer),
    search: normalizeSearch(raw.search),
    date: date(raw.date),
    tab: oneOf(raw.tab, TABS),
    setting: normalizeSetting(raw.setting),
    calendar: normalizeCalendarToggle(raw.calendar),
    note: text(raw.note, 300),
  };
};

// Steps an op can't run without are dropped (a create with no date, an
// rsvp with no answer…), so the UI never has to guess.
const isUsable = (step) => {
  switch (step.op) {
    case "create_event":
      return Boolean(step.event?.date);
    case "create_task":
      return Boolean(step.task?.title);
    case "rsvp":
      return Boolean(step.rsvp);
    case "answer":
      return Boolean(step.answer);
    case "search":
      return Boolean(step.search);
    case "go_to_date":
      return Boolean(step.date);
    case "set_setting":
      return Boolean(step.setting);
    case "toggle_calendar":
      return Boolean(step.calendar);
    default:
      return true;
  }
};

export const MAX_STEPS = 10;

export const normalizePlan = (raw) => {
  const source = isObject(raw) ? raw : {};
  const clarify =
    isObject(source.clarify) && text(source.clarify.question)
      ? { question: text(source.clarify.question), options: textList(source.clarify.options).slice(0, 6) }
      : null;
  return {
    steps: list(source.steps, normalizeStep, MAX_STEPS).filter(isUsable),
    clarify,
    assumptions: textList(source.assumptions).slice(0, 4),
  };
};

// The model is asked for bare JSON; tolerate a ```json fence or a sentence
// around it. Returns null when there's no JSON object to read.
export const parseModelJson = (raw) => {
  if (typeof raw !== "string") return null;
  const unfenced = raw.replace(/```(?:json)?/gi, "");
  const start = unfenced.indexOf("{");
  const end = unfenced.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    const parsed = JSON.parse(unfenced.slice(start, end + 1));
    return isObject(parsed) ? parsed : null;
  } catch {
    return null;
  }
};
