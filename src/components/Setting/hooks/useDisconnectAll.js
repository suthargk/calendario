import { useState } from "react";

import { useTranslation } from "../../../i18n";
import store from "../../../store/reducers";
import { selectProviderAccounts } from "../../../store/selectors";
import { disconnectAccount, fetchEvents } from "../../../store/services";

// Disconnects every account of one provider. One at a time, so a failure
// part-way leaves the rest listed (and retryable) instead of in an unknown
// state; the provider-scoped re-fetch afterwards drops their events.
export default function useDisconnectAll(provider) {
  const { t } = useTranslation();
  const [isDisconnectingAll, setIsDisconnectingAll] = useState(false);
  const [error, setError] = useState(null);

  const disconnectAll = async () => {
    setIsDisconnectingAll(true);
    setError(null);
    let ok = true;
    try {
      for (const account of selectProviderAccounts(store.getState(), provider)) {
        await disconnectAccount(provider, account.id);
      }
    } catch (err) {
      console.error(`Error disconnecting ${provider} accounts:`, err);
      setError(t("accountActionFailed"));
      ok = false;
    } finally {
      fetchEvents({ setIsEventSectionLoading: () => {}, provider }).catch(() => {});
      setIsDisconnectingAll(false);
    }
    return ok;
  };

  return { disconnectAll, isDisconnectingAll, error };
}
