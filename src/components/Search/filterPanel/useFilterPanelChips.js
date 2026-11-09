import { useMemo } from "react";

import { parseSearchQuery } from "../searchUtils";

// Every operator chip this panel cares about, pulled out of the query by
// field. A field this panel drives only ever carries one active chip (see
// setSingleChip), except attendee/from which can theoretically repeat if
// hand-typed — attendeeChip/fromChip below is just the first of those.
export default function useFilterPanelChips(query) {
  const { chips } = useMemo(() => parseSearchQuery(query), [query]);

  const whenChip = chips.find((chip) => chip.field === "when");
  const hasChip = chips.find((chip) => chip.field === "has");
  const timeChip = chips.find((chip) => chip.field === "time");
  const durationChip = chips.find((chip) => chip.field === "duration");
  const rsvpChip = chips.find((chip) => chip.field === "rsvp");
  const statusChip = chips.find((chip) => chip.field === "status");
  const awaitingChip = chips.find((chip) => chip.field === "awaiting");
  const recurringChip = chips.find((chip) => chip.field === "recurring");
  const sizeChip = chips.find((chip) => chip.field === "size");
  const platformChip = chips.find((chip) => chip.field === "platform");
  const locationChip = chips.find((chip) => chip.field === "location");
  const conflictsChip = chips.find((chip) => chip.field === "conflicts");
  const organizerChip = chips.find((chip) => chip.field === "organizer");
  const externalChip = chips.find((chip) => chip.field === "external");
  const descriptionChip = chips.find((chip) => chip.field === "description");
  const filetypeChip = chips.find((chip) => chip.field === "filetype");
  const cancelledChip = chips.find((chip) => chip.field === "cancelled");
  const declinedChip = chips.find((chip) => chip.field === "declined");

  const attendeeChips = chips.filter(
    (chip) => chip.field === "attendee" || chip.field === "attendees",
  );
  const fromChips = chips.filter((chip) => chip.field === "from");
  const attendeeChip = attendeeChips[0];
  const fromChip = fromChips[0];

  return {
    chips,
    whenChip,
    hasChip,
    timeChip,
    durationChip,
    rsvpChip,
    statusChip,
    awaitingChip,
    recurringChip,
    sizeChip,
    platformChip,
    locationChip,
    conflictsChip,
    organizerChip,
    externalChip,
    descriptionChip,
    filetypeChip,
    cancelledChip,
    declinedChip,
    attendeeChips,
    fromChips,
    attendeeChip,
    fromChip,
  };
}
