import { useState } from "react";

import { SET_OUTLOOK_USER_AUTH, SET_USER_AUTH, SET_ZOOM_USER_AUTH } from "../../../../store/actions";
import { fetchEvents, fetchUserProfile } from "../../../../store/services";
import { authenticateUser as authenticateGoogleUser, signOut } from "../../../../store/services/googleAuth";
import { fetchOutlookUserProfile } from "../../../../store/services/outlook";
import { authenticateUser as authenticateOutlookUser, signOut as signOutOutlook } from "../../../../store/services/outlookAuth";
import { fetchZoomUserProfile } from "../../../../store/services/zoom";
import { authenticateUser as authenticateZoomUser, signOut as signOutZoom } from "../../../../store/services/zoomAuth";

// Deliberately local (not the app-wide setIsAppLoading) — that flag swaps
// out the whole CalendarApp tree for a loader, which unmounts this screen
// and its parents' local "which Settings page is open" state, kicking the
// user back to the calendar home. Toggling a provider should never leave
// Settings.
export default function useIntegrationToggles(dispatch) {
  const [outlookError, setOutlookError] = useState(null);
  const [googleError, setGoogleError] = useState(null);
  const [zoomError, setZoomError] = useState(null);
  const [isGoogleBusy, setIsGoogleBusy] = useState(false);
  const [isOutlookBusy, setIsOutlookBusy] = useState(false);
  const [isZoomBusy, setIsZoomBusy] = useState(false);

  const handleGoogleToggle = async (next) => {
    setIsGoogleBusy(true);
    setGoogleError(null);

    try {
      if (next) {
        const accessToken = await authenticateGoogleUser();
        dispatch({
          type: SET_USER_AUTH,
          payload: { isSignedIn: true, access_token: accessToken },
        });
        fetchUserProfile(accessToken);
      } else {
        await signOut();
        dispatch({
          type: SET_USER_AUTH,
          payload: { isSignedIn: false, access_token: null },
        });
      }
      // Re-fetch so the merged event list drops (or picks back up) this
      // provider's events immediately instead of leaving stale entries
      // around until the next popup open.
      fetchEvents({ setIsEventSectionLoading: () => {} });
    } catch (error) {
      console.error("Error toggling Google connection:", error);
      setGoogleError(error.message || "Failed to connect to Google.");
    } finally {
      setIsGoogleBusy(false);
    }
  };

  const handleOutlookToggle = async (next) => {
    setIsOutlookBusy(true);
    setOutlookError(null);

    try {
      if (next) {
        const accessToken = await authenticateOutlookUser();
        dispatch({
          type: SET_OUTLOOK_USER_AUTH,
          payload: { isSignedIn: true, access_token: accessToken },
        });
        // Must resolve before fetchEvents: normalizing Outlook events marks
        // an attendee as "self" by comparing emails against this profile,
        // since Graph (unlike Google) doesn't flag it server-side.
        await fetchOutlookUserProfile(accessToken);
      } else {
        await signOutOutlook();
        dispatch({
          type: SET_OUTLOOK_USER_AUTH,
          payload: { isSignedIn: false, access_token: null },
        });
      }
      fetchEvents({ setIsEventSectionLoading: () => {} });
    } catch (error) {
      console.error("Error toggling Outlook connection:", error);
      setOutlookError(error.message || "Failed to connect to Outlook.");
    } finally {
      setIsOutlookBusy(false);
    }
  };

  const handleZoomToggle = async (next) => {
    setIsZoomBusy(true);
    setZoomError(null);

    try {
      if (next) {
        const accessToken = await authenticateZoomUser();
        dispatch({
          type: SET_ZOOM_USER_AUTH,
          payload: { isSignedIn: true, access_token: accessToken },
        });
        await fetchZoomUserProfile(accessToken);
      } else {
        await signOutZoom();
        dispatch({
          type: SET_ZOOM_USER_AUTH,
          payload: { isSignedIn: false, access_token: null },
        });
      }
      fetchEvents({ setIsEventSectionLoading: () => {} });
    } catch (error) {
      console.error("Error toggling Zoom connection:", error);
      setZoomError(error.message || "Failed to connect to Zoom.");
    } finally {
      setIsZoomBusy(false);
    }
  };

  return {
    googleError,
    outlookError,
    zoomError,
    isGoogleBusy,
    isOutlookBusy,
    isZoomBusy,
    handleGoogleToggle,
    handleOutlookToggle,
    handleZoomToggle,
  };
}
