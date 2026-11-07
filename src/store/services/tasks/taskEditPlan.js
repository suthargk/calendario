// What an edit changed, worked out before anything is sent: which of the
// task's own fields differ, and what happened to its subtasks / steps.
// Pure, so taskMutations.js can turn it into the fewest requests.

export const EDITABLE_FIELDS = ["title", "notes", "dueDate", "reminder", "important", "recurrence"];

const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

// The fields of `draft` that differ from `original` ({} when nothing did).
export const diffTaskFields = (original, draft) =>
  Object.fromEntries(
    EDITABLE_FIELDS.filter((field) => field in draft && !same(original[field], draft[field])).map(
      (field) => [field, draft[field] ?? null],
    ),
  );

// Subtasks with an `id` are existing ones; without, new. Resolves
// { added: [{ title, completed }], removed: [id], changed: [{ id, title, completed }] }.
// Blank new ones are dropped; an existing one emptied counts as removed.
export const diffSubtasks = (original = [], draft = []) => {
  const kept = new Map(
    draft.filter((item) => item.id && item.title.trim()).map((item) => [item.id, item]),
  );
  return {
    added: draft
      .filter((item) => !item.id && item.title.trim())
      .map(({ title, completed }) => ({ title: title.trim(), completed: !!completed })),
    removed: original.filter((item) => !kept.has(item.id)).map((item) => item.id),
    changed: original
      .filter((item) => kept.has(item.id))
      .map((item) => ({ before: item, after: kept.get(item.id) }))
      .filter(
        ({ before, after }) =>
          before.title !== after.title.trim() || !!before.completed !== !!after.completed,
      )
      .map(({ after }) => ({ id: after.id, title: after.title.trim(), completed: !!after.completed })),
  };
};

export const hasSubtaskChanges = ({ added, removed, changed }) =>
  added.length > 0 || removed.length > 0 || changed.length > 0;
