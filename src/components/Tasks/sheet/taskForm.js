import dayjs from "dayjs";

import { matchPreset, normalizeRule, presetRule } from "../../../store/services/tasks/taskRecurrence";

// The task sheet's draft, separate from the event form (CreateEvent/
// createEventForm.js): a task has a due *date*, a list instead of a calendar,
// and fields that depend on the service it's saved to.
//
//   { key (edit only), provider: "google" | "microsoft", accountProvider,
//     accountId, listId, title, notes, important, dueDate, reminder,
//     recurrence, subtasks: [{ id?, title, completed }] }

const DATE = "YYYY-MM-DD";
export const LAST_TARGET_KEY = "task_last_target";

// --- Quick picks ----------------------------------------------------------------

// The Monday after `today` (a week on when today is Monday).
export const nextMonday = (today) => {
  const day = dayjs(today);
  return day.add(((8 - day.day()) % 7) || 7, "day").format(DATE);
};

export const quickDueDates = (today) => ({
  today,
  tomorrow: dayjs(today).add(1, "day").format(DATE),
  nextWeek: nextMonday(today),
});

// Remind me's quick picks: later today (the hour three hours on — 4:10 PM
// gives 7 PM — while that's still before 11 PM), tomorrow at 9, next Monday
// at 9.
export const reminderPresets = (now = new Date()) => {
  const at = dayjs(now);
  const later = at.startOf("hour").add(3, "hour");
  const today = at.format(DATE);
  return [
    ...(later.format(DATE) === today && later.hour() <= 22 ? [{ id: "later", at: later.toISOString() }] : []),
    { id: "tomorrow", at: at.add(1, "day").hour(9).startOf("hour").toISOString() },
    { id: "nextWeek", at: dayjs(nextMonday(today)).hour(9).toISOString() },
  ];
};

// --- Creating the draft -------------------------------------------------------------

const defaultList = (target) => (target?.lists.find((list) => list.isDefault) || target?.lists[0])?.id ?? null;

// The account (and list) a new task goes to: the last one used, if it's still
// there, else the first connected one.
export const pickTarget = (targets, preferred) => {
  const remembered = preferred && targets.find((target) => target.key === preferred.accountKey);
  const target = remembered || targets[0] || null;
  const listId =
    remembered && target.lists.some((list) => list.id === preferred.listId) ? preferred.listId : defaultList(target);
  return { target, listId };
};

export const createTaskForm = ({ targets, preferred, selectedDate, today, title = "" }) => {
  const { target, listId } = pickTarget(targets, preferred);
  return {
    key: null,
    provider: target?.provider ?? "google",
    accountProvider: target?.accountProvider ?? "google",
    accountId: target?.accountId ?? null,
    listId,
    title,
    notes: "",
    important: false,
    // The day the calendar is on — unless that's in the past.
    dueDate: selectedDate && selectedDate >= today ? selectedDate : today,
    reminder: null,
    recurrence: null,
    subtasks: [],
  };
};

export const formFromTask = (task) => ({
  key: task.key,
  provider: task.provider,
  accountProvider: task.provider === "microsoft" ? "outlook" : "google",
  accountId: task.accountId,
  listId: task.listId,
  title: task.title,
  notes: task.notes || "",
  important: !!task.important,
  dueDate: task.dueDate,
  reminder: task.reminder,
  recurrence: task.recurrence,
  subtasks: (task.subtasks || []).map(({ id, title, completed }) => ({ id, title, completed })),
});

// --- Changing it --------------------------------------------------------------------

export const taskFormReducer = (form, action) => {
  switch (action.type) {
    case "set":
      return { ...form, ...action.patch };
    case "setTarget": {
      const { target, listId } = action;
      return {
        ...form,
        provider: target.provider,
        accountProvider: target.accountProvider,
        accountId: target.accountId,
        listId: listId ?? defaultList(target),
      };
    }
    case "setDue": {
      const dueDate = action.dueDate;
      // A repeat runs from the due date: without one there's no repeat, and a
      // preset follows the new date ("Weekly on Sat" → "Weekly on Mon").
      if (!dueDate) return { ...form, dueDate: null, recurrence: null };
      const preset = form.dueDate && matchPreset(form.recurrence, form.dueDate);
      const recurrence =
        preset && preset !== "custom" ? presetRule(preset, dueDate) : form.recurrence;
      return { ...form, dueDate, recurrence };
    }
    case "setRecurrence":
      // Repeating needs a due date to count from: today, if there's none.
      return {
        ...form,
        recurrence: normalizeRule(action.recurrence),
        dueDate: action.recurrence ? form.dueDate || action.today : form.dueDate,
      };
    case "addSubtask":
      return { ...form, subtasks: [...form.subtasks, { title: action.title, completed: false }] };
    case "updateSubtask":
      return {
        ...form,
        subtasks: form.subtasks.map((item, index) => (index === action.index ? { ...item, ...action.patch } : item)),
      };
    case "removeSubtask":
      return { ...form, subtasks: form.subtasks.filter((_, index) => index !== action.index) };
    default:
      return form;
  }
};

export const getTaskFormError = (form) => {
  if (!form.title.trim()) return "taskTitleRequired";
  if (!form.accountId || !form.listId) return "taskListRequired";
  return null;
};

// What's sent: Google keeps no reminder or importance, so those go.
export const formToDraft = (form) => ({
  provider: form.provider,
  accountId: form.accountId,
  listId: form.listId,
  title: form.title.trim(),
  notes: form.notes.trim(),
  dueDate: form.dueDate,
  reminder: form.provider === "microsoft" ? form.reminder : null,
  important: form.provider === "microsoft" ? form.important : false,
  recurrence: form.dueDate ? form.recurrence : null,
  subtasks: form.subtasks,
});
