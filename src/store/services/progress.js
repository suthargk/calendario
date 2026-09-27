// Combines multiple independent per-calendar progress callbacks (e.g. an
// occurrence-expanding half and a masters half of the same provider search,
// both run against the same set of calendars) into one "this calendar is
// fully done" signal, firing once every part for a given calendarId has
// reported in. Shared by services/index.js (Google) and services/outlook.js
// so a search UI consumer only ever sees one event per real calendar,
// regardless of how many requests that provider fans a search out into.
export const mergeCalendarProgress = (onCalendarProgress, partsExpected) => {
  if (!onCalendarProgress) return undefined;
  const pending = new Map();

  return ({ provider, accountId, calendarId, items = [], error = false }) => {
    const key = `${provider}-${accountId}-${calendarId}`;
    const entry = pending.get(key) || { partsSeen: 0, items: [], error: false };
    entry.partsSeen += 1;
    entry.items = entry.items.concat(items);
    entry.error = entry.error || error;
    pending.set(key, entry);

    if (entry.partsSeen >= partsExpected) {
      onCalendarProgress({ provider, accountId, calendarId, items: entry.items, error: entry.error });
    }
  };
};
