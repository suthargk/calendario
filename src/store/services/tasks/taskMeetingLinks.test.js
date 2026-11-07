import { describe, expect, it } from "vitest";

import { meetingLinkFromEvent, suggestMeetings } from "./taskMeetingLinks";

const event = (id, summary, date = "2026-10-10", fields = {}) => ({
  id,
  summary,
  status: "confirmed",
  start: { dateTime: `${date}T18:00:00+05:30` },
  end: { dateTime: `${date}T18:50:00+05:30` },
  ...fields,
});

const task = { title: "Prepare lesson plan for Khushi N.", dueDate: "2026-10-10" };

describe("suggestMeetings", () => {
  it("matches meetings that share a telling word, best first", () => {
    const events = [
      event("a", "Team standup"),
      event("b", "Preply lesson - Arjun"),
      event("c", "Preply lesson - Khushi N."),
    ];
    expect(suggestMeetings(task, events).map((item) => item.id)).toEqual(["c", "b"]);
  });

  it("ignores common words like 'prepare', 'meeting' or 'review'", () => {
    expect(suggestMeetings({ title: "Prepare for the meeting", dueDate: "2026-10-10" }, [event("a", "Planning meeting")])).toEqual([]);
  });

  it("only looks at the due day, and skips cancelled meetings", () => {
    const events = [
      event("other-day", "Khushi lesson", "2026-10-11"),
      event("cancelled", "Khushi lesson", "2026-10-10", { status: "cancelled" }),
    ];
    expect(suggestMeetings(task, events)).toEqual([]);
  });

  it("needs a due date", () => {
    expect(suggestMeetings({ title: "Khushi" }, [event("a", "Khushi")])).toEqual([]);
  });

  it("matches across scripts", () => {
    expect(suggestMeetings({ title: "Präsentation für Müller", dueDate: "2026-10-10" }, [event("a", "Termin mit Müller")]).map((e) => e.id)).toEqual(["a"]);
  });
});

describe("meetingLinkFromEvent", () => {
  it("keeps what's needed to show the meeting later", () => {
    expect(meetingLinkFromEvent({ ...event("c", "Preply lesson"), accountId: "default", provider: "google" })).toEqual({
      eventId: "c",
      accountId: "default",
      provider: "google",
      title: "Preply lesson",
      start: "2026-10-10T18:00:00+05:30",
      end: "2026-10-10T18:50:00+05:30",
    });
  });
});
