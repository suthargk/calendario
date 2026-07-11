import React, { useEffect, useMemo, useState } from "react";

import { motion } from "framer-motion";
import { connect } from "react-redux";

import DownChevronIcon from "../../../../assets/icons/DownChevronIcon";
import GmailIcon from "../../../../assets/icons/GmailIcon";
import OutlookIcon from "../../../../assets/icons/OutlookIcon";
import VideoCameraIcon from "../../../../assets/icons/VideoCameraIcon";
import useTimeFormat from "../../../../hooks/useTimeFormat";
import {
  formatDurationShort,
  formatEventDateTime,
  getEventProgressPercent,
  getEventTimeBounds,
  getRemainingMinutes,
  isEventFinished,
  isEventOngoing,
} from "../../../../utils/timeFormat";
import { truncateText } from "../../../../utils";
import {
  bgColor,
  bgLinearGradientColor,
  borderColor,
  getEventLeftBorderColorClass,
  getRsvpButtonClassName,
  HeadingTextColor,
  textColor,
} from "../../../../color";
import { useTranslation } from "../../../../i18n";
import { respondToEvent } from "../../../../store/services";
import { UPDATE_EVENT } from "../../../../store/actions";
import Attendees from "./Attendees";
import EventCardDetail from "./EventCardDetail";

