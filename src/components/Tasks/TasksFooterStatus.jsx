import { useSelector } from "react-redux";

import SyncIcon from "../../assets/icons/SyncIcon";
import { useTranslation } from "../../i18n";
import { formatRelativeTime } from "../Setting/accountUtils";
import useRelativeTimeTick from "../Setting/hooks/useRelativeTimeTick";
import { fillText, servicesLabel } from "./taskLabels";

// The footer's left side on the Tasks tab: which services the tasks come
// from and when they last synced ("Synced with Google Tasks & To Do · just
// now"), or that a sync is under way.
const TasksFooterStatus = () => {
  const { t } = useTranslation();
  const { access, sync } = useSelector((state) => state.tasks);
  useRelativeTimeTick();

  const connectedKeys = Object.keys(access).filter((key) => access[key] === "connected");
  if (!connectedKeys.length) return null;

  const providers = connectedKeys.map((key) => (key.startsWith("google:") ? "google" : "microsoft"));
  const isSyncing = connectedKeys.some((key) => sync[key]?.status === "syncing");
  const lastSyncedAt = connectedKeys.reduce((latest, key) => Math.max(latest, sync[key]?.lastSyncedAt || 0), 0);
  const text = isSyncing
    ? t("tasksSyncing")
    : fillText(t("tasksSyncedWith"), {
        services: servicesLabel(providers, t),
        time: formatRelativeTime(lastSyncedAt, t),
      });

  return (
    <div role="status" className="flex min-w-0 items-center gap-1 text-gray-500 dark:text-slate-400">
      <SyncIcon width={14} height={14} className={`shrink-0 ${isSyncing ? "animate-spin" : ""}`} />
      <p className="truncate text-[11px]">{text}</p>
    </div>
  );
};

export default TasksFooterStatus;
