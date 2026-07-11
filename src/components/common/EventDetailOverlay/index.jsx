import React, { useEffect, useState } from "react";
import EventDetailOverlayTimeDuration from "./EventDetailOverlayTimeDuration";
import EventDetailOverlayTitle from "./EventDetailOverlayTitle";
import EventDescription from "./EventDescription";
import Participants from "./Participants";
import JoinByPhone from "./JoinByPhone";
import Location from "./Location";
import Attachments from "./Attachments";
import PageHeader from "./EventDetailOverlayHeader";
import { useTranslation } from "../../../i18n";
import VideoCameraOutlineIcon from "../../../assets/icons/VideoCameraOutlineIcon";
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
  totalAttendeesResponse,
}) => {
  const { t } = useTranslation();
  const joinByPhone = conferenceData?.entryPoints?.find(
    (entry) => entry.entryPointType === "phone",
  );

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
    fetchOutlookEventAttachments(event.id).then((items) => {
      if (!cancelled) setOutlookAttachments(items);
    });

    return () => {
      cancelled = true;
    };
  }, [event.id, event.provider, event.hasAttachments]);

  const resolvedAttachments =
    event.provider === "outlook" ? outlookAttachments : attachments;

  return (
    <div className="h-full flex flex-col" onClick={(e) => e.stopPropagation()}>
      <PageHeader setIsEventDetailOverlayOpen={setIsEventDetailOverlayOpen} />
      <div className="p-4 space-y-4 overflow-auto h-full dark:bg-slate-800">
        <EventDetailOverlayTitle
          summary={summary}
          organizer={organizer}
          meetingStatus={meetingStatus}
        />
        <EventDetailOverlayTimeDuration
          startTimeFormat={startTimeFormat}
          endTimeFormat={endTimeFormat}
        />
        {description && <EventDescription description={description} />}
        {attendees?.length ? (
          <Participants
            attendees={attendees}
            totalAttendeesResponse={totalAttendeesResponse}
          />
        ) : null}
        {/* <RepeatOn /> */}
        {/* <div>
          <h2 className="font-medium text-xs">Reminder</h2>
          <Reminder reminders={reminders} />
        </div> */}
        {resolvedAttachments?.length ? (
          <Attachments attachments={resolvedAttachments} />
        ) : null}
        {joinByPhone && <JoinByPhone joinByPhone={joinByPhone} />}
        {location && <Location location={location} />}
        {hangoutLink ? (
          <a
            className="flex items-center gap-1.5 rounded-lg text-sm transition-colors duration-200 hover:bg-zinc-900 text-white px-4 py-1.5 font-normal justify-center bg-black dark:bg-slate-600 dark:text-white dark:hover:bg-slate-500"
            href={hangoutLink}
            onClick={(e) => e.stopPropagation()}
            target="_blank"
          >
            <VideoCameraOutlineIcon width={16} height={16} />
            {t("joinMeeting")}
          </a>
        ) : null}
      </div>
    </div>
  );
};

export default EventDetailOverlay;
