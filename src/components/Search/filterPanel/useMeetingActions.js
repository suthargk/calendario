import { setSingleChip } from "./filterPanelConstants";

// Meeting-tab chip actions: event type, recurring, conflicts/awaiting
// toggles, platform, and location.
export default function useMeetingActions({ query, onQueryChange, chipState }) {
  const { hasChip, recurringChip, conflictsChip, awaitingChip, platformChip, locationChip } =
    chipState;

  const applyEventType = (id) => {
    onQueryChange(
      setSingleChip(query, "has", hasChip?.value === id ? "" : id, hasChip ? [hasChip] : []),
    );
  };

  const applyRecurring = (id) => {
    onQueryChange(
      setSingleChip(
        query,
        "recurring",
        recurringChip?.value === id ? "" : id,
        recurringChip ? [recurringChip] : [],
      ),
    );
  };

  const toggleConflicts = () => {
    onQueryChange(
      setSingleChip(
        query,
        "conflicts",
        conflictsChip ? "" : "true",
        conflictsChip ? [conflictsChip] : [],
      ),
    );
  };

  const toggleAwaitingResponses = () => {
    onQueryChange(
      setSingleChip(
        query,
        "awaiting",
        awaitingChip ? "" : "true",
        awaitingChip ? [awaitingChip] : [],
      ),
    );
  };

  const applyPlatform = (id) => {
    onQueryChange(
      setSingleChip(
        query,
        "platform",
        platformChip?.value === id ? "" : id,
        platformChip ? [platformChip] : [],
      ),
    );
  };

  const applyLocation = (id) => {
    onQueryChange(
      setSingleChip(
        query,
        "location",
        locationChip?.value === id ? "" : id,
        locationChip ? [locationChip] : [],
      ),
    );
  };

  return {
    applyEventType,
    applyRecurring,
    toggleConflicts,
    toggleAwaitingResponses,
    applyPlatform,
    applyLocation,
  };
}