const CalendarEventCard = ({
  setIsEventSectionLoading,
  event,
  handleEventOpen,
  isOpen,
  isNextUpcoming,
  currentYear,
  currentMonth,
  dispatch,
}) => {
  const { t } = useTranslation();
  const [isRsvpLoading, setIsRsvpLoading] = useState(false);
  const [optimisticResponse, setOptimisticResponse] = useState(null);
  const {
    summary,
    hangoutLink = "",
    description = "",
    start,
    end,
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
  const timeFormat = useTimeFormat();

  const startTimeFormat = useMemo(
    () => formatEventDateTime(start.dateTime, timeFormat),
    [start.dateTime, timeFormat],
  );

  const endTimeFormat = useMemo(
    () => formatEventDateTime(end.dateTime, timeFormat),
    [end.dateTime, timeFormat],
  );

  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(interval);
  }, []);

  const { startsAt, endsAt } = useMemo(
    () => getEventTimeBounds(start, end),
    [start.dateTime, end?.dateTime],
  );

  const isOngoing = isEventOngoing(startsAt, endsAt, now);

  // Fade past events out once they're over, but not while the card is
  // expanded — the user is actively looking at its details at that point.
  const isFinished = isEventFinished(endsAt, now) && !isOpen;

  const progressPercent = useMemo(
    () => getEventProgressPercent(startsAt, endsAt, now),
    [startsAt, endsAt, now],
  );

  const remainingLabel = useMemo(() => {
    if (!isOngoing) return "";
    const remainingMinutes = getRemainingMinutes(endsAt, now);
    return `${t("endsIn")} ${formatDurationShort(remainingMinutes)}`;
  }, [isOngoing, endsAt, now, t]);

  const startsInLabel = useMemo(() => {
    if (!isNextUpcoming || isOngoing || !startsAt) return "";
    const minutesUntilStart = getRemainingMinutes(startsAt, now);
    return `${t("startsIn")} ${formatDurationShort(minutesUntilStart)}`;
  }, [isNextUpcoming, isOngoing, startsAt, now, t]);

  const leftBorderColorClass = getEventLeftBorderColorClass(color, isOngoing);

  const eventDescription = truncateText(description);

  const serverResponseStatus = attendees.find(
    (attendee) => attendee.self,
  )?.responseStatus;
  const userResponseStatus = optimisticResponse ?? serverResponseStatus;

  useEffect(() => {
    if (optimisticResponse && serverResponseStatus === optimisticResponse) {
      setOptimisticResponse(null);
    }
  }, [optimisticResponse, serverResponseStatus]);

  const handleRsvp = async (e, responseStatus) => {
    e.stopPropagation();
    if (isRsvpLoading) return;

    setIsRsvpLoading(true);
    setOptimisticResponse(responseStatus);
    try {
      const res = await respondToEvent({
        eventId: event.id,
        calendarId: event.calendarId,
        attendees,
        responseStatus,
        provider: event.provider || "google",
      });
      dispatch({
        type: UPDATE_EVENT,
        payload: { ...res.data, calendarId: event.calendarId },
      });
    } catch (err) {
      console.log(err);
      setOptimisticResponse(null);
    } finally {
      setIsRsvpLoading(false);
    }
  };

  return (
    <motion.button
      onClick={() => handleEventOpen(event.id)}
      className={`w-full text-left p-4 block rounded-xl space-y-1.5 cursor-pointer  focus:outline-2 focus:outline-blue-500 bg-gradient-to-b ${bgLinearGradientColor[color]} border ${borderColor[color].light} border-l-4 ${leftBorderColorClass} dark:from-slate-800 dark:to-slate-900 dark:border-slate-700 transition-opacity duration-300 ${
        isFinished ? "opacity-50" : ""
      }`}
    >
      {isOngoing && (
        <div className="space-y-1">
          <div className="flex items-center gap-1.5">
            <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-medium uppercase tracking-wide bg-green-500 text-white leading-none animate-flash">
              {t("now")}
            </span>
            <span className="rounded h-0.5 w-0.5 bg-green-600 dark:bg-green-400"></span>
            <span className="text-[10px] font-normal text-green-600 dark:text-green-400">
              {remainingLabel}
            </span>
          </div>
          <div className="flex items-center gap-2 pr-1">
            <div className="flex-1 h-1.5 rounded-full bg-white/70 dark:bg-slate-700 overflow-hidden">
              <div
                className="h-full rounded-full bg-green-500 transition-all duration-500"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <span className="text-[10px] font-normal text-green-600 dark:text-green-400 tabular-nums">
              {progressPercent}%
            </span>
          </div>
        </div>
      )}
      <div className="flex justify-between items-start gap-1">
        <div className="space-y-0.5 overflow-hidden">
          <div className="flex items-center gap-1.5">
            {provider === "outlook" ? (
              <OutlookIcon
                width={12}
                height={12}
                className="shrink-0"
                title="Outlook"
              />
            ) : (
              <GmailIcon
                width={12}
                height={9}
                className="shrink-0"
                title="Gmail"
              />
            )}
            <h2
              title={summary}
              className={`text-sm dark:text-slate-50 ${HeadingTextColor[color]} whitespace-nowrap overflow-hidden text-ellipsis min-w-0`}
            >
              {summary || t("noTitle")}
            </h2>
            {startsInLabel && (
              <span className="shrink-0 inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-amber-500 text-white leading-none">
                {startsInLabel}
              </span>
            )}
          </div>
          <p
            className={`text-xs opacity-75 ${textColor[color].darkest} dark:text-slate-400`}
          >
            {startTimeFormat.time} - {endTimeFormat.time}
          </p>
          {isOpen && (
            <p
              className={`text-xs opacity-75  ${textColor[color].darkest} dark:text-slate-400`}
              dangerouslySetInnerHTML={{ __html: eventDescription }}
            />
          )}
        </div>
        <div
          className={`rounded-full duration-300 ${
            isOpen
              ? "rotate-180 text-white dark:bg-slate-700 " + bgColor[color].dark
              : "rotate-0 bg-white dark:bg-slate-700 dark:text-slate-50 " +
                textColor[color].darkest
          } shadow  p-0.5 flex justify-center items-center `}
        >
          <DownChevronIcon width={16} height={16} />
        </div>
      </div>
      {attendees && !isOpen && (
        <div className="flex items-center gap-2 justify-between">
          <Attendees attendees={attendees} className="shadow" />
          {hangoutLink && !isOpen && (
            <a
              href={hangoutLink}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="shrink-0 inline-flex items-center gap-1 text-[11px] font-medium px-2 py-1 rounded-full bg-black text-white hover:bg-zinc-900 dark:bg-slate-600 dark:hover:bg-slate-500 transition-colors duration-200"
            >
              <VideoCameraIcon width={14} height={14} />
              {t("join")}
            </a>
          )}
        </div>
      )}
      {isOpen && (
        <EventCardDetail
          event={event}
          startTimeFormat={startTimeFormat}
          endTimeFormat={endTimeFormat}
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
        />
      )}
      {isOpen && (
        <div className="flex justify-between items-center">
          <span
            className={`text-[13px] ${textColor[color].darkest} dark:text-slate-500`}
          >
            {t("rsvpPrompt")}
          </span>
          <div className={`flex gap-2  ${textColor[color].dark}`}>
            <button
              className={getRsvpButtonClassName(
                color,
                "declined",
                userResponseStatus === "declined",
              )}
              onClick={(e) => handleRsvp(e, "declined")}
              disabled={isRsvpLoading}
            >
              {t("rsvpNo")}
            </button>
            <button
              className={getRsvpButtonClassName(
                color,
                "accepted",
                userResponseStatus === "accepted",
              )}
              onClick={(e) => handleRsvp(e, "accepted")}
              disabled={isRsvpLoading}
            >
              {t("rsvpYes")}
            </button>
          </div>
        </div>
      )}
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
