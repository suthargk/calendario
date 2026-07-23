const GOOGLE_MEET_URL_REGEX = /https:\/\/meet\.google\.com\/[\w-]+/i;

// Unlike Meet's URL, a Teams join link's query string (`?context=...`) is
// often required to actually join (guest/anonymous join in particular), so
// this has to keep capturing through `?`/`&`/`=` and percent-escapes rather
// than stopping at the first non-word character — only whitespace and
// HTML/quote delimiters end the match.
const TEAMS_MEETING_URL_REGEX =
  /https:\/\/teams\.(?:microsoft\.com\/l\/meetup-join|live\.com\/meet)\/[^\s"'<>]+/i;

// Zoom join links carry the meeting id/password in the path and query string
// (`/j/<id>?pwd=...`), on either the bare `zoom.us` host or a vanity/region
// subdomain (`us02web.zoom.us`, a company's own `acme.zoom.us`, ...) — keep
// capturing through those the same way the Teams regex does, rather than
// stopping at the first non-word character.
const ZOOM_MEETING_URL_REGEX = /https:\/\/(?:[\w-]+\.)?zoom\.us\/j\/[^\s"'<>]+/i;

const firstMatch = (texts, regex) => {
  for (const text of texts) {
    const match = text?.match(regex);
    if (match) return match[0];
  }
  return undefined;
};

// A Google Meet invite that lands on an Outlook event has no structured
// field of its own — Graph's `onlineMeeting` only ever gets populated for
// Teams/Skype — so it has to be recovered from wherever the sender
// happened to put it: the location text or the event body.
export const extractGoogleMeetLink = (texts) => firstMatch(texts, GOOGLE_MEET_URL_REGEX);

// Same problem in reverse: a Teams invite that lands on a Google Calendar
// event has no `conferenceData` entry of its own — Google's API only
// populates that for its own Meet integration — so it's recovered from the
// event's location or description text instead.
export const extractTeamsMeetingLink = (texts) => firstMatch(texts, TEAMS_MEETING_URL_REGEX);

// Neither Google nor Outlook has any native integration with Zoom, so a Zoom
// invite pasted into either provider's event never gets a structured field —
// it's always recovered from location/description text.
export const extractZoomMeetingLink = (texts) => firstMatch(texts, ZOOM_MEETING_URL_REGEX);
