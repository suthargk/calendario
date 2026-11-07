import axios from "axios";

import { SET_TASKS_ACCESS } from "../../actions";
import store from "../../reducers";
import { accountKey, DEFAULT_ACCOUNT_ID } from "../../selectors/accounts";
import { requestTasksConnect, requestTasksToken } from "../accountBridge";
import { withRateLimitRetry } from "../serviceHelpers";

// Tokens for an account's tasks, from the background worker (which owns every
// OAuth window and refresh — see background/tasksAccess.js), and the
// per-account access status the UI shows ("Connect tasks" and so on).
// `provider` here is the account's: "google" or "outlook".

const tokens = new Map();

const setAccess = (provider, accountId, status) =>
  store.dispatch({
    type: SET_TASKS_ACCESS,
    payload: { provider, id: accountId || DEFAULT_ACCOUNT_ID, status },
  });

export class TasksAccessError extends Error {
  constructor(status) {
    super(`Tasks access ${status}`);
    this.tasksStatus = status;
  }
}

export const getTasksToken = async (provider, accountId = DEFAULT_ACCOUNT_ID, { forceRefresh = false } = {}) => {
  const key = accountKey(provider, accountId);
  if (!forceRefresh && tokens.has(key)) return tokens.get(key);

  const { accessToken, status } = await requestTasksToken(provider, accountId, { forceRefresh });
  setAccess(provider, accountId, status);
  if (!accessToken) {
    tokens.delete(key);
    throw new TasksAccessError(status);
  }
  tokens.set(key, accessToken);
  return accessToken;
};

// Asks quietly whether the account's tasks can be read, and records the
// answer. Resolves the status.
export const checkTasksAccess = async (provider, accountId = DEFAULT_ACCOUNT_ID) => {
  setAccess(provider, accountId, "checking");
  try {
    await getTasksToken(provider, accountId, { forceRefresh: false });
    return "connected";
  } catch (error) {
    const status = error.tasksStatus || "unavailable";
    setAccess(provider, accountId, status);
    return status;
  }
};

// The consent screen. Resolves true once connected; rejects with the
// bridge's error (code "wrong_account" / "declined" / "not_configured").
export const connectTasks = async (provider, accountId = DEFAULT_ACCOUNT_ID) => {
  const { accessToken } = await requestTasksConnect(provider, accountId);
  tokens.set(accountKey(provider, accountId), accessToken);
  setAccess(provider, accountId, "connected");
  return true;
};

export const forgetTasksToken = (provider, accountId = DEFAULT_ACCOUNT_ID) =>
  tokens.delete(accountKey(provider, accountId));

// What a 403 means: the token lacks the tasks scope (consent withdrawn), or
// something else (API switched off, no To Do mailbox, …).
const isScopeError = (error) => {
  const body = error.response?.data?.error;
  const reason = body?.details?.find((detail) => detail.reason)?.reason || body?.errors?.[0]?.reason;
  const text = `${reason || ""} ${body?.code || ""} ${body?.message || ""}`;
  return /ACCESS_TOKEN_SCOPE_INSUFFICIENT|insufficient.*scope|AccessDenied|Authorization_RequestDenied/i.test(text);
};

// One request to a tasks API with the account's tasks token: a 401 gets one
// fresh token and a retry; a 403 for a missing scope flips the account to
// "needsConsent"; rate limits back off.
export const tasksRequest = async (provider, accountId, config) => {
  const send = async (forceRefresh) => {
    const token = await getTasksToken(provider, accountId, { forceRefresh });
    return axios({
      ...config,
      headers: { ...(config.headers || {}), Authorization: `Bearer ${token}` },
    });
  };

  try {
    return await withRateLimitRetry(() => send(false));
  } catch (error) {
    if (error.response?.status === 401) return withRateLimitRetry(() => send(true));
    if (error.response?.status === 403 && isScopeError(error)) {
      forgetTasksToken(provider, accountId);
      setAccess(provider, accountId, "needsConsent");
      throw new TasksAccessError("needsConsent");
    }
    throw error;
  }
};
