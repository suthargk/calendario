import dayjs from "dayjs";

import store from "../../../store/reducers";
import { SET_CALENDAR_DATE } from "../../../store/actions";
import {
  deleteEvent,
  deleteFollowingEvents,
  fetchEventForEdit,
  fetchGoogleEventById,
  respondToEvent,
} from "../../../store/services";
import { setCalendarEnabled } from "../../../store/services/calendarList";
import { moveGoogleEvent } from "../../../store/services/eventUpdate";
import { setOutlookCalendarEnabled } from "../../../store/services/outlookCalendarList";
import { meetingLinkFromEvent, setMeetingLink } from "../../../store/services/tasks/taskMeetingLinks";
import { createTask, deleteTask, setTaskCompleted, updateTask } from "../../../store/services/tasks/taskMutations";
import { fetchEventsAPI } from "../../../store/services/utils";
import { getISOReplaceMilliSeconds, getNormalizeRecurrenceStatusListInString } from "../../../utils";
import {
  deleteEventInScope,
  removeEventsFromStore,
} from "../../CalendarEvents/CalendarTabSection/CalendarEventCard/EventCardDetail/parts/useDeleteEvent";
import { createEventCopy } from "../../CalendarEvents/CalendarTabSection/parts/duplicateEvent";
import { saveEventTimes } from "../../CalendarEvents/CalendarTabSection/parts/rescheduleEvent";
import { findCalendarAccount } from "../../CreateEvent/calendarAccounts";
import { createFormFromEvent } from "../../CreateEvent/editEventForm";
import { createEventFromForm } from "../../CreateEvent/useCreateEventSubmit";
import { saveEventEdit } from "../../CreateEvent/useEditEventSubmit";
import { formFromTask, formToDraft } from "../../Tasks/sheet/taskForm";
import { applyChangesToForm, changesTouchForm, isTimeOnlyChange } from "./askForms";
import { eventStart, myResponse } from "./askMatch";
import { DELETE_SCOPE } from "./askRules";
import { currentTask } from "./askTargets";

// Running what the user confirmed, through the same services the app's own
// buttons use. Each runner resolves { undo?, date? } — `undo` when the change
// can honestly be reversed, `date` the day to show afterwards — and rejects
// when the provider refuses.

const noop = () => {};

// Reload the months touched, quietly (no skeleton).
const refreshMonths = (...dates) => {
  const { year, month } = store.getState().calendar;
  const months = new Set([`${year}-${month}`]);
  dates.filter(Boolean).forEach((date) => months.add(`${dayjs(date).year()}-${dayjs(date).month()}`));
  months.forEach((key) => {
    const [y, m] = key.split("-").map(Number);
    fetchEventsAPI(y, m);
  });
};

export const goToDate = (date) => store.dispatch({ type: SET_CALENDAR_DATE, payload: dayjs(date) });

const deleteCreated = (created, { provider, accountId, calendarId }) =>
  deleteEvent({
    setIsLoading: noop,
    eventId: created.id,
    calendarId: calendarId || "primary",
    provider,
    accountId,
  });

// --- Events ------------------------------------------------------------------

export const runCreateEvent = async ({ form, calendarAccounts }) => {
  const account = findCalendarAccount(calendarAccounts, form.provider, form.accountId);
  const { event } = await createEventFromForm(form, account);
  refreshMonths(form.startDate);
  return {
    date: form.startDate,
    undo: async () => {
      await deleteCreated(event, form);
      refreshMonths(form.startDate);
    },
  };
};

