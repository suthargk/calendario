import React, { useEffect, useState } from "react";

import { connect } from "react-redux";

import CheckedIcon from "../../../assets/icons/CheckedIcon";
import CheckedRoundedIcon from "../../../assets/icons/CheckedRoundedIcon";
import CalendarIcon from "../../../assets/icons/CalendarIcon";
import PrevChevron from "../../../assets/icons/PrevChevron";
import RefreshIcon from "../../../assets/icons/RefreshIcon";
import ShieldIcon from "../../../assets/icons/ShieldIcon";
import CloseSolidIcon from "../../../assets/icons/CloseSolidIcon";
import GoogleIcon from "../../../assets/logo/GoogleIcon";
import { useTranslation } from "../../../i18n";
import { SET_USER_AUTH } from "../../../store/actions";
import { fetchEvents, fetchHolidays } from "../../../store/services";
import { signOut } from "../../../store/services/googleAuth";
import { formatRelativeTime, getInitials } from "../accountUtils";
import ConnectedCalendars from "./ConnectedCalendars";

const SectionIcon = ({ children, className }) => (
  <div
    className={`shrink-0 w-8 h-8 rounded-lg flex items-center justify-center ${className}`}
  >
    {children}
  </div>
);

const AccountDetail = ({
  profile,
  lastSyncedAt,
  dispatch,
  onBack,
  onClose,
  setIsAppLoading,
}) => {
  const { t } = useTranslation();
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
      await Promise.all([
        fetchEvents({ setIsEventSectionLoading: () => {} }),
        fetchHolidays({ setIsHolidaySectionLoading: () => {} }),
      ]);
    } catch (error) {
      console.log("Error syncing calendar:", error);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleDisconnect = async () => {
    setIsDisconnecting(true);
    setIsAppLoading(true);
    try {
      await signOut();
      dispatch({
        type: SET_USER_AUTH,
        payload: { isSignedIn: false, access_token: null },
      });
    } catch (error) {
      console.error("Error signing out:", error);
    } finally {
      setIsDisconnecting(false);
      setIsAppLoading(false);
    }
  };

  if (!profile) return null;

  return (
    <div className="w-full h-full flex flex-col">
      <div className="flex items-center justify-between mb-3">
        <button
          type="button"
          onClick={onBack}
          className="p-[7px] cursor-pointer text-gray-400 dark:text-slate-500 border border-gray-200 dark:hover:text-slate-200 dark:hover:bg-slate-800 dark:border-slate-700 hover:bg-gray-50 duration-300 rounded-lg"
        >
          <PrevChevron className="w-2.5 h-2.5" />
        </button>
        <h2 className="text-lg tracking-wide font-semibold text-gray-800 dark:text-slate-50">
          {t("account")}
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="p-[7px] cursor-pointer text-gray-400 dark:text-slate-500 border border-gray-200 dark:hover:text-slate-200 dark:hover:bg-slate-800 dark:border-slate-700 hover:bg-gray-50 duration-300 rounded-lg"
        >
          <CloseSolidIcon className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto space-y-3 pb-3">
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
              <GoogleIcon width={14} height={14} />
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
              {t("connectedWithGoogle")}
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
              <span className="inline-flex items-center justify-center w-3 h-3 rounded-full bg-green-500 text-white shrink-0">
                <CheckedIcon className="w-1.5 h-1.5" />
              </span>
              {t("lastSynced")} {formatRelativeTime(lastSyncedAt, t)}
            </p>
          </div>
        </div>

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
            <ConnectedCalendars />
          </div>
        </div>

        <button
          type="button"
          onClick={handleSyncNow}
          disabled={isSyncing}
          className="w-full flex items-center justify-center gap-1.5 text-xs font-medium text-white bg-blue-500 py-2 rounded-md duration-300 hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <RefreshIcon className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin" : ""}`} />
          {isSyncing ? t("syncing") : t("syncNow")}
        </button>

        <button
          type="button"
          onClick={handleDisconnect}
          disabled={isDisconnecting}
          className="w-full flex items-center justify-center gap-1.5 text-xs font-medium text-red-600 border border-red-200 py-2 rounded-md duration-300 hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed dark:border-red-500/30 dark:text-red-400 dark:hover:bg-red-500/10"
        >
          <GoogleIcon width={14} height={14} />
          {isDisconnecting ? t("disconnecting") : t("disconnectGoogleAccount")}
        </button>

        <p className="flex items-start gap-1.5 text-[10px] text-gray-400 dark:text-slate-500 px-1">
          <ShieldIcon className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          {t("dataSecurityNote")}
        </p>
      </div>
    </div>
  );
};

const mapStateToProps = (state) => {
  return {
    profile: state.user.profile,
    lastSyncedAt: state.user.lastSyncedAt,
  };
};

const mapStateToDispatch = (dispatch) => {
  return { dispatch };
};

export default connect(mapStateToProps, mapStateToDispatch)(AccountDetail);
