import { DEFAULT_ACCOUNT_ID } from "../../selectors/accounts";
import { requestAccountToken } from "../accountBridge";
import { logOutlookDebug } from "./outlookDebugLog";
import { clearStoredAuth } from "./outlookTokenStorage";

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
    id: info.id,
    name: info.displayName,
    email: info.mail || info.userPrincipalName,
  };
};

/**
 * Check if an Outlook account is authenticated. Defers to the background
 * worker, which silently refreshes the stored token there if it's expired.
 */
export const checkAuthStatus = async (accountId = DEFAULT_ACCOUNT_ID) => {
  try {
    const { accessToken, signedOut } = await requestAccountToken("outlook", accountId, {
      // A human is on the other end (the popup is opening), so a dead
      // session may fall back to a real — normally instant — sign-in window.
      interactiveFallback: true,
    });

    if (!accessToken) {
      // signedOut false here means the session is actually intact (tokens
      // still stored) and only this refresh attempt failed transiently —
      // but the popup will still render the sign-in screen. Logged so we
      // can tell that apart from a genuine wipe.
      await logOutlookDebug("popup-check-auth-signed-out", {
        accountId,
        signedOut: !!signedOut,
      });
      return { isSignedIn: false, accessToken: null, signedOut: !!signedOut };
    }

    return { isSignedIn: true, accessToken };
  } catch (error) {
    await logOutlookDebug("popup-check-auth-error", { accountId, message: error?.message });
    console.error("Error checking Outlook auth status:", error);
    return { isSignedIn: false, accessToken: null };
  }
};

/**
 * Sign out the default account (clears local tokens; Microsoft has no
 * reliable programmatic revoke endpoint for public/PKCE clients).
 */
export const signOut = async () => {
  await clearStoredAuth("user-signed-out");
  return true;
};
