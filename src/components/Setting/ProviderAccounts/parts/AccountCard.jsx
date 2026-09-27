import CheckedRoundedIcon from "../../../../assets/icons/CheckedRoundedIcon";
import NextChevron from "../../../../assets/icons/NextChevron";
import RefreshIcon from "../../../../assets/icons/RefreshIcon";
import WarningIcon from "../../../../assets/icons/WarningIcon";
import { useTranslation } from "../../../../i18n";
import AccountAvatar from "../../../common/AccountAvatar";
import useAccentClasses from "../../../common/useAccentClasses";
import { formatRelativeTime } from "../../accountUtils";
import useAccountActions from "../../hooks/useAccountActions";
import useRelativeTimeTick from "../../hooks/useRelativeTimeTick";
import { PROVIDER_META } from "../../providers";

export const AccountStatusPill = ({ needsReauth, t }) =>
  needsReauth ? (
    <span className="inline-flex w-fit items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:bg-amber-500/10 dark:text-amber-400">
      <WarningIcon className="h-3 w-3" />
      {t("reconnectNeeded")}
    </span>
  ) : (
    <span className="inline-flex w-fit items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400">
      <CheckedRoundedIcon className="h-3 w-3" />
      {t("statusConnected")}
    </span>
  );

// One connected account on a provider's page: who it is and whether it's
// still connected, when it last synced, and Sync Now (or Reconnect, once its
// sign-in has lapsed). Tapping the card opens the account's own page, which
// holds everything else (calendars, disconnect).
const AccountCard = ({ account, onOpenDetail }) => {
  const { t } = useTranslation();
  const accent = useAccentClasses();
  const { isSyncing, isReconnecting, error, syncNow, reconnect } =
    useAccountActions(account.provider, account.id);
  useRelativeTimeTick();

  const { profile, provider } = account;
  const needsReauth = account.status === "needsReauth";
  const meta = PROVIDER_META[provider];

  return (
    <div
      className={`rounded-xl border bg-white dark:bg-slate-800/50 ${
        needsReauth
          ? "border-amber-200 dark:border-amber-500/30"
          : "border-gray-200 dark:border-slate-700/60"
      }`}
    >
      <button
          type="button"
          onClick={onOpenDetail}
          className={`flex w-full items-center gap-3 rounded-t-xl p-3 text-left duration-300 hover:bg-gray-50 dark:hover:bg-slate-800 ${accent.focus}`}
        >
          <AccountAvatar
            profile={profile}
            provider={provider}
            size="lg"
            className={needsReauth ? "opacity-60" : ""}
          />
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-sm font-semibold text-gray-900 dark:text-slate-50">
              {profile?.name || profile?.email || meta.label}
            </span>
            {profile?.email && profile.email !== profile.name && (
              <span className="truncate text-xs text-gray-500 dark:text-slate-400">
                {profile.email}
              </span>
            )}
            <span className="mt-1.5">
              <AccountStatusPill needsReauth={needsReauth} t={t} />
            </span>
          </div>
          <NextChevron className="h-2.5 w-2.5 shrink-0 text-gray-300 dark:text-slate-600" />
        </button>

      <div className="mx-3 border-t border-gray-100 dark:border-slate-700/60" />

      <div className="flex items-center justify-between gap-2 px-3 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <RefreshIcon
            className={`h-4 w-4 shrink-0 text-gray-400 dark:text-slate-400 ${
              isSyncing ? "animate-spin" : ""
            }`}
          />
          <span className="truncate text-xs text-gray-600 dark:text-slate-400">
            {needsReauth
              ? t("reconnectToResumeSync")
              : `${t("lastSynced")} ${formatRelativeTime(account.lastSyncedAt, t)}`}
          </span>
        </div>
        {needsReauth ? (
          <button
            type="button"
            onClick={reconnect}
            disabled={isReconnecting}
            className="flex shrink-0 items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-700 duration-300 hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-300 dark:hover:bg-amber-500/20"
          >
            <RefreshIcon width={14} height={14} className={isReconnecting ? "animate-spin" : ""} />
            {isReconnecting ? t("reconnecting") : t("reconnect")}
          </button>
        ) : (
          <button
            type="button"
            onClick={syncNow}
            disabled={isSyncing}
            className={`flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium duration-300 disabled:cursor-not-allowed disabled:opacity-60 ${accent.text} ${accent.border} ${accent.tint} ${accent.focus}`}
          >
            <RefreshIcon width={14} height={14} className={isSyncing ? "animate-spin" : ""} />
            {isSyncing ? t("syncing") : t("syncNow")}
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="px-3 pb-2.5 text-[11px] leading-snug text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
};

export default AccountCard;
