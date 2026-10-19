import dayjs from "dayjs";
import timezone from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";

import { buildRecurrence, createDefaultCustomRepeat, REPEAT_TYPES } from "../../utils/eventRecurrence";
import { buildOutlookRecurrence } from "../../utils/outlookEventRecurrence";
import { sanitizeEventDescription } from "../../utils/sanitizeEventDescription";
import { getSystemTimeZone } from "../../utils/timeFormat";
import { DATE_FORMAT, TIME_FORMAT } from "./createEventForm";
import { getEventTimes, getReminders } from "./createEventPayload";
import { getOnlineMeetingFields, getOutlookEventTimes, getReminderFields } from "./outlookEventPayload";

dayjs.extend(utc);
dayjs.extend(timezone);

// Editing reuses the create-event form: the event is read into the same form
// shape, and on save only the fields that differ from what it was opened
// with are sent (events.patch / Graph PATCH), so anything the form can't
// represent — or simply wasn't touched — stays exactly as it was.

const TIME_KEYS = ["allDay", "startDate", "startTime", "endDate", "endTime", "timeZone"];

const isValidTimeZone = (zone) => {
  if (!zone) return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: zone });
    return true;
  } catch {
    return false;
  }
};

const escapeHtml = (text) =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

// The description editor seeds itself with innerHTML, so the event's body is
// first cut down to the small, inert subset it edits (see
// sanitizeEventDescription). Outlook bodies are whole HTML documents, whose
// <head>/<style> contents would otherwise come through as text; a
// plain-text Google description keeps its line breaks.
export const toEditorHtml = (raw) => {
  if (!raw) return "";
  if (!/<[a-z][\s\S]*>/i.test(raw)) return escapeHtml(raw).replace(/\r?\n/g, "<br>");

  const doc = new DOMParser().parseFromString(raw, "text/html");
  doc.querySelectorAll("head, style, script, title, meta, template").forEach((node) => node.remove());
  return sanitizeEventDescription(doc.body.innerHTML);
};

// An end the API stores as exclusive (the day after an all-day event's last
// day), as the form's inclusive last day.
const inclusiveEnd = (date) => dayjs(date).subtract(1, "day").format(DATE_FORMAT);

// Start/end as the form holds them: a wall-clock date and time in the
// event's own zone. Google events carry an IANA zone; Graph's are Windows
// zone names, so an Outlook event is shown in the local zone (it's asked
// for in UTC — see fetchEventForEdit).
export const readEventTimes = (provider, full) => {
  if (provider === "outlook") {
    if (full.isAllDay) {
      return {
        allDay: true,
        startDate: full.start.dateTime.slice(0, 10),
        startTime: "09:00",
        endDate: inclusiveEnd(full.end.dateTime.slice(0, 10)),
        endTime: "10:00",
        timeZone: getSystemTimeZone(),
      };
    }
    const zone = getSystemTimeZone();
    const start = dayjs.utc(full.start.dateTime).tz(zone);
    const end = dayjs.utc(full.end.dateTime).tz(zone);
    return {
      allDay: false,
      startDate: start.format(DATE_FORMAT),
      startTime: start.format(TIME_FORMAT),
      endDate: end.format(DATE_FORMAT),
      endTime: end.format(TIME_FORMAT),
      timeZone: zone,
    };
  }

  if (full.start.date) {
    return {
      allDay: true,
      startDate: full.start.date,
      startTime: "09:00",
      endDate: inclusiveEnd(full.end?.date || full.start.date),
      endTime: "10:00",
      timeZone: isValidTimeZone(full.start.timeZone) ? full.start.timeZone : getSystemTimeZone(),
    };
  }

  const zone = isValidTimeZone(full.start.timeZone) ? full.start.timeZone : getSystemTimeZone();
  const start = dayjs(full.start.dateTime).tz(zone);
  const end = dayjs(full.end?.dateTime || full.start.dateTime).tz(zone);
  return {
    allDay: false,
    startDate: start.format(DATE_FORMAT),
    startTime: start.format(TIME_FORMAT),
    endDate: end.format(DATE_FORMAT),
    endTime: end.format(TIME_FORMAT),
    timeZone: zone,
  };
};

