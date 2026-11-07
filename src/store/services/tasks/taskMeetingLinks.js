import { getStorageValue, setStorageValue } from "../storage";

// "Before: <meeting>" — a task linked to the meeting it's for. Neither
// service has anywhere to keep that, so Calendario does, in this browser's
// extension storage, by task key:
//
//   { [taskKey]: { eventId, accountId, provider, title, start, end } }
//
// A snapshot of the meeting is kept with the link so it shows even when that
// meeting's month isn't loaded.
export const TASK_MEETING_LINKS_KEY = "task_meeting_links";

let links = null;
const listeners = new Set();
const emit = () => listeners.forEach((listener) => listener());

const load = async () => {
  links = (await getStorageValue(TASK_MEETING_LINKS_KEY, {})) || {};
  emit();
};

if (typeof chrome !== "undefined" && chrome.storage?.onChanged) {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes[TASK_MEETING_LINKS_KEY]) {
      links = changes[TASK_MEETING_LINKS_KEY].newValue || {};
      emit();
    }
  });
}

// For useSyncExternalStore.
export const subscribeMeetingLinks = (listener) => {
  listeners.add(listener);
  if (links === null) load();
  return () => listeners.delete(listener);
};
const EMPTY = {};
export const getMeetingLinks = () => links || EMPTY;

export const meetingLinkFromEvent = (event) => ({
  eventId: event.id,
  accountId: event.accountId || null,
  provider: event.provider || "google",
  title: event.summary || "",
  start: event.start?.dateTime || event.start?.date || null,
  end: event.end?.dateTime || event.end?.date || null,
});

export const setMeetingLink = async (key, link) => {
  const current = (await getStorageValue(TASK_MEETING_LINKS_KEY, {})) || {};
  const next = { ...current };
  if (link) next[key] = link;
  else delete next[key];
  links = next;
  emit();
  await setStorageValue(TASK_MEETING_LINKS_KEY, next);
};

// A task that changed key (To Do can only move a task between lists by
// re-creating it) keeps its meeting.
export const moveMeetingLink = async (fromKey, toKey) => {
  const current = (await getStorageValue(TASK_MEETING_LINKS_KEY, {})) || {};
  if (!current[fromKey]) return;
  await setMeetingLink(toKey, current[fromKey]);
  await setMeetingLink(fromKey, null);
};

// --- Suggesting a meeting ---------------------------------------------------

// Words too common in titles to say two things belong together.
const COMMON_WORDS = new Set([
  "the", "and", "for", "with", "about", "from", "into", "your", "our", "this", "that",
  "meeting", "meet", "call", "sync", "chat", "session", "weekly", "daily", "monthly",
  "prepare", "prep", "review", "send", "share", "update", "follow", "draft", "plan", "notes",
  "task", "tasks", "todo", "check",
]);

const words = (text) =>
  new Set(
    (text || "")
      .toLocaleLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter((word) => word.length >= 3 && !COMMON_WORDS.has(word)),
  );

const eventDate = (event) => (event.start?.dateTime || event.start?.date || "").slice(0, 10);

// Meetings on the task's due day that share a telling word with its title
// ("Prepare lesson plan for Khushi N." ↔ "Preply lesson - Khushi N."), best
// match first. `events` are the day's events (or more — others are skipped);
// `localDate` turns an event into its local "YYYY-MM-DD".
export const suggestMeetings = (task, events, localDate = eventDate) => {
  if (!task?.dueDate) return [];
  const taskWords = words(task.title);
  if (!taskWords.size) return [];
  return events
    .filter((event) => event.status !== "cancelled" && localDate(event) === task.dueDate)
    .map((event) => ({
      event,
      score: [...words(event.summary)].filter((word) => taskWords.has(word)).length,
    }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ event }) => event);
};
