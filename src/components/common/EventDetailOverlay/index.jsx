import React, { useEffect, useState } from "react";
import EventDetailOverlayTimeDuration from "./EventDetailOverlayTimeDuration";
import EventDetailOverlayTitle from "./EventDetailOverlayTitle";
import EventDescription from "./EventDescription";
import Participants from "./Participants";
import JoinByPhone from "./JoinByPhone";
import Location from "./Location";
import Attachments from "./Attachments";
import EventStatusBanner from "./EventStatusBanner";
import QuickActions from "./QuickActions";
import CalendarTimezoneFooter from "./CalendarTimezoneFooter";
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
  onDeleteEvent,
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
      <PageHeader
        setIsEventDetailOverlayOpen={setIsEventDetailOverlayOpen}
        onDeleteEvent={onDeleteEvent}
      />

      <div className="p-5 space-y-5 overflow-auto flex-1 min-h-0 dark:bg-slate-800">
        <EventDetailOverlayTitle
          summary={summary}
          organizer={organizer}
          meetingStatus={meetingStatus}
          calendarId={event.calendarId}
          provider={event.provider || "google"}
        />

        <EventStatusBanner
          start={event.start}
          end={event.end}
          hangoutLink={hangoutLink}
          meetingStatus={meetingStatus}
          startTimeFormat={startTimeFormat}
        />

        <div className="rounded-xl border border-gray-200 dark:border-slate-700 divide-y divide-gray-200 dark:divide-slate-700">
          <div className="p-3">
            <EventDetailOverlayTimeDuration
              start={event.start}
              end={event.end}
              startTimeFormat={startTimeFormat}
              endTimeFormat={endTimeFormat}
              meetingStatus={meetingStatus}
            />
          </div>

          {location && (
            <div className="p-3">
              <Location location={location} />
            </div>
          )}

          <div className="p-3">
            <CalendarTimezoneFooter
              calendarId={event.calendarId}
              provider={event.provider || "google"}
            />
          </div>
        </div>

        <QuickActions
          htmlLink={event.htmlLink}
          provider={event.provider || "google"}
          reminders={reminders}
        />

        {description && <EventDescription description={description} />}
        {attendees?.length ? <Participants attendees={attendees} /> : null}
        {resolvedAttachments?.length ? (
          <Attachments attachments={resolvedAttachments} />
        ) : null}
        {joinByPhone && <JoinByPhone joinByPhone={joinByPhone} />}
      </div>

      {hangoutLink ? (
        <div className="p-3 border-t border-gray-200 dark:border-slate-700 dark:bg-slate-800">
          <a
            className="flex items-center gap-1.5 rounded-lg text-sm transition-colors duration-200 hover:bg-zinc-900 text-white px-4 py-2 font-normal justify-center bg-black dark:bg-slate-600 dark:hover:bg-slate-500"
            href={hangoutLink}
            onClick={(e) => e.stopPropagation()}
            target="_blank"
            rel="noreferrer"
          >
            <VideoCameraOutlineIcon width={16} height={16} />
            {t("joinMeeting")}
          </a>
        </div>
      ) : null}
    </div>
  );
};

export default EventDetailOverlay;
