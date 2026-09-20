import dayjs from "dayjs";

import { buildRecurrence } from "../../utils/eventRecurrence";
import { sanitizeEventDescription } from "../../utils/sanitizeEventDescription";
import { DATE_FORMAT } from "./createEventForm";

const getEventTimes = (form) => {
  if (form.allDay) {
    return {
      start: { date: form.startDate },
      // All-day ends are exclusive in Google's API: a one-day event on the
      // 20th ends "on" the 21st.
      end: { date: dayjs(form.endDate).add(1, "day").format(DATE_FORMAT) },
    };
  }

  // Wall-clock time plus an explicit zone — Google resolves the offset
  // itself (including DST) and needs the zone anyway for a recurring series.
  return {
    start: {
      dateTime: `${form.startDate}T${form.startTime}:00`,
      timeZone: form.timeZone,
    },
    end: {
      dateTime: `${form.endDate}T${form.endTime}:00`,
      timeZone: form.timeZone,
    },
  };
};

const getReminders = (reminders) =>
  reminders === null
    ? { useDefault: true }
    : {
        useDefault: false,
        overrides: reminders.map(({ method, minutes }) => ({ method, minutes })),
      };

// The request body for events.insert, plus the query options it needs.
export const buildGoogleEventRequest = (form) => {
  const description = sanitizeEventDescription(form.description);
  const recurrence = buildRecurrence(form);
  const title = form.title.trim();
  const location = form.location.trim();

  const body = {
    ...(title && { summary: title }),
    ...(location && { location }),
    ...(description && { description }),
    ...getEventTimes(form),
    ...(recurrence && { recurrence }),
    ...(form.guests.length && {
      attendees: form.guests.map((email) => ({ email })),
    }),
    reminders: getReminders(form.reminders),
    ...(form.addMeet && {
      conferenceData: {
        createRequest: {
          requestId: crypto.randomUUID(),
          conferenceSolutionKey: { type: "hangoutsMeet" },
        },
      },
    }),
  };

  return {
    calendarId: form.calendarId,
    body,
    conferenceDataVersion: form.addMeet ? 1 : 0,
    // Invitations only go out when there's someone to invite.
    sendUpdates: form.guests.length ? "all" : "none",
  };
};
