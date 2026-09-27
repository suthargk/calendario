import { DEFAULT_ACCOUNT_ID } from "../selectors/accounts";
import { getStorageValue, setStorageValue } from "./storage";

// Per-account storage. The default account (the only one before multiple
// accounts were supported) keeps the original key names, so existing
// installs carry on without a migration; every account added after it gets
// the same keys suffixed with its id. Mirrored in background/accounts.js,
// which reads the same keys from the service worker.
export const scopedKey = (baseKey, accountId = DEFAULT_ACCOUNT_ID) =>
  !accountId || accountId === DEFAULT_ACCOUNT_ID
    ? baseKey
    : `${baseKey}::${accountId}`;

// { google: [entry], outlook: [entry], zoom: [entry] } — every account
// added beyond the default one, each `{ id, email, name, picture }`. The
// default account isn't listed: whether it's connected is told by its own
// legacy token keys, same as before.
export const ACCOUNTS_REGISTRY_KEY = "connected_accounts";

export const getAccountsRegistry = async () => {
  const registry = await getStorageValue(ACCOUNTS_REGISTRY_KEY, null);
  return {
    google: registry?.google || [],
    outlook: registry?.outlook || [],
    zoom: registry?.zoom || [],
  };
};

export const getRegisteredAccounts = async (provider) =>
  (await getAccountsRegistry())[provider];

export const updateRegisteredAccount = async (provider, accountId, patch) => {
  const registry = await getAccountsRegistry();
  const list = registry[provider];
  if (!list.some((entry) => entry.id === accountId)) return;

  await setStorageValue(ACCOUNTS_REGISTRY_KEY, {
    ...registry,
    [provider]: list.map((entry) =>
      entry.id === accountId ? { ...entry, ...patch } : entry,
    ),
  });
};

export const removeRegisteredAccount = async (provider, accountId) => {
  const registry = await getAccountsRegistry();
  await setStorageValue(ACCOUNTS_REGISTRY_KEY, {
    ...registry,
    [provider]: registry[provider].filter((entry) => entry.id !== accountId),
  });
};

export const removeStorageKeys = (keys) =>
  new Promise((resolve) => {
    keys.forEach((key) => localStorage.removeItem(key));
    if (typeof chrome === "undefined" || !chrome.storage?.local) {
      resolve();
      return;
    }
    chrome.storage.local.remove(keys, () => resolve());
  });
