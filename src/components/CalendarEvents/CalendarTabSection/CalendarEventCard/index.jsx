import React, { useContext, useEffect, useMemo, useState } from "react";

import { motion } from "framer-motion";
import { connect } from "react-redux";

import { AccentColorContext } from "../../../../App";
import DownChevronIcon from "../../../../assets/icons/DownChevronIcon";
import GoogleMeetIcon from "../../../../assets/icons/GoogleMeetIcon";
import OutlookIcon from "../../../../assets/icons/OutlookIcon";
import ZoomIcon from "../../../../assets/icons/ZoomIcon";
import VideoCameraIcon from "../../../../assets/icons/VideoCameraIcon";
import useCalendarInfo, {
  getCalendarDisplayName,
} from "../../../../hooks/useCalendarInfo";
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
  HeadingTextColor,
  outlineColor,
  subtleBgColor,
  textColor,
} from "../../../../color";
import { useTranslation } from "../../../../i18n";
import { respondToEvent } from "../../../../store/services";
import { fetchEventsAPI } from "../../../../store/services/utils";
import { UPDATE_EVENT } from "../../../../store/actions";
import Attendees from "./Attendees";
import CalendarInfoSection from "./CalendarInfoSection";
import EventCardDetail from "./EventCardDetail";
import { RSVP_ROW_THEME } from "./rsvpConfig";
import RsvpOverlay from "./RsvpOverlay";

