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
import { DEFAULT_ACCOUNT_ID } from "../selectors/accounts";
import { requestAccountToken } from "./accountBridge";
import { removeStorageKeys } from "./accountStorage";

const ACCESS_TOKEN_KEY = "zoom_access_token";
const REFRESH_TOKEN_KEY = "zoom_refresh_token";
const EXPIRES_AT_KEY = "zoom_token_expires_at";

// The default account's tokens (added accounts are cleared by the
// background worker, see requestAccountSignOut).
export const clearStoredAuth = () =>
  removeStorageKeys([ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY, EXPIRES_AT_KEY]);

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
 * Check if a Zoom account is authenticated. Defers to the background
 * worker, which silently refreshes the stored token there if it's expired.
 */
export const checkAuthStatus = async (accountId = DEFAULT_ACCOUNT_ID) => {
  try {
    const { accessToken, signedOut } = await requestAccountToken("zoom", accountId);

    if (!accessToken) {
      return { isSignedIn: false, accessToken: null, signedOut: !!signedOut };
    }

    return { isSignedIn: true, accessToken };
  } catch (error) {
    console.error("Error checking Zoom auth status:", error);
    return { isSignedIn: false, accessToken: null };
  }
};

/**
 * Sign out the default account (clears local tokens; Zoom has no reliable
 * programmatic revoke endpoint for public/PKCE clients).
 */
export const signOut = async () => {
  await clearStoredAuth();
  return true;
};
