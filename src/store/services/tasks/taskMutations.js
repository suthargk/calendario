import {
  addGoogleSubtask,
  createGoogleTask,
  deleteGoogleTask,
  moveGoogleTask,
  patchGoogleTask,
} from "./googleTasksApi";
import { spawnNextGoogleTasks } from "./googleTaskRepeats";
import {
  addChecklistItem,
  createMicrosoftTask,
  deleteChecklistItem,
  deleteMicrosoftTask,
  patchChecklistItem,
  patchMicrosoftTask,
} from "./microsoftTasksApi";
import { diffSubtasks, diffTaskFields } from "./taskEditPlan";
import { moveMeetingLink, setMeetingLink } from "./taskMeetingLinks";
import { ACCOUNT_PROVIDER_OF_TASK, taskKey } from "./taskModel";
import { setRepeatRule } from "./taskRepeatRules";
import {
  confirmLocalTask,
  getAccountTaskLists,
  getTaskList,
  hideLocalTask,
  reloadRepeatRules,
  revertLocalTask,
  showLocalTask,
  syncAccountTasks,
} from "./taskSync";

// Changes made to tasks in Calendario. Each shows on screen straight away,
// is then sent to the provider, and is undone if the provider refuses —
// the caller shows the error.

// To Do adds a repeating task's next one itself once it's completed; it
// shows up on the next delta.
const NEXT_OCCURRENCE_SYNC_DELAY_MS = 1500;

const requireList = (list) => {
  if (!list) throw new Error("The task's list isn't loaded");
  return list;
};

const listOf = (task) => requireList(getTaskList(task));

const findList = (provider, accountId, listId) =>
  requireList(
    getAccountTaskLists(ACCOUNT_PROVIDER_OF_TASK[provider], accountId).find((list) => list.id === listId),
  );

// Runs `work` behind an optimistic `shown` version of `task`, undoing it if
// `work` throws.
const optimistically = async (task, shown, work) => {
  if (shown) showLocalTask(shown);
  try {
    return await work();
  } catch (error) {
    revertLocalTask(task);
    throw error;
  }
};

const setGoogleRule = async (key, rule) => {
  await setRepeatRule(key, rule);
  await reloadRepeatRules();
};

// --- Completing --------------------------------------------------------------

export const setTaskCompleted = (task, completed) => {
  const list = listOf(task);
  const shown = { ...task, completed, completedAt: completed ? new Date().toISOString() : null };

  return optimistically(task, shown, async () => {
    if (task.provider === "google") {
      const saved = await patchGoogleTask(task.accountId, list, task.id, { completed });
      const created =
        completed && task.recurrence
          ? await spawnNextGoogleTasks(task.accountId, list, [
              { ...task, completed: true, completedAt: saved.completedAt },
            ])
          : [];
      if (created.length) await reloadRepeatRules();
      confirmLocalTask(task, { saved: [saved, ...created] });
      return;
    }
    const saved = await patchMicrosoftTask(task.accountId, list, task, { completed });
    confirmLocalTask(task, { saved: [saved] });
    if (completed && task.recurrence) {
      setTimeout(
        () => syncAccountTasks(ACCOUNT_PROVIDER_OF_TASK[task.provider], task.accountId),
        NEXT_OCCURRENCE_SYNC_DELAY_MS,
      );
    }
  });
};

// --- Creating ----------------------------------------------------------------

// `draft`: { provider, accountId, listId, title, notes, dueDate, reminder,
// important, recurrence, subtasks: [{ title, completed }] }. Resolves the
// created task. Google keeps no reminder or importance, and its repeat is
// Calendario's own (taskRepeatRules.js).
export const createTask = async (draft) => {
  const list = findList(draft.provider, draft.accountId, draft.listId);
  const subtasks = (draft.subtasks || []).filter((item) => item.title.trim());

  if (draft.provider === "google") {
    const flat = await createGoogleTask(draft.accountId, list, { ...draft, subtasks });
    const [created] = flat;
    if (draft.recurrence && draft.dueDate) await setGoogleRule(created.key, draft.recurrence);
    confirmLocalTask(created, { saved: flat });
    return created;
  }

  const created = await createMicrosoftTask(draft.accountId, list, { ...draft, subtasks });
  confirmLocalTask(created, { saved: [created] });
  return created;
};

// --- Editing -----------------------------------------------------------------

const withLocalIds = (subtasks) =>
  subtasks
    .filter((item) => item.title.trim())
    .map((item, index) => ({ ...item, id: item.id || `local-${index}`, title: item.title.trim() }));

const GOOGLE_FIELDS = ["title", "notes", "dueDate"];
const pick = (object, keys) => Object.fromEntries(Object.entries(object).filter(([key]) => keys.includes(key)));

const updateGoogleTask = async (task, draft, changes, subtaskPlan) => {
  const { accountId } = task;
  const list = listOf(task);
  const saved = [];
  const removedKeys = [];

  const fields = pick(changes, GOOGLE_FIELDS);
  if (Object.keys(fields).length) saved.push(await patchGoogleTask(accountId, list, task.id, fields));

  for (const id of subtaskPlan.removed) {
    // eslint-disable-next-line no-await-in-loop
    await deleteGoogleTask(accountId, list, id);
    removedKeys.push(taskKey("google", accountId, id));
  }
  for (const subtask of subtaskPlan.changed) {
    // eslint-disable-next-line no-await-in-loop
    saved.push(await patchGoogleTask(accountId, list, subtask.id, subtask));
  }
  // New ones go after the last subtask still there, in order.
  let previousId = [...(task.subtasks || [])].reverse().find((item) => !subtaskPlan.removed.includes(item.id))?.id;
  for (const subtask of subtaskPlan.added) {
    // eslint-disable-next-line no-await-in-loop
    const child = await addGoogleSubtask(accountId, list, task.id, subtask, previousId);
    saved.push(child);
    previousId = child.id;
  }

  let moveSubtasksTo;
  if (draft.listId !== task.listId) {
    const destination = findList("google", accountId, draft.listId);
    saved.push(await moveGoogleTask(accountId, list, task.id, { destinationList: destination }));
    moveSubtasksTo = destination.id;
  }

  if ("recurrence" in changes || ("dueDate" in changes && !draft.dueDate)) {
    await setGoogleRule(task.key, draft.dueDate ? draft.recurrence : null);
  }
  confirmLocalTask(task, { saved, removedKeys, moveSubtasksTo });
};

