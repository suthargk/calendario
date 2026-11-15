import { ADD_HOLIDAYS, SET_ACCOUNT_LAST_SYNCED } from '../actions';
import { onLocalEventChange } from '../localEventChanges';
import store from '../reducers';
import {
  accountKey,
  getAccountEnabledCalendarIds,
  PROVIDERS,
  selectActiveAccounts,
  selectAllActiveAccounts,
  selectProviderAccounts,
} from '../selectors/accounts';
import { getColorOnEventCard } from '../reducers/utils';
import { hydratedFromSnapshot } from '../snapshot';
import { dropCrossAccountDuplicates } from '../../utils/crossAccountDuplicates';
import { commitEvents, fetchAccountEvents } from './eventFetch';
import { createMonthCache } from './monthCache';
import {
  belongsToAccount,
  calendarSourceKey,
  departedAccounts,
  removeEventsPatch,
  upsertEventPatch,
} from './monthCacheSources';
import { createMonthCacheStorage } from './monthCacheStorage';
import { monthKey, monthRange } from './monthCacheTime';
import { fetchHolidayItems } from './userProfileAndHolidays';

// Wires the month cache (monthCache.js) to the app: what's on screen comes
// from the calendar slice, what it's made of from the connected accounts,
// and it renders into the events slice. Nothing has to ask for a month to
// be loaded — a store subscription below follows the calendar, so every way
// of changing month (arrows, the day strip, Today, the date picker, search,
// reminders) gets the same cached-first behaviour, and connecting,
// disconnecting or toggling a calendar re-composes the month on its own.

const visibleMonth = () => {
  const { year, month } = store.getState().calendar;
  return monthKey(year, month);
};

const isOnline = () => typeof navigator === "undefined" || navigator.onLine !== false;


// Events come in per calendar (Zoom: one synthetic "zoom" calendar) of
// every usable account; each account's calendars are fetched together.
let sourcesFor = null;
let eventSources = [];
const getEventSources = () => {
  const { accounts } = store.getState();
  if (accounts !== sourcesFor) {
    sourcesFor = accounts;
    eventSources = selectAllActiveAccounts(store.getState()).flatMap((account) => {
      const calendarIds =
        account.provider === "zoom" ? ["zoom"] : getAccountEnabledCalendarIds(account);
      return calendarIds.map((calendarId) => ({
        key: calendarSourceKey(account.provider, account.id, calendarId),
        group: accountKey(account.provider, account.id),
        provider: account.provider,
        accountId: account.id,
        calendarId,
      }));
    });
  }
  return eventSources;
};

const sameCalendar = (a, b) => (a ?? null) === (b ?? null);

const fetchEventGroup = async ({ sources, month, signal }) => {
  const { provider, accountId } = sources[0];
  const items = await fetchAccountEvents({
    provider,
    accountId,
    ...monthRange(month),
    calendarIds: sources.map((source) => source.calendarId),
    signal,
  });
  if (sources.length === 1) return { [sources[0].key]: items };

  const bySource = Object.fromEntries(sources.map((source) => [source.key, []]));
  items.forEach((item) => {
    const source = sources.find((candidate) => sameCalendar(candidate.calendarId, item.calendarId));
    bySource[(source || sources[0]).key].push(item);
  });
  return bySource;
};

const eventStorage = createMonthCacheStorage("events");
const holidayStorage = createMonthCacheStorage("holidays");

const eventCache = createMonthCache({
  getVisibleMonth: visibleMonth,
  getSources: getEventSources,
  fetchGroup: fetchEventGroup,
  render: (month, items) => commitEvents(items),
  // Events get their (random) colors once, as they're cached, keeping the
  // ones a refetch of the same events already had — so a month glimpsed
  // before it's opened (the day strip's dots) looks the same once it is.
  prepare: (items, previousItems) => getColorOnEventCard({ items }, previousItems),
  // "Last synced" is per account, for any of its fetches that succeeded.
  onFetched: ({ sources, ok }) => {
    if (!ok) return;
    const { provider, accountId } = sources[0];
    store.dispatch({
      type: SET_ACCOUNT_LAST_SYNCED,
      payload: { provider, id: accountId, lastSyncedAt: Date.now() },
    });
  },
  storage: eventStorage,
  isOnline,
  initiallyRendered: hydratedFromSnapshot.events,
});

