import axios from "axios";

import store from "../reducers";
import { accountKey, selectActiveAccounts } from "../selectors/accounts";

// Runs `run(account, calendarIds)` for every usable account of `providers`
// at once and collects the results. One account failing never costs the
// others their events; only when every account failed is the first error
// re-thrown.
//
// `calendarIds`, when given, is `{ [accountKey]: [calendarId, ...] }` and
// limits the run to just those accounts and calendars (a search's "retry
// failed calendars"); an account missing from it, or with an empty list,
// is skipped. `accountFilter` narrows the run to accounts it returns true
// for (a per-account Sync Now).
//
// Resolves `{ items, outcomes }`: the fulfilled results flattened, and one
// `{ account, ok }` per account that ran.
export const runForActiveAccounts = async ({
  providers,
  run,
  calendarIds,
  accountFilter,
  label = "fetch events",
}) => {
  const state = store.getState();
  const accounts = providers
    .flatMap((provider) => selectActiveAccounts(state, provider))
    .filter((account) => !accountFilter || accountFilter(account))
    .filter(
      (account) =>
        !calendarIds || calendarIds[accountKey(account.provider, account.id)]?.length > 0,
    );

  const results = await Promise.allSettled(
    accounts.map((account) =>
      run(account, calendarIds?.[accountKey(account.provider, account.id)]),
    ),
  );

  results.forEach((result, index) => {
    if (result.status === "rejected" && !axios.isCancel(result.reason)) {
      const { provider, id } = accounts[index];
      console.log(`Unable to ${label} for ${provider} account ${id}:`, result.reason);
    }
  });

  if (results.length && results.every((result) => result.status === "rejected")) {
    throw results[0].reason;
  }

  return {
    items: results.flatMap((result) => (result.status === "fulfilled" ? result.value : [])),
    outcomes: accounts.map((account, index) => ({
      account,
      ok: results[index].status === "fulfilled",
    })),
  };
};
