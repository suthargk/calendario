import { accountKey, getAccountEnabledCalendarIds } from "../../../../store/selectors";

// The calendars a search is about to run against — computed up front (before
// any request resolves) so the progress UI can render every row immediately
// in a "searching" state, then fill in as searchProviderEvents' onCalendarProgress
// callback reports each one done. One row per enabled calendar of every
// connected account, using the same enabled-ids-with-fallback logic the
// fetch services use (getAccountEnabledCalendarIds), so the rows shown here
// match the calendars actually queried.
export const buildSearchSources = (accounts) =>
  accounts.flatMap((account) => {
    const base = {
      provider: account.provider,
      accountId: account.id,
      accountKey: accountKey(account.provider, account.id),
      email: account.profile?.email || "",
      status: "pending",
      count: 0,
    };

    // Zoom has no calendar list of its own (see fetchZoomEventsForRange /
    // searchZoomEvents in store/services/zoom.js) — every meeting belongs
    // directly to the signed-in user, reported under the single synthetic
    // "zoom" calendarId those always use, so there's exactly one source row
    // per Zoom account rather than one per calendar.
    if (account.provider === "zoom") {
      return [{ ...base, key: searchSourceKey("zoom", "zoom", account.id), calendarId: "zoom", calendar: null }];
    }

    return getAccountEnabledCalendarIds(account).map((calendarId) => ({
      ...base,
      key: searchSourceKey(account.provider, calendarId, account.id),
      calendarId,
      calendar:
        account.calendars.find((cal) => cal.id === calendarId) ||
        account.calendars.find((cal) => cal.primary) ||
        null,
    }));
  });

// The same key scheme buildSearchSources uses, applied to a single
// onCalendarProgress event — lets the search UI find which source row a
// progress update belongs to.
export const searchSourceKey = (provider, calendarId, accountId) =>
  `${accountKey(provider, accountId)}-${calendarId ?? "default"}`;
