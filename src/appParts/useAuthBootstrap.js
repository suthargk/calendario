import { useEffect, useState } from "react";

import store from "../store/reducers";
import { fetchEvents, fetchHolidays, restoreProviderAccounts } from "../store/services";
import { fetchEventsAPI, fetchHolidayAPI } from "../store/services/utils";
import { hydratedFromSnapshot } from "../store/snapshot";

const noop = () => {};

// Restores every connected Google/Outlook/Zoom account on mount, hydrates
// Redux with them, and kicks off the initial events/holidays fetches. Drives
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
    const [isGoogleSignedIn, isOutlookSignedIn, isZoomSignedIn] = await Promise.all([
      restoreProviderAccounts("google"),
      restoreProviderAccounts("outlook"),
      restoreProviderAccounts("zoom"),
    ]);
    const isAnySignedIn = isGoogleSignedIn || isOutlookSignedIn || isZoomSignedIn;

    if (hydratedFromSnapshot.events) {
      // Already showing cached events: refresh whichever month is on screen
      // by now (the user may have moved on while this was restoring), with
      // no-op setters so nothing flips back to a skeleton.
      const { year, month } = store.getState().calendar;
      if (isAnySignedIn) fetchEventsAPI(year, month, noop);
      if (isGoogleSignedIn) fetchHolidayAPI(year, month, noop);
    } else {
      // Holidays are Google-only — without a Google account nothing would
      // ever clear this flag, leaving the skeleton (which renders while
      // either section is loading) stuck forever.
      if (isGoogleSignedIn) {
        fetchHolidays({ setIsHolidaySectionLoading });
      } else {
        setIsHolidaySectionLoading(false);
      }

      if (isAnySignedIn) {
        fetchEvents({ setIsEventSectionLoading }).catch((error) =>
          console.error("Error fetching events:", error),
        );
      }
    }

    setIsAppLoading(false);
  };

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
