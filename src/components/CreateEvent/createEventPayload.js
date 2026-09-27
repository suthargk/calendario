import dayjs from "dayjs";

import { buildRecurrence } from "../../utils/eventRecurrence";
import { sanitizeEventDescription } from "../../utils/sanitizeEventDescription";
import { DATE_FORMAT } from "./createEventForm";

export const getEventTimes = (form) => {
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

// Two identical overrides are the same reminder; Google is sent one of them.
export const getReminders = (reminders) => {
  if (reminders === null) return { useDefault: true };

  const seen = new Set();
  const overrides = reminders
    .map(({ method, minutes }) => ({ method, minutes }))
    .filter(({ method, minutes }) => {
      const key = `${method}:${minutes}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  return { useDefault: false, overrides };
};

// The request body for events.insert, plus the query options it needs.
// `attachments` are the Drive files already uploaded for this event.
export const buildGoogleEventRequest = (form, attachments = []) => {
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
      attendees: form.guests.map(({ email, name, optional }) => ({
        email,
        ...(name && { displayName: name }),
        ...(optional && { optional: true }),
      })),
    }),
    reminders: getReminders(form.reminders),
    ...(attachments.length && { attachments }),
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
    supportsAttachments: attachments.length ? true : undefined,
    // Invitations only go out when there's someone to invite.
    sendUpdates: form.guests.length ? "all" : "none",
  };
};
