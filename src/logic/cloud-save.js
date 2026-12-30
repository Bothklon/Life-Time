// All families on this device as one online save, and back. Pure: no screen and no network.
import { MIGRATIONS, sanitize, toSave, VERSION } from './sim.js';

const PREFIX = 'LIFEV1.', SLOTS = 4;

function toBase64Url(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
const fromBase64Url = code => new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(code.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));

// { state: { slots: [{ slot, data, town }] }, hasSave, blocked }
export function readFamilies(slots, town) {
  const list = slots.list(), out = [];
  let lost = false; // a parked house of a neighbourhood that no longer opens
  for (const x of list) {
    if (x.state !== 'ok') continue;
    const t = town.exportBundle(x.slot, x.data), parked = {};
    if (t) for (const [id, s] of Object.entries(t.parked)) parked[id] = toSave(s);
    if (t && Object.keys(parked).length !== t.families.length - 1) lost = true;
    out.push({ slot: x.slot, data: toSave(x.data), town: t ? { ...t, parked } : null });
  }
  return { state: { slots: out }, hasSave: out.length > 0, blocked: lost || list.some(x => x.state === 'damaged' || x.state === 'newer') };
}

// One bad family makes the whole code unreadable: better to say so than to drop a house quietly.
export function createFamilyCodec(data) {
  const open = (raw, v) => {
    for (let n = v; n < VERSION; n++) if (MIGRATIONS[n]) raw = MIGRATIONS[n](raw);
    return sanitize(data, raw);
  };
  return {
    appVersion: `1.${VERSION}.0`, // an older game must not open a newer save
    exportCode: state => PREFIX + toBase64Url(JSON.stringify({ v: VERSION, game: 'life-time', slots: state.slots })),
    importCode(code) {
      try {
        if (typeof code !== 'string' || !code.startsWith(PREFIX)) return null;
        const box = JSON.parse(fromBase64Url(code.slice(PREFIX.length)));
        if (box?.game !== 'life-time' || !Number.isInteger(box.v) || box.v < 1 || box.v > VERSION || !Array.isArray(box.slots) || !box.slots.length || box.slots.length > SLOTS) return null;
        const seen = new Set(), slots = [];
        for (const x of box.slots) {
          if (!Number.isInteger(x?.slot) || x.slot < 0 || x.slot >= SLOTS || seen.has(x.slot) || !x.data || typeof x.data !== 'object') return null;
          seen.add(x.slot);
          const clean = open(x.data, box.v);
          if (!clean) return null;
          let town = null;
          if (x.town && Array.isArray(x.town.families) && x.town.parked && typeof x.town.parked === 'object') {
            const parked = {};
            for (const [id, s] of Object.entries(x.town.parked)) { const p = /^h\d{1,6}$/.test(id) && s && typeof s === 'object' ? open(s, box.v) : null; if (!p) return null; parked[id] = p; }
            town = { ...x.town, parked };
          }
          slots.push({ slot: x.slot, data: clean, town });
        }
        return { slots };
      } catch { return null; }
    },
  };
}

// What the player sees of a save, and the few columns kept next to it.
export function familiesMeta(state) {
  const families = state.slots.map(x => ({ slot: x.slot, name: String(x.data.familyName || 'ไม่มีชื่อ'), day: x.data.day || 1, money: Math.round(x.data.money || 0), people: x.data.people?.length || 0, homes: x.town ? x.town.families.length : 1 }));
  const top = [...families].sort((a, b) => b.day - a.day)[0] || { name: '', day: 1, money: 0 }, week = Math.ceil(top.day / 7);
  return { name: `${top.name}${families.length > 1 ? ` +${families.length - 1}` : ''}`.slice(0, 40), year: Math.floor((week - 1) / 52) + 1, week: ((week - 1) % 52) + 1, cash: top.money, progress: families.reduce((n, f) => n + f.day, 0), families };
}

// Puts the online families on this device in place of what is there. All or nothing: on any failure every key goes back.
// Returns { ok, replaced: [slots whose family is now another one] }.
export function applyFamilies({ backend, slots, town, state }) {
  const all = Array.from({ length: slots.count }, (_, i) => i), keys = [...new Set([...slots.keys(), ...all.flatMap(i => town.keys(i))])];
  const before = new Map(keys.map(k => [k, backend.getItem(k)]).filter(([, v]) => v !== null)), was = all.map(i => slots.load(i));
  const same = (a, b) => Boolean(a && b && a.familyName === b.familyName && a.people?.some(p => b.people?.some(q => q.id === p.id && q.name === p.name)));
  let ok = true;
  try {
    for (const i of all) { town.clearSlot(i); slots.clear(i); }
    for (const x of state.slots) {
      if (slots.save(x.slot, toSave(x.data)) !== true) { ok = false; break; }
      if (!x.town) continue;
      town.importBundle(x.slot, x.data, x.town, toSave);
      if (town.list(x.slot).length !== Math.min(x.town.families.length, town.maxFamilies)) { ok = false; break; }
    }
  } catch { ok = false; }
  if (!ok) {
    for (const k of keys) backend.removeItem(k);
    for (const [k, v] of before) try { backend.setItem(k, v); } catch { /* it fitted before */ }
    return { ok: false, replaced: [] };
  }
  const top = [...state.slots].sort((a, b) => b.data.day - a.data.day)[0];
  if (top) slots.claim(top.slot); // the title offers the family that has lived longest
  return { ok: true, replaced: all.filter(i => !same(was[i], state.slots.find(x => x.slot === i)?.data)) };
}
