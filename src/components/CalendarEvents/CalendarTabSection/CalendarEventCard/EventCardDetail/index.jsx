import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import dayjs from "dayjs";
import { AnimatePresence, motion } from "framer-motion";
import { connect } from "react-redux";

import AttendeeIcon from "../../../../../assets/icons/AttendeeIcon";
import BellIcon from "../../../../../assets/icons/BellIcon";
import CheckedIcon from "../../../../../assets/icons/CheckedIcon";
import CopyIcon from "../../../../../assets/icons/CopyIcon";
import DangerIcon from "../../../../../assets/icons/DangerIcon";
import MeetingLinkIcon from "../../../../../assets/icons/MeetingLinkIcon";
import MoreIcon from "../../../../../assets/icons/MoreIcon";
import OrganizerIcon from "../../../../../assets/icons/OrganizerIcon";
import SpinnerIcon from "../../../../../assets/icons/SpinnerIcon";
import TimeClockIcon from "../../../../../assets/icons/TimeClockIcon";
import VideoCameraOutlineIcon from "../../../../../assets/icons/VideoCameraOutlineIcon";
import { useTranslation } from "../../../../../i18n";
import { getUserSelectedDate } from "../../../../../store/selectors";
import {
  deleteEvent,
  deleteFollowingEvents,
} from "../../../../../store/services";
import { fetchEventsAPI } from "../../../../../store/services/utils";
import {
  getISOReplaceMilliSeconds,
  getNormalizeRecurrenceStatusListInString,
  truncateText,
} from "../../../../../utils";
import AlertOverlay from "../../../../common/AlertOverlay";
import EventDetailOverlay from "../../../../common/EventDetailOverlay";
import RadioButton from "../../../../common/RadioButton";
import Reminder from "../../../../common/Reminder";
import Attendees from "../Attendees";
import EventCardDetailItem from "./EventCardDetailItem";

const AlertBody = ({
  handleChange,
  radioButtonValue,
  userSelectedFullDate,
  event,
}) => {
  const { t } = useTranslation();

  return (
    <div className="space-y-1.5 self-start pl-4 mb-1">
      <RadioButton
        value={"this_event" === radioButtonValue}
        label={t("thisEvent")}
        id="this_event"
        className="text-sm"
        onChange={() => handleChange("this_event")}
      />
      {userSelectedFullDate !== event.start.dateTime.split("T")[0] ? (
        <RadioButton
          value={"this_and_following_events" === radioButtonValue}
          label={t("thisAndFollowingEvents")}
          id="this_and_following_events"
          className="text-sm"
          onChange={() => handleChange("this_and_following_events")}
        />
      ) : null}

      <RadioButton
        value={"all_events" === radioButtonValue}
        label={t("allEvents")}
        id="all_events"
        className="text-sm"
        onChange={() => handleChange("all_events")}
      />
    </div>
  );
};

