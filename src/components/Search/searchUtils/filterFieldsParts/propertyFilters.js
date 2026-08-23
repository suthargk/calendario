import dayjs from "dayjs";

import { DATE_RANGE_KEYWORDS } from "./dateRangeFilters";

export const isGoogleMeetLink = (url) => typeof url === "string" && /meet\.google\.com/i.test(url);
export const isTeamsLink = (url) => typeof url === "string" && /teams\.(?:microsoft|live)\.com/i.test(url);
export const isZoomLink = (url) => typeof url === "string" && /(?:^|\.)zoom\.us\//i.test(url);
export const hasMeetingLink = (event) =>
  isGoogleMeetLink(event.hangoutLink) || isTeamsLink(event.hangoutLink) || isZoomLink(event.hangoutLink);
export const isMeeting = (event) => Array.isArray(event.attendees) && event.attendees.length > 0;
// Google events carry an `attachments` array; Outlook only ever exposes a
// `hasAttachments` flag (the attachments themselves are a separate request).
export const hasAttachments = (event) =>
  (Array.isArray(event.attachments) && event.attachments.length > 0) ||
  event.hasAttachments === true;

const PROPERTY_KEYWORDS = {
  meeting: isMeeting,
  meetings: isMeeting,
  "google meet": (event) => isGoogleMeetLink(event.hangoutLink),
  "teams meet": (event) => isTeamsLink(event.hangoutLink),
  "teams meeting": (event) => isTeamsLink(event.hangoutLink),
  "microsoft teams": (event) => isTeamsLink(event.hangoutLink),
  zoom: (event) => isZoomLink(event.hangoutLink),
  "zoom meeting": (event) => isZoomLink(event.hangoutLink),
  attachment: hasAttachments,
  attachments: hasAttachments,
  "with links": hasMeetingLink,
  "meeting with links": hasMeetingLink,
  "meetings with links": hasMeetingLink,
};

// Returns the smart filter for an already-normalized (trimmed, lowercased)
// query, or null if it's just plain text to substring-match as usual.
export const getSmartFilter = (normalizedQuery) => {
  const dateRangeFn = DATE_RANGE_KEYWORDS[normalizedQuery];
  if (dateRangeFn) {
    const [from, to] = dateRangeFn(dayjs());
    return { kind: "dateRange", from, to };
  }

  const propertyTest = PROPERTY_KEYWORDS[normalizedQuery];
  if (propertyTest) {
    return { kind: "property", test: propertyTest };
  }

  return null;
};

// `has:` operator values — deliberately a distinct vocabulary from
// PROPERTY_KEYWORDS above: a bare "meeting" phrase (typed alone, matched by
// getSmartFilter) means "has attendees" for backward compatibility, but the
// `has:meeting` operator chip means "has a conferencing link" — the more
// intuitive reading of that syntax, and the one shown in the reference
// design. Both providers populate `hangoutLink` (natively or recovered from
// location/body text, see meetingLinks.js) identically, so this works the
// same for Google and Outlook events.
export const HAS_OPERATOR_VALUES = {
  meeting: hasMeetingLink,
  meetings: hasMeetingLink,
  attendee: isMeeting,
  attendees: isMeeting,
  attachment: hasAttachments,
  attachments: hasAttachments,
};

// `has:` operator values FilterPanel's event-type buttons drive — a subset
// of HAS_OPERATOR_VALUES' vocabulary (the aliases like "meetings"/
// "attachment" exist for typed queries, not needed as separate buttons).
export const EVENT_TYPE_FILTER_OPTIONS = [
  { id: "attendees", labelKey: "meetings" },
  { id: "meeting", labelKey: "hasVideoCall" },
  { id: "attachments", labelKey: "attachments" },
];
