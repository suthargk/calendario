import { useContext } from "react";

import { motion } from "framer-motion";
import { connect } from "react-redux";

import { AccentColorContext } from "../../../../App";
import useCalendarInfo from "../../../../hooks/useCalendarInfo";
import { truncateText } from "../../../../utils";
import { bgLinearGradientColor, borderColor, getEventLeftBorderColorClass, outlineColor } from "../../../../color";
import CalendarInfoSection from "./CalendarInfoSection";
import EventCardDetail from "./EventCardDetail";
import { eventMenuHandler } from "./EventCardDetail/parts/eventMenuRequest";
import EventCardCalendarAttendeesRow from "./parts/EventCardCalendarAttendeesRow";
import EventCardHeaderRow from "./parts/EventCardHeaderRow";
import EventCardOngoingBanner from "./parts/EventCardOngoingBanner";
import EventCardOtherAccountRsvps, { answerableCopies, selfEmail } from "./parts/EventCardOtherAccountRsvps";
import EventCardRsvpPrompt from "./parts/EventCardRsvpPrompt";
import { PopupHeader, SelectedEventFrame } from "./parts/PopupParts";
import useEventCardRsvp from "./parts/useEventCardRsvp";
import useEventCardTiming from "./parts/useEventCardTiming";
import RsvpOverlay from "./RsvpOverlay";