const EventCardDetail = ({
  event,
  organizer,
  startTimeFormat,
  endTimeFormat,
  attendees,
  color,
  conferenceData,
  reminders,
  hangoutLink,
  summary,
  location,
  description,
  attachments,
  meetingStatus,
  userSelectedFullDate,
  setIsEventSectionLoading,
  currentYear,
  currentMonth,
}) => {
  const { t } = useTranslation();
  const totalAttendeesResponse = attendees.filter(
    (attendee) => attendee.responseStatus === "accepted",
  ).length;

  const [isMoreOptionOpen, setIsMoreOptionOpen] = useState(false);
  const [isAlertOverlayOpen, setIsAlertOverlayOpen] = useState(false);
  const organizerName = organizer.displayName || organizer.email;
  const [isButtonLoading, setIsButtonLoading] = useState(false);
  const [isEventDetailOverlayOpen, setIsEventDetailOverlayOpen] =
    useState(false);
  const meetingLinkRef = useRef(null);

  const [radioButtonValue, setRadioButtonValue] = useState("this_event");
  const [isMeetingLinkCopied, setIsMeetingLinkCopied] = useState(false);
  const copiedTimeoutRef = useRef(null);

  // Outlook events carry a Teams joinUrl in `hangoutLink` but have no
  // Google-shaped `conferenceData.entryPoints` to pull a display label from
  // — fall back to the URL itself in that case.
  const meetingProviderLabel =
    event.provider === "outlook" ? "Microsoft Teams" : "Google Meet";
  const meetingLinkLabel =
    event.provider === "outlook"
      ? hangoutLink
      : conferenceData?.entryPoints?.[0]?.label;

  const handleChange = (radioValue) => {
    setRadioButtonValue(radioValue);
  };

  useEffect(() => {
    return () => {
      if (copiedTimeoutRef.current) clearTimeout(copiedTimeoutRef.current);
    };
  }, []);

  const handleDeleteEvent = (event) => {
    setIsButtonLoading(true);

    const userSelectedDateTime = dayjs(
      `${userSelectedFullDate}T${event.start.dateTime.split("T")[1]}`,
    );

    if (radioButtonValue === "this_and_following_events") {
      const userSelectedDateFormat = getISOReplaceMilliSeconds(
        userSelectedDateTime.subtract(1, "day"),
      );

      const normalizeRecurrenceStatusInString =
        getNormalizeRecurrenceStatusListInString(event, userSelectedDateFormat);

      deleteFollowingEvents({
        setIsLoading: setIsButtonLoading,
        eventId: event.id,
        calendarId: event.calendarId,
        recurrenceCondition: [normalizeRecurrenceStatusInString],
      }).then(() => {
        setIsAlertOverlayOpen(false);
        fetchEventsAPI(currentYear, currentMonth, setIsEventSectionLoading);
      });
    } else {
      const userSelectedDateFormat =
        getISOReplaceMilliSeconds(userSelectedDateTime);

      deleteEvent({
        setIsLoading: setIsButtonLoading,
        eventId: event.id,
        calendarId: event.calendarId,
        userSelectedDateFormat,
        deleteType: event.recurrence ? radioButtonValue : "",
        provider: event.provider || "google",
      }).then(() => {
        setIsAlertOverlayOpen(false);
        fetchEventsAPI(currentYear, currentMonth, setIsEventSectionLoading);
      });
    }
  };

  const handleMeetingLinkClipboard = (e) => {
    e.stopPropagation();
    const clipboard = navigator.clipboard;
    clipboard.writeText(meetingLinkRef.current.textContent);

    setIsMeetingLinkCopied(true);
    if (copiedTimeoutRef.current) clearTimeout(copiedTimeoutRef.current);
    copiedTimeoutRef.current = setTimeout(
      () => setIsMeetingLinkCopied(false),
      1500,
    );
  };

  return (
    <div className="relative shadow bg-white rounded-xl p-4 -mx-2 font-light dark:bg-slate-700 dark:border dark:border-slate-600">
      <button
        onClick={(e) => {
          e.stopPropagation();
          setIsMoreOptionOpen(!isMoreOptionOpen);
        }}
        className={`absolute text-gray-600 right-2.5 top-2.5 p-1 rounded-full hover:bg-gray-100 dark:hover:bg-slate-600 dark:text-slate-400 dark:hover:text-slate-200 ${
          isMoreOptionOpen ? "bg-gray-100 dark:bg-slate-800" : ""
        }`}
      >
        <MoreIcon width={18} height={18} />
      </button>
      <AnimatePresence>
        {isMoreOptionOpen && (
          <motion.div
            initial={{
              scale: 0,
              opacity: 0,
              display: "none",
              transformOrigin: "right top",
            }}
            animate={{
              scale: 1,
              opacity: 1,
              display: "flex",
              transformOrigin: "right top",
            }}
            exit={{
              scale: 0,
              opacity: 0,
              transformOrigin: "right top",
            }}
            className="absolute overflow-hidden flex flex-col divide-y dark:divide-slate-600 bg-white z-10 shadow-xl top-10 right-4 text-sm py-0.5 border border-gray-200 rounded-lg dark:bg-slate-800 dark:border-slate-600"
          >
            <button
              onClick={(e) => {
                e.stopPropagation();
                setIsEventDetailOverlayOpen(true);
                setIsMoreOptionOpen(false);
              }}
              className="px-3 py-1.5 text-start hover:bg-slate-100 dark:hover:bg-slate-700"
            >
              {t("showEventDetail")}
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setIsAlertOverlayOpen(true);
                setIsMoreOptionOpen(false);
              }}
              className="px-3 py-1.5 text-start hover:bg-slate-100 dark:hover:bg-slate-700"
            >
              {t("deleteEvent")}
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <div
        className={`space-y-3  ${
          hangoutLink
            ? "mb-4 pb-4 border-b dark:border-slate-600 border-slate-300"
            : ""
        }`}
      >
        <EventCardDetailItem
          icon={
            <TimeClockIcon
              width={14}
              height={14}
              className="text-gray-600 dark:text-slate-50"
            />
          }
        >
          <p className="text-sm dark:text-slate-50">
            {startTimeFormat.time} - {endTimeFormat.time}
          </p>
        </EventCardDetailItem>

        {attendees.length ? (
          <EventCardDetailItem
            icon={
              <AttendeeIcon
                width={14}
                height={14}
                className="text-gray-600 dark:text-slate-50"
              />
            }
          >
            <p className="text-sm space-y-1 dark:text-slate-50">
              <span>
                {attendees.length} {t("attendee")}{" "}
                <span className="text-gray-600 opacity-85 dark:text-slate-400">
                  ({totalAttendeesResponse} {t("confirmed")})
                </span>
              </span>{" "}
              <Attendees
                attendees={attendees}
                color={color}
                className="outline outline-1 outline-gray-200 rounded-full dark:outline-gray-500"
              />
            </p>
          </EventCardDetailItem>
        ) : null}

        <Reminder
          reminders={reminders}
          icon={
            <BellIcon
              width={14}
              height={14}
              className="text-gray-600 dark:text-slate-50"
            />
          }
        />

        <EventCardDetailItem
          icon={
            <OrganizerIcon
              width={14}
              height={14}
              className="text-gray-600 dark:text-slate-50"
            />
          }
        >
          <p className="text-sm dark:text-slate-50">
            {truncateText(organizerName)}
          </p>
        </EventCardDetailItem>

        {hangoutLink ? (
          <EventCardDetailItem
            icon={
              <MeetingLinkIcon
                width={14}
                height={14}
                className="text-gray-600 dark:text-slate-50"
              />
            }
          >
            <p className="min-w-0 text-sm space-y-1 grow dark:text-slate-50">
              <span>{meetingProviderLabel}</span>

              <p className="relative text-sm text-gray-600 opacity-85 dark:text-slate-400">
                <span ref={meetingLinkRef} className="block truncate pr-6">
                  {meetingLinkLabel}
                </span>
                <button
                  className={`absolute -top-1 -right-2 p-2 rounded-full dark:hover:bg-slate-600 dark:hover:text-slate-200 text-gray-600 dark:text-slate-400 transition-colors duration-200 ${
                    isMeetingLinkCopied
                      ? "text-green-600 dark:text-green-400"
                      : "hover:bg-gray-100"
                  }`}
                  onClick={handleMeetingLinkClipboard}
                >
                  <AnimatePresence mode="wait" initial={false}>
                    {isMeetingLinkCopied ? (
                      <motion.span
                        key="copied"
                        initial={{ scale: 0.4, opacity: 0, rotate: -45 }}
                        animate={{ scale: 1, opacity: 1, rotate: 0 }}
                        exit={{ scale: 0.4, opacity: 0 }}
                        transition={{ duration: 0.2, ease: "easeOut" }}
                        className="flex"
                      >
                        <CheckedIcon height={14} width={14} />
                      </motion.span>
                    ) : (
                      <motion.span
                        key="copy"
                        initial={{ scale: 0.4, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.4, opacity: 0 }}
                        transition={{ duration: 0.2, ease: "easeOut" }}
                        className="flex"
                      >
                        <CopyIcon height={14} width={14} />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </button>
              </p>
            </p>
          </EventCardDetailItem>
        ) : null}
      </div>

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

      {isMoreOptionOpen &&
        createPortal(
          <div
            onClick={(e) => {
              e.stopPropagation();
              setIsMoreOptionOpen(false);
            }}
            className="absolute top-0 left-0 right-0 bottom-0"
          ></div>,
          document.querySelector(".app"),
        )}

      {createPortal(
        <AnimatePresence>
          {isEventDetailOverlayOpen && (
            <motion.div
              initial={{ left: "100%" }}
              animate={{ left: "0%", border: 0 }}
              exit={{ left: "100%" }}
              transition={{ velocity: 2, mass: 0.5 }}
              className="absolute z-40 top-0 bottom-0 right-0 left-0 bg-white w-full border-l"
            >
              <EventDetailOverlay
                event={event}
                startTimeFormat={startTimeFormat}
                endTimeFormat={endTimeFormat}
                attendees={attendees}
                organizer={organizer}
                conferenceData={conferenceData}
                reminders={reminders}
                hangoutLink={hangoutLink}
                summary={summary}
                description={description}
                location={location}
                attachments={attachments}
                setIsEventDetailOverlayOpen={setIsEventDetailOverlayOpen}
                meetingStatus={meetingStatus}
                onDeleteEvent={() => {
                  setIsEventDetailOverlayOpen(false);
                  setIsAlertOverlayOpen(true);
                }}
              />
            </motion.div>
          )}
        </AnimatePresence>,
        document.querySelector(".app"),
      )}

      <AlertOverlay
        setIsAlertOverlayOpen={setIsAlertOverlayOpen}
        isAlertOverlayOpen={isAlertOverlayOpen}
        title={{
          title: t("deleteRecurringEvent"),
          className: `${
            event.recurrence ? "font-normal self-start pl-4 mb-2" : ""
          } `,
        }}
        description={!event.recurrence ? t("deleteEventDescription") : ""}
        body={
          event.recurrence ? (
            <AlertBody
              event={event}
              handleChange={handleChange}
              radioButtonValue={radioButtonValue}
              userSelectedFullDate={userSelectedFullDate}
            />
          ) : null
        }
        icon={<DangerIcon width={22} height={22} className="text-red-500" />}
        footerAction={
          <div className="flex space-x-2 p-3">
            <button
              onClick={() => {
                setIsAlertOverlayOpen(false);
                setIsButtonLoading(false);
                setIsMoreOptionOpen(false);
                setRadioButtonValue("this_event");
              }}
              className="w-full dark:border-slate-700 dark:hover:border-slate-600 dark:bg-slate-700 dark:text-slate-50 dark:hover:bg-slate-600 text-sm border border-gray-100 p-1 text-gray-700 rounded-md duration-300 hover:bg-gray-100"
            >
              {t("cancel")}
            </button>
            <button
              onClick={() => handleDeleteEvent(event)}
              className="relative flex justify-center items-center space-x-1 w-full text-sm border border-red-500 bg-red-500 dark:border-red-600 dark:bg-red-600 dark:hover:bg-red-500 dark:hover:border-red-500 00 p-1 text-white rounded-md duration-300 hover:bg-red-400 hover:border-red-400"
            >
              {isButtonLoading && (
                <SpinnerIcon width={14} height={14} className="fill-red-500" />
              )}
              <span>{t("deleteEvent")}</span>
            </button>
          </div>
        }
      />
    </div>
  );
};

const mapStateToProps = (state) => {
  return {
    currentYear: state.calendar.year,
    currentMonth: state.calendar.month,
    userSelectedFullDate: getUserSelectedDate(state),
  };
};

export default connect(mapStateToProps, null)(EventCardDetail);
