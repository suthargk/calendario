import dayjs from "dayjs";

import { getDefaultEventRange } from "../../utils/createEventUrl";
import {
  createDefaultCustomRepeat,
  getCustomRepeatError,
  REPEAT_TYPES,
} from "../../utils/eventRecurrence";
import { getSystemTimeZone } from "../../utils/timeFormat";

export const DATE_FORMAT = "YYYY-MM-DD";
export const TIME_FORMAT = "HH:mm";

// Google caps a reminder at four weeks and an event at five overrides.
export const MAX_REMINDER_MINUTES = 40320;
export const MAX_REMINDERS = 5;

export const toDayjs = (date, time) => dayjs(`${date}T${time}`);

// `initialRange` ({ start, end } in ms) overrides the default hour — used when
// the event was started by dragging out a time range on the day timeline.
export const createInitialForm = ({
  selectedDate,
  initialRange,
  calendarId,
  provider = "google",
  accountId = "default",
}) => {
  const { start, end } = initialRange
    ? { start: dayjs(initialRange.start), end: dayjs(initialRange.end) }
    : getDefaultEventRange(selectedDate);

  return {
    provider,
    // Which connected account of `provider` the event is created in.
    accountId,
    title: "",
    location: "",
    description: "",
    calendarId,
    allDay: false,
    startDate: start.format(DATE_FORMAT),
    startTime: start.format(TIME_FORMAT),
    endDate: end.format(DATE_FORMAT),
    endTime: end.format(TIME_FORMAT),
    timeZone: getSystemTimeZone(),
    repeat: {
      type: REPEAT_TYPES.NONE,
      custom: createDefaultCustomRepeat(start.format(DATE_FORMAT)),
    },
    addMeet: false,
    addTeamsMeeting: false,
    guests: [],
    // Files chosen from disk, as { id, file }; uploaded when the event is created.
    attachments: [],
    // Files already on an event being edited (see editEventForm.js).
    existingAttachments: [],
    // null = the calendar's own default reminders; an array (even an empty
    // one) is an explicit override.
    reminders: null,
    // Google only: "default", "focusTime" or "outOfOffice" (see
    // EventTypeSection), and whether invitations in that time are declined.
    eventType: "default",
    autoDecline: false,
    declineMessage: "",
  };
};

// A new event's form with `prefill` laid over it: any form fields (title,
// location, description, addMeet, reminders, …) plus `durationMinutes`,
// which moves the end to that long after the start.
export const applyPrefill = (form, prefill) => {
  if (!prefill) return form;
  const { durationMinutes, ...fields } = prefill;
  const next = { ...form, ...fields };
  if (Number.isInteger(durationMinutes) && durationMinutes > 0 && !next.allDay) {
    const end = toDayjs(next.startDate, next.startTime).add(durationMinutes, "minute");
    next.endDate = end.format(DATE_FORMAT);
    next.endTime = end.format(TIME_FORMAT);
  }
  return next;
};

const getDurationMinutes = (form) => {
  const minutes = toDayjs(form.endDate, form.endTime).diff(
    toDayjs(form.startDate, form.startTime),
    "minute",
  );
  return minutes > 0 ? minutes : 60;
};

// Moving the start carries the end along so the duration is kept — the same
// behavior as Google Calendar's own editor.
const moveStart = (form, { startDate = form.startDate, startTime = form.startTime }) => {
  if (form.allDay) {
    const spanDays = dayjs(form.endDate).diff(dayjs(form.startDate), "day");
    return {
      ...form,
      startDate,
      endDate: dayjs(startDate).add(Math.max(0, spanDays), "day").format(DATE_FORMAT),
    };
  }

  const end = toDayjs(startDate, startTime).add(getDurationMinutes(form), "minute");
  return {
    ...form,
    startDate,
    startTime,
    endDate: end.format(DATE_FORMAT),
    endTime: end.format(TIME_FORMAT),
  };
};

// A custom rule's default weekday is the start date's own, so it follows the
// start date until the user edits the rule themselves.
const syncCustomRepeat = (previous, next) => {
  if (previous.startDate === next.startDate || next.repeat.customTouched) {
    return next;
  }

  return {
    ...next,
    repeat: {
      ...next.repeat,
      custom: {
        ...next.repeat.custom,
        weekdays: [dayjs(next.startDate).day()],
      },
    },
  };
};

export const formReducer = (form, action) => {
  switch (action.type) {
    case "set":
      return { ...form, ...action.patch };
    case "setStart":
      return syncCustomRepeat(form, moveStart(form, action.patch));
    case "setRepeat":
      return { ...form, repeat: { ...form.repeat, ...action.patch } };
    default:
      return form;
  }
};

export const getFormError = (form) => {
  if (!form.calendarId) return "createEventNoCalendar";

  const isEndInvalid = form.allDay
    ? dayjs(form.endDate).isBefore(dayjs(form.startDate))
    : !toDayjs(form.endDate, form.endTime).isAfter(
        toDayjs(form.startDate, form.startTime),
      );
  if (isEndInvalid) return "createEventEndBeforeStart";

  if (form.repeat.type === REPEAT_TYPES.CUSTOM) {
    return getCustomRepeatError(form.repeat.custom, form.startDate);
  }

  return null;
};
