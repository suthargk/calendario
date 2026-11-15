import dayjs from "dayjs";

// Finding the events (and tasks) a request means, on the device. The model
// only described them — title words, a day, a person — so ranking happens
// here, against the list's own event shape. Pure.

export const eventStart = (event) => dayjs(event.start?.dateTime || event.start?.date);
export const eventEnd = (event) => dayjs(event.end?.dateTime || event.end?.date);
export const isAllDayEvent = (event) => !event.start?.dateTime;
export const selfAttendee = (event) => (event.attendees || []).find((attendee) => attendee.self);
export const isOrganizedByMe = (event) => event.organizer?.self === true;
// An invitation: someone else organizes it and I'm on the guest list.
export const isInvitation = (event) =>
  event.provider !== "zoom" && Boolean(selfAttendee(event)) && !isOrganizedByMe(event);
export const myResponse = (event) => selfAttendee(event)?.responseStatus || null;
export const otherGuests = (event) =>
  (event.attendees || []).filter((attendee) => !attendee.self && !attendee.resource && !attendee.organizer);
export const eventKey = (event) => `${event.provider || "google"}:${event.accountId || "default"}:${event.id}`;

const normalizeText = (value) =>
  String(value || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\p{L}\p{N}:@.]+/gu, " ")
    .trim();
const tokens = (value) => normalizeText(value).split(/\s+/).filter(Boolean);

// One edit (insert, delete, substitute) apart — "standp" still finds
// "standup", but only for words long enough not to match everything.
const withinOneEdit = (a, b) => {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i += 1;
      j += 1;
    } else {
      edits += 1;
      if (edits > 1) return false;
      if (a.length > b.length) i += 1;
      else if (b.length > a.length) j += 1;
      else {
        i += 1;
        j += 1;
      }
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
};

// How well the query words match a title: 0 when any word is missing.
export const scoreWords = (title, words) => {
  const queryTokens = tokens(words);
  if (!queryTokens.length) return 1;
  const titleTokens = tokens(title);
  const joined = titleTokens.join(" ");
  let score = 0;
  for (const word of queryTokens) {
    if (titleTokens.includes(word)) score += 3;
    else if (titleTokens.some((token) => token.startsWith(word))) score += 2;
    else if (joined.includes(word)) score += 1;
    else if (word.length >= 4 && titleTokens.some((token) => withinOneEdit(token, word))) score += 1;
    else return 0;
  }
  // A title that is exactly the words beats one that only contains them.
  if (titleTokens.length === queryTokens.length) score += 1;
  return score;
};

const personMatches = (person, query) => {
  const needle = normalizeText(query);
  if (!needle) return true;
  const haystack = normalizeText(`${person?.displayName || ""} ${person?.email || ""}`);
  return needle.split(" ").every((part) => haystack.includes(part));
};

const hasAttendee = (event, query) =>
  (event.attendees || []).some((attendee) => !attendee.self && personMatches(attendee, query)) ||
  (!isOrganizedByMe(event) && personMatches(event.organizer, query));

const FILTERS = {
  declined: (event) => myResponse(event) === "declined",
  accepted: (event) => myResponse(event) === "accepted",
  tentative: (event) => myResponse(event) === "tentative",
  needs_reply: (event) => isInvitation(event) && (myResponse(event) || "needsAction") === "needsAction",
  mine: (event) => isOrganizedByMe(event),
  invited: (event) => isInvitation(event),
  video: (event) => Boolean(event.hangoutLink),
  recurring: (event) => Boolean(event.recurringEventId),
  all_day: (event) => isAllDayEvent(event),
};

const minutesOfDay = (hhmm) => {
  const [hours, minutes] = hhmm.split(":").map(Number);
  return hours * 60 + minutes;
};

