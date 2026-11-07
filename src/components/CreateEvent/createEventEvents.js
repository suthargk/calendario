export const OPEN_CREATE_EVENT = "calendario:open-create-event";

// The create button and the empty-state prompt live deep in the event list,
// while the sheet they open is mounted once at the top of the calendar screen
// (see CreateEventHost) — a window event links them without threading a
// callback through every level, the same way Settings broadcasts its changes.
export const openCreateEvent = () => window.dispatchEvent(new CustomEvent(OPEN_CREATE_EVENT));

// Same, but with the time range picked on the day timeline (drag to create) so
// the form starts on it instead of the default hour. `start`/`end` are Dates.
export const openCreateEventWithRange = (start, end) =>
  window.dispatchEvent(
    new CustomEvent(OPEN_CREATE_EVENT, {
      detail: { range: { start: start.getTime(), end: end.getTime() } },
    }),
  );

// The same sheet, on its Task tab (the Tasks tab's New Task button).
export const openCreateTask = () =>
  window.dispatchEvent(new CustomEvent(OPEN_CREATE_EVENT, { detail: { kind: "task" } }));

export const OPEN_EDIT_TASK = "calendario:open-edit-task";

// The sheet's Task side, on an existing task (from its detail sheet).
export const openEditTask = (task) =>
  window.dispatchEvent(new CustomEvent(OPEN_EDIT_TASK, { detail: { task } }));

export const OPEN_TASK_DETAIL = "calendario:open-task-detail";

// A task's detail sheet (TaskDetailHost), by key — it follows the task as
// it changes.
export const openTaskDetail = (taskKey) =>
  window.dispatchEvent(new CustomEvent(OPEN_TASK_DETAIL, { detail: { taskKey } }));

export const OPEN_EDIT_EVENT = "calendario:open-edit-event";

// Opens the same sheet on an existing event (one from the event list, as
// stored — see CreateEventHost, which loads the rest of it).
export const openEditEvent = (event) =>
  window.dispatchEvent(new CustomEvent(OPEN_EDIT_EVENT, { detail: { event } }));

export const OPEN_DUPLICATE_EVENT = "calendario:open-duplicate-event";

// Opens the sheet as a new event pre-filled from an existing one (its title,
// times, place, notes, guests and reminders) — created only once saved.
export const openDuplicateEvent = (event) =>
  window.dispatchEvent(new CustomEvent(OPEN_DUPLICATE_EVENT, { detail: { event } }));

export const SHOW_APP_TOAST = "calendario:show-app-toast";

// A short confirmation (or, with tone "error", a failure) in the same pill
// the sheet shows after saving — for actions taken outside the sheet.
export const showAppToast = (text, tone = "success") =>
  window.dispatchEvent(new CustomEvent(SHOW_APP_TOAST, { detail: { text, tone } }));
