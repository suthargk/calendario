# Outlook (Microsoft) Authentication Setup for Chrome Extension

This guide walks through registering an Azure app so Calendario can sign in with
Outlook/Microsoft 365 accounts and sync calendars via Microsoft Graph.

Unlike Google, Microsoft Graph doesn't work with `chrome.identity.getAuthToken`
(that API is Google-specific). Calendario uses an Authorization Code + PKCE flow
via `chrome.identity.launchWebAuthFlow` instead — this is why the app registration
must be a **Single-page application**, not a "Web" or "Public client" platform:
SPA registrations are the ones Microsoft allows to exchange an auth code for
tokens directly from the browser (CORS-enabled token endpoint, no client secret).

## Step-by-Step Setup

### 1. Register an app in Azure

1. Go to the [Azure Portal](https://portal.azure.com/) > **Microsoft Entra ID** > **App registrations** > **New registration**.
2. Name it "Calendario" (or your preferred name).
3. Under **Supported account types**, choose **"Accounts in any organizational directory and personal Microsoft accounts"** (so both work/school and personal Outlook.com accounts can sign in).
4. Leave "Redirect URI" blank for now — you'll add it in step 3.
5. Click **Register**, then copy the **Application (client) ID** from the overview page.

### 2. Configure the extension

Replace `YOUR_AZURE_CLIENT_ID` in `manifest.json` with the client ID you copied:

```json
"outlook": {
  "client_id": "YOUR_ACTUAL_AZURE_CLIENT_ID"
}
```

### 3. Get your extension's redirect URI and register it

1. Load the extension in Chrome:
   - Go to `chrome://extensions/`
   - Enable "Developer mode"
   - Click "Load unpacked" and select the built `dist/` directory (`npm run build:extension`)
2. Note your Extension ID (shown on the extensions page).
3. Your redirect URI is: `https://<EXTENSION_ID>.chromiumapp.org/`
   (this is what `chrome.identity.getRedirectURL()` returns — the same mechanism Google's flow uses).
4. Back in Azure Portal, open your app registration > **Authentication** > **Add a platform** > **Single-page application**.
5. Add the redirect URI from step 3 and save.

### 4. Add API permissions

Under **API permissions** > **Add a permission** > **Microsoft Graph** > **Delegated permissions**, add:

- `User.Read`
- `Calendars.ReadWrite`
- `offline_access` (required to receive a refresh token — Graph's access tokens are short-lived, and the extension has no server to keep a session alive otherwise)

These are all standard delegated permissions and don't require admin consent for personal use.

### 5. Test the authentication

1. Rebuild the extension: `npm run build:extension`
2. Reload it in `chrome://extensions/`
3. Open the popup, go to **Settings > Integrations**, and toggle on **Outlook** (or use "Sign in with Outlook" on the login screen)
4. You should be redirected to a Microsoft sign-in page, then back to the extension
5. Your Outlook calendars should appear under the account's "Connected Calendars" list

## Troubleshooting

### "Outlook Client ID not configured"

- Make sure you replaced `YOUR_AZURE_CLIENT_ID` in `manifest.json`'s `outlook.client_id` field and rebuilt the extension.

### "OAuth error: invalid_client" or redirect URI mismatch

- Double check the redirect URI registered in Azure matches `https://<EXTENSION_ID>.chromiumapp.org/` exactly, including the trailing slash.
- If you reload the unpacked extension, its ID can change — update the redirect URI in Azure if that happens.
- **Works locally but fails once published to the Chrome Web Store**: this is the same problem at a bigger scale. Without a `"key"` field in `manifest.json`, Chrome assigns a *different* ID to the Store-published version than it does to your local unpacked build, so `chrome.identity.getRedirectURL()` returns a different `https://<id>.chromiumapp.org/` in production — one Azure has never seen. Fix: install the published version, copy its extension ID from `chrome://extensions` (or the Web Store listing URL), and add `https://<STORE_EXTENSION_ID>.chromiumapp.org/` as an *additional* redirect URI on the same SPA platform in Azure (you can register more than one). For a permanent fix so local dev and the Store build always share one ID, pin the extension's public key via `"key"` in `manifest.json` — Chrome Web Store's Developer Dashboard lets you retrieve the key already tied to your published listing.

### "AADSTS9002326" or CORS errors during token exchange

- This means the platform type in Azure isn't set to **Single-page application**. The token endpoint only allows cross-origin `fetch` calls (which is how the code-exchange step works, since there's no backend) for SPA-registered redirect URIs.

### Sign-in works but calendars/events don't load

- Confirm `Calendars.ReadWrite` was actually added (and granted) under API permissions — `User.Read` alone isn't enough for calendar access.

## Security Notes

- The client ID is safe to expose (it's public in the manifest, same as Google's).
- Tokens are stored in `chrome.storage.local` with a `localStorage` fallback, mirroring the Google token storage.
- There's no reliable way to remotely revoke a public-client Microsoft token from the extension; "Disconnect" clears the locally stored access/refresh tokens.

## Additional Resources

- [Microsoft identity platform and OAuth 2.0 authorization code flow](https://learn.microsoft.com/en-us/entra/identity-platform/v2-oauth2-auth-code-flow)
- [Microsoft Graph Calendar API](https://learn.microsoft.com/en-us/graph/api/resources/calendar)
- [Chrome Identity API Documentation](https://developer.chrome.com/docs/extensions/reference/identity/)
