/* exported DEFAULT_ACCOUNT_ID, ACCOUNTS_REGISTRY_KEY, scopedKey,
   getAccountsRegistry, addRegisteredAccount, removeRegisteredAccount,
   listConnectedAccountIds, generateAccountId, setStorageValues,
   removeStorageValues, isAccountTokenKey */

// Multiple accounts per provider — mirrors src/store/services/accountStorage.js.
// The default account keeps the original, unsuffixed storage keys (so
// installs from before multiple accounts carry on untouched); every account
// added after it uses the same keys suffixed with "::<accountId>", and is
// listed in the ACCOUNTS_REGISTRY_KEY registry.

const DEFAULT_ACCOUNT_ID = "default";
const ACCOUNTS_REGISTRY_KEY = "connected_accounts";

const scopedKey = (baseKey, accountId = DEFAULT_ACCOUNT_ID) =>
  !accountId || accountId === DEFAULT_ACCOUNT_ID
    ? baseKey
    : `${baseKey}::${accountId}`;

const setStorageValues = (values) =>
  new Promise((resolve) => chrome.storage.local.set(values, () => resolve()));

const removeStorageValues = (keys) =>
  new Promise((resolve) => chrome.storage.local.remove(keys, () => resolve()));

const getAccountsRegistry = async () => {
  const registry = await getStorageValue(ACCOUNTS_REGISTRY_KEY, null);
  return {
    google: registry?.google || [],
    outlook: registry?.outlook || [],
    zoom: registry?.zoom || [],
  };
};

// Adds (or, for an id already listed, updates) an added account's entry.
const addRegisteredAccount = async (provider, entry) => {
  const registry = await getAccountsRegistry();
  const list = registry[provider];
  const next = list.some((existing) => existing.id === entry.id)
    ? list.map((existing) => (existing.id === entry.id ? { ...existing, ...entry } : existing))
    : [...list, entry];
  await setStorageValues({ [ACCOUNTS_REGISTRY_KEY]: { ...registry, [provider]: next } });
};

const removeRegisteredAccount = async (provider, accountId) => {
  const registry = await getAccountsRegistry();
  await setStorageValues({
    [ACCOUNTS_REGISTRY_KEY]: {
      ...registry,
      [provider]: registry[provider].filter((entry) => entry.id !== accountId),
    },
  });
};

// Every account of a provider that has a stored access token — the default
// one (legacy key) first, then the added ones in the order they were added.
const listConnectedAccountIds = async (provider, accessTokenKey) => {
  const registry = await getAccountsRegistry();
  const ids = [DEFAULT_ACCOUNT_ID, ...registry[provider].map((entry) => entry.id)];
  const keys = ids.map((id) => scopedKey(accessTokenKey, id));
  const stored = await new Promise((resolve) =>
    chrome.storage.local.get(keys, (result) => resolve(result)),
  );
  return ids.filter((id) => !!stored[scopedKey(accessTokenKey, id)]);
};

const generateAccountId = (provider) =>
  `${provider}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

// True for any account's copy of `baseKey` (the default's or an added one's).
const isAccountTokenKey = (key, baseKey) =>
  key === baseKey || key.startsWith(`${baseKey}::`);
