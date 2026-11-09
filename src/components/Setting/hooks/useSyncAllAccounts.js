import { useState } from "react";

import { useTranslation } from "../../../i18n";
import { ensureAccountToken, fetchEvents, fetchHolidays } from "../../../store/services";
import { syncAllTasks } from "../../../store/services/tasks/taskSync";

const noop = () => {};

// "Sync all accounts" on a provider's page: the same per-account sync as each
// row's own button (useAccountActions' syncNow), for every connected account
// of this provider at once. Accounts whose sign-in has lapsed are skipped —
// they need Reconnect, not a sync. Holidays come from a Google account, so
// they're refreshed once rather than per account.
export default function useSyncAllAccounts(provider, accounts) {
  const { t } = useTranslation();
  const [isSyncingAll, setIsSyncingAll] = useState(false);
  const [error, setError] = useState(null);

  const syncAll = async () => {
    setIsSyncingAll(true);
    setError(null);
    try {
      const active = accounts.filter((account) => account.status !== "needsReauth");
      const tasks = active.map(async (account) => {
        if (!(await ensureAccountToken(provider, account.id))) return;
        await Promise.all([
          fetchEvents({ setIsEventSectionLoading: noop, provider, accountId: account.id }),
          provider === "google" || provider === "outlook"
            ? syncAllTasks({ provider, accountId: account.id })
            : null,
        ]);
      });
      if (provider === "google" && active.length) {
        tasks.push(fetchHolidays({ setIsHolidaySectionLoading: noop }));
      }
      await Promise.all(tasks);
    } catch (err) {
      console.log("Error syncing accounts:", err);
      setError(t("accountActionFailed"));
    } finally {
      setIsSyncingAll(false);
    }
  };

  return { syncAll, isSyncingAll, error };
}
