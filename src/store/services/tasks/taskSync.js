import { REMOVE_ACCOUNT_TASKS, SET_ACCOUNT_TASKS, SET_TASKS_SYNC, TASKS_HYDRATED } from "../../actions";
import store from "../../reducers";
import { accountKey, PROVIDERS, selectActiveAccounts, selectProviderAccounts } from "../../selectors/accounts";
import { TASK_ACCOUNT_PROVIDERS } from "../../selectors/tasks";
import { createRecordStorage } from "../monthCacheStorage";
import { fetchGoogleTaskLists, fetchGoogleTasks } from "./googleTasksApi";
import { spawnNextGoogleTasks } from "./googleTaskRepeats";
import {
  fetchMicrosoftTaskDelta,
  fetchMicrosoftTaskLists,
  fetchMicrosoftTasks,
  withChecklistItems,
} from "./microsoftTasksApi";
import { TasksAccessError } from "./taskAccess";
import { TASK_PROVIDER_OF_ACCOUNT } from "./taskModel";
import { getRepeatRules, pruneRepeatRules, saveRepeatRules } from "./taskRepeatRules";
import {
  applyOverrides,
  composeAccountTasks,
  mergeChangedTasks,
  replaceListTasks,
  settledOverrideKeys,
  upsertTasks,
} from "./taskSyncMerge";

// The task cache: every connected account's lists and tasks, kept in
// IndexedDB so the Tasks tab opens (and works offline) with what was there
// last time, and brought up to date in the background:
//
//  - Google: per list, only what changed since the last sync (updatedMin,
//    with deletions). Microsoft: every list in full whenever the user is
//    looking (opening the app, Sync, Retry) — Graph's delta has been seen
//    to leave To Do changes out, and a full fetch is one request a list —
//    and its delta link only for the quiet background poll. A full fetch of
//    everything every FULL_SYNC_EVERY_MS catches anything else.
//  - Syncs run when the app opens, when an account gets tasks access, on the
//    header's Sync button, and quietly on the background poll.
//  - Local changes (taskMutations.js) show at once and win over any sync
//    that was already under way when they were made.
//
// `provider` in this file is the account's ("google" / "outlook").

const FULL_SYNC_EVERY_MS = 12 * 60 * 60 * 1000;
const BACKGROUND_MIN_INTERVAL_MS = 2 * 60 * 1000;
// Google's `updated` times and our clock can disagree a little.
const GOOGLE_UPDATED_SKEW_MS = 60 * 1000;

const storage = createRecordStorage("accounts", ["calendario_tasks", ["accounts"], 1]);

// accountKey → { key, provider ("google"|"microsoft"), accountProvider,
//   accountId, lists, tasks, cursors: { [listId]: updatedMin | deltaLink },
//   fullSyncedAt, syncedAt }
const records = new Map();
const inflight = new Map();
// taskKey → { task, setAt, confirmedAt, removed? } — see taskSyncMerge.js
const overrides = new Map();
// Accounts a sync has been started for since the app opened — a failed one
// is retried by the Sync button, the poll or coming back online, not by
// every change to the accounts slice.
const attemptedThisSession = new Set();
let rules = {};
let isStarted = false;
let isHydrated = false;

const isOnline = () => typeof navigator === "undefined" || navigator.onLine !== false;

const taskPrefix = (provider, accountId) => `${TASK_PROVIDER_OF_ACCOUNT[provider]}:${accountId}:`;

const emptyRecord = (provider, accountId) => ({
  key: accountKey(provider, accountId),
  provider: TASK_PROVIDER_OF_ACCOUNT[provider],
  accountProvider: provider,
  accountId,
  lists: [],
  tasks: [],
  cursors: {},
  fullSyncedAt: 0,
  syncedAt: 0,
});

const setSync = (provider, accountId, patch) =>
  store.dispatch({ type: SET_TASKS_SYNC, payload: { provider, id: accountId, ...patch } });

const knownAccountKeys = () => {
  const state = store.getState();
  return new Set(
    PROVIDERS.flatMap((provider) =>
      selectProviderAccounts(state, provider).map((account) => accountKey(provider, account.id)),
    ),
  );
};

// Puts one account's tasks (with any local changes on top) in the store.
const commit = (provider, accountId) => {
  const record = records.get(accountKey(provider, accountId));
  if (!record) return;
  const tasks = applyOverrides(
    composeAccountTasks(record, { rules }),
    overrides,
    taskPrefix(provider, accountId),
  );
  store.dispatch({
    type: SET_ACCOUNT_TASKS,
    payload: { provider, id: accountId, lists: record.lists, tasks },
  });
};