// The edit sheet's save for this event with `changes` over its form.
const saveFormEdit = async ({ event, changes, scope, newTimes, addGuests, calendarAccounts }) => {
  const account = findCalendarAccount(calendarAccounts, event.provider, event.accountId);
  const full = await fetchEventForEdit({
    provider: event.provider,
    eventId: event.id,
    calendarId: event.calendarId,
    accountId: event.accountId,
  });
  const initialForm = createFormFromEvent(event, full);
  const form = applyChangesToForm(initialForm, changes, { newTimes, addGuests });
  await saveEventEdit({ form, editing: { event, full, initialForm }, currentAccount: account, scope });

  // Undo puts the old form back over a fresh copy — only for one event, not
  // a whole series, where "back" isn't a single well-defined state.
  const undo =
    scope === "all" && event.recurringEventId
      ? null
      : async () => {
          const fresh = await fetchEventForEdit({
            provider: event.provider,
            eventId: event.id,
            calendarId: event.calendarId,
            accountId: event.accountId,
          });
          const nowForm = createFormFromEvent(event, fresh);
          await saveEventEdit({
            form: { ...initialForm, existingAttachments: nowForm.existingAttachments, attachments: [] },
            editing: { event, full: fresh, initialForm: nowForm },
            currentAccount: account,
          });
          refreshMonths(initialForm.startDate, form.startDate);
        };
  return { date: form.startDate, undo };
};

// Ends a series after `until` (inclusive): Google gets an UNTIL on its rule,
// Outlook a range end — the same cut "delete this and following" makes.
const stopSeriesAfter = async (event, until) => {
  const seriesId = event.recurringEventId || event.id;
  if (event.provider === "outlook") {
    await deleteFollowingEvents({
      setIsLoading: noop,
      provider: "outlook",
      eventId: seriesId,
      occurrenceDate: dayjs(until).add(1, "day").format("YYYY-MM-DD"),
      accountId: event.accountId,
    });
    return;
  }
  const master = await fetchGoogleEventById({ eventId: seriesId, calendarId: event.calendarId, accountId: event.accountId });
  await deleteFollowingEvents({
    setIsLoading: noop,
    eventId: seriesId,
    calendarId: event.calendarId,
    accountId: event.accountId,
    recurrenceCondition: [
      getNormalizeRecurrenceStatusListInString(master, getISOReplaceMilliSeconds(dayjs(until).endOf("day").toDate())),
    ],
  });
};

// Edit or move one event. `newTimes` from computeNewTimes (or null),
// `destination` a calendar to move it to (Google only), `addGuests` resolved.
export const runChangeEvent = async ({
  event,
  changes,
  scope = "this",
  newTimes = null,
  addGuests = [],
  destination = null,
  calendarAccounts,
}) => {
  if (changes.stopAfter) {
    await stopSeriesAfter(event, changes.stopAfter);
    refreshMonths(changes.stopAfter);
    return { date: null, undo: null };
  }

  let result = { date: null, undo: null };
  const onlyTimes = isTimeOnlyChange({ ...changes, calendar: null });
  const touchesForm = changesTouchForm(changes);

  if (onlyTimes && newTimes && !newTimes.allDay && (scope === "this" || !event.recurringEventId)) {
    // Like a drag on the timeline: just the times, guests told as usual.
    const before = { start: eventStart(event).toDate(), end: dayjs(event.end.dateTime || event.end.date).toDate() };
    await saveEventTimes(event, newTimes.start.toDate(), newTimes.end.toDate());
    result = {
      date: newTimes.start.format("YYYY-MM-DD"),
      undo: async () => {
        await saveEventTimes(event, before.start, before.end);
        refreshMonths(before.start, newTimes.start);
      },
    };
  } else if (newTimes || touchesForm) {
    result = await saveFormEdit({ event, changes, scope, newTimes, addGuests, calendarAccounts });
  }

  if (destination) {
    await moveGoogleEvent({
      calendarId: event.calendarId || "primary",
      eventId: event.id,
      destination: destination.id,
      accountId: event.accountId,
    });
    removeEventsFromStore([event]);
    const previousUndo = result.undo;
    result = {
      date: result.date || eventStart(event).format("YYYY-MM-DD"),
      undo: async () => {
        await moveGoogleEvent({
          calendarId: destination.id,
          eventId: event.id,
          destination: event.calendarId || "primary",
          accountId: event.accountId,
        });
        if (previousUndo) await previousUndo();
        refreshMonths(eventStart(event));
      },
    };
  }

  refreshMonths(result.date, eventStart(event));
  return result;
};