// Every event matching the target, best first, each as { event, score }.
export const rankEvents = (events, target, now = dayjs()) => {
  const nowMs = dayjs(now).valueOf();
  return events
    .map((event) => {
      if (event.status === "cancelled") return null;
      let score = scoreWords(event.summary, target.words);
      if (!score) return null;
      if (target.attendee && !hasAttendee(event, target.attendee)) return null;
      if (target.organizer && !personMatches(event.organizer, target.organizer)) return null;
      if (target.calendar && !normalizeText(event.calendarName).includes(normalizeText(target.calendar))) {
        return null;
      }
      if (target.filters.some((filter) => FILTERS[filter] && !FILTERS[filter](event))) return null;
      if (target.time && !isAllDayEvent(event)) {
        const start = eventStart(event);
        const gap = Math.abs(start.hour() * 60 + start.minute() - minutesOfDay(target.time));
        if (gap > 90) return null;
        score += gap === 0 ? 3 : gap <= 30 ? 2 : 1;
      } else if (target.time) {
        return null;
      }
      return { event, score };
    })
    .filter(Boolean)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      // Equal matches: upcoming ones first (soonest first), then past ones
      // (most recent first).
      const aStart = eventStart(a.event).valueOf();
      const bStart = eventStart(b.event).valueOf();
      const aUpcoming = aStart >= nowMs;
      const bUpcoming = bStart >= nowMs;
      if (aUpcoming !== bUpcoming) return aUpcoming ? -1 : 1;
      return aUpcoming ? aStart - bStart : bStart - aStart;
    });
};

export const MAX_TARGETS = 100;
export const MAX_PICK = 8;

const byStart = (a, b) => eventStart(a).valueOf() - eventStart(b).valueOf();

// What to do with the ranked matches:
//   { mode: "none" } | { mode: "single", items: [event] }
//   | { mode: "pick", items } (the user chooses one)
//   | { mode: "all", items, capped } (a checklist)
export const chooseEvents = (ranked, which, now = dayjs()) => {
  if (!ranked.length) return { mode: "none", items: [] };
  const events = ranked.map(({ event }) => event);

  if (which === "all") {
    const items = [...events].sort(byStart);
    return { mode: "all", items: items.slice(0, MAX_TARGETS), capped: items.length > MAX_TARGETS };
  }
  if (which === "next") {
    const upcoming = events.filter((event) => eventEnd(event).isAfter(now)).sort(byStart);
    return upcoming.length ? { mode: "single", items: [upcoming[0]] } : { mode: "none", items: [] };
  }
  if (which === "first" || which === "last") {
    const sorted = [...events].sort(byStart);
    return { mode: "single", items: [which === "first" ? sorted[0] : sorted[sorted.length - 1]] };
  }
  // "one": a clear winner goes straight through; a close call is the user's.
  if (ranked.length === 1 || ranked[0].score >= ranked[1].score + 2) {
    return { mode: "single", items: [events[0]] };
  }
  return { mode: "pick", items: events.slice(0, MAX_PICK), more: Math.max(0, events.length - MAX_PICK) };
};

// Tasks: same idea against titles; open tasks before completed ones.
export const rankTasks = (tasks, target, today = dayjs().format("YYYY-MM-DD")) =>
  tasks
    .map((task) => {
      const score = scoreWords(task.title, target.words);
      if (!score) return null;
      if (target.filters.includes("completed") && !task.completed) return null;
      if (target.filters.includes("overdue") && !(task.dueDate && task.dueDate < today && !task.completed)) {
        return null;
      }
      if (target.date && task.dueDate !== target.date) return null;
      return { task, score: score + (task.completed ? 0 : 2) };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score);

export const chooseTasks = (ranked, which) => {
  if (!ranked.length) return { mode: "none", items: [] };
  const tasks = ranked.map(({ task }) => task);
  if (which === "all") return { mode: "all", items: tasks.slice(0, MAX_TARGETS) };
  if (ranked.length === 1 || ranked[0].score >= ranked[1].score + 2 || which !== "one") {
    return { mode: "single", items: [tasks[0]] };
  }
  return { mode: "pick", items: tasks.slice(0, MAX_PICK) };
};

// The time window to look in for a target: a day, a range (open ends reach
// 12 months back or forward), or null when only the words say which.
export const targetWindow = (target, now = dayjs()) => {
  if (target.date) {
    const day = dayjs(target.date);
    return { from: day.startOf("day"), to: day.endOf("day") };
  }
  if (target.from || target.to) {
    return {
      from: target.from ? dayjs(target.from).startOf("day") : dayjs(now).subtract(12, "month").startOf("day"),
      to: target.to ? dayjs(target.to).endOf("day") : dayjs(now).add(12, "month").endOf("day"),
    };
  }
  if (target.which === "next") {
    return { from: dayjs(now).startOf("day"), to: dayjs(now).add(3, "month").endOf("day") };
  }
  return null;
};
