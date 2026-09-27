import {
  REMOVE_ACCOUNT,
  SET_ACCOUNT_CALENDARS,
  SET_ACCOUNT_ENABLED_CALENDAR_IDS,
  SET_ACCOUNT_LAST_SYNCED,
  SET_ACCOUNT_PROFILE,
  SET_ACCOUNT_TOKEN,
  UPSERT_ACCOUNT,
} from "../actions";
import { DEFAULT_ACCOUNT_ID } from "../selectors/accounts";

// Every connected Google, Outlook and Zoom account, grouped by provider and
// kept in the order they were connected. Each account owns its token,
// profile and (Google/Outlook only) its calendar list and which of those
// calendars are synced:
//
//   { id, provider, access_token, status, profile, lastSyncedAt,
//     calendars, enabledIds }
//
// `status` is "connected", or "needsReauth" once the account's token can no
// longer be refreshed silently: it stays listed in Settings so the user can
// reconnect it, but nothing fetches from it until they do.
const INITIAL_ACCOUNTS = {
  google: [],
  outlook: [],
  zoom: [],
};

const createAccount = (provider, id) => ({
  id,
  provider,
  access_token: null,
  status: "connected",
  profile: null,
  lastSyncedAt: null,
  calendars: [],
  enabledIds: [],
});

// Applies `update` to the one account the payload names, leaving the state
// untouched when that account isn't connected (e.g. a late response for an
// account the user disconnected meanwhile).
const updateAccount = (state, { provider, id }, update) => {
  const list = state[provider] || [];
  if (!list.some((account) => account.id === id)) return state;

  return {
    ...state,
    [provider]: list.map((account) =>
      account.id === id ? { ...account, ...update(account) } : account,
    ),
  };
};

const accountsReducer = (state = INITIAL_ACCOUNTS, action) => {
  switch (action.type) {
    case UPSERT_ACCOUNT: {
      const { provider, id, ...fields } = action.payload;
      const list = state[provider] || [];
      const exists = list.some((account) => account.id === id);

      return {
        ...state,
        [provider]: exists
          ? list.map((account) =>
              account.id === id ? { ...account, ...fields } : account,
            )
          : // The default account (the first one ever connected) always
            // leads the list, even when an added account finished loading
            // before it on startup.
            id === DEFAULT_ACCOUNT_ID
            ? [{ ...createAccount(provider, id), ...fields }, ...list]
            : [...list, { ...createAccount(provider, id), ...fields }],
      };
    }
    case REMOVE_ACCOUNT: {
      const { provider, id } = action.payload;
      return {
        ...state,
        [provider]: (state[provider] || []).filter((account) => account.id !== id),
      };
    }
    case SET_ACCOUNT_TOKEN: {
      const { access_token, status = "connected" } = action.payload;
      return updateAccount(state, action.payload, () => ({ access_token, status }));
    }
    case SET_ACCOUNT_PROFILE: {
      return updateAccount(state, action.payload, () => ({
        profile: action.payload.profile,
      }));
    }
    case SET_ACCOUNT_LAST_SYNCED: {
      return updateAccount(state, action.payload, () => ({
        lastSyncedAt: action.payload.lastSyncedAt,
      }));
    }
    case SET_ACCOUNT_CALENDARS: {
      return updateAccount(state, action.payload, () => ({
        calendars: action.payload.calendars,
      }));
    }
    case SET_ACCOUNT_ENABLED_CALENDAR_IDS: {
      return updateAccount(state, action.payload, () => ({
        enabledIds: action.payload.enabledIds,
      }));
    }
    default:
      return state;
  }
};

export default accountsReducer;
