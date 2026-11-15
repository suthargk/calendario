import { describe, expect, it } from "vitest";

import { normalizePlan, parseModelJson } from "./askPlan";

describe("parseModelJson", () => {
  it("reads bare JSON, a fenced block, or JSON inside a sentence", () => {
    expect(parseModelJson('{"steps":[]}')).toEqual({ steps: [] });
    expect(parseModelJson('```json\n{"steps":[]}\n```')).toEqual({ steps: [] });
    expect(parseModelJson('Here you go: {"steps":[]} done')).toEqual({ steps: [] });
  });

  it("returns null for anything that isn't a JSON object", () => {
    expect(parseModelJson("no idea")).toBeNull();
    expect(parseModelJson("[1,2]")).toBeNull();
    expect(parseModelJson("{broken")).toBeNull();
    expect(parseModelJson(undefined)).toBeNull();
  });
});

describe("normalizePlan", () => {
  it("keeps a create step and fills the defaults", () => {
    const plan = normalizePlan({
      steps: [
        {
          op: "create_event",
          event: {
            title: "Lunch with Sam",
            date: "2026-11-13",
            start: "13:00",
            guests: ["sam@acme.com", { who: "Priya", optional: true }],
            reminders: [{ minutes: 10 }, { minutes: 1440, method: "email" }],
            repeat: { freq: "weekly", days: ["mo", "WE", "XX"] },
          },
        },
      ],
      assumptions: ["Read 1 as 1 PM"],
    });
    const [step] = plan.steps;
    expect(step.op).toBe("create_event");
    expect(step.scope).toBe("auto");
    expect(step.event).toMatchObject({
      title: "Lunch with Sam",
      date: "2026-11-13",
      start: "13:00",
      allDay: false,
      guests: [
        { who: "sam@acme.com", optional: false },
        { who: "Priya", optional: true },
      ],
      reminders: [
        { minutes: 10, method: "popup" },
        { minutes: 1440, method: "email" },
      ],
    });
    expect(step.event.repeat).toMatchObject({ freq: "weekly", interval: 1, days: ["MO", "WE"] });
    expect(plan.assumptions).toEqual(["Read 1 as 1 PM"]);
  });

  it("drops unknown ops, bad dates and steps missing what they need", () => {
    const plan = normalizePlan({
      steps: [
        { op: "launch_rocket" },
        { op: "create_event", event: { title: "x", date: "13/11/2026" } },
        { op: "rsvp", target: { words: "review" } },
        { op: "delete_event", target: { words: "dentist", date: "2026-11-20", which: "everything" } },
      ],
    });
    expect(plan.steps).toHaveLength(1);
    expect(plan.steps[0].target).toMatchObject({ kind: "event", words: "dentist", date: "2026-11-20", which: "one" });
  });

  it("pads single-digit hours and rejects impossible times", () => {
    const plan = normalizePlan({
      steps: [{ op: "move_event", target: { words: "gym" }, changes: { time: "7:30", end: "25:00", shift: "30" } }],
    });
    expect(plan.steps[0].changes).toMatchObject({ time: "07:30", end: null, shift: 30 });
  });

  it("keeps a clarify question and caps steps at ten", () => {
    const plan = normalizePlan({
      steps: Array.from({ length: 14 }, () => ({ op: "sync" })),
      clarify: { question: "Event or task?", options: ["Event", "Task", 3] },
    });
    expect(plan.steps).toHaveLength(10);
    expect(plan.clarify).toEqual({ question: "Event or task?", options: ["Event", "Task"] });
  });

  it("treats a missing or broken plan as empty", () => {
    expect(normalizePlan(null)).toEqual({ steps: [], clarify: null, assumptions: [] });
    expect(normalizePlan({ steps: "nope" }).steps).toEqual([]);
  });

  it("lowercases setting values and requires a key it knows", () => {
    const plan = normalizePlan({
      steps: [
        { op: "set_setting", setting: { key: "theme", value: "Dark" } },
        { op: "set_setting", setting: { key: "font", value: "big" } },
        { op: "set_setting", setting: { key: "buffer", value: 10 } },
      ],
    });
    expect(plan.steps.map((step) => step.setting)).toEqual([
      { key: "theme", value: "dark" },
      { key: "buffer", value: "10" },
    ]);
  });
});
