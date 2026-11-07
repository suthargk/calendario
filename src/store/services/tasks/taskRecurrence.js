import dayjs from "dayjs";

import {
  createDefaultCustomRepeat,
  getCustomOccurrences,
  MAX_REPEAT_NUMBER,
  REPEAT_TYPES,
} from "../../../utils/eventRecurrence";
import { buildOutlookRecurrence } from "../../../utils/outlookEventRecurrence";

// A task's repeat rule, the same for both services:
//
//   { unit: "day" | "week" | "month" | "year",
//     interval: 1…999,
//     weekdays: [0…6],                          // "week" only, 0 = Sunday
//     pattern: "date" | "nthWeekday" | "lastWeekday" }   // "month"/"year" only
//
// It's anchored on the task's due date: "Monthly on day N" takes N from it,
// "the Nth weekday" its weekday and position. Microsoft To Do keeps it as
// Graph's `recurrence`; Google Tasks has no repeat at all, so Calendario keeps
// Google rules itself (taskRepeatRules.js) and adds each next task.

// Graph's daysOfWeek, indexed like dayjs().day().
const GRAPH_WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

export const TASK_REPEAT_PRESETS = ["daily", "weekdays", "weekly", "monthly", "yearly"];

const clampInterval = (interval) =>
  Math.max(1, Math.min(MAX_REPEAT_NUMBER, Math.round(Number(interval) || 1)));

export const normalizeRule = (rule) => {
  if (!rule || !["day", "week", "month", "year"].includes(rule.unit)) return null;
  const normalized = { unit: rule.unit, interval: clampInterval(rule.interval) };
  if (rule.unit === "week") {
    const weekdays = [...new Set((rule.weekdays || []).filter((day) => day >= 0 && day <= 6))];
    normalized.weekdays = weekdays.sort((a, b) => a - b);
  }
  if (rule.unit === "month" || rule.unit === "year") {
    normalized.pattern = ["nthWeekday", "lastWeekday"].includes(rule.pattern) ? rule.pattern : "date";
  }
  return normalized;
};

// The rule each preset stands for, given the due date it's anchored on.
export const presetRule = (preset, dueDate) => {
  const day = dayjs(dueDate).day();
  switch (preset) {
    case "daily":
      return { unit: "day", interval: 1 };
    case "weekdays":
      return { unit: "week", interval: 1, weekdays: [1, 2, 3, 4, 5] };
    case "weekly":
      return { unit: "week", interval: 1, weekdays: [day] };
    case "monthly":
      return { unit: "month", interval: 1, pattern: "date" };
    case "yearly":
      return { unit: "year", interval: 1, pattern: "date" };
    default:
      return null;
  }
};

const sameRule = (a, b) => JSON.stringify(normalizeRule(a)) === JSON.stringify(normalizeRule(b));

// Which preset a rule is, for showing it ("Weekly on Sat"): a preset name,
// "custom", or null for no rule.
export const matchPreset = (rule, dueDate) => {
  if (!normalizeRule(rule)) return null;
  return TASK_REPEAT_PRESETS.find((preset) => sameRule(rule, presetRule(preset, dueDate))) || "custom";
};

// The rule in the custom-repeat shape the event code uses (eventRecurrence.js),
// never ending. A date some months lack (the 31st) falls on the month's last
// day, as To Do does.
export const toCustomRepeat = (rule, dueDate) => {
  const normalized = normalizeRule(rule);
  return {
    ...createDefaultCustomRepeat(dueDate),
    interval: normalized.interval,
    unit: normalized.unit,
    weekdays: normalized.weekdays?.length ? normalized.weekdays : [dayjs(dueDate).day()],
    pattern: normalized.pattern || "date",
    missingDate: "last",
    ends: "never",
  };
};

// The due date after `dueDate` — what the next task of a repeating one is due.
export const getNextDueDate = (rule, dueDate) => {
  if (!normalizeRule(rule) || !dueDate) return null;
  const dates = getCustomOccurrences(toCustomRepeat(rule, dueDate), dueDate, 3);
  return dates.find((date) => date > dueDate) || null;
};

// --- Microsoft Graph -------------------------------------------------------

// Graph's patternedRecurrence for a task due on `dueDate`. To Do needs a due
// date to repeat from, so there's none without one.
export const ruleToGraphRecurrence = (rule, dueDate, timeZone) => {
  if (!normalizeRule(rule) || !dueDate) return null;
  const { pattern, range } = buildOutlookRecurrence({
    repeat: { type: REPEAT_TYPES.CUSTOM, custom: toCustomRepeat(rule, dueDate) },
    startDate: dueDate,
    timeZone,
  });
  return { pattern, range };
};

const toWeekdays = (daysOfWeek = []) =>
  daysOfWeek
    .map((name) => GRAPH_WEEKDAYS.indexOf(String(name).toLowerCase()))
    .filter((day) => day >= 0);

export const graphRecurrenceToRule = (recurrence) => {
  const pattern = recurrence?.pattern;
  if (!pattern?.type) return null;
  const interval = pattern.interval || 1;
  const relative = pattern.index === "last" ? "lastWeekday" : "nthWeekday";

  switch (pattern.type) {
    case "daily":
      return normalizeRule({ unit: "day", interval });
    case "weekly":
      return normalizeRule({ unit: "week", interval, weekdays: toWeekdays(pattern.daysOfWeek) });
    case "absoluteMonthly":
      return normalizeRule({ unit: "month", interval, pattern: "date" });
    case "relativeMonthly":
      return normalizeRule({ unit: "month", interval, pattern: relative });
    case "absoluteYearly":
      return normalizeRule({ unit: "year", interval, pattern: "date" });
    case "relativeYearly":
      return normalizeRule({ unit: "year", interval, pattern: relative });
    default:
      return null;
  }
};
