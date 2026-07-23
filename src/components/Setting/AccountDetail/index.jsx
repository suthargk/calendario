import React, { useContext, useEffect, useState } from "react";

import { connect } from "react-redux";

import { AccentColorContext } from "../../../App";
import CheckedRoundedIcon from "../../../assets/icons/CheckedRoundedIcon";
import CalendarIcon from "../../../assets/icons/CalendarIcon";
import RefreshIcon from "../../../assets/icons/RefreshIcon";
import ShieldIcon from "../../../assets/icons/ShieldIcon";
import CloseSolidIcon from "../../../assets/icons/CloseSolidIcon";
import GoogleIcon from "../../../assets/logo/GoogleIcon";
import OutlookIcon from "../../../assets/icons/OutlookIcon";
import ZoomIcon from "../../../assets/icons/ZoomIcon";
import { outlineColor } from "../../../color";
import { useTranslation } from "../../../i18n";
import { SET_OUTLOOK_USER_AUTH, SET_USER_AUTH, SET_ZOOM_USER_AUTH } from "../../../store/actions";
import { fetchEvents, fetchHolidays } from "../../../store/services";
import { signOut } from "../../../store/services/googleAuth";
import { signOut as signOutOutlook } from "../../../store/services/outlookAuth";
import { signOut as signOutZoom } from "../../../store/services/zoomAuth";
import BackButton from "../../common/BackButton";
import { formatRelativeTime, getInitials } from "../accountUtils";
import ConnectedCalendars from "./ConnectedCalendars";

const PROVIDER_CONFIG = {
  google: {
    Icon: GoogleIcon,
    connectedLabelKey: "connectedWithGoogle",
    disconnectLabelKey: "disconnectGoogleAccount",
    authAction: SET_USER_AUTH,
    signOut,
  },
  outlook: {
    Icon: OutlookIcon,
    connectedLabelKey: "connectedWithOutlook",
    disconnectLabelKey: "disconnectOutlookAccount",
    authAction: SET_OUTLOOK_USER_AUTH,
    signOut: signOutOutlook,
  },
  zoom: {
    Icon: ZoomIcon,
    connectedLabelKey: "connectedWithZoom",
    disconnectLabelKey: "disconnectZoomAccount",
    authAction: SET_ZOOM_USER_AUTH,
    signOut: signOutZoom,
    // Zoom has no calendar list to pick from — this account only ever
    // shows the signed-in user's own upcoming meetings.
    hasConnectedCalendars: false,
  },
};

const SectionIcon = ({ children, className }) => (
  <div
    className={`shrink-0 w-8 h-8 rounded-lg flex items-center justify-center ${className}`}
  >
    {children}
  </div>
);

