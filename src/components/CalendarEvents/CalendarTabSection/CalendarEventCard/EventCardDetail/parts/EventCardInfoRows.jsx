import { useTranslation } from "../../../../../../i18n";
import AttendeeIcon from "../../../../../../assets/icons/AttendeeIcon";
import BellIcon from "../../../../../../assets/icons/BellIcon";
import OrganizerIcon from "../../../../../../assets/icons/OrganizerIcon";
import TimeClockIcon from "../../../../../../assets/icons/TimeClockIcon";
import Reminder from "../../../../../common/Reminder";
import Attendees from "../../Attendees";
import EventCardDetailItem from "../EventCardDetailItem";
import EventCardMeetingLink from "./EventCardMeetingLink";

const EventCardInfoRows = ({
  isCrossDay,
  startTimeFormat,
  endTimeFormat,
  attendees,
  color,
  reminders,
  organizerName,
  hangoutLink,
  conferenceData,
  provider,
  rsvpSection,
}) => {
  const { t } = useTranslation();
  const totalAttendeesResponse = attendees.filter(
    (attendee) => attendee.responseStatus === "accepted",
  ).length;

  return (
    <>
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
          <p className="min-w-0 pr-7 text-sm dark:text-slate-50">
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
            <p className="min-w-0 text-sm space-y-1 dark:text-slate-50">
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
            {/* min-w-0 + truncate: in a narrow card (the timeline leaves a strip
                free at its right) a long address must shrink, not overflow. */}
            <p
              title={organizerName}
              className="min-w-0 truncate text-sm dark:text-slate-50"
            >
              {organizerName}
            </p>
          </EventCardDetailItem>
        )}

        <EventCardMeetingLink
          hangoutLink={hangoutLink}
          conferenceData={conferenceData}
          provider={provider}
        />
      </div>

      {rsvpSection && (
        <div className={hangoutLink ? "mb-3" : ""}>{rsvpSection}</div>
      )}
    </>
  );
};

export default EventCardInfoRows;
