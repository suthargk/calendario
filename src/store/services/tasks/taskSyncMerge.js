import { nestGoogleSubtasks } from "./googleTaskAdapter";

// The pure parts of the task cache (taskSync.js): folding a sync's answers
// into what's cached, and composing what the Tasks tab shows.
//
// An account's cached record holds its lists and its tasks — flat for Google
// (subtasks are tasks with a parentId, and an incremental sync can bring a
// changed subtask without its parent), already nested for Microsoft.

// Completed tasks are shown for this long after being completed.
export const COMPLETED_KEEP_MS = 30 * 24 * 60 * 60 * 1000;

// A whole list's tasks, as just fetched in full.
export const replaceListTasks = (tasks, listId, incoming) => [
  ...tasks.filter((task) => task.listId !== listId),
  ...incoming.filter((task) => !task.deleted),
];

// An incremental answer: `changed` tasks replace their cached copy (or are
// added); deleted ones and `removedIds` go.
export const mergeChangedTasks = (tasks, listId, changed, removedIds = []) => {
  const removed = new Set([
    ...removedIds,
    ...changed.filter((task) => task.deleted).map((task) => task.id),
  ]);
  const updates = new Map(changed.filter((task) => !task.deleted).map((task) => [task.id, task]));
  const kept = tasks
    .filter((task) => !(task.listId === listId && removed.has(task.id)))
    .map((task) => (task.listId === listId && updates.has(task.id) ? updates.get(task.id) : task));
  const known = new Set(kept.filter((task) => task.listId === listId).map((task) => task.id));
  return [...kept, ...[...updates.values()].filter((task) => !known.has(task.id))];
};

// Upserts tasks by key (a local change, or what the provider answered it with).
export const upsertTasks = (tasks, changed) => {
  const byKey = new Map(changed.map((task) => [task.key, task]));
  const kept = tasks.map((task) => byKey.get(task.key) || task);
  const known = new Set(tasks.map((task) => task.key));
  return [...kept, ...changed.filter((task) => !known.has(task.key))];
};

export const removeTasks = (tasks, keys) => {
  const removed = new Set(keys);
  return tasks.filter((task) => !removed.has(task.key));
};

// What the tab shows for one account: nested, carrying each list's current
// name and colour and (Google) Calendario's repeat rule, without tasks of
// lists that are gone or completed more than COMPLETED_KEEP_MS ago.
export const composeAccountTasks = (record, { rules = {}, now = Date.now() } = {}) => {
  if (!record) return [];
  const lists = new Map((record.lists || []).map((list) => [list.id, list]));
  const live = (record.tasks || []).filter((task) => lists.has(task.listId));
  const nested = record.provider === "google" ? nestGoogleSubtasks(live) : live;

  return nested
    .filter(
      (task) =>
        !task.completed ||
        !task.completedAt ||
        now - new Date(task.completedAt).getTime() <= COMPLETED_KEEP_MS,
    )
    .map((task) => {
      const list = lists.get(task.listId);
      return {
        ...task,
        listName: list.title,
        listColor: list.color,
        ...(record.provider === "google" ? { recurrence: rules[task.key]?.rule || null } : {}),
      };
    });
};

// Local changes win over what's cached until a sync that started after they
// were confirmed has come back (the provider may not reflect them before).
// `overrides`: Map key → { task, confirmedAt|null, removed? }.
export const applyOverrides = (tasks, overrides, accountPrefix) => {
  const relevant = [...overrides.entries()].filter(([key]) => key.startsWith(accountPrefix));
  if (!relevant.length) return tasks;
  const byKey = new Map(relevant);
  const result = tasks
    .filter((task) => !byKey.get(task.key)?.removed)
    .map((task) => (byKey.has(task.key) ? byKey.get(task.key).task : task));
  const shown = new Set(result.map((task) => task.key));
  relevant.forEach(([key, override]) => {
    if (!override.removed && !shown.has(key)) result.push(override.task);
  });
  return result;
};

// Overrides a sync started at `syncStartedAt` has caught up with: confirmed
// before it began, or older than `maxAgeMs` (a change whose follow-up never
// came can't pin wrong data forever).
export const settledOverrideKeys = (overrides, syncStartedAt, now = Date.now(), maxAgeMs = 2 * 60 * 1000) =>
  [...overrides.entries()]
    .filter(
      ([, override]) =>
        (override.confirmedAt && override.confirmedAt < syncStartedAt) ||
        now - override.setAt > maxAgeMs,
    )
    .map(([key]) => key);
