import React, { useContext, useEffect, useState } from "react";

import { connect } from "react-redux";

import { AccentColorContext } from "../../../App";
import CheckedRoundedIcon from "../../../assets/icons/CheckedRoundedIcon";
import NextChevron from "../../../assets/icons/NextChevron";
import RefreshIcon from "../../../assets/icons/RefreshIcon";
import GoogleIcon from "../../../assets/logo/GoogleIcon";
import OutlookIcon from "../../../assets/icons/OutlookIcon";
import ZoomIcon from "../../../assets/icons/ZoomIcon";
import { outlineColor } from "../../../color";
import { useTranslation } from "../../../i18n";
import { fetchEvents, fetchHolidays } from "../../../store/services";
import { formatRelativeTime, getInitials } from "../accountUtils";

const PROVIDER_ICONS = {
  google: GoogleIcon,
  outlook: OutlookIcon,
  zoom: ZoomIcon,
};

const PROVIDER_LABEL_KEYS = {
  google: "connectedWithGoogle",
  outlook: "connectedWithOutlook",
  zoom: "connectedWithZoom",
};

const AccountRow = ({ provider, profile, lastSyncedAt, onOpenDetail }) => {
  const { t } = useTranslation();
  const { accentColor } = useContext(AccentColorContext);
  const [isSyncing, setIsSyncing] = useState(false);
  const [, setTick] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => setTick((tick) => tick + 1), 30000);
    return () => clearInterval(interval);
  }, []);

  const handleSyncNow = async () => {
    setIsSyncing(true);
    try {
      // Scoped to this row's provider — fetchEvents would otherwise also
      // re-fetch (and touch the last-synced timestamp of) whichever other
      // provider happens to be connected. Holidays are Google-only, so
      // there's nothing to sync there for an Outlook account.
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

  const ProviderIcon = PROVIDER_ICONS[provider];

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => onOpenDetail(provider)}
        className={`w-full border border-gray-200 p-2 rounded-md flex items-center justify-between duration-300 hover:bg-gray-50 dark:border-slate-700 dark:hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark}`}
      >
        <div className="flex items-center space-x-2.5 min-w-0">
          <div className="relative shrink-0">
            {profile.picture ? (
              <img
                src={profile.picture}
                alt={profile.name}
                className="w-10 h-10 rounded-full object-cover"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-10 h-10 rounded-full bg-gray-100 dark:bg-slate-700 flex items-center justify-center text-xs font-medium text-gray-600 dark:text-slate-300">
                {getInitials(profile.name)}
              </div>
            )}
            <div className="absolute -bottom-0.5 -right-0.5 bg-white dark:bg-slate-900 rounded-full p-[2px] shadow">
              <ProviderIcon width={12} height={12} />
            </div>
          </div>
          <div className="flex flex-col text-xs min-w-0 text-left">
            <span className="font-medium dark:text-slate-50 truncate">
              {profile.name}
            </span>
            <span className="text-[10px] text-gray-500 dark:text-slate-400 truncate">
              {profile.email}
            </span>
            <span className="mt-1 inline-flex w-fit items-center gap-1 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[9px] font-medium text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
              <CheckedRoundedIcon className="w-2.5 h-2.5" />
              {t(PROVIDER_LABEL_KEYS[provider])}
            </span>
          </div>
        </div>
        <NextChevron className="w-2.5 h-2.5 text-gray-300 shrink-0 dark:text-slate-600 mr-2" />
      </button>

      <div className="border border-gray-200 p-2 rounded-md flex items-center justify-between dark:border-slate-700">
        <div className="flex items-center space-x-2 min-w-0">
          <RefreshIcon
            className={`w-4 h-4 text-gray-400 dark:text-slate-400 shrink-0 ${
              isSyncing ? "animate-spin" : ""
            }`}
          />
          <span className="text-[11px] text-gray-600 dark:text-slate-400 truncate">
            {t("lastSynced")} {formatRelativeTime(lastSyncedAt, t)}
          </span>
        </div>
        <button
          type="button"
          onClick={handleSyncNow}
          disabled={isSyncing}
          className={`shrink-0 text-[11px] font-medium text-blue-600 border border-blue-200 px-2.5 py-1 rounded-md duration-300 hover:bg-blue-50 disabled:opacity-50 disabled:cursor-not-allowed dark:border-blue-500/30 dark:text-blue-400 dark:hover:bg-blue-500/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark}`}
        >
          {isSyncing ? t("syncing") : t("syncNow")}
        </button>
      </div>
    </div>
  );
};

const Account = ({
  tabActive,
  onOpenDetail,
  googleProfile,
  googleLastSyncedAt,
  outlookProfile,
  outlookLastSyncedAt,
  zoomProfile,
  zoomLastSyncedAt,
}) => {
  const { t } = useTranslation();

  const accounts = [
    googleProfile && {
      provider: "google",
      profile: googleProfile,
      lastSyncedAt: googleLastSyncedAt,
    },
    outlookProfile && {
      provider: "outlook",
      profile: outlookProfile,
      lastSyncedAt: outlookLastSyncedAt,
    },
    zoomProfile && {
      provider: "zoom",
      profile: zoomProfile,
      lastSyncedAt: zoomLastSyncedAt,
    },
  ].filter(Boolean);

  if (!accounts.length) return null;

  return (
    <div key={tabActive} className="space-y-3">
      <div>
        <h2 className="text-sm dark:text-slate-50">{t("account")}</h2>
      </div>

      {accounts.map((account) => (
        <AccountRow
          key={account.provider}
          provider={account.provider}
          profile={account.profile}
          lastSyncedAt={account.lastSyncedAt}
          onOpenDetail={onOpenDetail}
        />
      ))}
    </div>
  );
};

const mapStateToProps = (state) => {
  return {
    googleProfile: state.user.profile,
    googleLastSyncedAt: state.user.lastSyncedAt,
    outlookProfile: state.outlookUser.profile,
    outlookLastSyncedAt: state.outlookUser.lastSyncedAt,
    zoomProfile: state.zoomUser.profile,
    zoomLastSyncedAt: state.zoomUser.lastSyncedAt,
  };
};

export default connect(mapStateToProps)(Account);