const updateMicrosoftTask = async (task, draft, changes, subtaskPlan) => {
  const { accountId } = task;
  const list = listOf(task);

  // Graph can't move a task between lists: it's added to the new one, with
  // everything it had, and removed from the old.
  if (draft.listId !== task.listId) {
    const destination = findList("microsoft", accountId, draft.listId);
    const created = await createMicrosoftTask(accountId, destination, {
      ...task,
      ...draft,
      completed: task.completed,
      subtasks: withLocalIds(draft.subtasks || []),
    });
    await deleteMicrosoftTask(accountId, list, task.id);
    await moveMeetingLink(task.key, created.key);
    confirmLocalTask(task, { saved: [created], removedKeys: [task.key] });
    return;
  }

  const patched = Object.keys(changes).length
    ? await patchMicrosoftTask(accountId, list, task, changes)
    : task;

  await Promise.all(
    subtaskPlan.removed.map((id) => deleteChecklistItem(accountId, list.id, task.id, id)),
  );
  const updated = new Map(
    (
      await Promise.all(
        subtaskPlan.changed.map((subtask) => patchChecklistItem(accountId, list.id, task.id, subtask)),
      )
    ).map((item) => [item.id, item]),
  );
  const added = [];
  for (const subtask of subtaskPlan.added) {
    // eslint-disable-next-line no-await-in-loop
    added.push(await addChecklistItem(accountId, list.id, task.id, subtask));
  }

  const kept = (draft.subtasks || [])
    .filter((item) => item.id && !subtaskPlan.removed.includes(item.id))
    .map((item) => updated.get(item.id) || task.subtasks.find((existing) => existing.id === item.id))
    .filter(Boolean);
  confirmLocalTask(task, { saved: [{ ...patched, subtasks: [...kept, ...added] }] });
};

// Saves an edit made in the task sheet. `draft` has the sheet's fields
// (and `listId`); the provider and account can't change.
export const updateTask = (task, draft) => {
  const changes = diffTaskFields(task, draft);
  const subtaskPlan = diffSubtasks(task.subtasks, draft.subtasks || []);
  const destination =
    draft.listId !== task.listId
      ? getAccountTaskLists(ACCOUNT_PROVIDER_OF_TASK[task.provider], task.accountId).find(
          (list) => list.id === draft.listId,
        )
      : null;
  const shown = {
    ...task,
    ...changes,
    subtasks: withLocalIds(draft.subtasks || []),
    ...(destination && { listId: destination.id, listName: destination.title, listColor: destination.color }),
  };

  return optimistically(task, shown, () =>
    task.provider === "google"
      ? updateGoogleTask(task, draft, changes, subtaskPlan)
      : updateMicrosoftTask(task, draft, changes, subtaskPlan),
  );
};

// --- Deleting ----------------------------------------------------------------

export const deleteTask = async (task) => {
  const list = listOf(task);
  hideLocalTask(task);
  try {
    if (task.provider === "google") {
      await deleteGoogleTask(task.accountId, list, task.id);
      if (task.recurrence) await setGoogleRule(task.key, null);
    } else {
      await deleteMicrosoftTask(task.accountId, list, task.id);
    }
    await setMeetingLink(task.key, null);
    const childKeys =
      task.provider === "google"
        ? (task.subtasks || []).map((item) => taskKey("google", task.accountId, item.id))
        : [];
    confirmLocalTask(task, { removedKeys: [task.key, ...childKeys] });
  } catch (error) {
    revertLocalTask(task);
    throw error;
  }
};

// --- Subtasks / steps from the detail sheet -----------------------------------

export const setSubtaskCompleted = (task, subtaskId, completed) => {
  const list = listOf(task);
  const subtasks = task.subtasks.map((item) => (item.id === subtaskId ? { ...item, completed } : item));

  return optimistically(task, { ...task, subtasks }, async () => {
    if (task.provider === "google") {
      const saved = await patchGoogleTask(task.accountId, list, subtaskId, { completed });
      confirmLocalTask(task, { saved: [saved] });
      return;
    }
    const subtask = subtasks.find((item) => item.id === subtaskId);
    const saved = await patchChecklistItem(task.accountId, list.id, task.id, subtask);
    confirmLocalTask(task, {
      saved: [{ ...task, subtasks: subtasks.map((item) => (item.id === saved.id ? saved : item)) }],
    });
  });
};

export const addSubtask = (task, title) => {
  const list = listOf(task);
  const clean = title.trim();
  const shown = { ...task, subtasks: [...task.subtasks, { id: "local-new", title: clean, completed: false }] };

  return optimistically(task, shown, async () => {
    if (task.provider === "google") {
      const child = await addGoogleSubtask(
        task.accountId,
        list,
        task.id,
        { title: clean, completed: false },
        task.subtasks.at(-1)?.id,
      );
      confirmLocalTask(task, { saved: [child] });
      return;
    }
    const item = await addChecklistItem(task.accountId, list.id, task.id, { title: clean, completed: false });
    confirmLocalTask(task, { saved: [{ ...task, subtasks: [...task.subtasks, item] }] });
  });
};
