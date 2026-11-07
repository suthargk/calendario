import {
  REMOVE_ACCOUNT,
  REMOVE_ACCOUNT_TASKS,
  SET_ACCOUNT_TASKS,
  SET_TASKS_ACCESS,
  SET_TASKS_SYNC,
  TASKS_HYDRATED,
} from "../actions";
import { accountKey } from "../selectors/accounts";

// Tasks from Google Tasks and Microsoft To Do, per connected account (keyed
// by accountKey, e.g. "outlook:default"). Filled by the task cache
// (services/tasks/taskSync.js), never fetched from here.
//
//   access:    { [accountKey]: "checking" | "connected" | "needsConsent"
//                              | "signedOut" | "unavailable" }
//              (an account missing here hasn't been checked this session)
//   byAccount: { [accountKey]: { lists, tasks } }   tasks in the shared shape
//   sync:      { [accountKey]: { status: "syncing" | "done" | "error",
//                                lastSyncedAt, error } }
//   hydrated:  whether the cached copy has been read back yet
const INITIAL_TASKS = {
  access: {},
  byAccount: {},
  sync: {},
  hydrated: false,
};

const without = (map, key) => {
  if (!(key in map)) return map;
  const next = { ...map };
  delete next[key];
  return next;
};

const tasksReducer = (state = INITIAL_TASKS, action) => {
  switch (action.type) {
    case SET_TASKS_ACCESS: {
      const { provider, id, status } = action.payload;
      const key = accountKey(provider, id);
      if (state.access[key] === status) return state;
      return { ...state, access: { ...state.access, [key]: status } };
    }
    case SET_ACCOUNT_TASKS: {
      const { provider, id, lists, tasks } = action.payload;
      return {
        ...state,
        byAccount: { ...state.byAccount, [accountKey(provider, id)]: { lists, tasks } },
      };
    }
    case SET_TASKS_SYNC: {
      const { provider, id, ...patch } = action.payload;
      const key = accountKey(provider, id);
      return { ...state, sync: { ...state.sync, [key]: { ...state.sync[key], ...patch } } };
    }
    case TASKS_HYDRATED:
      return state.hydrated ? state : { ...state, hydrated: true };
    case REMOVE_ACCOUNT_TASKS:
    case REMOVE_ACCOUNT: {
      const key = accountKey(action.payload.provider, action.payload.id);
      return {
        ...state,
        access: without(state.access, key),
        byAccount: without(state.byAccount, key),
        sync: without(state.sync, key),
      };
    }
    default:
      return state;
  }
};

export default tasksReducer;