// A copy at `newTimes`. Without guests (like Alt-drag on the timeline)
// unless asked; with them it's a full create of the event's form.
export const runDuplicateEvent = async ({ event, newTimes, keepGuests, calendarAccounts }) => {
  let created;
  let where = event;
  if (keepGuests) {
    const full = await fetchEventForEdit({
      provider: event.provider,
      eventId: event.id,
      calendarId: event.calendarId,
      accountId: event.accountId,
    });
    const base = { ...createFormFromEvent(event, full), existingAttachments: [] };
    const form = newTimes
      ? applyChangesToForm(base, { addGuests: [], removeGuests: [], optionalGuests: [], locationMode: "set", notesMode: "set" }, { newTimes })
      : base;
    const account = findCalendarAccount(calendarAccounts, form.provider, form.accountId);
    ({ event: created } = await createEventFromForm(form, account));
    where = form;
  } else {
    const start = newTimes ? newTimes.start : eventStart(event);
    const end = newTimes ? newTimes.end : dayjs(event.end.dateTime || event.end.date);
    created = await createEventCopy(event, start.toDate(), end.toDate());
  }
  const date = (newTimes ? newTimes.start : eventStart(event)).format("YYYY-MM-DD");
  refreshMonths(date);
  return {
    date,
    undo: async () => {
      await deleteCreated(created, {
        provider: where.provider || event.provider,
        accountId: where.accountId || event.accountId,
        calendarId: where.calendarId || event.calendarId,
      });
      refreshMonths(date);
    },
  };
};

export const runDeleteEvent = async ({ event, scope = "this" }) => {
  await deleteEventInScope({ event, scope: event.recurringEventId ? DELETE_SCOPE[scope] : "this_event" });
  removeEventsFromStore([event]);
  refreshMonths(eventStart(event));
  return { date: eventStart(event).format("YYYY-MM-DD"), undo: null };
};

// "all" answers on the series itself, like the card's RSVP for a series.
export const runRsvp = async ({ event, response, scope = "this" }) => {
  const previous = myResponse(event) || "needsAction";
  const respond = (responseStatus) =>
    respondToEvent({
      eventId: scope === "all" && event.recurringEventId ? event.recurringEventId : event.id,
      calendarId: event.calendarId,
      attendees: event.attendees || [],
      responseStatus,
      provider: event.provider || "google",
      accountId: event.accountId,
    });
  await respond(response);
  refreshMonths(eventStart(event));
  return {
    date: eventStart(event).format("YYYY-MM-DD"),
    undo: async () => {
      await respond(previous);
      refreshMonths(eventStart(event));
    },
  };
};

// --- Tasks -------------------------------------------------------------------

export const runCreateTask = async ({ draft, linkEvent = null }) => {
  const created = await createTask(draft);
  if (linkEvent) await setMeetingLink(created.key, meetingLinkFromEvent(linkEvent));
  return {
    date: null,
    undo: async () => {
      const task = currentTask(created.key);
      if (task) await deleteTask(task);
    },
  };
};

export const runEditTask = async ({ task, draft, linkEvent = undefined }) => {
  const before = formToDraft(formFromTask(task));
  if (draft) await updateTask(task, draft);
  if (linkEvent !== undefined) await setMeetingLink(task.key, linkEvent ? meetingLinkFromEvent(linkEvent) : null);
  return {
    date: null,
    undo: draft
      ? async () => {
          const now = currentTask(task.key);
          if (now) await updateTask(now, before);
        }
      : null,
  };
};

export const runCompleteTask = async ({ task, completed }) => {
  await setTaskCompleted(task, completed);
  return {
    date: null,
    undo: async () => {
      const now = currentTask(task.key);
      if (now) await setTaskCompleted(now, !completed);
    },
  };
};

export const runDeleteTask = async ({ task }) => {
  await deleteTask(task);
  return { date: null, undo: null };
};

// --- Calendars ---------------------------------------------------------------

export const runToggleCalendar = async ({ account, calendar, visible }) => {
  const set = (value) =>
    account.provider === "outlook"
      ? setOutlookCalendarEnabled(calendar.id, value, account.accountId)
      : setCalendarEnabled(calendar.id, value, account.accountId);
  await set(visible);
  refreshMonths();
  return {
    date: null,
    undo: async () => {
      await set(!visible);
      refreshMonths();
    },
  };
};
