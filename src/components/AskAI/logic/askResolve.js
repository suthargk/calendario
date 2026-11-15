import dayjs from "dayjs";

import { hasPeopleAccess, searchPeople } from "../../../store/services";
import { normalizeRule } from "../../../store/services/tasks/taskRecurrence";
import { DAY_CODES } from "../../../utils/eventRecurrence";
import { findCalendarAccount, getDefaultCalendarState } from "../../CreateEvent/calendarAccounts";
import { createInitialForm } from "../../CreateEvent/createEventForm";
import { createTaskForm, formFromTask, formToDraft, pickTarget } from "../../Tasks/sheet/taskForm";
import { freeTimesByDay } from "../../Insights/logic/availability";
import { fetchGuestBusy } from "../../../store/services/guestFreeBusy";
import { answerConflicts, answerDay, answerFreeAt, answerNext, buildSearchQuery, findConflicts, findSlots } from "./askAnswers";
import { buildCreateForm, changesTouchTimes, computeNewTimes, withFormStart } from "./askForms";
import { eventEnd, eventKey, eventStart, isAllDayEvent, isInvitation, otherGuests } from "./askMatch";
import { checkEventAction, resolveScope, strictestTier } from "./askRules";
import { findAnchor, findEvents, findTasks, loadDay, loadEvents } from "./askTargets";

// Turning each step of a plan into an "item" the sheet can show and run:
// the events or tasks it's about (found on the device), whether each may be
// changed, what would change, and how careful the review must be.
//
// item: { id, op, step, status, tier, ... } with status
//   "ready"   — can run as shown (after the user's button, or at once for tier "run")
//   "pick"    — the user must choose (an event, a slot, a calendar)
//   "none"    — nothing matched
//   "blocked" — not possible; `reason` says why
//   "answer"  — an answer to show, nothing to run
//   "clarify" — the model asked a question

const JOIN_SOON_MINUTES = 10;
let itemCounter = 0;
const newItem = (step, fields) => {
  itemCounter += 1;
  return { id: `item-${itemCounter}`, op: step.op, step, tier: "review", status: "ready", notes: [], ...fields };
};

