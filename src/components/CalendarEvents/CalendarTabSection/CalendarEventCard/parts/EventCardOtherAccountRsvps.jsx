import { UPDATE_EVENT } from "../../../../../store/actions";
import RsvpOverlay from "../RsvpOverlay";
import EventCardRsvpPrompt from "./EventCardRsvpPrompt";
import useEventCardRsvp from "./useEventCardRsvp";

const sameAccount = (a, b) =>
  a.provider === b.provider && (a.accountId || "default") === (b.accountId || "default");

export const selfEmail = (attendees = []) =>
  attendees.find((attendee) => attendee.self)?.email || "";

// One more connected account invited to the same meeting (an entry of the
// card's `otherCopies`, see crossAccountDuplicates.js): its own RSVP row,
// answering through that account. The reply lands on the shown event, so
// the guest list and the copy update together.
const OtherAccountRsvp = ({ event, copy, ...rsvpContext }) => {
  const email = selfEmail(copy.attendees).toLowerCase();
  const rsvp = useEventCardRsvp({
    ...rsvpContext,
    event: copy,
    attendees: copy.attendees || [],
    onRespond: (updatedCopy) => {
      const answer = (updatedCopy.attendees || []).find((attendee) => attendee.self)?.responseStatus;
      rsvpContext.dispatch({
        type: UPDATE_EVENT,
        payload: {
          ...event,
          attendees: (event.attendees || []).map((attendee) =>
            answer && attendee.email?.toLowerCase() === email
              ? { ...attendee, responseStatus: answer }
              : attendee,
          ),
          otherCopies: event.otherCopies.map((other) =>
            sameAccount(other, copy) ? { ...other, ...updatedCopy } : other,
          ),
        },
      });
    },
  });

  if (!rsvp.isAttendee) return null;

  return (
    <>
      <EventCardRsvpPrompt
        hasResponded={rsvp.hasResponded}
        rsvpRowTheme={rsvp.rsvpRowTheme}
        rsvpStatusLabel={rsvp.rsvpStatusLabel}
        rsvpStatusDescription={rsvp.rsvpStatusDescription}
        accountLabel={selfEmail(copy.attendees)}
        onOpen={() => rsvp.setIsRsvpOverlayOpen(true)}
      />
      <RsvpOverlay
        isOpen={rsvp.isRsvpOverlayOpen}
        setIsOpen={rsvp.setIsRsvpOverlayOpen}
        isRecurringEvent={rsvp.isRecurringEvent}
        currentResponseStatus={rsvp.userResponseStatus}
        isSaving={rsvp.isRsvpLoading}
        onSave={rsvp.handleRsvpSave}
      />
    </>
  );
};

// Copies the other accounts can answer from — Zoom invitees aren't RSVPs.
export const answerableCopies = (event) =>
  (event.otherCopies || []).filter(
    (copy) => copy.provider !== "zoom" && selfEmail(copy.attendees),
  );

const EventCardOtherAccountRsvps = ({ event, ...rsvpContext }) =>
  answerableCopies(event).map((copy) => (
    <OtherAccountRsvp
      key={`${copy.provider}:${copy.accountId || "default"}`}
      event={event}
      copy={copy}
      {...rsvpContext}
    />
  ));

export default EventCardOtherAccountRsvps;
