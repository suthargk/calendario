import dayjs from 'dayjs';

import { ADD_EVENTS, SET_ACCOUNT_LAST_SYNCED } from '../actions';
import store from '../reducers';
import { DEFAULT_ACCOUNT_ID } from '../selectors/accounts';
import { runForActiveAccounts } from './accountFanout';
import { notifyBackgroundOfEvents } from './badge';
import { fetchGoogleEventItems } from './googleEventFetch';
import { fetchOutlookEventsForRange } from './outlook';
import { fetchZoomEventsForRange } from './zoom';

const FETCHERS = {
  google: fetchGoogleEventItems,
  outlook: fetchOutlookEventsForRange,
  zoom: fetchZoomEventsForRange,
};

const PROVIDERS = Object.keys(FETCHERS);

export const fetchEvents = async ({
  timeMin = dayjs().startOf("month").utc().format(),
  timeMax = dayjs().endOf("month").utc().format(),
  setIsEventSectionLoading,
  // Scope the fetch to one provider ("google" | "outlook" | "zoom"), or to
  // one account of it with `accountId` too. Used by the per-account "Sync
  // Now" button, which shouldn't also re-fetch (or touch the last-synced
  // timestamp of) every other connected account. Leave both undefined for
  // the normal "refresh whatever is signed in" case.
  provider,
  accountId,
}) => {
  setIsEventSectionLoading(true);

  const isInScope = (event) =>
    (!provider || event.provider === provider) &&
    (!accountId || (event.accountId || DEFAULT_ACCOUNT_ID) === accountId);

  // Every account is fetched independently — one failing shouldn't blank
  // out events from the others.
  let items = [];
  let outcomes = [];
  let fetchError = null;
  try {
    ({ items, outcomes } = await runForActiveAccounts({
      providers: provider ? [provider] : PROVIDERS,
      accountFilter: accountId ? (account) => account.id === accountId : undefined,
      run: (account) => FETCHERS[account.provider]({ timeMin, timeMax, accountId: account.id }),
    }));
  } catch (error) {
    fetchError = error;
  }

  // ADD_EVENTS replaces the whole list rather than merging, so a scoped
  // sync has to carry forward every other account's currently-stored
  // events itself or they'd be wiped out. A full fetch also drops events of
  // accounts that are no longer usable (disconnected, or needing reconnect).
  const isScoped = !!(provider || accountId);
  const { confirmedEventList, cancelledEventList } = store.getState().events;
  const preservedItems = isScoped
    ? [...confirmedEventList, ...cancelledEventList].filter((event) => !isInScope(event))
    : [];

  const mergedItems = [...preservedItems, ...items];

  try {
    store.dispatch({
      type: ADD_EVENTS,
      payload: { items: mergedItems },
    });

    // Each account's "last synced" only reflects its own fetch actually
    // running and succeeding.
    const syncedAt = Date.now();
    outcomes
      .filter(({ ok }) => ok)
      .forEach(({ account }) =>
        store.dispatch({
          type: SET_ACCOUNT_LAST_SYNCED,
          payload: { provider: account.provider, id: account.id, lastSyncedAt: syncedAt },
        }),
      );

    notifyBackgroundOfEvents(mergedItems);
  } finally {
    // Guarantee the loading flag clears even if something in the dispatch
    // (e.g. a malformed event from either provider) throws — otherwise the
    // UI is stuck on the skeleton forever with no indication why.
    setIsEventSectionLoading(false);
  }

  if (fetchError) throw fetchError;
  // One `{ account, ok }` per account that ran, so a caller can tell a
  // partial failure (some accounts synced, some didn't) from full success.
  return outcomes;
};
