import { useEffect, useState } from "react";

import { fetchEvents, fetchHolidays, restoreProviderAccounts } from "../store/services";

// Restores every connected Google/Outlook/Zoom account on mount, hydrates
// Redux with them, and kicks off the initial events/holidays fetches. Drives
// the three loading flags the app's top-level render branches on (app
// loader vs. login vs. calendar).
export default function useAuthBootstrap() {
  const [isAppLoading, setIsAppLoading] = useState(true);
  const [isEventSectionLoading, setIsEventSectionLoading] = useState(true);
  const [isHolidaySectionLoading, setIsHolidaySectionLoading] = useState(true);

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

    // Holidays are Google-only — without a Google account nothing would
    // ever clear this flag, leaving the skeleton (which renders while
    // either section is loading) stuck forever.
    if (isGoogleSignedIn) {
      fetchHolidays({ setIsHolidaySectionLoading });
    } else {
      setIsHolidaySectionLoading(false);
    }

    if (isGoogleSignedIn || isOutlookSignedIn || isZoomSignedIn) {
      fetchEvents({ setIsEventSectionLoading }).catch((error) =>
        console.error("Error fetching events:", error),
      );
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
