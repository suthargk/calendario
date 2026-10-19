import { describe, expect, it } from "vitest";

import {
  departedAccounts,
  eventSourceKey,
  removeEventsPatch,
  upsertEventPatch,
} from "./monthCacheSources";

const entry = (sourceKey, month, items) => ({ sourceKey, month, items });
const google = (id, start, end, extra = {}) => ({
  id,
  provider: "google",
  accountId: "default",
  calendarId: "primary",
  start: { dateTime: start },
  end: { dateTime: end },
  ...extra,
});

describe("source keys", () => {
  it("distinguish provider, account and calendar", () => {
    expect(eventSourceKey(google("1"))).toBe("google:default:primary");
    expect(eventSourceKey({ id: "1", provider: "google", accountId: "acc2", calendarId: "team@x" })).toBe(
      "google:acc2:team@x",
    );
    expect(eventSourceKey({ id: "1", provider: "outlook", calendarId: null })).toBe("outlook:default:default");
    expect(eventSourceKey({ id: "1", provider: "zoom", accountId: "default" })).toBe("zoom:default:zoom");
  });
});

describe("upsertEventPatch", () => {
  const october = () => entry("google:default:primary", "2026-10", [google("a", "2026-10-05T10:00:00Z", "2026-10-05T11:00:00Z")]);
  const november = () => entry("google:default:primary", "2026-11", []);

  it("updates an event in place in its month", () => {
    const changed = google("a", "2026-10-05T10:00:00Z", "2026-10-05T11:00:00Z", { summary: "Renamed" });
    expect(upsertEventPatch(changed)(october())).toEqual([changed]);
    expect(upsertEventPatch(changed)(november())).toBeNull();
  });

  it("moves an event rescheduled into another month out of the old one and into the new", () => {
    const moved = google("a", "2026-11-03T10:00:00Z", "2026-11-03T11:00:00Z");
    const patch = upsertEventPatch(moved);
    expect(patch(october())).toEqual([]);
    expect(patch(november())).toEqual([moved]);
  });

  it("puts a multi-month event in every month it spans", () => {
    const long = { ...google("b"), start: { date: "2026-10-30" }, end: { date: "2026-11-03" } };
    const patch = upsertEventPatch(long);
    expect(patch(october()).map((event) => event.id)).toEqual(["a", "b"]);
    expect(patch(november()).map((event) => event.id)).toEqual(["b"]);
  });

  it("never touches another account's or calendar's months", () => {
    const changed = google("a", "2026-10-05T10:00:00Z", "2026-10-05T11:00:00Z");
    expect(upsertEventPatch(changed)(entry("google:work:primary", "2026-10", [{ ...changed, accountId: "work" }]))).toBeNull();
    expect(upsertEventPatch(changed)(entry("google:default:team@x", "2026-10", []))).toBeNull();
  });
});

describe("removeEventsPatch", () => {
  it("removes by provider id within the account, leaving same-titled events alone", () => {
    const items = [
      google("a", "2026-10-05T10:00:00Z", "2026-10-05T11:00:00Z", { summary: "Standup" }),
      google("b", "2026-10-05T10:00:00Z", "2026-10-05T11:00:00Z", { summary: "Standup" }),
    ];
    const patch = removeEventsPatch([{ id: "a", accountId: "default" }]);
    expect(patch(entry("google:default:primary", "2026-10", items)).map((event) => event.id)).toEqual(["b"]);
    expect(patch(entry("google:default:primary", "2026-11", []))).toBeNull();
  });
});

describe("departedAccounts", () => {
  const account = (id, extra = {}) => ({ id, status: "connected", profile: { email: `${id}@x.com` }, ...extra });

  it("flags removed, needs-reauth and changed-identity accounts", () => {
    const before = {
      google: [account("default"), account("work")],
      outlook: [account("o1")],
      zoom: [account("z1")],
    };
    const after = {
      google: [account("default", { profile: { email: "someone-else@x.com" } })],
      outlook: [account("o1", { status: "needsReauth" })],
      zoom: [account("z1")],
    };
    expect(departedAccounts(before, after)).toEqual([
      { provider: "google", id: "default" },
      { provider: "google", id: "work" },
      { provider: "outlook", id: "o1" },
    ]);
  });

  it("ignores token refreshes and a profile that hasn't loaded yet", () => {
    const before = { google: [account("default", { access_token: "1" })], outlook: [], zoom: [] };
    const after = { google: [account("default", { access_token: "2", profile: null })], outlook: [], zoom: [] };
    expect(departedAccounts(before, after)).toEqual([]);
  });
});
