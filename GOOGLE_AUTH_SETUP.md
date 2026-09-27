# Google Authentication Setup for Chrome Extension

This guide will help you set up Google OAuth2 authentication for your Chrome extension.

## Prerequisites

- A Google Cloud Platform account
- Chrome extension development environment

## Step-by-Step Setup

### 1. Create OAuth 2.0 Credentials in Google Cloud Console

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select an existing one
3. Enable the **Google Calendar API**:
   - Navigate to "APIs & Services" > "Library"
   - Search for "Google Calendar API"
   - Click "Enable"

### Guest suggestions (Create Event → Add guests)

The guest search shows people with their name and profile photo, using the Google People API. It is optional and asked for on first use — nothing is added to `manifest.json` and existing sign-ins are unaffected.

1. In "APIs & Services" > "Library", enable the **People API**.
2. On the OAuth consent screen, add these scopes (all read-only):
   - `https://www.googleapis.com/auth/contacts.readonly` — saved contacts
   - `https://www.googleapis.com/auth/contacts.other.readonly` — people the user has emailed
   - `https://www.googleapis.com/auth/directory.readonly` — the company directory (Google Workspace accounts only)
3. The first time a user opens "Add guests" they see an **Allow** prompt, which opens Google's consent screen. Until they allow it, the search falls back to addresses from events already on their calendar.

These are sensitive scopes: while the app is in "Testing", only listed test users can grant them, and publishing needs Google's OAuth verification.

### Location suggestions (Create Event → Add location)

The location field suggests places as you type, using Google's Places API (the same source Google Calendar uses). Unlike the Calendar and People APIs it can't use the signed-in user's token, so it needs an API key. It is optional — without a key the field is a plain text box.

1. In "APIs & Services" > "Library", enable **Places API (New)**. It requires billing to be enabled on the project (Google's monthly free usage applies).
2. In "APIs & Services" > "Credentials", create an **API key** and restrict it to **Places API (New)** so it can't be used for anything else.
3. Put it in `manifest.json`:

   ```json
   "places": { "api_key": "YOUR_API_KEY" }
   ```

Suggestions are requested after a short pause once two characters are typed, and repeated searches are cached. The key ships inside the extension, so treat it as public and rely on the restriction above (and a quota cap) to limit misuse.

### 2. Create OAuth 2.0 Client ID

1. Go to "APIs & Services" > "Credentials"
2. Click "Create Credentials" > "OAuth client ID"
3. If prompted, configure the OAuth consent screen:
   - Choose "External" (unless you have a Google Workspace)
   - Fill in the required information
   - Add scopes: `https://www.googleapis.com/auth/calendar`
   - Save and continue
4. For the OAuth client:
   - Application type: **Chrome App**
   - Name: "Calendario" (or your preferred name)
   - Click "Create"
5. **Copy the Client ID** (you'll need this in the next steps)

### 3. Configure the Extension

#### Update manifest.json

Replace `YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com` in `manifest.json` with your actual Client ID:

```json
"oauth2": {
  "client_id": "YOUR_ACTUAL_CLIENT_ID.apps.googleusercontent.com",
  "scopes": [
    "https://www.googleapis.com/auth/calendar"
  ]
}
```

#### Set Environment Variable

Create a `.env` file in the root of your project (if it doesn't exist):

```env
VITE_GOOGLE_CLIENT_ID=YOUR_ACTUAL_CLIENT_ID.apps.googleusercontent.com
```

**Important:** Replace `YOUR_ACTUAL_CLIENT_ID` with the Client ID you copied from Google Cloud Console.

### 4. Get Your Extension's Redirect URI

1. Load your extension in Chrome:
   - Go to `chrome://extensions/`
   - Enable "Developer mode"
   - Click "Load unpacked" and select your extension directory
2. Note your Extension ID (displayed on the extensions page)
3. Your redirect URI will be: `chrome-extension://YOUR_EXTENSION_ID/`

### 5. Add Redirect URI to Google Cloud Console

1. Go back to Google Cloud Console > Credentials
2. Click on your OAuth 2.0 Client ID
3. Under "Authorized redirect URIs", click "Add URI"
4. Add: `chrome-extension://YOUR_EXTENSION_ID/`
   - Replace `YOUR_EXTENSION_ID` with your actual extension ID
5. Click "Save"

### 6. Test the Authentication

1. Build your extension: `npm run build` or `yarn build`
2. Load the extension in Chrome
3. Click the extension icon
4. Click "Sign in with Google"
5. You should be redirected to Google's sign-in page
6. After signing in, you should be redirected back to the extension

## Troubleshooting

### "OAuth error: access_denied"

- Make sure you've added the correct redirect URI in Google Cloud Console
- Verify the Client ID matches in both `manifest.json` and `.env`

### "Google Client ID not configured"

- Make sure you've created a `.env` file with `VITE_GOOGLE_CLIENT_ID`
- Restart your development server after adding the environment variable

### "Authentication cancelled or failed"

- Check the browser console for detailed error messages
- Verify the OAuth consent screen is properly configured
- Make sure the Google Calendar API is enabled

### Extension ID Changes

- If you reload the extension, the Extension ID might change
- Update the redirect URI in Google Cloud Console if the ID changes

## Connecting more than one Google account

The first Google account signs in through `chrome.identity.getAuthToken`
(the `oauth2` client in `manifest.json`), which can only ever sign in the
Chrome profile's own account. Every additional account (Settings →
Integrations → Google → **Add Google Account**) signs in through Google's web
sign-in instead, which needs a second OAuth client:

1. In Google Cloud Console → **APIs & Services** → **Credentials**, create an
   OAuth client ID of type **Web application** (same project as the existing
   client, so the Calendar API and consent screen are shared).
2. Under **Authorized redirect URIs**, add the extension's redirect URL:
   `https://bnmmigoiecilbkipdngjofpbpaoofnoi.chromiumapp.org/`
   (the ID is fixed by the `key` in `manifest.json`; `chrome.identity.getRedirectURL()`
   prints it too).
3. Put the new client ID in `manifest.json`:
   ```json
   "google_web": { "client_id": "YOUR_WEB_CLIENT_ID.apps.googleusercontent.com" }
   ```

No client secret is needed. Google only gives refresh tokens to confidential
clients, so added accounts use short-lived access tokens that the background
worker renews silently (`prompt=none`) while the browser stays signed in to
that Google account; once it isn't, the account shows **Reconnect needed** in
Settings. Until `google_web.client_id` is set, adding a second Google account
shows a "not set up" message. The first account, Outlook and Zoom are
unaffected.

## Security Notes

- Never commit your `.env` file to version control
- The Client ID is safe to expose (it's public in the manifest)
- Access tokens are stored in localStorage (consider using chrome.storage for better security)
- Tokens are automatically validated on app startup

## Additional Resources

- [Chrome Identity API Documentation](https://developer.chrome.com/docs/extensions/reference/identity/)
- [Google OAuth 2.0 for Chrome Apps](https://developers.google.com/identity/protocols/oauth2/native-app)
- [Google Calendar API Documentation](https://developers.google.com/calendar/api)
