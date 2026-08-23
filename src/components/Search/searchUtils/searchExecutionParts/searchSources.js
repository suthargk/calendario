// The calendars a search is about to run against — computed up front (before
// any request resolves) so the progress UI can render every row immediately
// in a "searching" state, then fill in as searchProviderEvents' onCalendarProgress
// callback reports each one done. Mirrors the same enabled-ids-with-fallback
// logic services/index.js's getEnabledCalendarIds and services/outlook.js's
// getEnabledOutlookCalendarIds use server-side, so the rows shown here match
// the calendars actually queried.
export const buildSearchSources = ({
  isGoogleSignedIn,
  googleCalendarList,
  googleEnabledIds,
  isOutlookSignedIn,
  outlookCalendarList,
  outlookEnabledIds,
  isZoomSignedIn,
}) => {
  const sources = [];

  if (isGoogleSignedIn) {
    (googleEnabledIds.length ? googleEnabledIds : ["primary"]).forEach((calendarId) => {
      sources.push({
        key: `google-${calendarId}`,
        provider: "google",
        calendarId,
        calendar:
          googleCalendarList.find((cal) => cal.id === calendarId) ||
          googleCalendarList.find((cal) => cal.primary) ||
          null,
        status: "pending",
        count: 0,
      });
    });
  }

  if (isOutlookSignedIn) {
    (outlookEnabledIds.length ? outlookEnabledIds : [null]).forEach((calendarId) => {
      sources.push({
        key: `outlook-${calendarId ?? "default"}`,
        provider: "outlook",
        calendarId,
        calendar:
          outlookCalendarList.find((cal) => cal.id === calendarId) ||
          outlookCalendarList.find((cal) => cal.primary) ||
          null,
        status: "pending",
        count: 0,
      });
    });
  }

  // Zoom has no calendar list of its own (see fetchZoomEventsForRange /
  // searchZoomEvents in store/services/zoom.js) — every meeting belongs
  // directly to the signed-in user, reported under the single synthetic
  // "zoom" calendarId those always use, so there's exactly one source row
  // rather than one per calendar.
  if (isZoomSignedIn) {
    sources.push({
      key: "zoom-zoom",
      provider: "zoom",
      calendarId: "zoom",
      calendar: null,
      status: "pending",
      count: 0,
    });
  }

  return sources;
};

// The same key scheme buildSearchSources uses, applied to a single
// onCalendarProgress event — lets the search UI find which source row a
// progress update belongs to.
export const searchSourceKey = (provider, calendarId) => {
  if (provider === "outlook") return `outlook-${calendarId ?? "default"}`;
  if (provider === "zoom") return "zoom-zoom";
  return `google-${calendarId}`;
};
