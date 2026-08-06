import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import dayjs from "dayjs";
import { AnimatePresence, motion } from "framer-motion";
import { connect } from "react-redux";

import AttendeeIcon from "../../../../../assets/icons/AttendeeIcon";
import BellIcon from "../../../../../assets/icons/BellIcon";
import CheckedIcon from "../../../../../assets/icons/CheckedIcon";
import CopyIcon from "../../../../../assets/icons/CopyIcon";
import MeetingLinkIcon from "../../../../../assets/icons/MeetingLinkIcon";
import MoreIcon from "../../../../../assets/icons/MoreIcon";
import OrganizerIcon from "../../../../../assets/icons/OrganizerIcon";
import SpinnerIcon from "../../../../../assets/icons/SpinnerIcon";
import TimeClockIcon from "../../../../../assets/icons/TimeClockIcon";
import TrashIcon from "../../../../../assets/icons/TrashIcon";
import VideoCameraOutlineIcon from "../../../../../assets/icons/VideoCameraOutlineIcon";
import { useTranslation } from "../../../../../i18n";
import { getUserSelectedDate } from "../../../../../store/selectors";
import {
  deleteEvent,
  deleteFollowingEvents,
  fetchGoogleEventById,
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

const AlertBody = ({ handleChange, radioButtonValue, provider }) => {
  const { t } = useTranslation();

  return (
    <>
      <RadioButton
        value={"this_event" === radioButtonValue}
        label={t("thisEvent")}
        description={t("thisEventDescription")}
        id="this_event"
        groupName="delete_scope"
        onChange={() => handleChange("this_event")}
      />
      <RadioButton
        value={"this_and_following_events" === radioButtonValue}
        label={t("thisAndFollowingEvents")}
        description={t("thisAndFollowingEventsDescription")}
        id="this_and_following_events"
        groupName="delete_scope"
        onChange={() => handleChange("this_and_following_events")}
      />

      {provider !== "outlook" && (
        <RadioButton
          value={"all_events" === radioButtonValue}
          label={t("allEvents")}
          description={t("allEventsDescription")}
          id="all_events"
          groupName="delete_scope"
          onChange={() => handleChange("all_events")}
        />
      )}
    </>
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
  rsvpSection,
  onEventDetailOverlayClose,
}) => {
  const { t } = useTranslation();
  const totalAttendeesResponse = attendees.filter(
    (attendee) => attendee.responseStatus === "accepted",
  ).length;

  // Google's events.list (singleEvents=true) expands recurring series into
  // per-occurrence items: each instance carries `recurringEventId` (the
  // series master's id) but never its own `recurrence` RRULE, which only
  // lives on the master.
  const isRecurringEvent = Boolean(event.recurringEventId);

  // Same rationale as the collapsed card: without this an overnight event's
  // time row reads as ending before it starts.
  const isCrossDay =
    Boolean(event.start?.dateTime && event.end?.dateTime) &&
    startTimeFormat.shortDate !== endTimeFormat.shortDate;

  const [isMoreOptionOpen, setIsMoreOptionOpen] = useState(false);
  const [moreOptionMenuPosition, setMoreOptionMenuPosition] = useState(null);
  const moreOptionButtonRef = useRef(null);
  const moreOptionMenuRef = useRef(null);
  const [isAlertOverlayOpen, setIsAlertOverlayOpen] = useState(false);
  // A cancelled-occurrence skeleton has no organizer at all (see
  // hydrateCancelledEvents in Search/searchUtils/eventHelpers.js) — its
  // organizer row below is skipped rather than shown blank.
  const organizerName = organizer?.displayName || organizer?.email;
  const [isButtonLoading, setIsButtonLoading] = useState(false);
  const [isEventDetailOverlayOpen, setIsEventDetailOverlayOpen] =
    useState(false);
  const meetingLinkRef = useRef(null);

  // Closing the overlay (Back button or Escape) unmounts whatever inside it
  // currently holds focus, so the browser drops focus back to <body> — in
  // Search that silently breaks arrow-key list navigation, which only
  // engages while the search input itself is focused. Restore focus
  // wherever the caller considers appropriate (Search refocuses its input;
  // the main day list doesn't pass this, so it's a no-op there).
  const closeEventDetailOverlay = () => {
    setIsEventDetailOverlayOpen(false);
    onEventDetailOverlayClose?.();
  };

  const [radioButtonValue, setRadioButtonValue] = useState("this_event");
  const [isMeetingLinkCopied, setIsMeetingLinkCopied] = useState(false);
  const copiedTimeoutRef = useRef(null);

  // A meeting link's actual provider isn't always the same as the calendar
  // it lives on — a Google Meet invite can reach an Outlook mailbox and a
  // Teams invite can reach Google Calendar, with neither API exposing a
  // structured field for that foreign link — so it's identified from the
  // URL itself rather than assumed from `event.provider`.
  const meetingProviderLabel = hangoutLink?.includes("meet.google.com")
    ? "Google Meet"
    : hangoutLink?.includes("teams.microsoft.com") || hangoutLink?.includes("teams.live.com")
      ? "Microsoft Teams"
      : hangoutLink?.includes("zoom.us") || event.provider === "zoom"
        ? "Zoom"
        : event.provider === "outlook"
          ? "Microsoft Teams"
          : "Google Meet";
  // `conferenceData.entryPoints` only ever exists for a calendar's own
  // native conferencing (Google's Meet integration) — any link recovered
  // from foreign/forwarded invite text has no such entry, so fall back to
  // the raw URL.
  const meetingLinkLabel = conferenceData?.entryPoints?.[0]?.label || hangoutLink;

  const handleChange = (radioValue) => {
    setRadioButtonValue(radioValue);
  };

  useEffect(() => {
    return () => {
      if (copiedTimeoutRef.current) clearTimeout(copiedTimeoutRef.current);
    };
  }, []);

  // The card lives inside CalendarListSection's `overflow-auto` list, so a
  // menu positioned relative to the card gets clipped whenever the card sits
  // near the bottom of that scroll area. Position it against the `.app`
  // panel bounds instead (its actual clipping boundary) and flip it above
  // the trigger button when there isn't room below.
  useLayoutEffect(() => {
    if (!isMoreOptionOpen) return;

    const buttonEl = moreOptionButtonRef.current;
    const menuEl = moreOptionMenuRef.current;
    if (!buttonEl || !menuEl) return;

    const appEl = document.querySelector(".app");
    const boundsRect = appEl
      ? appEl.getBoundingClientRect()
      : {
          top: 0,
          bottom: window.innerHeight,
          left: 0,
          right: window.innerWidth,
        };

    const buttonRect = buttonEl.getBoundingClientRect();
    const menuHeight = menuEl.offsetHeight;
    const menuWidth = menuEl.offsetWidth;
    const gap = 6;

    const spaceBelow = boundsRect.bottom - buttonRect.bottom;
    const openUpward =
      spaceBelow < menuHeight + gap &&
      buttonRect.top - boundsRect.top > menuHeight + gap;

    setMoreOptionMenuPosition({
      top: openUpward
        ? buttonRect.top - menuHeight - gap
        : buttonRect.bottom + gap,
      left: Math.max(boundsRect.left + 8, buttonRect.right - menuWidth),
      openUpward,
    });

    const closeOnScroll = () => setIsMoreOptionOpen(false);
    window.addEventListener("scroll", closeOnScroll, true);

    return () => window.removeEventListener("scroll", closeOnScroll, true);
  }, [isMoreOptionOpen]);

  const handleDeleteEvent = (event) => {
    setIsButtonLoading(true);

    if (radioButtonValue === "this_and_following_events") {
      // All-day occurrences have no dateTime — anchor them to midnight.
      const startTimePart = event.start.dateTime?.split("T")[1] || "00:00:00";
      const userSelectedDateTime = dayjs(
        `${userSelectedFullDate}T${startTimePart}`,
      );
      const dayBeforeSelected = userSelectedDateTime.subtract(1, "day");

      if (event.provider === "outlook") {
        deleteFollowingEvents({
          setIsLoading: setIsButtonLoading,
          eventId: event.recurringEventId,
          provider: "outlook",
          untilDate: dayBeforeSelected.format("YYYY-MM-DD"),
        }).then(() => {
          setIsAlertOverlayOpen(false);
          fetchEventsAPI(currentYear, currentMonth, setIsEventSectionLoading);
        });
      } else {
        const userSelectedDateFormat =
          getISOReplaceMilliSeconds(dayBeforeSelected);

        // The instance doesn't carry the series' RRULE, so fetch the master
        // event to read it before patching its `UNTIL`.
        fetchGoogleEventById({
          eventId: event.recurringEventId,
          calendarId: event.calendarId,
        })
          .then((seriesMasterEvent) => {
            const normalizeRecurrenceStatusInString =
              getNormalizeRecurrenceStatusListInString(
                seriesMasterEvent,
                userSelectedDateFormat,
              );

            return deleteFollowingEvents({
              setIsLoading: setIsButtonLoading,
              eventId: event.recurringEventId,
              calendarId: event.calendarId,
              recurrenceCondition: [normalizeRecurrenceStatusInString],
            });
          })
          .then(() => {
            setIsAlertOverlayOpen(false);
            fetchEventsAPI(currentYear, currentMonth, setIsEventSectionLoading);
          })
          .catch((err) => {
            console.log(err);
            setIsButtonLoading(false);
          });
      }
    } else {
      deleteEvent({
        setIsLoading: setIsButtonLoading,
        eventId:
          radioButtonValue === "all_events" ? event.recurringEventId : event.id,
        calendarId: event.calendarId,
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
        ref={moreOptionButtonRef}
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

      {createPortal(
        <AnimatePresence>
          {isMoreOptionOpen && (
            <motion.div
              ref={moreOptionMenuRef}
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              style={{
                position: "fixed",
                top: moreOptionMenuPosition
                  ? moreOptionMenuPosition.top
                  : -9999,
                left: moreOptionMenuPosition
                  ? moreOptionMenuPosition.left
                  : -9999,
                transformOrigin: moreOptionMenuPosition?.openUpward
                  ? "right bottom"
                  : "right top",
              }}
              className="overflow-hidden flex flex-col divide-y dark:divide-slate-600 bg-white z-50 shadow-xl text-sm py-0.5 border border-gray-200 rounded-lg dark:bg-slate-800 dark:border-slate-600"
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
        </AnimatePresence>,
        document.querySelector(".app"),
      )}

      <div
        className={`space-y-3  ${
          hangoutLink || rsvpSection
            ? "mb-4 pb-4 border-b dark:border-slate-600/50 border-slate-300/60"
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
            {isCrossDay
              ? `${startTimeFormat.shortDate}, ${startTimeFormat.time} - ${endTimeFormat.shortDate}, ${endTimeFormat.time}`
              : `${startTimeFormat.time} - ${endTimeFormat.time}`}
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
                <span className="text-gray-600 opacity-85 dark:opacity-100 dark:text-slate-400">
                  ({totalAttendeesResponse} {t("confirmed")})
                </span>
              </span>{" "}
              <Attendees
                attendees={attendees}
                color={color}
                className="outline outline-1 outline-gray-200 rounded-full dark:outline-slate-500"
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

        {organizerName && (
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
        )}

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

              <p className="relative text-sm text-gray-600 opacity-85 dark:opacity-100 dark:text-slate-400">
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

      {rsvpSection && (
        <div className={hangoutLink ? "mb-3" : ""}>{rsvpSection}</div>
      )}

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
                setIsEventDetailOverlayOpen={closeEventDetailOverlay}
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
        title={isRecurringEvent ? t("deleteRecurringEvent") : t("deleteEvent")}
        description={
          isRecurringEvent
            ? t("deleteRecurringEventDescription")
            : t("deleteEventDescription")
        }
        body={
          isRecurringEvent ? (
            <AlertBody
              handleChange={handleChange}
              radioButtonValue={radioButtonValue}
              provider={event.provider}
            />
          ) : null
        }
        icon={<TrashIcon width={20} height={20} className="text-red-500" />}
        footerAction={
          <div className="flex gap-2 p-3">
            <button
              onClick={() => {
                setIsAlertOverlayOpen(false);
                setIsButtonLoading(false);
                setIsMoreOptionOpen(false);
                setRadioButtonValue("this_event");
              }}
              className="w-full rounded-xl border border-gray-200 p-1.5 text-sm font-medium text-gray-700 duration-200 hover:bg-gray-100 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-50 dark:hover:bg-slate-600"
            >
              {t("cancel")}
            </button>
            <button
              onClick={() => handleDeleteEvent(event)}
              className="relative flex w-full items-center justify-center gap-1.5 rounded-xl border border-red-500 bg-red-500 p-1.5 text-sm font-medium text-white duration-200 hover:border-red-400 hover:bg-red-400 dark:border-red-600 dark:bg-red-600 dark:hover:border-red-500 dark:hover:bg-red-500"
            >
              {isButtonLoading ? (
                <SpinnerIcon width={14} height={14} className="text-white" />
              ) : (
                <TrashIcon width={14} height={14} />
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