// The public holiday calendar, read through any Google account.
const HOLIDAY_SOURCES = [{ key: "holidays", group: "holidays" }];
const getHolidaySources = () =>
  selectActiveAccounts(store.getState(), "google").length ? HOLIDAY_SOURCES : [];

const holidayCache = createMonthCache({
  getVisibleMonth: visibleMonth,
  getSources: getHolidaySources,
  fetchGroup: async ({ month }) => {
    const data = await fetchHolidayItems(monthRange(month));
    return { holidays: data?.items || [] };
  },
  render: (month, items) => store.dispatch({ type: ADD_HOLIDAYS, payload: { items } }),
  storage: holidayStorage,
  isOnline,
  initiallyRendered: hydratedFromSnapshot.events,
});

const caches = [eventCache, holidayCache];

// --- Accounts coming and going ---------------------------------------------

// An account that's gone, can't be fetched until it's signed back in, or is
// suddenly someone else loses everything cached for it — none of it may be
// shown for whoever is connected next under that id.
const purgeDepartedAccounts = (before, after) =>
  departedAccounts(before, after).forEach(({ provider, id }) =>
    eventCache.purge(belongsToAccount(provider, id)),
  );

let isHydrated = false;
let isStarted = false;

// Months persisted for an account removed while the popup was closed.
const pruneUnknownAccounts = () => {
  if (!isHydrated || !isStarted) return;
  const state = store.getState();
  const known = PROVIDERS.flatMap((provider) =>
    selectProviderAccounts(state, provider)
      .filter((account) => account.status !== "needsReauth")
      .map((account) => `${accountKey(provider, account.id)}:`),
  );
  eventCache.purge((sourceKey) => !known.some((prefix) => sourceKey.startsWith(prefix)));
};

// --- Following the store ---------------------------------------------------

const sourcesSignature = () =>
  `${getEventSources().map((source) => source.key).join(",")}/${getHolidaySources().length}`;

let lastMonth = visibleMonth();
let lastSignature = sourcesSignature();
let lastAccounts = store.getState().accounts;

store.subscribe(() => {
  const { accounts } = store.getState();
  if (accounts !== lastAccounts) {
    purgeDepartedAccounts(lastAccounts, accounts);
    lastAccounts = accounts;
  }
  const month = visibleMonth();
  const signature = sourcesSignature();
  if (month === lastMonth && signature === lastSignature) return;
  // Updated before showing: showing dispatches, which re-enters here.
  lastMonth = month;
  lastSignature = signature;
  caches.forEach((cache) => cache.show());
});

// Edits made in the app (RSVP, reschedule, move, delete…) go into the
// cached months as well as the list on screen, so navigating away and back
// — or a background refresh racing the edit — can't bring the old version
// back.
onLocalEventChange(({ updated, removed }) => {
  if (removed?.length) eventCache.patch(removeEventsPatch(removed));
  if (!updated) return;
  // Copies from other accounts are cached under their own accounts; the
  // list is rebuilt from them each time the month is composed.
  const { otherCopies = [], ...event } = updated;
  [event, ...otherCopies].forEach((item) => eventCache.patch(upsertEventPatch(item)));
});

if (typeof window !== "undefined") {
  window.addEventListener("online", () => {
    caches.forEach((cache) => {
      cache.retry();
      cache.show();
    });
  });
  window.addEventListener("offline", () => caches.forEach((cache) => cache.show()));
}