const words = (value) =>
  String(value || "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}@.]+/u)
    .filter(Boolean);

// --- Calendars ---------------------------------------------------------------

// The calendar a hint ("work", "outlook", "family", an email) means, among
// the calendars an event can be created on. { choice } or { options } when
// several match equally, or { choice: default, missed: true }.
export const pickCalendar = (calendarAccounts, hint, preferred, { withinAccount = null } = {}) => {
  const accounts = withinAccount ? [withinAccount] : calendarAccounts;
  const fallback = () => {
    const state = getDefaultCalendarState(calendarAccounts, preferred);
    const account = findCalendarAccount(calendarAccounts, state.provider, state.accountId);
    return account
      ? { account, calendar: account.writableCalendars.find(({ id }) => id === state.calendarId) || account.writableCalendars[0] }
      : null;
  };
  if (!hint) return { choice: fallback() };

  const query = words(hint);
  const scored = [];
  accounts.forEach((account) => {
    account.writableCalendars
      .filter((calendar) => !account.enabledIds.length || account.enabledIds.includes(calendar.id) || calendar.primary)
      .forEach((calendar) => {
        const haystack = [
          ...words(calendar.summary),
          ...words(account.email),
          account.provider,
          ...(account.provider === "outlook" ? ["microsoft", "office"] : []),
          ...(calendar.primary ? ["primary", "main", "my"] : []),
        ];
        const score = query.filter((word) => haystack.some((item) => item === word || item.startsWith(word))).length;
        if (score) scored.push({ account, calendar, score: score + (calendar.primary ? 0.1 : 0) });
      });
  });
  if (!scored.length) return { choice: fallback(), missed: true };
  scored.sort((a, b) => b.score - a.score);
  const top = scored.filter(({ score }) => Math.floor(score) === Math.floor(scored[0].score));
  if (top.length > 1 && !top.some(({ calendar }) => calendar.primary)) {
    return { options: top.slice(0, 4).map(({ account, calendar }) => ({ account, calendar })) };
  }
  return { choice: { account: scored[0].account, calendar: scored[0].calendar } };
};

// --- People ------------------------------------------------------------------

const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

// Guests by name → emails: from people on already-loaded events, then the
// user's Google contacts when Calendario may read them. A name with no match
// (or several) stays unresolved and the card asks for the email.
export const resolveGuests = async (guests, contacts) => {
  const resolved = [];
  const unresolved = [];
  for (const guest of guests) {
    if (isEmail(guest.who)) {
      resolved.push({ email: guest.who.toLowerCase(), optional: guest.optional });
      continue;
    }
    const needle = guest.who.toLowerCase();
    let matches = contacts.filter(
      (contact) => (contact.name || "").toLowerCase().includes(needle) || contact.email.split("@")[0].includes(needle),
    );
    if (!matches.length && (await hasPeopleAccess().catch(() => false))) {
      const { results } = await searchPeople(guest.who).catch(() => ({ results: [] }));
      matches = (results || []).filter((person) => person.email);
    }
    const unique = [...new Map(matches.map((match) => [match.email.toLowerCase(), match])).values()];
    if (unique.length === 1) {
      resolved.push({
        email: unique[0].email.toLowerCase(),
        ...(unique[0].name && { name: unique[0].name }),
        optional: guest.optional,
      });
    } else {
      unresolved.push({ who: guest.who, optional: guest.optional, options: unique.slice(0, 3) });
    }
  }
  return { resolved, unresolved };
};

// People on the events already in the list, most frequent first.
export const contactsFromEvents = (events) => {
  const counts = new Map();
  events.forEach((event) =>
    (event.attendees || []).forEach((attendee) => {
      if (!attendee.email || attendee.self || attendee.resource) return;
      const email = attendee.email.toLowerCase();
      const entry = counts.get(email) || { email, name: attendee.displayName || "", count: 0 };
      entry.count += 1;
      if (!entry.name && attendee.displayName) entry.name = attendee.displayName;
      counts.set(email, entry);
    }),
  );
  return [...counts.values()].sort((a, b) => b.count - a.count);
};

// --- Create ------------------------------------------------------------------

const selectedDateOf = (date) => {
  const day = dayjs(date);
  return { year: day.year(), month: day.month(), date: day.date() };
};

const resolveCreate = async (step, ctx) => {
  const draft = step.event;
  const calendarPick = pickCalendar(ctx.calendarAccounts, draft.calendar, ctx.preferredCalendar);
  if (calendarPick.options) {
    return newItem(step, { status: "pick", pickKind: "calendar", calendarOptions: calendarPick.options, draft });
  }
  const { account, calendar } = calendarPick.choice || {};
  if (!account) return newItem(step, { status: "blocked", reason: "askNoCalendarAccount" });
  return buildCreateItem(step, ctx, { account, calendar, calendarMissed: calendarPick.missed });
};

export const buildCreateItem = async (step, ctx, { account, calendar, calendarMissed = false }) => {
  const draft = step.event;
  const base = createInitialForm({
    selectedDate: selectedDateOf(draft.date),
    provider: account.provider,
    accountId: account.accountId,
    calendarId: calendar?.id ?? null,
  });
  const { resolved, unresolved } = await resolveGuests(draft.guests, ctx.contacts);
  let form = buildCreateForm(draft, base, { guests: resolved });
  const notes = [];
  if (calendarMissed) notes.push({ tone: "warn", key: "askCalendarNotFound", values: { name: draft.calendar } });
  if (draft.video === "zoom") notes.push({ tone: "warn", key: "askZoomNotSupported" });
  if (draft.video === "meet" && account.provider === "outlook") notes.push({ tone: "info", key: "askTeamsInstead" });
  if (draft.video === "teams" && account.provider === "google") notes.push({ tone: "info", key: "askTeamsNeedsOutlook" });
  if (account.provider === "outlook" && (form.reminders || []).length > 1) {
    const earliest = form.reminders.reduce((a, b) => (b.minutes > a.minutes ? b : a));
    form = { ...form, reminders: [earliest] };
    notes.push({ tone: "warn", key: "askOutlookOneReminder" });
  }
  if (draft.attach) notes.push({ tone: "info", key: "askAttachInSheet" });
  if (dayjs(form.startDate).isBefore(dayjs(ctx.now), "day")) notes.push({ tone: "warn", key: "askInThePast" });

  const dayEvents = await loadDay(form.startDate).catch(() => []);
  let slots = null;
  let guestsChecked = false;
  if (draft.findTime) {
    // Guests' busy times count too, where their calendars can be read.
    const guestEvents = await loadGuestBusy(form, account, notes);
    guestsChecked = guestEvents !== null;
    slots = findSlots([...dayEvents, ...(guestEvents || [])], form.startDate, {
      from: draft.findTime.from,
      to: draft.findTime.to,
      duration: draft.duration || 60,
      workingHours: ctx.workingHours,
      now: ctx.now,
    });
  }
  const conflicts = form.allDay
    ? []
    : findConflicts(dayEvents, dayjs(`${form.startDate}T${form.startTime}`), dayjs(`${form.endDate}T${form.endTime}`));

  const hasGuests = form.guests.length + unresolved.length > 0;
  return newItem(step, {
    status: slots ? "pick" : unresolved.length ? "pick" : "ready",
    pickKind: slots ? "slot" : unresolved.length ? "guests" : null,
    tier: hasGuests ? "confirm" : "review",
    form,
    account,
    calendar,
    unresolvedGuests: unresolved,
    slots,
    guestsChecked,
    conflicts,
    dayEvents,
    notes,
  });
};

// The guests' busy times on the form's day, as events findSlots can count,
// with a note saying whose calendars were and weren't checked. null when
// there are no guests or none could be checked.
const loadGuestBusy = async (form, account, notes) => {
  const self = (account.email || "").toLowerCase();
  const guests = form.guests.filter((guest) => guest.email && guest.email.toLowerCase() !== self);
  if (!guests.length) return null;
  const dayStart = dayjs(form.startDate).startOf("day");
  let people;
  try {
    people = await fetchGuestBusy({
      provider: account.provider,
      accountId: account.accountId,
      emails: guests.map((guest) => guest.email),
      timeMin: dayStart.valueOf(),
      timeMax: dayStart.add(1, "day").valueOf(),
    });
  } catch {
    return null;
  }
  const nameOf = (email) => guests.find((guest) => guest.email.toLowerCase() === email.toLowerCase())?.name || email;
  const checked = people.filter((person) => person.available);
  const missing = people.filter((person) => !person.available);
  if (checked.length) notes.push({ tone: "info", key: "askGuestsChecked", values: { names: checked.map((person) => nameOf(person.email)).join(", ") } });
  if (missing.length) notes.push({ tone: "plain", key: "guestBusyUnavailable", values: { names: missing.map((person) => nameOf(person.email)).join(", ") } });
  if (!checked.length) return null;
  return checked.flatMap((person) =>
    person.busy.map((span, index) => ({
      id: `guest:${person.email}:${index}`,
      status: "confirmed",
      start: { dateTime: new Date(span.startMs).toISOString() },
      end: { dateTime: new Date(span.endMs).toISOString() },
    })),
  );
};

// A slot or guest email chosen on the card.
export const applySlot = (item, slot) => {
  const form = withFormStart(item.form, slot.start.format("YYYY-MM-DD"), slot.start.format("HH:mm"));
  const end = dayjs(`${form.endDate}T${form.endTime}`);
  return {
    ...item,
    form,
    slot,
    status: item.unresolvedGuests.length ? "pick" : "ready",
    pickKind: item.unresolvedGuests.length ? "guests" : null,
    conflicts: findConflicts(item.dayEvents || [], slot.start, end),
  };
};

export const applyGuestEmail = (item, who, email) => {
  const guest = item.unresolvedGuests.find((entry) => entry.who === who);
  const unresolvedGuests = item.unresolvedGuests.filter((entry) => entry.who !== who);
  const guests = email ? [...item.form.guests, { email: email.toLowerCase(), optional: guest?.optional || false }] : item.form.guests;
  const waitingForSlot = item.slots && !item.slot;
  return {
    ...item,
    form: { ...item.form, guests },
    unresolvedGuests,
    status: waitingForSlot || unresolvedGuests.length ? "pick" : "ready",
    pickKind: waitingForSlot ? "slot" : unresolvedGuests.length ? "guests" : null,
  };
};

// --- Event targets -----------------------------------------------------------

const EVENT_OPS = new Set([
  "edit_event",
  "move_event",
  "duplicate_event",
  "delete_event",
  "rsvp",
  "open_event",
  "join_meeting",
  "copy_link",
  "open_in_provider",
]);

const defaultTarget = (step) => {
  if (step.target) return step.target;
  // "join my next call" with nothing else said.
  if (step.op === "join_meeting") {
    return { kind: "event", words: null, date: null, from: null, to: null, time: null, attendee: null, organizer: null, calendar: null, filters: ["video"], which: "next" };
  }
  return { kind: "pinned", words: null, date: null, from: null, to: null, time: null, attendee: null, organizer: null, calendar: null, filters: [], which: "one" };
};

// What one event row of an item shows: may it be done, and what changes.
const buildRow = async (step, event, ctx, extra = {}) => {
  const changes = step.changes;
  let destination = null;
  let check;
  if ((step.op === "edit_event" || step.op === "move_event") && changes?.calendar) {
    const account = findCalendarAccount(ctx.calendarAccounts, event.provider, event.accountId);
    const pick = account ? pickCalendar(ctx.calendarAccounts, changes.calendar, null, { withinAccount: account }) : null;
    destination = pick?.choice && !pick.missed && pick.choice.calendar?.id !== event.calendarId ? pick.choice.calendar : null;
    check = checkEventAction(step.op, event, ctx.calendarAccounts, { moveCalendar: Boolean(destination) });
    if (check.ok && !destination) check = { ok: false, reason: "askCalendarNotFoundShort" };
  } else {
    check = checkEventAction(step.op, event, ctx.calendarAccounts);
  }
  if (check.ok && changes?.repeat && event.recurringEventId) check = { ok: false, reason: "askWhyRepeatRule" };
  if (check.ok && changes?.stopAfter && !event.recurringEventId) check = { ok: false, reason: "askWhyNotRepeating" };

  let newTimes = null;
  let anchor = null;
  let conflicts = [];
  if (check.ok && changes && changesTouchTimes(changes) && step.op !== "delete_event") {
    if (changes.after || changes.before) {
      anchor = await findAnchor(changes.after || changes.before, { now: ctx.now, exclude: event });
      if (!anchor) check = { ok: false, reason: "askAnchorNotFound" };
    }
    if (check.ok) {
      newTimes = computeNewTimes(event, changes, { anchor });
      if (!newTimes.allDay) {
        const day = await loadDay(newTimes.start).catch(() => []);
        conflicts = findConflicts(day, newTimes.start, newTimes.end, `${event.accountId}:${event.id}`);
      }
    }
  }

  return {
    key: eventKey(event),
    event,
    ok: check.ok,
    reason: check.reason || null,
    asGuest: Boolean(check.asGuest),
    // Someone else's event in a delete: suggested as a decline, unticked.
    selected: check.ok && !check.asGuest,
    newTimes,
    anchor,
    destination,
    conflicts,
    ...extra,
  };
};

const tierForRows = (step, rows, scope) => {
  if (["open_event", "copy_link", "open_in_provider"].includes(step.op)) return "run";
  if (step.op === "join_meeting") {
    const start = rows[0] ? eventStart(rows[0].event) : null;
    return start && start.diff(dayjs(), "minute") <= JOIN_SOON_MINUTES ? "run" : "review";
  }
  const selected = rows.filter((row) => row.ok);
  if (step.op === "delete_event" || selected.length > 1) return "confirm";
  if (scope && scope.value !== "this" && rows.some((row) => row.event.recurringEventId)) return "confirm";
  if (step.changes?.stopAfter || step.changes?.keepGuests) return "confirm";
  if (step.op === "duplicate_event" || step.op === "rsvp") return "review";
  const emails = rows.some((row) => otherGuests(row.event).length && (row.newTimes || step.changes?.addGuests?.length || step.changes?.removeGuests?.length));
  return emails ? "confirm" : "review";
};

export const buildEventRowsItem = async (step, ctx, events, { mode, capped = false } = {}) => {
  const rows = await Promise.all(events.map((event) => buildRow(step, event, ctx)));
  const recurring = rows.find((row) => row.ok && row.event.recurringEventId);
  let scope = null;
  if (recurring && ["edit_event", "move_event", "delete_event", "rsvp"].includes(step.op)) {
    const resolved = resolveScope(step.op === "rsvp" ? "edit_event" : step.op, recurring.event, step.scope);
    scope = { value: resolved.scope, options: resolved.options, ask: resolved.ask, followingUnsupported: Boolean(resolved.followingUnsupported) };
  }
  let addGuests = [];
  let unresolvedGuests = [];
  if (step.changes?.addGuests?.length) {
    ({ resolved: addGuests, unresolved: unresolvedGuests } = await resolveGuests(step.changes.addGuests, ctx.contacts));
  }
  const usable = rows.filter((row) => row.ok);
  return newItem(step, {
    status: !usable.length ? "blocked" : unresolvedGuests.length ? "pick" : "ready",
    pickKind: unresolvedGuests.length ? "guests" : null,
    reason: usable.length ? null : rows[0]?.reason || "askNothingMatched",
    mode,
    capped,
    rows,
    scope,
    addGuests,
    unresolvedGuests,
    tier: tierForRows(step, rows, scope),
  });
};

const resolveEventOp = async (step, ctx) => {
  if ((step.op === "edit_event" || step.op === "move_event") && !step.changes) {
    return newItem(step, { status: "blocked", reason: "askNothingToChange" });
  }
  const target = defaultTarget(step);
  const choice = await findEvents(target, ctx);
  if (choice.mode === "none") {
    return newItem(step, { status: "none", target, nearby: choice.nearby || [] });
  }
  if (choice.mode === "pick") {
    return newItem(step, { status: "pick", pickKind: "event", candidates: choice.items, more: choice.more || 0, target });
  }
  return buildEventRowsItem(step, ctx, choice.items, { mode: choice.mode, capped: choice.capped });
};

// --- Tasks -------------------------------------------------------------------

const DAY_INDEX = Object.fromEntries(DAY_CODES.map((code, index) => [code, index]));

export const repeatToTaskRule = (repeat) => {
  if (!repeat) return null;
  const unit = { daily: "day", weekly: "week", weekdays: "week", monthly: "month", yearly: "year" }[repeat.freq];
  return normalizeRule({
    unit,
    interval: repeat.interval,
    weekdays: repeat.freq === "weekdays" ? [1, 2, 3, 4, 5] : repeat.days.map((code) => DAY_INDEX[code]),
    pattern: repeat.monthly === "nth_weekday" ? "nthWeekday" : repeat.monthly === "last_weekday" ? "lastWeekday" : "date",
  });
};

const formatTime = (hhmm) => dayjs(`2000-01-01T${hhmm}`).format("h:mm A");

const pickTaskTarget = (targets, draft, preferred) => {
  let pool = draft.service ? targets.filter((target) => target.provider === draft.service) : targets;
  if (!pool.length) pool = targets;
  if (draft.list) {
    const query = words(draft.list);
    for (const target of pool) {
      const list = target.lists.find((entry) => query.every((word) => words(entry.title).some((item) => item.startsWith(word))));
      if (list) return { target, listId: list.id, listName: list.title };
    }
  }
  const picked = pickTarget(pool, preferred);
  const listName = picked.target?.lists.find((list) => list.id === picked.listId)?.title || "";
  return { ...picked, listName, listMissed: Boolean(draft.list) };
};

// A TaskDraft over a task sheet form: what each service can keep, and notes
// for what it can't.
const applyTaskDraft = (form, draft, notes) => {
  const next = { ...form };
  const microsoft = form.provider === "microsoft";
  if (draft.title) next.title = draft.title;
  if (draft.notes) next.notes = draft.notesMode === "append" && next.notes ? `${next.notes}\n${draft.notes}` : draft.notes;
  if (draft.due) next.dueDate = draft.due;
  if (draft.clearDue) next.dueDate = null;
  if (draft.dueTime && next.dueDate) {
    if (microsoft) {
      next.reminder = dayjs(`${next.dueDate}T${draft.dueTime}`).toISOString();
      notes.push({ tone: "info", key: "askTaskTimeAsReminder", values: { time: formatTime(draft.dueTime) } });
    } else {
      const line = `Due by ${formatTime(draft.dueTime)}`;
      next.notes = next.notes ? `${next.notes}\n${line}` : line;
      notes.push({ tone: "warn", key: "askTaskTimeInNotes", values: { time: formatTime(draft.dueTime) } });
    }
  }
  if (draft.remindAt) {
    if (microsoft) next.reminder = dayjs(draft.remindAt).toISOString();
    else {
      next.dueDate = draft.remindAt.slice(0, 10);
      notes.push({ tone: "warn", key: "askTaskReminderAsDue" });
    }
  }
  if (draft.important !== null) {
    if (microsoft) next.important = draft.important;
    else if (draft.important) notes.push({ tone: "warn", key: "askTaskNoImportance" });
  }
  if (draft.repeat) {
    next.recurrence = repeatToTaskRule(draft.repeat);
    if (!next.dueDate) next.dueDate = dayjs().format("YYYY-MM-DD");
    if (!microsoft) notes.push({ tone: "info", key: "askTaskGoogleRepeat" });
  }
  if (draft.subtasks.length) {
    next.subtasks = [...(next.subtasks || []), ...draft.subtasks.map((title) => ({ title, completed: false }))];
  }
  if (draft.completeSubtasks.length) {
    next.subtasks = (next.subtasks || []).map((subtask) =>
      draft.completeSubtasks.some((query) => words(query).every((word) => words(subtask.title).some((item) => item.startsWith(word))))
        ? { ...subtask, completed: true }
        : subtask,
    );
  }
  return next;
};

const resolveCreateTask = async (step, ctx) => {
  if (!ctx.taskTargets.length) return newItem(step, { status: "blocked", reason: "askTasksNotConnected", pickKind: null });
  const draft = step.task;
  const { target, listId, listName, listMissed } = pickTaskTarget(ctx.taskTargets, draft, ctx.preferredTaskTarget);
  const today = dayjs().format("YYYY-MM-DD");
  const notes = [];
  if (listMissed) notes.push({ tone: "warn", key: "askTaskListNotFound", values: { name: draft.list } });
  const base = { ...createTaskForm({ targets: [target], preferred: { accountKey: target.key, listId }, selectedDate: null, today }), dueDate: null };
  const form = applyTaskDraft(base, draft, notes);
  let linkEvent = null;
  if (draft.beforeEvent) {
    linkEvent = await findAnchor(draft.beforeEvent, { now: ctx.now });
    if (linkEvent && !form.dueDate) form.dueDate = eventStart(linkEvent).format("YYYY-MM-DD");
    if (!linkEvent) notes.push({ tone: "warn", key: "askAnchorNotFound" });
  }
  return newItem(step, { status: "ready", form, listName, target, linkEvent, notes, tier: "review" });
};

const resolveTaskOp = async (step, ctx) => {
  const target = step.target || { kind: "task", words: step.task?.title || null, date: null, filters: [], which: "one" };
  if (target.kind === "previous" && ctx.previousTasks.length) {
    return taskItem(step, ctx, ctx.previousTasks);
  }
  const choice = findTasks({ ...target, filters: target.filters || [] });
  if (choice.mode === "none") return newItem(step, { status: "none", target });
  if (choice.mode === "pick") return newItem(step, { status: "pick", pickKind: "task", taskCandidates: choice.items, target });
  return taskItem(step, ctx, choice.items);
};

export const taskItem = async (step, ctx, tasks) => {
  const notes = [];
  let linkEvent;
  let draft = null;
  if (step.op === "edit_task" && step.task) {
    const form = applyTaskDraft(formFromTask(tasks[0]), { ...step.task, title: step.task.title }, notes);
    if (step.task.list) {
      const query = words(step.task.list);
      const list = (ctx.taskTargets.find((entry) => entry.accountId === tasks[0].accountId && entry.provider === tasks[0].provider)?.lists || []).find(
        (entry) => query.every((word) => words(entry.title).some((item) => item.startsWith(word))),
      );
      if (list) form.listId = list.id;
      else notes.push({ tone: "warn", key: "askTaskListNotFound", values: { name: step.task.list } });
    }
    draft = formToDraft(form);
    if (step.task.beforeEvent) linkEvent = (await findAnchor(step.task.beforeEvent, { now: ctx.now })) || undefined;
    if (step.task.unlink) linkEvent = null;
  }
  return newItem(step, {
    status: "ready",
    taskRows: tasks.map((task) => ({ task, selected: true })),
    draft,
    linkEvent,
    notes,
    tier: step.op === "delete_task" || tasks.length > 1 ? "confirm" : "review",
  });
};

// --- Answers -----------------------------------------------------------------

const resolveAnswer = async (step, ctx) => {
  const { kind } = step.answer;
  const date = step.answer.date || dayjs(ctx.now).format("YYYY-MM-DD");
  if (kind === "next") {
    const target = step.target;
    if (target && (target.words || target.attendee)) {
      const choice = await findEvents({ ...target, which: "next" }, ctx);
      const event = choice.items[0] || null;
      return newItem(step, { status: "answer", tier: "run", answer: { kind, event, startsInMinutes: event ? Math.max(0, eventStart(event).diff(ctx.now, "minute")) : null, later: [] } });
    }
    const events = await loadEvents(dayjs(ctx.now).startOf("day"), dayjs(ctx.now).add(14, "day").endOf("day"));
    return newItem(step, { status: "answer", tier: "run", answer: { kind, ...answerNext(events, ctx.now) } });
  }
  if (kind === "free_at") {
    const events = await loadDay(date);
    const time = step.answer.time || dayjs(ctx.now).format("HH:mm");
    return newItem(step, { status: "answer", tier: "run", answer: { kind, date, ...answerFreeAt(events, date, time, { duration: step.answer.duration || 30, workingHours: ctx.workingHours }) } });
  }
  if (kind === "free_time" || kind === "count") {
    const events = await loadDay(date);
    // Every free stretch that day, for "Copy free times".
    const free = freeTimesByDay(events, { from: date, to: date, workingHours: ctx.workingHours, minMinutes: 15, now: ctx.now, includeWeekends: true });
    return newItem(step, { status: "answer", tier: "run", answer: { kind, date, free, ...answerDay(events, date, { workingHours: ctx.workingHours }) } });
  }
  if (kind === "availability") {
    const from = dayjs(step.answer.from || date).startOf("day");
    const to = dayjs(step.answer.to || from.add(6, "day")).endOf("day");
    const duration = step.answer.duration || 30;
    // Weekends only when the range is all weekend ("this weekend").
    const allWeekend = [...Array(to.diff(from, "day") + 1).keys()].every((offset) => [0, 6].includes(from.add(offset, "day").day()));
    const free = freeTimesByDay(await loadEvents(from, to), { from, to, workingHours: ctx.workingHours, minMinutes: duration, now: ctx.now, includeWeekends: allWeekend });
    return newItem(step, { status: "answer", tier: "run", answer: { kind, from: from.format("YYYY-MM-DD"), to: to.format("YYYY-MM-DD"), duration, free } });
  }
  if (kind === "conflicts") {
    const from = dayjs(step.answer.from || date).startOf("day");
    const to = dayjs(step.answer.to || date).endOf("day");
    return newItem(step, { status: "answer", tier: "run", answer: { kind, date, to: to.format("YYYY-MM-DD"), pairs: answerConflicts(await loadEvents(from, to)) } });
  }
  if (kind === "attendees") {
    const choice = await findEvents(defaultTarget(step), ctx);
    if (choice.mode === "pick") return newItem(step, { status: "pick", pickKind: "event", candidates: choice.items, more: choice.more || 0 });
    const event = choice.items[0] || null;
    return newItem(step, { status: event ? "answer" : "none", tier: "run", answer: { kind, event } });
  }
  // due_tasks
  const today = dayjs(ctx.now).format("YYYY-MM-DD");
  const target = step.answer.date || today;
  const tasks = ctx.allTasks
    .filter((task) => !task.completed && task.dueDate && task.dueDate <= target)
    .sort((a, b) => (a.dueDate < b.dueDate ? -1 : 1));
  return newItem(step, { status: "answer", tier: "run", answer: { kind, date: target, tasks, overdue: tasks.filter((task) => task.dueDate < today).length } });
};

// --- Everything else ---------------------------------------------------------

const resolveCalendarToggle = (step, ctx) => {
  const query = words(step.calendar.hint);
  const matches = [];
  ctx.calendarAccounts.forEach((account) =>
    (account.allCalendars || []).forEach((calendar) => {
      const haystack = words(calendar.summary);
      if (query.every((word) => haystack.some((item) => item.startsWith(word)))) matches.push({ account, calendar });
    }),
  );
  if (!matches.length) return newItem(step, { status: "blocked", reason: "askCalendarNotFoundShort" });
  if (matches.length > 1) {
    return newItem(step, { status: "pick", pickKind: "calendar", calendarOptions: matches.slice(0, 4), tier: "run" });
  }
  return newItem(step, { status: "ready", tier: "run", account: matches[0].account, calendar: matches[0].calendar });
};

const RUN_NOW = new Set(["search", "go_to_date", "open_tab", "open_settings", "set_setting", "sync", "undo"]);

export const resolveStep = async (step, ctx) => {
  try {
    if (step.op === "create_event") return await resolveCreate(step, ctx);
    if (EVENT_OPS.has(step.op)) return await resolveEventOp(step, ctx);
    if (step.op === "create_task") return await resolveCreateTask(step, ctx);
    if (["edit_task", "complete_task", "reopen_task", "delete_task"].includes(step.op)) {
      if (!ctx.taskTargets.length) return newItem(step, { status: "blocked", reason: "askTasksNotConnected" });
      return await resolveTaskOp(step, ctx);
    }
    if (step.op === "answer") return await resolveAnswer(step, ctx);
    if (step.op === "toggle_calendar") return resolveCalendarToggle(step, ctx);
    if (step.op === "search") {
      return newItem(step, { tier: "run", query: buildSearchQuery(step.search, dayjs(ctx.now).format("YYYY-MM-DD")) });
    }
    if (RUN_NOW.has(step.op)) return newItem(step, { tier: "run" });
    return newItem(step, { status: "blocked", reason: "askUnsupported", note: step.note });
  } catch (error) {
    console.log("Ask could not prepare a step:", error);
    return newItem(step, { status: "blocked", reason: "askLoadFailed" });
  }
};

// The review the whole plan needs: its strictest item.
export const planTier = (items) =>
  strictestTier(items.filter((item) => item.status === "ready" || item.status === "pick").map((item) => item.tier));

// Events with a duration helper for cards.
export const eventSpan = (event) => ({
  start: eventStart(event),
  end: eventEnd(event),
  allDay: isAllDayEvent(event),
  invitation: isInvitation(event),
});
