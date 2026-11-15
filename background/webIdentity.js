// Google sign-in where Chrome's own isn't available. chrome.identity.getAuthToken
// signs in with the browser profile's Google account — something only Chrome
// has; Microsoft Edge doesn't support it. There, the default account's token
// (and Tasks', contacts', Drive's) comes from Google's web sign-in instead —
// the same launchWebAuthFlow path added accounts use (runGoogleWebAuthFlow,
// googleAuth.js), which needs this browser's
// https://<extension-id>.chromiumapp.org/ on the google_web client.
//
// Tokens are cached per scope set with their expiry, and renewed silently
// (prompt=none + the signed-in email as login_hint), which works for as long
// as the browser stays signed in to that Google account on the web.
/* exported usesWebIdentity, getWebIdentityToken, removeWebIdentityToken,
   clearWebIdentityTokens, forgetWebIdentity */

const WEB_IDENTITY_TOKENS_KEY = "web_identity_tokens";
const WEB_IDENTITY_EMAIL_KEY = "web_identity_email";

const usesWebIdentity = () => {
  const brands = navigator.userAgentData?.brands || [];
  return (
    brands.some((entry) => /Edge/i.test(entry.brand)) ||
    /\bEdg\//.test(navigator.userAgent || "") ||
    !chrome.identity?.getAuthToken
  );
};

const defaultGoogleScopes = () =>
  chrome.runtime.getManifest().oauth2?.scopes || GOOGLE_WEB_SCOPES.split(" ");

const scopeKeyOf = (scopes) => [...scopes].sort().join(" ");

const webIdentityRequests = new Map();

const fetchGoogleEmail = async (token) => {
  try {
    const response = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: `Bearer ${token}` },
    });
    return response.ok ? (await response.json()).email || null : null;
  } catch {
    return null;
  }
};

// Resolves an access token for `scopes` (the manifest's by default), or
// rejects — with "interaction_required" in the message when only the user can
// fix it, which callers read the way they read Chrome's consent errors.
const getWebIdentityToken = ({ interactive = false, scopes } = {}) => {
  const list = scopes?.length ? scopes : defaultGoogleScopes();
  const key = `${interactive ? "i" : "s"}:${scopeKeyOf(list)}`;
  if (!webIdentityRequests.has(key)) {
    const request = (async () => {
      const tokens = (await getStorageValue(WEB_IDENTITY_TOKENS_KEY, {})) || {};
      const cached = tokens[scopeKeyOf(list)];
      if (cached?.token && Number(cached.expiresAt) - 60000 > Date.now()) return cached.token;

      const email = await getStorageValue(WEB_IDENTITY_EMAIL_KEY, null);
      const scope = list.join(" ");
      let result = null;
      // Nobody has signed in yet: nothing to renew silently.
      if (!email && !interactive) throw new Error("OAuth error: interaction_required");
      if (email) {
        try {
          result = await runGoogleWebAuthFlow({ interactive: false, prompt: "none", loginHint: email, scope });
        } catch (error) {
          if (!interactive) throw error;
        }
      }
      if (!result) {
        result = await runGoogleWebAuthFlow({
          interactive: true,
          prompt: email ? undefined : "select_account",
          loginHint: email || undefined,
          scope,
        });
      }

      const latest = (await getStorageValue(WEB_IDENTITY_TOKENS_KEY, {})) || {};
      latest[scopeKeyOf(list)] = { token: result.accessToken, expiresAt: Date.now() + result.expiresIn * 1000 };
      await setStorageValues({ [WEB_IDENTITY_TOKENS_KEY]: latest });
      // The calendar sign-in's token is also the default account's stored
      // token: an interactive sign-in's window closes the popup that asked
      // for it, and reopening it should find the user signed in.
      if (scopeKeyOf(list) === scopeKeyOf(defaultGoogleScopes())) {
        await setStorageValues({ [ACCESS_TOKEN_KEY]: result.accessToken });
      }
      if (!email) {
        const signedIn = await fetchGoogleEmail(result.accessToken);
        if (signedIn) await setStorageValues({ [WEB_IDENTITY_EMAIL_KEY]: signedIn });
      }
      return result.accessToken;
    })().finally(() => webIdentityRequests.delete(key));
    webIdentityRequests.set(key, request);
  }
  return webIdentityRequests.get(key);
};

// Like chrome.identity.removeCachedAuthToken: the next request mints a new one.
const removeWebIdentityToken = async (token) => {
  if (!token) return;
  const tokens = (await getStorageValue(WEB_IDENTITY_TOKENS_KEY, {})) || {};
  Object.keys(tokens).forEach((key) => {
    if (tokens[key]?.token === token) delete tokens[key];
  });
  await setStorageValues({ [WEB_IDENTITY_TOKENS_KEY]: tokens });
};

// Like chrome.identity.clearAllCachedAuthTokens.
const clearWebIdentityTokens = () => removeStorageValues([WEB_IDENTITY_TOKENS_KEY]);

// Signing out: forget the account too, so the next sign-in asks which one.
const forgetWebIdentity = () => removeStorageValues([WEB_IDENTITY_TOKENS_KEY, WEB_IDENTITY_EMAIL_KEY]);
