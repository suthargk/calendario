import { useEffect, useState } from "react";

import { SET_OUTLOOK_USER_AUTH, SET_USER_AUTH, SET_ZOOM_USER_AUTH } from "../store/actions";
import {
  fetchCalendarList,
  fetchEvents,
  fetchHolidays,
  fetchUserProfile,
} from "../store/services";
import { checkAuthStatus } from "../store/services/googleAuth";
import {
  fetchOutlookCalendarList,
  fetchOutlookUserProfile,
} from "../store/services/outlook";
import { checkAuthStatus as checkOutlookAuthStatus } from "../store/services/outlookAuth";
import { fetchZoomUserProfile } from "../store/services/zoom";
import { checkAuthStatus as checkZoomAuthStatus } from "../store/services/zoomAuth";

// Checks Google/Outlook/Zoom sign-in status on mount, hydrates Redux with
// whatever's signed in, and kicks off the initial events/holidays/calendar
// list fetches. Drives the three loading flags the app's top-level render
// branches on (app loader vs. login vs. calendar).
export default function useAuthBootstrap(dispatch) {
  const [isAppLoading, setIsAppLoading] = useState(true);
  const [isEventSectionLoading, setIsEventSectionLoading] = useState(true);
  const [isHolidaySectionLoading, setIsHolidaySectionLoading] = useState(true);

  // Each provider's own checks/fetches stay sequential (Outlook's profile
  // fetch must precede its calendar list, etc.) but the three providers
  // don't depend on each other at all — running them one after another was
  // stacking their round-trip latencies, stretching how long the popup sits
  // on its loading skeleton every time it cold-boots (the popup, unlike the
  // side panel, re-mounts from scratch on every open). Promise.all instead
  // of Promise.allSettled is fine here: each function already catches its
  // own errors and never rejects.
  const checkGoogle = async () => {
    try {
      const { isSignedIn, accessToken } = await checkAuthStatus();

      dispatch({
        type: SET_USER_AUTH,
        payload: {
          isSignedIn,
          access_token: accessToken,
        },
      });

      if (isSignedIn && accessToken) {
        fetchHolidays({ setIsHolidaySectionLoading });
        fetchUserProfile(accessToken);
        try {
          // Must resolve before fetchEvents below: it reconciles the
          // persisted enabled-calendar-ids with Redux, which starts every
          // reload empty. Without this, fetchEvents falls back to "primary"
          // only, even though a secondary calendar is enabled in storage.
          await fetchCalendarList();
        } catch (error) {
          console.error("Error fetching Google calendar list:", error);
        }
        return true;
      }

      // Holidays are Google-only — if Google isn't connected, nothing will
      // ever call fetchHolidays to clear this flag, which would otherwise
      // leave the skeleton stuck forever (it renders while
      // isEventSectionLoading OR isHolidaySectionLoading is true).
      setIsHolidaySectionLoading(false);
      return false;
    } catch (error) {
      console.error("Error checking Google auth status:", error);
      dispatch({
        type: SET_USER_AUTH,
        payload: { isSignedIn: false, access_token: null },
      });
      setIsHolidaySectionLoading(false);
      return false;
    }
  };

  const checkOutlook = async () => {
    try {
      const { isSignedIn, accessToken } = await checkOutlookAuthStatus();

      dispatch({
        type: SET_OUTLOOK_USER_AUTH,
        payload: {
          isSignedIn,
          access_token: accessToken,
        },
      });

      if (isSignedIn && accessToken) {
        // Must resolve before fetchEvents below: normalizing Outlook events
        // marks an attendee as "self" by comparing emails against this
        // profile, since Graph (unlike Google) doesn't flag it server-side.
        await fetchOutlookUserProfile(accessToken);
        try {
          // Same reconciliation as the Google branch above, for the
          // Outlook enabled-calendar-ids slice.
          await fetchOutlookCalendarList();
        } catch (error) {
          console.error("Error fetching Outlook calendar list:", error);
        }
        return true;
      }
      return false;
    } catch (error) {
      console.error("Error checking Outlook auth status:", error);
      dispatch({
        type: SET_OUTLOOK_USER_AUTH,
        payload: { isSignedIn: false, access_token: null },
      });
      return false;
    }
  };

  const checkZoom = async () => {
    try {
      const { isSignedIn, accessToken } = await checkZoomAuthStatus();

      dispatch({
        type: SET_ZOOM_USER_AUTH,
        payload: { isSignedIn, access_token: accessToken },
      });

      if (isSignedIn && accessToken) {
        await fetchZoomUserProfile(accessToken);
        return true;
      }
      return false;
    } catch (error) {
      console.error("Error checking Zoom auth status:", error);
      dispatch({
        type: SET_ZOOM_USER_AUTH,
        payload: { isSignedIn: false, access_token: null },
      });
      return false;
    }
  };

  const getAuth = async () => {
    const [isGoogleSignedIn, isOutlookSignedIn, isZoomSignedIn] = await Promise.all([
      checkGoogle(),
      checkOutlook(),
      checkZoom(),
    ]);

    if (isGoogleSignedIn || isOutlookSignedIn || isZoomSignedIn) {
      fetchEvents({ setIsEventSectionLoading });
    }

    setIsAppLoading(false);
  };

  useEffect(() => {
    getAuth();
  }, []);

  return {
    isAppLoading,
    isEventSectionLoading,
    isHolidaySectionLoading,
    setIsEventSectionLoading,
    setIsHolidaySectionLoading,
  };
}
