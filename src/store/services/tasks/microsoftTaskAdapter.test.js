import { describe, expect, it } from "vitest";

import {
  bodyToText,
  fromMicrosoftList,
  fromMicrosoftTask,
  toDoWebLink,
  toMicrosoftTask,
  toMicrosoftTaskPatch,
} from "./microsoftTaskAdapter";

const list = fromMicrosoftList(
  { id: "L1", displayName: "Calendario", wellknownListName: "none" },
  { accountId: "default" },
);
const ctx = (localZone) => ({ accountId: "default", list, accountEmail: "me@outlook.com", localZone });

const raw = (fields) => ({
  "@odata.etag": 'W/"x"',
  id: "AAMk1",
  title: "Review Outlook sync pull request",
  status: "notStarted",
  importance: "normal",
  isReminderOn: false,
  lastModifiedDateTime: "2026-10-08T09:15:00.1234567Z",
  body: { content: "", contentType: "text" },
  ...fields,
});

describe("fromMicrosoftTask due dates", () => {
  it("reads a midnight due date as that date, in any zone", () => {
    const due = { dueDateTime: { dateTime: "2026-10-10T00:00:00.0000000", timeZone: "UTC" } };
    expect(fromMicrosoftTask(raw(due), ctx("America/New_York")).dueDate).toBe("2026-10-10");
    expect(fromMicrosoftTask(raw(due), ctx("Asia/Kolkata")).dueDate).toBe("2026-10-10");
    expect(fromMicrosoftTask(raw(due), ctx("Pacific/Kiritimati")).dueDate).toBe("2026-10-10");
  });

  it("turns To Do's 'local midnight in UTC' back into the local date", () => {
    // Due Oct 10 in Berlin (UTC+2 in October), as To Do's own apps store it.
    const berlin = { dueDateTime: { dateTime: "2026-10-09T22:00:00.0000000", timeZone: "UTC" } };
    expect(fromMicrosoftTask(raw(berlin), ctx("Europe/Berlin")).dueDate).toBe("2026-10-10");
    // Due Oct 10 in India (UTC+5:30).
    const india = { dueDateTime: { dateTime: "2026-10-09T18:30:00.0000000", timeZone: "UTC" } };
    expect(fromMicrosoftTask(raw(india), ctx("Asia/Kolkata")).dueDate).toBe("2026-10-10");
    // Due Oct 10 in New York (UTC-4 in October).
    const ny = { dueDateTime: { dateTime: "2026-10-10T04:00:00.0000000", timeZone: "UTC" } };
    expect(fromMicrosoftTask(raw(ny), ctx("America/New_York")).dueDate).toBe("2026-10-10");
  });

  it("understands Windows zone names", () => {
    const due = {
      dueDateTime: { dateTime: "2026-10-09T15:00:00.0000000", timeZone: "Pacific Standard Time" },
    };
    // 3 PM Oct 9 in Los Angeles is Oct 10 in Tokyo.
    expect(fromMicrosoftTask(raw(due), ctx("Asia/Tokyo")).dueDate).toBe("2026-10-10");
  });

  it("has no due date or time when To Do has none", () => {
    const task = fromMicrosoftTask(raw({}), ctx("UTC"));
    expect(task.dueDate).toBeNull();
    expect(task.dueTime).toBeNull();
  });
});

