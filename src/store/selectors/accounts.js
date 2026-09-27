// Account lookups over the `accounts` slice (reducers/accounts.js).

// The account every pre-multi-account install already had — its tokens and
// settings live under the original, unsuffixed storage keys (see
// services/accountStorage.js), and for Google it's the one Chrome's own
// identity API signs in.
export const DEFAULT_ACCOUNT_ID = "default";

export const PROVIDERS = ["google", "outlook", "zoom"];
// Providers with a calendar list of their own (Zoom only has meetings).
export const CALENDAR_PROVIDERS = ["google", "outlook"];

export const accountKey = (provider, accountId = DEFAULT_ACCOUNT_ID) =>
  `${provider}:${accountId || DEFAULT_ACCOUNT_ID}`;

// Every account of `provider`, including ones waiting to be reconnected.
export const selectProviderAccounts = (state, provider) =>
  state.accounts[provider] || [];

export const selectAccount = (state, provider, accountId = DEFAULT_ACCOUNT_ID) =>
  selectProviderAccounts(state, provider).find(
    (account) => account.id === (accountId || DEFAULT_ACCOUNT_ID),
  ) || null;

export const isAccountActive = (account) =>
  !!account && account.status === "connected" && !!account.access_token;

// Accounts that can actually be fetched from right now.
export const selectActiveAccounts = (state, provider) =>
  selectProviderAccounts(state, provider).filter(isAccountActive);

export const selectIsProviderConnected = (state, provider) =>
  selectProviderAccounts(state, provider).some(isAccountActive);

export const selectIsAnyAccountConnected = (state) =>
  PROVIDERS.some((provider) => selectIsProviderConnected(state, provider));

export const selectHasCalendarAccount = (state) =>
  CALENDAR_PROVIDERS.some((provider) => selectIsProviderConnected(state, provider));

// The calendar ids an account syncs, with each provider's "own default
// calendar" sentinel when nothing is stored yet: Google accepts "primary",
// while Graph has no literal id for it — `null` routes to /me/calendarView.
export const getAccountEnabledCalendarIds = (account) => {
  if (account?.enabledIds?.length) return account.enabledIds;
  return account?.provider === "outlook" ? [null] : ["primary"];
};

// Every usable account across all providers (Google, then Outlook, then
// Zoom), recomputed only when the accounts slice changes so it's safe to
// hand to connect()/useSelector without re-rendering on every dispatch.
let lastAccountsSlice = null;
let lastActiveAccounts = [];
export const selectAllActiveAccounts = (state) => {
  if (state.accounts !== lastAccountsSlice) {
    lastAccountsSlice = state.accounts;
    lastActiveAccounts = PROVIDERS.flatMap((provider) =>
      selectProviderAccounts(state, provider).filter(isAccountActive),
    );
  }
  return lastActiveAccounts;
};
