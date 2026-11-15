// Google token storage/refresh via chrome.identity.getAuthToken — Chrome
// owns the refresh grant here, so there's no PKCE/authorization-code flow
// to hand-roll (contrast with Outlook/Zoom below, which have no
// chrome.identity equivalent).
/* exported getStoredToken, setStoredToken, removeCachedToken, getAuthToken */

const getStoredToken = () =>
  new Promise((resolve) => {
    chrome.storage.local.get([ACCESS_TOKEN_KEY], (result) => {
      resolve(result[ACCESS_TOKEN_KEY] || null);
    });
  });

const setStoredToken = (token) =>
  new Promise((resolve) => {
    chrome.storage.local.set({ [ACCESS_TOKEN_KEY]: token }, () => resolve());
  });

const removeCachedToken = (token) =>
  usesWebIdentity() ? removeWebIdentityToken(token) : new Promise((resolve) => {
    if (!token || !chrome.identity?.removeCachedAuthToken) {
      resolve();
      return;
    }
    chrome.identity.removeCachedAuthToken({ token }, () => resolve());
  });

// Edge has no Chrome sign-in to borrow: web sign-in instead (webIdentity.js).
const getAuthToken = ({ interactive = false } = {}) =>
  usesWebIdentity() ? getWebIdentityToken({ interactive }) : new Promise((resolve, reject) => {
    if (!chrome.identity?.getAuthToken) {
      reject(new Error("Chrome Identity API is not available"));
      return;
    }
    chrome.identity.getAuthToken({ interactive }, (token) => {
      if (chrome.runtime.lastError || !token) {
        reject(chrome.runtime.lastError || new Error("No token returned"));
        return;
      }
      resolve(token);
    });
  });

// --- Added Google accounts. Chrome's identity API only ever signs in the
// Chrome profile's own account, so every Google account beyond the default
// one goes through Google's web sign-in instead (launchWebAuthFlow). That
// needs a "Web application" OAuth client whose authorized redirect URI is
// this extension's https://<extension-id>.chromiumapp.org/ — the Chrome
// Extension client in manifest.oauth2 can't be used for it. It's read from
// manifest.google_web.client_id; see GOOGLE_AUTH_SETUP.md.
//
// Google only issues refresh tokens to confidential clients, so these are
// implicit-flow access tokens (~1h). They're renewed silently with
// prompt=none + login_hint, which works for as long as the browser stays
// signed in to that Google account — once it doesn't, the account is
// flagged for reconnecting in Settings.
/* exported runGoogleWebAuthFlow, setGoogleAccountToken, getValidGoogleAccessToken,
   GoogleWebAuthNotConfiguredError */

const getGoogleWebClientId = () => chrome.runtime.getManifest().google_web?.client_id;

class GoogleWebAuthNotConfiguredError extends Error {}

// `scope` defaults to the calendar sign-in's; connecting tasks asks for the
// tasks scope on its own (include_granted_scopes folds earlier grants in).
const runGoogleWebAuthFlow = async ({ interactive, prompt, loginHint, scope = GOOGLE_WEB_SCOPES }) => {
  const clientId = getGoogleWebClientId();
  if (!clientId || clientId.startsWith("YOUR_")) {
    throw new GoogleWebAuthNotConfiguredError(
      "Adding more Google accounts needs a Google web OAuth client ID in manifest.json's google_web.client_id field.",
    );
  }

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: chrome.identity.getRedirectURL(),
    response_type: "token",
    scope,
    include_granted_scopes: "true",
    ...(prompt ? { prompt } : {}),
    ...(loginHint ? { login_hint: loginHint } : {}),
  });

  const redirectURL = await new Promise((resolve, reject) => {
    chrome.identity.launchWebAuthFlow(
      {
        url: `${GOOGLE_AUTHORIZE_ENDPOINT}?${params.toString()}`,
        interactive,
        // Same grace window as the Outlook silent flow: Google's page can
        // run a few redirects before landing on the redirect URI.
        abortOnLoadForNonInteractive: false,
        timeoutMsForNonInteractive: 20000,
      },
      (url) => {
        if (chrome.runtime.lastError || !url) {
          reject(
            new Error(chrome.runtime.lastError?.message || "Authentication cancelled or failed"),
          );
          return;
        }
        resolve(url);
      },
    );
  });

  // The implicit flow answers in the URL fragment.
  const answer = new URLSearchParams(new URL(redirectURL).hash.slice(1));
  const error = answer.get("error");
  if (error) {
    const err = new Error(`OAuth error: ${error}`);
    err.oauthError = error;
    throw err;
  }
  const accessToken = answer.get("access_token");
  if (!accessToken) throw new Error("Access token not found in redirect URL");

  return { accessToken, expiresIn: Number(answer.get("expires_in")) || 3600 };
};

