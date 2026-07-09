import React, { useEffect, useMemo, useState } from 'react';

import { motion } from 'framer-motion';
import { connect } from "react-redux";

import DownChevronIcon from '../../../../assets/icons/DownChevronIcon';
import useTimeFormat from '../../../../hooks/useTimeFormat';
import { formatEventDateTime } from '../../../../utils/timeFormat';
import {
  bgColor,
  bgLinearGradientColor,
  borderColor,
  HeadingTextColor,
  textColor,
} from '../../../../color';
import { useTranslation } from '../../../../i18n';
import { respondToEvent } from "../../../../store/services";
import { UPDATE_EVENT } from "../../../../store/actions";
import Attendees from './Attendees';
import EventCardDetail from './EventCardDetail';

const CalendarEventCard = ({
  setIsEventSectionLoading,
  event,
  handleEventOpen,
  isEventOpenId,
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
  } = event;
  const timeFormat = useTimeFormat();

  const startTimeFormat = useMemo(
    () => formatEventDateTime(start.dateTime, timeFormat, start.timeZone),
    [start.dateTime, start.timeZone, timeFormat],
  );

  const endTimeFormat = useMemo(
    () => formatEventDateTime(end.dateTime, timeFormat, end.timeZone),
    [end.dateTime, end.timeZone, timeFormat],
  );

  const eventDescription =
    description.length > 30 ? description.slice(0, 30) + "..." : description;

  const serverResponseStatus = attendees.find((attendee) => attendee.self)
    ?.responseStatus;
  const userResponseStatus = optimisticResponse ?? serverResponseStatus;

  useEffect(() => {
    if (optimisticResponse && serverResponseStatus === optimisticResponse) {
      setOptimisticResponse(null);
    }
  }, [optimisticResponse, serverResponseStatus]);

  const getRsvpButtonClassName = (responseStatus) => {
    const isSelected = userResponseStatus === responseStatus;
    const baseClassName =
      "border px-3 py-0.5 rounded-2xl text-sm transition-colors";

    if (!isSelected) {
      return `${baseClassName} ${borderColor[color].dark} dark:text-slate-500 dark:border-slate-500`;
    }

    if (responseStatus === "accepted") {
      return `${baseClassName} ${bgColor[color].dark} text-white border-transparent dark:bg-slate-500`;
    }

    return `${baseClassName} bg-red-500 text-white border-transparent dark:bg-red-600`;
  };

  const handleRsvp = async (e, responseStatus) => {
    e.stopPropagation();
    if (isRsvpLoading) return;

    setIsRsvpLoading(true);
    setOptimisticResponse(responseStatus);
    try {
      const res = await respondToEvent({
        eventId: event.id,
        attendees,
        responseStatus,
      });
      dispatch({ type: UPDATE_EVENT, payload: res.data });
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
      className={`w-full text-left p-4 block rounded-xl space-y-4 cursor-pointer  focus:outline-2 focus:outline-blue-500 bg-gradient-to-b ${bgLinearGradientColor[color]} border ${borderColor[color].light} dark:from-slate-800 dark:to-slate-900 dark:border-slate-700`}
    >
      <div className="flex justify-between items-start gap-1">
        <div className="space-y-0.5 overflow-hidden">
          <h2
            title={summary}
            className={`text-sm dark:text-slate-50 ${HeadingTextColor[color]} whitespace-nowrap overflow-hidden text-ellipsis`}
          >
            {summary || t("noTitle")}
          </h2>
          {isEventOpenId === event.id ? (
            <p
              className={`text-xs opacity-75  ${textColor[color].darkest} dark:text-slate-400`}
              dangerouslySetInnerHTML={{ __html: eventDescription }}
            />
          ) : (
            <p
              className={`text-xs opacity-75 ${textColor[color].darkest} dark:text-slate-400`}
            >
              {startTimeFormat.time} - {endTimeFormat.time}
              {startTimeFormat.timeZoneLabel
                ? ` (${startTimeFormat.timeZoneLabel})`
                : ""}
            </p>
          )}
        </div>
        <div
          className={`rounded-full duration-300 ${
            isEventOpenId === event.id
              ? "rotate-180 text-white dark:bg-slate-700 " + bgColor[color].dark
              : "rotate-0 bg-white dark:bg-slate-700 dark:text-slate-50 " +
                textColor[color].darkest
          } shadow  p-0.5 flex justify-center items-center `}
        >
          <DownChevronIcon width={16} height={16} />
        </div>
      </div>
      {attendees && !(isEventOpenId === event.id) && (
        <Attendees attendees={attendees} className="shadow" />
      )}
      {isEventOpenId === event.id && (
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
      {isEventOpenId === event.id && (
        <div className="flex justify-between items-center">
          <span
            className={`text-[13px] ${textColor[color].darkest} dark:text-slate-500`}
          >
            {t("rsvpPrompt")}
          </span>
          <div className={`flex gap-2  ${textColor[color].dark}`}>
            <button
              className={getRsvpButtonClassName("declined")}
              onClick={(e) => handleRsvp(e, "declined")}
              disabled={isRsvpLoading}
            >
              {t("rsvpNo")}
            </button>
            <button
              className={getRsvpButtonClassName("accepted")}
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
