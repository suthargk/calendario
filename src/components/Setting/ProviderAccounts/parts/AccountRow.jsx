import RefreshIcon from "../../../../assets/icons/RefreshIcon";
import { useTranslation } from "../../../../i18n";
import { DEFAULT_ACCOUNT_ID } from "../../../../store/selectors/accounts";
import AccountAvatar from "../../../common/AccountAvatar";
import useAccentClasses from "../../../common/useAccentClasses";
import { formatRelativeTime } from "../../accountUtils";
import useAccountActions from "../../hooks/useAccountActions";
import useRelativeTimeTick from "../../hooks/useRelativeTimeTick";
import { PROVIDER_META } from "../../providers";

// One connected account on a provider's page: avatar with a status dot
// (green connected, amber needs signing in again), name — "Primary" for the
// default account — email, when it last synced, and a sync button (Reconnect
// once its sign-in has lapsed). The row opens the account's own page
// (calendars, disconnect); the button is layered over it since buttons
// can't nest.
const AccountRow = ({ account, onOpenDetail }) => {
  const { t } = useTranslation();
  const accent = useAccentClasses();
  const { isSyncing, isReconnecting, error, syncNow, reconnect } =
    useAccountActions(account.provider, account.id);
  useRelativeTimeTick();

  const { profile, provider } = account;
  const needsReauth = account.status === "needsReauth";
  const name = profile?.name || profile?.email || PROVIDER_META[provider].label;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={onOpenDetail}
        aria-label={name}
        className={`absolute inset-0 hover:bg-gray-50 dark:hover:bg-white/[0.03] ${accent.focus}`}
      />
      <div className="pointer-events-none relative flex items-center gap-3 px-3 py-3">
        <span className="relative shrink-0">
          <AccountAvatar
            profile={profile}
            provider={provider}
            size="md"
            showBadge={false}
            className={`rounded-full ${needsReauth ? "opacity-60" : ""}`}
          />
          <span
            aria-hidden="true"
            className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full ring-2 ring-white dark:ring-slate-900 ${
              needsReauth ? "bg-amber-500" : "bg-emerald-500"
            }`}
          />
        </span>

        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="truncate text-[13px] font-semibold text-gray-900 dark:text-slate-50">
              {name}
            </span>
            {account.id === DEFAULT_ACCOUNT_ID && (
              <span className="shrink-0 rounded px-1.5 py-px text-[10px] font-semibold bg-gray-100 text-gray-600 dark:bg-slate-700/70 dark:text-slate-300">
                {t("primaryBadge")}
              </span>
            )}
          </span>
          {profile?.email && profile.email !== name && (
            <span className="block truncate text-[11px] text-gray-500 dark:text-slate-400">
              {profile.email}
            </span>
          )}
          <span
            className={`block truncate text-[11px] ${
              needsReauth ? "text-amber-600 dark:text-amber-400" : "text-gray-400 dark:text-slate-500"
            }`}
          >
            {needsReauth
              ? t("reconnectToResumeSync")
              : account.lastSyncedAt
                ? t("syncedAgo").replace("{time}", formatRelativeTime(account.lastSyncedAt, t))
                : t("notSyncedYet")}
          </span>
        </span>

        {needsReauth ? (
          <button
            type="button"
            onClick={reconnect}
            disabled={isReconnecting}
            className="pointer-events-auto flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 text-[11px] font-semibold text-amber-700 duration-300 hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-300 dark:hover:bg-amber-500/20"
          >
            <RefreshIcon width={13} height={13} className={isReconnecting ? "animate-spin" : ""} />
            {isReconnecting ? t("reconnecting") : t("reconnect")}
          </button>
        ) : (
          <button
            type="button"
            onClick={syncNow}
            disabled={isSyncing}
            aria-label={`${t("syncNow")} · ${name}`}
            title={t("syncNow")}
            className={`pointer-events-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-gray-200 bg-white duration-300 hover:bg-gray-50 disabled:cursor-not-allowed dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800 ${accent.text} ${accent.focus}`}
          >
            <RefreshIcon width={15} height={15} className={isSyncing ? "animate-spin" : ""} />
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="relative -mt-1.5 px-3 pb-2.5 pl-[68px] text-[11px] leading-snug text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
};

export default AccountRow;
