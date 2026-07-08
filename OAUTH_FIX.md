# Fix: "Access blocked: This app's request is invalid"

This error occurs when the redirect URI in Google Cloud Console doesn't match your extension's redirect URI.

## Quick Fix Steps

### 1. Get Your Extension's Redirect URI

After loading your extension in Chrome:

1. Open Chrome DevTools (F12) in your extension popup
2. Go to the Console tab
3. Click "Sign in with Google" 
4. Look for the console log that shows: `Redirect URI: chrome-extension://...`
5. **Copy this exact redirect URI** (it will look like: `chrome-extension://abcdefghijklmnopqrstuvwxyz123456/`)

**OR** you can get it programmatically:
- Open Chrome DevTools Console
- Run: `chrome.identity.getRedirectURL()`
- Copy the result

### 2. Fix OAuth Client Configuration in Google Cloud Console

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Select your project
3. Navigate to **APIs & Services** → **Credentials**
4. Click on your OAuth 2.0 Client ID (the one with your Client ID)
5. **IMPORTANT:** Check the **Application type**:
   - It should be **"Web application"** (NOT "Chrome App")
   - If it's "Chrome App", you need to create a new one as "Web application"

### 3. Add the Redirect URI

1. In the OAuth client settings, find **"Authorized redirect URIs"**
2. Click **"Add URI"**
3. Paste your extension's redirect URI (from step 1)
   - Format: `chrome-extension://YOUR_EXTENSION_ID/`
   - Example: `chrome-extension://abcdefghijklmnopqrstuvwxyz123456/`
4. Click **"Save"**

### 4. Important Notes

- **Extension ID changes:** If you reload the extension, the Extension ID might change
- **Check the ID:** Always verify your current Extension ID in `chrome://extensions/`
- **Multiple IDs:** If you're testing, you might need to add multiple redirect URIs for different extension IDs

## Alternative: Create New OAuth Client

If the above doesn't work, create a new OAuth client:

1. In Google Cloud Console → Credentials
2. Click **"Create Credentials"** → **"OAuth client ID"**
3. Choose **Application type: "Web application"**
4. Name it: "Team Calendario Extension"
5. Under **"Authorized redirect URIs"**, add:
   - `chrome-extension://YOUR_EXTENSION_ID/`
6. Click **"Create"**
7. Copy the new **Client ID**
8. Update `manifest.json` with the new Client ID:
   ```json
   "oauth2": {
     "client_id": "YOUR_NEW_CLIENT_ID.apps.googleusercontent.com",
     "scopes": ["https://www.googleapis.com/auth/calendar"]
   }
   ```
9. Rebuild: `npm run build:extension`
10. Reload the extension in Chrome

## Verify the Fix

1. Rebuild your extension: `npm run build:extension`
2. Reload the extension in Chrome (`chrome://extensions/` → click refresh)
3. Open the extension popup
4. Open Chrome DevTools (F12) → Console tab
5. Click "Sign in with Google"
6. Check the console for the redirect URI
7. Verify it matches what you added in Google Cloud Console

## Common Mistakes

❌ **Wrong OAuth client type:** Using "Chrome App" instead of "Web application"  
❌ **Missing trailing slash:** URI should end with `/`  
❌ **Wrong Extension ID:** Using an old Extension ID after reloading  
❌ **Not saving:** Forgetting to click "Save" in Google Cloud Console  
❌ **Wrong project:** Adding URI to the wrong Google Cloud project

## Still Not Working?

1. **Check the console logs** - they will show the exact redirect URI being used
2. **Verify Client ID matches** - Check `manifest.json` matches Google Cloud Console
3. **Clear browser cache** - Sometimes Chrome caches OAuth settings
4. **Check OAuth consent screen** - Make sure it's configured (APIs & Services → OAuth consent screen)
5. **Verify API is enabled** - Google Calendar API must be enabled

## Debug Information

When you click "Sign in with Google", check the browser console for:
- `Client ID: ...`
- `Redirect URI: chrome-extension://...`
- `Auth URL: ...`

These values must match what's configured in Google Cloud Console.

