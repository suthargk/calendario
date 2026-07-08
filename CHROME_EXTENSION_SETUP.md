# How to Run Your Chrome Extension

This guide will walk you through building and loading your Chrome extension.

## Prerequisites

- Node.js and npm/yarn installed
- Google Chrome browser
- All dependencies installed (`npm install` or `yarn install`)

## Step-by-Step Instructions

### 1. Build the Extension

Build your extension with the automated script (recommended):

```bash
npm run build:extension
```

or if you're using yarn:

```bash
yarn build:extension
```

This command will:

- Build your React app using Vite
- Copy `manifest.json` to the `dist` folder with updated paths
- Copy extension icons to the correct location
- Prepare everything for Chrome extension loading

**Alternative:** If you prefer to build manually:

```bash
npm run build
```

Then manually copy `manifest.json` and icon assets to the `dist` folder.

### 3. Load the Extension in Chrome

1. **Open Chrome Extensions Page:**

   - Open Google Chrome
   - Navigate to `chrome://extensions/`
   - Or go to: Menu (⋮) → More Tools → Extensions

2. **Enable Developer Mode:**

   - Toggle the "Developer mode" switch in the top-right corner of the extensions page

3. **Load the Extension:**

   - Click the "Load unpacked" button
   - Navigate to your project directory: `/Users/c013ra/project/personal/calendario`
   - Select the **`dist`** folder (the folder containing the built files)
   - Click "Select Folder" or "Open"

   **Important:** Make sure you select the `dist` folder, not the root project folder!

4. **Verify Installation:**
   - Your extension should now appear in the extensions list
   - You should see "Team Calendario" with its icon
   - Note your Extension ID (displayed under the extension name) - you'll need this for OAuth setup

### 4. Test the Extension

1. **Open the Extension:**

   - Click the extension icon in the Chrome toolbar
   - The extension popup should open

2. **Test Authentication:**
   - Click "Sign in with Google"
   - Complete the OAuth flow
   - Verify that your calendar events load

### 5. Get Your Extension ID for OAuth

After loading the extension, you'll see an Extension ID (like `abcdefghijklmnopqrstuvwxyz123456`). You need to:

1. Copy this Extension ID
2. Go to [Google Cloud Console](https://console.cloud.google.com/)
3. Navigate to your OAuth 2.0 Client ID settings
4. Add this redirect URI: `chrome-extension://YOUR_EXTENSION_ID/`
   - Replace `YOUR_EXTENSION_ID` with your actual extension ID

## Development Workflow

### For Development:

1. **Make changes** to your source files
2. **Rebuild** the extension:
   ```bash
   npm run build:extension
   ```
3. **Reload** the extension in Chrome:
   - Go to `chrome://extensions/`
   - Click the refresh icon (🔄) on your extension card

### Quick Reload Script

You can create a script to automate the build and reload process, or use Chrome's auto-reload feature with extensions.

## Troubleshooting

### Extension Not Loading

- **Check the console:** Open Chrome DevTools (F12) and check for errors
- **Verify manifest.json:** Make sure it's valid JSON and paths are correct
- **Check build output:** Ensure the `dist` folder contains all necessary files
- **Icon paths:** Verify icon paths in manifest.json point to existing files

### "Manifest file is missing or unreadable"

- Make sure you're selecting the `dist` folder (not the root project folder)
- Verify that `manifest.json` exists in the `dist` folder OR update paths in manifest to reference files correctly

### Build Errors

- Run `npm install` or `yarn install` to ensure all dependencies are installed
- Check for TypeScript/ESLint errors: `npm run lint`
- Clear the `dist` folder and rebuild: `rm -rf dist && npm run build`

### OAuth Not Working

- Verify your Extension ID matches the redirect URI in Google Cloud Console
- Check that the Client ID in `manifest.json` matches your Google Cloud Console Client ID
- Open Chrome DevTools console to see detailed error messages

## File Structure After Build

After building, your `dist` folder should contain:

```
dist/
├── index.html
├── assets/
│   ├── index-[hash].js
│   ├── index-[hash].css
│   └── ...
└── (other built assets)
```

The `manifest.json` should reference `./dist/index.html` for the popup, which should work if the manifest is in the root and you load the `dist` folder.

## Alternative: Copy Manifest to Dist

If you prefer to have everything in the `dist` folder:

1. Copy `manifest.json` to `dist/manifest.json`
2. Update paths in the copied manifest if needed
3. Load the `dist` folder as the extension

Then update the manifest paths to match the built file structure.
