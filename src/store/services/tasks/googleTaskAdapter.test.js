import { describe, expect, it } from "vitest";

import {
  fromGoogleList,
  fromGoogleTask,
  nestGoogleSubtasks,
  toGoogleTask,
  toGoogleTaskPatch,
} from "./googleTaskAdapter";

const list = fromGoogleList({ id: "L1", title: "My Tasks" }, { accountId: "default" });
const ctx = { accountId: "default", list };

const raw = (fields) => ({
  kind: "tasks#task",
  id: "t1",
  etag: '"abc"',
  title: "Renew domain",
  updated: "2026-10-08T09:15:00.000Z",
  status: "needsAction",
  position: "00000000000000000001",
  ...fields,
});

describe("fromGoogleTask", () => {
  it("keeps the due date as the date Google wrote, never shifted by the local zone", () => {
    // Midnight UTC is Oct 9 evening in New York (the test zone) — the task is
    // still due Oct 10.
    const task = fromGoogleTask(raw({ due: "2026-10-10T00:00:00.000Z" }), ctx);
    expect(task.dueDate).toBe("2026-10-10");
    expect(task.dueTime).toBeNull();
  });

  it("ignores any time Google sends with the due date", () => {
    expect(fromGoogleTask(raw({ due: "2026-10-10T23:30:00.000Z" }), ctx).dueDate).toBe("2026-10-10");
  });

  it("has no due date, reminder, importance or repeat when Google has none", () => {
    const task = fromGoogleTask(raw({}), ctx);
    expect(task).toMatchObject({
      dueDate: null,
      reminder: null,
      important: false,
      recurrence: null,
      provider: "google",
      key: "google:default:t1",
      listId: "L1",
      listName: "My Tasks",
      listColor: list.color,
    });
  });

  it("maps completion and its time", () => {
    const task = fromGoogleTask(
      raw({ status: "completed", completed: "2026-10-09T14:00:00.000Z" }),
      ctx,
    );
    expect(task.completed).toBe(true);
    expect(task.completedAt).toBe("2026-10-09T14:00:00.000Z");
  });

  it("links back to the task, falling back to Google Tasks itself", () => {
    expect(fromGoogleTask(raw({ webViewLink: "https://tasks.google.com/task/x" }), ctx).webLink).toBe(
      "https://tasks.google.com/task/x",
    );
    expect(fromGoogleTask(raw({}), ctx).webLink).toBe("https://tasks.google.com/");
  });

  it("carries a stored repeat rule", () => {
    const rule = { unit: "week", interval: 1, weekdays: [6] };
    expect(fromGoogleTask(raw({}), { ...ctx, recurrence: rule }).recurrence).toEqual(rule);
  });
});

describe("nestGoogleSubtasks", () => {
  it("folds subtasks into their parent in Google's order", () => {
    const flat = [
      raw({ id: "p", title: "Prepare lesson plan" }),
      raw({ id: "c2", title: "Write questions", parent: "p", position: "2" }),
      raw({ id: "c1", title: "Pick passage", parent: "p", position: "1", status: "completed" }),
    ].map((item) => fromGoogleTask(item, ctx));

    const [task, ...rest] = nestGoogleSubtasks(flat);
    expect(rest).toHaveLength(0);
    expect(task.subtasks).toEqual([
      { id: "c1", title: "Pick passage", completed: true },
      { id: "c2", title: "Write questions", completed: false },
    ]);
  });

  it("shows a subtask whose parent is missing as a task of its own", () => {
    const [task] = nestGoogleSubtasks([fromGoogleTask(raw({ id: "c", parent: "gone" }), ctx)]);
    expect(task.id).toBe("c");
    expect(task.parentId).toBeNull();
  });

  it("drops deleted tasks", () => {
    const flat = [raw({ id: "a" }), raw({ id: "b", deleted: true })].map((item) =>
      fromGoogleTask(item, ctx),
    );
    expect(nestGoogleSubtasks(flat).map((task) => task.id)).toEqual(["a"]);
  });
});

describe("toGoogleTask / toGoogleTaskPatch", () => {
  it("writes the due date as midnight UTC of that date", () => {
    expect(toGoogleTask({ title: "x", dueDate: "2026-10-10" })).toEqual({
      title: "x",
      notes: "",
      due: "2026-10-10T00:00:00.000Z",
      status: "needsAction",
    });
  });

  it("round-trips a due date in any zone", () => {
    const body = toGoogleTask({ title: "x", dueDate: "2026-03-08" }); // DST change in New York
    expect(fromGoogleTask(raw({ due: body.due }), ctx).dueDate).toBe("2026-03-08");
  });

  it("only patches what changed", () => {
    expect(toGoogleTaskPatch({ title: "New" })).toEqual({ title: "New" });
    expect(toGoogleTaskPatch({ dueDate: null })).toEqual({ due: null });
  });

  it("clears the completion time when a task is reopened", () => {
    expect(toGoogleTaskPatch({ completed: true })).toEqual({ status: "completed" });
    expect(toGoogleTaskPatch({ completed: false })).toEqual({ status: "needsAction", completed: null });
  });

  it("leaves out what Google can't store", () => {
    expect(toGoogleTaskPatch({ reminder: "2026-10-10T19:00:00Z", important: true })).toEqual({});
  });
});
