import { useMemo } from "react";

import { useSelector } from "react-redux";

import { accountKey, selectActiveAccounts } from "../../store/selectors";
import { TASK_ACCOUNT_PROVIDERS } from "../../store/selectors/tasks";
import { TASK_PROVIDER_OF_ACCOUNT } from "../../store/services/tasks/taskModel";

// Where a task can be saved: every account with tasks connected, with its
// lists (known once it has synced).
//   [{ key, provider: "google" | "microsoft", accountProvider, accountId, email, lists }]
export default function useTaskTargets() {
  const accounts = useSelector((state) => state.accounts);
  const { byAccount, access } = useSelector((state) => state.tasks);

  return useMemo(
    () =>
      TASK_ACCOUNT_PROVIDERS.flatMap((provider) =>
        selectActiveAccounts({ accounts }, provider).map((account) => {
          const key = accountKey(provider, account.id);
          const status = access[key];
          const entry = byAccount[key];
          const usable = status === "connected" || (entry && status !== "needsConsent" && status !== "signedOut");
          if (!usable) return null;
          return {
            key,
            provider: TASK_PROVIDER_OF_ACCOUNT[provider],
            accountProvider: provider,
            accountId: account.id,
            email: account.profile?.email || "",
            lists: entry?.lists || [],
          };
        }),
      ).filter(Boolean),
    [accounts, byAccount, access],
  );
}
