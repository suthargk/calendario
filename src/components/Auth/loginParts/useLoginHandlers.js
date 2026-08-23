import { useState } from "react";

import {
  SET_OUTLOOK_USER_AUTH,
  SET_USER_AUTH,
  SET_ZOOM_USER_AUTH,
} from "../../../store/actions";
import {
  fetchEvents,
  fetchHolidays,
  fetchUserProfile,
} from "../../../store/services";
import { authenticateUser } from "../../../store/services/googleAuth";
import { fetchOutlookUserProfile } from "../../../store/services/outlook";
import { authenticateUser as authenticateOutlookUser } from "../../../store/services/outlookAuth";
import { fetchZoomUserProfile } from "../../../store/services/zoom";
import { authenticateUser as authenticateZoomUser } from "../../../store/services/zoomAuth";

export default function useLoginHandlers({
  dispatch,
  setIsEventSectionLoading,
  setIsHolidaySectionLoading,
}) {
  const [isLoading, setIsLoading] = useState(false);
  const [isOutlookLoading, setIsOutlookLoading] = useState(false);
  const [isZoomLoading, setIsZoomLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleSignIn = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const accessToken = await authenticateUser();

      dispatch({
        type: SET_USER_AUTH,
        payload: {
          isSignedIn: true,
          access_token: accessToken,
        },
      });

      fetchEvents({ setIsEventSectionLoading });
      fetchHolidays({ setIsHolidaySectionLoading });
      fetchUserProfile(accessToken);
    } catch (err) {
      console.error("Authentication error:", err);
      setError(err.message || "Failed to sign in. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleOutlookSignIn = async () => {
    setIsOutlookLoading(true);
    setError(null);

    try {
      const accessToken = await authenticateOutlookUser();

      dispatch({
        type: SET_OUTLOOK_USER_AUTH,
        payload: {
          isSignedIn: true,
          access_token: accessToken,
        },
      });

      // Must resolve before fetchEvents: normalizing Outlook events marks an
      // attendee as "self" by comparing emails against this profile, since
      // Graph (unlike Google) doesn't flag it server-side.
      await fetchOutlookUserProfile(accessToken);
      fetchEvents({ setIsEventSectionLoading });
    } catch (err) {
      console.error("Outlook authentication error:", err);
      setError(err.message || "Failed to sign in. Please try again.");
    } finally {
      setIsOutlookLoading(false);
    }
  };

  const handleZoomSignIn = async () => {
    setIsZoomLoading(true);
    setError(null);

    try {
      const accessToken = await authenticateZoomUser();

      dispatch({
        type: SET_ZOOM_USER_AUTH,
        payload: {
          isSignedIn: true,
          access_token: accessToken,
        },
      });

      await fetchZoomUserProfile(accessToken);
      fetchEvents({ setIsEventSectionLoading });
    } catch (err) {
      console.error("Zoom authentication error:", err);
      setError(err.message || "Failed to sign in. Please try again.");
    } finally {
      setIsZoomLoading(false);
    }
  };

  return {
    isLoading,
    isOutlookLoading,
    isZoomLoading,
    error,
    handleSignIn,
    handleOutlookSignIn,
    handleZoomSignIn,
  };
}
