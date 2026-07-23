/**
 * Minimal chrome.* stand-ins so `npm run dev` can render the popup as a
 * plain page at http://localhost:5173 for UI iteration.
 *
 * chrome.identity, chrome.runtime.getManifest, chrome.storage, etc. only
 * exist when a page is loaded from a chrome-extension:// origin — a plain
 * localhost tab has none of them, which is why Google sign-in throws
 * "Cannot read properties of undefined (reading 'getManifest')" and Outlook
 * sign-in throws "Chrome Identity API is not available" there. This stub
 * fills in just enough surface area for the app to render and fail
 * gracefully (falling back to the signed-out state) instead of crashing.
 *
 * It is a no-op once loaded as a real unpacked/installed extension:
 * chrome.runtime.id is only ever set by Chrome itself in that context.
 */

const isRealExtensionContext =
  typeof chrome !== "undefined" && !!chrome.runtime && !!chrome.runtime.id;

if (!isRealExtensionContext) {
  const DEV_MODE_ERROR =
    "Not running as an installed extension (dev mode) — use `npm run watch:extension` and load the dist/ folder as an unpacked extension to test sign-in.";

  const memoryStore = {};

  const storageLocal = {
    get(keys, callback) {
      const result = {};
      const keyList = keys == null ? Object.keys(memoryStore) : [].concat(keys);
      keyList.forEach((key) => {
        if (key in memoryStore) result[key] = memoryStore[key];
      });
      callback(result);
    },
    set(items, callback) {
      Object.assign(memoryStore, items);
      callback?.();
    },
    remove(keys, callback) {
      [].concat(keys).forEach((key) => delete memoryStore[key]);
      callback?.();
    },
  };

  const runtimeApi = {
    getManifest: () => ({
      oauth2: { client_id: "" },
      outlook: { client_id: "" },
      zoom: { client_id: "" },
    }),
    getRedirectURL: () => `${window.location.origin}/`,
    sendMessage: (_message, callback) => {
      runtimeApi.lastError = { message: DEV_MODE_ERROR };
      callback?.({ error: DEV_MODE_ERROR });
      runtimeApi.lastError = undefined;
    },
    onMessage: { addListener: () => {}, removeListener: () => {} },
    onInstalled: { addListener: () => {} },
    onStartup: { addListener: () => {} },
  };

  const identityApi = {
    getAuthToken: (_options, callback) => {
      runtimeApi.lastError = { message: DEV_MODE_ERROR };
      callback(undefined);
      runtimeApi.lastError = undefined;
    },
    getRedirectURL: runtimeApi.getRedirectURL,
    launchWebAuthFlow: (_options, callback) => {
      runtimeApi.lastError = { message: DEV_MODE_ERROR };
      callback(undefined);
      runtimeApi.lastError = undefined;
    },
    removeCachedAuthToken: (_options, callback) => callback?.(),
  };

  window.chrome = {
    ...window.chrome,
    runtime: { ...runtimeApi, ...(window.chrome?.runtime || {}) },
    identity: identityApi,
    storage: {
      local: storageLocal,
      onChanged: { addListener: () => {} },
    },
    alarms: {
      create: () => {},
      clear: () => {},
      onAlarm: { addListener: () => {} },
    },
    action: {
      setBadgeText: () => {},
      setBadgeBackgroundColor: () => {},
      setBadgeTextColor: () => {},
    },
  };

  // `chrome.runtime.lastError` needs to be readable straight off the object
  // (not the spread copy above) since callers read it synchronously inside
  // the callback passed to sendMessage/getAuthToken/launchWebAuthFlow.
  Object.defineProperty(window.chrome.runtime, "lastError", {
    get: () => runtimeApi.lastError,
    configurable: true,
  });

  console.info(
    "[Calendario] Running outside an installed extension — chrome.* APIs are stubbed. Sign-in will report itself as unavailable; use `npm run watch:extension` + an unpacked extension load to test auth."
  );
}
