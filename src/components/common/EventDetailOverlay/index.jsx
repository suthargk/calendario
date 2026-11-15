import React, { useEffect, useState } from "react";
import EventDetailOverlayTitle from "./EventDetailOverlayTitle";
import EventDescription from "./EventDescription";
import EventInfo from "./EventInfo";
import EventWhen from "./EventWhen";
import MeetingCard from "./MeetingCard";
import Participants from "./Participants";
import Attachments from "./Attachments";
import PageHeader from "./EventDetailOverlayHeader";
import useEventTiming from "./useEventTiming";
import { useTranslation } from "../../../i18n";
import { fetchOutlookEventAttachments } from "../../../store/services/outlook";

const EventDetailOverlay = ({
  event,
  organizer,
  startTimeFormat,
  endTimeFormat,
  attendees,
  conferenceData,
  reminders,
  hangoutLink,
  summary,
  description,
  location,
  setIsEventDetailOverlayOpen,
  attachments,
  meetingStatus,
  onEditEvent,
  onDeleteEvent,
}) => {
  const { t } = useTranslation();
  const provider = event.provider || "google";
  const timing = useEventTiming({
    start: event.start,
    end: event.end,
    meetingStatus,
    t,
  });

  // Unlike Google, Graph's calendarView response only ever carries a
  // hasAttachments flag on the event — the attachment list itself is a
  // separate resource, so it has to be fetched on demand once this overlay
  // actually opens rather than being available on `attachments` already.
  const [outlookAttachments, setOutlookAttachments] = useState([]);

  useEffect(() => {
    if (event.provider !== "outlook" || !event.hasAttachments) {
      setOutlookAttachments([]);
      return;
    }

    let cancelled = false;
    fetchOutlookEventAttachments(event.id, event.accountId).then((items) => {
      if (!cancelled) setOutlookAttachments(items);
    });

    return () => {
      cancelled = true;
    };
  }, [event.id, event.accountId, event.provider, event.hasAttachments]);

  const resolvedAttachments =
    event.provider === "outlook" ? outlookAttachments : attachments;

  // Capture phase + stopPropagation: Search (and anywhere else that stacks
  // its own window-level Escape handler underneath this overlay, e.g. to
  // collapse the expanded row) registers its listener as soon as it mounts,
  // well before this overlay ever opens — on a plain bubble-phase listener
  // that earlier registration would always run first and collapse the row
  // out from under this overlay. Capture-phase listeners on `window` all run
  // before any bubble-phase ones regardless of registration order, so this
  // one goes first and stopPropagation keeps the key from reaching that
  // other handler at all.
  useEffect(() => {
    const onEscape = (e) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      setIsEventDetailOverlayOpen(false);
    };
    window.addEventListener("keydown", onEscape, true);

    return () => {
      window.removeEventListener("keydown", onEscape, true);
    };
  }, [setIsEventDetailOverlayOpen]);

  return (
    <div
      className="h-full flex flex-col bg-white dark:bg-slate-900"
      onClick={(e) => e.stopPropagation()}
    >
      <PageHeader
        setIsEventDetailOverlayOpen={setIsEventDetailOverlayOpen}
        onEditEvent={onEditEvent}
        onDeleteEvent={onDeleteEvent}
        htmlLink={event.htmlLink}
        provider={provider}
      />

      {/* tabIndex={-1}: opt out of Chrome's implicit Tab stop for scrollable
          regions — see Setting/index.jsx's identical comment. */}
      <div
        className="min-h-0 flex-1 space-y-4 overflow-y-auto px-3.5 pb-4 pt-3.5"
        tabIndex={-1}
      >
        <EventDetailOverlayTitle
          summary={summary}
          meetingStatus={meetingStatus}
          timing={timing}
        />

        <div className="space-y-1.5">
          <EventWhen
            start={event.start}
            end={event.end}
            startTimeFormat={startTimeFormat}
            endTimeFormat={endTimeFormat}
            isRecurring={Boolean(event.recurringEventId)}
          />
          {hangoutLink && (
            <MeetingCard
              hangoutLink={hangoutLink}
              conferenceData={conferenceData}
              provider={event.provider}
            />
          )}
          <EventInfo
            event={event}
            location={location}
            organizer={organizer}
            reminders={reminders}
          />
        </div>

        {attendees?.length ? <Participants attendees={attendees} /> : null}
        {description && <EventDescription description={description} />}
        {resolvedAttachments?.length ? (
          <Attachments attachments={resolvedAttachments} />
        ) : null}
      </div>

    </div>
  );
};

export default EventDetailOverlay;