const CalendarEventCard = ({
  setIsEventSectionLoading,
  event,
  handleEventOpen,
  isOpen,
  isNextUpcoming,
  onEventDetailOverlayClose,
  // "popup" is the event shown on its own inside an overlay: no card frame or
  // chevron, plus whatever `extraSections` adds. `isGrouped`: other events
  // share its time (listed by the popup), so its own cards get framed as the
  // selected one.
  layout = "card",
  extraSections = null,
  isGrouped = false,
  currentYear,
  currentMonth,
  dispatch,
}) => {
  const { accentColor } = useContext(AccentColorContext);
  const {
    summary,
    hangoutLink = "",
    description = "",
    // A cancelled occurrence can arrive with no start/end at all (Google
    // returns those as skeletons — see hydrateCancelledEvents in
    // Search/searchUtils/eventHelpers.js). The search path hydrates them
    // before they get here, but default to empty objects so any other
    // caller degrades to the "All day"/blank-time rendering the
    // null-safe formatters below produce instead of crashing on
    // `start.dateTime`.
    start = {},
    end = {},
    organizer,
    attendees = [],
    color,
    location,
    reminders,
    conferenceData,
    attachments,
    status,
    provider,
  } = event;
  const calendar = useCalendarInfo(event.calendarId, provider, event.accountId);

  const timing = useEventCardTiming({ start, end, isOpen, isNextUpcoming });
  const rsvp = useEventCardRsvp({
    event,
    attendees,
    currentYear,
    currentMonth,
    setIsEventSectionLoading,
    dispatch,
  });

  // Other connected accounts invited to this meeting answer from their own
  // rows; with more than one row, each says which account it is.
  const hasOtherRsvps = answerableCopies(event).length > 0;
  const ownRsvpRow = rsvp.isAttendee && (
    <EventCardRsvpPrompt
      hasResponded={rsvp.hasResponded}
      rsvpRowTheme={rsvp.rsvpRowTheme}
      rsvpStatusLabel={rsvp.rsvpStatusLabel}
      rsvpStatusDescription={rsvp.rsvpStatusDescription}
      accountLabel={hasOtherRsvps ? selfEmail(attendees) : undefined}
      onOpen={() => rsvp.setIsRsvpOverlayOpen(true)}
    />
  );
  const rsvpSection = hasOtherRsvps ? (
    <div className="space-y-2">
      {ownRsvpRow}
      <EventCardOtherAccountRsvps
        event={event}
        currentYear={currentYear}
        currentMonth={currentMonth}
        setIsEventSectionLoading={setIsEventSectionLoading}
        dispatch={dispatch}
      />
    </div>
  ) : (
    ownRsvpRow
  );

  const rsvpOverlay = (
    <RsvpOverlay
      isOpen={rsvp.isRsvpOverlayOpen}
      setIsOpen={rsvp.setIsRsvpOverlayOpen}
      isRecurringEvent={rsvp.isRecurringEvent}
      currentResponseStatus={rsvp.userResponseStatus}
      isSaving={rsvp.isRsvpLoading}
      onSave={rsvp.handleRsvpSave}
    />
  );

  if (layout === "popup") {
    const popupCards = (
      <>
        <CalendarInfoSection event={event} />
        <EventCardDetail
          event={event}
          onEventDetailOverlayClose={onEventDetailOverlayClose}
          startTimeFormat={timing.startTimeFormat}
          endTimeFormat={timing.endTimeFormat}
          attendees={attendees}
          organizer={organizer}
          conferenceData={conferenceData}
          color={color}
          reminders={reminders}
          hangoutLink={hangoutLink}
          summary={summary}
          description={description}
          location={location}
          attachments={attachments}
          meetingStatus={status}
          setIsEventSectionLoading={setIsEventSectionLoading}
          rsvpSection={rsvpSection}
        />
      </>
    );

    return (
      <div className="space-y-3" onContextMenu={eventMenuHandler(event)}>
        <PopupHeader
          provider={provider}
          summary={summary}
          start={start}
          startTimeFormat={timing.startTimeFormat}
          endTimeFormat={timing.endTimeFormat}
        />
        {isGrouped ? (
          <SelectedEventFrame>{popupCards}</SelectedEventFrame>
        ) : (
          popupCards
        )}
        {extraSections}
        {rsvpOverlay}
      </div>
    );
  }

  const leftBorderColorClass = getEventLeftBorderColorClass(color, timing.isOngoing);
  const eventDescription = truncateText(description);

  return (
    <motion.button
      onClick={() => handleEventOpen(event.id)}
      // Right-click: open the card (if it isn't) and its "More" menu.
      onContextMenu={eventMenuHandler(event, isOpen ? undefined : () => handleEventOpen(event.id))}
      className={`w-full text-left p-4 block rounded-xl space-y-1.5 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark} bg-gradient-to-b ${bgLinearGradientColor[color]} border ${borderColor[color].light} border-l-4 ${leftBorderColorClass} dark:from-slate-800 dark:to-slate-800 dark:border-slate-700 transition-opacity duration-300 ${
        timing.isFinished ? "opacity-50" : ""
      }`}
    >
      {timing.isOngoing && (
        <EventCardOngoingBanner
          remainingLabel={timing.remainingLabel}
          progressPercent={timing.progressPercent}
        />
      )}

      <EventCardHeaderRow
        provider={provider}
        summary={summary}
        color={color}
        startsInLabel={timing.startsInLabel}
        start={start}
        startTimeFormat={timing.startTimeFormat}
        endTimeFormat={timing.endTimeFormat}
        isCrossDay={timing.isCrossDay}
        isOpen={isOpen}
        eventDescription={eventDescription}
      />

      <EventCardCalendarAttendeesRow
        calendar={calendar}
        isOpen={isOpen}
        attendees={attendees}
        hangoutLink={hangoutLink}
      />

      {isOpen && <CalendarInfoSection event={event} />}
      {isOpen && (
        <EventCardDetail
          event={event}
          onEventDetailOverlayClose={onEventDetailOverlayClose}
          startTimeFormat={timing.startTimeFormat}
          endTimeFormat={timing.endTimeFormat}
          attendees={attendees}
          organizer={organizer}
          conferenceData={conferenceData}
          color={color}
          reminders={reminders}
          hangoutLink={hangoutLink}
          summary={summary}
          description={description}
          location={location}
          attachments={attachments}
          meetingStatus={status}
          setIsEventSectionLoading={setIsEventSectionLoading}
          rsvpSection={rsvpSection}
        />
      )}

      {rsvpOverlay}
    </motion.button>
  );
};

const mapStateToProps = (state) => {
  return {
    currentYear: state.calendar.year,
    currentMonth: state.calendar.month,
  };
};

export default connect(mapStateToProps, null)(CalendarEventCard);
