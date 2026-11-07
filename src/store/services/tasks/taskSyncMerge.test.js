import { describe, expect, it } from "vitest";

import {
  applyOverrides,
  composeAccountTasks,
  mergeChangedTasks,
  removeTasks,
  replaceListTasks,
  settledOverrideKeys,
  upsertTasks,
} from "./taskSyncMerge";

const t = (id, fields = {}) => ({
  id,
  key: `google:default:${id}`,
  provider: "google",
  listId: "L1",
  title: id,
  completed: false,
  completedAt: null,
  parentId: null,
  subtasks: [],
  ...fields,
});

describe("merging sync answers", () => {
  it("replaces one list's tasks without touching another's", () => {
    const tasks = [t("a"), t("b", { listId: "L2" })];
    expect(replaceListTasks(tasks, "L1", [t("c"), t("d", { deleted: true })]).map((x) => x.id)).toEqual(["b", "c"]);
  });

  it("applies an incremental answer: update, add, delete", () => {
    const tasks = [t("a"), t("b"), t("x", { listId: "L2" })];
    const merged = mergeChangedTasks(tasks, "L1", [t("a", { title: "A2" }), t("b", { deleted: true }), t("c")], []);
    expect(merged.map((x) => `${x.id}:${x.title}`)).toEqual(["a:A2", "x:x", "c:c"]);
  });

  it("drops ids Graph reports as removed", () => {
    expect(mergeChangedTasks([t("a"), t("b")], "L1", [], ["a"]).map((x) => x.id)).toEqual(["b"]);
  });

  it("only removes within the list it was told about", () => {
    const tasks = [t("a", { listId: "L2" })];
    expect(mergeChangedTasks(tasks, "L1", [], ["a"])).toHaveLength(1);
  });

  it("upserts and removes by key", () => {
    expect(upsertTasks([t("a"), t("b")], [t("b", { title: "B" }), t("c")]).map((x) => x.title)).toEqual(["a", "B", "c"]);
    expect(removeTasks([t("a"), t("b")], ["google:default:a"]).map((x) => x.id)).toEqual(["b"]);
  });
});

describe("composeAccountTasks", () => {
  const now = new Date("2026-10-10T12:00:00Z").getTime();
  const record = {
    provider: "google",
    lists: [{ id: "L1", title: "My Tasks", color: "emerald" }],
    tasks: [
      t("p"),
      t("c", { parentId: "p", completed: true }),
      t("old", { completed: true, completedAt: "2026-08-01T00:00:00Z" }),
      t("recent", { completed: true, completedAt: "2026-10-01T00:00:00Z" }),
      t("gone", { listId: "deleted-list" }),
    ],
  };

  it("nests Google subtasks, keeps recent completed tasks, drops old ones and orphans of deleted lists", () => {
    const tasks = composeAccountTasks(record, { now });
    expect(tasks.map((x) => x.id)).toEqual(["p", "recent"]);
    expect(tasks[0].subtasks).toEqual([{ id: "c", title: "c", completed: true }]);
  });

  it("carries the list's current name and colour, and Calendario's repeat rules", () => {
    const rule = { unit: "day", interval: 1 };
    const [task] = composeAccountTasks(record, { now, rules: { "google:default:p": { rule } } });
    expect(task).toMatchObject({ listName: "My Tasks", listColor: "emerald", recurrence: rule });
  });

  it("keeps Microsoft tasks as they are (steps already nested)", () => {
    const ms = {
      provider: "microsoft",
      lists: [{ id: "L1", title: "Tasks", color: "sky" }],
      tasks: [t("m", { provider: "microsoft", key: "microsoft:default:m", subtasks: [{ id: "s", title: "s", completed: false }], recurrence: { unit: "day", interval: 1 } })],
    };
    const [task] = composeAccountTasks(ms, { now });
    expect(task.subtasks).toHaveLength(1);
    expect(task.recurrence).toEqual({ unit: "day", interval: 1 });
  });
});

describe("local overrides", () => {
  it("shows the local version, adds new tasks and hides removed ones", () => {
    const overrides = new Map([
      ["google:default:a", { task: t("a", { completed: true }), setAt: 1, confirmedAt: null }],
      ["google:default:new", { task: t("new"), setAt: 1, confirmedAt: null }],
      ["google:default:b", { task: t("b"), setAt: 1, removed: true }],
      ["microsoft:default:z", { task: t("z"), setAt: 1 }],
    ]);
    const shown = applyOverrides([t("a"), t("b"), t("c")], overrides, "google:default:");
    expect(shown.map((x) => `${x.id}${x.completed ? "✓" : ""}`)).toEqual(["a✓", "c", "new"]);
  });

  it("settles once a sync that started after the confirmation came back", () => {
    const overrides = new Map([
      ["pending", { setAt: 10000, confirmedAt: null }],
      ["confirmedBefore", { setAt: 10000, confirmedAt: 2000 }],
      ["confirmedAfter", { setAt: 10000, confirmedAt: 4000 }],
      ["stale", { setAt: 0, confirmedAt: null }],
    ]);
    expect(settledOverrideKeys(overrides, 3000, 125000, 120000).sort()).toEqual(["confirmedBefore", "stale"]);
  });
});
