import React, { useState } from "react";

import GoogleIcon from "../../assets/logo/GoogleIcon";
import LogoIcon from "../../assets/logo/LogoIcon";
import LockIcon from "../../assets/icons/LockIcon";
import OutlookIcon from "../../assets/icons/OutlookIcon";
import ZoomOriginalIcon from "../../assets/icons/ZoomOriginalIcon";
import loginHeroDark from "../../assets/login/login-hero-dark.png";
import loginHeroLight from "../../assets/login/login-hero-light.png";
import { useTranslation } from "../../i18n";
import {
  SET_OUTLOOK_USER_AUTH,
  SET_USER_AUTH,
  SET_ZOOM_USER_AUTH,
} from "../../store/actions";
import {
  fetchEvents,
  fetchHolidays,
  fetchUserProfile,
} from "../../store/services";
import { fetchOutlookUserProfile } from "../../store/services/outlook";
import { fetchZoomUserProfile } from "../../store/services/zoom";
import { authenticateUser } from "../../store/services/googleAuth";
import { authenticateUser as authenticateOutlookUser } from "../../store/services/outlookAuth";
import { authenticateUser as authenticateZoomUser } from "../../store/services/zoomAuth";
import { isSidePanelView } from "../Setting/Appearance/OpenMode";
import FeatureGrid from "./FeatureGrid";
import LanguageSwitcher from "./LanguageSwitcher";
import ProviderCard from "./ProviderCard";

const TERMS_OF_SERVICE_URL = "https://www.gauravsuthar.com/calendario/terms";
const PRIVACY_POLICY_URL = "https://www.gauravsuthar.com/calendario/privacy";

const Login = ({
  dispatch,
  setIsEventSectionLoading,
  setIsHolidaySectionLoading,
}) => {
  const { t } = useTranslation();
  const isPanel = isSidePanelView();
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

  const providers = [
    {
      id: "google",
      Icon: GoogleIcon,
      title: t("continueWithGoogle"),
      subtitle: t("continueWithGoogleSubtitle"),
      isLoading,
      onClick: handleSignIn,
    },
    {
      id: "outlook",
      Icon: OutlookIcon,
      title: t("continueWithOutlook"),
      subtitle: t("continueWithOutlookSubtitle"),
      isLoading: isOutlookLoading,
      onClick: handleOutlookSignIn,
    },
    {
      id: "zoom",
      Icon: ZoomOriginalIcon,
      title: t("continueWithZoom"),
      subtitle: t("continueWithZoomSubtitle"),
      isLoading: isZoomLoading,
      onClick: handleZoomSignIn,
    },
  ];

  const errorMessage = error && (
    <div className="text-sm text-red-600 dark:text-red-400 text-center px-4">
      {error}
    </div>
  );

  return (
    <div className="h-full w-full overflow-y-auto overflow-x-hidden px-1 flex flex-col">
      <div className="flex items-center justify-between py-1">
        <div className="flex items-center gap-2 text-gray-600 dark:text-slate-50">
          <LogoIcon className="-rotate-12" width={28} height={28} />
          <h1 className="text-base font-medium text-gray-700 dark:text-slate-50">
            Calendario
          </h1>
        </div>
        <LanguageSwitcher />
      </div>

      <div className="flex flex-col dark:justify-center dark:h-full">
        <img
          draggable={false}
          src={loginHeroLight}
          alt=""
          aria-hidden="true"
          className="w-full h-auto block dark:hidden"
        />
        <div className="hidden dark:flex items-center justify-center -mx-3 -my-4 px-3 py-4 rounded-[2rem] bg-[radial-gradient(ellipse_65%_65%_at_50%_42%,rgba(59,130,246,0.30),rgba(99,102,241,0.14)_40%,transparent_72%)]">
          <img
            draggable={false}
            src={loginHeroDark}
            alt=""
            aria-hidden="true"
            className="w-full h-auto"
          />
        </div>

        <h2 className="mt-2 text-lg font-bold text-center text-gray-900 dark:text-slate-50 leading-tight">
          {t("loginHeadlinePrimary")}
          <br />
          <span className="text-blue-600 dark:text-blue-400">
            {t("loginHeadlineAccent")}
          </span>
        </h2>
        <p className="font-light text-xs text-gray-600 text-center px-4 mt-1.5 dark:text-slate-300">
          {t("loginSubtext")}
        </p>

        {errorMessage && <div className="mt-3">{errorMessage}</div>}

        <div className="mt-4">
          <div className="flex flex-col gap-1.5 w-full items-center">
            {providers.map(
              ({
                id,
                Icon,
                title,
                subtitle,
                isLoading: providerLoading,
                onClick,
              }) => (
                <ProviderCard
                  key={id}
                  Icon={Icon}
                  title={title}
                  subtitle={subtitle}
                  loadingText={t("signingIn")}
                  isLoading={providerLoading}
                  onClick={onClick}
                  isPanel={isPanel}
                />
              ),
            )}
          </div>
        </div>

        {isPanel && (
          <>
            <div className="mt-6 pt-4 border-t border-gray-100 dark:border-slate-700">
              <FeatureGrid />
            </div>
          </>
        )}
      </div>
      <div className="text-[10px] mt-auto dark:mt-0 -mx-1 pt-4 pb-2 flex items-center justify-center gap-1.5 text-gray-500 dark:text-slate-400 text-center flex-wrap">
        <LockIcon width={11} height={11} className="shrink-0" />
        <span>{t("legalAgreementPrefix")}</span>
        <a
          href={TERMS_OF_SERVICE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-600 dark:text-blue-400 hover:underline"
        >
          {t("termsOfService")}
        </a>
        <span>{t("legalAgreementConjunction")}</span>
        <a
          href={PRIVACY_POLICY_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-600 dark:text-blue-400 hover:underline"
        >
          {t("privacyPolicy")}
        </a>
      </div>
    </div>
  );
};

export default Login;
