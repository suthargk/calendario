/**
 * Google OAuth service for Chrome Extension
 * Uses Chrome Identity API for OAuth2 flow
 *
 * SETUP INSTRUCTIONS:
 * 1. Go to Google Cloud Console (https://console.cloud.google.com/)
 * 2. Create a new project or select an existing one
 * 3. Enable Google Calendar API
 * 4. Go to "Credentials" and create an OAuth 2.0 Client ID
 * 5. Application type: Chrome App
 * 6. Copy your Client ID
 * 7. Add the Client ID to manifest.json (in the "oauth2.client_id" field)
 * 8. In Google Cloud Console, add the redirect URI:
 *    - The redirect URI is: chrome-extension://YOUR_EXTENSION_ID/
 *    - You can get your extension ID after loading the extension in Chrome
 *    - Or use: chrome.identity.getRedirectURL() to get it programmatically
 *
 * This module used to be one large file; it's now split by concern (see the
 * individual files below) but re-exported from here so every existing
 * `from ".../store/services/googleAuth"` import keeps working unchanged.
 */
export { authenticateUser, getUserInfo, refreshAccessToken } from './googleAuthFlow';
export { checkAuthStatus, signOut } from './googleAuthStatus';
export { clearStoredAuth, setStoredToken } from './googleTokenStorage';
