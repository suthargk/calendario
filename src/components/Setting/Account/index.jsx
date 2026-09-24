import React, { useEffect, useState } from "react";

import { connect } from "react-redux";

import CheckedRoundedIcon from "../../../assets/icons/CheckedRoundedIcon";
import NextChevron from "../../../assets/icons/NextChevron";
import RefreshIcon from "../../../assets/icons/RefreshIcon";
import GoogleIcon from "../../../assets/logo/GoogleIcon";
import OutlookIcon from "../../../assets/icons/OutlookIcon";
import ZoomIcon from "../../../assets/icons/ZoomIcon";
import { useTranslation } from "../../../i18n";
import { fetchEvents, fetchHolidays } from "../../../store/services";
import useAccentClasses from "../../common/useAccentClasses";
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
  const accent = useAccentClasses();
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
    <div className="rounded-xl border border-gray-200 dark:border-slate-700/60">
      <button
        type="button"
        onClick={() => onOpenDetail(provider)}
        className={`flex w-full items-center justify-between gap-3 rounded-t-xl px-3 py-2 text-left duration-300 hover:bg-gray-50 dark:hover:bg-slate-800/60 ${accent.focus}`}
      >
        <div className="flex min-w-0 items-center gap-3">
          <div className="relative shrink-0">
            {profile.picture ? (
              <img
                src={profile.picture}
                alt={profile.name}
                className="h-11 w-11 rounded-full object-cover"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-gray-100 text-sm font-medium text-gray-600 dark:bg-slate-700 dark:text-slate-300">
                {getInitials(profile.name)}
              </div>
            )}
            <div className="absolute -bottom-0.5 -right-0.5 rounded-full bg-white p-[2px] shadow dark:bg-slate-900">
              <ProviderIcon width={14} height={14} />
            </div>
          </div>
          <div className="flex min-w-0 flex-col text-left">
            <span className="truncate text-sm font-medium text-gray-900 dark:text-slate-50">
              {profile.name}
            </span>
            <span className="truncate text-xs text-gray-500 dark:text-slate-400">
              {profile.email}
            </span>
            <span className="mt-1.5 inline-flex w-fit items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
              <CheckedRoundedIcon className="h-3 w-3" />
              {t(PROVIDER_LABEL_KEYS[provider])}
            </span>
          </div>
        </div>
        <NextChevron className="mr-1 h-2.5 w-2.5 shrink-0 text-gray-300 dark:text-slate-600" />
      </button>

      <div className="mx-3 border-t border-gray-200 dark:border-slate-700/60" />

      <div className="flex items-center justify-between gap-2 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <RefreshIcon
            className={`h-4 w-4 shrink-0 text-gray-400 dark:text-slate-400 ${
              isSyncing ? "animate-spin" : ""
            }`}
          />
          <span className="truncate text-xs text-gray-600 dark:text-slate-400">
            {t("lastSynced")} {formatRelativeTime(lastSyncedAt, t)}
          </span>
        </div>
        <button
          type="button"
          onClick={handleSyncNow}
          disabled={isSyncing}
          className={`flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium duration-300 disabled:cursor-not-allowed disabled:opacity-50 ${accent.text} ${accent.border} ${accent.tint} ${accent.focus}`}
        >
          <RefreshIcon width={14} height={14} />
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
