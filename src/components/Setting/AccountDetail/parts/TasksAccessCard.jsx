import { useContext } from "react";

import { AccentColorContext } from "../../../../App";
import SpinnerIcon from "../../../../assets/icons/SpinnerIcon";
import TaskIcon from "../../../../assets/icons/TaskIcon";
import { ACCENT_SOFT_BUTTON, accentClass } from "../../../common/accentStyles";
import useAccentClasses from "../../../common/useAccentClasses";
import useTasksAccess from "../../hooks/useTasksAccess";
import { CARD, ICON_TILE } from "./accountDetailStyles";

// Google Tasks / Microsoft To Do for one account. Tasks are a permission of
// their own, so an account signed in before tasks existed shows Connect
// tasks here rather than losing its calendar sign-in.
const TasksAccessCard = ({ account, t }) => {
  const accent = useAccentClasses();
  const { accentColor } = useContext(AccentColorContext);
  const { status, isConnecting, error, summary, connect } = useTasksAccess(
    account.provider,
    account.id,
  );
  const service = t(account.provider === "outlook" ? "microsoftToDo" : "googleTasks");
  const isConnected = status === "connected";
  const isChecking = !status || status === "checking";

  let description;
  if (isChecking) description = t("tasksChecking");
  else if (!isConnected) {
    description = t(status === "unavailable" ? "tasksUnavailable" : "tasksConnectDescription");
  } else if (!summary) description = t("tasksLoading");
  else if (summary.failed) description = t("tasksLoadFailed");
  else {
    description = t("tasksSummary")
      .replace("{lists}", summary.lists)
      .replace("{open}", summary.open);
  }

  return (
    <div className={`${CARD} p-3`}>
      <div className="flex items-center gap-3">
        <span className={`${ICON_TILE} text-gray-600 dark:text-slate-300`}>
          <TaskIcon className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold text-gray-900 dark:text-slate-50">{service}</p>
          <p className="flex items-center gap-1.5 text-[11px] leading-snug text-gray-500 dark:text-slate-400">
            {isConnected && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />}
            <span className="min-w-0">{description}</span>
          </p>
        </div>
        {!isConnected && !isChecking && (
          <button
            type="button"
            onClick={connect}
            disabled={isConnecting}
            className={`flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-[11px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${accentClass(ACCENT_SOFT_BUTTON, accentColor)} ${accent.focus}`}
          >
            {isConnecting && <SpinnerIcon width={12} height={12} />}
            {isConnecting ? t("connecting") : t("connectProvider")}
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-[11px] leading-snug text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
};

export default TasksAccessCard;
