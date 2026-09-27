import { useState } from "react";

import { connectAccount, fetchEvents, fetchHolidays } from "../../../store/services";

export default function useLoginHandlers({
  setIsEventSectionLoading,
  setIsHolidaySectionLoading,
}) {
  const [loadingProvider, setLoadingProvider] = useState(null);
  const [error, setError] = useState(null);

  // Connects the first account of `provider`. connectAccount also loads its
  // profile and calendar list, which the event fetch below depends on (the
  // enabled calendars, and Outlook's "is this attendee me?" matching).
  const signIn = async (provider) => {
    setLoadingProvider(provider);
    setError(null);

    try {
      await connectAccount(provider);
      fetchEvents({ setIsEventSectionLoading });
      if (provider === "google") fetchHolidays({ setIsHolidaySectionLoading });
    } catch (err) {
      console.error(`${provider} authentication error:`, err);
      setError(err.message || "Failed to sign in. Please try again.");
    } finally {
      setLoadingProvider(null);
    }
  };

  return {
    isLoading: loadingProvider === "google",
    isOutlookLoading: loadingProvider === "outlook",
    isZoomLoading: loadingProvider === "zoom",
    error,
    handleSignIn: () => signIn("google"),
    handleOutlookSignIn: () => signIn("outlook"),
    handleZoomSignIn: () => signIn("zoom"),
  };
}
