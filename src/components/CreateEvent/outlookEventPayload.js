import dayjs from "dayjs";

import { buildOutlookRecurrence } from "../../utils/outlookEventRecurrence";
import { sanitizeEventDescription } from "../../utils/sanitizeEventDescription";
import { DATE_FORMAT } from "./createEventForm";

export const getOutlookEventTimes = (form) => {
  if (form.allDay) {
    return {
      isAllDay: true,
      // Exclusive end, same convention as Google: a one-day event on the
      // 20th ends "on" midnight the 21st.
      start: { dateTime: `${form.startDate}T00:00:00`, timeZone: form.timeZone },
      end: {
        dateTime: `${dayjs(form.endDate).add(1, "day").format(DATE_FORMAT)}T00:00:00`,
        timeZone: form.timeZone,
      },
    };
  }

  return {
    start: { dateTime: `${form.startDate}T${form.startTime}:00`, timeZone: form.timeZone },
    end: { dateTime: `${form.endDate}T${form.endTime}:00`, timeZone: form.timeZone },
  };
};

// Graph supports only one reminder per event (isReminderOn +
// reminderMinutesBeforeStart), unlike Google's list of overrides — the
// earliest-firing one (largest minutes value) is kept when there are several.
export const getReminderFields = (reminders) => {
  if (reminders === null) return {};
  if (!reminders.length) return { isReminderOn: false };
  return {
    isReminderOn: true,
    reminderMinutesBeforeStart: Math.max(...reminders.map(({ minutes }) => minutes)),
  };
};

// Work/school accounts need onlineMeetingProvider set explicitly, or Graph
// rejects it (silently drops isOnlineMeeting too). Personal accounts
// (outlook.com/hotmail.com/live.com) reject that same explicit provider, but
// sending isOnlineMeeting alone lets Graph's undocumented consumer-Teams
// fallback produce a teams.live.com join link — unsupported/unversioned
// behavior Microsoft could change without notice, but it's the only way a
// personal account gets a Teams link at all (confirmed working in the wild,
// e.g. Notion's Outlook integration).
export const getOnlineMeetingFields = (form, supportsTeamsForBusiness) => {
  if (!form.addTeamsMeeting) return {};
  return {
    isOnlineMeeting: true,
    ...(supportsTeamsForBusiness && { onlineMeetingProvider: "teamsForBusiness" }),
  };
};

// The request body for POST /events, plus the calendar it goes to.
export const buildOutlookEventRequest = (form, { supportsTeamsForBusiness = true } = {}) => {
  const description = sanitizeEventDescription(form.description);
  const recurrence = buildOutlookRecurrence(form);
  const title = form.title.trim();
  const location = form.location.trim();

  const body = {
    ...(title && { subject: title }),
    ...(location && { location: { displayName: location } }),
    ...(description && { body: { contentType: "HTML", content: description } }),
    ...getOutlookEventTimes(form),
    ...(recurrence && { recurrence }),
    ...(form.guests.length && {
      attendees: form.guests.map(({ email, name, optional }) => ({
        emailAddress: { address: email, ...(name && { name }) },
        type: optional ? "optional" : "required",
      })),
    }),
    ...getReminderFields(form.reminders),
    ...getOnlineMeetingFields(form, supportsTeamsForBusiness),
  };

  return { calendarId: form.calendarId, body };
};
