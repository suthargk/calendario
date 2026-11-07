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

const dbPromises = new Map();

// One promise per database. Every store the database holds is listed up
// front, so the upgrade creates them all.
const openDb = (dbName = DB_NAME, storeNames = ["events", "holidays"], version = DB_VERSION) => {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  if (!dbPromises.has(dbName)) {
    dbPromises.set(
      dbName,
      new Promise((resolve) => {
        const request = indexedDB.open(dbName, version);
        request.onupgradeneeded = () => {
          const db = request.result;
          storeNames.forEach((name) => {
            if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: "key" });
          });
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => resolve(null);
        request.onblocked = () => resolve(null);
      }),
    );
  }
  return dbPromises.get(dbName);
};

const run = async (database, storeName, mode, work) => {
  const db = await openDb(...database);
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

// Batched, best-effort record storage for one object store. `database` is
// [dbName, storeNames, version] — the month cache's own by default; the task
// cache keeps a database of its own (see services/tasks/taskSync.js).
export const createRecordStorage = (storeName, database = []) => {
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
    run(database, storeName, "readwrite", (store) => {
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
    loadAll: () =>
      run(database, storeName, "readonly", (store) => store.getAll()).then((records) => records || []),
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

export const createMonthCacheStorage = (storeName) => createRecordStorage(storeName);
