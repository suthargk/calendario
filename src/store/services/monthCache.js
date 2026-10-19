import { addMonths } from './monthCacheTime';

// A month counts as fresh for this long after its fetch started; after that
// it's still shown straight away, and refetched in the background.
export const DEFAULT_STALE_AFTER_MS = 5 * 60 * 1000;
// Entries are per calendar per month — 10 calendars over 12 months is 120.
export const DEFAULT_MAX_ENTRIES = 240;
// While an edit hasn't been confirmed by a refresh of its own, a background
// fetch that started after it still mustn't undo it (the provider may not
// reflect it yet). Past this, ordinary fetches win again, so a change whose
// follow-up refresh never came can't pin wrong data in place.
export const LOCAL_CHANGE_GRACE_MS = 60 * 1000;

// The month cache behind the calendar: per-source (one calendar of one
// account, or the holiday calendar), per-month entries in front of the
// providers, which follow whichever month is on screen.
//
// Everything outside is injected, so this file knows nothing about Redux,
// providers or storage:
//
//   getVisibleMonth()                      the month on screen ("2026-10")
//   getSources()                           what the month is made of right now:
//                                          [{ key, group, ... }] in display order.
//                                          Sources sharing a `group` (an account)
//                                          are fetched by one request batch.
//   fetchGroup({ group, sources, month, signal })
//                                          -> { [sourceKey]: items }
//   render(month, items)                   puts the visible month in the store
//   onFetched({ group, sources, ok, error })  after every finished request
//   prepare(items, previousItems)          optional: shapes fresh items before
//                                          they're cached (e.g. keeping colors
//                                          already given to the same events)
//   storage                                optional { put(record), remove(keys) }
//
// What it guarantees:
//   - the store only ever gets the visible month, composed from the cache —
//     so a late response for another month can't show up on screen, and a
//     late response for this month can't replace a newer one;
//   - one request per source and month at a time (later callers join it);
//   - the visible month is fetched first; neighbours are prefetched after,
//     a couple at a time, and requests for months the user has moved well
//     away from are cancelled;
//   - edits made locally survive background refreshes that predate them.
export const createMonthCache = ({
  getVisibleMonth,
  getSources,
  fetchGroup,
  render,
  onFetched = () => {},
  prepare = (items) => items,
  storage = null,
  isOnline = () => true,
  // The month the store already holds when the cache starts (e.g. one
  // restored from a snapshot), so it isn't treated as loading.
  initiallyRendered = false,
  now = () => Date.now(),
  setTimer = setTimeout,
  clearTimer = clearTimeout,
  staleAfterMs = DEFAULT_STALE_AFTER_MS,
  maxEntries = DEFAULT_MAX_ENTRIES,
  prefetchDelayMs = 200,
  prefetchConcurrency = 2,
  prefetchRadius = 1,
}) => {
  // entryKey -> { key, sourceKey, month, items, fetchedAt, lastUsed,
  //               generation, version, localVersion, localChangedAt }
  const entries = new Map();
  // entryKey -> the request currently fetching it
  const inflight = new Map();
  // entryKey -> { group, error, version } — the latest failure, if newer
  // than the entry
  const failures = new Map();
  const jobs = new Set();
  const listeners = new Set();
  // Told whenever cached data itself changes (not just the status).
  const changeListeners = new Set();
  let revision = 0;
  let queue = []; // [{ month, group }] waiting to be prefetched
  let prefetchTimer = null;
  // Bumped to make every cached entry stale at once (after an edit).
  let generation = 0;
  // Orders every request and local edit.
  let version = 0;
  let started = false;
  let status = null;

  const keyOf = (sourceKey, month) => `${sourceKey}|${month}`;
  const sourcesSignature = (sources) => sources.map((source) => source.key).join(",");
  // What the store holds: a month, composed from a given set of sources.
  let rendered = initiallyRendered
    ? `${getVisibleMonth()}#${sourcesSignature(getSources())}`
    : null;

  const isFresh = (entry) =>
    !!entry && entry.generation === generation && now() - entry.fetchedAt < staleAfterMs;

  const windowOf = (month) => {
    const months = new Set();
    for (let offset = -prefetchRadius; offset <= prefetchRadius; offset += 1) {
      months.add(addMonths(month, offset));
    }
    return months;
  };

  // A request already in flight can stand in for a new one only if nothing
  // since it started (an edit, an invalidation) could make its answer stale.
  const joinableJob = (key) => {
    const job = inflight.get(key);
    if (!job || job.generation !== generation) return null;
    if ((entries.get(key)?.localVersion || 0) > job.version) return null;
    return job;
  };

  const needsFetch = (source, month) => {
    const key = keyOf(source.key, month);
    return !isFresh(entries.get(key)) && !joinableJob(key);
  };

  const computeStatus = () => {
    const month = getVisibleMonth();
    const sources = getSources();
    const failedGroups = [];
    let stale = false;
    sources.forEach((source) => {
      const key = keyOf(source.key, month);
      const entry = entries.get(key);
      const failure = failures.get(key);
      if (failure && !failedGroups.includes(source.group)) failedGroups.push(source.group);
      if (entry && !isFresh(entry)) stale = true;
    });
    return {
      month,
      loading: rendered !== `${month}#${sourcesSignature(sources)}`,
      refreshing: [...jobs].some((job) => job.month === month),
      stale,
      failedGroups,
      offline: !isOnline(),
    };
  };

  const changed = () => {
    revision += 1;
    changeListeners.forEach((listener) => listener());
  };

  const notify = () => {
    const next = computeStatus();
    if (status && JSON.stringify(next) === JSON.stringify(status)) return;
    status = next;
    listeners.forEach((listener) => listener(status));
  };

  // Puts the visible month in the store from whatever is cached for it —
  // as soon as at least one source has something, so one slow or failing
  // account never holds the others back. With nothing cached at all it's
  // left alone (loading), until every source has answered one way or
  // the other.
  const renderVisible = () => {
    const month = getVisibleMonth();
    const sources = getSources();
    const parts = [];
    let hasAny = false;
    let allSettled = true;
    sources.forEach((source) => {
      const key = keyOf(source.key, month);
      const entry = entries.get(key);
      if (entry) {
        entry.lastUsed = now();
        parts.push(entry.items);
        hasAny = true;
      } else if (!failures.has(key)) {
        allSettled = false;
      }
    });
    if (hasAny || allSettled) {
      rendered = `${month}#${sourcesSignature(sources)}`;
      render(month, parts.flat());
    }
    notify();
  };

  const evict = () => {
    if (entries.size <= maxEntries) return;
    const keep = windowOf(getVisibleMonth());
    const removable = [...entries.values()]
      .filter((entry) => !keep.has(entry.month))
      .sort((a, b) => a.lastUsed - b.lastUsed);
    const removed = removable.slice(0, entries.size - maxEntries).map((entry) => entry.key);
    removed.forEach((key) => entries.delete(key));
    if (removed.length) storage?.remove(removed);
  };

  const persist = (entry) =>
    storage?.put({
      key: entry.key,
      sourceKey: entry.sourceKey,
      month: entry.month,
      items: entry.items,
      fetchedAt: entry.fetchedAt,
      lastUsed: entry.lastUsed,
    });

  const settle = (job, sources, itemsBySource) => {
    sources.forEach((source) => {
      const key = keyOf(source.key, job.month);
      const existing = entries.get(key);
      // Overtaken by a newer response for the same month.
      if (existing && existing.version > job.version) return;
      if (existing?.localVersion) {
        // An edit made after this request went out: the response can't
        // know about it, so it'll need asking again.
        if (existing.localVersion > job.version) {
          existing.fetchedAt = 0;
          return;
        }
        // Made before, but not yet confirmed by its own refresh.
        if (!job.authoritative && job.startedAt - existing.localChangedAt < LOCAL_CHANGE_GRACE_MS) {
          return;
        }
      }
      const failure = failures.get(key);
      if (failure && failure.version < job.version) failures.delete(key);
      const entry = {
        key,
        sourceKey: source.key,
        month: job.month,
        items: prepare(itemsBySource?.[source.key] || [], existing?.items || []),
        fetchedAt: job.startedAt,
        lastUsed: now(),
        generation: job.generation,
        version: job.version,
        localVersion: 0,
        localChangedAt: 0,
      };
      entries.set(key, entry);
      persist(entry);
    });
    evict();
  };

  const fail = (job, sources, error) => {
    sources.forEach((source) => {
      const key = keyOf(source.key, job.month);
      if ((entries.get(key)?.version || 0) > job.version) return;
      if ((failures.get(key)?.version || 0) > job.version) return;
      failures.set(key, { group: job.group, error, version: job.version });
    });
  };

  const detach = (job) => {
    jobs.delete(job);
    job.keys.forEach((key) => {
      if (inflight.get(key) === job) inflight.delete(key);
    });
  };

  const abort = (job) => {
    job.aborted = true;
    job.controller?.abort();
    detach(job);
  };

  let pump = () => {};

  const runJob = (month, group, sources, kind, { authoritative = false } = {}) => {
    const job = {
      month,
      group,
      kind,
      authoritative,
      controller: typeof AbortController === "undefined" ? null : new AbortController(),
      version: ++version,
      generation,
      startedAt: now(),
      keys: sources.map((source) => keyOf(source.key, month)),
      aborted: false,
    };
    job.keys.forEach((key) => inflight.set(key, job));
    jobs.add(job);

    // Sent right away; a fetcher that throws synchronously still lands in
    // the failure branch.
    job.promise = new Promise((resolve) =>
      resolve(fetchGroup({ group, sources, month, signal: job.controller?.signal })),
    )
      .then(
        (itemsBySource) => {
          if (job.aborted) return { group, ok: false, aborted: true };
          settle(job, sources, itemsBySource);
          changed();
          onFetched({ group, sources, ok: true });
          return { group, ok: true };
        },
        (error) => {
          if (job.aborted) return { group, ok: false, aborted: true };
          fail(job, sources, error);
          onFetched({ group, sources, ok: false, error });
          return { group, ok: false, error };
        },
      )
      .then((outcome) => {
        detach(job);
        if (!outcome.aborted && month === getVisibleMonth()) renderVisible();
        else notify();
        pump();
        return outcome;
      });
    notify();
    return job;
  };

  const groupSources = (sources) => {
    const groups = new Map();
    sources.forEach((source) => {
      if (!groups.has(source.group)) groups.set(source.group, []);
      groups.get(source.group).push(source);
    });
    return groups;
  };

  const startJobs = (month, sources, kind, options) =>
    [...groupSources(sources)].map(([group, members]) => runJob(month, group, members, kind, options));

  pump = () => {
    // The month on screen (and any refresh after an edit) goes first.
    if ([...jobs].some((job) => job.kind !== "prefetch")) return;
    const window = windowOf(getVisibleMonth());
    let running = [...jobs].filter((job) => job.kind === "prefetch").length;
    while (running < prefetchConcurrency && queue.length) {
      const { month, group } = queue.shift();
      if (!window.has(month)) continue;
      const sources = getSources().filter(
        (source) => source.group === group && needsFetch(source, month),
      );
      if (!sources.length) continue;
      runJob(month, group, sources, "prefetch");
      running += 1;
    }
  };

  const schedulePrefetch = () => {
    clearTimer(prefetchTimer);
    prefetchTimer = setTimer(() => {
      prefetchTimer = null;
      const visible = getVisibleMonth();
      const months = [];
      for (let offset = 1; offset <= prefetchRadius; offset += 1) {
        months.push(addMonths(visible, offset), addMonths(visible, -offset));
      }
      const sources = getSources();
      months.forEach((month) => {
        groupSources(sources.filter((source) => needsFetch(source, month))).forEach((_, group) => {
          if (!queue.some((task) => task.month === month && task.group === group)) {
            queue.push({ month, group });
          }
        });
      });
      pump();
    }, prefetchDelayMs);
  };

  // Shows the visible month from the cache, fetches whatever of it is
  // missing or stale, drops work for months now out of reach and queues the
  // neighbours. Called whenever the visible month or its sources change.
  const show = () => {
    renderVisible();
    if (!started) return;

    const month = getVisibleMonth();
    const window = windowOf(month);
    [...jobs].forEach((job) => {
      if (job.kind !== "refresh" && !window.has(job.month)) abort(job);
      // A neighbour still being prefetched is what's on screen now.
      else if (job.month === month && job.kind === "prefetch") job.kind = "visible";
    });
    queue = queue.filter((task) => window.has(task.month));

    const needed = getSources().filter((source) => needsFetch(source, month));
    if (needed.length) startJobs(month, needed, "visible");
    schedulePrefetch();
    notify();
  };

  // Fetches `month` for every source (or those of `groups`) whether cached
  // or not. With `invalidate` (after an edit) every other cached month is
  // marked stale too and in-flight requests aren't reused, since the edit
  // may reach them; without it (a sync or poll) a request already under way
  // is joined rather than repeated. Resolves one `{ group, ok, error }` per
  // group; never rejects.
  const refresh = (month, { groups, invalidate = false } = {}) => {
    if (invalidate) generation += 1;
    const sources = getSources().filter((source) => !groups || groups.includes(source.group));
    const promises = [];
    groupSources(sources).forEach((members, group) => {
      const joined = new Set();
      const rest = invalidate
        ? members
        : members.filter((source) => {
            const job = joinableJob(keyOf(source.key, month));
            if (job) joined.add(job);
            return !job;
          });
      joined.forEach((job) => promises.push(job.promise));
      if (rest.length) {
        promises.push(runJob(month, group, rest, "refresh", { authoritative: invalidate }).promise);
      }
    });
    return Promise.all(promises);
  };

  return {
    start() {
      started = true;
      show();
    },

    show,
    refresh,

    // Fetches just what failed for the month on screen.
    retry() {
      const month = getVisibleMonth();
      const failed = getSources().filter((source) => failures.has(keyOf(source.key, month)));
      if (failed.length) startJobs(month, failed, "visible");
    },

    invalidate() {
      generation += 1;
      notify();
    },

    // Forgets every source `matches(sourceKey)` picks — cached months,
    // failures and requests still in flight — for an account that's gone.
    purge(matches) {
      const removed = [];
      entries.forEach((entry, key) => {
        if (matches(entry.sourceKey)) removed.push(key);
      });
      removed.forEach((key) => entries.delete(key));
      [...failures.keys()].forEach((key) => {
        if (matches(key.split("|")[0])) failures.delete(key);
      });
      [...jobs].forEach((job) => {
        if (job.keys.some((key) => matches(key.split("|")[0]))) abort(job);
      });
      if (removed.length) {
        storage?.remove(removed);
        changed();
      }
      notify();
    },

    // Applies an edit made here (before the provider confirms it) to every
    // cached month: `update(entry)` returns the entry's new items, or null
    // to leave it alone. Patched months are protected from responses that
    // can't know about the edit yet.
    patch(update) {
      const localVersion = ++version;
      let patched = false;
      entries.forEach((entry) => {
        const items = update(entry);
        if (!items) return;
        entry.items = items;
        entry.localVersion = localVersion;
        entry.localChangedAt = now();
        persist(entry);
        patched = true;
      });
      if (patched) changed();
    },

    // Seeds the cache from persisted records without overriding anything
    // already fetched this session.
    hydrate(records) {
      records.forEach((record) => {
        if (entries.has(record.key)) return;
        entries.set(record.key, {
          ...record,
          lastUsed: record.lastUsed || 0,
          generation,
          version: 0,
          localVersion: 0,
          localChangedAt: 0,
        });
      });
      evict();
      changed();
      if (rendered?.split("#")[0] !== getVisibleMonth()) renderVisible();
      else notify();
    },

    // Whatever is cached for any month, from the sources in use now — null
    // when none of them has anything for it yet. For showing a glimpse of a
    // month that isn't the one on screen (e.g. the day strip's spill-over
    // days); never fetches.
    compose(month) {
      const parts = getSources()
        .map((source) => entries.get(keyOf(source.key, month))?.items)
        .filter(Boolean);
      return parts.length ? parts.flat() : null;
    },

    getRevision: () => revision,

    subscribeChanges(listener) {
      changeListeners.add(listener);
      return () => changeListeners.delete(listener);
    },

    getStatus() {
      if (!status) status = computeStatus();
      return status;
    },

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    // For tests and debugging.
    peek: (sourceKey, month) => entries.get(keyOf(sourceKey, month)) || null,
    sourceKeysInCache: () => [...new Set([...entries.values()].map((entry) => entry.sourceKey))],
  };
};
