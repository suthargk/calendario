import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createMonthCache, DEFAULT_STALE_AFTER_MS, LOCAL_CHANGE_GRACE_MS } from "./monthCache";

const GOOGLE = { key: "google:default:primary", group: "google:default" };
const OUTLOOK = { key: "outlook:default:default", group: "outlook:default" };

// Lets every already-settled promise callback run.
const flush = async () => {
  for (let i = 0; i < 20; i += 1) await Promise.resolve();
};

// A month cache over mocked providers: every request stays pending until the
// test answers it, so arrival order is fully under the test's control.
const setup = ({ sources = [GOOGLE, OUTLOOK], month = "2026-10", ...options } = {}) => {
  let visible = month;
  let current = sources;
  let clock = 1_000_000;
  const requests = [];
  const renders = [];
  const fetched = [];

  const cache = createMonthCache({
    getVisibleMonth: () => visible,
    getSources: () => current,
    fetchGroup: ({ group, sources: members, month: requested, signal }) =>
      new Promise((resolve, reject) => {
        requests.push({
          group,
          month: requested,
          keys: members.map((source) => source.key),
          signal,
          resolve,
          reject,
          settled: false,
        });
      }),
    render: (renderedMonth, items) => renders.push({ month: renderedMonth, ids: items.map((item) => item.id) }),
    onFetched: (outcome) => fetched.push(outcome),
    now: () => clock,
    ...options,
  });

  const find = (group, requestedMonth, { last = false } = {}) => {
    const matches = requests.filter(
      (request) => request.group === group && request.month === requestedMonth && !request.settled,
    );
    const request = last ? matches[matches.length - 1] : matches[0];
    if (!request) throw new Error(`no pending request for ${group} ${requestedMonth}`);
    return request;
  };

  const harness = {
    cache,
    requests,
    renders,
    fetched,
    lastRender: () => renders[renders.length - 1],
    requested: () => requests.map((request) => `${request.group} ${request.month}`),
    pending: () => requests.filter((request) => !request.settled),
    async respond(group, requestedMonth, ids, options) {
      const request = find(group, requestedMonth, options);
      request.settled = true;
      const items = ids ?? [`${group}@${requestedMonth}`];
      request.resolve(Object.fromEntries(request.keys.map((key) => [key, items.map((id) => ({ id }))])));
      await flush();
    },
    async fail(group, requestedMonth, error = new Error("boom")) {
      const request = find(group, requestedMonth);
      request.settled = true;
      request.reject(error);
      await flush();
    },
    // Answers everything pending (repeatedly, as answers start prefetches).
    async drain() {
      for (let round = 0; round < 10; round += 1) {
        await vi.advanceTimersByTimeAsync(250);
        const pending = harness.pending();
        if (!pending.length) return;
        for (const request of pending) await harness.respond(request.group, request.month);
      }
    },
    navigate(nextMonth) {
      visible = nextMonth;
      cache.show();
    },
    setSources(next) {
      current = next;
      cache.show();
    },
    advanceClock(ms) {
      clock += ms;
    },
  };
  return harness;
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("loading a month", () => {
  it("fetches the visible month first, then prefetches its neighbours", async () => {
    const h = setup();
    h.cache.start();
    expect(h.requested()).toEqual(["google:default 2026-10", "outlook:default 2026-10"]);

    // Nothing else goes out while the visible month is still loading.
    await vi.advanceTimersByTimeAsync(1000);
    expect(h.requests).toHaveLength(2);

    await h.respond("google:default", "2026-10");
    await h.respond("outlook:default", "2026-10");
    expect(h.lastRender()).toEqual({
      month: "2026-10",
      ids: ["google:default@2026-10", "outlook:default@2026-10"],
    });

    // Then the neighbours, at most two requests at a time.
    expect(h.pending()).toHaveLength(2);
    await h.drain();
    expect(h.requested().slice(2).sort()).toEqual([
      "google:default 2026-09",
      "google:default 2026-11",
      "outlook:default 2026-09",
      "outlook:default 2026-11",
    ]);
    expect(h.cache.getStatus()).toMatchObject({ loading: false, refreshing: false });
  });

  it("caps concurrent prefetch requests", async () => {
    const h = setup({ prefetchConcurrency: 1 });
    h.cache.start();
    await h.respond("google:default", "2026-10");
    await h.respond("outlook:default", "2026-10");
    await vi.advanceTimersByTimeAsync(250);
    for (let i = 0; i < 4; i += 1) {
      expect(h.pending()).toHaveLength(1);
      const [request] = h.pending();
      await h.respond(request.group, request.month);
    }
    expect(h.pending()).toHaveLength(0);
  });

  it("shows a freshly cached month without fetching it again", async () => {
    const h = setup();
    h.cache.start();
    await h.drain();
    const count = h.requests.length;

    h.navigate("2026-11");
    // Rendered synchronously from the cache.
    expect(h.lastRender()).toEqual({
      month: "2026-11",
      ids: ["google:default@2026-11", "outlook:default@2026-11"],
    });
    expect(h.cache.getStatus().loading).toBe(false);
    await vi.advanceTimersByTimeAsync(250);
    // Only December (the new neighbour) is fetched; October is still fresh.
    expect(h.requested().slice(count)).toEqual(["google:default 2026-12", "outlook:default 2026-12"]);
  });

  it("shows the skeleton only while nothing at all is cached for the month", async () => {
    const h = setup();
    h.cache.start();
    expect(h.cache.getStatus().loading).toBe(true);
    expect(h.renders).toHaveLength(0);
    await h.respond("outlook:default", "2026-10");
    expect(h.cache.getStatus().loading).toBe(false);
  });
});

describe("rapid navigation", () => {
  it("only ever renders the latest month, and cancels requests left behind", async () => {
    const h = setup();
    h.cache.start();
    await h.drain(); // Sep–Nov cached

    h.navigate("2026-11"); // cached
    h.navigate("2026-12"); // missing
    const december = h.requests.filter((request) => request.month === "2026-12");
    h.navigate("2027-01");
    h.navigate("2027-02");
    h.navigate("2027-03");

    // December is two months from March: no longer needed.
    expect(december.length).toBeGreaterThan(0);
    december.forEach((request) => expect(request.signal.aborted).toBe(true));

    await h.respond("google:default", "2027-03");
    await h.respond("outlook:default", "2027-03");
    expect(h.lastRender().month).toBe("2027-03");

    // February was fetched on the way past and is adjacent, so it was kept;
    // its late answer is cached but never rendered.
    const rendersBefore = h.renders.length;
    await h.respond("google:default", "2027-02");
    expect(h.renders.length).toBe(rendersBefore);
    expect(h.cache.peek(GOOGLE.key, "2027-02")).not.toBeNull();
    expect(h.renders.every((render) => ["2026-10", "2026-11", "2027-03"].includes(render.month))).toBe(true);
  });

  it("never lets an older response replace a newer one for the same month", async () => {
    const h = setup({ sources: [GOOGLE] });
    h.cache.start();
    // An edit elsewhere forces a second request while the first is in flight.
    h.cache.refresh("2026-10", { invalidate: true });
    expect(h.pending()).toHaveLength(2);

    await h.respond("google:default", "2026-10", ["new"], { last: true });
    expect(h.lastRender().ids).toEqual(["new"]);

    await h.respond("google:default", "2026-10", ["old"]);
    expect(h.lastRender().ids).toEqual(["new"]);
    expect(h.cache.peek(GOOGLE.key, "2026-10").items).toEqual([{ id: "new" }]);
  });

  it("jumps straight to a distant month without touching the months between", async () => {
    const h = setup({ sources: [GOOGLE] });
    h.cache.start();
    await h.drain();
    const count = h.requests.length;

    h.navigate("2028-03");
    await h.drain();
    expect(h.requested().slice(count).sort()).toEqual([
      "google:default 2028-02",
      "google:default 2028-03",
      "google:default 2028-04",
    ]);
    expect(h.lastRender().month).toBe("2028-03");
  });
});

describe("deduplication", () => {
  it("joins a request already in flight instead of repeating it", async () => {
    const h = setup({ sources: [GOOGLE] });
    h.cache.start();
    // A poll-style refresh and another show while October is loading.
    const refreshed = h.cache.refresh("2026-10");
    h.cache.show();
    expect(h.requests).toHaveLength(1);
    await h.respond("google:default", "2026-10");
    await expect(refreshed).resolves.toEqual([{ group: "google:default", ok: true }]);
  });

  it("refreshes only the calendars that aren't already being fetched", async () => {
    const work = { key: "google:default:work", group: "google:default" };
    const h = setup({ sources: [GOOGLE] });
    h.cache.start();
    await h.respond("google:default", "2026-10");
    // A calendar switched on: fetched by itself straight away…
    h.setSources([GOOGLE, work]);
    expect(h.pending().map((request) => request.keys)).toEqual([[work.key]]);
    // …so an explicit sync right after joins that and refetches the rest.
    h.cache.refresh("2026-10");
    expect(h.pending().map((request) => request.keys)).toEqual([[work.key], [GOOGLE.key]]);
  });

  it("lets the visible month take over a prefetch already under way", async () => {
    const h = setup({ sources: [GOOGLE] });
    h.cache.start();
    await h.respond("google:default", "2026-10");
    await vi.advanceTimersByTimeAsync(250);
    expect(h.pending().map((request) => request.month)).toContain("2026-11");

    h.navigate("2026-11");
    expect(h.requests.filter((request) => request.month === "2026-11")).toHaveLength(1);
    expect(h.cache.getStatus().loading).toBe(true);
    await h.respond("google:default", "2026-11");
    expect(h.lastRender().month).toBe("2026-11");
  });
});

describe("staleness and failures", () => {
  it("shows a stale month immediately and refreshes it in the background", async () => {
    const h = setup({ sources: [GOOGLE] });
    h.cache.start();
    await h.drain();
    h.advanceClock(DEFAULT_STALE_AFTER_MS + 1);
    const count = h.requests.length;

    h.navigate("2026-11");
    expect(h.lastRender()).toEqual({ month: "2026-11", ids: ["google:default@2026-11"] });
    expect(h.cache.getStatus()).toMatchObject({ loading: false, stale: true, refreshing: true });
    expect(h.requested().slice(count)).toEqual(["google:default 2026-11"]);

    await h.respond("google:default", "2026-11", ["updated"]);
    expect(h.lastRender().ids).toEqual(["updated"]);
    expect(h.cache.getStatus().stale).toBe(false);
  });

  it("keeps cached events when a refresh fails, and retries just that", async () => {
    const h = setup();
    h.cache.start();
    await h.respond("google:default", "2026-10", ["g1"]);
    await h.respond("outlook:default", "2026-10", ["o1"]);

    h.cache.refresh("2026-10", { invalidate: true });
    await h.fail("google:default", "2026-10");
    await h.respond("outlook:default", "2026-10", ["o2"]);

    expect(h.lastRender().ids).toEqual(["g1", "o2"]);
    expect(h.cache.getStatus().failedGroups).toEqual(["google:default"]);

    const count = h.requests.length;
    h.cache.retry();
    expect(h.requested().slice(count)).toEqual(["google:default 2026-10"]);
    await h.respond("google:default", "2026-10", ["g2"]);
    expect(h.lastRender().ids).toEqual(["g2", "o2"]);
    expect(h.cache.getStatus().failedGroups).toEqual([]);
  });

  it("never lets a slow or failing provider hold back the others", async () => {
    const h = setup();
    h.cache.start();
    await h.respond("outlook:default", "2026-10", ["o1"]);
    // Google still pending: Outlook's events are already on screen.
    expect(h.lastRender()).toEqual({ month: "2026-10", ids: ["o1"] });
    expect(h.cache.getStatus()).toMatchObject({ loading: false, refreshing: true });

    await h.fail("google:default", "2026-10");
    expect(h.lastRender().ids).toEqual(["o1"]);
    expect(h.cache.getStatus().failedGroups).toEqual(["google:default"]);
  });

  it("renders an empty month once every provider has failed, instead of loading forever", async () => {
    const h = setup();
    h.cache.start();
    await h.fail("google:default", "2026-10");
    await h.fail("outlook:default", "2026-10");
    expect(h.lastRender()).toEqual({ month: "2026-10", ids: [] });
    expect(h.cache.getStatus()).toMatchObject({
      loading: false,
      failedGroups: ["google:default", "outlook:default"],
    });
  });

  it("reports being offline", () => {
    const h = setup({ isOnline: () => false });
    expect(h.cache.getStatus().offline).toBe(true);
  });
});

describe("local edits", () => {
  const warm = async () => {
    const h = setup({ sources: [GOOGLE] });
    h.cache.start();
    await h.respond("google:default", "2026-10", ["a", "b"]);
    return h;
  };
  const dropB = (entry) => entry.items.filter((item) => item.id !== "b");

  it("isn't undone by a response to a request sent before the edit", async () => {
    const h = await warm();
    h.cache.refresh("2026-10"); // a poll, in flight
    h.cache.patch((entry) => (entry.month === "2026-10" ? dropB(entry) : null));
    await h.respond("google:default", "2026-10", ["a", "b"]);
    expect(h.cache.peek(GOOGLE.key, "2026-10").items.map((item) => item.id)).toEqual(["a"]);
    // …and the month will be asked for again.
    const count = h.requests.length;
    h.cache.show();
    expect(h.requests.length).toBe(count + 1);
  });

  it("isn't undone by a background fetch before the edit's own refresh lands", async () => {
    const h = await warm();
    h.cache.patch((entry) => dropB(entry));
    h.advanceClock(1000);
    h.cache.refresh("2026-10"); // poll, started after the edit
    await h.respond("google:default", "2026-10", ["a", "b"]); // provider not caught up
    expect(h.cache.peek(GOOGLE.key, "2026-10").items.map((item) => item.id)).toEqual(["a"]);

    // The edit's own refresh is authoritative.
    h.cache.refresh("2026-10", { invalidate: true });
    await h.respond("google:default", "2026-10", ["a", "c"]);
    expect(h.cache.peek(GOOGLE.key, "2026-10").items.map((item) => item.id)).toEqual(["a", "c"]);
  });

  it("stops protecting an edit whose refresh never came", async () => {
    const h = await warm();
    h.cache.patch((entry) => dropB(entry));
    h.advanceClock(LOCAL_CHANGE_GRACE_MS + 1);
    h.cache.refresh("2026-10");
    await h.respond("google:default", "2026-10", ["a", "b"]);
    expect(h.cache.peek(GOOGLE.key, "2026-10").items.map((item) => item.id)).toEqual(["a", "b"]);
  });

  it("marks every other cached month stale after an edit's refresh", async () => {
    const h = setup({ sources: [GOOGLE] });
    h.cache.start();
    await h.drain();
    h.cache.refresh("2026-10", { invalidate: true });
    await h.respond("google:default", "2026-10");
    const count = h.requests.length;
    h.navigate("2026-11");
    // Shown at once, but refetched: the edit may have reached it.
    expect(h.lastRender().month).toBe("2026-11");
    expect(h.requested().slice(count)).toContain("google:default 2026-11");
  });
});

describe("accounts", () => {
  it("forgets a disconnected account, including its requests in flight", async () => {
    const h = setup();
    h.cache.start();
    await h.drain();
    h.cache.refresh("2026-10", { groups: ["google:default"], invalidate: true });
    const inFlight = h.pending()[0];

    h.cache.purge((sourceKey) => sourceKey.startsWith("google:default:"));
    h.setSources([OUTLOOK]);
    expect(inFlight.signal.aborted).toBe(true);
    expect(h.cache.sourceKeysInCache()).toEqual([OUTLOOK.key]);
    expect(h.lastRender().ids).toEqual(["outlook:default@2026-10"]);

    // Reconnecting under the same id starts from nothing — no old data.
    const count = h.requests.length;
    h.setSources([GOOGLE, OUTLOOK]);
    expect(h.lastRender().ids).toEqual(["outlook:default@2026-10"]);
    expect(h.requested().slice(count)).toEqual(["google:default 2026-10"]);
  });

  it("composes only the calendars currently enabled", async () => {
    const h = setup();
    h.cache.start();
    await h.drain();
    h.setSources([OUTLOOK]);
    expect(h.lastRender().ids).toEqual(["outlook:default@2026-10"]);
    // Re-enabled: still cached, shown instantly with no request.
    const count = h.requests.length;
    h.setSources([GOOGLE, OUTLOOK]);
    expect(h.lastRender().ids).toEqual(["google:default@2026-10", "outlook:default@2026-10"]);
    expect(h.requests.length).toBe(count);
  });
});

describe("persistence", () => {
  it("shows hydrated months before the network, and persists what it fetches", async () => {
    const saved = [];
    const h = setup({
      sources: [GOOGLE],
      storage: { put: (record) => saved.push(record), remove: () => {} },
    });
    h.cache.hydrate([
      {
        key: `${GOOGLE.key}|2026-10`,
        sourceKey: GOOGLE.key,
        month: "2026-10",
        items: [{ id: "from-disk" }],
        fetchedAt: 1_000_000 - 1000,
      },
    ]);
    expect(h.lastRender()).toEqual({ month: "2026-10", ids: ["from-disk"] });

    // Still fresh: starting doesn't refetch it.
    h.cache.start();
    expect(h.requested()).not.toContain("google:default 2026-10");
    await h.drain();
    expect(saved.map((record) => record.month).sort()).toEqual(["2026-09", "2026-11"]);
    expect(Object.keys(saved[0]).sort()).toEqual(["fetchedAt", "items", "key", "lastUsed", "month", "sourceKey"]);
  });

  it("evicts the least recently used months beyond its bound, never the visible window", async () => {
    const removed = [];
    const h = setup({
      sources: [GOOGLE],
      maxEntries: 3,
      storage: { put: () => {}, remove: (keys) => removed.push(...keys) },
    });
    h.cache.start();
    await h.drain(); // Sep, Oct, Nov
    h.navigate("2027-06");
    await h.drain(); // May, Jun, Jul
    expect(removed.map((key) => key.split("|")[1]).sort()).toEqual(["2026-09", "2026-10", "2026-11"]);
    expect(h.cache.peek(GOOGLE.key, "2027-06")).not.toBeNull();
  });
});

describe("glimpsing other months", () => {
  it("composes any cached month from the sources in use, and says when data changes", async () => {
    const h = setup();
    const changes = [];
    h.cache.subscribeChanges(() => changes.push(h.cache.getRevision()));
    h.cache.start();
    await h.drain();

    expect(h.cache.compose("2026-11").map((item) => item.id)).toEqual([
      "google:default@2026-11",
      "outlook:default@2026-11",
    ]);
    expect(h.cache.compose("2027-05")).toBeNull();
    expect(changes.length).toBeGreaterThanOrEqual(6); // one per fetched month and account

    h.setSources([OUTLOOK]);
    expect(h.cache.compose("2026-11").map((item) => item.id)).toEqual(["outlook:default@2026-11"]);
  });

  it("prepares fresh items with what the same month held before", async () => {
    const h = setup({
      sources: [GOOGLE],
      prepare: (items, previous) =>
        items.map((item) => ({ ...item, color: previous.find((p) => p.id === item.id)?.color || "new" })),
    });
    h.cache.start();
    await h.respond("google:default", "2026-10", ["a"]);
    h.cache.patch((entry) => entry.items.map((item) => ({ ...item, color: "kept" })));
    h.advanceClock(LOCAL_CHANGE_GRACE_MS + 1);
    h.cache.refresh("2026-10", { invalidate: true });
    await h.respond("google:default", "2026-10", ["a", "b"]);
    expect(h.cache.peek(GOOGLE.key, "2026-10").items).toEqual([
      { id: "a", color: "kept" },
      { id: "b", color: "new" },
    ]);
  });
});
