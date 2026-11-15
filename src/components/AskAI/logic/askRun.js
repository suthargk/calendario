import {
  goToDate,
  runChangeEvent,
  runCompleteTask,
  runCreateEvent,
  runCreateTask,
  runDeleteEvent,
  runDeleteTask,
  runDuplicateEvent,
  runEditTask,
  runRsvp,
  runToggleCalendar,
} from "./askActions";
import { applySetting } from "./askSettings";

// Running one item the sheet shows. Resolves
//   { undo?, date?, events?, tasks?, failed? }
// `events`/`tasks` are what was acted on ("previous" for the next request),
// `failed` the rows the provider refused. `app` holds the callbacks into the
// rest of the popup (navigation, search, settings context).

const selectedRows = (item) => (item.rows || []).filter((row) => row.ok && row.selected);

const combineUndo = (undos) => {
  const list = undos.filter(Boolean);
  if (!list.length) return null;
  // Newest first, like a stack.
  return async () => {
    for (const undo of [...list].reverse()) await undo();
  };
};

// One row after another — a bulk change shouldn't hit the API in parallel
// bursts — collecting each row's result.
const runRows = async (rows, run) => {
  const undos = [];
  const done = [];
  const failed = [];
  let date = null;
  for (const row of rows) {
    try {
      const result = await run(row);
      undos.push(result?.undo);
      date = date || result?.date || null;
      done.push(row);
    } catch (error) {
      console.log("Ask could not run a row:", error);
      failed.push({ row, error });
    }
  }
  return { undo: combineUndo(undos), date, events: done.map((row) => row.event), failed };
};

export const runItem = async (item, app) => {
  const { step } = item;
  const scope = item.scope?.value || "this";

  switch (item.op) {
    case "create_event": {
      const result = await runCreateEvent({ form: item.form, calendarAccounts: app.calendarAccounts });
      return { ...result, events: [] };
    }
    case "edit_event":
    case "move_event": {
      const changes = item.addGuests?.length ? { ...step.changes } : step.changes;
      return runRows(selectedRows(item), (row) =>
        runChangeEvent({
          event: row.event,
          changes,
          scope,
          newTimes: row.newTimes,
          addGuests: item.addGuests || [],
          destination: row.destination,
          calendarAccounts: app.calendarAccounts,
        }),
      );
    }
    case "duplicate_event":
      return runRows(selectedRows(item), (row) =>
        runDuplicateEvent({
          event: row.event,
          newTimes: row.newTimes,
          keepGuests: Boolean(step.changes?.keepGuests),
          calendarAccounts: app.calendarAccounts,
        }),
      );
    case "delete_event": {
      const result = await runRows(selectedRows(item), (row) => runDeleteEvent({ event: row.event, scope }));
      // Someone else's events the user chose to decline instead.
      const declines = (item.rows || []).filter((row) => row.declineInstead);
      if (declines.length) {
        const declined = await runRows(declines, (row) => runRsvp({ event: row.event, response: "declined" }));
        return { ...result, failed: [...result.failed, ...declined.failed] };
      }
      return result;
    }
    case "rsvp":
      return runRows(selectedRows(item), (row) => runRsvp({ event: row.event, response: step.rsvp, scope }));
    case "open_event": {
      const { event } = selectedRows(item)[0];
      app.openEvent(event);
      return { events: [event], closes: true };
    }
    case "join_meeting": {
      const { event } = selectedRows(item)[0];
      window.open(event.hangoutLink, "_blank", "noopener");
      return { events: [event] };
    }
    case "copy_link": {
      const { event } = selectedRows(item)[0];
      await navigator.clipboard.writeText(event.htmlLink || event.hangoutLink || "");
      return { events: [event] };
    }
    case "open_in_provider": {
      const { event } = selectedRows(item)[0];
      if (event.htmlLink) window.open(event.htmlLink, "_blank", "noopener");
      return { events: [event] };
    }
    case "create_task": {
      const draft = {
        provider: item.form.provider,
        accountId: item.form.accountId,
        listId: item.form.listId,
        title: item.form.title.trim(),
        notes: (item.form.notes || "").trim(),
        dueDate: item.form.dueDate,
        reminder: item.form.provider === "microsoft" ? item.form.reminder : null,
        important: item.form.provider === "microsoft" ? item.form.important : false,
        recurrence: item.form.dueDate ? item.form.recurrence : null,
        subtasks: item.form.subtasks || [],
      };
      const result = await runCreateTask({ draft, linkEvent: item.linkEvent });
      return { ...result, tasks: [] };
    }
    case "edit_task":
    case "complete_task":
    case "reopen_task":
    case "delete_task": {
      const rows = item.taskRows.filter((row) => row.selected);
      const undos = [];
      const failed = [];
      for (const { task } of rows) {
        try {
          let result;
          if (item.op === "edit_task") result = await runEditTask({ task, draft: item.draft, linkEvent: item.linkEvent });
          else if (item.op === "delete_task") result = await runDeleteTask({ task });
          else result = await runCompleteTask({ task, completed: item.op === "complete_task" });
          undos.push(result.undo);
        } catch (error) {
          console.log("Ask could not change a task:", error);
          failed.push({ row: { task }, error });
        }
      }
      return { undo: combineUndo(undos), tasks: rows.map(({ task }) => task), failed };
    }
    case "set_setting": {
      const result = await applySetting(step.setting, app.settingsContext);
      if (!result) throw Object.assign(new Error("setting"), { askReason: "askSettingValue" });
      return { undo: result.undo, settingValue: result.value };
    }
    case "toggle_calendar":
      return runToggleCalendar({ account: item.account, calendar: item.calendar, visible: step.calendar.visible });
    case "search":
      app.openSearch(item.query);
      return { closes: true };
    case "go_to_date":
      goToDate(step.date);
      app.setTab?.("Meetings");
      return { date: step.date, closes: true };
    case "open_tab":
      // Holidays live at the top of Meetings now.
      app.setTab?.(step.tab === "tasks" ? "Tasks" : step.tab === "insights" ? "Insights" : "Meetings");
      return { closes: true };
    case "open_settings":
      app.openSettings();
      return { closes: true };
    case "sync":
      app.syncNow();
      return { closes: true };
    default:
      return {};
  }
};
