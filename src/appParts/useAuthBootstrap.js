import { useEffect, useState } from "react";

import { restoreProviderAccounts } from "../store/services";
import { startMonthSync, subscribeMonthLoading } from "../store/services/monthEvents";
import { startTaskSync } from "../store/services/tasks/taskSync";
import { hydratedFromSnapshot } from "../store/snapshot";

// Restores every connected Google/Outlook/Zoom account on mount, hydrates
// Redux with them, and starts the month cache's fetching. Drives
// the three loading flags the app's top-level render branches on (app
// loader vs. login vs. calendar).
//
// When the store already started from the last open's snapshot (see
// store/snapshot.js) the loaders are skipped and all of this runs silently
// in the background, swapping fresh data in under what's already on screen.
export default function useAuthBootstrap() {
  const [isAppLoading, setIsAppLoading] = useState(!hydratedFromSnapshot.accounts);
  const [isEventSectionLoading, setIsEventSectionLoading] = useState(
    !hydratedFromSnapshot.events,
  );
  const [isHolidaySectionLoading, setIsHolidaySectionLoading] = useState(
    !hydratedFromSnapshot.events,
  );

  // Each account's own checks/fetches stay sequential (the profile before
  // the calendar list, which reconciles the persisted enabled-calendar-ids
  // every event fetch reads) but the providers don't depend on each other —
  // restoring them one after another would stack their round-trip latencies
  // on the loading skeleton the popup shows on every open. Each restore
  // catches its own errors and never rejects.
  const getAuth = async () => {
    await Promise.all([
      restoreProviderAccounts("google"),
      restoreProviderAccounts("outlook"),
      restoreProviderAccounts("zoom"),
    ]);
    // Accounts are usable now — let the month cache fetch whichever month
    // is on screen by now (the user may have moved on while this was
    // restoring), then its neighbours.
    startMonthSync();
    // Tasks too: cached ones show at once, then each account with tasks
    // access is brought up to date.
    startTaskSync();
    setIsAppLoading(false);
  };

  // Each section shows its skeleton only while the cache has nothing at all
  // for the month on screen — a cached month (even a stale one being
  // refreshed) shows straight away.
  useEffect(
    () =>
      subscribeMonthLoading(({ events, holidays }) => {
        setIsEventSectionLoading(events);
        setIsHolidaySectionLoading(holidays);
      }),
    [],
  );

  useEffect(() => {
    getAuth();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    isAppLoading,
    isEventSectionLoading,
    isHolidaySectionLoading,
    setIsEventSectionLoading,
    setIsHolidaySectionLoading,
  };
}
