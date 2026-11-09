import { parseSearchQuery } from "../searchUtils";
import { setSingleChip } from "./filterPanelConstants";
import { joinPeople } from "./people";

// People/Type-tab chip actions: the "With" people, the organizer text filter,
// size, external attendees, RSVP/event status, description/filetype, and
// the panel-wide "clear all" action.
export default function usePeopleStatusMoreActions({
  query,
  onQueryChange,
  onClearCalendars,
  chipState,
  localInputs,
}) {
  const {
    organizerChip,
    attendeeChips,
    fromChip,
    fromChips,
    sizeChip,
    externalChip,
    rsvpChip,
    statusChip,
    descriptionChip,
    filetypeChip,
    cancelledChip,
    declinedChip,
  } = chipState;
  const { organizerInput } = localInputs;

  const applyOrganizer = (id) => {
    onQueryChange(
      setSingleChip(
        query,
        "organizer",
        organizerChip?.value === id ? "" : id,
        organizerChip ? [organizerChip] : [],
      ),
    );
  };

  // The "With" field's people, all of whom must be on the event.
  const setWithPeople = (names) => {
    onQueryChange(setSingleChip(query, "attendee", joinPeople(names), attendeeChips));
  };

  const commitOrganizer = () => {
    const value = organizerInput.trim();
    if (value === (fromChip?.value || "")) return;
    onQueryChange(setSingleChip(query, "from", value, fromChips));
  };

  const applySize = (id) => {
    onQueryChange(
      setSingleChip(query, "size", sizeChip?.value === id ? "" : id, sizeChip ? [sizeChip] : []),
    );
  };

  const toggleExternalAttendees = () => {
    onQueryChange(
      setSingleChip(
        query,
        "external",
        externalChip ? "" : "true",
        externalChip ? [externalChip] : [],
      ),
    );
  };

  const applyRsvpStatus = (id) => {
    onQueryChange(
      setSingleChip(query, "rsvp", rsvpChip?.value === id ? "" : id, rsvpChip ? [rsvpChip] : []),
    );
  };

  const applyEventStatus = (id) => {
    onQueryChange(
      setSingleChip(
        query,
        "status",
        statusChip?.value === id ? "" : id,
        statusChip ? [statusChip] : [],
      ),
    );
  };

  const applyDescription = (id) => {
    onQueryChange(
      setSingleChip(
        query,
        "description",
        descriptionChip?.value === id ? "" : id,
        descriptionChip ? [descriptionChip] : [],
      ),
    );
  };

  const applyFiletype = (id) => {
    onQueryChange(
      setSingleChip(
        query,
        "filetype",
        filetypeChip?.value === id ? "" : id,
        filetypeChip ? [filetypeChip] : [],
      ),
    );
  };

  // The Calendars tab's switches. Cancelled events are hidden unless the
  // chip is there; declined ones are shown unless it is.
  const toggleShowCancelled = () => {
    onQueryChange(
      setSingleChip(query, "cancelled", cancelledChip ? "" : "include", cancelledChip ? [cancelledChip] : []),
    );
  };
  const toggleShowDeclined = () => {
    onQueryChange(
      setSingleChip(query, "declined", declinedChip ? "" : "hide", declinedChip ? [declinedChip] : []),
    );
  };

  const handleClearFilters = () => {
    const { text } = parseSearchQuery(query);
    onQueryChange(text);
    onClearCalendars();
  };

  return {
    applyOrganizer,
    setWithPeople,
    commitOrganizer,
    applySize,
    toggleExternalAttendees,
    applyRsvpStatus,
    applyEventStatus,
    applyDescription,
    applyFiletype,
    toggleShowCancelled,
    toggleShowDeclined,
    handleClearFilters,
  };
}
