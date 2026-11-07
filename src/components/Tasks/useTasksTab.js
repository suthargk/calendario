import { useMemo, useState } from "react";

import { useSelector } from "react-redux";

import { useTranslation } from "../../i18n";
import { accountKey, selectActiveAccounts, selectAllTasks } from "../../store/selectors";
import { TASK_ACCOUNT_PROVIDERS } from "../../store/selectors/tasks";
import { setTaskCompleted } from "../../store/services/tasks";
import { todayDate } from "../../store/services/tasks/taskDates";
import {
  countOpenTasks,
  filterTasks,
  groupTasks,
  TASK_SORTS,
} from "../../store/services/tasks/taskGrouping";
import { TASK_PROVIDER_OF_ACCOUNT } from "../../store/services/tasks/taskModel";
import { showAppToast } from "../CreateEvent/createEventEvents";
import { fillText } from "./taskLabels";

const SORT_STORAGE_KEY = "tasks_sort";
// A task just checked off stays where it was (ticked) this long before
// moving to Completed, so the tick is seen.
const COMPLETE_LINGER_MS = 800;

const readSort = () => {
  try {
    const stored = localStorage.getItem(SORT_STORAGE_KEY);
    return TASK_SORTS.includes(stored) ? stored : "due";
  } catch {
    return "due";
  }
};

// Accounts of the providers that have tasks (Google, Outlook), each with
// its tasks access and sync state.
const useTaskAccounts = () => {
  const accountsSlice = useSelector((state) => state.accounts);
  const tasksSlice = useSelector((state) => state.tasks);
  return useMemo(
    () =>
      TASK_ACCOUNT_PROVIDERS.flatMap((provider) =>
        selectActiveAccounts({ accounts: accountsSlice }, provider).map((account) => {
          const key = accountKey(provider, account.id);
          return {
            key,
            provider,
            taskProvider: TASK_PROVIDER_OF_ACCOUNT[provider],
            id: account.id,
            email: account.profile?.email || "",
            access: tasksSlice.access[key] || null,
            sync: tasksSlice.sync[key] || null,
            hasCache: !!tasksSlice.byAccount[key],
          };
        }),
      ),
    [accountsSlice, tasksSlice],
  );
};

// Everything the Tasks tab shows and does: the tasks, filtered by service
// and search and sorted into sections; which accounts still need tasks
// connected; and checking tasks off.
export default function useTasksTab({ query }) {
  const { t, language } = useTranslation();
  const tasks = useSelector(selectAllTasks);
  const isHydrated = useSelector((state) => state.tasks.hydrated);
  const accounts = useTaskAccounts();
  const [filter, setFilter] = useState("all");
  const [sort, setSortState] = useState(readSort);
  const [isCompletedOpen, setIsCompletedOpen] = useState(false);
  const [savingKeys, setSavingKeys] = useState(() => new Set());
  const [lingeringKeys, setLingeringKeys] = useState(() => new Set());
  const today = todayDate();

  const setSort = (value) => {
    setSortState(value);
    try {
      localStorage.setItem(SORT_STORAGE_KEY, value);
    } catch {
      // Just not remembered.
    }
  };

  const counts = useMemo(() => countOpenTasks(tasks), [tasks]);
  const groups = useMemo(() => {
    const shown = lingeringKeys.size
      ? tasks.map((task) =>
          task.completed && lingeringKeys.has(task.key)
            ? { ...task, completed: false, isJustCompleted: true }
            : task,
        )
      : tasks;
    return groupTasks(filterTasks(shown, { provider: filter, query }), { today, sort });
  }, [tasks, lingeringKeys, filter, query, today, sort]);

  // An account shows tasks once it's connected — or, while that's still
  // being checked, if it has tasks cached from last time.
  const connectedAccounts = accounts.filter(
    (account) =>
      account.access === "connected" ||
      (account.hasCache && account.access !== "needsConsent" && account.access !== "signedOut"),
  );
  const unconnectedAccounts = accounts.filter((account) => account.access === "needsConsent");
  const failedAccounts = accounts.filter(
    (account) => account.sync?.status === "error" || account.access === "unavailable",
  );
  const isChecking = accounts.some(
    (account) => !account.access || account.access === "checking" || account.sync?.status === "syncing",
  );
  const isLoading = !tasks.length && (!isHydrated || (isChecking && !failedAccounts.length && !unconnectedAccounts.length));
  const connectedProviders = [...new Set(connectedAccounts.map((account) => account.taskProvider))];

  const toggleTask = async (shownTask, completed) => {
    // The stored task, not the copy shown while it lingers.
    const task = tasks.find((candidate) => candidate.key === shownTask.key) || shownTask;
    if (completed) {
      setLingeringKeys((keys) => new Set(keys).add(task.key));
      setTimeout(
        () =>
          setLingeringKeys((keys) => {
            const next = new Set(keys);
            next.delete(task.key);
            return next;
          }),
        COMPLETE_LINGER_MS,
      );
    }
    setSavingKeys((keys) => new Set(keys).add(task.key));
    try {
      await setTaskCompleted(task, completed);
    } catch (error) {
      console.log("Unable to update task:", error);
      showAppToast(fillText(t("taskUpdateFailed"), { title: task.title || t("untitledTask") }), "error");
    } finally {
      setSavingKeys((keys) => {
        const next = new Set(keys);
        next.delete(task.key);
        return next;
      });
    }
  };

  return {
    t,
    language,
    today,
    tasks,
    groups,
    counts,
    filter,
    setFilter,
    sort,
    setSort,
    isCompletedOpen,
    setIsCompletedOpen,
    savingKeys,
    toggleTask,
    accounts,
    connectedAccounts,
    unconnectedAccounts,
    failedAccounts,
    connectedProviders,
    isLoading,
  };
}
