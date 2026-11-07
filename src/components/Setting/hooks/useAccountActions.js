import { useState } from "react";

import { useTranslation } from "../../../i18n";
import {
  disconnectAccount,
  ensureAccountToken,
  fetchEvents,
  fetchHolidays,
  reconnectAccount,
} from "../../../store/services";
import { syncAllTasks } from "../../../store/services/tasks/taskSync";
import { describeAccountError } from "./accountErrors";

const noop = () => {};

// Sync Now / Reconnect / Disconnect for one account.
export default function useAccountActions(provider, accountId) {
  const { t } = useTranslation();
  const [isSyncing, setIsSyncing] = useState(false);
  const [isReconnecting, setIsReconnecting] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);
  const [error, setError] = useState(null);

  // Scoped to this one account — a full fetchEvents would also re-fetch
  // (and touch the last-synced time of) every other connected account.
  // Holidays come from a Google account, so there's nothing to sync there
  // for Outlook/Zoom.
  const syncNow = async () => {
    setIsSyncing(true);
    setError(null);
    try {
      if (!(await ensureAccountToken(provider, accountId))) return;
      const tasks = [fetchEvents({ setIsEventSectionLoading: noop, provider, accountId })];
      if (provider === "google") {
        tasks.push(fetchHolidays({ setIsHolidaySectionLoading: noop }));
      }
      if (provider === "google" || provider === "outlook") {
        tasks.push(syncAllTasks({ provider, accountId }));
      }
      await Promise.all(tasks);
    } catch (err) {
      console.log("Error syncing account:", err);
      setError(t("accountActionFailed"));
    } finally {
      setIsSyncing(false);
    }
  };

  const reconnect = async () => {
    setIsReconnecting(true);
    setError(null);
    try {
      await reconnectAccount(provider, accountId);
      fetchEvents({ setIsEventSectionLoading: noop, provider, accountId }).catch(noop);
    } catch (err) {
      console.error("Error reconnecting account:", err);
      setError(describeAccountError(err, provider, t));
    } finally {
      setIsReconnecting(false);
    }
  };

  // Resolves true once the account is gone. A scoped re-fetch of the
  // now-missing account drops its events from the list straight away.
  const disconnect = async () => {
    setIsDisconnecting(true);
    setError(null);
    try {
      await disconnectAccount(provider, accountId);
      fetchEvents({ setIsEventSectionLoading: noop, provider, accountId }).catch(noop);
      return true;
    } catch (err) {
      console.error("Error disconnecting account:", err);
      setError(t("accountActionFailed"));
      return false;
    } finally {
      setIsDisconnecting(false);
    }
  };

  return { isSyncing, isReconnecting, isDisconnecting, error, syncNow, reconnect, disconnect };
}
