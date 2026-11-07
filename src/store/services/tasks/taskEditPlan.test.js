import { describe, expect, it } from "vitest";

import { diffSubtasks, diffTaskFields, hasSubtaskChanges } from "./taskEditPlan";

const original = {
  title: "Review PR",
  notes: "",
  dueDate: "2026-10-10",
  reminder: null,
  important: false,
  recurrence: { unit: "week", interval: 1, weekdays: [6] },
  subtasks: [
    { id: "s1", title: "Test refresh", completed: false },
    { id: "s2", title: "Edge cases", completed: true },
  ],
};

describe("diffTaskFields", () => {
  it("returns only what changed", () => {
    expect(diffTaskFields(original, { ...original, title: "Review PR #12", important: true })).toEqual({
      title: "Review PR #12",
      important: true,
    });
  });

  it("compares repeat rules by value", () => {
    expect(diffTaskFields(original, { ...original, recurrence: { unit: "week", interval: 1, weekdays: [6] } })).toEqual({});
    expect(diffTaskFields(original, { ...original, recurrence: null })).toEqual({ recurrence: null });
  });

  it("treats clearing a due date as a change", () => {
    expect(diffTaskFields(original, { ...original, dueDate: null })).toEqual({ dueDate: null });
  });
});

describe("diffSubtasks", () => {
  it("finds added, removed and changed subtasks", () => {
    const plan = diffSubtasks(original.subtasks, [
      { id: "s1", title: "Test token refresh ", completed: true },
      { title: "Ship it", completed: false },
      { title: "   " },
    ]);
    expect(plan).toEqual({
      added: [{ title: "Ship it", completed: false }],
      removed: ["s2"],
      changed: [{ id: "s1", title: "Test token refresh", completed: true }],
    });
    expect(hasSubtaskChanges(plan)).toBe(true);
  });

  it("counts an emptied subtask as removed", () => {
    expect(diffSubtasks(original.subtasks, [{ id: "s1", title: "" }, original.subtasks[1]]).removed).toEqual(["s1"]);
  });

  it("finds nothing when nothing changed", () => {
    expect(hasSubtaskChanges(diffSubtasks(original.subtasks, original.subtasks))).toBe(false);
  });
});
