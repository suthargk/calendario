import { REMOVE_ACCOUNT, SET_ACCOUNT_TOKEN } from "../actions";
import store from "../reducers";
import { DEFAULT_ACCOUNT_ID, selectAccount } from "../selectors/accounts";
import { requestAccountToken } from "./accountBridge";
import { clearStoredAuth as clearGoogleStoredAuth, refreshAccessToken as refreshGoogleDefaultToken } from "./googleAuth";
import { clearStoredAuth as clearOutlookStoredAuth } from "./outlookAuth";
import { clearStoredAuth as clearZoomStoredAuth } from "./zoomAuth";

// Token plumbing shared by every Google/Outlook/Zoom request: each one names
// the account it's for, and reads/refreshes that account's own token here.

export const isDefaultAccount = (accountId) =>
  !accountId || accountId === DEFAULT_ACCOUNT_ID;

export const getAccountToken = (provider, accountId) =>
  selectAccount(store.getState(), provider, accountId)?.access_token || null;

export const getAuthHeaders = (provider, accountId) => ({
  Authorization: `Bearer ${getAccountToken(provider, accountId)}`,
});

export const isUnauthorizedError = (error) =>
  !!error?.response && error.response.status === 401;

// Mints a fresh access token for one account and stores it in Redux. The
// default Google account refreshes through Chrome's identity API right here;
// everything else goes through the background worker, which owns those
// refresh tokens (see background/accountTokens.js). Throws with
// `signedOut: true` only when the provider definitively refused — a
// transient failure leaves the account alone.
export const refreshAccountToken = async (provider, accountId) => {
  let accessToken;

  if (provider === "google" && isDefaultAccount(accountId)) {
    accessToken = await refreshGoogleDefaultToken();
  } else {
    const response = await requestAccountToken(provider, accountId, { forceRefresh: true });
    if (!response.accessToken) {
      const error = new Error(`Unable to refresh ${provider} token`);
      error.signedOut = !!response.signedOut;
      throw error;
    }
    accessToken = response.accessToken;
  }

  store.dispatch({
    type: SET_ACCOUNT_TOKEN,
    payload: { provider, id: accountId || DEFAULT_ACCOUNT_ID, access_token: accessToken },
  });
  return accessToken;
};

// One refresh shared by a batch of concurrent requests to the same account —
// several can 401 at once on an expired token, and racing refreshes must be
// avoided (Microsoft rotates refresh tokens on every use).
export const makeRefreshOnce = (provider, accountId) => {
  let refreshPromise = null;
  return () => {
    if (!refreshPromise) refreshPromise = refreshAccountToken(provider, accountId);
    return refreshPromise;
  };
};

export const refreshAuthAndRetry = async (provider, accountId, request) => {
  await refreshAccountToken(provider, accountId);
  return request();
};

const CLEAR_DEFAULT_AUTH = {
  google: () => clearGoogleStoredAuth(),
  outlook: (reason) => clearOutlookStoredAuth(reason),
  zoom: () => clearZoomStoredAuth(),
};

// The account's token is dead for good. The default account is signed out
// the way it always was (its tokens cleared, so the app falls back to the
// login screen once nothing else is connected); an added account stays
// listed in Settings as "reconnect needed" instead of disappearing.
export const markAccountAuthFailed = async (provider, accountId, reason = "auth-failure") => {
  const id = accountId || DEFAULT_ACCOUNT_ID;

  if (isDefaultAccount(id)) {
    await CLEAR_DEFAULT_AUTH[provider](reason);
    store.dispatch({ type: REMOVE_ACCOUNT, payload: { provider, id } });
    return;
  }

  store.dispatch({
    type: SET_ACCOUNT_TOKEN,
    payload: { provider, id, access_token: null, status: "needsReauth" },
  });
};

// For callers that tried refreshAuthAndRetry and got an error: only a
// definitive refusal (or, for Google — whose default-account refresh can't
// tell the two apart — any failure) ends the account's session.
export const handleRefreshFailure = async (provider, accountId, refreshError, reason) => {
  if (provider === "google" || refreshError?.signedOut) {
    console.log(`${provider} token rejected, marking account signed out`);
    await markAccountAuthFailed(provider, accountId, reason);
  } else {
    console.log(`Unable to refresh ${provider} token (transient), keeping session:`, refreshError);
  }
};
