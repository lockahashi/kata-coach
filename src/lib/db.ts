import type { KataOverride, PracticeSession } from '../types';

const DB_NAME = 'kata-coach';
const DB_VERSION = 1;
const SESSIONS = 'sessions';
const OVERRIDES = 'overrides';

let dbPromise: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(SESSIONS)) {
          const s = db.createObjectStore(SESSIONS, { keyPath: 'id' });
          s.createIndex('kataId', 'kataId');
        }
        if (!db.objectStoreNames.contains(OVERRIDES)) {
          db.createObjectStore(OVERRIDES, { keyPath: 'kataId' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

function wrap<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function store(name: string, mode: IDBTransactionMode) {
  const db = await open();
  return db.transaction(name, mode).objectStore(name);
}

export async function addSession(s: PracticeSession) {
  await wrap((await store(SESSIONS, 'readwrite')).put(s));
  notify();
}

export async function getSessions(): Promise<PracticeSession[]> {
  const all = await wrap((await store(SESSIONS, 'readonly')).getAll());
  return (all as PracticeSession[]).sort((a, b) => a.startedAt - b.startedAt);
}

export async function getOverrides(): Promise<KataOverride[]> {
  return (await wrap((await store(OVERRIDES, 'readonly')).getAll())) as KataOverride[];
}

export async function putOverride(o: KataOverride) {
  await wrap((await store(OVERRIDES, 'readwrite')).put(o));
  notify();
}

export async function deleteOverride(kataId: string) {
  await wrap((await store(OVERRIDES, 'readwrite')).delete(kataId));
  notify();
}

/** Ask the browser not to evict our data. iOS may still evict data of rarely used web apps. */
export async function requestPersistence(): Promise<boolean> {
  try {
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}

// Tiny change notification so screens can refresh after writes.
const listeners = new Set<() => void>();
export function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
function notify() {
  listeners.forEach((fn) => fn());
}
