import { parseSearchQuery } from "../searchUtils";
import { setSingleChip } from "./filterPanelConstants";

// People/Status/More-tab chip actions: organizer/attendee text filters,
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
    attendeeChip,
    attendeeChips,
    fromChip,
    fromChips,
    sizeChip,
    externalChip,
    rsvpChip,
    statusChip,
    descriptionChip,
    filetypeChip,
  } = chipState;
  const { attendeeInput, organizerInput } = localInputs;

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

  const commitAttendee = () => {
    const value = attendeeInput.trim();
    if (value === (attendeeChip?.value || "")) return;
    onQueryChange(setSingleChip(query, "attendee", value, attendeeChips));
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

  const handleClearFilters = () => {
    const { text } = parseSearchQuery(query);
    onQueryChange(text);
    onClearCalendars();
  };

  return {
    applyOrganizer,
    commitAttendee,
    commitOrganizer,
    applySize,
    toggleExternalAttendees,
    applyRsvpStatus,
    applyEventStatus,
    applyDescription,
    applyFiletype,
    handleClearFilters,
  };
}
