import { describe, expect, it } from "vitest";

import { planNextOccurrence, pruneRepeatRules, recordSpawn, withRule } from "./taskRepeatRules";

const weeklySat = { unit: "week", interval: 1, weekdays: [6] };

const task = (fields) => ({
  key: "google:default:t1",
  title: "Water plants",
  notes: "Balcony too",
  dueDate: "2026-10-10",
  completed: true,
  completedAt: "2026-10-10T15:00:00.000Z",
  subtasks: [{ id: "s1", title: "Ferns", completed: true }],
  ...fields,
});

describe("planNextOccurrence", () => {
  it("plans the next task from the due date, with fresh subtasks", () => {
    expect(planNextOccurrence(task(), { rule: weeklySat })).toEqual({
      title: "Water plants",
      notes: "Balcony too",
      dueDate: "2026-10-17",
      completed: false,
      subtasks: [{ title: "Ferns", completed: false }],
    });
  });

  it("counts from the completion day when there was no due date", () => {
    const plan = planNextOccurrence(task({ dueDate: null, completedAt: "2026-10-12T15:00:00.000Z" }), {
      rule: { unit: "day", interval: 1 },
    });
    expect(plan.dueDate).toBe("2026-10-13");
  });

  it("does nothing for open tasks, tasks without a rule, or ones already repeated", () => {
    expect(planNextOccurrence(task({ completed: false }), { rule: weeklySat })).toBeNull();
    expect(planNextOccurrence(task(), undefined)).toBeNull();
    expect(planNextOccurrence(task(), { rule: weeklySat, spawnedTaskId: "google:default:t2" })).toBeNull();
  });
});

describe("rule bookkeeping", () => {
  it("moves the rule to the next task and marks the completed one", () => {
    const rules = withRule({}, "google:default:t1", weeklySat);
    expect(recordSpawn(rules, "google:default:t1", "google:default:t2")).toEqual({
      "google:default:t1": { rule: weeklySat, createdAt: expect.any(Number), spawnedTaskId: "google:default:t2" },
      "google:default:t2": { rule: weeklySat, createdAt: expect.any(Number) },
    });
  });

  it("removes a rule when set to none", () => {
    expect(withRule({ a: { rule: weeklySat } }, "a", null)).toEqual({});
  });

  it("prunes rules only for lists that were fully loaded", () => {
    const rules = { "google:a:1": {}, "google:a:2": {}, "google:b:3": {} };
    const pruned = pruneRepeatRules(rules, ["google:a:1"], (key) => key.startsWith("google:a:"));
    expect(Object.keys(pruned)).toEqual(["google:a:1", "google:b:3"]);
  });

  it("keeps a rule set after the sync it's pruned by started", () => {
    const rules = { "google:a:new": { createdAt: 2000 }, "google:a:old": { createdAt: 500 } };
    const pruned = pruneRepeatRules(rules, [], () => true, 1000);
    expect(Object.keys(pruned)).toEqual(["google:a:new"]);
  });
});
