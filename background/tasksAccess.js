/* exported getTasksAccessToken, connectTasksAccess, TasksWrongAccountError,
   TasksDeclinedError */

// Access to an account's tasks (Google Tasks / Microsoft To Do). It's a
// separate permission from the calendar one, asked for only when the user
// connects tasks, so existing sign-ins never break:
//
//  - Google, default account: Chrome's identity API keeps a token (and a
//    consent) per scope set, so the tasks scope gets its own token the same
//    way contacts do (src/store/services/googlePeople.js).
//  - Google, added accounts: the web sign-in, asked for the tasks scope alone
//    and stored apart from the calendar token.
//  - Outlook: one refresh token serves every consented scope, so after the
//    user consents the account's tokens carry Tasks.ReadWrite as well (see
//    getOutlookScopes in outlookTokenRefresh.js) — and the calendar falls
//    back to its own scopes if that consent is ever withdrawn.
//
// Every lookup resolves { accessToken, status }, status being "connected",
// "needsConsent" (show Connect tasks), "signedOut" (the account itself needs
// reconnecting) or "unavailable" (a transient failure — try again later).

class TasksWrongAccountError extends Error {}
class TasksDeclinedError extends Error {}

const connected = (accessToken) => ({ accessToken, status: "connected" });
const withStatus = (status) => ({ accessToken: null, status });

// --- Google, default account -----------------------------------------------

// What Chrome says when the scope was never granted (or was revoked), or the
// browser isn't signed in to Google — all things Connect tasks can fix — as
// opposed to being offline ("OAuth2 request failed: Connection failed").
const isChromeConsentError = (message) =>
  /not granted|revoked|did not approve|interaction|consent|canceled|cancelled|not signed in/i.test(
    message || "",
  );

const getChromeTasksToken = (interactive) =>
  usesWebIdentity() ? getWebIdentityToken({ interactive, scopes: [GOOGLE_TASKS_SCOPE] }) : new Promise((resolve, reject) => {
    if (!chrome.identity?.getAuthToken) {
      reject(new Error("Chrome Identity API is not available"));
      return;
    }
    chrome.identity.getAuthToken({ interactive, scopes: [GOOGLE_TASKS_SCOPE] }, (token) => {
      if (chrome.runtime.lastError || !token) {
        reject(new Error(chrome.runtime.lastError?.message || "No token returned"));
        return;
      }
      resolve(token);
    });
  });

const getDefaultGoogleTasksToken = async ({ forceRefresh }) => {
  try {
    let token = await getChromeTasksToken(false);
    if (forceRefresh) {
      await removeCachedToken(token);
      token = await getChromeTasksToken(false);
    }
    return connected(token);
  } catch (error) {
    return withStatus(isChromeConsentError(error.message) ? "needsConsent" : "unavailable");
  }
};

// --- Google, added accounts ------------------------------------------------

const setGoogleTasksToken = (accountId, accessToken, expiresInSeconds) =>
  setStorageValues({
    [scopedKey(GOOGLE_TASKS_TOKEN_KEY, accountId)]: accessToken,
    [scopedKey(GOOGLE_TASKS_EXPIRES_AT_KEY, accountId)]: accessToken
      ? Date.now() + expiresInSeconds * 1000
      : null,
  });

const getGoogleAccountEmail = async (accountId) => {
  const registry = await getAccountsRegistry();
  return registry.google.find((account) => account.id === accountId)?.email || null;
};

const googleTasksRenewPromises = new Map();

// Same silent renewal as renewGoogleAccountToken, for the tasks token.
const renewGoogleTasksToken = (accountId) => {
  if (!googleTasksRenewPromises.has(accountId)) {
    const attempt = (async () => {
      try {
        const { accessToken, expiresIn } = await runGoogleWebAuthFlow({
          interactive: false,
          prompt: "none",
          loginHint: await getGoogleAccountEmail(accountId),
          scope: GOOGLE_TASKS_SCOPE,
        });
        await setGoogleTasksToken(accountId, accessToken, expiresIn);
        return { accessToken, definitive: false };
      } catch (error) {
        const definitive =
          !!error?.oauthError ||
          error instanceof GoogleWebAuthNotConfiguredError ||
          /interaction required/i.test(error?.message || "");
        return { accessToken: null, definitive };
      }
    })().finally(() => googleTasksRenewPromises.delete(accountId));
    googleTasksRenewPromises.set(accountId, attempt);
  }
  return googleTasksRenewPromises.get(accountId);
};

