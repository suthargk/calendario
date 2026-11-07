import { describe, expect, it } from "vitest";

import {
  createTaskForm,
  formToDraft,
  getTaskFormError,
  nextMonday,
  pickTarget,
  quickDueDates,
  reminderPresets,
  taskFormReducer,
} from "./taskForm";

const google = {
  key: "google:default",
  provider: "google",
  accountProvider: "google",
  accountId: "default",
  lists: [{ id: "L1", title: "My Tasks", isDefault: true }, { id: "L2", title: "Personal" }],
};
const outlook = {
  key: "outlook:default",
  provider: "microsoft",
  accountProvider: "outlook",
  accountId: "default",
  lists: [{ id: "M2", title: "Calendario" }, { id: "M1", title: "Tasks", isDefault: true }],
};

describe("quick picks", () => {
  it("finds next Monday", () => {
    expect(nextMonday("2026-10-10")).toBe("2026-10-12"); // Sat
    expect(nextMonday("2026-10-12")).toBe("2026-10-19"); // Mon → a week on
    expect(nextMonday("2026-10-11")).toBe("2026-10-12"); // Sun
  });

  it("offers today, tomorrow and next week", () => {
    expect(quickDueDates("2026-12-31")).toEqual({ today: "2026-12-31", tomorrow: "2027-01-01", nextWeek: "2027-01-04" });
  });

  it("offers 'later today' only while it's still today and not too late", () => {
    const afternoon = reminderPresets(new Date(2026, 9, 10, 16, 10));
    expect(afternoon.map((p) => p.id)).toEqual(["later", "tomorrow", "nextWeek"]);
    expect(new Date(afternoon[0].at).getHours()).toBe(19);
    expect(new Date(afternoon[1].at)).toEqual(new Date(2026, 9, 11, 9, 0));
    expect(new Date(afternoon[2].at)).toEqual(new Date(2026, 9, 12, 9, 0));
    expect(reminderPresets(new Date(2026, 9, 10, 21, 0)).map((p) => p.id)).toEqual(["tomorrow", "nextWeek"]);
  });
});

describe("creating the draft", () => {
  it("opens on the last account and list used, if still there", () => {
    expect(pickTarget([google, outlook], { accountKey: "outlook:default", listId: "M2" })).toEqual({ target: outlook, listId: "M2" });
    expect(pickTarget([google, outlook], { accountKey: "outlook:default", listId: "gone" }).listId).toBe("M1");
    expect(pickTarget([google, outlook], { accountKey: "outlook:old" })).toEqual({ target: google, listId: "L1" });
  });

  it("is due on the selected day, or today if that's past", () => {
    expect(createTaskForm({ targets: [google], selectedDate: "2026-10-12", today: "2026-10-10" }).dueDate).toBe("2026-10-12");
    expect(createTaskForm({ targets: [google], selectedDate: "2026-10-01", today: "2026-10-10" }).dueDate).toBe("2026-10-10");
  });
});

describe("taskFormReducer", () => {
  const base = createTaskForm({ targets: [google, outlook], today: "2026-10-10", selectedDate: "2026-10-10" });

  it("switches account and picks that account's default list", () => {
    const next = taskFormReducer(base, { type: "setTarget", target: outlook });
    expect(next).toMatchObject({ provider: "microsoft", accountProvider: "outlook", listId: "M1" });
  });

  it("drops the repeat with the due date, and moves a preset along with it", () => {
    const weekly = taskFormReducer(base, { type: "setRecurrence", recurrence: { unit: "week", interval: 1, weekdays: [6] }, today: "2026-10-10" });
    expect(taskFormReducer(weekly, { type: "setDue", dueDate: "2026-10-12" }).recurrence).toEqual({ unit: "week", interval: 1, weekdays: [1] });
    expect(taskFormReducer(weekly, { type: "setDue", dueDate: null })).toMatchObject({ dueDate: null, recurrence: null });
  });

  it("keeps a custom repeat when the due date moves", () => {
    const custom = { unit: "week", interval: 2, weekdays: [1, 4] };
    const form = taskFormReducer(base, { type: "setRecurrence", recurrence: custom, today: "2026-10-10" });
    expect(taskFormReducer(form, { type: "setDue", dueDate: "2026-10-20" }).recurrence).toEqual(custom);
  });

  it("gives a repeat without a due date today as its due date", () => {
    const noDue = { ...base, dueDate: null };
    expect(taskFormReducer(noDue, { type: "setRecurrence", recurrence: { unit: "day", interval: 1 }, today: "2026-10-10" }).dueDate).toBe("2026-10-10");
  });

  it("adds, edits and removes subtasks", () => {
    let form = taskFormReducer(base, { type: "addSubtask", title: "One" });
    form = taskFormReducer(form, { type: "addSubtask", title: "Two" });
    form = taskFormReducer(form, { type: "updateSubtask", index: 0, patch: { completed: true } });
    form = taskFormReducer(form, { type: "removeSubtask", index: 1 });
    expect(form.subtasks).toEqual([{ title: "One", completed: true }]);
  });
});

describe("validation and the draft sent", () => {
  it("needs a title and a list", () => {
    const form = createTaskForm({ targets: [google], today: "2026-10-10" });
    expect(getTaskFormError(form)).toBe("taskTitleRequired");
    expect(getTaskFormError({ ...form, title: "x" })).toBeNull();
    expect(getTaskFormError({ ...form, title: "x", listId: null })).toBe("taskListRequired");
  });

  it("leaves out what Google can't keep", () => {
    const form = { ...createTaskForm({ targets: [google], today: "2026-10-10" }), title: " Pay rent ", important: true, reminder: "2026-10-10T13:00:00.000Z" };
    expect(formToDraft(form)).toMatchObject({ title: "Pay rent", important: false, reminder: null });
    expect(formToDraft({ ...form, provider: "microsoft" })).toMatchObject({ important: true, reminder: "2026-10-10T13:00:00.000Z" });
  });
});
