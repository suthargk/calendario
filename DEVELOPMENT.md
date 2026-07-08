# Development Guide

This guide explains how to develop and test your Chrome extension locally.

## Quick Start

### 1. Initial Setup

First, build and load the extension once:

```bash
npm run build:extension
```

Then load the `dist` folder in Chrome:
- Go to `chrome://extensions/`
- Enable "Developer mode"
- Click "Load unpacked"
- Select the `dist` folder

### 2. Development Mode

For active development with automatic rebuilding:

```bash
npm run watch:extension
```

This will:
- Build the extension initially
- Watch for file changes in `src/`, `manifest.json`, and `index.html`
- Automatically rebuild when you save changes
- Copy manifest and assets to `dist` after each build

**After each rebuild:**
1. Go to `chrome://extensions/`
2. Click the reload icon (🔄) on your extension card
3. Or press `Cmd+R` (Mac) / `Ctrl+R` (Windows) while focused on the extensions page

**Tip:** Keep the `chrome://extensions/` page open in a tab for quick reloading!

## Development Workflow

### Option 1: Watch Mode (Recommended)

```bash
npm run watch:extension
```

**Pros:**
- Automatic rebuilding on file changes
- Fast feedback loop
- No need to manually run build commands

**Cons:**
- Requires manual extension reload in Chrome
- Terminal stays occupied

### Option 2: Manual Build

```bash
# Make your changes, then:
npm run build:extension

# Then reload extension in Chrome
```

**Pros:**
- Full control over when to build
- Terminal is free for other commands

**Cons:**
- Manual build step required
- Slower development cycle

## File Structure

```
calendario/
├── src/              # Source files (edit these)
├── dist/             # Built files (don't edit directly)
├── manifest.json     # Extension manifest
└── scripts/          # Build scripts
```

## Hot Reload Tips

### Chrome Extension Reload Shortcuts

1. **Quick Reload:**
   - Go to `chrome://extensions/`
   - Find your extension
   - Click the reload icon (🔄)

2. **Keyboard Shortcut:**
   - Focus on `chrome://extensions/` page
   - Press `Cmd+R` (Mac) or `Ctrl+R` (Windows)

3. **Auto-Reload Extension (Advanced):**
   - Install [Extensions Reloader](https://chrome.google.com/webstore/detail/extensions-reloader/fimgedafamimccfcddbfijkkocjfmjef)
   - Or use a custom script to auto-reload

### What Gets Rebuilt

The watch mode rebuilds when you change:
- Any file in `src/`
- `manifest.json`
- `index.html`
- `vite.config.js`
- `tailwind.config.js`

## Debugging

### Chrome DevTools

1. **Open Extension Popup DevTools:**
   - Right-click the extension icon
   - Select "Inspect popup"
   - Or: Open extension popup, then press `F12`

2. **View Console Logs:**
   - Open DevTools → Console tab
   - See all `console.log()` output
   - Check for errors

3. **Debug React Components:**
   - Install [React Developer Tools](https://chrome.google.com/webstore/detail/react-developer-tools/fmkadmapgofadopljbjfkapdkoienihi)
   - Inspect React component tree
   - View props and state

### Common Issues

**Extension not updating:**
- Make sure you clicked the reload button (🔄) in `chrome://extensions/`
- Check that the build completed successfully
- Clear browser cache if needed

**Changes not appearing:**
- Verify the file was saved
- Check the terminal for build errors
- Ensure you're editing files in `src/`, not `dist/`

**Build errors:**
- Check the terminal output
- Run `npm run lint` to find code issues
- Verify all dependencies are installed: `npm install`

## Environment Variables

If you need environment variables:

1. Create a `.env` file:
```env
VITE_GOOGLE_CLIENT_ID=your-client-id
```

2. Access in code:
```javascript
import.meta.env.VITE_GOOGLE_CLIENT_ID
```

3. Rebuild after changing `.env`:
```bash
npm run build:extension
```

## Testing

### Manual Testing Checklist

- [ ] Extension loads without errors
- [ ] Google authentication works
- [ ] Calendar events load correctly
- [ ] UI updates properly
- [ ] No console errors

### Testing Different Scenarios

1. **First-time user:**
   - Remove extension
   - Reload and test sign-in flow

2. **Returning user:**
   - Sign in once
   - Close and reopen extension
   - Verify authentication persists

3. **Token expiration:**
   - Wait ~1 hour or manually clear token
   - Verify automatic sign-out

## Performance Tips

1. **Disable source maps in production:**
   - Already handled by Vite build

2. **Minimize console logs:**
   - Remove debug logs before production
   - Use `console.log` only in development

3. **Optimize images:**
   - Compress extension icons
   - Use appropriate image formats

## Production Build

When ready for production:

```bash
npm run build:extension
```

Then:
1. Test thoroughly
2. Remove debug logs
3. Optimize assets
4. Create a zip of the `dist` folder
5. Submit to Chrome Web Store

## Useful Commands

```bash
# Development
npm run watch:extension    # Watch mode with auto-rebuild
npm run dev:extension     # Vite watch mode only

# Building
npm run build:extension   # One-time build

# Code Quality
npm run lint              # Check for code issues

# Testing
npm run preview           # Preview built app (not for extension)
```

## Tips

- **Keep Chrome DevTools open** while developing for instant feedback
- **Use React DevTools** to inspect component state
- **Check Network tab** to debug API calls
- **Use Console** to debug authentication flow
- **Test in Incognito mode** to simulate first-time users

## Troubleshooting

### Extension won't load
- Check `manifest.json` for syntax errors
- Verify all paths in manifest are correct
- Check browser console for errors

### Build fails
- Run `npm install` to ensure dependencies are installed
- Check Node.js version (should be 14+)
- Clear `node_modules` and reinstall if needed

### Changes not reflecting
- Hard reload: `Cmd+Shift+R` (Mac) or `Ctrl+Shift+R` (Windows)
- Clear extension storage in DevTools → Application → Storage
- Reload extension in `chrome://extensions/`

