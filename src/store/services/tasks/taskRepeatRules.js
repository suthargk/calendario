import dayjs from "dayjs";

import { getStorageValue, setStorageValue } from "../storage";
import { getNextDueDate, normalizeRule } from "./taskRecurrence";

// Google Tasks has no repeat, so Calendario keeps Google tasks' repeat rules
// itself, in this browser's extension storage:
//
//   { [taskKey]: { rule, spawnedTaskId? } }
//
// When a repeating task is completed — here, or in Google's own apps and
// noticed at the next sync — the next task is added with the next due date
// and the rule moves on to it. `spawnedTaskId` marks a completed task whose
// next one already exists, so it's never added twice (a later sync sees the
// same completed task again).
export const TASK_REPEAT_RULES_KEY = "task_repeat_rules";

export const getRepeatRules = async () => (await getStorageValue(TASK_REPEAT_RULES_KEY, {})) || {};

export const saveRepeatRules = (rules) => setStorageValue(TASK_REPEAT_RULES_KEY, rules);

export const withRule = (rules, key, rule) => {
  const next = { ...rules };
  const normalized = normalizeRule(rule);
  if (normalized) next[key] = { rule: normalized, createdAt: Date.now() };
  else delete next[key];
  return next;
};

export const setRepeatRule = async (key, rule) => saveRepeatRules(withRule(await getRepeatRules(), key, rule));

// The date a completed task's next one is counted from: its due date, or —
// for one that had none — the day it was completed.
const baseDate = (task) =>
  task.dueDate || (task.completedAt ? dayjs(task.completedAt).format("YYYY-MM-DD") : null);

// What the next task of a completed, repeating one looks like, or null when
// there's nothing to add (not completed, no rule, already added).
export const planNextOccurrence = (task, entry) => {
  if (!task?.completed || !entry?.rule || entry.spawnedTaskId) return null;
  const dueDate = getNextDueDate(entry.rule, baseDate(task));
  if (!dueDate) return null;
  return {
    title: task.title,
    notes: task.notes,
    dueDate,
    completed: false,
    subtasks: (task.subtasks || []).map(({ title }) => ({ title, completed: false })),
  };
};

// The rules after `completedKey`'s next task was added as `nextKey`.
export const recordSpawn = (rules, completedKey, nextKey) => ({
  ...rules,
  [completedKey]: { ...rules[completedKey], spawnedTaskId: nextKey },
  [nextKey]: { rule: rules[completedKey].rule, createdAt: Date.now() },
});

// Forgets rules of tasks that are gone. `liveKeys` must be every task key of
// the lists `isCovered` (a key → boolean) says were fully loaded, as fetched
// from `since` on — a rule set after that (a task created meanwhile) stays.
export const pruneRepeatRules = (rules, liveKeys, isCovered, since = Infinity) => {
  const live = new Set(liveKeys);
  return Object.fromEntries(
    Object.entries(rules).filter(
      ([key, entry]) => !isCovered(key) || live.has(key) || (entry.createdAt || 0) >= since,
    ),
  );
};
