import { useEffect, useState } from "react";

import { REVIEW_TAB_THRESHOLD, REVIEW_VISIBLE_ROW_COUNT } from "./filterPanelConstants";
import {
  buildAttendeeRow,
  buildCalendarsRow,
  buildDescriptionRow,
  buildExternalRow,
  buildFiletypeRow,
  buildFromRow,
  buildOrganizerRow,
  buildRsvpRow,
  buildSizeRow,
  buildStatusRow,
} from "./reviewRowBuildersOther";
import {
  buildAwaitingRow,
  buildConflictsRow,
  buildDurationRow,
  buildHasRow,
  buildLocationRow,
  buildPlatformRow,
  buildRecurringRow,
  buildTimeOfDayRow,
  buildWhenRow,
} from "./reviewRowBuildersTimeMeeting";

// One row per active filter, in the same Time → Meeting → People → Status
// → More order as the tabs themselves. This doubles as both the Review
// tab's content (shown once there are more than REVIEW_TAB_THRESHOLD active
// filters) and the authoritative "how many filters are active" count.
export default function useReviewRows({
  chipState,
  selectedCalendarKeys,
  activeTab,
  setActiveTab,
  t,
}) {
  const [reviewExpanded, setReviewExpanded] = useState(false);

  const reviewRows = [
    buildWhenRow(chipState.whenChip, t),
    buildTimeOfDayRow(chipState.timeChip, t),
    buildDurationRow(chipState.durationChip, t),
    buildPlatformRow(chipState.platformChip, t),
    buildLocationRow(chipState.locationChip, t),
    buildHasRow(chipState.hasChip, t),
    buildRecurringRow(chipState.recurringChip, t),
    buildConflictsRow(chipState.conflictsChip, t),
    buildAwaitingRow(chipState.awaitingChip, t),
    buildOrganizerRow(chipState.organizerChip, t),
    buildAttendeeRow(chipState.attendeeChip, t),
    buildFromRow(chipState.fromChip, t),
    buildSizeRow(chipState.sizeChip, t),
    buildExternalRow(chipState.externalChip, t),
    buildRsvpRow(chipState.rsvpChip, t),
    buildStatusRow(chipState.statusChip, t),
    buildDescriptionRow(chipState.descriptionChip, t),
    buildFiletypeRow(chipState.filetypeChip, t),
    buildCalendarsRow(selectedCalendarKeys, t),
  ].filter(Boolean);

  const hasActiveFilters = reviewRows.length > 0;
  const showReviewTab = reviewRows.length > REVIEW_TAB_THRESHOLD;
  const visibleReviewRows = reviewExpanded
    ? reviewRows
    : reviewRows.slice(0, REVIEW_VISIBLE_ROW_COUNT);
  const hiddenReviewRowCount = reviewRows.length - visibleReviewRows.length;

  // The Review tab can disappear mid-session (e.g. its own Reset button
  // clears everything below the threshold) — bounce back to Time rather
  // than leaving activeTab pointing at a tab button that's no longer
  // rendered.
  useEffect(() => {
    if (activeTab === "review" && !showReviewTab) {
      setActiveTab("time");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, showReviewTab]);

  return {
    reviewRows,
    reviewExpanded,
    setReviewExpanded,
    hasActiveFilters,
    showReviewTab,
    visibleReviewRows,
    hiddenReviewRowCount,
  };
}