const commitAll = () => records.forEach((record) => commit(record.accountProvider, record.accountId));

const saveRecord = (record) => {
  records.set(record.key, record);
  storage.put(record);
};

// --- Fetching ----------------------------------------------------------------

const syncGoogleList = async (accountId, list, cursor, isFull) => {
  const fetchedAt = new Date().toISOString();
  if (!isFull && cursor) {
    const updatedMin = new Date(new Date(cursor).getTime() - GOOGLE_UPDATED_SKEW_MS).toISOString();
    return { changed: await fetchGoogleTasks(accountId, list, { updatedMin }), cursor: fetchedAt };
  }
  return { all: await fetchGoogleTasks(accountId, list), cursor: fetchedAt };
};

// Graph answers 410 (syncStateNotFound / resyncRequired) once a delta link
// is too old to continue from.
const isDeltaExpired = (error) =>
  error?.response?.status === 410 ||
  /syncStateNotFound|resyncRequired|SyncStateInvalid/i.test(error?.response?.data?.error?.code || "");

const syncMicrosoftList = async (accountId, list, cursor, isFull) => {
  let deltaLink = cursor;
  if (!isFull && cursor) {
    try {
      const delta = await fetchMicrosoftTaskDelta(accountId, list, cursor);
      return {
        changed: await withChecklistItems(accountId, list, delta.changed),
        removedIds: delta.removedIds,
        cursor: delta.deltaLink || cursor,
      };
    } catch (error) {
      if (!isDeltaExpired(error)) throw error;
      deltaLink = null;
    }
  }
  // A new delta link (none yet, or the old one expired) is taken before the
  // full fetch, so anything changing during it is picked up by the next
  // delta. A link still good is kept.
  if (!deltaLink) deltaLink = (await fetchMicrosoftTaskDelta(accountId, list, null)).deltaLink;
  return { all: await fetchMicrosoftTasks(accountId, list), cursor: deltaLink };
};

const syncNow = async (provider, accountId, { full, fresh }) => {
  const key = accountKey(provider, accountId);
  const startedAt = Date.now();
  const previous = records.get(key) || emptyRecord(provider, accountId);
  const isFull =
    full ||
    (fresh && provider === "outlook") ||
    !previous.fullSyncedAt ||
    startedAt - previous.fullSyncedAt > FULL_SYNC_EVERY_MS;

  const lists =
    provider === "google" ? await fetchGoogleTaskLists(accountId) : await fetchMicrosoftTaskLists(accountId);
  const syncList = provider === "google" ? syncGoogleList : syncMicrosoftList;
  const results = await Promise.all(
    lists.map((list) => syncList(accountId, list, previous.cursors[list.id], isFull)),
  );

  const listIds = new Set(lists.map((list) => list.id));
  let tasks = previous.tasks.filter((task) => listIds.has(task.listId));
  const cursors = {};
  lists.forEach((list, index) => {
    const result = results[index];
    tasks = result.all
      ? replaceListTasks(tasks, list.id, result.all)
      : mergeChangedTasks(tasks, list.id, result.changed, result.removedIds);
    cursors[list.id] = result.cursor;
  });

  // The record may have taken local changes while this ran (a mutation's
  // confirmed answer); this fetch may predate them, so they're kept.
  const latest = records.get(key);
  const confirmedSince = [...overrides.entries()]
    .filter(([taskKey, override]) => taskKey.startsWith(taskPrefix(provider, accountId)) && override.confirmedAt >= startedAt)
    .map(([taskKey]) => taskKey);
  if (latest && confirmedSince.length) {
    tasks = upsertTasks(tasks, latest.tasks.filter((task) => confirmedSince.includes(task.key)));
  }

  let record = {
    ...previous,
    lists,
    tasks,
    cursors,
    fullSyncedAt: isFull ? startedAt : previous.fullSyncedAt,
    syncedAt: Date.now(),
  };

  if (provider === "google") {
    rules = await getRepeatRules();
    // Repeating tasks completed elsewhere (Google's own apps) get their next
    // task here.
    for (const list of lists) {
      const listTasks = composeAccountTasks(
        { ...record, tasks: record.tasks.filter((task) => task.listId === list.id) },
        { rules },
      );
      // eslint-disable-next-line no-await-in-loop
      const created = await spawnNextGoogleTasks(accountId, list, listTasks);
      if (created.length) record = { ...record, tasks: upsertTasks(record.tasks, created) };
    }
    rules = await getRepeatRules();
    if (isFull) {
      const prefix = taskPrefix(provider, accountId);
      const pruned = pruneRepeatRules(
        rules,
        record.tasks.map((task) => task.key),
        (taskKey) => taskKey.startsWith(prefix),
        startedAt,
      );
      if (Object.keys(pruned).length !== Object.keys(rules).length) {
        rules = pruned;
        await saveRepeatRules(pruned);
      }
    }
  }

  saveRecord(record);
  settledOverrideKeys(overrides, startedAt)
    .filter((taskKey) => taskKey.startsWith(taskPrefix(provider, accountId)))
    .forEach((taskKey) => overrides.delete(taskKey));
  commit(provider, accountId);
};

