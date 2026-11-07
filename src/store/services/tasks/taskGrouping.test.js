import { describe, expect, it } from "vitest";

import {
  countOpenTasks,
  filterTasks,
  getSubtaskProgress,
  getTaskGroup,
  groupTasks,
  matchesQuery,
} from "./taskGrouping";

const TODAY = "2026-10-10";

const task = (id, fields = {}) => ({
  id,
  key: `google:default:${id}`,
  provider: "google",
  title: id,
  notes: "",
  listName: "My Tasks",
  dueDate: null,
  important: false,
  completed: false,
  completedAt: null,
  updatedAt: "2026-10-01T00:00:00.000Z",
  subtasks: [],
  ...fields,
});

describe("getTaskGroup", () => {
  it("sorts open tasks by their due date against today", () => {
    expect(getTaskGroup(task("a", { dueDate: "2026-10-09" }), TODAY)).toBe("overdue");
    expect(getTaskGroup(task("a", { dueDate: TODAY }), TODAY)).toBe("today");
    expect(getTaskGroup(task("a", { dueDate: "2026-10-11" }), TODAY)).toBe("upcoming");
    expect(getTaskGroup(task("a"), TODAY)).toBe("noDate");
  });

  it("puts completed tasks in Completed whatever their due date", () => {
    expect(getTaskGroup(task("a", { dueDate: "2026-10-01", completed: true }), TODAY)).toBe("completed");
  });

  it("crosses month and year boundaries as plain dates", () => {
    expect(getTaskGroup(task("a", { dueDate: "2026-12-31" }), "2027-01-01")).toBe("overdue");
    expect(getTaskGroup(task("a", { dueDate: "2027-01-01" }), "2026-12-31")).toBe("upcoming");
  });
});

describe("groupTasks", () => {
  const tasks = [
    task("Reply to Arjun", { dueDate: "2026-10-09", important: true }),
    task("Renew domain", { dueDate: TODAY }),
    task("Prepare lesson plan", { dueDate: TODAY }),
    task("Review PR", { dueDate: TODAY, important: true }),
    task("Draft notes", { dueDate: "2026-10-11" }),
    task("Plan Q1", { dueDate: "2026-10-20" }),
    task("Someday"),
    task("Done early", { completed: true, completedAt: "2026-10-05T10:00:00.000Z" }),
    task("Done late", { completed: true, completedAt: "2026-10-09T10:00:00.000Z" }),
  ];

  it("returns the non-empty sections in order", () => {
    expect(groupTasks(tasks, { today: TODAY }).map((group) => group.id)).toEqual([
      "overdue",
      "today",
      "upcoming",
      "noDate",
      "completed",
    ]);
    expect(groupTasks([task("x", { dueDate: TODAY })], { today: TODAY }).map((g) => g.id)).toEqual(["today"]);
  });

  it("sorts by due date, starred first on the same day, then by title", () => {
    const groups = groupTasks(tasks, { today: TODAY });
    expect(groups[1].tasks.map((t) => t.id)).toEqual(["Review PR", "Prepare lesson plan", "Renew domain"]);
    expect(groups[2].tasks.map((t) => t.id)).toEqual(["Draft notes", "Plan Q1"]);
  });

  it("sorts by title when asked", () => {
    const groups = groupTasks(tasks, { today: TODAY, sort: "title" });
    expect(groups[1].tasks.map((t) => t.id)).toEqual(["Prepare lesson plan", "Renew domain", "Review PR"]);
  });

  it("sorts by last change when asked", () => {
    const recent = [
      task("old", { dueDate: TODAY, updatedAt: "2026-10-01T00:00:00.000Z" }),
      task("new", { dueDate: TODAY, updatedAt: "2026-10-09T00:00:00.000Z" }),
    ];
    expect(groupTasks(recent, { today: TODAY, sort: "updated" })[0].tasks.map((t) => t.id)).toEqual([
      "new",
      "old",
    ]);
  });

  it("lists completed tasks newest first, whatever the sort", () => {
    const completed = groupTasks(tasks, { today: TODAY, sort: "title" }).at(-1);
    expect(completed.tasks.map((t) => t.id)).toEqual(["Done late", "Done early"]);
  });
});

describe("filtering and counting", () => {
  const tasks = [
    task("g1", { dueDate: TODAY }),
    task("g2", { completed: true }),
    task("m1", { provider: "microsoft", notes: "Ask about API pricing" }),
    task("m2", { provider: "microsoft", subtasks: [{ id: "s", title: "Check token refresh", completed: false }] }),
  ];

  it("counts open tasks per service", () => {
    expect(countOpenTasks(tasks)).toEqual({ all: 3, google: 1, microsoft: 2 });
  });

  it("filters by service", () => {
    expect(filterTasks(tasks, { provider: "microsoft" }).map((t) => t.id)).toEqual(["m1", "m2"]);
    expect(filterTasks(tasks, { provider: "all" })).toHaveLength(4);
  });

  it("searches title, notes, list and subtasks, every word", () => {
    expect(filterTasks(tasks, { query: "pricing" }).map((t) => t.id)).toEqual(["m1"]);
    expect(filterTasks(tasks, { query: "TOKEN refresh" }).map((t) => t.id)).toEqual(["m2"]);
    expect(filterTasks(tasks, { query: "my tasks g1" }).map((t) => t.id)).toEqual(["g1"]);
    expect(matchesQuery(task("a"), "  ")).toBe(true);
  });

  it("reports subtask progress", () => {
    expect(getSubtaskProgress(task("a", { subtasks: [{ completed: true }, { completed: false }, { completed: false }] }))).toEqual({
      done: 1,
      total: 3,
    });
    expect(getSubtaskProgress(task("a"))).toBeNull();
  });
});
