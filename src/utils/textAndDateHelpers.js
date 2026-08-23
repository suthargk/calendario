import dayjs from 'dayjs';

// The `= ""` default only covers a missing/undefined argument — an
// explicit `null` (e.g. an organizer with no display name and no email)
// skips it and reaches `.length` directly, so that's guarded separately.
export const truncateText = (text = "", maxLength = 30) => {
  const value = text ?? "";
  return value.length > maxLength ? value.slice(0, maxLength) + "..." : value;
};

export const getISOReplaceMilliSeconds = (date) => {
  return date.toISOString().replace(".000", "").replace(/[-:]/g, "");
};

export const getEventSortByTime = (eventList, isSortByAsc) => {
  return eventList.sort((a, b) => {
    // Compare actual chronological instants (dayjs resolves each event's own
    // UTC offset), not raw time-of-day strings — Google keeps a local offset
    // (+HH:MM) while Outlook events are normalized to UTC (Z), so string
    // comparison mixes incomparable bases once multiple calendars/providers
    // are combined.
    // Fall back to the date-only field so all-day events (no dateTime) sort
    // at local midnight, ahead of the day's timed events.
    const diff =
      dayjs(a.start.dateTime || a.start.date).valueOf() -
      dayjs(b.start.dateTime || b.start.date).valueOf();
    return isSortByAsc ? diff : -diff;
  });
};
