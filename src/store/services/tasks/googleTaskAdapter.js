import { dateToGoogleDue, googleDueToDate, toIso } from "./taskDates";
import { getListColor, taskKey, taskListKey } from "./taskModel";

// Google Tasks (Tasks API v1) ⇄ the shared task shape (taskModel.js).
//
// Google has no reminders, importance or repeat. Subtasks are ordinary tasks
// with a `parent`; they're converted one by one (keeping `parentId`) and
// folded into their parent's `subtasks` by nestGoogleSubtasks — an
// incremental sync can bring a changed subtask without its parent.

export const fromGoogleList = (raw, { accountId, index = 0 }) => ({
  id: raw.id,
  provider: "google",
  accountId,
  title: raw.title || "",
  // The first list Google returns is the account's default ("My Tasks").
  isDefault: index === 0,
  color: getListColor(taskListKey("google", accountId, raw.id)),
  updatedAt: toIso(raw.updated),
});

export const fromGoogleTask = (raw, { accountId, list, recurrence = null }) => ({
  id: raw.id,
  key: taskKey("google", accountId, raw.id),
  provider: "google",
  accountId,
  listId: list.id,
  listName: list.title,
  listColor: list.color,
  title: raw.title || "",
  notes: raw.notes || "",
  dueDate: googleDueToDate(raw.due),
  dueTime: null,
  reminder: null,
  important: false,
  recurrence,
  subtasks: [],
  parentId: raw.parent || null,
  position: raw.position || "",
  completed: raw.status === "completed",
  completedAt: toIso(raw.completed),
  updatedAt: toIso(raw.updated),
  // Google keeps no creation time.
  createdAt: null,
  webLink: raw.webViewLink || "https://tasks.google.com/",
  etag: raw.etag || null,
  deleted: !!raw.deleted,
});

const byPosition = (a, b) => (a.position || "").localeCompare(b.position || "");

// Flat tasks (top-level and subtasks) → top-level tasks with their subtasks
// in Google's order. A subtask whose parent isn't there (deleted, or in a
// list that wasn't loaded) is shown as a task of its own rather than lost.
export const nestGoogleSubtasks = (flatTasks) => {
  const live = flatTasks.filter((task) => !task.deleted);
  const ids = new Set(live.map((task) => task.id));
  const children = new Map();
  live.forEach((task) => {
    if (task.parentId && ids.has(task.parentId)) {
      if (!children.has(task.parentId)) children.set(task.parentId, []);
      children.get(task.parentId).push(task);
    }
  });

  return live
    .filter((task) => !task.parentId || !ids.has(task.parentId))
    .map((task) => ({
      ...task,
      parentId: null,
      subtasks: (children.get(task.id) || [])
        .sort(byPosition)
        .map(({ id, title, completed }) => ({ id, title, completed })),
    }));
};

// A new task's insert body. Subtasks are inserted separately, each with the
// `parent` parameter (googleTasksApi.js).
export const toGoogleTask = (task) => ({
  title: task.title || "",
  notes: task.notes || "",
  ...(task.dueDate ? { due: dateToGoogleDue(task.dueDate) } : {}),
  status: task.completed ? "completed" : "needsAction",
});

// A patch body for the fields in `changes` (a partial task). Fields Google
// has no place for (reminder, important, recurrence) are left out.
export const toGoogleTaskPatch = (changes) => {
  const patch = {};
  if ("title" in changes) patch.title = changes.title || "";
  if ("notes" in changes) patch.notes = changes.notes || "";
  if ("dueDate" in changes) patch.due = dateToGoogleDue(changes.dueDate);
  if ("completed" in changes) {
    patch.status = changes.completed ? "completed" : "needsAction";
    // Google sets the completion time itself; reopening has to clear it.
    if (!changes.completed) patch.completed = null;
  }
  return patch;
};

// A subtask is a task: the same conversions, keyed on its own fields.
export const toGoogleSubtask = (subtask) => ({
  title: subtask.title || "",
  status: subtask.completed ? "completed" : "needsAction",
});
