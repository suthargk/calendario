import CalendarIcon from "../../../../assets/icons/CalendarIcon";
import RefreshIcon from "../../../../assets/icons/RefreshIcon";
import ShieldIcon from "../../../../assets/icons/ShieldIcon";
import { outlineColor } from "../../../../color";
import { formatRelativeTime } from "../../accountUtils";
import ConnectedCalendars from "../ConnectedCalendars";

const SectionIcon = ({ children, className }) => (
  <div
    className={`shrink-0 w-8 h-8 rounded-lg flex items-center justify-center ${className}`}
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
  accentColor,
  t,
}) => {
  return (
    <>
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
    </>
  );
};

export default AccountActionsPanel;
