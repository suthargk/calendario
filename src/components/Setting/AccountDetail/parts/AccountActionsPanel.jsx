import { useContext } from "react";

import { AccentColorContext } from "../../../../App";
import RefreshIcon from "../../../../assets/icons/RefreshIcon";
import ShieldIcon from "../../../../assets/icons/ShieldIcon";
import { ACCENT_SOFT_BUTTON, accentClass } from "../../../common/accentStyles";
import useAccentClasses from "../../../common/useAccentClasses";
import { formatRelativeTime } from "../../accountUtils";
import ConnectedCalendars from "../ConnectedCalendars";
import { CARD, ICON_TILE } from "./accountDetailStyles";
import TasksAccessCard from "./TasksAccessCard";


// "CALENDARS" with its one-line explanation, as on the Integrations tab.
const SectionLabel = ({ title, description }) => (
  <div className="px-1">
    <h4 className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">
      {title}
    </h4>
    {description && (
      <p className="mt-0.5 text-[11px] leading-snug text-gray-500 dark:text-slate-400">
        {description}
      </p>
    )}
  </div>
);

// Everything under the account's profile: its sync status, which of its
// calendars are synced, its tasks access, and — pinned to the bottom —
// disconnecting it.
const AccountActionsPanel = ({ account, meta, actions, onRequestDisconnect, t }) => {
  const accent = useAccentClasses();
  const { accentColor } = useContext(AccentColorContext);
  const { isSyncing, isReconnecting, isDisconnecting, error, syncNow, reconnect } = actions;
  const needsReauth = account.status === "needsReauth";
  const showCalendars = meta.hasCalendars && !needsReauth;

  return (
    <>
      <div className="space-y-1.5">
        <div className={`${CARD} flex items-center gap-3 p-3`}>
          <span className={`${ICON_TILE} ${accent.text}`}>
            <RefreshIcon className={`h-4 w-4 ${isSyncing || isReconnecting ? "animate-spin" : ""}`} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold text-gray-900 dark:text-slate-50">{t("syncLabel")}</p>
            <p className="flex items-center gap-1.5 text-[11px] text-gray-500 dark:text-slate-400">
              <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${needsReauth ? "bg-amber-500" : "bg-emerald-500"}`}
              />
              <span className="truncate">
                {needsReauth
                  ? t("reconnectToResumeSync")
                  : `${t("lastSynced")} ${formatRelativeTime(account.lastSyncedAt, t)}`}
              </span>
            </p>
          </div>
          {needsReauth ? (
            <button
              type="button"
              onClick={reconnect}
              disabled={isReconnecting}
              className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 text-[11px] font-semibold text-amber-700 duration-300 hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-300"
            >
              {isReconnecting ? t("reconnecting") : t("reconnect")}
            </button>
          ) : (
            <button
              type="button"
              onClick={syncNow}
              disabled={isSyncing}
              className={`flex h-8 shrink-0 items-center rounded-lg border px-3 text-[11px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${accentClass(ACCENT_SOFT_BUTTON, accentColor)} ${accent.focus}`}
            >
              {isSyncing ? t("syncing") : t("syncNow")}
            </button>
          )}
        </div>
        {error && (
          <p role="alert" className="px-1 text-[11px] leading-snug text-red-600 dark:text-red-400">
            {error}
          </p>
        )}
      </div>

      {showCalendars && (
        <section className="space-y-2">
          <SectionLabel
            title={t("integrationsCalendarsTitle")}
            description={t("connectedCalendarsDescription")}
          />
          <ConnectedCalendars provider={account.provider} accountId={account.id} />
        </section>
      )}

      {showCalendars && (
        <section className="space-y-2">
          <SectionLabel title={t("tasksTab")} />
          <TasksAccessCard account={account} t={t} />
        </section>
      )}

      <div className="mt-auto space-y-1.5 pt-3">
        <button
          type="button"
          onClick={onRequestDisconnect}
          disabled={isDisconnecting}
          className={`flex h-10 w-full items-center justify-center rounded-xl border text-[13px] font-semibold duration-300 disabled:cursor-not-allowed disabled:opacity-50 border-red-200 bg-red-50/60 text-red-600 hover:bg-red-50 dark:border-red-500/30 dark:bg-red-500/5 dark:text-red-400 dark:hover:bg-red-500/10 ${accent.focus}`}
        >
          {isDisconnecting ? t("disconnecting") : t("disconnectAccountButton")}
        </button>
        <p className="text-center text-[11px] leading-snug text-gray-500 dark:text-slate-400">
          {t(meta.hasCalendars ? "disconnectAccountNote" : "disconnectZoomNote")}
        </p>
        {/* Calendario has no server of its own — events go straight between
            the browser and the provider. */}
        <p className="flex items-center justify-center gap-1.5 pt-1 text-[11px] text-gray-400 dark:text-slate-500">
          <ShieldIcon width={12} height={12} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
          {t("eventsPrivateNote")}
        </p>
      </div>
    </>
  );
};

export default AccountActionsPanel;
