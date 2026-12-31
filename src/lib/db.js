import { DB_NAME, DB_VERSION, LEGACY_DB_NAME } from './constants.js';

const memFallback = {
  characters: new Map(),
  chats: new Map(),
  gallery: new Map(),
  storyboards: new Map(),
  starNodes: new Map(),
  settings: new Map(),
};

const STORE_KEY_MAP = {
  characters: 'id',
  chats: 'key',
  gallery: 'id',
  storyboards: 'id',
  starNodes: 'id',
  settings: 'key',
};

let dbPromise = null;

export function openDB(name = DB_NAME, version = DB_VERSION) {
  if (name === DB_NAME && dbPromise) return dbPromise;
  const p = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('IndexedDB unavailable'));
    const req = indexedDB.open(name, version);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains('characters')) db.createObjectStore('characters', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('chats')) db.createObjectStore('chats', { keyPath: 'key' });
      if (!db.objectStoreNames.contains('gallery')) db.createObjectStore('gallery', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('storyboards')) db.createObjectStore('storyboards', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('starNodes')) db.createObjectStore('starNodes', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('settings')) db.createObjectStore('settings', { keyPath: 'key' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      if (name === DB_NAME) dbPromise = null;
      reject(req.error || new Error('IDB open failed'));
    };
  });
  if (name === DB_NAME) dbPromise = p;
  return p;
}

export async function idbGetAll(store) {
  try {
    const db = await openDB();
    return await new Promise((res, rej) => {
      const tx = db.transaction(store, 'readonly');
      const r = tx.objectStore(store).getAll();
      r.onsuccess = () => res(r.result || []);
      r.onerror = () => rej(r.error);
    });
  } catch {
    return Array.from(memFallback[store]?.values() || []);
  }
}

export async function idbPut(store, item) {
  try {
    const db = await openDB();
    return await new Promise((res, rej) => {
      const tx = db.transaction(store, 'readwrite');
      const r = tx.objectStore(store).put(item);
      r.onsuccess = () => res(true);
      r.onerror = () => rej(r.error);
    });
  } catch {
    const k = item[STORE_KEY_MAP[store] || 'id'];
    memFallback[store]?.set(k, item);
    return false;
  }
}

export async function idbDelete(store, key) {
  try {
    const db = await openDB();
    return await new Promise((res, rej) => {
      const tx = db.transaction(store, 'readwrite');
      const r = tx.objectStore(store).delete(key);
      r.onsuccess = () => res(true);
      r.onerror = () => rej(r.error);
    });
  } catch {
    memFallback[store]?.delete(key);
    return false;
  }
}

export async function idbClearAll() {
  try {
    const db = await openDB();
    await Promise.all(
      Object.keys(STORE_KEY_MAP).map(
        (s) =>
          new Promise((res) => {
            const tx = db.transaction(s, 'readwrite');
            const req = tx.objectStore(s).clear();
            req.onsuccess = () => res();
            req.onerror = () => res();
            tx.onerror = () => res();
          })
      )
    );
  } catch {
    // Fallback cleared below
  } finally {
    Object.values(memFallback).forEach((m) => m.clear());
  }
}

export async function tryMigrateFromV17() {
  try {
    if (typeof indexedDB === 'undefined' || !indexedDB.databases) return [];
    const dbs = await indexedDB.databases();
    if (!dbs.some((d) => d.name === LEGACY_DB_NAME)) return [];
    const legacyDb = await new Promise((res, rej) => {
      const r = indexedDB.open(LEGACY_DB_NAME);
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    if (!legacyDb.objectStoreNames.contains('characters')) {
      legacyDb.close();
      return [];
    }
    const chars = await new Promise((res) => {
      const r = legacyDb.transaction('characters', 'readonly').objectStore('characters').getAll();
      r.onsuccess = () => res(r.result || []);
      r.onerror = () => res([]);
    });
    legacyDb.close();
    return chars;
  } catch {
    return [];
  }
}

export function loadLS(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function saveLS(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function estimateBytes(data) {
  try {
    return new Blob([JSON.stringify(data)]).size;
  } catch {
    return 0;
  }
}