// --- Public: syncing ---------------------------------------------------------

// Syncs one account's tasks. Resolves { ok, skipped?, offline?, error? } and
// never rejects. An account without tasks access is skipped (its access
// status, which the UI shows, says why) — that's not a failure.
// `fresh` (the default): someone is looking, so To Do is fetched in full
// rather than trusted to its delta; the background poll passes false.
export const syncAccountTasks = (provider, accountId, { full = false, fresh = true } = {}) => {
  const key = accountKey(provider, accountId);
  if (inflight.has(key)) return inflight.get(key);

  // Registered before any of it runs: the first token request dispatches,
  // and the store subscription below must find this run already listed.
  attemptedThisSession.add(key);
  const run = Promise.resolve()
    .then(async () => {
      if (!isOnline()) return { ok: false, offline: true };
      setSync(provider, accountId, { status: "syncing" });
      try {
        await syncNow(provider, accountId, { full, fresh });
        setSync(provider, accountId, { status: "done", lastSyncedAt: Date.now(), error: null });
        return { ok: true };
      } catch (error) {
        if (error instanceof TasksAccessError && error.tasksStatus === "needsConsent") {
          setSync(provider, accountId, { status: "done", error: null });
          return { ok: true, skipped: true };
        }
        console.log(`Unable to sync ${provider} tasks for ${accountId}:`, error);
        setSync(provider, accountId, { status: "error", error: error?.message || "error" });
        return { ok: false, error };
      }
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, run);
  return run;
};

const taskAccounts = () =>
  TASK_ACCOUNT_PROVIDERS.flatMap((provider) => selectActiveAccounts(store.getState(), provider));

const SKIPPED_ACCESS = new Set(["needsConsent", "signedOut"]);

// Syncs every account with tasks (or only `provider`'s / one account's).
// Accounts known to lack tasks access are left alone. Resolves one
// { account, ok, ... } per account.
export const syncAllTasks = async ({ provider, accountId, full = false } = {}) => {
  const { access } = store.getState().tasks;
  const accounts = taskAccounts().filter(
    (account) =>
      (!provider || account.provider === provider) &&
      (!accountId || account.id === accountId) &&
      !SKIPPED_ACCESS.has(access[accountKey(account.provider, account.id)]),
  );
  return Promise.all(
    accounts.map(async (account) => ({
      account,
      ...(await syncAccountTasks(account.provider, account.id, { full })),
    })),
  );
};

// The background poll: accounts not synced for a couple of minutes.
export const refreshTasksIfStale = () => {
  if (!isStarted) return;
  const { sync } = store.getState().tasks;
  const now = Date.now();
  taskAccounts().forEach((account) => {
    const lastSyncedAt = sync[accountKey(account.provider, account.id)]?.lastSyncedAt || 0;
    if (now - lastSyncedAt > BACKGROUND_MIN_INTERVAL_MS) {
      const { access } = store.getState().tasks;
      if (!SKIPPED_ACCESS.has(access[accountKey(account.provider, account.id)])) {
        syncAccountTasks(account.provider, account.id, { fresh: false });
      }
    }
  });
};

// --- Public: local changes (taskMutations.js) ---------------------------------

const recordOf = (task) =>
  [...records.values()].find(
    (record) => record.provider === task.provider && record.accountId === task.accountId,
  );

export const getTaskList = (task) => recordOf(task)?.lists.find((list) => list.id === task.listId) || null;

export const getAccountTaskLists = (provider, accountId) =>
  records.get(accountKey(provider, accountId))?.lists || [];

// Shows `task` (a whole top-level task) as changed, before the provider has
// answered.
export const showLocalTask = (task) => {
  overrides.set(task.key, { task, setAt: Date.now(), confirmedAt: null });
  const record = recordOf(task);
  if (record) commit(record.accountProvider, record.accountId);
};

export const hideLocalTask = (task) => {
  overrides.set(task.key, { task, setAt: Date.now(), confirmedAt: null, removed: true });
  const record = recordOf(task);
  if (record) commit(record.accountProvider, record.accountId);
};

// The provider took the change: `saved` (flat for Google, the task and its
// subtasks; whole tasks for Microsoft) goes into the cache, `removedKeys`
// out of it, and the shown version becomes the cached one.
// `moveSubtasksTo`: the list a Google task was moved to — its subtasks go
// with it (Google moves them too).
export const confirmLocalTask = (task, { saved = [], removedKeys = [], moveSubtasksTo } = {}) => {
  const record = recordOf(task);
  if (!record) return;
  const removed = new Set(removedKeys);
  const next = {
    ...record,
    tasks: upsertTasks(record.tasks, saved)
      .filter((item) => !removed.has(item.key))
      .map((item) =>
        moveSubtasksTo && item.parentId === task.id ? { ...item, listId: moveSubtasksTo } : item,
      ),
  };
  saveRecord(next);
  const composed = composeAccountTasks(next, { rules }).find((item) => item.key === task.key);
  const now = Date.now();
  if (composed) overrides.set(task.key, { task: composed, setAt: now, confirmedAt: now });
  else overrides.set(task.key, { task, setAt: now, confirmedAt: now, removed: true });
  commit(record.accountProvider, record.accountId);
};

// The provider refused: back to what's cached.
export const revertLocalTask = (task) => {
  overrides.delete(task.key);
  const record = recordOf(task);
  if (record) commit(record.accountProvider, record.accountId);
};

export const reloadRepeatRules = async () => {
  rules = await getRepeatRules();
  commitAll();
};

// --- Following the store -------------------------------------------------------

const purge = (key) => {
  records.delete(key);
  storage.remove([key]);
  attemptedThisSession.delete(key);
  const [provider, ...rest] = key.split(":");
  store.dispatch({ type: REMOVE_ACCOUNT_TASKS, payload: { provider, id: rest.join(":") } });
};

// Accounts that are gone lose their cached tasks; newly usable ones sync.
const reconcileAccounts = () => {
  if (!isStarted) return;
  const known = knownAccountKeys();
  [...records.keys()].forEach((key) => {
    if (!known.has(key)) purge(key);
  });
  const { access } = store.getState().tasks;
  taskAccounts().forEach((account) => {
    const key = accountKey(account.provider, account.id);
    if (!attemptedThisSession.has(key) && !inflight.has(key) && !SKIPPED_ACCESS.has(access[key])) {
      syncAccountTasks(account.provider, account.id);
    }
  });
};

let lastAccounts = store.getState().accounts;
let lastAccess = store.getState().tasks.access;

store.subscribe(() => {
  const { accounts, tasks } = store.getState();
  if (accounts !== lastAccounts) {
    lastAccounts = accounts;
    reconcileAccounts();
  }
  if (tasks.access !== lastAccess) {
    const previous = lastAccess;
    lastAccess = tasks.access;
    // Just connected (Connect tasks, or access found again): fetch straight
    // away — in full after a fresh consent. A sync already running for the
    // account is joined instead.
    Object.entries(tasks.access).forEach(([key, status]) => {
      if (status === "connected" && previous[key] !== "connected" && isStarted) {
        const [provider, ...rest] = key.split(":");
        syncAccountTasks(provider, rest.join(":"), { full: SKIPPED_ACCESS.has(previous[key]) });
      }
    });
  }
});

if (typeof window !== "undefined") {
  window.addEventListener("online", () => {
    if (isStarted) syncAllTasks();
  });
}

storage.loadAll().then(async (stored) => {
  rules = await getRepeatRules();
  stored.forEach((record) => {
    if (!records.has(record.key)) records.set(record.key, record);
  });
  isHydrated = true;
  // Until the accounts are restored only those already known are shown; the
  // rest wait for startTaskSync to decide.
  const known = knownAccountKeys();
  records.forEach((record) => {
    if (known.has(record.key)) commit(record.accountProvider, record.accountId);
  });
  store.dispatch({ type: TASKS_HYDRATED });
  if (isStarted) reconcileAccounts();
});

// Lets the cache fetch, once the accounts have been restored (their tokens
// refreshed). Until then whatever is cached is shown.
export const startTaskSync = () => {
  isStarted = true;
  if (isHydrated) {
    const known = knownAccountKeys();
    records.forEach((record) => {
      if (known.has(record.key)) commit(record.accountProvider, record.accountId);
    });
  }
  reconcileAccounts();
};
