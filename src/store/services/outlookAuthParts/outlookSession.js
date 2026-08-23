import { logOutlookDebug } from "./outlookDebugLog";
import { clearStoredAuth } from "./outlookTokenStorage";
import { requestTokenFromBackground } from "./outlookTokenBridge";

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
 * Check if user is authenticated. Defers to the background worker, which
 * silently refreshes the stored token there if it's expired.
 */
export const checkAuthStatus = async () => {
  try {
    const { accessToken, signedOut } = await requestTokenFromBackground(false);

    if (!accessToken) {
      // signedOut false here means the session is actually intact (tokens
      // still stored) and only this refresh attempt failed transiently —
      // but the popup will still render the sign-in screen. Logged so we
      // can tell that apart from a genuine wipe.
      await logOutlookDebug("popup-check-auth-signed-out", {
        signedOut: !!signedOut,
      });
      return { isSignedIn: false, accessToken: null };
    }

    return { isSignedIn: true, accessToken };
  } catch (error) {
    await logOutlookDebug("popup-check-auth-error", { message: error?.message });
    console.error("Error checking Outlook auth status:", error);
    return { isSignedIn: false, accessToken: null };
  }
};

/**
 * Sign out the user (clears local tokens; Microsoft has no reliable
 * programmatic revoke endpoint for public/PKCE clients).
 */
export const signOut = async () => {
  await clearStoredAuth("user-signed-out");
  return true;
};
