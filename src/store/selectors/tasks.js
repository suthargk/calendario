import { accountKey } from "./accounts";

// Accounts whose tasks can be shown: Google (Tasks) and Outlook (To Do).
export const TASK_ACCOUNT_PROVIDERS = ["google", "outlook"];

// Access states in which an account's cached tasks mustn't be shown.
const HIDDEN_ACCESS = new Set(["needsConsent", "signedOut"]);

export const selectTasksAccess = (state, provider, accountId) =>
  state.tasks.access[accountKey(provider, accountId)] || null;

// Every task of every account that may show them, in one array — recomputed
// only when the tasks slice changes, so it's safe for useSelector.
let lastSlice = null;
let lastTasks = [];
export const selectAllTasks = (state) => {
  if (state.tasks !== lastSlice) {
    lastSlice = state.tasks;
    lastTasks = Object.entries(state.tasks.byAccount)
      .filter(([key]) => !HIDDEN_ACCESS.has(state.tasks.access[key]))
      .flatMap(([, entry]) => entry.tasks);
  }
  return lastTasks;
};

// Every list of every account that may show them.
let lastListsSlice = null;
let lastLists = [];
export const selectAllTaskLists = (state) => {
  if (state.tasks !== lastListsSlice) {
    lastListsSlice = state.tasks;
    lastLists = Object.entries(state.tasks.byAccount)
      .filter(([key]) => !HIDDEN_ACCESS.has(state.tasks.access[key]))
      .flatMap(([, entry]) => entry.lists);
  }
  return lastLists;
};

export const selectOpenTaskCount = (state) =>
  selectAllTasks(state).filter((task) => !task.completed).length;
