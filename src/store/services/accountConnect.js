import { REMOVE_ACCOUNT, SET_ACCOUNT_TOKEN, UPSERT_ACCOUNT } from "../actions";
import store from "../reducers";
import {
  DEFAULT_ACCOUNT_ID,
  isAccountActive,
  selectAccount,
  selectProviderAccounts,
} from "../selectors/accounts";
import { isDefaultAccount } from "./accountAuth";
import { requestAccountSignIn, requestAccountSignOut, requestAccountToken } from "./accountBridge";
import { clearCachedProfile, fetchAccountProfile, restoreAccountProfile } from "./accountProfiles";
import { getRegisteredAccounts } from "./accountStorage";
import { fetchCalendarList } from "./calendarList";
import {
  authenticateUser as authenticateGoogleDefault,
  checkAuthStatus as checkGoogleDefault,
  getUserInfo as getGoogleUserInfo,
  signOut as signOutGoogleDefault,
} from "./googleAuth";
import { checkAuthStatus as checkOutlookDefault, signOut as signOutOutlookDefault } from "./outlookAuth";
import { fetchOutlookCalendarList } from "./outlookCalendarList";
import { checkAuthStatus as checkZoomDefault, signOut as signOutZoomDefault } from "./zoomAuth";

// Connecting, restoring and disconnecting accounts. Each provider can have
// any number of accounts; the first one lives in the "default" slot (the
// storage keys every install had before multiple accounts existed), and
// for Google that slot is always the account Chrome's identity API signs
// in. Every other account is signed in through a web sign-in window run by
// the background worker (see background/accountSignIn.js).

const CHECK_DEFAULT = {
  google: checkGoogleDefault,
  outlook: checkOutlookDefault,
  zoom: checkZoomDefault,
};

const SIGN_OUT_DEFAULT = {
  google: signOutGoogleDefault,
  outlook: signOutOutlookDefault,
  zoom: signOutZoomDefault,
};

const normalizeEmail = (email) => (email || "").trim().toLowerCase();

const otherAccountEmails = (provider, exceptId) =>
  selectProviderAccounts(store.getState(), provider)
    .filter((account) => account.id !== exceptId)
    .map((account) => normalizeEmail(account.profile?.email))
    .filter(Boolean);

// Profile first, then the calendar list: Outlook matches the user's own
// attendee entry by this profile's email when normalizing events, and the
// calendar list reconciles the account's enabled calendar ids, which every
// event fetch reads. `isRestore`: on startup the cached profile will do
// (see restoreAccountProfile); a fresh sign-in always reads it anew.
export const loadAccountData = async (
  provider,
  accountId = DEFAULT_ACCOUNT_ID,
  { isRestore = false } = {},
) => {
  await (isRestore ? restoreAccountProfile : fetchAccountProfile)(provider, accountId);
  try {
    if (provider === "google") await fetchCalendarList(accountId);
    if (provider === "outlook") await fetchOutlookCalendarList(accountId);
  } catch (error) {
    console.error(`Error fetching ${provider} calendar list:`, error);
  }
};

// Restores every account of `provider` on startup: the default account
// through its own long-standing status check, then each added account from
// the registry. Resolves with whether at least one of them is usable.
export const restoreProviderAccounts = async (provider) => {
  const restoreDefault = async () => {
    try {
      const { isSignedIn, accessToken } = await CHECK_DEFAULT[provider]();
      if (!isSignedIn || !accessToken) return null;
      store.dispatch({
        type: UPSERT_ACCOUNT,
        payload: { provider, id: DEFAULT_ACCOUNT_ID, access_token: accessToken, status: "connected" },
      });
      return DEFAULT_ACCOUNT_ID;
    } catch (error) {
      console.error(`Error checking ${provider} auth status:`, error);
      return null;
    }
  };

  const restoreAdded = async (entry) => {
    // Listed straight away from the registry's copy of the profile, so
    // Settings knows who the account is even if its token turns out dead.
    store.dispatch({
      type: UPSERT_ACCOUNT,
      payload: {
        provider,
        id: entry.id,
        profile: { name: entry.name, email: entry.email, picture: entry.picture || null },
      },
    });

    const { accessToken, signedOut } = await requestAccountToken(provider, entry.id).catch(
      () => ({ accessToken: null, signedOut: false }),
    );
    store.dispatch({
      type: SET_ACCOUNT_TOKEN,
      payload: {
        provider,
        id: entry.id,
        access_token: accessToken,
        status: !accessToken && signedOut ? "needsReauth" : "connected",
      },
    });
    return accessToken ? entry.id : null;
  };

  const registered = await getRegisteredAccounts(provider);
  const restoredIds = (
    await Promise.all([restoreDefault(), ...registered.map(restoreAdded)])
  ).filter(Boolean);

  // The store may have started from the last popup's snapshot (see
  // store/snapshot.js): drop any account in it that's gone since — signed
  // out elsewhere, or a default account whose token is no longer there.
  const knownIds = new Set([...restoredIds, ...registered.map((entry) => entry.id)]);
  selectProviderAccounts(store.getState(), provider)
    .filter((account) => !knownIds.has(account.id))
    .forEach((account) =>
      store.dispatch({ type: REMOVE_ACCOUNT, payload: { provider, id: account.id } }),
    );

  await Promise.all(restoredIds.map((id) => loadAccountData(provider, id, { isRestore: true })));
  return restoredIds.length > 0;
};