// The guest list the form edits: everyone invited except this calendar
// itself, the organizer and rooms, which are carried over untouched on save.
const readGuests = (provider, full) =>
  provider === "outlook"
    ? (full.attendees || [])
        .filter(({ emailAddress, type }) => emailAddress?.address && type !== "resource")
        .map(({ emailAddress, type }) => ({
          email: emailAddress.address.toLowerCase(),
          ...(emailAddress.name && emailAddress.name !== emailAddress.address && { name: emailAddress.name }),
          optional: type === "optional",
        }))
    : (full.attendees || [])
        .filter(({ email, self, resource, organizer }) => email && !self && !resource && !organizer)
        .map(({ email, displayName, optional }) => ({
          email: email.toLowerCase(),
          ...(displayName && { name: displayName }),
          optional: Boolean(optional),
        }));

const readReminders = (provider, full) => {
  if (provider === "outlook") {
    return full.isReminderOn
      ? [{ id: crypto.randomUUID(), method: "popup", minutes: full.reminderMinutesBeforeStart }]
      : [];
  }
  if (!full.reminders || full.reminders.useDefault) return null;
  return (full.reminders.overrides || []).map(({ method, minutes }) => ({
    id: crypto.randomUUID(),
    method: method || "popup",
    minutes,
  }));
};

// The files already on the event, as the attachments section lists them.
// A Google attachment is a Drive link (fileUrl is its one required, unique
// field); an Outlook one is the file itself, with no link to open it by.
const readAttachments = (provider, full) =>
  provider === "outlook"
    ? (full.attachments || []).map(({ id, name, size }) => ({
        id,
        name,
        size: typeof size === "number" ? size : null,
        url: null,
      }))
    : (full.attachments || [])
        .filter(({ fileUrl }) => fileUrl)
        .map(({ fileUrl, title }) => ({ id: fileUrl, name: title || fileUrl, size: null, url: fileUrl }));

const hasGoogleMeet = (full) =>
  full.conferenceData?.conferenceSolution?.key?.type === "hangoutsMeet" ||
  /meet\.google\.com/.test(full.hangoutLink || "");

// The form for an event opened for editing. `event` is the list's copy
// (which account and calendar it's in); `full` the provider's own record.
export const createFormFromEvent = (event, full) => {
  const provider = event.provider === "outlook" ? "outlook" : "google";
  const times = readEventTimes(provider, full);

  return {
    provider,
    accountId: event.accountId,
    calendarId: event.calendarId,
    title: (provider === "outlook" ? full.subject : full.summary) || "",
    location: (provider === "outlook" ? full.location?.displayName : full.location) || "",
    description: toEditorHtml(provider === "outlook" ? full.body?.content : full.description),
    ...times,
    // A recurring event's rule isn't edited here (the Repeat row is locked),
    // so the form only ever turns a one-off event into a series.
    repeat: {
      type: REPEAT_TYPES.NONE,
      custom: createDefaultCustomRepeat(times.startDate),
    },
    addMeet: provider === "google" && hasGoogleMeet(full),
    addTeamsMeeting: provider === "outlook" && Boolean(full.isOnlineMeeting),
    guests: readGuests(provider, full),
    // New files to upload; the ones already on the event are listed apart,
    // and only ever removed.
    attachments: [],
    existingAttachments: readAttachments(provider, full),
    reminders: readReminders(provider, full),
  };
};

const hasChanged = (initial, form, keys) =>
  keys.some((key) => JSON.stringify(initial[key]) !== JSON.stringify(form[key]));

// Saving "all events" of a series moves the series' own first occurrence by
// as many days as this one was moved, at the form's new times — the same
// thing Google Calendar does — rather than dragging the whole series onto
// this occurrence's date.
const getSeriesTimes = (initial, form, seriesTimes) => {
  const dayShift = dayjs(form.startDate).diff(dayjs(initial.startDate), "day");
  const spanDays = dayjs(form.endDate).diff(dayjs(form.startDate), "day");
  const startDate = dayjs(seriesTimes.startDate).add(dayShift, "day").format(DATE_FORMAT);

  return {
    ...form,
    startDate,
    endDate: dayjs(startDate).add(spanDays, "day").format(DATE_FORMAT),
  };
};

// The event's own attachments the user took off in the form.
export const getRemovedAttachments = (initial, form) =>
  (initial.existingAttachments || []).filter(
    ({ id }) => !form.existingAttachments.some((kept) => kept.id === id),
  );

const isNewSeries = (form) => form.repeat.type !== REPEAT_TYPES.NONE;

