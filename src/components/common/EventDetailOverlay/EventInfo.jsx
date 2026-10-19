import BellOutlineIcon from "../../../assets/icons/BellOutlineIcon";
import ExternalLinkIcon from "../../../assets/icons/ExternalLinkIcon";
import MapPinIcon from "../../../assets/icons/MapPinIcon";
import useCalendarInfo from "../../../hooks/useCalendarInfo";
import { useTranslation } from "../../../i18n";
import useCalendarInfoDetails from "../../CalendarEvents/CalendarTabSection/CalendarEventCard/calendarInfoParts/useCalendarInfoDetails";
import { formatReminder } from "../../CreateEvent/reminderUtils";
import { DetailGroup, DetailRow } from "./detailUi";

const ICON = { width: 15, height: 15 };

const PersonIcon = () => (
  <svg {...ICON} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21a8 8 0 0 1 16 0" />
  </svg>
);

// "10 minutes before, 1 day before". A Google event on its calendar's
// defaults carries no minutes of its own — those live on the calendar, and
// only for timed events (all-day defaults aren't exposed by the API).
const getReminderLabel = (reminders, calendar, isAllDay, t) => {
  const list = reminders.useDefault
    ? isAllDay ? null : calendar?.defaultReminders
    : reminders.overrides;
  if (reminders.useDefault && !list) return t("reminderDefault");
  if (!list?.length) return t("noReminder");
  return [...new Set(list.map((reminder) => reminder.minutes))]
    .sort((a, b) => a - b)
    .map((minutes) => formatReminder(minutes, t))
    .join(", ");
};

// The where / which-calendar / who / reminder facts, one row each.
const EventInfo = ({ event, location, organizer, reminders }) => {
  const { t } = useTranslation();
  const calendarDetails = useCalendarInfoDetails(event, t);
  const calendar = useCalendarInfo(event.calendarId, event.provider || "google", event.accountId);

  const organizerName = organizer?.displayName || organizer?.email;
  const organizerEmail = organizer?.displayName ? organizer.email : null;

  return (
    <DetailGroup>
      {location && (
        <DetailRow
          icon={<MapPinIcon {...ICON} />}
          title={location}
          subtitle={t("openInMaps")}
          wrapTitle
          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}`}
          trailing={
            <ExternalLinkIcon
              width={13}
              height={13}
              className="mt-0.5 shrink-0 text-gray-400 dark:text-slate-500"
            />
          }
        />
      )}

      {calendarDetails && (
        <DetailRow
          leading={
            <span aria-hidden="true" className="flex h-[18px] w-4 shrink-0 items-center justify-center">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: calendarDetails.calendarColor }}
              />
            </span>
          }
          title={calendarDetails.calendarName}
          subtitle={[calendarDetails.providerShortLabel, calendarDetails.accountEmail]
            .filter(Boolean)
            .join(" · ")}
        />
      )}

      {organizerName && (
        <DetailRow
          icon={<PersonIcon />}
          title={organizerName}
          subtitle={[t("organizer"), organizerEmail].filter(Boolean).join(" · ")}
        />
      )}

      {reminders && (
        <DetailRow
          icon={<BellOutlineIcon {...ICON} />}
          title={getReminderLabel(reminders, calendar, !event.start?.dateTime, t)}
          wrapTitle
        />
      )}
    </DetailGroup>
  );
};

export default EventInfo;