eventStorage.loadAll().then((records) => {
  eventCache.hydrate(records);
  isHydrated = true;
  pruneUnknownAccounts();
});
holidayStorage.loadAll().then((records) => holidayCache.hydrate(records));

// --- Public API -------------------------------------------------------------

// Lets the cache start fetching — once the accounts have been restored
// (their tokens refreshed), so it doesn't race that with stale tokens.
// Until then whatever is cached is shown, but nothing is requested.
export const startMonthSync = () => {
  isStarted = true;
  caches.forEach((cache) => cache.start());
  // Opening the popup has always synced the month on screen, and edits
  // made elsewhere since the last open should show — so it's refreshed
  // even when its cached copy is still within the fresh window (cached
  // neighbours aren't).
  eventCache.refresh(visibleMonth());
  pruneUnknownAccounts();
};

// After an edit: refetches `month` from every account, and marks every
// other cached month stale (the edit may reach them — a moved event, a
// recurring series). Resolves once done; never rejects.
export const refreshMonthEvents = (year, month) =>
  eventCache.refresh(monthKey(year, month), { invalidate: true });

export const refreshMonthHolidays = (year, month) => holidayCache.refresh(monthKey(year, month));

// The background poll: brings the month on screen up to date, joining any
// request for it already under way.
export const refreshVisibleMonth = () =>
  Promise.all(caches.map((cache) => cache.refresh(visibleMonth())));

export const retryVisibleMonth = () => caches.forEach((cache) => cache.retry());

// Sync Now (and the other account actions in Settings): refreshes the month
// on screen for every account, one provider's, or one account's. Resolves
// one `{ account, ok }` per account; rejects only when every one failed.
export const fetchEvents = async ({ provider, accountId } = {}) => {
  const groups = [
    ...new Set(
      getEventSources()
        .filter(
          (source) =>
            (!provider || source.provider === provider) &&
            (!accountId || source.accountId === accountId),
        )
        .map((source) => source.group),
    ),
  ];
  if (!groups.length) return [];
  const results = await eventCache.refresh(visibleMonth(), { groups });
  const outcomes = results.map(({ group, ok, error }) => {
    const source = getEventSources().find((candidate) => candidate.group === group);
    return {
      account: { provider: source?.provider, id: source?.accountId },
      ok,
      error,
    };
  });
  if (outcomes.every(({ ok }) => !ok)) throw outcomes[0].error;
  return outcomes;
};

export const fetchHolidays = () => holidayCache.refresh(visibleMonth());

// Whether each section has anything to show for the month on screen yet.
export const subscribeMonthLoading = (listener) => {
  const emit = () =>
    listener({
      events: eventCache.getStatus().loading,
      holidays: holidayCache.getStatus().loading,
    });
  const unsubscribes = caches.map((cache) => cache.subscribe(emit));
  emit();
  return () => unsubscribes.forEach((unsubscribe) => unsubscribe());
};

// The visible month's sync state, for the status line above the events:
// { loading, refreshing, stale, offline, failedGroups: ["google:default", …] }.
export const subscribeMonthStatus = (listener) => eventCache.subscribe(listener);

// A month's cached events — e.g. a neighbour that was prefetched — without
// putting it on screen or fetching anything: `{ confirmed, cancelled }`, or
// null when nothing is cached for it yet. `subscribeMonthCache` /
// `getMonthCacheRevision` tell when that may have changed.
export const getCachedMonthEvents = (year, month) => {
  const items = eventCache.compose(monthKey(year, month));
  if (!items) return null;
  const unique = dropCrossAccountDuplicates(items);
  return {
    confirmed: unique.filter((event) => event.status !== "cancelled"),
    cancelled: unique.filter((event) => event.status === "cancelled"),
  };
};
export const subscribeMonthCache = (listener) => eventCache.subscribeChanges(listener);
export const getMonthCacheRevision = () => eventCache.getRevision();
export const getMonthStatus = () => eventCache.getStatus();
