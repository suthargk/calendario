import { useEffect, useState } from "react";

import { fetchEvents, fetchHolidays } from "../../../../store/services";

export default function useAccountActions({ provider, config, dispatch, onBack }) {
  const [isSyncing, setIsSyncing] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);
  const [, setTick] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => setTick((tick) => tick + 1), 30000);
    return () => clearInterval(interval);
  }, []);

  const handleSyncNow = async () => {
    setIsSyncing(true);
    try {
      // Scoped to this account's provider — fetchEvents would otherwise
      // also re-fetch (and touch the last-synced timestamp of) whichever
      // other provider happens to be connected. Holidays are Google-only,
      // so there's nothing to sync there for an Outlook account.
      const tasks = [
        fetchEvents({ setIsEventSectionLoading: () => {}, provider }),
      ];
      if (provider === "google") {
        tasks.push(fetchHolidays({ setIsHolidaySectionLoading: () => {} }));
      }
      await Promise.all(tasks);
    } catch (error) {
      console.log("Error syncing calendar:", error);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleDisconnect = async () => {
    setIsDisconnecting(true);
    try {
      await config.signOut();
      dispatch({
        type: config.authAction,
        payload: { isSignedIn: false, access_token: null },
      });
      // Re-fetch so the merged event list drops this provider's events
      // immediately instead of leaving stale entries around until the next
      // popup open.
      fetchEvents({ setIsEventSectionLoading: () => {} });
      onBack();
    } catch (error) {
      console.error("Error signing out:", error);
    } finally {
      setIsDisconnecting(false);
    }
  };

  return { isSyncing, isDisconnecting, handleSyncNow, handleDisconnect };
}
