import { getSelfAttendee } from "./rsvpStatusFilters";

// `awaiting:true` — events the signed-in user organized where at least one
// other attendee hasn't replied yet. isOrganizedByMe relies on
// organizer.self, which (like attendee.self) both providers set.
const isOrganizedByMe = (event) => Boolean(event.organizer?.self);

export const hasAttendeesAwaitingResponse = (event) =>
  isOrganizedByMe(event) &&
  (event.attendees || []).some(
    (attendee) =>
      !attendee.self && (attendee.responseStatus === "needsAction" || !attendee.responseStatus)
  );

// `organizer:` operator values — reuses isOrganizedByMe above.
export const ORGANIZER_TESTS = {
  me: isOrganizedByMe,
  others: (event) => !isOrganizedByMe(event),
};

export const ORGANIZER_FILTER_OPTIONS = [
  { id: "me", labelKey: "organizedByMe" },
  { id: "others", labelKey: "invitedByOthers" },
];

// `external:true` — at least one other attendee's email domain differs from
// the signed-in user's own. There's no separately-stored "my email" to read
// here (searchUtils has no store/profile access) — instead it's derived
// per event from whichever of organizer.email (when self-organized) or the
// self attendee's own email is available on *that* event, which every
// event the user can see one of already carries.
const getMyEmailForEvent = (event) =>
  (isOrganizedByMe(event) ? event.organizer?.email : null) || getSelfAttendee(event)?.email || null;

const emailDomain = (email) => email?.split("@")[1]?.toLowerCase() || null;

export const hasExternalAttendees = (event) => {
  const myDomain = emailDomain(getMyEmailForEvent(event));
  if (!myDomain) return false;

  return (event.attendees || []).some((attendee) => {
    if (attendee.self) return false;
    const domain = emailDomain(attendee.email);
    return domain && domain !== myDomain;
  });
};
