import { useMemo } from "react";

import { useSelector } from "react-redux";

import { buildCalendarAccounts, canEditEvent } from "./calendarAccounts";

// canEditEvent against the connected accounts in the store.
export default function useCanEditEvent(event) {
  const googleAccounts = useSelector((state) => state.accounts.google);
  const outlookAccounts = useSelector((state) => state.accounts.outlook);

  return useMemo(
    () => canEditEvent(event, buildCalendarAccounts(googleAccounts, outlookAccounts)),
    [event, googleAccounts, outlookAccounts],
  );
}
