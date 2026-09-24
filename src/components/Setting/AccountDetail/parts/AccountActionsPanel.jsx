import CalendarIcon from "../../../../assets/icons/CalendarIcon";
import RefreshIcon from "../../../../assets/icons/RefreshIcon";
import ShieldIcon from "../../../../assets/icons/ShieldIcon";
import useAccentClasses from "../../../common/useAccentClasses";
import { formatRelativeTime } from "../../accountUtils";
import ConnectedCalendars from "../ConnectedCalendars";

const CARD = "rounded-xl border border-gray-200 dark:border-slate-700/60";

// Rounded-square icon that leads each card's title.
const SectionIcon = ({ children, className = "" }) => (
  <div
    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${className}`}
  >
    {children}
  </div>
);

const AccountActionsPanel = ({
  provider,
  config,
  Icon,
  lastSyncedAt,
  isSyncing,
  isDisconnecting,
  handleSyncNow,
  handleDisconnect,
  t,
}) => {
  const accent = useAccentClasses();
  const iconTile = `${accent.soft} ${accent.text}`;

  return (
    <>
      <div className={`${CARD} flex items-center gap-2.5 p-2.5`}>
        <SectionIcon className={iconTile}>
          <RefreshIcon
            className={`h-4 w-4 ${isSyncing ? "animate-spin" : ""}`}
          />
        </SectionIcon>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-gray-900 dark:text-slate-50">
            {t("syncStatus")}
          </p>
          <p className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-slate-400">
            <span className="h-2 w-2 shrink-0 rounded-full bg-green-500" />
            <span className="truncate">
              {t("lastSynced")} {formatRelativeTime(lastSyncedAt, t)}
            </span>
          </p>
        </div>
        <button
          type="button"
          onClick={handleSyncNow}
          disabled={isSyncing}
          className={`flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium duration-300 disabled:cursor-not-allowed disabled:opacity-50 ${accent.text} ${accent.border} ${accent.tint} ${accent.focus}`}
        >
          <RefreshIcon width={14} height={14} />
          {isSyncing ? t("syncing") : t("syncNow")}
        </button>
      </div>

      {config.hasConnectedCalendars !== false && (
        <div className={`${CARD} space-y-2.5 p-2.5`}>
          <div className="flex items-center gap-2.5">
            <SectionIcon className={iconTile}>
              <CalendarIcon className="h-4 w-4" />
            </SectionIcon>
            <div className="min-w-0">
              <p className="text-sm font-medium text-gray-900 dark:text-slate-50">
                {t("connectedCalendars")}
              </p>
              <p className="text-xs text-gray-500 dark:text-slate-400">
                {t("connectedCalendarsDescription")}
              </p>
            </div>
          </div>
          <ConnectedCalendars provider={provider} />
        </div>
      )}

      <button
        type="button"
        onClick={handleDisconnect}
        disabled={isDisconnecting}
        className={`flex w-full items-center gap-2.5 rounded-xl border border-red-200 bg-red-50/60 p-2.5 text-left duration-300 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-red-500/40 dark:bg-red-500/5 dark:hover:bg-red-500/10 ${accent.focus}`}
      >
        <SectionIcon className="border border-gray-200 bg-white dark:border-slate-700 dark:bg-slate-900">
          <Icon width={20} height={20} />
        </SectionIcon>
        <div className="min-w-0">
          <p className="text-sm font-medium text-red-600 dark:text-red-400">
            {isDisconnecting
              ? t("disconnecting")
              : t(config.disconnectLabelKey)}
          </p>
          <p className="text-xs text-red-500 dark:text-red-400/80">
            {t(config.disconnectDescriptionKey)}
          </p>
        </div>
      </button>

      <div className={`${CARD} flex items-start gap-2.5 p-2.5`}>
        <SectionIcon className="border border-gray-200 text-gray-500 dark:border-slate-700 dark:text-slate-300">
          <ShieldIcon className="h-4 w-4" />
        </SectionIcon>
        <div className="min-w-0">
          <p className="text-sm font-medium text-gray-900 dark:text-slate-50">
            {t("dataPrivacyTitle")}
          </p>
          <p className="text-xs text-gray-500 dark:text-slate-400">
            {t("dataSecurityNote")}
          </p>
        </div>
      </div>
    </>
  );
};

export default AccountActionsPanel;
