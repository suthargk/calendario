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

export { logOutlookDebug } from "./outlookAuthParts/outlookDebugLog";
export { checkAuthStatus, getUserInfo, signOut } from "./outlookAuthParts/outlookSession";
export { authenticateUser, refreshAccessToken } from "./outlookAuthParts/outlookTokenBridge";
export { clearStoredAuth } from "./outlookAuthParts/outlookTokenStorage";
