import dayjs from "dayjs";

import { selectIsAnyAccountConnected } from "./selectors/accounts";

// The popup is a brand-new page every time it opens, so without this the
// store starts empty and the whole app sits behind the "setting things up"
// loader and then the event skeleton — restoring every account, refetching
// calendar lists, events and holidays — on every single open. Instead the
// accounts and the current month's events are mirrored into localStorage
// as they change, and the next open starts the store from that copy: the
// calendar renders instantly and useAuthBootstrap refreshes it silently in
// the background.
//
// localStorage (not chrome.storage) because it's synchronous — the store
// has to be seeded before the first render. Access tokens are kept too, as
// the default Google token already is (see googleTokenStorage.js); the
// background restore replaces them with fresh ones straight away.
const SNAPSHOT_KEY = "calendario_store_snapshot";
const SNAPSHOT_VERSION = 1;
const WRITE_DELAY_MS = 300;

const monthKey = (year, month) => `${year}-${month}`;
const todaysMonthKey = () => monthKey(dayjs().year(), dayjs().month());

const readSnapshot = () => {
  try {
    const snapshot = JSON.parse(localStorage.getItem(SNAPSHOT_KEY));
    return snapshot?.version === SNAPSHOT_VERSION ? snapshot : null;
  } catch {
    return null;
  }
};

const loaded = readSnapshot();
const hasAccounts =
  !!loaded?.accounts && selectIsAnyAccountConnected({ accounts: loaded.accounts });
// Events are only reused for the month the calendar opens on (today's).
const hasEvents = hasAccounts && loaded.events?.monthKey === todaysMonthKey();

// What useAuthBootstrap needs to know to skip its loaders.
export const hydratedFromSnapshot = { accounts: hasAccounts, events: hasEvents };

export const getPreloadedState = () => {
  if (!hasAccounts) return undefined;
  const preloaded = { accounts: loaded.accounts };
  if (hasEvents) {
    const { confirmedEventList, cancelledEventList, publicHolidays } = loaded.events;
    preloaded.events = { confirmedEventList, cancelledEventList, publicHolidays };
  }
  return preloaded;
};

// Mirrors the store into the snapshot. Events are only written while the
// calendar shows today's month — they're always the month on screen, and
// another month's would be thrown away on the next open anyway, so the last
// copy of today's month is kept instead.
export const persistSnapshot = (store) => {
  let lastAccounts = null;
  let lastEvents = null;
  let savedEvents = hasEvents ? loaded.events : null;
  let timer = null;

  const write = () => {
    clearTimeout(timer);
    timer = null;
    const { accounts, events, calendar } = store.getState();
    if (accounts === lastAccounts && events === lastEvents) return;
    lastAccounts = accounts;
    lastEvents = events;

    if (monthKey(calendar.year, calendar.month) === todaysMonthKey()) {
      savedEvents = { monthKey: todaysMonthKey(), ...events };
    }

    try {
      localStorage.setItem(
        SNAPSHOT_KEY,
        JSON.stringify({ version: SNAPSHOT_VERSION, accounts, events: savedEvents }),
      );
    } catch {
      // Over quota (a huge month of events) — drop it rather than keep a
      // stale copy around; the app just loads the slow way next time.
      try {
        localStorage.removeItem(SNAPSHOT_KEY);
      } catch {
        // Storage unavailable altogether.
      }
    }
  };

  store.subscribe(() => {
    if (!timer) timer = setTimeout(write, WRITE_DELAY_MS);
  });
  // The popup can close inside the write delay.
  window.addEventListener("pagehide", write);
};
