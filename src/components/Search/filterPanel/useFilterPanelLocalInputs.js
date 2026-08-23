import { useEffect, useState } from "react";

import { parseCustomDateRangeValue } from "../searchUtils";

// The attendee/organizer text inputs and the custom date-range fields stay
// locally controlled while the user is mid-edit, and only resync from the
// query once the *committed* chip value itself changes (e.g. cleared via
// the chip row's own "x", or via "Clear filters") — otherwise every
// keystroke here would fight to overwrite itself.
export default function useFilterPanelLocalInputs({ attendeeChip, fromChip, whenChip }) {
  const [attendeeInput, setAttendeeInput] = useState(attendeeChip?.value || "");
  const [organizerInput, setOrganizerInput] = useState(fromChip?.value || "");
  // Sourced from the when: chip's custom-range encoding rather than its raw
  // value directly — see parseCustomDateRangeValue.
  const activeCustomRange = whenChip ? parseCustomDateRangeValue(whenChip.value) : null;
  const [customFrom, setCustomFrom] = useState(activeCustomRange?.from || "");
  const [customTo, setCustomTo] = useState(activeCustomRange?.to || "");

  useEffect(() => {
    setAttendeeInput(attendeeChip?.value || "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attendeeChip?.value]);
  useEffect(() => {
    setOrganizerInput(fromChip?.value || "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromChip?.value]);
  useEffect(() => {
    const range = whenChip ? parseCustomDateRangeValue(whenChip.value) : null;
    setCustomFrom(range?.from || "");
    setCustomTo(range?.to || "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [whenChip?.value]);

  return {
    attendeeInput,
    setAttendeeInput,
    organizerInput,
    setOrganizerInput,
    activeCustomRange,
    customFrom,
    setCustomFrom,
    customTo,
    setCustomTo,
  };
}
