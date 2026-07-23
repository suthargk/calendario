import React, { useState } from "react";

import GoogleIcon from "../../assets/logo/GoogleIcon";
import LogoIcon from "../../assets/logo/LogoIcon";
import OutlookIcon from "../../assets/icons/OutlookIcon";
import ZoomIcon from "../../assets/icons/ZoomIcon";
import { useTranslation } from "../../i18n";
import { SET_OUTLOOK_USER_AUTH, SET_USER_AUTH, SET_ZOOM_USER_AUTH } from "../../store/actions";
import { fetchEvents, fetchHolidays, fetchUserProfile } from "../../store/services";
import { fetchOutlookUserProfile } from "../../store/services/outlook";
import { fetchZoomUserProfile } from "../../store/services/zoom";
import { authenticateUser } from "../../store/services/googleAuth";
import { authenticateUser as authenticateOutlookUser } from "../../store/services/outlookAuth";
import { authenticateUser as authenticateZoomUser } from "../../store/services/zoomAuth";

const Login = ({
  dispatch,
  setIsEventSectionLoading,
  setIsHolidaySectionLoading,
}) => {
  const { t } = useTranslation();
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
      console.error('Authentication error:', err);
      setError(err.message || 'Failed to sign in. Please try again.');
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
      console.error('Outlook authentication error:', err);
      setError(err.message || 'Failed to sign in. Please try again.');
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
      console.error('Zoom authentication error:', err);
      setError(err.message || 'Failed to sign in. Please try again.');
    } finally {
      setIsZoomLoading(false);
    }
  };

  return (
    <div className="flex justify-center items-center flex-col h-full w-full ">
      <div className="flex items-center gap-2 text-gray-600 -ml-8 dark:text-slate-50">
        <LogoIcon className="-rotate-12" width={35} height={35} />
        <h1 className="text-xl font-medium text-gray-700 dark:text-slate-50">
          Calendario
        </h1>
      </div>
      <p className="font-light text-sm text-gray-600 text-center p-2 dark:text-slate-100">
        {t("loginDescription")}
      </p>

      {error && (
        <div className="mt-2 text-sm text-red-600 dark:text-red-400 text-center px-4">
          {error}
        </div>
      )}

      <div className="mt-4 flex flex-col gap-2">
        <button
          onClick={handleSignIn}
          disabled={isLoading}
          className="flex items-center gap-2 border border-gray-200 dark:border-slate-700 dark:hover:bg-slate-800 px-4 py-1.5 rounded-lg duration-300 hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <GoogleIcon width={20} height={20} />
          <p className="text-sm font-medium text-gray-600 dark:text-slate-50">
            {isLoading ? t("signingIn") : t("signInWithGoogle")}
          </p>
        </button>
        <button
          onClick={handleOutlookSignIn}
          disabled={isOutlookLoading}
          className="flex items-center gap-2 border border-gray-200 dark:border-slate-700 dark:hover:bg-slate-800 px-4 py-1.5 rounded-lg duration-300 hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <OutlookIcon width={20} height={20} />
          <p className="text-sm font-medium text-gray-600 dark:text-slate-50">
            {isOutlookLoading ? t("signingIn") : t("signInWithOutlook")}
          </p>
        </button>
        <button
          onClick={handleZoomSignIn}
          disabled={isZoomLoading}
          className="flex items-center gap-2 border border-gray-200 dark:border-slate-700 dark:hover:bg-slate-800 px-4 py-1.5 rounded-lg duration-300 hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <ZoomIcon width={20} height={20} />
          <p className="text-sm font-medium text-gray-600 dark:text-slate-50">
            {isZoomLoading ? t("signingIn") : t("signInWithZoom")}
          </p>
        </button>
      </div>
    </div>
  );
};

export default Login;
