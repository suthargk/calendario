import { collectPages } from "../pagination";
import {
  fromGoogleList,
  fromGoogleTask,
  toGoogleSubtask,
  toGoogleTask,
  toGoogleTaskPatch,
} from "./googleTaskAdapter";
import { tasksRequest } from "./taskAccess";

// Google Tasks API v1 for one connected Google account. Everything returned
// is already in the shared shape (taskModel.js), still flat — subtasks are
// folded into their parents by nestGoogleSubtasks.

const BASE = "https://tasks.googleapis.com/tasks/v1";

const request = (accountId, config) => tasksRequest("google", accountId, config);

const listPath = (listId) => `${BASE}/lists/${encodeURIComponent(listId)}/tasks`;
const taskPath = (listId, taskId) => `${listPath(listId)}/${encodeURIComponent(taskId)}`;

export const fetchGoogleTaskLists = async (accountId) => {
  const raw = await collectPages(async (pageToken) => {
    const { data } = await request(accountId, {
      method: "get",
      url: `${BASE}/users/@me/lists`,
      params: { maxResults: 100, ...(pageToken && { pageToken }) },
    });
    return { items: data.items || [], next: data.nextPageToken };
  });
  return raw.map((list, index) => fromGoogleList(list, { accountId, index }));
};

// Every task of a list, completed and cleared ones included, or with
// `updatedMin` only those changed since (deletions included, flagged
// `deleted`). `rules` are Calendario's own repeat rules by task key.
export const fetchGoogleTasks = async (accountId, list, { updatedMin, rules = {} } = {}) => {
  const raw = await collectPages(async (pageToken) => {
    const { data } = await request(accountId, {
      method: "get",
      url: listPath(list.id),
      params: {
        maxResults: 100,
        showCompleted: true,
        showHidden: true,
        showDeleted: !!updatedMin,
        ...(updatedMin && { updatedMin }),
        ...(pageToken && { pageToken }),
      },
    });
    return { items: data.items || [], next: data.nextPageToken };
  }, 50);
  return raw.map((item) => {
    const task = fromGoogleTask(item, { accountId, list });
    return { ...task, recurrence: rules[task.key]?.rule || null };
  });
};

const insert = async (accountId, list, body, params = {}) => {
  const { data } = await request(accountId, {
    method: "post",
    url: listPath(list.id),
    params,
    data: body,
  });
  return fromGoogleTask(data, { accountId, list });
};

// A new task and its subtasks, in order. Resolves the created tasks, flat:
// the task first, then its subtasks.
export const createGoogleTask = async (accountId, list, task) => {
  const created = await insert(accountId, list, toGoogleTask(task));
  const subtasks = [];
  // One at a time: each goes after the one before it.
  for (const subtask of task.subtasks || []) {
    // eslint-disable-next-line no-await-in-loop
    const child = await insert(accountId, list, toGoogleSubtask(subtask), {
      parent: created.id,
      ...(subtasks.length && { previous: subtasks[subtasks.length - 1].id }),
    });
    subtasks.push(child);
  }
  return [created, ...subtasks];
};

export const addGoogleSubtask = (accountId, list, parentId, subtask, previousId) =>
  insert(accountId, list, toGoogleSubtask(subtask), {
    parent: parentId,
    ...(previousId && { previous: previousId }),
  });

export const patchGoogleTask = async (accountId, list, taskId, changes) => {
  const { data } = await request(accountId, {
    method: "patch",
    url: taskPath(list.id, taskId),
    data: toGoogleTaskPatch(changes),
  });
  return fromGoogleTask(data, { accountId, list });
};

export const deleteGoogleTask = (accountId, list, taskId) =>
  request(accountId, { method: "delete", url: taskPath(list.id, taskId) });

// Re-parents or reorders a task; with `destinationList`, moves it to
// another list.
export const moveGoogleTask = async (accountId, list, taskId, { parent, previous, destinationList } = {}) => {
  const { data } = await request(accountId, {
    method: "post",
    url: `${taskPath(list.id, taskId)}/move`,
    params: {
      ...(parent && { parent }),
      ...(previous && { previous }),
      ...(destinationList && { destinationTasklist: destinationList.id }),
    },
  });
  return fromGoogleTask(data, { accountId, list: destinationList || list });
};