const CalendarEventCard = ({
  setIsEventSectionLoading,
  event,
  handleEventOpen,
  isOpen,
  isNextUpcoming,
  onEventDetailOverlayClose,
  currentYear,
  currentMonth,
  dispatch,
}) => {
  const { t } = useTranslation();
  const { accentColor } = useContext(AccentColorContext);
  const [isRsvpLoading, setIsRsvpLoading] = useState(false);
  const [optimisticResponse, setOptimisticResponse] = useState(null);
  const [isRsvpOverlayOpen, setIsRsvpOverlayOpen] = useState(false);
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
  const calendar = useCalendarInfo(event.calendarId, provider);
  // Google's events.list (singleEvents=true) and Graph's calendarView both
  // expand recurring series into per-occurrence items carrying a
  // `recurringEventId` pointing at the series. RSVPing on that id (instead
  // of the occurrence's own id) applies the response to the whole series.
  const isRecurringEvent = Boolean(event.recurringEventId);
  const timeFormat = useTimeFormat();

  const startTimeFormat = useMemo(
    () => formatEventDateTime(start.dateTime, timeFormat),
    [start.dateTime, timeFormat],
  );

  const endTimeFormat = useMemo(
    () => formatEventDateTime(end.dateTime, timeFormat),
    [end.dateTime, timeFormat],
  );

  // Overnight/multi-day events need the end date spelled out somewhere, or
  // e.g. "10:00 PM - 1:00 AM" reads as ending before it starts.
  const isCrossDay =
    Boolean(start.dateTime && end.dateTime) &&
    startTimeFormat.shortDate !== endTimeFormat.shortDate;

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

  // Zoom's `attendees` are really `settings.meeting_invitees` — an access
  // list, not a real RSVP — so the signed-in host showing up in it (they
  // usually do) must never trigger the "respond to invitation" prompt: there's
  // nothing to actually respond to (see the provider === "zoom" guard on
  // respondToEvent in services/index.js).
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
      });

      if (isSeriesScope) {
        // The response above targets the series master, whose id differs
        // from this occurrence's — dispatching it as an UPDATE_EVENT would
        // either miss the displayed card or insert a spurious duplicate.
        // Refetch instead so every visible occurrence in this series picks
        // up the new response.
        fetchEventsAPI(currentYear, currentMonth, setIsEventSectionLoading);
      } else {
        dispatch({
          type: UPDATE_EVENT,
          payload: { ...res.data, calendarId: event.calendarId },
        });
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

  return (
    <motion.button
      onClick={() => handleEventOpen(event.id)}
      className={`w-full text-left p-4 block rounded-xl space-y-1.5 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] ${outlineColor[accentColor].dark} ${outlineColor[accentColor].darkMode.dark} bg-gradient-to-b ${bgLinearGradientColor[color]} border ${borderColor[color].light} border-l-4 ${leftBorderColorClass} dark:from-slate-800 dark:to-slate-800 dark:border-slate-700 transition-opacity duration-300 ${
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
                width={14}
                height={14}
                className="shrink-0"
                title="Outlook"
              />
            ) : provider === "zoom" ? (
              <ZoomIcon
                width={14}
                height={14}
                className="shrink-0"
                title="Zoom"
              />
            ) : (
              <GoogleMeetIcon
                width={14}
                height={14}
                className="shrink-0"
                title="Google Meet"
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
            className={`text-xs opacity-75 dark:opacity-100 ${textColor[color].darkest} dark:text-slate-400 flex items-center gap-1.5`}
          >
            {start.dateTime ? (
              <>
                <span>
                  {startTimeFormat.time} - {endTimeFormat.time}
                </span>
                {isCrossDay && (
                  <span
                    className={`shrink-0 inline-flex items-center px-1.5 rounded-full text-[10px] font-medium border ${subtleBgColor[color].light} ${subtleBgColor[color].darkMode.dark} ${borderColor[color].dark} ${borderColor[color].darkMode.dark} ${textColor[color].dark}`}
                  >
                    {endTimeFormat.shortDate}
                  </span>
                )}
              </>
            ) : (
              t("allDay")
            )}
          </p>
          {isOpen && (
            <p
              className={`text-xs opacity-75 dark:opacity-100 ${textColor[color].darkest} dark:text-slate-400`}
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
      {calendar && !isOpen && (
        <div className="flex">
          <span className="max-w-full inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/80 dark:bg-slate-700 shadow-sm text-[10px] font-medium text-gray-700 dark:text-slate-200">
            <span
              className="w-1.5 h-1.5 rounded-full shrink-0"
              style={{ backgroundColor: calendar.backgroundColor || "#4285F4" }}
            />
            <span className="min-w-0 truncate">
              {getCalendarDisplayName(calendar, t)}
            </span>
          </span>
        </div>
      )}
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
      {isOpen && <CalendarInfoSection event={event} />}
      {isOpen && (
        <EventCardDetail
          event={event}
          onEventDetailOverlayClose={onEventDetailOverlayClose}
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
          rsvpSection={
            isAttendee && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setIsRsvpOverlayOpen(true);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-xl border p-2.5 text-left transition-colors ${rsvpRowTheme.surface}`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white ${rsvpRowTheme.badge}`}
                  >
                    <rsvpRowTheme.icon width={12} height={12} />
                  </span>
                  <span className="min-w-0">
                    <span
                      className={`block text-xs font-semibold ${rsvpRowTheme.text}`}
                    >
                      {hasResponded
                        ? rsvpStatusLabel
                        : t("respondToInvitation")}
                    </span>
                    <span
                      className={`block truncate text-[10px] opacity-80 ${rsvpRowTheme.text}`}
                    >
                      {hasResponded
                        ? rsvpStatusDescription
                        : t("respondToInvitationDescription")}
                    </span>
                  </span>
                </div>
                <span
                  className={`shrink-0 inline-flex items-center gap-1 rounded-full border bg-white/60 px-2.5 py-1 text-xs font-medium dark:bg-slate-900/30 ${rsvpRowTheme.chipBorder} ${rsvpRowTheme.text}`}
                >
                  {hasResponded ? t("edit") : t("rsvp")}
                  <DownChevronIcon width={10} height={10} />
                </span>
              </button>
            )
          }
        />
      )}

      <RsvpOverlay
        isOpen={isRsvpOverlayOpen}
        setIsOpen={setIsRsvpOverlayOpen}
        isRecurringEvent={isRecurringEvent}
        currentResponseStatus={userResponseStatus}
        isSaving={isRsvpLoading}
        onSave={handleRsvpSave}
      />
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
