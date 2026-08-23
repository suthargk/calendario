import { buildCustomDateRangeValue } from "../searchUtils";
import { setSingleChip } from "./filterPanelConstants";

// Date/time-related chip actions: the Time tab's date range, time-of-day,
// duration, and custom range controls (also reused by the Status tab's
// Past events row, which shares the when: field).
export default function useDateActions({ query, onQueryChange, chipState, localInputs }) {
  const { whenChip, timeChip, durationChip } = chipState;
  const { customFrom, customTo } = localInputs;

  const applyWhen = (id) => {
    onQueryChange(
      setSingleChip(query, "when", whenChip?.value === id ? "" : id, whenChip ? [whenChip] : []),
    );
  };

  const applyTimeOfDay = (id) => {
    onQueryChange(
      setSingleChip(query, "time", timeChip?.value === id ? "" : id, timeChip ? [timeChip] : []),
    );
  };

  // "Any time" is the implicit default (no time: chip at all) rather than a
  // value of its own — shown as its own button so clearing the filter is as
  // discoverable as picking one, instead of relying on re-clicking whichever
  // bucket is already active.
  const clearTimeOfDay = () => {
    if (!timeChip) return;
    onQueryChange(setSingleChip(query, "time", "", [timeChip]));
  };

  const applyDuration = (id) => {
    onQueryChange(
      setSingleChip(
        query,
        "duration",
        durationChip?.value === id ? "" : id,
        durationChip ? [durationChip] : [],
      ),
    );
  };

  // Shares the `when:` field with the Date range/Past events preset buttons
  // — applying a custom range clears whichever preset (if any) was active,
  // and vice versa, since only one date range can drive a search.
  const applyCustomRange = () => {
    if (!customFrom || !customTo) return;
    onQueryChange(
      setSingleChip(
        query,
        "when",
        buildCustomDateRangeValue(customFrom, customTo),
        whenChip ? [whenChip] : [],
      ),
    );
  };

  const clearCustomRange = () => {
    onQueryChange(setSingleChip(query, "when", "", whenChip ? [whenChip] : []));
  };

  return { applyWhen, applyTimeOfDay, clearTimeOfDay, applyDuration, applyCustomRange, clearCustomRange };
}
