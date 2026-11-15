import { describe, expect, it } from "vitest";

import { applyPrefill, createInitialForm } from "./createEventForm";
import { buildGoogleEventRequest } from "./createEventPayload";
import { templateFromForm } from "./eventTemplates";

const base = () => ({
  ...createInitialForm({ selectedDate: { year: 2026, month: 10, date: 16 }, calendarId: "primary" }),
  startDate: "2026-11-16",
  startTime: "13:00",
  endDate: "2026-11-16",
  endTime: "15:00",
  timeZone: "Asia/Kolkata",
  title: "Deep work",
});

describe("Focus time and Out of office", () => {
  it("sends focus time with auto-decline and no guests or Meet", () => {
    const form = { ...base(), eventType: "focusTime", autoDecline: true, declineMessage: "Heads down", guests: [{ email: "a@b.c" }], addMeet: true };
    const { body, sendUpdates, conferenceDataVersion } = buildGoogleEventRequest(form);
    expect(body).toMatchObject({
      eventType: "focusTime",
      focusTimeProperties: { autoDeclineMode: "declineOnlyNewConflictingInvitations", declineMessage: "Heads down", chatStatus: "doNotDisturb" },
    });
    expect(body.attendees).toBeUndefined();
    expect(body.conferenceData).toBeUndefined();
    expect(sendUpdates).toBe("none");
    expect(conferenceDataVersion).toBe(0);
  });

  it("turns an all-day out of office into midnight to midnight", () => {
    const form = { ...base(), eventType: "outOfOffice", allDay: true, endDate: "2026-11-17" };
    const { body } = buildGoogleEventRequest(form);
    expect(body.start).toEqual({ dateTime: "2026-11-16T00:00:00", timeZone: "Asia/Kolkata" });
    expect(body.end).toEqual({ dateTime: "2026-11-18T00:00:00", timeZone: "Asia/Kolkata" });
    expect(body.outOfOfficeProperties).toEqual({ autoDeclineMode: "declineNone" });
  });
});

describe("templates", () => {
  it("keep the length and details, and start at the form's own start", () => {
    const template = templateFromForm({ ...base(), addMeet: true, location: "Room 4" });
    expect(template).toMatchObject({ title: "Deep work", durationMinutes: 120, addMeet: true, location: "Room 4" });
    const applied = applyPrefill({ ...base(), title: "", startTime: "09:30", endTime: "10:30" }, template);
    expect(applied).toMatchObject({ title: "Deep work", startTime: "09:30", endTime: "11:30", location: "Room 4" });
  });
});
