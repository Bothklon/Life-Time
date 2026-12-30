// PaperCut Core: several separate saves for one game, built on core/storage.js. No game rules and no screen code here.
// - Each slot has its own key, so one save can never be written over another.
// - A single save from before slots existed is copied into the first free slot once. The original key is never changed.
// - Every open slot has a token. When a second tab opens or deletes it, the first tab gets 'taken' and must stop saving.
import { createStorage, DEFAULT_MAX_SAVE_BYTES, byteLength } from './storage.js';

export function createSlots({ backend, gameId, count = 4, maxBytes = DEFAULT_MAX_SAVE_BYTES, maxTotalBytes = maxBytes * count, extraBytes = () => 0, now = () => Date.now(), ...options }) {
  const base = `papercut:${gameId}`, indexKey = `${base}:slots`;
  let seen = 0, inPlace = -1; // inPlace: the storage had no room for the copy, so that slot uses the old key directly
  const keyOf = i => (i === inPlace ? base : `${base}:slot${i + 1}`);
  const valid = i => Number.isInteger(i) && i >= 0 && i < count;
  const read = key => { try { return backend.getItem(key); } catch { return null; } };
  const write = (key, text) => { try { backend.setItem(key, text); return true; } catch { return false; } };
  const drop = key => { try { backend.removeItem(key); } catch { /* storage blocked */ } };
  const store = i => createStorage({ backend, gameId, maxBytes, ...options, key: keyOf(i) });
  const token = () => `${now().toString(36)}-${(seen += 1)}-${Math.random().toString(36).slice(2, 8)}`;
  const index = () => {
    let box = null;
    try { box = JSON.parse(read(indexKey)); } catch { /* unreadable: start a new one */ }
    const ok = box && typeof box === 'object' ? box : {};
    return { last: valid(ok.last) ? ok.last : -1, moved: Boolean(ok.moved), slots: ok.slots && typeof ok.slots === 'object' ? ok.slots : {} };
  };
  const setIndex = box => write(indexKey, JSON.stringify(box));

  const api = {
    count,
    maxBytes,
    maxTotalBytes,
    // Every key this module writes, to take a full copy before a big change.
    keys: () => [indexKey, ...Array.from({ length: count }, (_, i) => [keyOf(i), ...Array.from({ length: options.version }, (_, v) => `${keyOf(i)}:backup-v${v}`)]).flat()],
    raw: i => (valid(i) ? read(keyOf(i)) : null),
    totalBytes() {
      let sum = 0;
      for (let i = 0; i < count; i++) {
        const text = api.raw(i);
        if (text) sum += byteLength(text);
      }
      const extra = Number(extraBytes?.()) || 0;
      return sum + Math.max(0, extra);
    },
    // 'empty' | 'ok' | 'damaged' | 'newer'. A save that cannot be read is never reported as empty, so nothing is written over it.
    peek(i) {
      const text = api.raw(i);
      if (!text) return { slot: i, state: 'empty', data: null, at: 0 };
      const at = Number(index().slots[i]?.at) || 0;
      try { const box = JSON.parse(text); if (box?.game === gameId && box.v > options.version) return { slot: i, state: 'newer', data: null, at }; } catch { /* damaged */ }
      const data = store(i).load();
      return { slot: i, state: data ? 'ok' : 'damaged', data, at };
    },
    list: () => Array.from({ length: count }, (_, i) => api.peek(i)),
    load: i => (valid(i) ? api.peek(i).data : null),
    free: () => { for (let i = 0; i < count; i++) if (!api.raw(i)) return i; return -1; },
    // The slot to continue: the last one opened, else the one saved most recently.
    last(list = api.list()) {
      const ok = list.filter(x => x.state === 'ok'), want = index().last;
      return (ok.find(x => x.slot === want) || ok.sort((a, b) => b.at - a.at)[0])?.slot ?? -1;
    },
    // Call when the player enters a slot. null = the storage is blocked, the game goes on without the two-tab check.
    claim(i) {
      if (!valid(i)) return null;
      const box = index(), id = token();
      box.last = i; box.slots[i] = { ...box.slots[i], id };
      return setIndex(box) ? id : null;
    },
    // true = saved, false = not saved, 'taken' = this slot was opened or deleted in another tab.
    save(i, data, id = null) {
      if (!valid(i)) return false;
      const box = index(), known = box.slots[i]?.id;
      if (id && known && known !== id) return 'taken';
      try {
        const nextBytes = byteLength(JSON.stringify({ v: options.version, game: gameId, data }));
        if (nextBytes > maxBytes) return false;
        let others = Math.max(0, Number(extraBytes?.()) || 0);
        for (let j = 0; j < count; j++) if (j !== i) { const raw = api.raw(j); if (raw) others += byteLength(raw); }
        if (others + nextBytes > maxTotalBytes) return false;
      } catch { return false; }
      if (!store(i).save(data)) return false;
      box.slots[i] = { ...box.slots[i], at: now() };
      setIndex(box);
      return true;
    },
    clear(i) {
      if (!valid(i)) return;
      store(i).clear();
      for (let v = 0; v < options.version; v++) drop(`${keyOf(i)}:backup-v${v}`);
      const box = index();
      box.slots[i] = { id: token(), at: 0 }; // a new token, so a tab that still has this save open cannot bring it back
      if (box.last === i) box.last = -1;
      setIndex(box);
    },
  };

  const old = read(base), start = index();
  if (old && !start.moved) {
    const i = api.free();
    if (i >= 0) {
      if (write(keyOf(i), old)) { start.moved = true; if (start.last < 0) start.last = i; setIndex(start); }
      else inPlace = i;
    }
  }
  return api;
}
