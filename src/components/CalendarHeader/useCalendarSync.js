import { useState } from "react";
import { useSelector, useStore } from "react-redux";
import dayjs from "dayjs";

import {
  ensureAccountToken,
  fetchEvents,
  fetchHolidays,
} from "../../store/services";
import {
  PROVIDERS,
  selectActiveAccounts,
  selectProviderAccounts,
} from "../../store/selectors/accounts";
import { syncAllTasks } from "../../store/services/tasks/taskSync";

const noop = () => {};

// The header's Sync button: re-fetches the month on screen for every
// connected provider, each as its own scoped fetch so the popover can show
// Google / Outlook / Zoom finishing independently. Scoped fetches carry every
// other provider's stored events forward (see fetchEvents), so running them
// side by side is safe. The loading setters are no-ops, like the background
// poll refresh — the list stays put instead of flashing its skeleton.
//
// Per-provider status: "syncing" | "done" | "error" | "needsReauth", or
// undefined before the first sync.
export default function useCalendarSync(currentFullDate) {
  const store = useStore();
  const accounts = useSelector((state) => state.accounts);
  const [statuses, setStatuses] = useState({});

  // Providers with at least one account, including ones waiting to be
  // reconnected (their row says so rather than vanishing).
  const providers = PROVIDERS.filter((provider) => accounts[provider]?.length);

  const lastSyncedAt = providers
    .flatMap((provider) => accounts[provider])
    .reduce((latest, account) => Math.max(latest, account.lastSyncedAt || 0), 0);

  const isSyncing = Object.values(statuses).includes("syncing");
  const hasError = Object.values(statuses).some(
    (status) => status === "error" || status === "needsReauth",
  );

  // Resolves the provider's final status.
  const syncProvider = async (provider, month) => {
    const setStatus = (status) => {
      setStatuses((prev) => ({ ...prev, [provider]: status }));
      return status;
    };
    setStatus("syncing");

    try {
      // An account restored while offline is listed without a token yet.
      const pending = selectProviderAccounts(store.getState(), provider).filter(
        (account) => account.status !== "needsReauth",
      );
      await Promise.all(
        pending.map((account) => ensureAccountToken(provider, account.id)),
      );

      if (!selectActiveAccounts(store.getState(), provider).length) {
        return setStatus(pending.length ? "error" : "needsReauth");
      }

      const tasks = [
        fetchEvents({
          timeMin: month.startOf("month").utc().format(),
          timeMax: month.endOf("month").utc().format(),
          setIsEventSectionLoading: noop,
          provider,
        }),
      ];
      // Holidays come from a Google account.
      if (provider === "google") {
        tasks.push(
          fetchHolidays({
            timeMin: month.utc().format(),
            timeMax: month.endOf("month").utc().format(),
          }),
        );
      }
      // Google Tasks / To Do sync alongside the calendars (an account without
      // tasks access is skipped, not a failure).
      if (provider === "google" || provider === "outlook") {
        tasks.push(syncAllTasks({ provider }));
      }
      const [outcomes = [], ...rest] = await Promise.all(tasks);
      const taskOutcomes = provider === "zoom" ? [] : rest.at(-1) || [];
      return setStatus(
        outcomes.every(({ ok }) => ok) && taskOutcomes.every(({ ok }) => ok) ? "done" : "error",
      );
    } catch (error) {
      console.log(`Unable to sync ${provider}:`, error);
      return setStatus("error");
    }
  };

  // Resolves true once every provider synced cleanly (undefined if a sync
  // was already running).
  const sync = async () => {
    if (isSyncing) return undefined;
    const month = dayjs(new Date(currentFullDate.year, currentFullDate.month));
    const results = await Promise.all(
      providers.map((provider) => syncProvider(provider, month)),
    );
    return results.every((status) => status === "done");
  };

  return { providers, statuses, isSyncing, hasError, lastSyncedAt, sync };
}
