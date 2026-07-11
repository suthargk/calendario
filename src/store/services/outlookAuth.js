/**
 * Microsoft OAuth service for Chrome Extension
 * Uses an Authorization Code + PKCE flow against the Microsoft identity
 * platform (chrome.identity has no Outlook-equivalent of getAuthToken).
 *
 * All token acquisition and refresh happens in the background service
 * worker (background.js), never here. Microsoft rotates the refresh token
 * on every use, so this module used to race the background worker's
 * alarm-driven refresh: whichever side refreshed second could be left
 * holding an already-rotated (and therefore rejected) refresh token, which
 * wiped the whole session. Routing every read/refresh through the
 * background worker's single de-duplicated code path eliminates that race.
 *
 * SETUP INSTRUCTIONS: see OUTLOOK_AUTH_SETUP.md
 */

const ACCESS_TOKEN_KEY = "outlook_access_token";
const REFRESH_TOKEN_KEY = "outlook_refresh_token";
const EXPIRES_AT_KEY = "outlook_token_expires_at";

const hasChromeIdentity = () =>
  typeof chrome !== "undefined" && chrome.identity;

const removeStoredValue = async (key) => {
  localStorage.removeItem(key);

  if (chrome.storage && chrome.storage.local) {
    try {
      await new Promise((resolve, reject) => {
        chrome.storage.local.remove([key], () => {
          if (chrome.runtime.lastError) {
            reject(chrome.runtime.lastError);
          } else {
            resolve();
          }
        });
      });
    } catch (error) {
      console.warn("Failed to remove from chrome.storage:", error);
    }
  }
};

export const clearStoredAuth = async () => {
  await removeStoredValue(ACCESS_TOKEN_KEY);
  await removeStoredValue(REFRESH_TOKEN_KEY);
  await removeStoredValue(EXPIRES_AT_KEY);
};

/**
 * Get user info from Microsoft Graph using access token
 */
export const getUserInfo = async (accessToken) => {
  const response = await fetch("https://graph.microsoft.com/v1.0/me", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Failed to fetch user info (${response.status}): ${body}`);
  }

  const info = await response.json();
  return {
    name: info.displayName,
    email: info.mail || info.userPrincipalName,
  };
};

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
// refresh path (see the comment at the top of this file for why that matters).
const requestTokenFromBackground = (forceRefresh) => {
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
 */
export const refreshAccessToken = async () => {
  const { accessToken } = await requestTokenFromBackground(true);

  if (!accessToken) {
    throw new Error("Unable to refresh Outlook token");
  }

  return accessToken;
};

/**
 * Check if user is authenticated. Defers to the background worker, which
 * silently refreshes the stored token there if it's expired.
 */
export const checkAuthStatus = async () => {
  try {
    const { accessToken } = await requestTokenFromBackground(false);

    if (!accessToken) {
      return { isSignedIn: false, accessToken: null };
    }

    return { isSignedIn: true, accessToken };
  } catch (error) {
    console.error("Error checking Outlook auth status:", error);
    return { isSignedIn: false, accessToken: null };
  }
};

/**
 * Sign out the user (clears local tokens; Microsoft has no reliable
 * programmatic revoke endpoint for public/PKCE clients).
 */
export const signOut = async () => {
  await clearStoredAuth();
  return true;
};
