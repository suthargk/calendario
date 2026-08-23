import { logOutlookDebug } from "./outlookDebugLog";
import { hasChromeIdentity } from "./outlookTokenStorage";

/**
 * Authenticate user via Authorization Code + PKCE flow.
 *
 * The actual interactive flow (chrome.identity.launchWebAuthFlow) runs in
 * the background service worker, not here: launchWebAuthFlow opens a new
 * top-level window that steals focus, which closes the extension's action
 * popup and would kill this promise mid-flight if it ran in the popup's own
 * context. The popup just asks the background worker to do it and waits.
 */
export const authenticateUser = () => {
  if (!hasChromeIdentity()) {
    return Promise.reject(new Error("Chrome Identity API is not available"));
  }

  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(
      { type: "CALENDARIO_OUTLOOK_SIGN_IN" },
      (response) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }
        if (response?.error) {
          reject(new Error(response.error));
          return;
        }
        resolve(response?.accessToken);
      }
    );
  });
};

// Ask the background worker for a token — it owns the single, de-duplicated
// refresh path (see the comment at the top of outlookAuth.js for why that matters).
export const requestTokenFromBackground = (forceRefresh) => {
  if (!hasChromeIdentity()) {
    return Promise.reject(new Error("Chrome Identity API is not available"));
  }

  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(
      { type: "CALENDARIO_OUTLOOK_GET_TOKEN", forceRefresh },
      (response) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }
        if (response?.error) {
          reject(new Error(response.error));
          return;
        }
        resolve(response || {});
      }
    );
  });
};

/**
 * Force a token refresh via the background worker. Used after a 401 from
 * Graph that the background worker's own expiry check didn't catch.
 *
 * The thrown error carries `signedOut` from the background worker so
 * callers can tell a real Microsoft rejection (refresh token revoked or
 * expired — session is actually over) apart from a transient hiccup
 * (network error, 429, 5xx — the refresh token in storage is still good).
 * Only the former should ever clear the user's session.
 */
export const refreshAccessToken = async () => {
  const { accessToken, signedOut } = await requestTokenFromBackground(true);

  if (!accessToken) {
    await logOutlookDebug("popup-force-refresh-failed", { signedOut: !!signedOut });
    const error = new Error("Unable to refresh Outlook token");
    error.signedOut = !!signedOut;
    throw error;
  }

  return accessToken;
};
