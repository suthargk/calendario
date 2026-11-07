import SpinnerIcon from "../../../../assets/icons/SpinnerIcon";
import TaskIcon from "../../../../assets/icons/TaskIcon";
import useAccentClasses from "../../../common/useAccentClasses";
import useTasksAccess from "../../hooks/useTasksAccess";

const CARD = "rounded-xl border border-gray-200 dark:border-slate-700/60";

// Google Tasks / Microsoft To Do for one account. Tasks are a permission of
// their own, so an account signed in before tasks existed shows Connect
// tasks here rather than losing its calendar sign-in.
const TasksAccessCard = ({ account, t }) => {
  const accent = useAccentClasses();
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
    <div className={`${CARD} p-2.5`}>
      <div className="flex items-center gap-2.5">
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${accent.soft} ${accent.text}`}
        >
          <TaskIcon className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-gray-900 dark:text-slate-50">{service}</p>
          <p className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-slate-400">
            {isConnected && <span className="h-2 w-2 shrink-0 rounded-full bg-green-500" />}
            <span className="min-w-0">{description}</span>
          </p>
        </div>
        {!isConnected && !isChecking && (
          <button
            type="button"
            onClick={connect}
            disabled={isConnecting}
            className={`flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium duration-300 disabled:cursor-not-allowed disabled:opacity-50 ${accent.text} ${accent.border} ${accent.tint} ${accent.focus}`}
          >
            {isConnecting && <SpinnerIcon width={12} height={12} />}
            {isConnecting ? t("connecting") : t("connectTasks")}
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