const AccountDetail = ({
  provider,
  profile,
  lastSyncedAt,
  dispatch,
  onBack,
  onClose,
}) => {
  const { t } = useTranslation();
  const { accentColor } = useContext(AccentColorContext);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);
  const [, setTick] = useState(0);

  const config = PROVIDER_CONFIG[provider];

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

  if (!profile) return null;

  const { Icon } = config;

  return (
    <div className="w-full h-full flex flex-col">
      <div className="flex items-center justify-between mb-3">
        <BackButton onClick={onBack} />
        <h2 className="text-lg tracking-wide font-semibold text-gray-800 dark:text-slate-50">
          {t("account")}
        </h2>
        <button
          type="button"
          onClick={onClose}
          className={`p-[3px] cursor-pointer text-gray-400 dark:text-slate-400  border border-gray-200 dark:hover:text-slate-200 dark:hover:bg-slate-800 dark:border-slate-700 hover:bg-gray-50 duration-300 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark}`}
        >
          <CloseSolidIcon className="w-5 h-5" />
        </button>
      </div>

      {/* tabIndex={-1}: opt out of Chrome's implicit Tab stop for scrollable
          regions — see Setting/index.jsx's identical comment. */}
      <div className="flex-1 min-h-0 overflow-y-auto space-y-3 pb-3" tabIndex={-1}>
        <div className="flex items-center space-x-2.5">
          <div className="relative shrink-0">
            {profile.picture ? (
              <img
                src={profile.picture}
                alt={profile.name}
                className="w-12 h-12 rounded-full object-cover"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-12 h-12 rounded-full bg-gray-100 dark:bg-slate-700 flex items-center justify-center text-sm font-medium text-gray-600 dark:text-slate-300">
                {getInitials(profile.name)}
              </div>
            )}
            <div className="absolute -bottom-0.5 -right-0.5 bg-white dark:bg-slate-900 rounded-full p-[2px] shadow">
              <Icon width={14} height={14} />
            </div>
          </div>
          <div className="flex flex-col text-xs min-w-0">
            <span className="font-medium text-sm dark:text-slate-50 truncate">
              {profile.name}
            </span>
            <span className="text-gray-500 dark:text-slate-400 truncate">
              {profile.email}
            </span>
            <span className="mt-1 inline-flex w-fit items-center gap-1 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[9px] font-medium text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
              <CheckedRoundedIcon className="w-2.5 h-2.5" />
              {t(config.connectedLabelKey)}
            </span>
          </div>
        </div>

        <div className="border border-gray-200 rounded-md p-2.5 flex items-center space-x-2.5 dark:border-slate-700">
          <SectionIcon className="bg-blue-50 text-blue-500 dark:bg-blue-500/10 dark:text-blue-400">
            <RefreshIcon
              className={`w-4 h-4 ${isSyncing ? "animate-spin" : ""}`}
            />
          </SectionIcon>
          <div className="min-w-0">
            <p className="text-xs font-medium dark:text-slate-50">
              {t("syncStatus")}
            </p>
            <p className="flex items-center gap-1 text-[11px] text-gray-500 dark:text-slate-400">
              <span className="w-1.5 h-1.5 rounded-full bg-green-500 shrink-0" />
              {t("lastSynced")} {formatRelativeTime(lastSyncedAt, t)}
            </p>
          </div>
        </div>

        {config.hasConnectedCalendars !== false && (
          <div className="border border-gray-200 rounded-md p-2.5 space-y-2.5 dark:border-slate-700">
            <div className="flex items-center space-x-2.5">
              <SectionIcon className="bg-indigo-50 text-indigo-500 dark:bg-indigo-500/10 dark:text-indigo-400">
                <CalendarIcon className="w-4 h-4" />
              </SectionIcon>
              <p className="text-xs font-medium dark:text-slate-50">
                {t("connectedCalendars")}
              </p>
            </div>
            <div className="pl-[42px]">
              <ConnectedCalendars provider={provider} />
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={handleSyncNow}
          disabled={isSyncing}
          className={`w-full flex items-center justify-center gap-1.5 text-xs font-medium text-white bg-blue-500 py-2 rounded-md duration-300 hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark}`}
        >
          <RefreshIcon
            className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin" : ""}`}
          />
          {isSyncing ? t("syncing") : t("syncNow")}
        </button>

        <button
          type="button"
          onClick={handleDisconnect}
          disabled={isDisconnecting}
          className={`w-full flex items-center justify-center gap-1.5 text-xs font-medium text-red-600 border border-red-200 py-2 rounded-md duration-300 hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed dark:border-red-500/30 dark:text-red-400 dark:hover:bg-red-500/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark}`}
        >
          <Icon width={14} height={14} />
          {isDisconnecting ? t("disconnecting") : t(config.disconnectLabelKey)}
        </button>

        <p className="flex items-start gap-1.5 text-[10px] text-gray-400 dark:text-slate-400 px-1">
          <ShieldIcon className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          {t("dataSecurityNote")}
        </p>
      </div>
    </div>
  );
};

const PROVIDER_STATE_SLICES = {
  google: "user",
  outlook: "outlookUser",
  zoom: "zoomUser",
};

const mapStateToProps = (state, ownProps) => {
  const slice = state[PROVIDER_STATE_SLICES[ownProps.provider] || "user"];
  return {
    profile: slice.profile,
    lastSyncedAt: slice.lastSyncedAt,
  };
};

const mapStateToDispatch = (dispatch) => {
  return { dispatch };
};

export default connect(mapStateToProps, mapStateToDispatch)(AccountDetail);
