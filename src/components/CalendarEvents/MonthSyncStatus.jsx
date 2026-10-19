import { useEffect, useState, useSyncExternalStore } from "react";

import { useSelector } from "react-redux";

import SpinnerIcon from "../../assets/icons/SpinnerIcon";
import WarningIcon from "../../assets/icons/WarningIcon";
import { useTranslation } from "../../i18n";
import {
  getMonthStatus,
  retryVisibleMonth,
  subscribeMonthStatus,
} from "../../store/services/monthEvents";
import { PROVIDER_META } from "../Setting/providers";
import useAccentClasses from "../common/useAccentClasses";
import { fill } from "../CreateEvent/repeatLabels";

// A brief refresh shouldn't flash the indicator.
const UPDATING_DELAY_MS = 600;

// One quiet line above the events, only when it has something to say about
// the month on screen: an account whose events couldn't be loaded (the rest
// stay listed) with a Retry for just that one, being offline with saved
// events showing, or a saved month still being brought up to date.
const MonthSyncStatus = () => {
  const { t } = useTranslation();
  const accent = useAccentClasses();
  const status = useSyncExternalStore(subscribeMonthStatus, getMonthStatus);
  const accounts = useSelector((state) => state.accounts);
  const isUpdatingNow = status.refreshing && status.stale && !status.loading && !status.offline;
  const [showUpdating, setShowUpdating] = useState(false);

  useEffect(() => {
    if (!isUpdatingNow) {
      setShowUpdating(false);
      return undefined;
    }
    const timer = setTimeout(() => setShowUpdating(true), UPDATING_DELAY_MS);
    return () => clearTimeout(timer);
  }, [isUpdatingNow]);

  const accountName = (group) => {
    const [provider, ...rest] = group.split(":");
    const id = rest.join(":");
    const account = (accounts[provider] || []).find((candidate) => candidate.id === id);
    const label = PROVIDER_META[provider]?.label || provider;
    return account?.profile?.email ? `${label} (${account.profile.email})` : label;
  };

  if (status.offline && !status.loading) {
    return (
      <div role="status" className="flex items-center gap-1.5 px-1 text-[11px] text-gray-500 dark:text-slate-400">
        <WarningIcon className="h-3.5 w-3.5 shrink-0 text-orange-500 dark:text-amber-400" />
        {t("monthSyncOffline")}
      </div>
    );
  }

  if (status.failedGroups.length) {
    return (
      <div role="status" className="flex items-center gap-1.5 px-1 text-[11px] text-gray-500 dark:text-slate-400">
        <WarningIcon className="h-3.5 w-3.5 shrink-0 text-rose-500 dark:text-rose-400" />
        <span className="min-w-0 truncate">
          {fill(t("monthSyncFailed"), { accounts: status.failedGroups.map(accountName).join(", ") })}
        </span>
        <button
          type="button"
          onClick={retryVisibleMonth}
          className={`shrink-0 font-medium hover:underline ${accent.text}`}
        >
          {t("monthSyncRetry")}
        </button>
      </div>
    );
  }

  if (showUpdating) {
    return (
      <div className="flex items-center gap-1.5 px-1 text-[11px] text-gray-400 dark:text-slate-500">
        <SpinnerIcon className="h-3 w-3" />
        {t("monthSyncUpdating")}
      </div>
    );
  }

  return null;
};

export default MonthSyncStatus;
