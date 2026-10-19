// Persists the month cache in IndexedDB, so a reopened popup can show (and
// navigate) months it fetched last time straight away, offline included.
// IndexedDB rather than chrome.storage/localStorage: a busy calendar's year
// of months runs to megabytes, past localStorage's quota and slow to
// (de)serialize in one blob; IndexedDB stores each month as its own record.
//
// Records hold events only — never tokens. Writes are batched; every call is
// best effort, and with IndexedDB unavailable (a test runner, a blocked
// profile) the cache simply lives in memory only.
const DB_NAME = "calendario_month_cache";
const DB_VERSION = 1;
const WRITE_DELAY_MS = 500;

let dbPromise = null;

const openDb = () => {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  if (!dbPromise) {
    dbPromise = new Promise((resolve) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        ["events", "holidays"].forEach((name) => {
          if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: "key" });
        });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    });
  }
  return dbPromise;
};

const run = async (storeName, mode, work) => {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const transaction = db.transaction(storeName, mode);
      const result = work(transaction.objectStore(storeName));
      transaction.oncomplete = () => resolve(result?.result ?? null);
      transaction.onerror = () => resolve(null);
      transaction.onabort = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
};

export const createMonthCacheStorage = (storeName) => {
  const pendingPuts = new Map();
  const pendingRemovals = new Set();
  let timer = null;

  const flush = () => {
    clearTimeout(timer);
    timer = null;
    if (!pendingPuts.size && !pendingRemovals.size) return;
    const puts = [...pendingPuts.values()];
    const removals = [...pendingRemovals];
    pendingPuts.clear();
    pendingRemovals.clear();
    run(storeName, "readwrite", (store) => {
      removals.forEach((key) => store.delete(key));
      // Structured clone throws on anything uncloneable — skip that record
      // rather than lose the whole batch.
      puts.forEach((record) => {
        try {
          store.put(record);
        } catch {
          // Not persisted; it's still in memory.
        }
      });
    });
  };

  const schedule = () => {
    if (!timer) timer = setTimeout(flush, WRITE_DELAY_MS);
  };

  if (typeof window !== "undefined") window.addEventListener("pagehide", flush);

  return {
    loadAll: () => run(storeName, "readonly", (store) => store.getAll()).then((records) => records || []),
    put(record) {
      pendingRemovals.delete(record.key);
      pendingPuts.set(record.key, record);
      schedule();
    },
    remove(keys) {
      keys.forEach((key) => {
        pendingPuts.delete(key);
        pendingRemovals.add(key);
      });
      schedule();
    },
  };
};
