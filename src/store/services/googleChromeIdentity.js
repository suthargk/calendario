export const hasChromeIdentity = () =>
  typeof chrome !== "undefined" && chrome.identity;

// `scopes`, when given, replaces the manifest's scope list for this token —
// Chrome keeps a separate token (and a separate consent) per scope set, so a
// feature can ask for extra access on first use without touching the
// calendar sign-in everyone already has.
export const getChromeAuthToken = ({ interactive = false, scopes } = {}) => {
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
