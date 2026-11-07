import { useEffect, useState } from "react";

import { useSelector } from "react-redux";

import { useTranslation } from "../../../i18n";
import { accountKey, selectTasksAccess } from "../../../store/selectors";
import { checkTasksAccess, connectTasks } from "../../../store/services/tasks";
import { describeTasksConnectError } from "./accountErrors";

// Tasks access for one Google/Outlook account: whether it's connected, a
// Connect button's action, and — once connected — how many lists and open
// tasks it has.
export default function useTasksAccess(provider, accountId) {
  const { t } = useTranslation();
  const status = useSelector((state) => selectTasksAccess(state, provider, accountId));
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!status) checkTasksAccess(provider, accountId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provider, accountId]);

  // From the task cache, which syncs an account as soon as it's connected.
  const entry = useSelector((state) => state.tasks.byAccount[accountKey(provider, accountId)]);
  const sync = useSelector((state) => state.tasks.sync[accountKey(provider, accountId)]);
  let summary = null;
  if (entry) {
    summary = { lists: entry.lists.length, open: entry.tasks.filter((task) => !task.completed).length };
  } else if (sync?.status === "error") {
    summary = { failed: true };
  }

  const connect = async () => {
    setIsConnecting(true);
    setError(null);
    try {
      await connectTasks(provider, accountId);
    } catch (err) {
      console.log("Unable to connect tasks:", err);
      setError(describeTasksConnectError(err, provider, t));
    } finally {
      setIsConnecting(false);
    }
  };

  return { status, isConnecting, error, summary, connect };
}