// events.patch body and options. `series` is the series master's times when
// the change applies to every occurrence; `attachments` are Drive files
// uploaded for this save.
export const buildGoogleEventPatch = (initial, form, { full, series = null, attachments = [] }) => {
  const body = {};
  const timeForm = series ? getSeriesTimes(initial, form, series) : form;

  if (hasChanged(initial, form, ["title"])) body.summary = form.title.trim();
  if (hasChanged(initial, form, ["location"])) body.location = form.location.trim();
  if (hasChanged(initial, form, ["description"])) {
    body.description = sanitizeEventDescription(form.description);
  }

  // A new rule needs the start's zone alongside it, so the times go too.
  if (isNewSeries(form)) body.recurrence = buildRecurrence(timeForm);
  if (body.recurrence || hasChanged(initial, form, TIME_KEYS)) {
    Object.assign(body, getEventTimes(timeForm));
  }

  if (hasChanged(initial, form, ["guests"])) {
    const original = full.attendees || [];
    const byEmail = new Map(original.map((attendee) => [attendee.email?.toLowerCase(), attendee]));
    body.attendees = [
      ...original.filter(({ self, resource, organizer }) => self || resource || organizer),
      ...form.guests.map(({ email, name, optional }) => ({
        // Keeps what Google knows about someone already invited (their RSVP).
        ...byEmail.get(email.toLowerCase()),
        email,
        ...(name && { displayName: name }),
        optional: Boolean(optional),
      })),
    ];
  }

  if (hasChanged(initial, form, ["reminders"])) body.reminders = getReminders(form.reminders);

  const isMeetChanged = hasChanged(initial, form, ["addMeet"]);
  if (isMeetChanged) {
    body.conferenceData = form.addMeet
      ? {
          createRequest: {
            requestId: crypto.randomUUID(),
            conferenceSolutionKey: { type: "hangoutsMeet" },
          },
        }
      : null;
  }

  // Removed files are dropped by what the form opened with, so anything
  // only the series master has (when saving "all events") is kept.
  const removedUrls = getRemovedAttachments(initial, form).map(({ id }) => id);
  if (attachments.length || removedUrls.length) {
    body.attachments = [
      ...(full.attachments || []).filter(({ fileUrl }) => !removedUrls.includes(fileUrl)),
      ...attachments,
    ];
  }

  const hasGuests =
    form.guests.length > 0 ||
    (full.attendees || []).some(({ self, resource }) => !self && !resource);

  return {
    body,
    conferenceDataVersion: isMeetChanged ? 1 : 0,
    supportsAttachments: body.attachments ? true : undefined,
    // Guests hear about the change; an event with nobody else on it sends nothing.
    sendUpdates: hasGuests ? "all" : "none",
  };
};

// Graph PATCH body. `series` as for buildGoogleEventPatch.
export const buildOutlookEventPatch = (
  initial,
  form,
  { series = null, supportsTeamsForBusiness = true },
) => {
  const body = {};
  const timeForm = series ? getSeriesTimes(initial, form, series) : form;

  if (hasChanged(initial, form, ["title"])) body.subject = form.title.trim();
  if (hasChanged(initial, form, ["location"])) {
    body.location = { displayName: form.location.trim() };
  }
  if (hasChanged(initial, form, ["description"])) {
    body.body = { contentType: "HTML", content: sanitizeEventDescription(form.description) };
  }

  if (isNewSeries(form)) body.recurrence = buildOutlookRecurrence(timeForm);
  if (body.recurrence || hasChanged(initial, form, TIME_KEYS)) {
    // isAllDay spelled out both ways: switching off all-day has to say so.
    Object.assign(body, { isAllDay: form.allDay, ...getOutlookEventTimes(timeForm) });
  }

  if (hasChanged(initial, form, ["guests"])) {
    body.attendees = form.guests.map(({ email, name, optional }) => ({
      emailAddress: { address: email, ...(name && { name }) },
      type: optional ? "optional" : "required",
    }));
  }

  if (hasChanged(initial, form, ["reminders"])) Object.assign(body, getReminderFields(form.reminders));

  if (hasChanged(initial, form, ["addTeamsMeeting"])) {
    Object.assign(
      body,
      form.addTeamsMeeting
        ? getOnlineMeetingFields(form, supportsTeamsForBusiness)
        : { isOnlineMeeting: false },
    );
  }

  return { body };
};
