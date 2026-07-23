import React, { useState } from "react";

import { motion } from "framer-motion";
import { connect } from "react-redux";

import GoogleIcon from "../../../assets/icons/GoogleIcon";
import OutlookIcon from "../../../assets/icons/OutlookIcon";
import ZoomIcon from "../../../assets/icons/ZoomIcon";
import { useTranslation } from "../../../i18n";
import { SET_OUTLOOK_USER_AUTH, SET_USER_AUTH, SET_ZOOM_USER_AUTH } from "../../../store/actions";
import { fetchEvents, fetchUserProfile } from "../../../store/services";
import { fetchOutlookUserProfile } from "../../../store/services/outlook";
import { fetchZoomUserProfile } from "../../../store/services/zoom";
import {
  authenticateUser as authenticateGoogleUser,
  signOut,
} from "../../../store/services/googleAuth";
import {
  authenticateUser as authenticateOutlookUser,
  signOut as signOutOutlook,
} from "../../../store/services/outlookAuth";
import {
  authenticateUser as authenticateZoomUser,
  signOut as signOutZoom,
} from "../../../store/services/zoomAuth";
import Account from "../Account";
import Integration from "./Integration";

const Integrations = ({
  dispatch,
  isUserSignedIn,
  isOutlookSignedIn,
  isZoomSignedIn,
  tabActive,
  onOpenAccountDetail,
}) => {
  const { t } = useTranslation();
  const [outlookError, setOutlookError] = useState(null);
  const [googleError, setGoogleError] = useState(null);
  const [zoomError, setZoomError] = useState(null);
  const [isGoogleBusy, setIsGoogleBusy] = useState(false);
  const [isOutlookBusy, setIsOutlookBusy] = useState(false);
  const [isZoomBusy, setIsZoomBusy] = useState(false);

  // Deliberately local (not the app-wide setIsAppLoading) — that flag swaps
  // out the whole CalendarApp tree for a loader, which unmounts this screen
  // and its parents' local "which Settings page is open" state, kicking the
  // user back to the calendar home. Toggling a provider should never leave
  // Settings.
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
  return (
    <motion.div
      key={tabActive}
      initial={{ y: 10, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: -10, opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="p-2 pt-4 space-y-3"
    >
      <Account tabActive={tabActive} onOpenDetail={onOpenAccountDetail} />

      <div>
        <h2 className="text-sm dark:text-slate-50">{t("integrations")}</h2>
        <p className="text-xs text-gray-600 dark:text-slate-400">
          {t("integrationsDescription")}
        </p>
      </div>

      <div className="space-y-2">
        <Integration
          key={`google-${isUserSignedIn}`}
          initialValue={isUserSignedIn}
          icon={<GoogleIcon width={24} height={24} />}
          title="Google"
          id="google"
          disabled={isGoogleBusy}
          handleSwitch={handleGoogleToggle}
          description={t("googleSyncDescription")}
        />
        {googleError && (
          <p className="text-[11px] text-red-600 dark:text-red-400 px-1">
            {googleError}
          </p>
        )}
        <Integration
          key={`outlook-${isOutlookSignedIn}`}
          initialValue={isOutlookSignedIn}
          icon={<OutlookIcon width={24} height={24} />}
          title="Outlook"
          id="outlook"
          disabled={isOutlookBusy}
          handleSwitch={handleOutlookToggle}
          description={t("outlookSyncDescription")}
        />
        {outlookError && (
          <p className="text-[11px] text-red-600 dark:text-red-400 px-1">
            {outlookError}
          </p>
        )}
        <Integration
          key={`zoom-${isZoomSignedIn}`}
          initialValue={isZoomSignedIn}
          icon={<ZoomIcon width={24} height={24} />}
          title="Zoom"
          id="zoom"
          disabled={isZoomBusy}
          handleSwitch={handleZoomToggle}
          description={t("zoomSyncDescription")}
        />
        {zoomError && (
          <p className="text-[11px] text-red-600 dark:text-red-400 px-1">
            {zoomError}
          </p>
        )}
      </div>
    </motion.div>
  );
};

const mapStateToProps = (state) => {
  return {
    isUserSignedIn: state.user.isSignedIn,
    isOutlookSignedIn: state.outlookUser.isSignedIn,
    isZoomSignedIn: state.zoomUser.isSignedIn,
  };
};

const mapStateToDispatch = (dispatch) => {
  return { dispatch };
};
export default connect(mapStateToProps, mapStateToDispatch)(Integrations);
