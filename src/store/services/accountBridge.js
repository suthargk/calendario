import { DEFAULT_ACCOUNT_ID } from "../selectors/accounts";

// Messages to the background worker, which owns every OAuth window and
// refresh token except the default Google account's (Chrome's identity API
// handles that one in-page). launchWebAuthFlow opens a window that steals
// focus and closes the action popup, so a sign-in running in the popup's own
// context would die mid-flight; the worker also funnels refreshes through
// one de-duplicated path per account, since Microsoft rotates the refresh
// token on every use and two independent refreshers would race.
const sendToBackground = (message) => {
  if (typeof chrome === "undefined" || !chrome.runtime?.sendMessage) {
    return Promise.reject(new Error("Chrome runtime is not available"));
  }

  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(message, (response) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }
      if (response?.error) {
        const error = new Error(response.error);
        if (response.code) error.code = response.code;
        if (response.email) error.email = response.email;
        reject(error);
        return;
      }
      resolve(response || {});
    });
  });
};

// Resolves { accessToken, signedOut } — see getValidAccountToken in
// background/accountTokens.js for what `signedOut` means.
export const requestAccountToken = (
  provider,
  accountId = DEFAULT_ACCOUNT_ID,
  { forceRefresh = false, interactiveFallback = false } = {},
) =>
  sendToBackground({
    type: "CALENDARIO_ACCOUNT_GET_TOKEN",
    provider,
    accountId,
    forceRefresh,
    interactiveFallback,
  });

// Runs a provider's interactive sign-in in the background worker.
//  - `accountId`: which slot the tokens are stored under — the default
//    account's legacy keys, a new id for an added account, or an existing
//    account's own id when reconnecting it.
//  - `existingEmails`: accounts already connected for this provider; signing
//    into one of those again is refused (error code "duplicate") rather
//    than connecting the same account twice.
//  - `loginHint`: pre-selects the account on the provider's sign-in page
//    (used when reconnecting).
// Resolves { accountId, accessToken, profile }.
export const requestAccountSignIn = ({ provider, accountId, existingEmails = [], loginHint }) =>
  sendToBackground({
    type: "CALENDARIO_ACCOUNT_SIGN_IN",
    provider,
    accountId,
    existingEmails,
    loginHint,
  });

// Clears an added account's tokens and registry entry in the worker.
export const requestAccountSignOut = (provider, accountId) =>
  sendToBackground({ type: "CALENDARIO_ACCOUNT_SIGN_OUT", provider, accountId });

// Tasks access (Google Tasks / Microsoft To Do) — a permission of its own,
// apart from the calendar sign-in (see background/tasksAccess.js). Resolves
// { accessToken, status }: "connected", "needsConsent", "signedOut" or
// "unavailable".
export const requestTasksToken = (provider, accountId = DEFAULT_ACCOUNT_ID, { forceRefresh = false } = {}) =>
  sendToBackground({ type: "CALENDARIO_TASKS_GET_TOKEN", provider, accountId, forceRefresh });

// Shows the provider's consent screen for one account's tasks. Rejects with
// code "wrong_account" (and `email`, the account expected) when the user
// picked a different account, or "declined".
export const requestTasksConnect = (provider, accountId = DEFAULT_ACCOUNT_ID) =>
  sendToBackground({ type: "CALENDARIO_TASKS_CONNECT", provider, accountId });
