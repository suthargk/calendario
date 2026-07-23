/**
 * Zoom OAuth service for Chrome Extension.
 * Uses an Authorization Code + PKCE flow (Zoom has no chrome.identity
 * equivalent of Google's getAuthToken, same as Outlook).
 *
 * All token acquisition and refresh happens in the background service
 * worker (background.js), never here — see the comment at the top of
 * outlookAuth.js for why routing through a single background-owned path
 * matters once a refresh token can be consumed by more than one caller.
 *
 * SETUP INSTRUCTIONS: see ZOOM_AUTH_SETUP.md
 */

const ACCESS_TOKEN_KEY = "zoom_access_token";
const REFRESH_TOKEN_KEY = "zoom_refresh_token";
const EXPIRES_AT_KEY = "zoom_token_expires_at";

const hasChromeIdentity = () => typeof chrome !== "undefined" && chrome.identity;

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

export const getUserInfo = async (accessToken) => {
  const response = await fetch("https://api.zoom.us/v2/users/me", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Failed to fetch user info (${response.status}): ${body}`);
  }

  const info = await response.json();
  return {
    id: info.id,
    name: [info.first_name, info.last_name].filter(Boolean).join(" ") || info.display_name,
    email: info.email,
    picture: info.pic_url || null,
  };
};

/**
 * Authenticate user via Authorization Code + PKCE flow. Runs in the
 * background worker — see the comment above authenticateUser in
 * outlookAuth.js for why this can't run in the popup's own context.
 */
export const authenticateUser = () => {
  if (!hasChromeIdentity()) {
    return Promise.reject(new Error("Chrome Identity API is not available"));
  }

  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage({ type: "CALENDARIO_ZOOM_SIGN_IN" }, (response) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }
      if (response?.error) {
        reject(new Error(response.error));
        return;
      }
      resolve(response?.accessToken);
    });
  });
};

const requestTokenFromBackground = (forceRefresh) => {
  if (!hasChromeIdentity()) {
    return Promise.reject(new Error("Chrome Identity API is not available"));
  }

  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(
      { type: "CALENDARIO_ZOOM_GET_TOKEN", forceRefresh },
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
      },
    );
  });
};

/**
 * Force a token refresh via the background worker. Used after a 401 from
 * the Zoom API that the background worker's own expiry check didn't catch.
 */
export const refreshAccessToken = async () => {
  const { accessToken, signedOut } = await requestTokenFromBackground(true);

  if (!accessToken) {
    const error = new Error("Unable to refresh Zoom token");
    error.signedOut = !!signedOut;
    throw error;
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
    console.error("Error checking Zoom auth status:", error);
    return { isSignedIn: false, accessToken: null };
  }
};

/**
 * Sign out the user (clears local tokens; Zoom has no reliable programmatic
 * revoke endpoint for public/PKCE clients).
 */
export const signOut = async () => {
  await clearStoredAuth();
  return true;
};