describe("fromMicrosoftTask fields", () => {
  it("reads the reminder as an instant, only while it's on", () => {
    const reminder = { dateTime: "2026-10-10T23:00:00.0000000", timeZone: "UTC" };
    expect(
      fromMicrosoftTask(raw({ isReminderOn: true, reminderDateTime: reminder }), ctx("UTC")).reminder,
    ).toBe("2026-10-10T23:00:00.000Z");
    expect(
      fromMicrosoftTask(raw({ isReminderOn: false, reminderDateTime: reminder }), ctx("UTC")).reminder,
    ).toBeNull();
    const local = { dateTime: "2026-10-10T19:00:00.0000000", timeZone: "Eastern Standard Time" };
    expect(
      fromMicrosoftTask(raw({ isReminderOn: true, reminderDateTime: local }), ctx("UTC")).reminder,
    ).toBe("2026-10-10T23:00:00.000Z");
  });

  it("maps importance, status, steps and the repeat", () => {
    const task = fromMicrosoftTask(
      raw({
        importance: "high",
        status: "completed",
        completedDateTime: { dateTime: "2026-10-09T00:00:00.0000000", timeZone: "UTC" },
        checklistItems: [
          { id: "s1", displayName: "Test token refresh", isChecked: true },
          { id: "s2", displayName: "Check recurring edge cases", isChecked: false },
        ],
        recurrence: {
          pattern: { type: "weekly", interval: 1, daysOfWeek: ["saturday"], firstDayOfWeek: "sunday" },
          range: { type: "noEnd", startDate: "2026-10-10" },
        },
      }),
      ctx("UTC"),
    );
    expect(task.important).toBe(true);
    expect(task.completed).toBe(true);
    expect(task.completedAt).toBe("2026-10-09T00:00:00.000Z");
    expect(task.subtasks).toEqual([
      { id: "s1", title: "Test token refresh", completed: true },
      { id: "s2", title: "Check recurring edge cases", completed: false },
    ]);
    expect(task.recurrence).toEqual({ unit: "week", interval: 1, weekdays: [6] });
    expect(task.updatedAt).toBe("2026-10-08T09:15:00.123Z");
  });

  it("turns HTML notes into text", () => {
    expect(
      bodyToText({ contentType: "html", content: "<p>Focus on past tense&nbsp;&amp; verbs</p><p>Line 2<br>3</p>" }),
    ).toBe("Focus on past tense & verbs\nLine 2\n3");
    expect(bodyToText({ contentType: "text", content: " plain " })).toBe("plain");
  });

  it("links to To Do for the account's kind", () => {
    expect(toDoWebLink("A=1", "me@hotmail.com")).toBe("https://to-do.live.com/tasks/id/A%3D1/details");
    expect(toDoWebLink("A", "me@contoso.com")).toBe("https://to-do.office.com/tasks/id/A/details");
  });
});

describe("toMicrosoftTask / toMicrosoftTaskPatch", () => {
  it("writes the due date as midnight in the user's zone, and reads it back the same", () => {
    const body = toMicrosoftTask({ title: "x", dueDate: "2026-10-10" }, { localZone: "Asia/Kolkata" });
    expect(body.dueDateTime).toEqual({ dateTime: "2026-10-10T00:00:00.0000000", timeZone: "Asia/Kolkata" });
    // Graph answers in UTC: 18:30 the day before.
    const back = fromMicrosoftTask(
      raw({ dueDateTime: { dateTime: "2026-10-09T18:30:00.0000000", timeZone: "UTC" } }),
      ctx("Asia/Kolkata"),
    );
    expect(back.dueDate).toBe("2026-10-10");
  });

  it("writes the reminder in the user's zone", () => {
    const body = toMicrosoftTask(
      { title: "x", reminder: "2026-10-10T23:00:00.000Z" },
      { localZone: "America/New_York" },
    );
    expect(body.isReminderOn).toBe(true);
    expect(body.reminderDateTime).toEqual({
      dateTime: "2026-10-10T19:00:00.0000000",
      timeZone: "America/New_York",
    });
  });

  it("creates importance, status and the repeat", () => {
    const body = toMicrosoftTask(
      {
        title: "x",
        dueDate: "2026-10-10",
        important: true,
        recurrence: { unit: "week", interval: 1, weekdays: [6] },
      },
      { localZone: "UTC" },
    );
    expect(body).toMatchObject({
      importance: "high",
      status: "notStarted",
      isReminderOn: false,
      recurrence: {
        pattern: { type: "weekly", interval: 1, daysOfWeek: ["saturday"] },
        range: { type: "noEnd", startDate: "2026-10-10" },
      },
    });
    expect(body).not.toHaveProperty("reminderDateTime");
  });

  it("can't repeat without a due date", () => {
    const body = toMicrosoftTask({ title: "x", recurrence: { unit: "day", interval: 1 } });
    expect(body).not.toHaveProperty("recurrence");
  });

  it("only patches what changed", () => {
    expect(toMicrosoftTaskPatch({ completed: true })).toEqual({ status: "completed" });
    expect(toMicrosoftTaskPatch({ completed: false })).toEqual({ status: "notStarted" });
    expect(toMicrosoftTaskPatch({ important: false })).toEqual({ importance: "normal" });
    expect(toMicrosoftTaskPatch({ reminder: null })).toEqual({ isReminderOn: false, reminderDateTime: null });
    expect(toMicrosoftTaskPatch({ notes: "hi" })).toEqual({ body: { content: "hi", contentType: "text" } });
  });

  it("moves a repeat along with its due date", () => {
    const patch = toMicrosoftTaskPatch(
      { dueDate: "2026-10-17" },
      { current: { dueDate: "2026-10-10", recurrence: { unit: "month", interval: 1, pattern: "date" } }, localZone: "UTC" },
    );
    expect(patch.recurrence.pattern).toMatchObject({ type: "absoluteMonthly", dayOfMonth: 17 });
    expect(patch.recurrence.range.startDate).toBe("2026-10-17");
  });
});