// Signs in one more account of `provider` and loads its profile and
// calendars. Resolves with the new account's id. Rejects with
// `error.code === "duplicate"` when the chosen account is already
// connected.
export const connectAccount = async (provider) => {
  const hasDefault = !!selectAccount(store.getState(), provider, DEFAULT_ACCOUNT_ID);
  const existingEmails = otherAccountEmails(provider);
  let result;

  if (provider === "google" && !hasDefault) {
    const accessToken = await authenticateGoogleDefault();
    const info = await getGoogleUserInfo(accessToken);
    // The Chrome profile's own account takes over the default slot even if
    // it was already connected as an added account — drop that copy rather
    // than listing the same account twice.
    const duplicate = selectProviderAccounts(store.getState(), "google").find(
      (account) => normalizeEmail(account.profile?.email) === normalizeEmail(info.email),
    );
    if (duplicate) await disconnectAccount("google", duplicate.id);
    result = {
      accountId: DEFAULT_ACCOUNT_ID,
      accessToken,
      profile: { id: info.id, name: info.name, email: info.email, picture: info.picture },
    };
  } else {
    result = await requestAccountSignIn({
      provider,
      accountId: hasDefault ? undefined : DEFAULT_ACCOUNT_ID,
      existingEmails,
    });
  }

  store.dispatch({
    type: UPSERT_ACCOUNT,
    payload: {
      provider,
      id: result.accountId,
      access_token: result.accessToken,
      status: "connected",
      ...(result.profile && { profile: result.profile }),
    },
  });
  await loadAccountData(provider, result.accountId);
  return result.accountId;
};

// Signs an account whose token died back in, keeping its id — and so its
// enabled calendars and place in the list.
export const reconnectAccount = async (provider, accountId) => {
  const account = selectAccount(store.getState(), provider, accountId);
  let accessToken;

  if (provider === "google" && isDefaultAccount(accountId)) {
    accessToken = await authenticateGoogleDefault();
  } else {
    ({ accessToken } = await requestAccountSignIn({
      provider,
      accountId,
      existingEmails: otherAccountEmails(provider, accountId),
      loginHint: account?.profile?.email,
    }));
  }

  store.dispatch({
    type: SET_ACCOUNT_TOKEN,
    payload: { provider, id: accountId, access_token: accessToken, status: "connected" },
  });
  await loadAccountData(provider, accountId);
};

export const disconnectAccount = async (provider, accountId) => {
  if (isDefaultAccount(accountId)) {
    await SIGN_OUT_DEFAULT[provider]();
  } else {
    await requestAccountSignOut(provider, accountId);
  }
  await clearCachedProfile(provider, accountId);
  store.dispatch({ type: REMOVE_ACCOUNT, payload: { provider, id: accountId } });
};

// Makes sure an account has a token before a user-initiated action (Sync
// Now) — an account restored while offline is listed but has none yet.
export const ensureAccountToken = async (provider, accountId) => {
  const account = selectAccount(store.getState(), provider, accountId);
  if (!account || isAccountActive(account)) return !!account;
  if (account.status === "needsReauth") return false;

  const { accessToken, signedOut } = await requestAccountToken(provider, accountId).catch(
    () => ({ accessToken: null, signedOut: false }),
  );
  store.dispatch({
    type: SET_ACCOUNT_TOKEN,
    payload: {
      provider,
      id: accountId,
      access_token: accessToken,
      status: !accessToken && signedOut ? "needsReauth" : "connected",
    },
  });
  return !!accessToken;
};