const setGoogleAccountToken = (accountId, accessToken, expiresInSeconds) =>
  setStorageValues({
    [scopedKey(ACCESS_TOKEN_KEY, accountId)]: accessToken,
    [scopedKey(GOOGLE_TOKEN_EXPIRES_AT_KEY, accountId)]: accessToken
      ? Date.now() + expiresInSeconds * 1000
      : null,
  });

const googleRenewPromises = new Map();

// Silently renews an added account's token. Resolves { accessToken,
// definitive } like silentOutlookReauth: `definitive` means Google (or
// Chrome) said the user has to sign in again.
const renewGoogleAccountToken = (accountId) => {
  if (!googleRenewPromises.has(accountId)) {
    const attempt = (async () => {
      const registry = await getAccountsRegistry();
      const entry = registry.google.find((account) => account.id === accountId);
      try {
        const { accessToken, expiresIn } = await runGoogleWebAuthFlow({
          interactive: false,
          prompt: "none",
          loginHint: entry?.email,
        });
        await setGoogleAccountToken(accountId, accessToken, expiresIn);
        return { accessToken, definitive: false };
      } catch (error) {
        const definitive =
          !!error?.oauthError ||
          error instanceof GoogleWebAuthNotConfiguredError ||
          /interaction required/i.test(error?.message || "");
        return { accessToken: null, definitive };
      }
    })().finally(() => googleRenewPromises.delete(accountId));
    googleRenewPromises.set(accountId, attempt);
  }
  return googleRenewPromises.get(accountId);
};

// Same { accessToken, signedOut } contract as getValidOutlookAccessToken.
const getValidGoogleAccessToken = async ({ accountId = DEFAULT_ACCOUNT_ID, forceRefresh = false } = {}) => {
  if (accountId === DEFAULT_ACCOUNT_ID) {
    const stored = await getStoredToken();
    if (stored && !forceRefresh) return { accessToken: stored, signedOut: false };
    if (!stored && !forceRefresh) return { accessToken: null, signedOut: true };

    await removeCachedToken(stored);
    const fresh = await getAuthToken({ interactive: false }).catch(() => null);
    if (fresh) await setStoredToken(fresh);
    return { accessToken: fresh, signedOut: false };
  }

  const tokenKey = scopedKey(ACCESS_TOKEN_KEY, accountId);
  const accessToken = await getStorageValue(tokenKey, null);
  const expiresAt = await getStorageValue(scopedKey(GOOGLE_TOKEN_EXPIRES_AT_KEY, accountId), null);
  const isExpired = !expiresAt || Date.now() > Number(expiresAt) - 60000;
  if (accessToken && !isExpired && !forceRefresh) return { accessToken, signedOut: false };

  // No token at all and no registry entry: this account was never (or is
  // no longer) connected.
  const registry = await getAccountsRegistry();
  if (!registry.google.some((account) => account.id === accountId)) {
    return { accessToken: null, signedOut: true };
  }

  const renewed = await renewGoogleAccountToken(accountId);
  if (renewed.accessToken) return { accessToken: renewed.accessToken, signedOut: false };
  if (renewed.definitive) {
    await setGoogleAccountToken(accountId, null, 0);
    return { accessToken: null, signedOut: true };
  }
  return { accessToken: null, signedOut: false };
};
