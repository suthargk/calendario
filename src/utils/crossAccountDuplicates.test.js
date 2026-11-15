import { describe, expect, it } from "vitest";

import { dropCrossAccountDuplicates, normalizeInviteUid } from "./crossAccountDuplicates";

const start = { dateTime: "2026-11-14T01:30:00+05:30" };
const invite = (accountId, self) => ({
  id: "e1",
  provider: "google",
  calendarId: "primary",
  accountId,
  start,
  attendees: [
    { email: "gaurav@gmail.com", organizer: true, self: self === "gaurav@gmail.com" },
    { email: "calendario@example.com", self: self === "calendario@example.com" },
  ],
});

describe("dropCrossAccountDuplicates", () => {
  it("shows one card and keeps the other account's copy on it", () => {
    const organizerCopy = invite("default", "gaurav@gmail.com");
    const guestCopy = invite("work", "calendario@example.com");
    const result = dropCrossAccountDuplicates([organizerCopy, guestCopy]);

    expect(result).toHaveLength(1);
    expect(result[0].accountId).toBe("default");
    expect(result[0].otherCopies).toEqual([guestCopy]);
  });

  it("leaves events without duplicates untouched", () => {
    const event = invite("default", "gaurav@gmail.com");
    const [result] = dropCrossAccountDuplicates([event]);
    expect(result).toBe(event);
  });

  it("keeps what an already-deduped list carries", () => {
    const once = dropCrossAccountDuplicates([
      invite("default", "gaurav@gmail.com"),
      invite("work", "calendario@example.com"),
    ]);
    expect(dropCrossAccountDuplicates(once)).toEqual(once);
  });

  it("keeps one copy per other account, without nesting", () => {
    const guestCopy = { ...invite("work", "calendario@example.com"), otherCopies: [{ id: "stale" }] };
    const [result] = dropCrossAccountDuplicates([
      invite("default", "gaurav@gmail.com"),
      guestCopy,
      { ...guestCopy, calendarId: "team" },
    ]);
    expect(result.otherCopies).toHaveLength(1);
    expect(result.otherCopies[0].otherCopies).toBeUndefined();
  });

  it("still lists the same event twice within one account", () => {
    const result = dropCrossAccountDuplicates([
      invite("default", "gaurav@gmail.com"),
      { ...invite("default", "gaurav@gmail.com"), calendarId: "team" },
    ]);
    expect(result).toHaveLength(2);
  });
});

describe("Google and Outlook copies of one invite", () => {
  const google = {
    id: "abc123",
    provider: "google",
    accountId: "default",
    iCalUID: "7kq2m@google.com",
    start: { dateTime: "2026-11-14T01:30:00+05:30" },
    attendees: [{ email: "me@gmail.com", self: true }],
  };
  // Exchange's global object id wrapping the Google UID "7kq2m@google.com".
  const hex = (text) => [...text].map((c) => c.charCodeAt(0).toString(16).padStart(2, "0")).join("").toUpperCase();
  const exchangeId = `040000008200E00074C5B7101A82E00807EA0B0E0000000000000000000000000000000000000000${"21000000"}7643616C2D55696401000000${hex("7kq2m@google.com")}00`;
  const outlook = {
    id: "AAMkAD",
    provider: "outlook",
    accountId: "default",
    iCalUID: exchangeId,
    start: { dateTime: "2026-11-13T20:00:00Z" },
    attendees: [{ email: "me@work.com", self: true }],
  };

  it("unwraps the original UID from Exchange's id", () => {
    expect(normalizeInviteUid(exchangeId)).toBe("7kq2m@google.com");
  });

  it("ignores the occurrence date inside an Exchange-organized UID", () => {
    const series = "040000008200E00074C5B7101A82E00800000000F0E1D2C3B4A5960100000000000000001000000012345678";
    const occurrence = `${series.slice(0, 32)}07EA0B0E${series.slice(40)}`;
    expect(normalizeInviteUid(occurrence)).toBe(normalizeInviteUid(series));
  });

  it("merges them into one card, keeping the Outlook copy for its RSVP row", () => {
    const result = dropCrossAccountDuplicates([google, outlook]);
    expect(result).toHaveLength(1);
    expect(result[0].provider).toBe("google");
    expect(result[0].otherCopies.map((copy) => copy.provider)).toEqual(["outlook"]);
  });

  it("keeps them apart when the start differs", () => {
    const moved = { ...outlook, start: { dateTime: "2026-11-13T21:00:00Z" } };
    expect(dropCrossAccountDuplicates([google, moved])).toHaveLength(2);
  });
});
