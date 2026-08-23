import { useEffect } from "react";

import { fetchEventsAPI, fetchHolidayAPI } from "../store/services/utils";

// background.js polls the Calendar APIs every minute to keep the toolbar
// badge fresh, but that's a completely separate fetch from the popup's own
// Redux store — previously the visible event list only ever refreshed on
// mount or a manual action, so edits made elsewhere (another tab, another
// device) sat stale until the popup was closed and reopened. It pings this
// message on every tick; the popup can't just take its fetched events (that
// fetch is scoped to today with a couple of trimmed fields, purely for the
// badge) so it re-runs its own full fetch for whatever month is currently on
// screen instead. A no-op in place of setIsEventSectionLoading keeps this
// silent — the real setter would flip the list to its loading skeleton every
// minute even though nothing may have changed.
export default function usePollTickRefresh({
  isUserSignedIn,
  isGoogleSignedIn,
  currentFullDate,
}) {
  useEffect(() => {
    if (typeof chrome === "undefined" || !chrome.runtime?.onMessage) return;
    if (!isUserSignedIn) return;

    const onMessage = (message) => {
      if (message?.type !== "CALENDARIO_POLL_TICK") return;

      fetchEventsAPI(currentFullDate.year, currentFullDate.month, () => {});
      if (isGoogleSignedIn) {
        fetchHolidayAPI(currentFullDate.year, currentFullDate.month, () => {});
      }
    };

    chrome.runtime.onMessage.addListener(onMessage);
    return () => chrome.runtime.onMessage.removeListener(onMessage);
  }, [isUserSignedIn, isGoogleSignedIn, currentFullDate.year, currentFullDate.month]);
}
