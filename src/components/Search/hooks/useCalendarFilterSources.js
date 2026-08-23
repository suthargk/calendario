import { useMemo, useState } from "react";

import { buildSearchSources } from "../searchUtils";

// Every calendar FilterPanel can offer a checkbox for, independent of
// whether a search is currently running, plus which of them the user has
// narrowed the results down to. null means "every calendar" (the default,
// unfiltered state) — narrowed to an explicit Set of searchSourceKey values
// only once the user unchecks at least one calendar in FilterPanel.
// Collapsed back to null once every calendar is checked again, so "all
// boxes checked" and "no filter applied" stay the same state.
export default function useCalendarFilterSources({
  isGoogleSignedIn,
  googleCalendarList,
  googleCalendarEnabledIds,
  isOutlookSignedIn,
  outlookCalendarList,
  outlookCalendarEnabledIds,
  isZoomSignedIn,
}) {
  const [selectedCalendarKeys, setSelectedCalendarKeys] = useState(null);

  const filterableSources = useMemo(
    () =>
      buildSearchSources({
        isGoogleSignedIn,
        googleCalendarList,
        googleEnabledIds: googleCalendarEnabledIds,
        isOutlookSignedIn,
        outlookCalendarList,
        outlookEnabledIds: outlookCalendarEnabledIds,
        isZoomSignedIn,
      }),
    [
      isGoogleSignedIn,
      googleCalendarList,
      googleCalendarEnabledIds,
      isOutlookSignedIn,
      outlookCalendarList,
      outlookCalendarEnabledIds,
      isZoomSignedIn,
    ],
  );

  // Unchecking a calendar for the first time narrows selectedCalendarKeys
  // from "all" (null) down to every other known calendar; re-checking the
  // last excluded one collapses it straight back to null rather than
  // leaving an explicit set that happens to contain everything.
  const handleToggleCalendarKey = (key) => {
    setSelectedCalendarKeys((prev) => {
      const allKeys = filterableSources.map((source) => source.key);
      const base = prev === null ? new Set(allKeys) : new Set(prev);
      if (base.has(key)) {
        base.delete(key);
      } else {
        base.add(key);
      }
      return base.size === allKeys.length ? null : base;
    });
  };

  return {
    selectedCalendarKeys,
    setSelectedCalendarKeys,
    filterableSources,
    handleToggleCalendarKey,
  };
}
