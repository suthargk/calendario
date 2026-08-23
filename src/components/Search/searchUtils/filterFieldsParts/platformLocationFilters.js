import { hasMeetingLink, isGoogleMeetLink, isTeamsLink, isZoomLink } from "./propertyFilters";

// `platform:` operator values — reuses the same link detection PROPERTY_
// KEYWORDS/HAS_OPERATOR_VALUES already rely on, but checks `location` and
// `description` too (not just `hangoutLink`) since a platform not natively
// integrated with either provider (i.e. not Meet or Teams) only ever shows
// up as a plain pasted URL in one of those free-text fields, never in the
// structured field.
const textFieldsForLinkDetection = (event) => [
  event.hangoutLink,
  event.location,
  event.description,
];

export const PLATFORM_TESTS = {
  "google-meet": (event) => textFieldsForLinkDetection(event).some(isGoogleMeetLink),
  teams: (event) => textFieldsForLinkDetection(event).some(isTeamsLink),
  zoom: (event) => textFieldsForLinkDetection(event).some(isZoomLink),
};

export const VIDEO_PLATFORM_FILTER_OPTIONS = [
  { id: "google-meet", labelKey: "platformGoogleMeet" },
  { id: "teams", labelKey: "platformTeams" },
  { id: "zoom", labelKey: "platformZoom" },
];

// `location:` operator values. A location that's itself a bare URL (rather
// than a street address/room name) reads as virtual too, alongside the
// structured conferencing-link detection above — e.g. an event whose
// location field is just a Zoom/other third-party link pasted in as plain
// text, which isn't natively recognized as a specific platform the way
// Meet/Teams are, but is still clearly virtual rather than physical.
const isVirtualLocationText = (text) =>
  typeof text === "string" && /^https?:\/\//i.test(text.trim());

const hasVirtualPlatform = (event) =>
  hasMeetingLink(event) ||
  PLATFORM_TESTS["google-meet"](event) ||
  PLATFORM_TESTS.teams(event) ||
  PLATFORM_TESTS.zoom(event) ||
  isVirtualLocationText(event.location);

export const LOCATION_TESTS = {
  physical: (event) => Boolean(event.location?.trim()) && !hasVirtualPlatform(event),
  virtual: hasVirtualPlatform,
  none: (event) => !event.location?.trim() && !hasVirtualPlatform(event),
};

export const LOCATION_FILTER_OPTIONS = [
  { id: "physical", labelKey: "locationPhysical" },
  { id: "virtual", labelKey: "locationVirtual" },
  { id: "none", labelKey: "locationNone" },
];
