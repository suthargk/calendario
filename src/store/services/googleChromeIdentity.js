export const hasChromeIdentity = () =>
  typeof chrome !== "undefined" && chrome.identity;

// Microsoft Edge doesn't support chrome.identity.getAuthToken (it signs in
// with the Chrome profile's Google account). There every Google token comes
// from Google's web sign-in, run by the background worker (its window would
// close the popup) — see background/webIdentity.js. Same check as there.
export const usesWebIdentity = () => {
  if (typeof chrome === "undefined" || !chrome.runtime?.id) return false;
  const brands = navigator.userAgentData?.brands || [];
  return (
    brands.some((entry) => /Edge/i.test(entry.brand)) ||
    /\bEdg\//.test(navigator.userAgent || "") ||
    !chrome.identity?.getAuthToken
  );
};

const askWebIdentity = (message) =>
  new Promise((resolve, reject) => {
    chrome.runtime.sendMessage({ type: "CALENDARIO_WEB_IDENTITY", ...message }, (response) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }
      if (response?.error) {
        reject(new Error(response.error));
        return;
      }
      resolve(response || {});
    });
  });

// Signing out: on Edge, also forget which Google account signed in.
export const forgetWebIdentity = () =>
  usesWebIdentity() ? askWebIdentity({ action: "forget" }).catch(() => {}) : Promise.resolve();

// `scopes`, when given, replaces the manifest's scope list for this token —
// Chrome keeps a separate token (and a separate consent) per scope set, so a
// feature can ask for extra access on first use without touching the
// calendar sign-in everyone already has.
export const getChromeAuthToken = ({ interactive = false, scopes } = {}) => {
  if (usesWebIdentity()) {
    return askWebIdentity({ action: "get", interactive, scopes }).then(({ token }) => {
      if (!token) throw new Error("Google did not return an access token");
      return token;
    });
  }
  return new Promise((resolve, reject) => {
    if (!hasChromeIdentity() || !chrome.identity.getAuthToken) {
      reject(new Error("Chrome Identity API is not available"));
      return;
    }

    chrome.identity.getAuthToken({ interactive, ...(scopes && { scopes }) }, (token) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }

      if (!token) {
        reject(new Error("Google did not return an access token"));
        return;
      }

      resolve(token);
    });
  });
};

export const removeCachedChromeToken = (token) => {
  if (usesWebIdentity()) return token ? askWebIdentity({ action: "remove", token }).catch(() => {}) : Promise.resolve();
  return new Promise((resolve) => {
    if (!token || !hasChromeIdentity() || !chrome.identity.removeCachedAuthToken) {
      resolve();
      return;
    }

    chrome.identity.removeCachedAuthToken({ token }, () => {
      resolve();
    });
  });
};

// Empties Chrome's token cache for every scope set at once. Signing out
// revokes the Google grant behind all of them, so keeping any is keeping a
// token that no longer works.
export const clearAllCachedChromeTokens = () => {
  if (usesWebIdentity()) return askWebIdentity({ action: "clear" }).catch(() => {});
  return new Promise((resolve) => {
    if (!hasChromeIdentity() || !chrome.identity.clearAllCachedAuthTokens) {
      resolve();
      return;
    }

    chrome.identity.clearAllCachedAuthTokens(() => {
      resolve();
    });
  });
};
