import { setSingleChip } from "./filterPanelConstants";

// Type/People-tab chip actions: event type, recurring, the awaiting-
// responses switch, platform, and location.
export default function useMeetingActions({ query, onQueryChange, chipState }) {
  const { hasChip, recurringChip, awaitingChip, platformChip, locationChip } = chipState;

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
    toggleAwaitingResponses,
    applyPlatform,
    applyLocation,
  };
}
