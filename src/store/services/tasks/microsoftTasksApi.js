import store from "../../reducers";
import { selectAccount } from "../../selectors/accounts";
import { GRAPH_BASE } from "../outlookHelpers";
import { collectPages } from "../pagination";
import {
  fromChecklistItem,
  fromMicrosoftList,
  fromMicrosoftTask,
  toChecklistItem,
  toMicrosoftTask,
  toMicrosoftTaskPatch,
} from "./microsoftTaskAdapter";
import { tasksRequest } from "./taskAccess";

// Microsoft To Do (Graph) for one connected Outlook account. Everything
// returned is in the shared shape (taskModel.js).

const request = (accountId, config) => tasksRequest("outlook", accountId, config);

const listPath = (listId) => `${GRAPH_BASE}/me/todo/lists/${encodeURIComponent(listId)}/tasks`;
const taskPath = (listId, taskId) => `${listPath(listId)}/${encodeURIComponent(taskId)}`;

const accountEmail = (accountId) =>
  selectAccount(store.getState(), "outlook", accountId)?.profile?.email || "";

const toTask = (accountId, list) => (raw) =>
  fromMicrosoftTask(raw, { accountId, list, accountEmail: accountEmail(accountId) });

// Follows @odata.nextLink (which carries every query parameter) to the end.
const getAllPages = (accountId, url, params) =>
  collectPages(async (nextLink) => {
    const { data } = await request(accountId, {
      method: "get",
      url: nextLink || url,
      params: nextLink ? undefined : params,
    });
    return { items: data.value || [], next: data["@odata.nextLink"] };
  }, 50);

export const fetchMicrosoftTaskLists = async (accountId) => {
  const raw = await getAllPages(accountId, `${GRAPH_BASE}/me/todo/lists`);
  return raw.map((list) => fromMicrosoftList(list, { accountId }));
};

// Every task of a list, with its steps.
export const fetchMicrosoftTasks = async (accountId, list) => {
  const raw = await getAllPages(accountId, listPath(list.id), {
    $expand: "checklistItems",
    $top: 100,
  });
  return raw.map(toTask(accountId, list));
};

export const fetchChecklistItems = async (accountId, listId, taskId) => {
  const raw = await getAllPages(accountId, `${taskPath(listId, taskId)}/checklistItems`);
  return raw.map(fromChecklistItem);
};

// What changed in a list since `deltaLink` (or, without one, everything —
// which is how a delta link is first obtained). Resolves { tasks, removedIds,
// deltaLink }. Delta answers carry no steps, so each changed task's are
// fetched on their own.
export const fetchMicrosoftTaskDelta = async (accountId, list, deltaLink) => {
  const changed = [];
  const removedIds = [];
  let url = deltaLink || `${listPath(list.id)}/delta`;
  let nextDeltaLink = null;

  for (let page = 0; page < 100 && url; page += 1) {
    // eslint-disable-next-line no-await-in-loop
    const { data } = await request(accountId, { method: "get", url });
    (data.value || []).forEach((item) => {
      if (item["@removed"]) removedIds.push(item.id);
      else changed.push(item);
    });
    url = data["@odata.nextLink"];
    nextDeltaLink = data["@odata.deltaLink"] || nextDeltaLink;
  }

  return { changed, removedIds, deltaLink: nextDeltaLink };
};

// Steps for the tasks a delta reported, a few requests at a time.
export const withChecklistItems = async (accountId, list, rawTasks, concurrency = 4) => {
  const tasks = rawTasks.map(toTask(accountId, list));
  for (let i = 0; i < tasks.length; i += concurrency) {
    const batch = tasks.slice(i, i + concurrency);
    // eslint-disable-next-line no-await-in-loop
    const steps = await Promise.all(
      batch.map((task) => fetchChecklistItems(accountId, list.id, task.id).catch(() => null)),
    );
    batch.forEach((task, index) => {
      if (steps[index]) task.subtasks = steps[index];
    });
  }
  return tasks;
};

// A new task, then its steps in order.
export const createMicrosoftTask = async (accountId, list, task) => {
  const { data } = await request(accountId, {
    method: "post",
    url: listPath(list.id),
    data: toMicrosoftTask(task),
  });
  const created = toTask(accountId, list)(data);
  const steps = [];
  for (const subtask of task.subtasks || []) {
    // eslint-disable-next-line no-await-in-loop
    steps.push(await addChecklistItem(accountId, list.id, created.id, subtask));
  }
  return { ...created, subtasks: steps };
};

export const patchMicrosoftTask = async (accountId, list, current, changes) => {
  const { data } = await request(accountId, {
    method: "patch",
    url: taskPath(list.id, current.id),
    data: toMicrosoftTaskPatch(changes, { current }),
  });
  // A patch answer has no steps; the task keeps the ones it had.
  return { ...toTask(accountId, list)(data), subtasks: current.subtasks || [] };
};

export const deleteMicrosoftTask = (accountId, list, taskId) =>
  request(accountId, { method: "delete", url: taskPath(list.id, taskId) });

export const addChecklistItem = async (accountId, listId, taskId, subtask) => {
  const { data } = await request(accountId, {
    method: "post",
    url: `${taskPath(listId, taskId)}/checklistItems`,
    data: toChecklistItem(subtask),
  });
  return fromChecklistItem(data);
};

export const patchChecklistItem = async (accountId, listId, taskId, subtask) => {
  const { data } = await request(accountId, {
    method: "patch",
    url: `${taskPath(listId, taskId)}/checklistItems/${encodeURIComponent(subtask.id)}`,
    data: toChecklistItem(subtask),
  });
  return fromChecklistItem(data);
};

export const deleteChecklistItem = (accountId, listId, taskId, subtaskId) =>
  request(accountId, {
    method: "delete",
    url: `${taskPath(listId, taskId)}/checklistItems/${encodeURIComponent(subtaskId)}`,
  });