const getAddedGoogleTasksToken = async ({ accountId, forceRefresh }) => {
  if (!(await getStorageValue(scopedKey(GOOGLE_TASKS_GRANTED_KEY, accountId), false))) {
    return withStatus("needsConsent");
  }
  const accessToken = await getStorageValue(scopedKey(GOOGLE_TASKS_TOKEN_KEY, accountId), null);
  const expiresAt = await getStorageValue(scopedKey(GOOGLE_TASKS_EXPIRES_AT_KEY, accountId), null);
  const isExpired = !expiresAt || Date.now() > Number(expiresAt) - 60000;
  if (accessToken && !isExpired && !forceRefresh) return connected(accessToken);

  const renewed = await renewGoogleTasksToken(accountId);
  if (renewed.accessToken) return connected(renewed.accessToken);
  if (renewed.definitive) {
    await setGoogleTasksToken(accountId, null, 0);
    return withStatus("needsConsent");
  }
  return withStatus("unavailable");
};

// --- Outlook ---------------------------------------------------------------

const hasOutlookTasksGrant = (accountId) =>
  getStorageValue(scopedKey(OUTLOOK_TASKS_GRANTED_KEY, accountId), false);

const getOutlookTasksToken = async ({ accountId, forceRefresh }) => {
  if (!(await hasOutlookTasksGrant(accountId))) return withStatus("needsConsent");
  const { accessToken, signedOut } = await getValidOutlookAccessToken({ accountId, forceRefresh });
  // The refresh itself may just have found the tasks consent gone.
  if (!(await hasOutlookTasksGrant(accountId))) return withStatus("needsConsent");
  if (accessToken) return connected(accessToken);
  return withStatus(signedOut ? "signedOut" : "unavailable");
};

// --- Public ----------------------------------------------------------------

const getTasksAccessToken = ({ provider, accountId = DEFAULT_ACCOUNT_ID, forceRefresh = false }) => {
  if (provider === "outlook") return getOutlookTasksToken({ accountId, forceRefresh });
  if (provider !== "google") return Promise.resolve(withStatus("needsConsent"));
  return accountId === DEFAULT_ACCOUNT_ID
    ? getDefaultGoogleTasksToken({ forceRefresh })
    : getAddedGoogleTasksToken({ accountId, forceRefresh });
};

const sameEmail = (a, b) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

// Shows the provider's consent screen for this one account's tasks.
// Resolves { accessToken }; rejects with TasksWrongAccountError when the user
// signed in as somebody else (nothing is stored then), or TasksDeclinedError
// when the permission wasn't given.
const connectTasksAccess = async ({ provider, accountId = DEFAULT_ACCOUNT_ID }) => {
  if (provider === "outlook") {
    const expected = await getStorageValue(scopedKey(OUTLOOK_LOGIN_HINT_KEY, accountId), null);
    const result = await runOutlookAuthCodeFlow({
      interactive: true,
      // No prompt: Microsoft shows the consent screen only for what this
      // account hasn't agreed to yet, and the login hint picks the account.
      prompt: "",
      loginHint: expected,
      scope: `${OUTLOOK_SCOPES} ${OUTLOOK_TASKS_SCOPE}`,
    });
    if (expected && result.loginHint && !sameEmail(expected, result.loginHint)) {
      throw new TasksWrongAccountError(expected);
    }
    if (!/Tasks\.ReadWrite/i.test(result.tokenResponse.scope || "")) {
      throw new TasksDeclinedError("Tasks permission was not granted");
    }
    await storeOutlookSession(accountId, result);
    await setStorageValues({ [scopedKey(OUTLOOK_TASKS_GRANTED_KEY, accountId)]: true });
    await logOutlookDebug("tasks-grant-added", { accountId });
    return { accessToken: result.tokenResponse.access_token };
  }

  if (provider !== "google") throw new TasksDeclinedError("Tasks aren't available for this account");

  if (accountId === DEFAULT_ACCOUNT_ID) {
    try {
      return { accessToken: await getChromeTasksToken(true) };
    } catch (error) {
      throw new TasksDeclinedError(error.message);
    }
  }

  const expected = await getGoogleAccountEmail(accountId);
  const { accessToken, expiresIn } = await runGoogleWebAuthFlow({
    interactive: true,
    prompt: "consent",
    loginHint: expected,
    scope: GOOGLE_TASKS_SCOPE,
  });
  // include_granted_scopes folds this account's earlier userinfo grant into
  // the token, so it can say whose it is. If it can't, it's accepted — the
  // login hint already pointed Google at the right account.
  const profile = await fetchJson("https://www.googleapis.com/oauth2/v2/userinfo", accessToken).catch(
    () => null,
  );
  if (expected && profile?.email && !sameEmail(expected, profile.email)) {
    throw new TasksWrongAccountError(expected);
  }
  await setGoogleTasksToken(accountId, accessToken, expiresIn);
  await setStorageValues({ [scopedKey(GOOGLE_TASKS_GRANTED_KEY, accountId)]: true });
  return { accessToken };
};
