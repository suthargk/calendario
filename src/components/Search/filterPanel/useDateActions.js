import { buildCustomDateRangeValue } from "../searchUtils";
import { setSingleChip } from "./filterPanelConstants";

// The values of a "pick any" chip ("time:\"morning,evening\""), as a list.
export const chipValues = (chip) =>
  chip ? chip.value.split(",").map((value) => value.trim()).filter(Boolean) : [];

// The When tab's chip actions: the date (one at a time — the segmented
// presets, the extra range pills, and a custom range all share the when:
// field), time of day and length (any number of buckets each), and the
// conflicts switch.
export default function useDateActions({ query, onQueryChange, chipState, localInputs }) {
  const { whenChip, timeChip, durationChip, conflictsChip } = chipState;
  const { customFrom, customTo } = localInputs;
  const whenChips = whenChip ? [whenChip] : [];

  // The segmented control: picks exactly this date ("" for Any), never
  // toggles off on a second click.
  const setWhen = (id) => {
    onQueryChange(setSingleChip(query, "when", id || "", whenChips));
  };

  // The range pills: clicking the active one turns it back off.
  const applyWhen = (id) => {
    onQueryChange(setSingleChip(query, "when", whenChip?.value === id ? "" : id, whenChips));
  };

  const toggleInChip = (field, chip, id) => {
    const values = chipValues(chip);
    const next = values.includes(id)
      ? values.filter((value) => value !== id)
      : [...values, id];
    onQueryChange(setSingleChip(query, field, next.join(","), chip ? [chip] : []));
  };

  const toggleTimeOfDay = (id) => toggleInChip("time", timeChip, id);
  const toggleDuration = (id) => toggleInChip("duration", durationChip, id);

  const toggleConflicts = () => {
    onQueryChange(
      setSingleChip(query, "conflicts", conflictsChip ? "" : "true", conflictsChip ? [conflictsChip] : []),
    );
  };

  // Replaces whichever date was active, same as the presets.
  const applyCustomRange = () => {
    if (!customFrom || !customTo) return;
    onQueryChange(
      setSingleChip(query, "when", buildCustomDateRangeValue(customFrom, customTo), whenChips),
    );
  };

  const clearCustomRange = () => {
    onQueryChange(setSingleChip(query, "when", "", whenChips));
  };

  return {
    setWhen,
    applyWhen,
    toggleTimeOfDay,
    toggleDuration,
    toggleConflicts,
    applyCustomRange,
    clearCustomRange,
  };
}
