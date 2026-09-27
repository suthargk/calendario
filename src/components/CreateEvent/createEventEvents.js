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

export const OPEN_EDIT_EVENT = "calendario:open-edit-event";

// Opens the same sheet on an existing event (one from the event list, as
// stored — see CreateEventHost, which loads the rest of it).
export const openEditEvent = (event) =>
  window.dispatchEvent(new CustomEvent(OPEN_EDIT_EVENT, { detail: { event } }));
