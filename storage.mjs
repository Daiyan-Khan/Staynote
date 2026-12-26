import { freshDemo, readDemo } from './model.mjs';

export const storageKey = 'staynote:golden-wattle:demo:v1';

// Keep a full read → change → write together, even across windows. Some private
// browser contexts deny Web Locks as well as storage. Still allow a local session.
export async function withDemoLock(action, browser = globalThis.navigator) {
  let started = false;
  try {
    const locks = browser?.locks;
    if (locks) {
      return await locks.request(storageKey, () => {
        started = true;
        return action();
      });
    }
  } catch (error) {
    if (started) throw error;
  }
  return action();
}

// A browser can grant a lock just before a peer's storage event arrives.
// Keep the starting snapshot unchanged. Each edit replaces only its own note.
const recordRoot = storageKey + ':record:';
const prefixFor = epoch => recordRoot + epoch + ':';

export function touchesDemo(key) {
  return key === null || key === storageKey || key.startsWith(recordRoot);
}

function keysUnder(storage, prefix) {
  const keys = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key?.startsWith(prefix)) keys.push(key);
  }
  return keys;
}

function combine(seed, base, records) {
  const state = readDemo(seed, base);
  const prefix = prefixFor(state.epoch);
  const byId = new Map(state.notes.map(n => [n.id, n]));
  const times = new Map();
  for (const [key, value] of records) {
    if (!key.startsWith(prefix) || value === null) continue;
    const { created, note } = JSON.parse(value);
    if (!Number.isFinite(created) || !note?.id || key !== prefix + note.id) throw Error('Invalid record');
    times.set(note.id, created);
    byId.set(note.id, note);
  }
  // Preserve the order of the four examples and any earlier demo snapshot.
  const ids = new Set(state.notes.map(n => n.id));
  const extra = [...byId.values()].filter(n => !ids.has(n.id));
  extra.sort((a, b) => times.get(b.id) - times.get(a.id) || a.id.localeCompare(b.id));
  state.notes = [...extra, ...state.notes.map(n => byId.get(n.id))];
  return { raw: JSON.stringify(state), times };
}

export function demoStore(seed, getStorage = () => window.localStorage) {
  let state, base, lastRaw;
  let mode = 'local';
  let created = new Map();

  function write(note) {
    if (mode !== 'local') return true;
    if (!note?.id) throw Error('Missing note');
    try {
      const storage = getStorage();
      // A remote reset takes precedence over a delayed edit.
      if (storage.getItem(storageKey) !== base) return false;
      if (!created.has(note.id)) created.set(note.id, Date.now());
      const record = { created: created.get(note.id), note };
      storage.setItem(prefixFor(state.epoch) + note.id, JSON.stringify(record));
      lastRaw = JSON.stringify(state);
    } catch {
      mode = 'temporary';
    }
    return true;
  }

  function sync() {
    if (mode !== 'local') return false;
    let raw, records;
    try {
      const storage = getStorage();
      raw = storage.getItem(storageKey);
      records = keysUnder(storage, recordRoot).map(key => [key, storage.getItem(key)]);
    } catch {
      mode = 'temporary';
      state ??= freshDemo(seed);
      return true;
    }
    if (raw === null) {
      reset();
      return true;
    }
    const previous = state?.epoch;
    try {
      const next = combine(seed, raw, records);
      if (lastRaw === next.raw && state) return false;
      state = readDemo(seed, next.raw);
      base = raw;
      lastRaw = next.raw;
      created = next.times;
    } catch {
      mode = 'invalid';
      state = null;
      return true;
    }
    // Discard late writes from the session this tab just left.
    if (previous && state.epoch !== previous) {
      try {
        const storage = getStorage();
        for (const key of keysUnder(storage, prefixFor(previous))) storage.removeItem(key);
      } catch {
        mode = 'temporary';
      }
    }
    return true;
  }

  function reset(temporary = false) {
    mode = temporary ? 'temporary' : 'local';
    state = freshDemo(seed);
    created = new Map();
    base = lastRaw = JSON.stringify(state);
    if (temporary) return;
    try {
      const storage = getStorage();
      const old = keysUnder(storage, recordRoot);
      // Only clear this demo's records after the replacement has succeeded.
      storage.setItem(storageKey, base);
      for (const key of old) storage.removeItem(key);
    } catch {
      mode = 'temporary';
    }
  }

  sync();
  return { get state() { return state; }, get mode() { return mode; }, write, sync, reset };
}
