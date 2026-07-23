# Zoom Authentication Setup for Chrome Extension

This guide walks through registering a Zoom OAuth app so Calendario can sign in
with a Zoom account and show the signed-in user's upcoming scheduled meetings
alongside their Google/Outlook calendar.

Like Microsoft Graph, the Zoom API doesn't work with
`chrome.identity.getAuthToken` (that API is Google-specific). Calendario uses
an Authorization Code + PKCE flow via `chrome.identity.launchWebAuthFlow`
instead — this is why the app must be registered as a **public client with
PKCE enabled and no client secret** required for the token exchange, the same
approach used for the Outlook integration (see OUTLOOK_AUTH_SETUP.md).

## What this integration does (and doesn't) do

- Signs in with a Zoom account and shows the user's own upcoming scheduled
  meetings in the calendar view, search, and the toolbar badge.
- Read-only: it never creates, edits, or deletes Zoom meetings. The requested
  scopes only cover reading the user's profile and meeting list.
- Zoom meetings have no "calendar" to pick from the way Google/Outlook do —
  every upcoming meeting on the signed-in account is shown, with no per-
  calendar enable/disable list.

## Step-by-Step Setup

### 1. Create an app in the Zoom App Marketplace

1. Go to the [Zoom App Marketplace](https://marketplace.zoom.us/) > **Develop** > **Build App**.
2. Choose **General App**.
3. Under **OAuth Information** / **App Credentials**, make sure **PKCE (Proof Key for Code Exchange)** is enabled. Calendario's token exchange runs entirely in the browser with no server to hold a secret, so the client secret Zoom generates is never used.
4. Copy the **Client ID** from the app's credentials page.

### 2. Configure the extension

Replace `YOUR_ZOOM_CLIENT_ID` in `manifest.json` with the client ID you copied:

```json
"zoom": {
  "client_id": "YOUR_ACTUAL_ZOOM_CLIENT_ID"
}
```

### 3. Get your extension's redirect URI and register it

1. Load the extension in Chrome:
   - Go to `chrome://extensions/`
   - Enable "Developer mode"
   - Click "Load unpacked" and select the built `dist/` directory (`npm run build:extension`)
2. Note your Extension ID (shown on the extensions page).
3. Your redirect URI is: `https://<EXTENSION_ID>.chromiumapp.org/`
   (this is what `chrome.identity.getRedirectURL()` returns — the same mechanism Google's and Outlook's flows use).
4. Back in the Zoom Marketplace, under your app's **OAuth Information**, add that URL as the **Redirect URL for OAuth**, and add it again under **OAuth allow list** (Zoom requires it in both places).

### 4. Add scopes

Under **Scopes**, add:

- `user:read:user` — read the signed-in user's profile (name, email, picture)
- `meeting:read:meeting` — read meeting details
- `meeting:read:list_meetings` — list the user's scheduled meetings

These are the only scopes Calendario requests (see `ZOOM_SCOPES` in
`background.js`) — no meeting creation/edit permission is requested.

### 5. Activate the app

A **General App** with PKCE can be used immediately by its own developer
account (**Local Test** / your own account) without submitting it for Zoom's
marketplace review — review is only required to publish an app for other
organizations to install. For personal use, no review is needed.

### 6. Test the authentication

1. Rebuild the extension: `npm run build:extension`
2. Reload it in `chrome://extensions/`
3. Open the popup, go to **Settings > Integrations**, and toggle on **Zoom**
4. You should be redirected to a Zoom sign-in/consent page, then back to the extension
5. Your upcoming Zoom meetings should appear in the calendar view and toolbar badge

## Troubleshooting

### "Zoom Client ID not configured"

- Make sure you replaced `YOUR_ZOOM_CLIENT_ID` in `manifest.json`'s `zoom.client_id` field and rebuilt the extension.

### "OAuth error: invalid_request" or redirect URI mismatch

- Double check the redirect URI registered in the Zoom Marketplace matches `https://<EXTENSION_ID>.chromiumapp.org/` exactly, including the trailing slash, and is present in both the **Redirect URL** field and the **OAuth allow list**.
- If you reload the unpacked extension, its ID can change — update the redirect URI in the Zoom Marketplace if that happens.
- **Works locally but fails once published to the Chrome Web Store**: without a `"key"` field in `manifest.json`, Chrome assigns a *different* ID to the Store-published version than your local unpacked build, so the redirect URI changes. Calendario's `manifest.json` already pins a `"key"`, so local dev and the Store build share one extension ID — but if you ever regenerate that key, add the new `https://<id>.chromiumapp.org/` to Zoom as well.

### Sign-in works but no meetings show up

- Confirm the `meeting:read:list_meetings` scope was actually added under **Scopes** — the app needs to be reactivated/reinstalled locally after adding a scope for it to take effect.
- Zoom's meeting list only returns *scheduled* upcoming meetings — instant meetings and meetings with no fixed time ("recurring, no fixed time") aren't shown, since there's no single time to place them on the calendar.

## Security Notes

- The client ID is safe to expose (it's public in the manifest, same as Google's and Outlook's).
- Tokens are stored in `chrome.storage.local`, mirroring the Outlook token storage.
- There's no reliable way to remotely revoke a public-client Zoom token from the extension; "Disconnect" clears the locally stored access/refresh tokens.
- Unlike the Outlook integration, there's no silent/background re-authentication — Zoom's OAuth has no documented `prompt=none` equivalent, so a dead refresh token simply signs the user out and waits for them to reconnect from Settings.

## Additional Resources

- [Zoom OAuth with PKCE](https://developers.zoom.us/docs/integrations/oauth/)
- [Zoom Meetings API — List Meetings](https://developers.zoom.us/docs/api/meetings/#tag/meetings/GET/users/{userId}/meetings)
- [Chrome Identity API Documentation](https://developer.chrome.com/docs/extensions/reference/identity/)
