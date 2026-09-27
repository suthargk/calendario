import { useState } from "react";

import { useTranslation } from "../../../i18n";
import store from "../../../store/reducers";
import { selectIsProviderConnected } from "../../../store/selectors";
import { connectAccount, fetchEvents, fetchHolidays } from "../../../store/services";
import { describeAccountError } from "./accountErrors";

// Connects one more account of `provider` from Settings, then pulls in just
// that account's events. Kept local to the screen (not the app-wide loading
// flag, which swaps the whole app for a loader and would drop the user out
// of Settings).
export default function useAddAccount(provider) {
  const { t } = useTranslation();
  const [isAdding, setIsAdding] = useState(false);
  const [error, setError] = useState(null);

  const addAccount = async () => {
    if (isAdding) return null;
    setIsAdding(true);
    setError(null);

    try {
      const hadGoogle = selectIsProviderConnected(store.getState(), "google");
      const accountId = await connectAccount(provider);
      fetchEvents({ setIsEventSectionLoading: () => {}, provider, accountId }).catch(() => {});
      // Holidays come from the first Google account — the first one to
      // connect has to load them.
      if (provider === "google" && !hadGoogle) {
        fetchHolidays({ setIsHolidaySectionLoading: () => {} });
      }
      return accountId;
    } catch (err) {
      console.error(`Error connecting ${provider} account:`, err);
      setError(describeAccountError(err, provider, t));
      return null;
    } finally {
      setIsAdding(false);
    }
  };

  return { addAccount, isAdding, error, clearError: () => setError(null) };
}
