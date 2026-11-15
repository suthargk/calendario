import { useEffect, useState } from "react";

import { UPDATE_EVENT } from "../../../../../store/actions";
import { respondToEvent } from "../../../../../store/services";
import { fetchEventsAPI } from "../../../../../store/services/utils";
import { useTranslation } from "../../../../../i18n";
import { RSVP_ROW_THEME } from "../rsvpConfig";

// The signed-in user's own RSVP state for this event/series, and the save
// flow that patches it — optimistic while the request is in flight, reset
// once the server-confirmed status catches up (or the request fails).
// `onRespond(updatedEvent)` replaces the default UPDATE_EVENT for a one-off
// reply — another account's copy isn't in the list on its own.
export default function useEventCardRsvp({
  event,
  attendees,
  currentYear,
  currentMonth,
  setIsEventSectionLoading,
  dispatch,
  onRespond,
}) {
  const { t } = useTranslation();
  const [isRsvpLoading, setIsRsvpLoading] = useState(false);
  const [optimisticResponse, setOptimisticResponse] = useState(null);
  const [isRsvpOverlayOpen, setIsRsvpOverlayOpen] = useState(false);

  // Google's events.list (singleEvents=true) and Graph's calendarView both
  // expand recurring series into per-occurrence items carrying a
  // `recurringEventId` pointing at the series. RSVPing on that id (instead
  // of the occurrence's own id) applies the response to the whole series.
  const isRecurringEvent = Boolean(event.recurringEventId);

  // Zoom's `attendees` are really `settings.meeting_invitees` — an access
  // list, not a real RSVP — so the signed-in host showing up in it (they
  // usually do) must never trigger the "respond to invitation" prompt:
  // there's nothing to actually respond to (see the provider === "zoom"
  // guard on respondToEvent in eventMutations.js).
  const isAttendee =
    event.provider !== "zoom" && attendees.some((attendee) => attendee.self);
  const serverResponseStatus = attendees.find(
    (attendee) => attendee.self,
  )?.responseStatus;
  const userResponseStatus = optimisticResponse ?? serverResponseStatus;
  const hasResponded =
    userResponseStatus === "accepted" ||
    userResponseStatus === "tentative" ||
    userResponseStatus === "declined";

  useEffect(() => {
    if (optimisticResponse && serverResponseStatus === optimisticResponse) {
      setOptimisticResponse(null);
    }
  }, [optimisticResponse, serverResponseStatus]);

  const handleRsvpSave = async (responseStatus, scope) => {
    if (isRsvpLoading) return;

    const isSeriesScope = scope === "all_events";

    setIsRsvpLoading(true);
    setOptimisticResponse(responseStatus);
    try {
      const res = await respondToEvent({
        eventId: isSeriesScope ? event.recurringEventId : event.id,
        calendarId: event.calendarId,
        attendees,
        responseStatus,
        provider: event.provider || "google",
        accountId: event.accountId,
      });

      if (isSeriesScope) {
        // The response above targets the series master, whose id differs
        // from this occurrence's — dispatching it as an UPDATE_EVENT would
        // either miss the displayed card or insert a spurious duplicate.
        // Refetch instead so every visible occurrence in this series picks
        // up the new response.
        fetchEventsAPI(currentYear, currentMonth, setIsEventSectionLoading);
      } else {
        const updatedEvent = { ...res.data, calendarId: event.calendarId, accountId: event.accountId };
        if (onRespond) onRespond(updatedEvent);
        else dispatch({ type: UPDATE_EVENT, payload: updatedEvent });
      }

      setIsRsvpOverlayOpen(false);
    } catch (err) {
      console.log(err);
      setOptimisticResponse(null);
    } finally {
      setIsRsvpLoading(false);
    }
  };

  const rsvpRowTheme =
    RSVP_ROW_THEME[hasResponded ? userResponseStatus : "unresponded"];
  const rsvpStatusLabel =
    userResponseStatus === "accepted"
      ? t("rsvpGoingLabel")
      : userResponseStatus === "tentative"
        ? t("rsvpMaybe")
        : t("rsvpNotGoingLabel");
  const rsvpStatusDescription =
    userResponseStatus === "accepted"
      ? t("rsvpGoingDescription")
      : userResponseStatus === "tentative"
        ? t("rsvpMaybeDescription")
        : t("rsvpNotGoingDescription");

  return {
    isRsvpLoading,
    isRsvpOverlayOpen,
    setIsRsvpOverlayOpen,
    isRecurringEvent,
    isAttendee,
    userResponseStatus,
    hasResponded,
    handleRsvpSave,
    rsvpRowTheme,
    rsvpStatusLabel,
    rsvpStatusDescription,
  };
}
