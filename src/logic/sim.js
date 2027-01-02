// Life Time rules. Pure logic: no Pixi, no DOM. All numbers and content come from data/*.json.
import { IsoGrid } from '../../core/iso/grid.js';
import { footprint, turn } from '../../core/iso/project.js';
import { byteLength, DEFAULT_MAX_SAVE_BYTES } from '../../core/storage.js';
import { evaluate, hasReward, newGoals, sanitizeGoals, tick, track } from './goals.js';
import { CAUSES, haunting, remembered, restless, addStain, burned, chatBlocked, chatted, callEmergency, chatty, fireReport, grimSpares, grimTakes, isNpcId, neglected, newStaff, npcById, npcOf, pleadOdds, realTick, repoHere, REPO_LOCK, sanitizeStaff, sanitizeStains, schoolFailed, spreadFire, stainAt, stepNpcs, stepYard, wipeStain } from './callers.js';
import { bellyOf, cleanBaby, cleanExpecting, cleanParents, conceive, goTogether, onLeave, ownLook, pairLost, pairWaits, planBlocked, planOffered, saveBaby, stepExpecting } from './family.js';
import { canInvite, dropGuest, guestBlocked, guestById, guestOffers, hasTag, installVisitor, insideGuests, instant, invite, isGuestId, movedHome, newLife, pruneMemoryTags, sanitizeLife, sanitizeTags, startParty, stepGuests, talked, upset, visiting } from './guests.js';
import { freelanceKind } from './story.js';
import { breakDuo, heard, lands, memoryBlocks, partnerSees, rebuffed, turnsDown } from './street.js';
import { adoptPet, checkDogGuard, clearPetFarewells, defaultPetShow, enterPetContest, interactPet, interactStray, isPetShowOpen, lowestPetNeed, newDayPets, petActionsFor, petRand, petStage, rehomePet, reindexPetBonds, sanitizePets, sanitizePetShow, sanitizeStray, scorePetForContest, serializePets, serializePetShow, serializeStray, setPetCollar, spawnStray, stepPets, stepStray, unstickPets } from './pets.js';

const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
const num = (v, d, a = -Infinity, b = Infinity) => (Number.isFinite(v) ? clamp(v, a, b) : d);
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
export const FRONT = [1, 2, 3, 0]; // object rot -> direction index of its front
export const VERSION = 22;
export const MAX_SAVE_BYTES = DEFAULT_MAX_SAVE_BYTES;
export const MAX_IMPORT_BYTES = DEFAULT_MAX_SAVE_BYTES;
export const OPENING_KINDS = new Set(['door', 'archway', 'window']);
export const edgeKey = (dir, x, y) => `${dir}:${x},${y}`;
export const emptyUpper = () => ({ floors: {}, walls: [], openings: {}, wallPaint: {}, wallExtPaint: {}, railings: [] });
export const hasUpperData = u => Boolean(u && (Object.keys(u.floors || {}).length || (u.walls || []).length || (u.railings || []).length));
export function stairGeo(x, y, rot = 0) {
  const r = ((rot % 4) + 4) % 4;
  if (r === 1) return { foot: [x, y], head: [x + 1, y], entry: [x - 1, y], landing: [x + 2, y], climbDir: 0, downDir: 2 };
  if (r === 2) return { foot: [x, y], head: [x, y + 1], entry: [x, y - 1], landing: [x, y + 2], climbDir: 1, downDir: 3 };
  if (r === 3) return { foot: [x + 1, y], head: [x, y], entry: [x + 2, y], landing: [x - 1, y], climbDir: 2, downDir: 0 };
  return { foot: [x, y + 1], head: [x, y], entry: [x, y + 2], landing: [x, y - 1], climbDir: 3, downDir: 1 };
}
export const parseEdge = k => {
  const m = /^([hv]):(\d+),(\d+)$/.exec(String(k || ''));
  return m ? { dir: m[1], x: +m[2], y: +m[3] } : null;
};
export function lotSpec(data, lotId) {
  const home = data.home;
  const def = (home.neighborhood || []).find(l => l.id === lotId);
  const cols = Number.isInteger(def?.cols) ? def.cols : home.cols;
  const rows = Number.isInteger(def?.rows) ? def.rows : home.rows;
  const gx = Number.isInteger(def?.gate?.x) ? def.gate.x : Math.floor(cols / 2);
  const gy = Number.isInteger(def?.gate?.y) ? def.gate.y : rows - 1;
  return {
    id: def?.id || lotId || 'lot_starter',
    cols,
    rows,
    gate: { x: Math.max(1, Math.min(cols - 2, gx)), y: Math.max(1, Math.min(rows - 1, gy)) },
    theme: def?.theme || 'suburb',
    town: def?.town || 'paper',
    sizeTag: def?.sizeTag || 'M',
    shape: def?.shape || 'std',
    sizeLabel: def?.sizeLabel || `${cols}×${rows}`,
    def: def || null,
  };
}
const yardSpawns = spec => {
  const gx = spec.gate.x, max = spec.cols - 2;
  return [gx - 2, gx - 1, gx + 1, gx + 2].map(x => Math.max(1, Math.min(max, x)));
};
export function defaultLot(data, empty = false, legacyRooms = null, legacyDoors = null) {
  if (empty) return { walls: [], openings: {}, floors: {}, wallPaint: {}, wallExtPaint: {}, pool: [] };
  const h = data.home, walls = new Set(), openings = {}, floors = {}, wallPaint = {}, wallExtPaint = {};
  const roomAt = (x, y) => (h.rooms || []).find(r => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h);
  const wallStyleOf = r => (r && (legacyRooms?.[r.id]?.wall || r.defaultWall)) || 'rose_leaves';
  for (const r of h.rooms || []) {
    const fId = legacyRooms?.[r.id]?.floor || r.defaultFloor || 'oak';
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) floors[`${x},${y}`] = fId;
  }
  for (let x = 0; x < h.house.w; x++) {
    const k = edgeKey('h', x, 0); walls.add(k); wallPaint[k] = wallStyleOf(roomAt(x, 0));
  }
  for (let y = 0; y < h.house.h; y++) {
    const k = edgeKey('v', 0, y); walls.add(k); wallPaint[k] = wallStyleOf(roomAt(0, y));
  }
  for (const w of h.walls || []) {
    for (let i = 0; i < w.len; i++) {
      const ex = w.x + (w.dir === 'h' ? i : 0), ey = w.y + (w.dir === 'v' ? i : 0);
      const k = edgeKey(w.dir, ex, ey);
      walls.add(k);
      const r = roomAt(ex, ey) || roomAt(ex - (w.dir === 'v' ? 1 : 0), ey - (w.dir === 'h' ? 1 : 0));
      if (r) wallPaint[k] = wallStyleOf(r);
    }
  }
  for (const d of h.doors || []) {
    const kind = legacyDoors?.[d.id] || d.kind || 'door';
    const k = edgeKey(d.dir, d.x, d.y);
    if (kind === 'open') { walls.delete(k); delete openings[k]; }
    else {
      walls.add(k); openings[k] = kind;
      const r = roomAt(d.x, d.y) || roomAt(d.x - (d.dir === 'v' ? 1 : 0), d.y - (d.dir === 'h' ? 1 : 0));
      if (r) wallPaint[k] = wallStyleOf(r);
    }
  }
  for (const win of h.windows || []) {
    const k = win.wall === 'h' ? edgeKey('h', Math.floor(win.at), 0) : edgeKey('v', 0, Math.floor(win.at));
    if (walls.has(k) && !openings[k]) openings[k] = 'window';
  }
  return { walls: [...walls], openings, floors, wallPaint, wallExtPaint, pool: [] };
}
export function presetLot(data, kind = 'starter', spec = null) {
  if (kind === 'empty') return { lot: defaultLot(data, true), objects: [] };
  if (kind === 'starter') return { lot: defaultLot(data, false), objects: data.home.objects.map((o, i) => ({ id: i + 1, ...o, boughtDay: 1 })) };
  const rectRoom = (ax, ay, bx, by, floorId, wallId, doorEdge, winEdges = [], extId = 'stucco') => {
    const walls = [], openings = {}, floors = {}, wallPaint = {}, wallExtPaint = {};
    for (let x = ax; x <= bx; x++) { walls.push(edgeKey('h', x, ay), edgeKey('h', x, by + 1)); }
    for (let y = ay; y <= by; y++) { walls.push(edgeKey('v', ax, y), edgeKey('v', bx + 1, y)); }
    for (const k of walls) { wallPaint[k] = wallId; wallExtPaint[k] = extId; }
    if (doorEdge) openings[doorEdge] = 'door';
    for (const wk of winEdges) if (walls.includes(wk)) openings[wk] = 'window';
    for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) floors[`${x},${y}`] = floorId;
    return { walls: [...new Set(walls)], openings, floors, wallPaint, wallExtPaint, pool: [] };
  };
  if (kind === 'townhouse') {
    const lot = rectRoom(1, 0, 7, 6, 'oak', 'honey_stripes', 'h:4,7', ['h:2,0', 'h:6,0', 'v:1,2', 'v:1,5'], 'brick');
    const objs = [
      { type: 'bed', x: 1, y: 0, rot: 0 }, { type: 'lamp', x: 2, y: 0, rot: 0 }, { type: 'wardrobe', x: 3, y: 0, rot: 0 },
      { type: 'toilet', x: 7, y: 0, rot: 0 }, { type: 'shower', x: 6, y: 0, rot: 0 },
      { type: 'fridge', x: 1, y: 3, rot: 3 }, { type: 'stove', x: 1, y: 4, rot: 3 }, { type: 'counter', x: 1, y: 5, rot: 3 },
      { type: 'sofa', x: 5, y: 3, rot: 1 }, { type: 'table', x: 5, y: 5, rot: 0 }, { type: 'chair', x: 4, y: 5, rot: 3 },
      { type: 'plot', x: 1, y: 8, rot: 0 }, { type: 'plot', x: 1, y: 9, rot: 0 }, { type: 'bench', x: 6, y: 8, rot: 0 }, { type: 'tree', x: 7, y: 9, rot: 0 },
    ].map((o, i) => ({ id: i + 1, ...o, boughtDay: 1 }));
    return { lot, objects: objs };
  }
  if (kind === 'studio') {
    const lot = rectRoom(1, 1, 7, 6, 'birch', 'ivory_stripes', 'h:4,7', ['h:2,1', 'h:6,1', 'v:1,3'], 'concrete');
    const objs = [
      { type: 'bed', x: 1, y: 1, rot: 0 }, { type: 'lamp', x: 2, y: 1, rot: 0 },
      { type: 'toilet', x: 7, y: 1, rot: 0 }, { type: 'shower', x: 6, y: 1, rot: 0 },
      { type: 'fridge', x: 4, y: 1, rot: 0 }, { type: 'stove', x: 5, y: 1, rot: 0 },
      { type: 'sofa', x: 2, y: 5, rot: 0 }, { type: 'table', x: 5, y: 4, rot: 0 },
    ].map((o, i) => ({ id: i + 1, ...o, boughtDay: 1 }));
    return { lot, objects: objs };
  }
  if (kind === 'paw_garden') {
    const lot = rectRoom(1, 0, 6, 4, 'oak', 'sage_leaves', 'h:4,5', ['h:2,0', 'h:5,0', 'v:1,2'], 'clapboard');
    const objs = [
      { type: 'bed', x: 1, y: 0, rot: 0 }, { type: 'lamp', x: 2, y: 0, rot: 0 }, { type: 'wardrobe', x: 3, y: 0, rot: 0 },
      { type: 'toilet', x: 6, y: 0, rot: 0 }, { type: 'shower', x: 5, y: 0, rot: 0 },
      { type: 'fridge', x: 1, y: 3, rot: 3 }, { type: 'stove', x: 1, y: 4, rot: 3 },
      { type: 'table', x: 5, y: 3, rot: 0 }, { type: 'chair', x: 4, y: 3, rot: 3 },
      { type: 'bench', x: 2, y: 7, rot: 0 }, { type: 'bush', x: 8, y: 7, rot: 0 }, { type: 'tree', x: 8, y: 1, rot: 0 },
    ].map((o, i) => ({ id: i + 1, ...o, boughtDay: 1 }));
    return { lot, objects: objs };
  }
  if (kind === 'paw_alley') {
    const lot = rectRoom(1, 0, 8, 5, 'birch', 'honey_stripes', 'h:5,6', ['h:2,0', 'h:7,0', 'v:1,2', 'v:1,4'], 'brick');
    const objs = [
      { type: 'bed', x: 1, y: 0, rot: 0 }, { type: 'bed', x: 3, y: 0, rot: 0 }, { type: 'lamp', x: 2, y: 0, rot: 0 }, { type: 'wardrobe', x: 4, y: 0, rot: 0 },
      { type: 'shower', x: 7, y: 0, rot: 0 }, { type: 'sink', x: 6, y: 0, rot: 0 }, { type: 'toilet', x: 8, y: 0, rot: 0 },
      { type: 'fridge', x: 1, y: 3, rot: 3 }, { type: 'stove', x: 1, y: 4, rot: 3 }, { type: 'counter', x: 1, y: 5, rot: 3 },
      { type: 'sofa', x: 5, y: 3, rot: 1 }, { type: 'table', x: 6, y: 4, rot: 0 }, { type: 'chair', x: 5, y: 4, rot: 3 },
      { type: 'plot', x: 10, y: 2, rot: 0 }, { type: 'plot', x: 10, y: 4, rot: 0 }, { type: 'bench', x: 2, y: 8, rot: 0 }, { type: 'tree', x: 10, y: 0, rot: 0 },
    ].map((o, i) => ({ id: i + 1, ...o, boughtDay: 1 }));
    return { lot, objects: objs };
  }
  if (kind === 'paw_manor') {
    const lot = rectRoom(0, 0, 7, 6, 'walnut', 'gold_leaves', 'h:4,7', ['h:1,0', 'h:3,0', 'h:6,0', 'v:0,2', 'v:0,5'], 'stucco');
    for (let x = 9; x <= 12; x++) for (let y = 3; y <= 6; y++) lot.pool.push(`${x},${y}`);
    const objs = [
      { type: 'bed_double_mod', x: 0, y: 0, rot: 0 }, { type: 'lamp_deluxe', x: 2, y: 0, rot: 0 }, { type: 'wardrobe', x: 3, y: 0, rot: 0 },
      { type: 'bathtub_deluxe', x: 5, y: 0, rot: 0 }, { type: 'toilet_deluxe', x: 4, y: 0, rot: 0 }, { type: 'sink', x: 7, y: 0, rot: 0 },
      { type: 'fridge_deluxe', x: 0, y: 3, rot: 3 }, { type: 'stove_deluxe', x: 0, y: 4, rot: 3 }, { type: 'counter_marble', x: 0, y: 5, rot: 3 },
      { type: 'sofa_deluxe', x: 4, y: 4, rot: 0 }, { type: 'tv_home', x: 4, y: 2, rot: 0 }, { type: 'table', x: 6, y: 5, rot: 0 }, { type: 'chair', x: 5, y: 5, rot: 3 },
      { type: 'pool_ladder', x: 8, y: 4, rot: 0 }, { type: 'diving_board', x: 8, y: 5, rot: 0 }, { type: 'bench', x: 9, y: 7, rot: 0 }, { type: 'garden_lamp', x: 8, y: 2, rot: 0 }, { type: 'tree', x: 12, y: 0, rot: 0 },
    ].map((o, i) => ({ id: i + 1, ...o, boughtDay: 1 }));
    return { lot, objects: objs };
  }
  if (kind === 'villa') {
    const big = (spec?.cols ?? 11) >= 13;
    const bx = big ? 6 : 5, by = big ? 7 : 6, px0 = big ? 8 : 7, px1 = big ? Math.min(spec.cols - 2, 11) : 9, py0 = 3, py1 = big ? 6 : 5;
    const lot = rectRoom(0, 0, bx, by, 'walnut', 'gold_leaves', `h:3,${by + 1}`, ['h:1,0', 'h:4,0', 'v:0,2', 'v:0,5'], 'stucco');
    for (let x = px0; x <= px1; x++) for (let y = py0; y <= py1; y++) lot.pool.push(`${x},${y}`);
    const objs = [
      { type: 'bed_double_mod', x: 0, y: 0, rot: 0 }, { type: 'lamp_deluxe', x: 2, y: 0, rot: 0 },
      { type: 'bathtub_deluxe', x: 4, y: 0, rot: 0 }, { type: 'toilet_deluxe', x: 3, y: 0, rot: 0 },
      { type: 'fridge_deluxe', x: 0, y: 3, rot: 3 }, { type: 'stove_deluxe', x: 0, y: 4, rot: 3 }, { type: 'counter_marble', x: 0, y: 5, rot: 3 },
      { type: 'sofa_deluxe', x: 3, y: 4, rot: 0 }, { type: 'tv_home', x: 3, y: 2, rot: 0 },
      { type: 'pool_ladder', x: px0 - 1, y: 4, rot: 0 }, { type: 'diving_board', x: px0 - 1, y: 5, rot: 0 }, { type: 'bench', x: px0, y: py1 + 1, rot: 0 }, { type: 'garden_lamp', x: px0 - 1, y: 2, rot: 0 },
    ].map((o, i) => ({ id: i + 1, ...o, boughtDay: 1 }));
    return { lot, objects: objs };
  }
  // cozy 5x5 cottage
  const lot = rectRoom(2, 2, 6, 6, 'cedar', 'sage_leaves', 'h:4,7', ['h:3,2', 'h:5,2', 'v:2,4'], 'clapboard');
  const objs = [
    { type: 'bed', x: 2, y: 2, rot: 0 }, { type: 'lamp', x: 3, y: 2, rot: 0 },
    { type: 'toilet', x: 6, y: 2, rot: 0 }, { type: 'shower', x: 5, y: 2, rot: 0 },
    { type: 'fridge', x: 2, y: 5, rot: 3 }, { type: 'stove', x: 2, y: 6, rot: 3 },
    { type: 'table', x: 5, y: 5, rot: 0 }, { type: 'chair', x: 4, y: 5, rot: 3 },
  ].map((o, i) => ({ id: i + 1, ...o, boughtDay: 1 }));
  return { lot, objects: objs };
}
export const PERSONALITY_AXES = ['neat', 'outgoing', 'active', 'playful', 'nice'];
export function normalizePersonality(data, raw, trait = 'sunny') {
  const maxPts = data?.people?.personalityPoints ?? 25;
  const fallback = data?.people?.traitToPersonality?.[trait] || { neat: 5, outgoing: 5, active: 5, playful: 5, nice: 5 };
  const out = {};
  for (const k of PERSONALITY_AXES) out[k] = Math.round(num(raw?.[k], fallback[k] ?? 5, 0, 10));
  let sum = PERSONALITY_AXES.reduce((a, k) => a + out[k], 0);
  while (sum > maxPts) {
    const top = PERSONALITY_AXES.reduce((best, k) => (out[k] > out[best] ? k : best), PERSONALITY_AXES[0]);
    if (out[top] <= 0) break;
    out[top]--; sum--;
  }
  return out;
}
export function calcZodiac(data, personality) {
  const zods = data?.people?.zodiacs;
  if (!zods) return 'aries';
  let bestId = 'aries', bestDist = Infinity;
  for (const [id, z] of Object.entries(zods)) {
    const d = PERSONALITY_AXES.reduce((acc, k) => acc + Math.abs((personality?.[k] ?? 5) - (z.base?.[k] ?? 5)), 0);
    if (d < bestDist) { bestDist = d; bestId = id; }
  }
  return bestId;
}
// Three ages. An elder is a grown-up everywhere (work, love, chores); only the pace of life differs.
export const AGES = ['child', 'adult', 'elder'];
export const ageOf = v => (AGES.includes(v) ? v : 'adult');
// One game day is one year of life. Everyone has their own full age, picked once and kept in the save.
export const startYears = (data, age, years) => { const L = data.balance.life, a = ageOf(age), top = a === 'child' ? L.adultAt - 1 : a === 'adult' ? L.elderAt - 1 : 1e4, low = a === 'child' ? 1 : a === 'adult' ? L.adultAt : L.elderAt; return Number.isInteger(years) && years >= low ? Math.min(years, top) : L.start[a]; };
const lifespanOf = (data, key) => { const [lo, hi] = data.balance.life.lifespan; let h = 2166136261; for (const c of String(key)) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0; h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b) >>> 0; h ^= h >>> 13; return lo + (h >>> 0) % (hi - lo + 1); };
export const greyHair = (data, i) => { const g = data.balance.elder?.hairColors || []; return g.includes(i) || !g.length ? i : g[(i ?? 0) % g.length]; };
export function zodiacCompat(data, z1, z2) {
  const z = data?.people?.zodiacs?.[z1];
  if (!z || !z2) return 0;
  if (z.good?.includes(z2)) return 1;
  if (z.bad?.includes(z2)) return -1;
  return 0;
}
export const OUTFIT_KEYS = ['hat', 'top', 'topColor', 'bottom', 'bottomColor', 'shoes', 'shoeColor'];
const pickOutfit = look => Object.fromEntries(OUTFIT_KEYS.map(k => [k, look[k] ?? 0]));
const defaultOutfits = look => ({
  everyday: pickOutfit(look),
  sleep: { hat: 0, top: 2, topColor: look.topColor ?? 0, bottom: 1, bottomColor: 2, shoes: 1, shoeColor: 3 },
  swim: { ...pickOutfit(look), hat: 0, swimStyle: 0, partySwim: false },
  party: { ...pickOutfit(look), hat: 0, bottom: 0, shoes: 0 },
});
export const MIGRATIONS = {
  1: raw => {
    if (!raw || typeof raw !== 'object') return raw;
    const people = Array.isArray(raw.people) ? raw.people.map(r => {
      if (!r || typeof r !== 'object') return r;
      const l = r.look && typeof r.look === 'object' ? { ...r.look } : {};
      if (l.top === undefined && Number.isInteger(l.outfit)) l.top = l.outfit;
      if (l.topColor === undefined && Number.isInteger(l.outfitColor)) l.topColor = l.outfitColor;
      for (const k of ['hat', 'bottom', 'bottomColor', 'shoes', 'shoeColor']) if (!Number.isInteger(l[k])) l[k] = 0;
      delete l.outfit; delete l.outfitColor;
      return { ...r, look: l };
    }) : raw.people;
    return { ...raw, wardrobe: Array.isArray(raw.wardrobe) ? raw.wardrobe : [], people };
  },
  2: raw => {
    if (!raw || typeof raw !== 'object') return raw;
    const people = Array.isArray(raw.people) ? raw.people.map(r => (r && typeof r === 'object' ? { ...r, workTone: r.workTone || 'normal', missedWork: r.missedWork || 0 } : r)) : raw.people;
    return { ...raw, neighbors: raw.neighbors && typeof raw.neighbors === 'object' ? raw.neighbors : {}, people };
  },
  3: raw => {
    if (!raw || typeof raw !== 'object') return raw;
    const neighbors = raw.neighbors && typeof raw.neighbors === 'object' ? Object.fromEntries(Object.entries(raw.neighbors).map(([k, v]) => [k, { bond: v?.bond ?? 10, visited: v?.visited ?? 0, married: Boolean(v?.married) }])) : {};
    const people = Array.isArray(raw.people) ? raw.people.map(r => (r && typeof r === 'object' ? { ...r, spouse: r.spouse ?? null } : r)) : raw.people;
    return { ...raw, bills: raw.bills ?? null, neighbors, people };
  },
  4: raw => {
    if (!raw || typeof raw !== 'object') return raw;
    const services = raw.services && typeof raw.services === 'object' ? { maid: Boolean(raw.services.maid), gardener: Boolean(raw.services.gardener) } : { maid: false, gardener: false };
    return { ...raw, services };
  },
  5: raw => {
    if (!raw || typeof raw !== 'object') return raw;
    const people = Array.isArray(raw.people) ? raw.people.map(r => (r && typeof r === 'object' ? { ...r, age: r.age === 'child' ? 'child' : 'adult', school: r.school ?? null, crisisMin: r.crisisMin || 0 } : r)) : raw.people;
    return { ...raw, cozyMode: raw.cozyMode !== undefined ? Boolean(raw.cozyMode) : true, memorials: Array.isArray(raw.memorials) ? raw.memorials : [], people };
  },
  6: raw => {
    if (!raw || typeof raw !== 'object') return raw;
    const mapJob = j => (j && typeof j === 'object' && LEGACY_JOB[j.id] ? { ...j, id: LEGACY_JOB[j.id] } : j);
    const people = Array.isArray(raw.people) ? raw.people.map(r => (r && typeof r === 'object' ? { ...r, job: mapJob(r.job) } : r)) : raw.people;
    return { ...raw, people };
  },
  7: raw => {
    if (!raw || typeof raw !== 'object') return raw;
    return { ...raw, doors: raw.doors && typeof raw.doors === 'object' ? raw.doors : {} };
  },
  8: raw => {
    if (!raw || typeof raw !== 'object') return raw;
    const people = Array.isArray(raw.people) ? raw.people.map(r => {
      if (!r || typeof r !== 'object') return r;
      const needs = r.needs && typeof r.needs === 'object' ? { bladder: 80, ...r.needs } : { bladder: 80 };
      const skills = r.skills && typeof r.skills === 'object' ? { body: 0, charisma: 0, ...r.skills } : { body: 0, charisma: 0 };
      const school = r.school && typeof r.school === 'object' ? { fStreak: 0, ...r.school } : r.school;
      return { ...r, needs, skills, school };
    }) : raw.people;
    let objects = raw.objects;
    if (Array.isArray(objects) && !objects.some(o => o?.type === 'toilet' || o?.type === 'toilet_deluxe')) {
      objects = [...objects, { type: 'toilet', x: 5, y: 2, rot: 0 }];
    }
    return { ...raw, people, objects };
  },
  9: raw => {
    if (!raw || typeof raw !== 'object') return raw;
    return { ...raw, classicJobMarket: Boolean(raw.classicJobMarket), partyDay: Number.isFinite(raw.partyDay) ? raw.partyDay : 0 };
  },
  10: raw => {
    if (!raw || typeof raw !== 'object') return raw;
    return { ...raw, rooms: raw.rooms && typeof raw.rooms === 'object' ? raw.rooms : {} };
  },
  11: raw => {
    if (!raw || typeof raw !== 'object') return raw;
    const map = { sunny: { neat: 5, outgoing: 8, active: 4, playful: 4, nice: 4 }, maker: { neat: 6, outgoing: 3, active: 6, playful: 5, nice: 5 }, foodie: { neat: 4, outgoing: 6, active: 4, playful: 6, nice: 5 }, sleepy: { neat: 5, outgoing: 4, active: 2, playful: 6, nice: 8 } };
    const people = Array.isArray(raw.people) ? raw.people.map(r => (r && typeof r === 'object' ? { ...r, gender: r.gender || 'n', personality: r.personality || map[r.trait] || map.sunny } : r)) : raw.people;
    return { ...raw, familyName: raw.familyName || '', familyBio: raw.familyBio || '', people };
  },
  12: raw => {
    if (!raw || typeof raw !== 'object') return raw;
    return { ...raw, lot: raw.lot || null };
  },
  13: raw => {
    if (!raw || typeof raw !== 'object') return raw;
    const day = Number.isFinite(raw.day) ? raw.day : 1;
    const objects = Array.isArray(raw.objects) ? raw.objects.map(o => (o && typeof o === 'object' ? { ...o, boughtDay: o.boughtDay ?? day } : o)) : raw.objects;
    return { ...raw, objects };
  },
  14: raw => {
    if (!raw || typeof raw !== 'object') return raw;
    const lot = raw.lot && typeof raw.lot === 'object' ? { ...raw.lot, wallExtPaint: raw.lot.wallExtPaint || {} } : raw.lot;
    const people = Array.isArray(raw.people) ? raw.people.map(r => (r && typeof r === 'object' ? { ...r, inPool: Boolean(r.inPool) } : r)) : raw.people;
    return { ...raw, lot, people };
  },
  15: raw => {
    if (!raw || typeof raw !== 'object') return raw;
    return { ...raw, evictedFamilies: Array.isArray(raw.evictedFamilies) ? raw.evictedFamilies : [] };
  },
  // v17: 5 career ranks became 10, performance can go below zero, friendships remember the last contact
  16: raw => {
    if (!raw || typeof raw !== 'object') return raw;
    const day = Number.isFinite(raw.day) ? raw.day : 1, rank = { 1: 1, 2: 3, 3: 5, 4: 7, 5: 10 };
    const people = Array.isArray(raw.people) ? raw.people.map(r => (r?.job && typeof r.job === 'object' ? { ...r, job: { ...r.job, level: rank[Math.floor(r.job.level)] || 1 } } : r)) : raw.people;
    const neighbors = raw.neighbors && typeof raw.neighbors === 'object' ? Object.fromEntries(Object.entries(raw.neighbors).map(([k, n]) => [k, n && typeof n === 'object' ? { ...n, lastContactDay: day } : n])) : raw.neighbors;
    return { ...raw, people, neighbors };
  },
  // v18: optional goals. An old home skips the first steps and is looked at once for goals it already reached
  17: raw => (raw && typeof raw === 'object' ? { ...raw, goals: null } : raw),
  // v19: life on the street. An old home was welcomed long ago, so only a new home or a new lot gets the welcome visit
  18: raw => (raw && typeof raw === 'object' ? { ...raw, life: null } : raw),
  // v20: babies on the way. Whoever was still a child when this home began is marked as raised here, so they count as family
  19: raw => {
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.people)) return raw;
    const day = Number.isFinite(raw.day) ? raw.day : 1;
    return { ...raw, people: raw.people.map(p => (p && typeof p === 'object' && (p.age === 'child' || (Number.isFinite(p.years) && p.years - (day - 1) < 18 && !Number.isInteger(p.spouse))) ? { ...p, raised: true } : p)) };
  },
  // v21: second floor & stairs. Existing single-floor lots default all items/people to fl: 0 and empty upper layer.
  20: raw => {
    if (!raw || typeof raw !== 'object') return raw;
    return { ...raw, lot: raw.lot && typeof raw.lot === 'object' ? { ...raw.lot, upper: raw.lot.upper || null } : raw.lot };
  },
  // v22: pets (Phase 1). Old saves default to empty pets[] and petShow without touching goals or existing state.
  21: raw => {
    if (!raw || typeof raw !== 'object') return raw;
    return { ...raw, pets: Array.isArray(raw.pets) ? raw.pets : [], petShow: raw.petShow && typeof raw.petShow === 'object' ? raw.petShow : defaultPetShow() };
  },
};

const defaultNeighbors = data => Object.fromEntries((data.people.visitors || []).map(v => [v.id, { bond: 10, visited: 0, married: false, lastContactDay: 1 }]));
const defaultDoors = data => Object.fromEntries((data.home.doors || []).map(d => [d.id, d.kind || 'door']));
const defaultRooms = data => Object.fromEntries((data.home.rooms || []).map(r => [r.id, { floor: r.defaultFloor || 'oak', wall: r.defaultWall || 'rose_leaves' }]));
const DOOR_KINDS = new Set(['door', 'archway', 'open']);
const LEGACY_JOB = { bakery: 'military', cards: 'science', florist: 'business', library: 'medicine' };
const TRAIT_JOB = { sunny: 'entertainment', maker: 'science', foodie: 'business', sleepy: 'medicine' };
const DAY_KEYS = ['attendedDay', 'missedDay', 'offDay', 'sickLeaveDay', 'paidDayOff', 'quitDay', 'promotedDay'];
const newJob = (id, level = 1, from = 1) => ({ id, level, xp: 0, from, streak: 0, top: 0, hopAt: 0 });
const inWindow = (min, start, dur) => ((min - start + 1440) % 1440) < dur;

// สมาชิกที่ผู้เล่นสร้างเองไม่ได้เลือก trait ตรงๆ จึงใช้แบบที่ใกล้แต้มนิสัยที่สุด
export function nearestTrait(data, personality) {
  const far = base => Object.keys(base).reduce((a, k) => a + (base[k] - (personality[k] ?? 5)) ** 2, 0);
  const all = Object.entries(data.people.traitToPersonality || {}).sort((a, b) => far(a[1]) - far(b[1]));
  return all[0]?.[0] || 'sunny';
}

export function freshState(data, people = data.people.start, seed = 7, preset = 'cozy', familyMeta = {}) {
  const b = data.balance, classic = preset === 'classic';
  const lots = data.home.neighborhood || [];
  const chosenLot = familyMeta.lotId ? lots.find(l => l.id === familyMeta.lotId) : null;
  const emptyLot = chosenLot ? chosenLot.kind === 'empty' : Boolean(familyMeta.emptyLot);
  const startLotId = chosenLot ? chosenLot.id : (emptyLot ? 'lot_empty' : 'lot_starter');
  const spec = lotSpec(data, startLotId);
  const built = chosenLot ? presetLot(data, chosenLot.kind, spec) : null;
  const startFund = b.build?.startingFund ?? 20000;
  const startMoney = chosenLot
    ? Math.max(0, startFund - (chosenLot.price || 0))
    : (emptyLot ? (b.build?.emptyLotMoney ?? 15000) : b.money);
  const startLot = chosenLot ? built.lot : defaultLot(data, emptyLot);
  const startObjects = chosenLot
    ? built.objects.map((o, i) => ({ ...o, id: i + 1, boughtDay: 1, ...(data.catalog.items[o.type]?.grows ? { grow: 0, wet: 0, sown: false } : {}) }))
    : (emptyLot ? [] : data.home.objects.map((o, i) => ({ id: i + 1, ...o, boughtDay: 1, ...(data.catalog.items[o.type].grows ? { grow: 0, wet: 0, sown: false } : {}) })));
  const maxPeople = b.householdMax ?? 4;
  const list = (Array.isArray(people) && people.length ? people : data.people.start).slice(0, maxPeople);
  const hasAdult = list.some(p => p.age !== 'child');
  const yardSpawn = chosenLot ? chosenLot.kind !== 'starter' : emptyLot;
  return {
    seed, petSeed: ((seed * 2654435761) ^ 0x9e3779b9) >>> 0, day: 1, min: b.startMin, money: startMoney, bond: 5, leftovers: 0, bills: null, services: { maid: false, gardener: false }, npcs: [], cozyMode: !classic, classicJobMarket: classic, partyDay: 0, oldAge: true, memorials: [], doors: defaultDoors(data), rooms: defaultRooms(data), lotId: startLotId, townId: spec.town || 'paper', lot: startLot, evictedFamilies: [], familyName: String(familyMeta.familyName || data.people.defaultFamilyName).trim().slice(0, 18) || data.people.defaultFamilyName, familyBio: String(familyMeta.familyBio || '').trim().slice(0, 80), memories: {}, stats: {}, wardrobe: [], neighbors: defaultNeighbors(data), visitor: null, guests: [], life: newLife(true, seed), nextVisitDay: 2, nextId: startObjects.length + 1, goals: newGoals(emptyLot || (chosenLot && !startLot.walls.length) ? 'empty' : 'built'), pets: [], petShow: defaultPetShow(), stray: null, strayDay: 0,
    objects: startObjects,
    people: list.map((p, i) => {
      const age = (!hasAdult && i === 0) ? 'adult' : ageOf(p.age);
      const personality = normalizePersonality(data, p.personality, p.trait);
      const zodiac = p.zodiac && data.people.zodiacs?.[p.zodiac] ? p.zodiac : calcZodiac(data, personality);
      const startJob = null;
      const xs = yardSpawn ? yardSpawns(spec) : [4, 6, 3, 5];
      return {
        id: i, name: p.name, trait: p.trait || nearestTrait(data, personality), gender: p.gender === 'm' || p.gender === 'f' ? p.gender : 'n', age, years: startYears(data, age, p.years), lifespan: lifespanOf(data, `${seed}:${i}`), farewellDay: null, personality, zodiac, school: age === 'child' ? { gradeXp: 55, homeworkDone: false, missedSchool: 0, fStreak: 0 } : null, crisisMin: 0, look: { ...p.look }, outfitSlot: 'everyday', outfits: defaultOutfits(p.look), job: startJob, workTone: 'normal', missedWork: 0, spouse: null, x: xs[i] ?? spec.gate.x, y: yardSpawn ? (spec.rows - 2) : Math.min(6, spec.rows - 2), dir: 1,
        needs: Object.fromEntries(b.needs.map((n, j) => [n.id, 72 - ((i * 9 + j * 7) % 20)])), skills: Object.fromEntries(Object.keys(b.skills).map(s => [s, 0])),
      };
    }),
  };
}

// Repairs whatever a save file holds, so a broken number never reaches the game.
export function sanitize(data, raw) {
  const s = freshState(data), { home, catalog, balance: b, people: P } = data;
  if (!raw || typeof raw !== 'object') return null;
  s.seed = num(raw.seed, 7) >>> 0; s.day = Math.floor(num(raw.day, 1, 1, 1e6)); s.min = num(raw.min, b.startMin, 0, 1439.99); s.money = Math.round(num(raw.money, b.money, -1e9, 1e9));
  s.bond = num(raw.bond, 5, 0, 100); s.leftovers = Math.floor(num(raw.leftovers, 0, 0, 20));
  s.bills = raw.bills && Number.isFinite(raw.bills.amount) && raw.bills.amount > 0
    ? { amount: Math.round(num(raw.bills.amount, 0, 1, 1e8)), daysLeft: Math.floor(num(raw.bills.daysLeft, b.bills.graceDays ?? 3, 1, b.bills.graceDays ?? 3)), ...(raw.bills.late ? { daysLeft: 0, late: true } : {}), ...(raw.bills.next > 0 ? { next: Math.round(num(raw.bills.next, 0, 0, 1e8)) } : {}) }
    : null;
  s.lotId = typeof raw.lotId === 'string' && raw.lotId ? raw.lotId : 'lot_starter';
  const spec = lotSpec(data, s.lotId);
  s.townId = spec.town || (raw.townId === 'paw' ? 'paw' : 'paper');
  s.services = { maid: Boolean(raw.services?.maid), gardener: Boolean(raw.services?.gardener) };
  s.npcs = []; s.staff = sanitizeStaff(raw.staff); s.stains = sanitizeStains(raw.stains, spec.cols, spec.rows, b.mess?.max); s.fireLoss = num(raw.fireLoss, 0, 0, 1e6);
  for (const k of SAVE_DAY_FIELDS) if (Number.isFinite(raw[k])) s[k] = Math.floor(num(raw[k], 0, 0, 1e6));
  s.cozyMode = raw.cozyMode !== undefined ? Boolean(raw.cozyMode) : true;
  s.classicJobMarket = Boolean(raw.classicJobMarket);
  s.partyDay = Math.floor(num(raw.partyDay, 0, 0, 1e6)); s.oldAge = raw.oldAge !== false;
  s.paperDay = Math.floor(num(raw.paperDay, 0, 0, 1e6));
  s.familyName = typeof raw.familyName === 'string' && raw.familyName.trim() ? raw.familyName.trim().slice(0, 18) : data.people.defaultFamilyName;
  s.familyBio = typeof raw.familyBio === 'string' ? raw.familyBio.trim().slice(0, 80) : '';
  s.memorials = Array.isArray(raw.memorials) ? raw.memorials.filter(m => m && typeof m.name === 'string').slice(0, 20).map(m => ({ name: m.name.slice(0, 14), day: Math.floor(num(m.day, 1, 1, 1e6)), ...(CAUSES.includes(m.cause) ? { cause: m.cause } : {}) })) : [];
  for (const d of home.doors || []) {
    const k = raw.doors?.[d.id];
    s.doors[d.id] = DOOR_KINDS.has(k) ? k : (d.kind || 'door');
  }
  const fIds = new Set((home.roomStyles?.floors || []).map(x => x.id));
  const wIds = new Set((home.roomStyles?.walls || []).map(x => x.id));
  for (const r of home.rooms || []) {
    const rr = raw.rooms?.[r.id];
    s.rooms[r.id] = {
      floor: fIds.has(rr?.floor) ? rr.floor : (r.defaultFloor || 'oak'),
      wall: wIds.has(rr?.wall) ? rr.wall : (r.defaultWall || 'rose_leaves'),
    };
  }
  if (raw.lot && typeof raw.lot === 'object' && Array.isArray(raw.lot.walls)) {
    const walls = [], wSet = new Set();
    for (const k of raw.lot.walls.slice(0, 700)) {
      const e = parseEdge(k);
      if (!e) continue;
      const okH = e.dir === 'h' && e.x >= 0 && e.x < spec.cols && e.y >= 0 && e.y <= spec.rows - 2;
      const okV = e.dir === 'v' && e.x >= 0 && e.x <= spec.cols && e.y >= 0 && e.y <= spec.rows - 2;
      if ((okH || okV) && !wSet.has(k)) { wSet.add(k); walls.push(k); }
    }
    const openings = {};
    if (raw.lot.openings && typeof raw.lot.openings === 'object') {
      for (const [k, v] of Object.entries(raw.lot.openings)) if (wSet.has(k) && OPENING_KINDS.has(v)) openings[k] = v;
    }
    const floors = {};
    if (raw.lot.floors && typeof raw.lot.floors === 'object') {
      for (const [k, v] of Object.entries(raw.lot.floors)) {
        const m = /^(\d+),(\d+)$/.exec(k);
        if (m && +m[1] < spec.cols && +m[2] < spec.rows - 1 && fIds.has(v)) floors[k] = v;
      }
    }
    const wallPaint = {};
    if (raw.lot.wallPaint && typeof raw.lot.wallPaint === 'object') {
      for (const [k, v] of Object.entries(raw.lot.wallPaint)) if (wSet.has(k) && wIds.has(v)) wallPaint[k] = v;
    }
    const eIds = new Set((home.roomStyles?.exterior || []).map(x => x.id));
    const wallExtPaint = {};
    if (raw.lot.wallExtPaint && typeof raw.lot.wallExtPaint === 'object') {
      for (const [k, v] of Object.entries(raw.lot.wallExtPaint)) if (wSet.has(k) && eIds.has(v)) wallExtPaint[k] = v;
    }
    const pool = Array.isArray(raw.lot.pool) ? [...new Set(raw.lot.pool.filter(k => { const m = /^(\d+),(\d+)$/.exec(k); return m && +m[1] < spec.cols && +m[2] < spec.rows - 1; }))] : [];
    const upper = emptyUpper();
    const ru = raw.lot.upper;
    if (ru && typeof ru === 'object') {
      const uwSet = new Set();
      if (Array.isArray(ru.walls)) {
        for (const k of ru.walls.slice(0, 700)) {
          const e = parseEdge(k);
          if (!e) continue;
          const okH = e.dir === 'h' && e.x >= 0 && e.x < spec.cols && e.y >= 0 && e.y <= spec.rows - 2;
          const okV = e.dir === 'v' && e.x >= 0 && e.x <= spec.cols && e.y >= 0 && e.y <= spec.rows - 2;
          if ((okH || okV) && !uwSet.has(k)) { uwSet.add(k); upper.walls.push(k); }
        }
      }
      if (ru.openings && typeof ru.openings === 'object') {
        for (const [k, v] of Object.entries(ru.openings)) if (uwSet.has(k) && OPENING_KINDS.has(v)) upper.openings[k] = v;
      }
      if (ru.floors && typeof ru.floors === 'object') {
        for (const [k, v] of Object.entries(ru.floors)) {
          const m = /^(\d+),(\d+)$/.exec(k);
          if (m && +m[1] < spec.cols && +m[2] < spec.rows - 1 && fIds.has(v)) upper.floors[k] = v;
        }
      }
      if (ru.wallPaint && typeof ru.wallPaint === 'object') {
        for (const [k, v] of Object.entries(ru.wallPaint)) if (uwSet.has(k) && wIds.has(v)) upper.wallPaint[k] = v;
      }
      if (ru.wallExtPaint && typeof ru.wallExtPaint === 'object') {
        for (const [k, v] of Object.entries(ru.wallExtPaint)) if (uwSet.has(k) && eIds.has(v)) upper.wallExtPaint[k] = v;
      }
      if (Array.isArray(ru.railings)) {
        const rSet = new Set();
        for (const k of ru.railings.slice(0, 700)) {
          const e = parseEdge(k);
          if (!e || uwSet.has(k) || rSet.has(k)) continue;
          const okH = e.dir === 'h' && e.x >= 0 && e.x < spec.cols && e.y >= 0 && e.y <= spec.rows - 2;
          const okV = e.dir === 'v' && e.x >= 0 && e.x <= spec.cols && e.y >= 0 && e.y <= spec.rows - 2;
          if (okH || okV) { rSet.add(k); upper.railings.push(k); }
        }
      }
    }
    s.lot = { walls, openings, floors, wallPaint, wallExtPaint, pool, upper };
  } else {
    s.lot = { ...defaultLot(data, false, s.rooms, s.doors), upper: emptyUpper() };
  }
  const famIds = new Set((P.npcFamilies || []).map(f => f.id));
  s.evictedFamilies = Array.isArray(raw.evictedFamilies) ? [...new Set(raw.evictedFamilies.filter(id => famIds.has(id)))] : [];
  s.nextVisitDay = Math.floor(num(raw.nextVisitDay, s.day + 1, 1, 1e6));
  for (const v of P.visitors || []) {
    const rn = raw.neighbors?.[v.id];
    const rawTags = [...(Array.isArray(rn?.tags) ? rn.tags : []), ...(Array.isArray(rn?.memoryTags) ? rn.memoryTags : [])];
    s.neighbors[v.id] = { bond: num(rn?.bond, 10, -100, 100), visited: Math.floor(num(rn?.visited, 0, 0, 1e6)), married: Boolean(rn?.married), lastContactDay: Math.floor(num(rn?.lastContactDay, s.day, 0, s.day)), tags: sanitizeTags(rawTags, s.day) };
  }
  for (const [k, rn] of Object.entries(raw.neighbors || {})) {
    if (typeof k === 'string' && k.startsWith('pf_') && k.length <= 24) {
      const rawTags = [...(Array.isArray(rn?.tags) ? rn.tags : []), ...(Array.isArray(rn?.memoryTags) ? rn.memoryTags : [])];
      s.neighbors[k] = { bond: num(rn?.bond, 10, -100, 100), visited: Math.floor(num(rn?.visited, 0, 0, 1e6)), married: false, lastContactDay: Math.floor(num(rn?.lastContactDay, s.day, 0, s.day)), tags: sanitizeTags(rawTags, s.day) };
    }
  }
  s.life = sanitizeLife(raw.life, s.day, new Set((P.visitors || []).map(v => v.id)));
  for (const m of data.memories) if (raw.memories?.[m.id]) s.memories[m.id] = Math.floor(num(raw.memories[m.id], 1, 1));
  const petFarewellId = data.pets?.copy?.farewellMemory?.id || 'pet_farewell';
  if (raw.memories?.[petFarewellId]) s.memories[petFarewellId] = Math.floor(num(raw.memories[petFarewellId], 1, 1));
  for (const [k, v] of Object.entries(raw.stats ?? {}).slice(0, 60)) s.stats[k] = num(v, 0, 0, 1e9);
  const prices = P.wardrobe?.prices || {};
  if (Array.isArray(raw.wardrobe)) s.wardrobe = [...new Set(raw.wardrobe.filter(k => typeof k === 'string' && Object.hasOwn(prices, k)))];
  let idOf = id => id;
  if (Array.isArray(raw.objects)) {
    s.objects = [];
    const probe = new Sim(data, { ...s, people: [] });
    const idMap = new Map(); idOf = id => idMap.get(id) ?? null;
    const rawObjs = raw.objects.slice(0, 240);
    // Place base/floor/flat items first, then surface-mounted children so hostId remaps cleanly
    const ordered = [...rawObjs.filter(o => !o?.hostId), ...rawObjs.filter(o => o?.hostId)];
    for (const o of ordered) {
      const t = Object.hasOwn(catalog.items, o?.type) && catalog.items[o.type];
      if (!t || ![o.x, o.y, o.rot].every(Number.isInteger) || o.rot < 0 || o.rot > 3) continue;
      const fl = o.fl === 1 && !t.groundOnly ? 1 : 0;
      const fit = probe.fits(o.type, o.x, o.y, o.rot, 0, fl);
      if (!fit.ok) continue;
      const mappedHost = o.hostId ? (idMap.get(o.hostId) ?? fit.hostId ?? null) : (fit.hostId ?? null);
      const c = { id: s.objects.length + 1, type: o.type, x: o.x, y: o.y, rot: o.rot, ...(fl ? { fl: 1 } : {}), boughtDay: Math.floor(num(o.boughtDay, s.day, 1, 1e6)) };
      if (mappedHost) c.hostId = mappedHost;
      if (o.own) c.own = true;
      if (o.freeReward && (t.rewardGoal || t.rewardGoals)) c.freeReward = true;
      if (o.type === 'paper_disco_ball' && o.on) c.on = true;
      if (o.type === 'dessert_cart') c.servings = Math.floor(num(o.servings, 6, 0, 6));
      if (t.grows) Object.assign(c, { grow: num(o.grow, 0, 0, 1), wet: num(o.wet, 0, 0, b.grow.wet), sown: Boolean(o.sown) });
      if (t.crib && o.baby && typeof o.baby === 'object') {
        c.baby = { name: String(o.baby.name || 'เจ้าตัวน้อย').slice(0, 14), days: Math.floor(num(o.baby.days, 0, 0, 10)), hunger: num(o.baby.hunger, 80, 0, 100), mood: num(o.baby.mood, 80, 0, 100), crying: Boolean(o.baby.crying), neglect: num(o.baby.neglect, 0, 0, 2000), ...cleanBaby(data, o.baby) };
      }
      if (t.break && o.broken) c.broken = true;
      if (o.dirty) c.dirty = true;
      if (o.fire) { c.fire = true; c.fireMin = num(o.fireMin, 0, 0, 200); }
      if (t.surface && o.serving && typeof o.serving === 'object' && (o.serving.kind === 'pizza' || o.serving.kind === 'feast')) {
        c.serving = { kind: o.serving.kind, portions: Math.floor(num(o.serving.portions, 4, 1, 8)), age: num(o.serving.age, 0, 0, 2000), spoiled: Boolean(o.serving.spoiled) };
      }
      if (o.burnt) c.burnt = true; if (o.messy && t.actions?.includes('sleep')) c.messy = true; if (o.down && t.actions?.includes('kick_flamingo')) c.down = true;
      if (t.memorial && CAUSES.includes(o.memorialCause)) c.memorialCause = o.memorialCause;
      if (t.memorial) { c.memorialName = String(o.memorialName || '').slice(0, 14); c.memorialDay = Math.floor(num(o.memorialDay, 1, 1, 1e6)); }
      if (o.id !== undefined) idMap.set(o.id, c.id);
      s.objects.push(c); probe.rebuild();
    }
    s.nextId = s.objects.length + 1;
  }
  const L = P.looks, slotIds = (P.wardrobe?.slots || []).map(x => x.id), maxPeople = b.householdMax ?? 4;
  const rawPeople = Array.isArray(raw.people) ? raw.people.slice(0, maxPeople) : [];
  if (rawPeople.length > 0 && rawPeople.length < s.people.length) s.people.length = rawPeople.length;
  while (s.people.length < rawPeople.length) {
    const idx = s.people.length, tpl = P.start[0];
    s.people.push({
      id: idx, name: `สมาชิก ${idx + 1}`, trait: tpl.trait, gender: 'n', age: 'adult', years: data.balance.life.start.adult, lifespan: data.balance.life.lifespan[0], farewellDay: null, personality: normalizePersonality(data, null, tpl.trait), zodiac: 'aries', school: null, crisisMin: 0, look: { ...tpl.look }, outfitSlot: 'everyday', outfits: defaultOutfits(tpl.look), job: null, workTone: 'normal', missedWork: 0, spouse: null, x: spec.gate.x, y: spec.gate.y - 1, dir: 1,
      needs: Object.fromEntries(b.needs.map(n => [n.id, 65])), skills: Object.fromEntries(Object.keys(b.skills).map(k => [k, 0])),
    });
  }
  s.people.forEach((p, i) => {
    const r = rawPeople[i]; if (!r) return;
    if (typeof r.name === 'string' && r.name.trim()) p.name = r.name.trim().slice(0, 14);
    if (Object.hasOwn(P.traits, r.trait)) p.trait = r.trait;
    p.gender = r.gender === 'm' || r.gender === 'f' ? r.gender : 'n';
    p.age = ageOf(r.age);
    // a save from before ages in years starts at the first year of that stage, so nobody grows old at once
    p.years = startYears(data, p.age, r.years);
    p.lifespan = Number.isInteger(r.lifespan) ? clamp(r.lifespan, ...b.life.lifespan) : lifespanOf(data, `${s.seed}:${i}`);
    p.farewellDay = p.age === 'elder' && Number.isInteger(r.farewellDay) ? clamp(r.farewellDay, 1, s.day + b.life.noticeDays) : null;
    p.personality = normalizePersonality(data, r.personality, p.trait);
    p.zodiac = r.zodiac && P.zodiacs?.[r.zodiac] ? r.zodiac : calcZodiac(data, p.personality);
    p.school = p.age === 'child' ? { gradeXp: num(r.school?.gradeXp, 55, 0, 100), homeworkDone: Boolean(r.school?.homeworkDone), missedSchool: Math.floor(num(r.school?.missedSchool, 0, 0, 20)), fStreak: Math.floor(num(r.school?.fStreak, 0, 0, 10)), ...(['boarding', 'tutor'].includes(r.school?.officer) ? { officer: r.school.officer } : {}) } : null;
    p.crisisMin = num(r.crisisMin, 0, 0, 1000);
    for (const k of Object.keys(L)) if (Number.isInteger(r.look?.[k]) && L[k][r.look[k]]) p.look[k] = r.look[k];
    p.outfits = defaultOutfits(p.look);
    for (const sid of slotIds) {
      const ro = r.outfits?.[sid] || (sid === 'party' ? r.outfits?.work : null);
      if (!ro || typeof ro !== 'object') continue;
      for (const k of OUTFIT_KEYS) if (Number.isInteger(ro[k]) && L[k][ro[k]]) p.outfits[sid][k] = ro[k];
      if (sid === 'swim') {
        const sw = Number.isInteger(ro.swimStyle) && L.swimStyle?.[ro.swimStyle] !== undefined
          ? ro.swimStyle
          : (ro.partySwim ? 1 : 0);
        p.outfits.swim.swimStyle = sw;
        p.outfits.swim.partySwim = sw === 1;
      }
    }
    const rawSlot = r.outfitSlot === 'work' ? 'party' : r.outfitSlot;
    p.outfitSlot = slotIds.includes(rawSlot) ? rawSlot : 'everyday';
    if (p.outfitSlot === 'swim') {
      p.look.swimStyle = p.outfits.swim.swimStyle ?? 0;
      p.look.partySwim = p.look.swimStyle === 1;
    }
    const rawJobId = r.job?.id && LEGACY_JOB[r.job.id] ? LEGACY_JOB[r.job.id] : r.job?.id;
    if (p.age === 'child' || r.job === null) p.job = null;
    else if (Object.hasOwn(P.jobs, rawJobId)) p.job = { id: rawJobId, level: Math.floor(num(r.job.level, 1, 1, b.work.maxLevel)), xp: num(r.job.xp, 0, -b.work.promote, b.work.promote), from: Math.floor(num(r.job.from, 1, 1, s.day + 1)), streak: Math.floor(num(r.job.streak, 0, 0, 30)), top: Math.floor(num(r.job.top, 0, 0, 1e4)), hopAt: Math.floor(num(r.job.hopAt, 0, 0, 1e4)) };
    p.workTone = b.work.tones && Object.hasOwn(b.work.tones, r.workTone) ? r.workTone : 'normal';
    p.missedWork = Math.floor(num(r.missedWork, 0, 0, 10));
    for (const k of DAY_KEYS) p[k] = Math.floor(num(r[k], 0, 0, s.day + 1));
    p.boardMood = Number.isFinite(r.boardMood) ? clamp(r.boardMood) : null;
    p.freelance = { day: Math.floor(num(r.freelance?.day, 0, 0, s.day)), earned: num(r.freelance?.earned, 0, 0, 1e5) };
    p.hopOffer = p.job && Object.hasOwn(P.jobs, r.hopOffer?.id) ? { id: r.hopOffer.id, level: Math.floor(num(r.hopOffer.level, 4, 1, b.work.maxLevel)) } : null;
    p.spouse = p.age !== 'child' && Number.isInteger(r.spouse) && r.spouse >= 0 && r.spouse < s.people.length && r.spouse !== i ? r.spouse : null;
    if (p.gender === 'n' && p.spouse !== null) p.gender = P.visitors.find(v => v.name === p.name)?.gender || 'n'; // a neighbour who married in before neighbours had one
    p.parents = cleanParents(r.parents); p.raised = Boolean(r.raised); p.expecting = cleanExpecting(data, p, r.expecting);
    for (const k of Object.keys(p.needs)) p.needs[k] = num(r.needs?.[k], 60, 0, 100);
    for (const k of Object.keys(p.skills)) p.skills[k] = num(r.skills?.[k], 0, 0, b.skillMax);
    if (r.away && (p.job || p.age === 'child')) { p.x = spec.gate.x; p.y = spec.gate.y; p.fl = 0; p.away = true; p.shift = num(r.shift, 0, 0, 1440); }
    else { p.x = Math.round(num(r.x, Math.min(p.x, spec.cols - 1), 0, spec.cols - 1)); p.y = Math.round(num(r.y, Math.min(p.y, spec.rows - 1), 0, spec.rows - 1)); p.fl = r.fl === 1 && Boolean(s.lot?.upper?.floors?.[`${p.x},${p.y}`]) ? 1 : 0; }
  });
  if (s.people.length && s.people.every(p => p.age === 'child')) { s.people[0].age = 'adult'; s.people[0].school = null; s.people[0].years = b.life.start.adult; }
  s.petSeed = (Number.isFinite(raw.petSeed) ? raw.petSeed : ((s.seed * 2654435761) ^ 0x9e3779b9)) >>> 0;
  s.petShow = sanitizePetShow(raw.petShow);
  s.pets = sanitizePets(data, raw.pets, s.people.length, spec, s.petSeed, { goldCollar: Boolean(s.petShow.goldCollar), shopCollars: s.petShow.shopCollars || [] });
  s.stray = sanitizeStray(data, raw.stray, spec);
  s.strayDay = Math.floor(num(raw.strayDay, 0, 0, 1e6));
  s.goals = sanitizeGoals(data, raw.goals, idOf);
  return s;
}
const SAVE_DAY_FIELDS = ['maidDay', 'gardenerDay', 'burglarDay', 'ghostDay', 'prankDay', 'clownDay', 'theftDay', 'lotDay'];
function serializeObject(o) {
  const c = { id: o.id, type: o.type, x: o.x, y: o.y, rot: o.rot, boughtDay: o.boughtDay };
  if (o.fl === 1) c.fl = 1;
  if (o.hostId != null) c.hostId = o.hostId;
  if (o.own) c.own = true;
  if (o.freeReward) c.freeReward = true;
  if (o.on) c.on = true;
  if (Number.isFinite(o.servings)) c.servings = o.servings;
  if (Number.isFinite(o.grow) || o.sown !== undefined) { c.grow = o.grow || 0; c.wet = o.wet || 0; c.sown = Boolean(o.sown); }
  if (o.baby && typeof o.baby === 'object') {
    c.baby = { name: o.baby.name, days: o.baby.days || 0, hunger: o.baby.hunger, mood: o.baby.mood, crying: Boolean(o.baby.crying), neglect: o.baby.neglect || 0, ...saveBaby(o.baby) };
  }
  if (o.broken) c.broken = true;
  if (o.dirty) c.dirty = true;
  if (o.fire) { c.fire = true; c.fireMin = o.fireMin || 0; }
  if (o.serving && typeof o.serving === 'object') {
    c.serving = { kind: o.serving.kind, portions: o.serving.portions, age: o.serving.age || 0, ...(o.serving.spoiled ? { spoiled: true } : {}) };
  }
  if (o.burnt) c.burnt = true;
  if (o.messy) c.messy = true;
  if (o.down) c.down = true;
  if (o.memorialCause !== undefined) c.memorialCause = o.memorialCause;
  if (o.memorialName !== undefined) c.memorialName = o.memorialName;
  if (o.memorialDay !== undefined) c.memorialDay = o.memorialDay;
  return c;
}
function serializeNeighbors(rawNeighbors, day) {
  const out = {};
  for (const [k, nb] of Object.entries(rawNeighbors || {})) {
    if (!nb || typeof nb !== 'object') continue;
    const rawTags = [...(Array.isArray(nb.tags) ? nb.tags : []), ...(Array.isArray(nb.memoryTags) ? nb.memoryTags : [])];
    out[k] = {
      bond: nb.bond ?? 10,
      visited: nb.visited || 0,
      married: Boolean(nb.married),
      lastContactDay: nb.lastContactDay ?? day,
      tags: sanitizeTags(rawTags, day),
    };
  }
  return out;
}
function serializeLife(l, day) {
  if (!l || typeof l !== 'object') return null;
  const minAt = day * 1440, maxAt = (day + 3) * 1440;
  return {
    wagon: l.wagon === 'here' ? 'pending' : (l.wagon || 'done'),
    wagonDay: l.wagonDay ?? day,
    day: l.day ?? 0,
    walks: Array.isArray(l.walks) ? l.walks.filter(Number.isFinite).slice(0, 6) : [],
    seed: (l.seed ?? 0) >>> 0,
    calls: Array.isArray(l.calls) ? l.calls.filter(c => c && Number.isFinite(c.at) && c.at >= minAt && c.at < maxAt).slice(0, 4).map(c => ({ vid: c.vid, kind: c.kind, at: c.at })) : [],
    callDay: l.callDay || 0,
    gossip: Array.isArray(l.gossip) ? l.gossip.filter(g => g && Number.isFinite(g.day) && g.day >= day).slice(0, 4).map(g => ({ vid: g.vid, day: g.day })) : [],
    drop: l.drop && Number.isFinite(l.drop.at) && l.drop.at >= minAt && l.drop.at < maxAt ? { vid: l.drop.vid, at: l.drop.at } : null,
    dropDay: l.dropDay || 0,
  };
}
// Allowlist serializer: never saves undo stacks, UI/build state, active guests/NPCs, or expired memory tags.
export function toSave(s) {
  const day = Math.floor(num(s?.day, 1, 1, 1e6));
  const out = {
    seed: s.seed,
    petSeed: (s.petSeed ?? ((s.seed * 2654435761) ^ 0x9e3779b9)) >>> 0,
    day,
    min: s.min,
    money: s.money,
    bond: s.bond,
    leftovers: s.leftovers || 0,
    bills: s.bills ? { ...s.bills } : null,
    services: { maid: Boolean(s.services?.maid), gardener: Boolean(s.services?.gardener) },
    staff: structuredClone(s.staff ?? null),
    stains: structuredClone(s.stains || []),
    fireLoss: s.fireLoss || 0,
    cozyMode: Boolean(s.cozyMode ?? true),
    classicJobMarket: Boolean(s.classicJobMarket),
    oldAge: s.oldAge !== false,
    partyDay: s.partyDay || 0,
    paperDay: s.paperDay || 0,
    familyName: s.familyName || '',
    familyBio: s.familyBio || '',
    lotId: s.lotId || 'lot_starter',
    ...(s.townId && s.townId !== 'paper' ? { townId: s.townId } : {}),
    evictedFamilies: [...(s.evictedFamilies || [])],
    memorials: structuredClone(s.memorials || []),
    doors: { ...(s.doors || {}) },
    rooms: structuredClone(s.rooms || {}),
    lot: s.lot ? {
      walls: [...(s.lot.walls || [])], openings: { ...(s.lot.openings || {}) }, floors: { ...(s.lot.floors || {}) }, wallPaint: { ...(s.lot.wallPaint || {}) }, wallExtPaint: { ...(s.lot.wallExtPaint || {}) }, pool: [...(s.lot.pool || [])],
      ...(hasUpperData(s.lot.upper) ? { upper: { walls: [...(s.lot.upper.walls || [])], openings: { ...(s.lot.upper.openings || {}) }, floors: { ...(s.lot.upper.floors || {}) }, wallPaint: { ...(s.lot.upper.wallPaint || {}) }, wallExtPaint: { ...(s.lot.upper.wallExtPaint || {}) }, railings: [...(s.lot.upper.railings || [])] } } : {}),
    } : null,
    memories: { ...(s.memories || {}) },
    stats: { ...(s.stats || {}) },
    wardrobe: [...(s.wardrobe || [])],
    neighbors: serializeNeighbors(s.neighbors, day),
    visitor: null,
    guests: [],
    npcs: [],
    life: serializeLife(s.life, day),
    nextVisitDay: s.nextVisitDay ?? (day + 1),
    nextId: s.nextId ?? ((s.objects?.length || 0) + 1),
    goals: structuredClone(s.goals ?? null),
    pets: serializePets(s.pets),
    petShow: serializePetShow(s.petShow),
    stray: serializeStray(s.stray),
    strayDay: s.strayDay || 0,
    objects: (s.objects || []).map(serializeObject),
    people: (s.people || []).map(({ id, name, trait, gender, age, years, lifespan, farewellDay, personality, zodiac, school, crisisMin, inPool, look, outfitSlot, outfits, job, workTone, missedWork, spouse, parents, raised, expecting, x, y, fl, needs, skills, away, shift, boardMood, freelance, hopOffer, ...rest }) => ({
      ...(fl === 1 ? { fl: 1 } : {}),
      parents: [...(parents || [])],
      raised: Boolean(raised),
      expecting: expecting ? { ...expecting, look: expecting.look ? { ...expecting.look } : null } : null,
      ...Object.fromEntries(DAY_KEYS.map(k => [k, rest[k] || 0])),
      boardMood: boardMood ?? null,
      freelance: freelance ? { ...freelance } : null,
      hopOffer: hopOffer ? { ...hopOffer } : null,
      id,
      name,
      trait,
      gender: gender || 'n',
      age: age || 'adult',
      years,
      lifespan,
      farewellDay: farewellDay ?? null,
      personality: personality ? { ...personality } : undefined,
      zodiac: zodiac || undefined,
      school: school ? { ...school } : null,
      crisisMin: crisisMin || 0,
      inPool: Boolean(inPool),
      look: look ? { ...look } : undefined,
      outfitSlot,
      outfits: outfits ? structuredClone(outfits) : undefined,
      job: job ? { ...job } : null,
      workTone: workTone || 'normal',
      missedWork: missedWork || 0,
      spouse: spouse ?? null,
      x,
      y,
      needs: needs ? { ...needs } : undefined,
      skills: skills ? { ...skills } : undefined,
      away: Boolean(away),
      shift: shift || 0,
    })),
  };
  for (const k of SAVE_DAY_FIELDS) if (Number.isFinite(s[k]) && s[k] > 0) out[k] = s[k];
  return out;
}

export function exportSaveData(state, appVersion = '0.8.22', town = null) {
  const payload = { v: VERSION, game: 'life-time', appVersion, exportedAt: new Date().toISOString(), data: toSave(state) };
  if (town && Array.isArray(town.families) && town.families.length > 1) {
    const parked = {};
    for (const [hid, st] of Object.entries(town.parked || {})) if (st && typeof st === 'object') parked[hid] = toSave(st);
    payload.town = { ...town, parked };
  }
  return JSON.stringify(payload);
}
export function parseImportSave(data, text, maxBytes = MAX_IMPORT_BYTES) {
  const rawText = String(text || '');
  const bytes = byteLength(rawText);
  if (bytes > maxBytes) {
    const limitKb = Math.round(maxBytes / 1024);
    return { ok: false, reason: `ไฟล์เซฟใหญ่เกินกำหนด (${(bytes / 1024).toFixed(1)} KB / สูงสุด ${limitKb} KB)` };
  }
  let box;
  try { box = JSON.parse(rawText); } catch { return { ok: false, reason: 'ไฟล์ไม่ใช่รูปแบบ JSON ที่ถูกต้อง' }; }
  if (!box || typeof box !== 'object' || box.game !== 'life-time' || typeof box.v !== 'number' || !box.data || typeof box.data !== 'object') {
    return { ok: false, reason: 'ไฟล์นี้ไม่ใช่เซฟของเกม Life Time' };
  }
  if (box.v > VERSION) return { ok: false, reason: 'ไฟล์เซฟนี้มาจากเวอร์ชันที่ใหม่กว่า กรุณารีเฟรชเกมก่อน' };
  let raw = box.data;
  try {
    for (let v = box.v; v < VERSION; v++) if (MIGRATIONS[v]) raw = MIGRATIONS[v](raw);
    const clean = sanitize(data, raw);
    if (!clean || !clean.people?.length) return { ok: false, reason: 'ไม่พบข้อมูลสมาชิกในไฟล์เซฟนี้' };
    const town = box.town && typeof box.town === 'object' && Array.isArray(box.town.families) ? box.town : null;
    return { ok: true, state: clean, town, summary: { familyName: clean.familyName, day: clean.day || 1, money: clean.money || 0, peopleCount: clean.people.length, townCount: town ? town.families.length : 1, bytes } };
  } catch {
    return { ok: false, reason: 'อ่านไฟล์เซฟไม่สำเร็จ ข้อมูลอาจเสียหาย' };
  }
}

export class Sim {
  constructor(data, state) {
    this.data = data; this.s = state; this.events = []; this.acc = 0;
    installVisitor(state); state.life ??= newLife(false); state.nextVisitDay ??= state.day + 1; state.bills ??= null; state.staff ??= newStaff(); state.stains ??= [];
    state.services ??= { maid: false, gardener: false }; state.npcs ??= [];
    state.cozyMode ??= true; state.classicJobMarket ??= false; state.partyDay ??= 0; state.memorials ??= []; state.oldAge ??= true; state.doors ??= defaultDoors(data); state.rooms ??= defaultRooms(data); state.evictedFamilies ??= [];
    for (const d of data.home.doors || []) if (!DOOR_KINDS.has(state.doors[d.id])) state.doors[d.id] = d.kind || 'door';
    for (const r of data.home.rooms || []) state.rooms[r.id] ??= { floor: r.defaultFloor || 'oak', wall: r.defaultWall || 'rose_leaves' };
    state.lot ??= defaultLot(data, false, state.rooms, state.doors);
    state.lot.walls ??= []; state.lot.openings ??= {}; state.lot.floors ??= {}; state.lot.wallPaint ??= {}; state.lot.wallExtPaint ??= {}; state.lot.pool ??= [];
    state.lot.upper ??= emptyUpper();
    state.lot.upper.walls ??= []; state.lot.upper.openings ??= {}; state.lot.upper.floors ??= {}; state.lot.upper.wallPaint ??= {}; state.lot.upper.wallExtPaint ??= {}; state.lot.upper.railings ??= [];
    state.neighbors ??= defaultNeighbors(data);
    for (const v of data.people.visitors || []) { state.neighbors[v.id] ??= { bond: 10, visited: 0, married: false }; state.neighbors[v.id].lastContactDay ??= state.day; state.neighbors[v.id].married = Boolean(state.neighbors[v.id].married); }
    for (const p of state.people) { p.fl = p.fl === 1 ? 1 : 0; p.stair = null; p.years ??= startYears(data, p.age); p.lifespan ??= lifespanOf(data, p.name); p.farewellDay ??= null; p.queue = []; p.cur = null; p.idle = 0; p.on = null; p.away ??= false; p.dir ??= 1; p.workTone ??= 'normal'; p.missedWork ??= 0; for (const k of DAY_KEYS) p[k] ??= 0; p.boardMood ??= null; p.freelance ??= { day: 0, earned: 0 }; p.hopOffer ??= null; p.spouse ??= null; p.parents ??= []; p.raised ??= false; p.expecting ??= null; p.gender ??= 'n'; p.age ??= 'adult'; p.ageDays ??= 0; p.personality ??= normalizePersonality(data, null, p.trait); p.zodiac ??= calcZodiac(data, p.personality); p.school ??= p.age === 'child' ? { gradeXp: 55, homeworkDone: false, missedSchool: 0, fStreak: 0 } : null; if (p.school) p.school.fStreak ??= 0; p.crisisMin ??= 0; p.inCrisis ??= false; p.inPool = Boolean(p.inPool && state.lot.pool.length); p.poolTrapped = false; }
    state.goals ??= sanitizeGoals(data, null);
    state.petSeed = (Number.isFinite(state.petSeed) ? state.petSeed : (((state.seed || 7) * 2654435761) ^ 0x9e3779b9)) >>> 0;
    state.pets ??= [];
    state.petShow ??= defaultPetShow();
    for (const pet of state.pets) { pet.fl = pet.fl === 1 ? 1 : 0; pet.cur = null; pet.stair = null; pet.decisionT = 0; }
    this.goalT = 0; this.goalDirty = true;
    this.rebuild();
    for (const p of state.people) this.unstick(p);
    unstickPets(this);
    if (state.goals.retro && state.people.length) evaluate(this);
  }
  // ---- small helpers ----
  emit(type, data = {}) { this.events.push({ type, ...data }); if (this.events.length > 200) this.events.shift(); track(this, type, data); heard(this, type, data); }
  checkGoals() { if (this.goalDirty) evaluate(this); }
  drain() { const e = this.events; this.events = []; return e; }
  rand() { const s = this.s; s.seed = (s.seed + 0x6d2b79f5) >>> 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  item(o) { return this.data.catalog.items[o.type]; }
  obj(id) { return this.s.objects.find(o => o.id === id); }
  person(id) { return isGuestId(id) ? guestById(this.s, id) : isNpcId(id) ? npcById(this.s, id) : this.s.people[id]; }
  applyEffect(eff = {}, pid = 0) {
    if (!eff || typeof eff !== 'object') return { ok: false, reason: 'ข้อมูลไม่ถูกต้อง' };
    if (Number.isFinite(eff.money) && eff.money < 0 && this.s.money < -eff.money) return { ok: false, reason: 'เงินไม่พอ' };
    // a gamble card: when the roll fails, only failEffects happen, and they never bounce for lack of cash
    if (Number.isFinite(eff.chance) && this.rand() >= eff.chance) {
      const bad = { ...(eff.failEffects || {}) }; delete bad.chance;
      if (bad.money < 0) bad.money = -Math.min(-bad.money, Math.max(0, this.s.money));
      this.applyEffect(bad, eff.pid ?? pid); return { ok: true, failed: true };
    }
    const brokenObj = eff.repairOne ? this.s.objects.find(o => o.broken) : null;
    if (eff.repairOne && !brokenObj) return { ok: false, reason: 'ไม่มีของพัง' };
    if (Number.isFinite(eff.money) && eff.money) this.earn(eff.money, 'event');
    if (Number.isFinite(eff.bond) && eff.bond) this.s.bond = clamp(this.s.bond + eff.bond);
    if (Number.isFinite(eff.leftovers) && eff.leftovers) this.s.leftovers = clamp(Math.round(this.s.leftovers + eff.leftovers), 0, 20);
    if (brokenObj) { brokenObj.broken = false; this.stat('repaired'); this.emit('repaired', { id: brokenObj.id, pid, paid: eff.money < 0 }); }
    const p = this.person(eff.pid ?? pid);
    if (p && p.needs && eff.needs) for (const [k, v] of Object.entries(eff.needs)) if (k in p.needs && Number.isFinite(v)) p.needs[k] = clamp(p.needs[k] + v);
    if (p && p.skills && eff.skill) for (const [k, v] of Object.entries(eff.skill)) if (k in p.skills && Number.isFinite(v)) p.skills[k] = clamp(p.skills[k] + v, 0, this.data.balance.skillMax);
    if (p?.job) this.applyJobEffect(p, eff);
    const pet = (eff.petId ? this.pet(eff.petId) : this.s.pets?.[0]) || null;
    if (pet) {
      if (eff.petNeeds && pet.needs) {
        for (const [k, v] of Object.entries(eff.petNeeds)) {
          if (k in pet.needs && Number.isFinite(v)) {
            pet.needs[k] = clamp(pet.needs[k] + v);
            if (v > 0) pet.happyMin = Math.max(pet.happyMin || 0, 30);
          }
        }
      }
      if (Number.isFinite(eff.petBond) && eff.petBond && p) {
        pet.bonds ??= {};
        pet.bonds[p.id] = clamp((pet.bonds[p.id] ?? 30) + eff.petBond, 0, 100);
        if (eff.petBond > 0) pet.happyMin = Math.max(pet.happyMin || 0, 30);
      }
    }
    return { ok: true };
  }
  applyJobEffect(p, eff) {
    if (Number.isFinite(eff.fineDays) && eff.fineDays > 0) {
      const fine = Math.min(Math.max(0, this.s.money), Math.round(this.jobPay(p.job.id, p.job.level) * eff.fineDays));
      if (fine) this.earn(-fine, 'fine');
    }
    if (Number.isFinite(eff.bonusCash) && eff.bonusCash > 0) this.earn(eff.bonusCash, 'bonus');
    if (Number.isFinite(eff.performance) && eff.performance) this.addPerformance(p, eff.performance);
    if (eff.paidDayOff) p.paidDayOff = this.s.day + 1;
    if (eff.promote) this.promote(p);
    else if (eff.demote) this.demote(p, 'card');
    else if (eff.careerHop) this.careerHop(p);
  }
  size(o) { const t = this.item(o); return footprint(t.w, t.d, o.rot); }
  cells(o) { const [w, d] = this.size(o), out = []; for (let y = o.y; y < o.y + d; y++) for (let x = o.x; x < o.x + w; x++) out.push([x, y]); return out; }
  indoor(x, y, fl = 0) {
    if (fl === 1) {
      if (!this.grid || !this.indoorMask2 || !this.grid.inside(x, y)) return false;
      return this.indoorMask2[this.grid.k(x, y, 0)] === 1;
    }
    if (!this.grid || !this.indoorMask) return x < this.data.home.house.w && y < this.data.home.house.h;
    if (!this.grid.inside(x, y)) return false;
    return this.indoorMask[this.grid.k(x, y, 0)] === 1;
  }
  lotLayer(fl = 0) {
    this.s.lot.upper ??= emptyUpper();
    return fl === 1 ? this.s.lot.upper : this.s.lot;
  }
  wallSetOf(fl = 0) { return fl === 1 ? (this.wallSet2 || new Set()) : (this.wallSet || new Set()); }
  stairsList() { return (this.s.objects || []).filter(o => this.item(o)?.stairs); }
  stairGeoOf(o) { return o ? stairGeo(o.x, o.y, o.rot) : null; }
  pet(id) { return (this.s.pets || []).find(p => p.id === id) || null; }
  adoptPet(opts) { return adoptPet(this, opts); }
  setPetCollar(id, collar) { return setPetCollar(this, id, collar); }
  rehomePet(id, neighbor) { return rehomePet(this, id, neighbor); }
  interactPet(personId, petId, kind, opt) { return interactPet(this, personId, petId, kind, opt); }
  petActionsFor(petId, personId, opts) { return petActionsFor(this, this.pet(petId), this.person(personId), opts); }
  spawnStray(opts) { return spawnStray(this, opts); }
  interactStray(personId, kind, opt) { return interactStray(this, personId, kind, opt); }
  isPetShowOpen() { return isPetShowOpen(this); }
  scorePetForContest(petId) { return scorePetForContest(this.data, this.pet(petId)); }
  enterPetContest(petId, divisionId) { return enterPetContest(this, petId, divisionId); }
  petRand() { return petRand(this.s); }
  petStage(p) { return petStage(this.data, p); }
  lowestPetNeed(p) { return lowestPetNeed(this.data, p); }
  hasUpperFloor() {
    return this.stairsList().length > 0 || hasUpperData(this.s.lot?.upper) || (this.s.objects || []).some(o => o.fl === 1);
  }
  stairwellSet() {
    const out = new Set();
    for (const o of this.stairsList()) {
      const g = stairGeo(o.x, o.y, o.rot);
      out.add(`${g.foot[0]},${g.foot[1]}`);
      out.add(`${g.head[0]},${g.head[1]}`);
    }
    return out;
  }
  doorKind(id) {
    const d = (this.data.home.doors || []).find(x => x.id === id);
    if (d && this.s.lot) {
      const k = edgeKey(d.dir, d.x, d.y);
      if (this.s.lot.openings?.[k]) return this.s.lot.openings[k];
      if (!this.wallSet?.has(k)) return 'open';
    }
    return this.s.doors?.[id] || d?.kind || 'door';
  }
  setDoorKind(id, kind) {
    const d = (this.data.home.doors || []).find(x => x.id === id);
    if (!d) return { ok: false, reason: 'ไม่พบช่องประตูนี้' };
    if (!DOOR_KINDS.has(kind)) return { ok: false, reason: 'รูปแบบประตูไม่ถูกต้อง' };
    this.s.doors[id] = kind;
    if (this.s.lot) {
      const k = edgeKey(d.dir, d.x, d.y);
      if (kind === 'open') {
        this.s.lot.walls = this.s.lot.walls.filter(w => w !== k);
        delete this.s.lot.openings[k];
      } else {
        if (!this.s.lot.walls.includes(k)) this.s.lot.walls.push(k);
        this.s.lot.openings[k] = kind;
      }
      this.rebuild();
    }
    this.emit('doorChanged', { id, name: d.name, kind });
    return { ok: true, id, kind };
  }
  doorAtEdge(ax, ay, bx, by, fl = 0) {
    if (Math.abs(ax - bx) + Math.abs(ay - by) !== 1) return null;
    const dir = ax === bx ? 'h' : 'v', ex = ax === bx ? ax : Math.max(ax, bx), ey = ax === bx ? Math.max(ay, by) : ay;
    const k = edgeKey(dir, ex, ey);
    const layer = this.lotLayer(fl);
    const kind = layer?.openings?.[k];
    if (kind === 'door' || kind === 'archway') return { dir, x: ex, y: ey, kind };
    if (fl === 1) return null;
    const list = this.data.home.doors || [];
    const d = list.find(q => q.dir === dir && q.x === ex && q.y === ey);
    return d ? { ...d, kind: this.doorKind(d.id) } : null;
  }
  isNight() {
    const cfg = this.data.balance.roomScore || {};
    const start = cfg.darkStartMin ?? 1140, end = cfg.darkEndMin ?? 300;
    return this.s.min >= start || this.s.min < end;
  }
  roomScoreAt(x, y, byDay = false, fl = 0) {
    const g = this.grid, rx = Math.round(x), ry = Math.round(y), f = fl === 1 ? 1 : 0;
    if (!g || !g.inside(rx, ry)) return 0;
    const layer = this.lotLayer(f);
    if (f === 1 && !layer.floors?.[`${rx},${ry}`]) return 0;
    const seen = new Uint8Array(g.cols * g.rows), q = [g.k(rx, ry, 0)];
    seen[q[0]] = 1;
    for (let i = 0; i < q.length; i++) {
      const [cx, cy] = g.xy(q[i]);
      for (const [nx, ny] of g.around(cx, cy, f)) {
        const nk = g.k(nx, ny, 0);
        if (seen[nk]) continue;
        if (f === 1 && !layer.floors?.[`${nx},${ny}`]) continue;
        if (this.doorAtEdge(cx, cy, nx, ny, f)?.kind === 'door') continue;
        seen[nk] = 1; q.push(nk);
      }
    }
    const cfg = this.data.balance.roomScore || { max: 80, brokenPenalty: 18, dirtyPenalty: 12, firePenalty: 40, darkPenalty: 32 };
    const fMap = Object.fromEntries((this.data.home.roomStyles?.floors || []).map(st => [st.id, st.decor || 0]));
    const wMap = Object.fromEntries((this.data.home.roomStyles?.walls || []).map(w => [w.id, w.decor || 0]));
    let pts = 0, hasLight = false;
    const seenFloorStyles = new Set(), seenWallStyles = new Set(), seenWin = new Set();
    for (let cy = 0; cy < g.rows; cy++) for (let cx = 0; cx < g.cols; cx++) {
      if (!seen[g.k(cx, cy, 0)]) continue;
      const fid = layer?.floors?.[`${cx},${cy}`];
      if (fid && !seenFloorStyles.has(fid)) { seenFloorStyles.add(fid); pts += fMap[fid] || 0; }
      for (const ek of [edgeKey('h', cx, cy), edgeKey('h', cx, cy + 1), edgeKey('v', cx, cy), edgeKey('v', cx + 1, cy)]) {
        const wid = layer?.wallPaint?.[ek];
        if (wid && !seenWallStyles.has(wid)) { seenWallStyles.add(wid); pts += wMap[wid] || 0; }
        if (layer?.openings?.[ek] === 'window' && !seenWin.has(ek)) { seenWin.add(ek); pts += this.data.balance.build?.windowDecor ?? 6; }
      }
    }
    for (const o of this.s.objects) {
      if ((o.fl || 0) !== f) continue;
      if (!seen[g.k(o.x, o.y, 0)]) continue;
      const t = this.item(o);
      if (t.light && !o.broken) hasLight = true;
      if (o.fire) pts -= (cfg.firePenalty ?? 40);
      else if (o.broken) pts -= (cfg.brokenPenalty ?? 18);
      else pts += (t.decor || 0);
      if (o.dirty) pts -= (cfg.dirtyPenalty ?? 12);
    }
    if (f === 0 && !this.indoor(rx, ry, 0)) {
      const lotDef = (this.data.home.neighborhood || []).find(l => l.id === (this.s.lotId || 'lot_starter'));
      if (lotDef?.outdoorBonus) pts += lotDef.outdoorBonus;
    }
    if (!byDay && this.indoor(rx, ry, f) && this.isNight() && !hasLight) pts -= (cfg.darkPenalty ?? 32);
    return clamp(Math.round((Math.max(0, pts) / (cfg.max || 80)) * 100));
  }
  darkIndoorCells(fl = 0) {
    if (!this.grid || !this.isNight()) return [];
    const g = this.grid, f = fl === 1 ? 1 : 0, visited = new Uint8Array(g.cols * g.rows), dark = [];
    for (let y = 0; y < g.rows; y++) for (let x = 0; x < g.cols; x++) {
      const k = g.k(x, y, 0);
      if (visited[k] || !this.indoor(x, y, f)) continue;
      const q = [k], cells = [];
      visited[k] = 1;
      for (let i = 0; i < q.length; i++) {
        const [cx, cy] = g.xy(q[i]);
        cells.push([cx, cy]);
        for (const [nx, ny] of g.around(cx, cy, f)) {
          const nk = g.k(nx, ny, 0);
          if (visited[nk] || !this.indoor(nx, ny, f)) continue;
          if (this.doorAtEdge(cx, cy, nx, ny, f)?.kind === 'door') continue;
          visited[nk] = 1; q.push(nk);
        }
      }
      const inRoom = new Set(q);
      const lit = this.s.objects.some(o => (o.fl || 0) === f && !o.broken && this.item(o).light && inRoom.has(g.k(o.x, o.y, 0)));
      if (!lit) dark.push(...cells);
    }
    return dark;
  }
  mood(p) {
    let a = 0, b = 0;
    for (const n of this.data.balance.needs) { a += p.needs[n.id] * n.weight; b += n.weight; }
    const low = Math.min(...Object.values(p.needs));
    const roomBonus = !p.away && this.grid ? (this.roomScoreAt(p.x, p.y, false, p.fl || 0) / 100) * (this.data.balance.roomScore?.moodBonus ?? 12) : 0;
    return Math.min(100, a / b + roomBonus - (low < 15 ? (15 - low) * 1.5 : 0));
  }
  criticalNeed(p) {
    if (!p?.needs || p.away) return null;
    const ICONS_BY_NEED = { hunger: 'bowl', energy: 'moon', clean: 'drop', bladder: 'toilet', fun: 'frown', social: 'visitor' };
    let worst = null;
    for (const n of this.data.balance.needs) {
      const val = p.needs[n.id];
      if (val < 25 && (!worst || val < worst.val)) worst = { id: n.id, name: n.name, val, icon: ICONS_BY_NEED[n.id] || 'broken' };
    }
    return worst;
  }
  actionProgress(p) {
    const c = p?.cur;
    if (!c) return 0;
    if (c.phase === 'walk') return 0.12;
    const dur = Math.max(1, this.data.actions[c.action]?.min || 10);
    return clamp((c.t || 0) / dur, 0, 1);
  }
  moodName(p) { const m = Math.max(0, this.mood(p)); return this.data.balance.moods.find(x => m >= x.min).name; }
  bondName(val = this.s.bond) { return this.data.balance.bonds.find(x => val >= x.min).name; }
  jobTitle(p) { if (p?.age === 'child') return `นักเรียน (เกรด ${this.schoolGrade(p)})`; if (!p?.job) return 'ยังไม่สังกัดงาน'; const J = this.data.people.jobs[p.job.id]; return J?.ranks?.[p.job.level - 1]?.title || J?.name || ''; }
  householdCount() { return this.s.people.length + this.s.objects.filter(o => o.baby).length + this.s.people.filter(p => p.expecting).length; } // a baby on the way already has its place
  schoolGrade(p) { const xp = p?.school?.gradeXp ?? 55, g = this.data.balance.school?.grades || []; return (g.find(x => xp >= x.min) || g[g.length - 1] || { id: 'C' }).id; }
  schoolBusActive(p) {
    const sc = this.data.balance.school || { start: 480, leave: 30, carpoolWait: 60 }, start = sc.start - sc.leave, end = start + (sc.carpoolWait ?? 60);
    return Boolean(p?.age === 'child' && !p.away && this.workday() && this.s.min >= start && this.s.min < end && p.attendedDay !== this.s.day);
  }
  schoolBusLeftMin() {
    const sc = this.data.balance.school || { start: 480, leave: 30, carpoolWait: 60 };
    return Math.max(0, Math.ceil(sc.start - sc.leave + (sc.carpoolWait ?? 60) - this.s.min));
  }
  setCozyMode(on) { this.s.cozyMode = Boolean(on); if (this.s.cozyMode) clearPetFarewells(this); return { ok: true, cozyMode: this.s.cozyMode }; }
  setClassicJobMarket(on) { this.s.classicJobMarket = Boolean(on); return { ok: true, classicJobMarket: this.s.classicJobMarket }; }
  presetMode() { return this.s.cozyMode && !this.s.classicJobMarket ? 'cozy' : !this.s.cozyMode && this.s.classicJobMarket ? 'classic' : 'custom'; }
  applyPreset(preset) {
    if (preset !== 'cozy' && preset !== 'classic') return { ok: false, reason: 'ไม่พบโหมดการเล่นนี้' };
    const classic = preset === 'classic';
    this.s.cozyMode = !classic;
    this.s.classicJobMarket = classic;
    if (this.s.cozyMode) clearPetFarewells(this);
    return { ok: true, preset, cozyMode: this.s.cozyMode, classicJobMarket: this.s.classicJobMarket };
  }
  hasComputer() { return this.s.objects.some(o => this.item(o).computer && !o.broken); }
  // One shuffled list per paper day; the shop window just gets wider with a computer. A person never sees the career they already have,
  // unless they were hired today: swapping it out then would let them chain through extra offers.
  dailyJobs(p = null, source = null) {
    const pool = Object.keys(this.data.people.jobs || {}), jm = this.data.balance.jobMarket || {}, out = [];
    const day = this.s.min < (jm.paperMin ?? 480) ? this.s.day - 1 : this.s.day;
    let h = ((day * 2654435761) ^ 0x9e3779b9) >>> 0;
    while (pool.length) { h = (Math.imul(h ^ (h >>> 15), 0x85ebca6b) + 0x6d2b79f5) >>> 0; out.push(pool.splice(h % pool.length, 1)[0]); }
    const own = p?.job && p.job.from <= this.s.day ? p.job.id : null;
    const usePc = source === 'newspaper' ? false : this.hasComputer();
    return out.filter(id => id !== own).slice(0, usePc ? (jm.computer ?? 3) : (jm.newspaper ?? 1));
  }
  mailboxState() {
    const paperMin = this.data.balance.jobMarket?.paperMin ?? 480;
    const needsJob = this.s.people.some(p => p.age !== 'child' && !p.job);
    const paperOut = Boolean(this.s.classicJobMarket && this.s.people.length && this.s.min >= paperMin);
    return { news: needsJob || paperOut, bill: this.billStage() };
  }
  roomStyle(roomId) {
    const r = (this.data.home.rooms || []).find(x => x.id === roomId);
    const floors = this.data.home.roomStyles?.floors || [], walls = this.data.home.roomStyles?.walls || [];
    const cur = this.s.rooms?.[roomId] || {};
    const floor = floors.find(f => f.id === (cur.floor || r?.defaultFloor)) || floors[0] || null;
    const wall = walls.find(w => w.id === (cur.wall || r?.defaultWall)) || walls[0] || null;
    return { floor, wall };
  }
  buyRoomStyle(roomId, kind, styleId) {
    const r = (this.data.home.rooms || []).find(x => x.id === roomId);
    if (!r) return { ok: false, reason: 'ไม่พบห้องนี้' };
    if (kind !== 'floor' && kind !== 'wall') return { ok: false, reason: 'ชนิดพื้นผิวไม่ถูกต้อง' };
    const list = this.data.home.roomStyles?.[kind === 'floor' ? 'floors' : 'walls'] || [];
    const st = list.find(x => x.id === styleId);
    if (!st) return { ok: false, reason: 'ไม่พบลายนี้' };
    const cur = this.s.rooms[roomId] || (this.s.rooms[roomId] = { floor: r.defaultFloor || 'oak', wall: r.defaultWall || 'rose_leaves' });
    if (cur[kind] === styleId) return { ok: false, reason: 'ใช้ลายนี้อยู่แล้ว' };
    if (this.s.money < (st.price || 0)) return { ok: false, reason: 'เงินไม่พอ' };
    this.s.money -= (st.price || 0);
    cur[kind] = styleId;
    if (this.s.lot) {
      if (kind === 'floor') {
        for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) this.s.lot.floors[`${x},${y}`] = styleId;
      } else {
        for (const k of this.s.lot.walls) {
          const e = parseEdge(k); if (!e) continue;
          const hit = e.dir === 'h'
            ? (e.x >= r.x && e.x < r.x + r.w && (e.y === r.y || e.y === r.y + r.h))
            : (e.y >= r.y && e.y < r.y + r.h && (e.x === r.x || e.x === r.x + r.w));
          if (hit) this.s.lot.wallPaint[k] = styleId;
        }
      }
    }
    this.emit('roomStyled', { roomId, roomName: r.name, kind, styleName: st.name, price: st.price || 0 });
    return { ok: true, roomId, kind, styleId, price: st.price || 0 };
  }
  placeServing(kind, portions = 4) {
    const spot = this.s.objects.find(o => o.type === 'table' && !o.serving && !o.broken && !o.fire)
      || this.s.objects.find(o => o.type === 'counter' && !o.serving && !o.broken && !o.fire);
    if (!spot) return null;
    spot.serving = { kind, portions, age: 0, spoiled: false };
    return spot;
  }
  stepServings(dt) {
    const spoilMin = this.data.balance.serving?.spoilMin ?? 360;
    for (const o of this.s.objects) {
      if (!o.serving || o.serving.spoiled) continue;
      o.serving.age = (o.serving.age || 0) + dt;
      if (o.serving.age >= spoilMin) {
        o.serving.spoiled = true;
        o.dirty = true;
        this.emit('foodSpoiled', { id: o.id, kind: o.serving.kind });
      }
    }
  }
  orderPizza() {
    const cfg = this.data.balance.pizza || { price: 65, meals: 4, funGain: 6 };
    const price = cfg.price ?? 65, meals = cfg.meals ?? 4;
    if (this.s.money < price) return { ok: false, reason: 'เงินไม่พอสั่งพิซซ่า' };
    if (!this.s.people.some(p => !p.away)) return { ok: false, reason: 'ไม่มีใครอยู่บ้านรับพิซซ่า' };
    this.s.money -= price;
    const spot = this.placeServing('pizza', meals);
    if (!spot) this.s.leftovers = clamp(this.s.leftovers + meals, 0, 20);
    for (const p of this.s.people) if (!p.away) p.needs.fun = clamp(p.needs.fun + (cfg.funGain ?? 6));
    for (const v of visiting(this.s)) {
      v.needs.hunger = clamp(v.needs.hunger + 30);
      const nb = this.s.neighbors?.[v.vid];
      if (nb) nb.bond = clamp(nb.bond + 4, -100, 100);
    }
    this.stat('pizzas');
    this.emit('pizzaOrdered', { price, meals, onTable: Boolean(spot), tableId: spot?.id ?? null });
    return { ok: true, price, meals, onTable: Boolean(spot), tableId: spot?.id ?? null };
  }
  throwParty() {
    const cfg = this.data.balance.party || { cost: 120, bondGain: 10, homeBondGain: 8, socialGain: 28, funGain: 22, energyCost: 8, minHour: 480, maxHour: 1260 };
    const cost = cfg.cost ?? 120;
    if (this.s.partyDay === this.s.day) return { ok: false, reason: 'วันนี้จัดปาร์ตี้ไปแล้ว ชวนใหม่พรุ่งนี้นะ' };
    if (this.s.min < (cfg.minHour ?? 480) || this.s.min > (cfg.maxHour ?? 1260)) return { ok: false, reason: 'จัดปาร์ตี้ได้ช่วง 08:00–21:00 น.' };
    if (!this.s.people.some(p => !p.away && p.age !== 'child')) return { ok: false, reason: 'ต้องมีผู้ใหญ่อยู่บ้านอย่างน้อย 1 คน' };
    if (this.s.money < cost) return { ok: false, reason: 'เงินไม่พอจัดปาร์ตี้' };
    const guests = (this.data.people.visitors || []).filter(v => !this.s.neighbors?.[v.id]?.married);
    if (!guests.length) return { ok: false, reason: 'เพื่อนบ้านทุกคนย้ายมาอยู่ด้วยกันหมดแล้ว' };
    this.s.money -= cost;
    this.s.partyDay = this.s.day;
    for (const v of guests) this.touchNeighbor(v.id);
    this.s.bond = clamp(this.s.bond + (cfg.homeBondGain ?? 8));
    for (const p of this.s.people) {
      if (p.away) continue;
      p.needs.social = clamp(p.needs.social + (cfg.socialGain ?? 28));
      p.needs.fun = clamp(p.needs.fun + (cfg.funGain ?? 22));
      p.needs.energy = clamp(p.needs.energy - (cfg.energyCost ?? 8));
    }
    const th = this.data.balance.work.friendBond ?? 50;
    for (const v of guests) {
      const nb = this.s.neighbors[v.id] || (this.s.neighbors[v.id] = { bond: 10, visited: 0, married: false });
      const was = nb.bond;
      nb.bond = clamp(nb.bond + (cfg.bondGain ?? 10), -100, 100);
      if (was < th && nb.bond >= th) this.emit('neighborFriend', { vid: v.vid || v.id, name: v.name });
    }
    const coming = startParty(this, guests);
    for (const o of this.s.objects) if (o.type === 'paper_disco_ball') o.on = true;
    this.stat('parties');
    this.emit('partyThrown', { cost, count: guests.length, coming });
    return { ok: true, cost, count: guests.length, coming };
  }
  /** kid: { gender, look, parents, born } for a birth; without it the baby is adopted by `parent` */
  spawnBaby(o, parent, kid = null) {
    if (!o || !this.item(o).crib || o.baby) return { ok: false, reason: 'เปลไม่ว่าง' };
    if (this.householdCount() >= (this.data.balance.householdMax ?? 4)) return { ok: false, reason: 'บ้านเต็มแล้ว (สูงสุด 4 คน)' };
    const used = new Set([...this.s.people.map(p => p.name), ...this.s.objects.filter(x => x.baby).map(x => x.baby.name)]);
    const gender = kid?.gender || (this.rand() < 0.5 ? 'f' : 'm');
    const pool = this.data.people.babyNames[gender].filter(n => !used.has(n));
    const name = pool.length ? pool[Math.floor(this.rand() * pool.length)] : `น้องน้อย ${this.s.day}`;
    o.baby = { name, days: 0, hunger: 85, mood: 85, crying: false, neglect: 0, gender, look: kid?.look || ownLook(this, gender), parents: kid?.parents || [parent?.name, (Number.isInteger(parent?.spouse) ? this.person(parent.spouse)?.name : '')].filter(Boolean), born: Boolean(kid?.born) };
    this.emit('babyBorn', { id: o.id, name, gender, born: o.baby.born, parents: [...o.baby.parents] });
    return { ok: true, name };
  }
  growBaby(o) {
    if (!o?.baby) return false;
    const b = this.data.balance, cap = b.householdMax ?? 4;
    if (this.s.people.length >= cap) return false; // no room yet: the little one stays in the crib and is asked again tomorrow
    const bb = o.baby, traits = Object.keys(this.data.people.traits), trait = traits[Math.floor(this.rand() * traits.length)] || 'sunny';
    const baseLook = bb.look || this.s.people[0]?.look || this.data.people.start[0].look;
    const look = bb.look ? { ...this.data.people.newMember.look, ...bb.look } : { ...baseLook, hat: 0, top: 0, bottom: 1, shoes: 0 };
    const spot = this.access(o)[0] || this.lotSpec().gate, personality = normalizePersonality(this.data, null, trait);
    const child = {
      id: this.s.people.length, name: bb.name, trait, gender: bb.gender || 'n', parents: [...(bb.parents || [])], raised: true, expecting: null, age: 'child', years: b.life.grownBaby, lifespan: lifespanOf(this.data, `${this.s.seed}:${bb.name}`), farewellDay: null, personality, zodiac: calcZodiac(this.data, personality), school: { gradeXp: 55, homeworkDone: false, missedSchool: 0, fStreak: 0 }, crisisMin: 0, inCrisis: false,
      look, outfitSlot: 'everyday', outfits: defaultOutfits(look), job: null, workTone: 'normal', missedWork: 0, spouse: null,
      x: spot.x, y: spot.y, dir: 1,
      needs: Object.fromEntries(b.needs.map(n => [n.id, 80])), skills: Object.fromEntries(Object.keys(b.skills).map(k => [k, 0])),
      queue: [], cur: null, idle: 0, on: null, away: false,
    };
    this.s.people.push(child);
    for (const pet of this.s.pets || []) pet.bonds[child.id] = 25;
    o.baby = null;
    this.emit('babyGrowUp', { pid: child.id, name: child.name });
    return true;
  }
  stepBabies(dt) {
    const bbCfg = this.data.balance.baby || {};
    for (const o of this.s.objects) {
      const bb = o.baby; if (!bb) continue;
      bb.hunger = clamp(bb.hunger - (bbCfg.hungerDecay ?? 0.14) * dt);
      bb.mood = clamp(bb.mood - (bbCfg.moodDecay ?? 0.11) * dt);
      const low = bb.hunger < (bbCfg.cryBelow ?? 30) || bb.mood < (bbCfg.cryBelow ?? 30);
      if (low && !bb.crying) { bb.crying = true; this.emit('babyCry', { id: o.id, name: bb.name }); }
      else if (!low && bb.crying) { bb.crying = false; bb.neglect = 0; }
      if (bb.crying) {
        bb.neglect = (bb.neglect || 0) + dt;
        if (bb.neglect >= (bbCfg.neglectMax ?? 720)) {
          neglected(this, o);
        }
      }
    }
  }
  removePerson(pid) {
    const idx = this.s.people.findIndex(p => p.id === pid);
    if (idx < 0 || this.s.people.length <= 1) return false;
    this.stop(this.s.people[idx]);
    for (const p of [...this.s.people]) if (isGuestId(p.cur?.mate)) this.stop(p); // ids shift below: nobody may keep an old one
    this.s.people.splice(idx, 1);
    this.s.people.forEach((p, newIdx) => {
      if (p.spouse === idx) p.spouse = null;
      else if (p.spouse !== null && p.spouse > idx) p.spouse--;
      p.id = newIdx;
    });
    for (const n of this.s.npcs) { if (n.targetPid > idx) n.targetPid--; else if (n.targetPid === idx) n.targetPid = null; if (n.cur?.mate !== undefined) n.cur = null; }
    for (const p of this.s.people) if (isNpcId(p.cur?.mate)) this.stop(p);
    reindexPetBonds(this.s.pets, idx);
    return true;
  }
  triggerCrisis(p, cause = 'starve') {
    const cfg = this.data.balance.crisis || {};
    const adultsLeft = this.s.people.filter(x => x.age !== 'child').length;
    if (this.s.cozyMode || adultsLeft <= 1 || p.expecting) {
      const fee = cfg.rescueFee ?? 150;
      const paid = Math.min(Math.max(0, this.s.money), fee);
      this.s.money -= paid;
      if (this.s.money < 8 && (this.s.leftovers || 0) < 1) this.s.leftovers = 1;
      p.needs.hunger = 45; p.needs.energy = 45; p.crisisMin = 0; p.inCrisis = false;
      this.stop(p);
      this.emit('rescue', { pid: p.id, name: p.name, fee: paid, waived: paid < fee });
      return 'rescue';
    }
    if (this.s.npcs.some(n => n.role === 'grim')) return 'busy';
    p.inCrisis = true; this.stop(p);
    const grim = this.spawnNpc('grim');
    if (grim) { grim.targetPid = p.id; grim.cause = cause; }
    this.emit('grimArrive', { pid: p.id, name: p.name });
    return 'grim';
  }
  pleadGrim(pid) {
    const grim = this.s.npcs.find(n => n.role === 'grim' && !n.leaving);
    if (!grim) return { ok: false, reason: 'ไม่มีใครกำลังเผชิญยมทูต' };
    if (grim.pleaded) return { ok: false, reason: 'ขอร้องไปแล้ว' };
    const pleader = this.person(pid), target = this.person(grim.targetPid);
    if (!pleader || !target || pleader.id === target.id || pleader.away) return { ok: false, reason: 'ต้องให้สมาชิกคนอื่นในบ้านช่วยขอร้อง' };
    grim.pleaded = true;
    const won = this.rand() < pleadOdds(this);
    if (won) {
      grimSpares(this, grim, pleader);
    } else {
      this.emit('grimPleadFailed', { pid: target.id, name: target.name, by: pleader.name });
      grimTakes(this, grim);
    }
    return { ok: true, won };
  }
  // Side income per person per day grows with skill, but never beats a high-rank career.
  freelanceCap(p) { const f = this.data.balance.freelance; return f.base + f.perSkill * Math.floor(Math.max(p.skills.craft || 0, p.skills.garden || 0)); }
  neighborBond(vid) { return this.s.neighbors?.[vid]?.bond ?? 10; }
  relTier(bond) { const tiers = this.data.balance.relTiers || []; return tiers.find(t => bond >= t.min) || tiers[tiers.length - 1] || { id: 'acquaintance', name: 'คนรู้จัก', badge: '' }; }
  // Family Friends: people outside the household with a strong bond. Whoever married in counts as family, not as a friend.
  familyFriends() { const th = this.data.balance.work.friendBond ?? 50; return Object.values(this.s.neighbors || {}).filter(n => !n.married && n.bond >= th).length; }
  touchNeighbor(vid) { const n = this.s.neighbors?.[vid]; if (n) n.lastContactDay = this.s.day; }
  decayFriends() {
    const s = this.s, c = this.data.balance.friendDecay; if (!c) return;
    const drifting = [];
    for (const v of this.data.people.visitors || []) {
      const n = s.neighbors[v.id]; if (!n || n.married || n.bond <= c.floor) continue;
      const gap = s.day - (n.lastContactDay ?? s.day); if (gap <= c.graceDays) continue;
      const was = n.bond, th = this.data.balance.work.friendBond ?? 50;
      n.bond = Math.max(c.floor, was - (c.min + Math.floor(this.rand() * (c.max - c.min + 1))));
      if (was >= th && (gap === c.graceDays + 1 || n.bond < th)) drifting.push({ vid: v.id, name: v.name, lost: n.bond < th });
    }
    if (drifting.length) this.emit('friendDecay', { ...(drifting.find(d => d.lost) || drifting[0]), count: drifting.length });
  }
  jobSchedule(p) {
    const w = this.data.balance.work, J = p?.job ? this.data.people.jobs[p.job.id] : null;
    const start = J?.start ?? w.start, end = J?.end ?? w.end;
    const dur = ((end - start) + 1440) % 1440 || 420;
    const leave = w.leave ?? 60, wait = w.carpoolWait ?? 60;
    return { start, end, dur, carStart: (start - leave + 1440) % 1440, wait };
  }
  jobRank(jobId, level = 1) { const r = this.data.people.jobs[jobId]?.ranks || []; return r[clamp(Math.floor(level) - 1, 0, r.length - 1)] || null; }
  jobPay(jobId, level = 1) { return this.jobRank(jobId, level)?.pay ?? 0; }
  carTier(level = 1) { return Math.max(0, (this.data.balance.work.carRanks || [1]).filter(r => level >= r).length - 1); }
  carpoolName(p) { return p?.job ? this.data.people.jobs[p.job.id]?.cars?.[this.carTier(p.job.level)] || 'รถรับส่ง' : ''; }
  // What one full shift takes from each need, at this rank and pace.
  shiftDrain(p, toneId = p?.workTone) {
    const w = this.data.balance.work, base = this.data.people.jobs[p?.job?.id]?.drain; if (!base) return null;
    const mult = (1 + w.drainStep * (p.job.level - 1)) * (w.tones[toneId]?.drain ?? 1);
    return Object.fromEntries(Object.entries(base).map(([k, v]) => [k, Math.min(w.drainCap, v * mult)]));
  }
  // Careers in Classic run all week like the 2000 original; Cozy keeps the weekend free. School always keeps its weekend.
  jobWorkday(day = this.s.day) { const w = this.data.balance.work; return !((this.s.cozyMode ? w.daysOff : w.classicDaysOff) || []).includes(day % 7); }
  worksToday(p) { const d = this.s.day; return Boolean(p?.job && (p.job.from ?? 1) <= d && this.jobWorkday() && p.offDay !== d && !onLeave(p)); }
  carpoolActive(p) {
    if (!this.worksToday(p) || p.away || p.attendedDay === this.s.day || (p.paidDayOff && p.paidDayOff <= this.s.day)) return false;
    const sc = this.jobSchedule(p);
    return inWindow(this.s.min, sc.carStart, sc.wait);
  }
  carpoolLeftMin(p) {
    const sc = this.jobSchedule(p);
    const elapsed = (this.s.min - sc.carStart + 1440) % 1440;
    return Math.max(0, Math.ceil(sc.wait - elapsed));
  }
  // Nobody is up and about, and nothing needs the player: time may run faster.
  quietHouse() {
    const s = this.s;
    if (!s.people.length || insideGuests(s).some(g => g.cur?.action !== 'sleep') || s.objects.some(o => o.fire || o.baby?.crying) || s.npcs.some(n => !['maid', 'gardener', 'repairman'].includes(n.role))) return false;
    return s.people.every(p => p.away || (!p.inCrisis && p.cur?.action === 'sleep' && p.cur.phase === 'do' && !p.queue.length && !this.carpoolActive(p) && !this.schoolBusActive(p)));
  }
  billStage() {
    const b = this.s.bills; if (!b || b.amount <= 0) return null;
    return b.daysLeft >= 3 ? 'white' : b.daysLeft === 2 ? 'yellow' : 'red';
  }
  payBills() {
    const b = this.s.bills;
    if (!b || b.amount <= 0) return { ok: false, reason: 'ไม่มีบิลค้างจ่าย' };
    if (this.repoLock) return { ok: false, reason: this.repoLock };
    if (this.s.money < b.amount) return { ok: false, reason: 'เงินไม่พอจ่ายบิล' };
    const amount = b.amount;
    this.s.money -= amount; this.s.bills = b.next ? { amount: b.next, daysLeft: this.data.balance.bills.graceDays ?? 3 } : null;
    this.emit('billPaid', { amount });
    return { ok: true, amount };
  }
  // The day the red letter runs out: the debt waits for the repo man, and can still be paid before he comes in.
  runRepo() {
    const b = this.s.bills; if (!b || b.amount <= 0 || b.late) return;
    b.late = true; b.daysLeft = 0;
    this.emit('repoDue', { amount: b.amount });
  }
  promoReq(p) {
    if (!p?.job) return null;
    const w = this.data.balance.work, J = this.data.people.jobs[p.job.id];
    if (!J || p.job.level >= w.maxLevel) return null;
    const next = J.ranks[p.job.level];
    const skills = J.skills.map((id, i) => ({ id, now: Math.floor(p.skills[id] || 0), need: next.skills[i] || 0 }));
    const friendsNow = this.familyFriends(), moodMin = p.job.level >= w.highRank ? w.promoMoodHigh : w.promoMood, moodNow = Math.round(p.boardMood ?? this.mood(p));
    const missing = [...skills.filter(x => x.now < x.need).map(x => ({ kind: 'skill', id: x.id, need: x.need })), ...(friendsNow < next.friends ? [{ kind: 'friends', need: next.friends }] : []), ...(moodNow < moodMin ? [{ kind: 'mood', need: moodMin }] : [])];
    return { skills, friends: next.friends, friendsNow, moodMin, moodNow, title: next.title, pay: next.pay, bonus: next.bonus, missing, ok: !missing.length };
  }
  hasRewardItem(type) { return this.s.objects.some(o => o.type === type && !o.broken && !o.fire); }
  isRewardUnlocked(def) {
    if (!def) return false;
    if (def.limitedId) return (this.s.petShow?.limitedItems || []).includes(def.limitedId);
    if (def.petShowReward) return (this.s.petShow?.trophies || []).length > 0;
    if (def.rewardGoals) return hasReward(this, def.rewardGoals);
    if (def.rewardGoal) return hasReward(this, def.rewardGoal);
    return true;
  }
  isFreeReward(type) {
    const t = this.data.catalog.items[type];
    return Boolean(t && (t.rewardGoal || t.rewardGoals || t.petShowReward || t.limitedId) && this.isRewardUnlocked(t) && !this.s.objects.some(o => o.type === type));
  }
  addPerformance(p, n) { const m = this.data.balance.work.promote, mult = n > 0 && this.hasRewardItem('career_trophy_case') ? 1.12 : 1; p.job.xp = Math.round(clamp(p.job.xp + n * mult, -m, m)); }
  promote(p) {
    const w = this.data.balance.work; if (!p.job || p.job.level >= w.maxLevel) return false;
    const car = this.carTier(p.job.level);
    p.job.level++; p.job.xp = 0; p.job.streak = 0; p.job.top = 0; p.missedWork = 0;
    const r = this.jobRank(p.job.id, p.job.level), newCar = this.carTier(p.job.level) > car ? this.carpoolName(p) : null;
    if (r.bonus) this.earn(r.bonus, 'promotion');
    this.stat('promoted'); p.promotedDay = this.s.day;
    this.emit('promoted', { pid: p.id, level: p.job.level, title: r.title, bonus: r.bonus, pay: r.pay, car: newCar, max: p.job.level >= w.maxLevel });
    return true;
  }
  demote(p, why) {
    if (!p.job) return false;
    if (p.job.level <= 1) { this.fire(p, why); return true; }
    p.job.level--; p.job.streak = 0; p.job.top = 0; p.hopOffer = null; this.addPerformance(p, this.data.balance.work.demotePerf);
    this.emit('demoted', { pid: p.id, level: p.job.level, title: this.jobTitle(p), why });
    return true;
  }
  fire(p, why) {
    const title = this.jobTitle(p);
    p.job = null; p.missedWork = 0; p.workTone = 'normal'; p.hopOffer = null; p.paidDayOff = 0;
    this.emit('workMissed', { pid: p.id, penalty: 'fired', title, why });
  }
  // Head-hunted at the top rank: Classic just moves you, Cozy asks first.
  careerHop(p) {
    const w = this.data.balance.work, id = this.data.people.jobs[p.job?.id]?.hopTo; if (!id || !this.data.people.jobs[id]) return false;
    const [lo, hi] = w.hop.levels, level = lo + Math.floor(this.rand() * (hi - lo + 1));
    if (this.s.cozyMode) { p.hopOffer = { id, level }; this.emit('hopOffer', { pid: p.id, job: id, level }); return true; }
    return this.hopTo(p, id, level);
  }
  hopTo(p, id, level) {
    const jobs = this.data.people.jobs, from = jobs[p.job.id].name, bonus = this.data.balance.work.hop.bonus;
    p.job = newJob(id, level, this.s.day + 1); p.missedWork = 0; p.hopOffer = null;
    this.earn(bonus, 'hop');
    this.emit('careerHop', { pid: p.id, from, to: jobs[id].name, job: id, level, title: this.jobTitle(p), bonus });
    return true;
  }
  answerHop(pid, accept) {
    const p = this.person(pid), o = p?.hopOffer; if (!o || !p.job) return { ok: false, reason: 'ข้อเสนอนี้หมดเวลาแล้ว' };
    if (accept && p.away) return { ok: false, reason: 'รอกลับบ้านก่อนค่อยตอบรับนะ' };
    p.hopOffer = null; if (accept) this.hopTo(p, o.id, o.level);
    return { ok: true };
  }
  sickLeave(p) {
    const w = this.data.balance.work, s = this.s, no = reason => ({ ok: false, reason });
    if (!p?.job) return no('ยังไม่มีงานให้ลา');
    if (p.away) return no('ออกไปทำงานแล้ว');
    if (!this.worksToday(p) || (p.paidDayOff && p.paidDayOff <= s.day)) return no('วันนี้ไม่มีกะอยู่แล้ว');
    const wait = p.sickLeaveDay ? p.sickLeaveDay + w.sick.every - s.day : 0;
    if (wait > 0) return no(`ลาได้อีกครั้งใน ${wait} วัน`);
    if (s.min > this.jobSchedule(p).carStart - w.sick.notice) return no(`ต้องโทรก่อนรถมาอย่างน้อย ${w.sick.notice} นาที`);
    return { ok: true };
  }
  callSick(pid) {
    const p = this.person(pid), r = this.sickLeave(p); if (!r.ok) return r;
    p.sickLeaveDay = p.offDay = this.s.day; p.needs.energy = clamp(p.needs.energy + this.data.balance.work.sick.energy);
    this.emit('sickLeave', { pid: p.id });
    return { ok: true };
  }
  setWorkTone(pid, tone) {
    const p = this.person(pid), tones = this.data.balance.work.tones || {};
    if (!p || !Object.hasOwn(tones, tone)) return { ok: false, reason: 'ไม่พบจังหวะงานนี้' };
    p.workTone = tone; return { ok: true };
  }
  changeJob(pid, jobId, source = null) {
    const p = this.person(pid);
    if (!p || !Object.hasOwn(this.data.people.jobs, jobId)) return { ok: false, reason: 'ไม่พบอาชีพนี้' };
    if (p.age === 'child') return { ok: false, reason: 'สำหรับผู้ใหญ่เท่านั้น (วัยเด็กไปโรงเรียนทุกวันธรรมดา)' };
    if (p.away) return { ok: false, reason: 'ออกไปทำงานอยู่ เปลี่ยนงานหลังกลับบ้านนะ' };
    if (p.job?.id === jobId) return { ok: false, reason: 'ทำอาชีพนี้อยู่แล้ว' };
    if (this.s.classicJobMarket && !this.dailyJobs(p, source).includes(jobId)) {
      const pc = source === 'newspaper' ? false : this.hasComputer();
      return { ok: false, reason: pc ? 'วันนี้ตำแหน่งนี้ไม่เปิดรับในตลาดงาน' : 'หนังสือพิมพ์วันนี้ไม่มีตำแหน่งนี้ (ซื้อคอมพิวเตอร์เพื่อดูวันละ 3 งาน)' };
    }
    // the old job ends now and the first shift is tomorrow, so two cars never honk on the same day
    if (p.cur?.action === 'work') this.stop(p);
    p.queue = p.queue.filter(q => q.action !== 'work');
    p.job = newJob(jobId, 1, this.s.day + 1); p.missedWork = 0; p.workTone = 'normal'; p.hopOffer = null; p.paidDayOff = 0;
    this.emit('jobChanged', { pid: p.id, job: jobId, title: this.jobTitle(p) });
    return { ok: true };
  }
  quitJob(pid) {
    const p = this.person(pid);
    if (!p || !p.job) return { ok: false, reason: 'ยังไม่มีงานให้ลาออก' };
    if (p.away) return { ok: false, reason: 'ออกไปทำงานอยู่ กลับบ้านก่อนค่อยลาออกนะ' };
    const jobId = p.job.id, title = this.jobTitle(p), level = p.job.level;
    if (p.cur?.action === 'work') this.stop(p);
    p.queue = p.queue.filter(q => q.action !== 'work');
    p.job = null; p.missedWork = 0; p.workTone = 'normal'; p.hopOffer = null; p.paidDayOff = 0; p.quitDay = this.s.day;
    this.emit('jobQuit', { pid: p.id, job: jobId, title, level });
    return { ok: true, job: jobId, title, level };
  }
  inviteVisitor(vid) {
    const list = this.data.people.visitors || [], idx = list.findIndex(v => v.id === vid);
    if (idx < 0) return { ok: false, reason: 'ไม่พบเพื่อนบ้าน' };
    if (this.s.neighbors?.[vid]?.married) return { ok: false, reason: 'ย้ายมาอยู่บ้านเดียวกันแล้ว' };
    const why = canInvite(this, list[idx]); if (why) return { ok: false, reason: why };
    if (turnsDown(this, list[idx])) return { ok: false, reason: `${list[idx].name}: คราวก่อนหิวแทบแย่ วันนี้ขอผ่านก่อนนะ` };
    if (!invite(this, list[idx])) return { ok: false, reason: 'หน้าบ้านคนเยอะแล้ว รอสักครู่นะ' };
    return { ok: true };
  }
  inviteCustomVisitor(tpl) {
    if (!tpl?.id || !tpl?.name) return { ok: false, reason: 'ไม่พบข้อมูลสมาชิกบ้านนี้' };
    this.s.neighbors[tpl.id] ??= { bond: 25, visited: 0, married: false, lastContactDay: this.s.day, tags: [] };
    const why = canInvite(this, tpl); if (why) return { ok: false, reason: why };
    if (!invite(this, tpl)) return { ok: false, reason: 'หน้าบ้านคนเยอะแล้ว รอสักครู่นะ' };
    return { ok: true };
  }
  workday(day = this.s.day) { return !this.data.balance.work.daysOff.includes(day % 7); }
  stat(k, n = 1) { this.s.stats[k] = (this.s.stats[k] || 0) + n; }
  earn(n, why) { this.s.money += Math.round(n); this.emit('money', { amount: Math.round(n), why }); }
  // ---- wardrobe ----
  clothKey(slot, index) { const id = this.data.people.looks[slot]?.[index]; return id !== undefined ? `${slot}:${id}` : null; }
  clothRewardLock(slot, index) { const k = this.clothKey(slot, index); return k ? (this.data.people.wardrobe?.rewardLocks?.[k] || null) : null; }
  clothPrice(slot, index) { const k = this.clothKey(slot, index); return k ? (this.data.people.wardrobe?.prices?.[k] || 0) : 0; }
  ownsCloth(slot, index) {
    const lock = this.clothRewardLock(slot, index);
    if (lock) return hasReward(this, lock);
    const p = this.clothPrice(slot, index); return p === 0 || (this.s.wardrobe || []).includes(this.clothKey(slot, index));
  }
  ownsPartySwim() {
    const lock = this.data.people.wardrobe?.rewardLocks?.['swim:party'];
    return !lock || hasReward(this, lock);
  }
  buyCloth(slot, index) {
    const k = this.clothKey(slot, index), price = this.clothPrice(slot, index);
    if (!k) return { ok: false, reason: 'ไม่พบชิ้นนี้' };
    if (this.clothRewardLock(slot, index) && !this.ownsCloth(slot, index)) return { ok: false, reason: 'ปลดล็อกจากเป้าหมายชีวิตเท่านั้น' };
    if (this.ownsCloth(slot, index)) return { ok: true, price: 0 };
    if (this.s.money < price) return { ok: false, reason: 'เงินไม่พอ' };
    this.s.money -= price; this.s.wardrobe.push(k);
    this.emit('boughtCloth', { key: k, price });
    return { ok: true, price };
  }
  wearSlot(pid, slot, silent = false) {
    const p = this.person(pid), mapped = slot === 'work' ? 'party' : slot;
    if (!p || !p.outfits?.[mapped]) return false;
    p.outfitSlot = mapped;
    for (const k of OUTFIT_KEYS) if (p.outfits[mapped][k] !== undefined) p.look[k] = p.outfits[mapped][k];
    if (mapped === 'swim') {
      const rawSt = Number.isInteger(p.outfits.swim.swimStyle) ? p.outfits.swim.swimStyle : (p.outfits.swim.partySwim ? 1 : 0);
      const safeSt = this.ownsCloth('swimStyle', rawSt) ? rawSt : 0;
      p.outfits.swim.swimStyle = safeSt;
      p.outfits.swim.partySwim = safeSt === 1;
      p.look.swimStyle = safeSt;
      p.look.partySwim = safeSt === 1;
    } else delete p.look.partySwim;
    if (!silent) { this.stat('dressed'); this.emit('dressed', { pid, slot: mapped }); }
    return true;
  }
  applyLook(pid, nextLook, slot) {
    const p = this.person(pid), L = this.data.people.looks;
    if (!p || !nextLook) return { ok: false, reason: 'ไม่พบตัวละคร' };
    const mapped = slot === 'work' ? 'party' : slot;
    const targetSlot = mapped && p.outfits?.[mapped] ? mapped : (p.outfitSlot || 'everyday');
    const clean = { ...p.look };
    for (const k of Object.keys(L)) {
      if (k === 'swimStyle' && targetSlot !== 'swim') continue;
      if (Number.isInteger(nextLook[k]) && L[k][nextLook[k]] !== undefined) {
        if (!this.ownsCloth(k, nextLook[k])) return { ok: false, reason: 'ยังไม่ได้ซื้อหรือปลดล็อกชิ้นนี้' };
        clean[k] = nextLook[k];
      }
    }
    p.look = clean; p.outfitSlot = targetSlot; p.outfits[targetSlot] = pickOutfit(clean);
    if (targetSlot === 'swim') {
      let sw = Number.isInteger(clean.swimStyle) ? clean.swimStyle : (p.outfits.swim?.swimStyle ?? 0);
      if (nextLook.swimStyle === undefined && nextLook.partySwim !== undefined) {
        sw = (nextLook.partySwim && this.ownsPartySwim()) ? 1 : (sw === 1 ? 0 : sw);
      }
      if (!this.ownsCloth('swimStyle', sw)) sw = 0;
      p.outfits.swim.swimStyle = sw;
      p.outfits.swim.partySwim = sw === 1;
      p.look.swimStyle = sw;
      p.look.partySwim = sw === 1;
    } else {
      delete p.look.partySwim;
    }
    this.stat('dressed'); this.emit('dressed', { pid, slot: targetSlot });
    return { ok: true };
  }
  planWardrobePurchase(look, outfits, activeSlot, mirrorOnly = false) {
    const seen = new Set(), items = [], locked = [];
    let cost = 0;
    const labels = this.data.people.wardrobe?.labels || {};
    const check = (k, i) => {
      if (!Number.isInteger(i)) return;
      const key = this.clothKey(k, i);
      if (!key || seen.has(key)) return;
      seen.add(key);
      if (this.ownsCloth(k, i)) return;
      const name = labels[k]?.[i] || key;
      if (this.clothRewardLock(k, i)) { locked.push({ k, i, key, name }); return; }
      const price = this.clothPrice(k, i);
      if (price > 0) { items.push({ k, i, key, price, name }); cost += price; }
    };
    if (look) {
      check('hair', look.hair);
      check('hat', look.hat);
    }
    if (!mirrorOnly) {
      const slots = ['everyday', 'sleep', 'swim', 'party'];
      for (const sid of slots) {
        const src = sid === activeSlot ? look : outfits?.[sid];
        if (!src) continue;
        for (const k of ['hat', 'top', 'bottom', 'shoes']) check(k, src[k]);
        if (sid === 'swim') {
          const sw = Number.isInteger(src.swimStyle) ? src.swimStyle : (src.partySwim ? 1 : 0);
          check('swimStyle', sw);
        }
      }
    }
    return { items, locked, cost, canAfford: cost <= this.s.money };
  }
  commitWardrobe(pid, look, outfits, activeSlot, mirrorOnly = false) {
    const p = this.person(pid);
    if (!p || !look) return { ok: false, reason: 'ไม่พบตัวละคร' };
    const bill = this.planWardrobePurchase(look, outfits, activeSlot, mirrorOnly);
    if (bill.locked.length) {
      return { ok: false, reason: `มีชิ้นรางวัลที่ยังไม่ปลดล็อก (${bill.locked[0].name})`, locked: bill.locked, cost: bill.cost };
    }
    if (!bill.canAfford) {
      return { ok: false, reason: `เงินไม่พอ (ต้องใช้ ${bill.cost} บ.)`, cost: bill.cost };
    }
    for (const it of bill.items) {
      const r = this.buyCloth(it.k, it.i);
      if (!r.ok) return r;
    }
    if (!mirrorOnly && outfits) {
      const merged = structuredClone(outfits);
      const slotKey = activeSlot === 'work' ? 'party' : (activeSlot || p.outfitSlot || 'everyday');
      if (merged[slotKey]) {
        for (const k of OUTFIT_KEYS) if (Number.isInteger(look[k])) merged[slotKey][k] = look[k];
        if (slotKey === 'swim') {
          const sw = Number.isInteger(look.swimStyle) ? look.swimStyle : (look.partySwim ? 1 : 0);
          merged.swim.swimStyle = sw;
          merged.swim.partySwim = sw === 1;
        }
      }
      p.outfits = merged;
    }
    const r = this.applyLook(pid, look, mirrorOnly ? p.outfitSlot : activeSlot);
    if (!r.ok) return r;
    return { ok: true, cost: bill.cost, bought: bill.items.length };
  }
  // ---- the house & sandbox build mode ----
  lotSpec(lotId = this.s?.lotId) { return this.s?._communitySpec || lotSpec(this.data, lotId); }
  rebuild() {
    const h = this.lotSpec(), lot = this.s.lot || defaultLot(this.data, false, this.s.rooms, this.s.doors);
    lot.upper ??= emptyUpper();
    lot.upper.walls ??= []; lot.upper.openings ??= {}; lot.upper.floors ??= {}; lot.upper.wallPaint ??= {}; lot.upper.wallExtPaint ??= {}; lot.upper.railings ??= [];
    this.s.lot = lot;
    const wSet = new Set(lot.walls || []), wSet2 = new Set(lot.upper.walls || []), rSet2 = new Set(lot.upper.railings || []);
    this.wallSet = wSet; this.wallSet2 = wSet2; this.railSet2 = rSet2;
    const solidWalls = [];
    for (const k of wSet) {
      const op = lot.openings?.[k];
      if (op === 'door' || op === 'archway') continue;
      const e = parseEdge(k);
      if (e) solidWalls.push({ dir: e.dir, x: e.x, y: e.y, len: 1, fl: 0 });
    }
    for (const k of wSet2) {
      const op = lot.upper.openings?.[k];
      if (op === 'door' || op === 'archway') continue;
      const e = parseEdge(k);
      if (e) solidWalls.push({ dir: e.dir, x: e.x, y: e.y, len: 1, fl: 1 });
    }
    for (const k of rSet2) {
      const e = parseEdge(k);
      if (e) solidWalls.push({ dir: e.dir, x: e.x, y: e.y, len: 1, fl: 1 });
    }
    const g = new IsoGrid(h.cols, h.rows, solidWalls, 2);
    const pSet = new Set(lot.pool || []);
    this.poolSet = pSet;
    for (const pk of pSet) {
      const m = /^(\d+),(\d+)$/.exec(pk);
      if (m && g.inside(+m[1], +m[2], 0)) g.solid[g.k(+m[1], +m[2], 0)] = 1;
    }
    // Upper floor: cells without 2F floor tiles are solid (non-walkable void)
    for (let y = 0; y < h.rows; y++) for (let x = 0; x < h.cols; x++) {
      if (!lot.upper.floors[`${x},${y}`]) g.solid[g.k(x, y, 1)] = 1;
    }
    const stairwells = this.stairwellSet();
    for (const sk of stairwells) {
      const [sx, sy] = sk.split(',').map(Number);
      if (g.inside(sx, sy, 1)) g.solid[g.k(sx, sy, 1)] = 1;
    }
    for (const o of this.s.objects) {
      if (this.item(o).flat || this.item(o).walkable) continue;
      const ofl = o.fl === 1 ? 1 : 0;
      for (const [x, y] of this.cells(o)) if (g.inside(x, y, ofl)) g.solid[g.k(x, y, ofl)] = 1;
    }
    // Stair portals connecting fl:0 entry <-> fl:1 landing
    for (const o of this.stairsList()) {
      const sg = stairGeo(o.x, o.y, o.rot);
      const [ex, ey] = sg.entry, [fx, fy] = sg.foot, [hx, hy] = sg.head, [lx, ly] = sg.landing;
      if (!g.inside(ex, ey, 0) || !g.inside(lx, ly, 1)) continue;
      if (g.solid[g.k(ex, ey, 0)] || g.solid[g.k(lx, ly, 1)]) continue;
      if (!g.open(fx, fy, ex, ey, 0) || !g.open(hx, hy, lx, ly, 1)) continue;
      g.addPortal(ex, ey, 0, lx, ly, 1, 3, o.id);
    }
    this.grid = g;
    // Automatic Indoor Detection for floor 0 and floor 1
    const calcIndoor = (wallS) => {
      const outdoor = new Uint8Array(h.cols * h.rows), q = [];
      for (let x = 0; x < h.cols; x++) { const k = g.k(x, h.rows - 1, 0); outdoor[k] = 1; q.push(k); }
      for (let i = 0; i < q.length; i++) {
        const [cx, cy] = g.xy(q[i]);
        for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
          const nx = cx + dx, ny = cy + dy;
          if (!g.inside(nx, ny, 0)) continue;
          const nk = g.k(nx, ny, 0);
          if (outdoor[nk]) continue;
          const ek = cx === nx ? edgeKey('h', cx, Math.max(cy, ny)) : edgeKey('v', Math.max(cx, nx), cy);
          if (wallS.has(ek)) continue;
          outdoor[nk] = 1; q.push(nk);
        }
      }
      const mask = new Uint8Array(h.cols * h.rows);
      for (let i = 0; i < mask.length; i++) mask[i] = outdoor[i] ? 0 : 1;
      return mask;
    };
    this.indoorMask = calcIndoor(wSet);
    this.indoorMask2 = calcIndoor(wSet2);
  }
  directSupport1F(x, y) {
    const h = this.lotSpec();
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= h.cols || y >= h.rows - 1) return false;
    if (this.isPool(x, y)) return false;
    return this.indoor(x, y, 0) || Boolean(this.s.lot?.floors?.[`${x},${y}`]);
  }
  canSupportUpper(x, y) {
    const h = this.lotSpec();
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= h.cols || y >= h.rows - 1) return false;
    if (this.isPool(x, y)) return false;
    if (this.s.objects.some(o => (o.fl || 0) === 0 && o.type === 'tree' && this.cells(o).some(c => c[0] === x && c[1] === y))) return false;
    if (this.directSupport1F(x, y)) return true;
    // Allow 1-tile balcony overhang from any directly supported 1F cell
    return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => this.directSupport1F(x + dx, y + dy));
  }
  buildableEdge(dir, x, y, fl = 0) {
    const h = this.lotSpec();
    if (!Number.isInteger(x) || !Number.isInteger(y)) return false;
    const inBounds = dir === 'h'
      ? (x >= 0 && x < h.cols && y >= 0 && y <= h.rows - 2)
      : (dir === 'v' && x >= 0 && x <= h.cols && y >= 0 && y <= h.rows - 2);
    if (!inBounds) return false;
    if (fl === 1) {
      const uf = this.lotLayer(1).floors || {};
      const adj = dir === 'h' ? [[x, y], [x, y - 1]] : [[x, y], [x - 1, y]];
      return adj.some(([cx, cy]) => Boolean(uf[`${cx},${cy}`]));
    }
    return true;
  }
  edgeSplitsObject(dir, x, y, fl = 0) {
    for (const o of this.s.objects) {
      if ((o.fl || 0) !== fl || this.item(o).flat || this.item(o).walkable) continue;
      const [w, d] = this.size(o);
      if (dir === 'h' && y > o.y && y < o.y + d && x >= o.x && x < o.x + w) return true;
      if (dir === 'v' && x > o.x && x < o.x + w && y >= o.y && y < o.y + d) return true;
    }
    return false;
  }
  buildWall(dir, x, y, paintId = null, fl = 0) {
    const f = fl === 1 ? 1 : 0;
    if (!this.buildableEdge(dir, x, y, f)) return { ok: false, reason: f === 1 ? 'ต้องปูพื้นชั้น 2 ติดกับแนวผนังก่อน' : 'อยู่นอกเขตสร้างบ้าน (เว้นทางเท้าหน้าบ้าน)' };
    const k = edgeKey(dir, x, y), wSet = this.wallSetOf(f), layer = this.lotLayer(f);
    if (wSet.has(k)) return { ok: false, reason: 'มีผนังตรงนี้อยู่แล้ว' };
    if (this.edgeSplitsObject(dir, x, y, f)) return { ok: false, reason: 'ติดเฟอร์นิเจอร์ที่วางอยู่' };
    const cost = this.data.balance.build?.wall ?? 35;
    if (this.s.money < cost) return { ok: false, reason: `เงินไม่พอ (ต้องใช้ ${cost} บ.)` };
    this.s.money -= cost;
    layer.walls.push(k);
    if (f === 1 && layer.railings?.includes(k)) layer.railings = layer.railings.filter(r => r !== k);
    if (paintId) layer.wallPaint[k] = paintId;
    this.settle();
    this.emit('wallBuilt', { dir, x, y, fl: f, cost });
    return { ok: true, key: k, cost };
  }
  removeWall(dir, x, y, fl = 0) {
    const f = fl === 1 ? 1 : 0, k = edgeKey(dir, x, y), wSet = this.wallSetOf(f), layer = this.lotLayer(f);
    if (!wSet.has(k)) return { ok: false, reason: 'ไม่มีผนังตรงนี้' };
    const cfg = this.data.balance.build || {};
    let refund = cfg.wallRefund ?? 25;
    const op = layer.openings?.[k];
    if (op === 'door') refund += Math.round((cfg.door ?? 90) * 0.7);
    else if (op === 'archway') refund += Math.round((cfg.archway ?? 70) * 0.7);
    else if (op === 'window') refund += Math.round((cfg.window ?? 65) * 0.7);
    layer.walls = layer.walls.filter(w => w !== k);
    delete layer.openings[k];
    delete layer.wallPaint[k];
    if (layer.wallExtPaint) delete layer.wallExtPaint[k];
    this.rebuild();
    const wallMountTypes = new Set(['poster', 'painting_water', 'painting_oil', 'wall_lamp', 'mirror', 'alarm', 'smoke_alarm', 'honor_certificate', 'secret_plaque']);
    const adjCells = dir === 'h' ? [[x, y], [x, y - 1]] : [[x, y], [x - 1, y]];
    const wAfter = this.wallSetOf(f);
    const hasAnyWall = (cx, cy) => [edgeKey('h', cx, cy), edgeKey('h', cx, cy + 1), edgeKey('v', cx, cy), edgeKey('v', cx + 1, cy)].some(ek => wAfter.has(ek));
    const removedObjs = [];
    for (const o of this.s.objects) {
      if ((o.fl || 0) !== f || !wallMountTypes.has(o.type)) continue;
      if (!adjCells.some(([cx, cy]) => o.x === cx && o.y === cy)) continue;
      if (!hasAnyWall(o.x, o.y)) removedObjs.push(o);
    }
    if (removedObjs.length) {
      const remIds = new Set(removedObjs.map(o => o.id));
      for (const o of removedObjs) refund += this.sellPrice(o);
      this.s.objects = this.s.objects.filter(o => !remIds.has(o.id));
      for (const p of this.s.people) { if (remIds.has(p.cur?.obj)) this.stop(p); p.queue = p.queue.filter(q => !remIds.has(q.obj)); }
    }
    this.s.money += refund;
    this.settle();
    this.emit('wallRemoved', { dir, x, y, fl: f, refund, removedItems: removedObjs.length });
    return { ok: true, key: k, refund, removedItems: removedObjs.length };
  }
  buildRoom(x1, y1, x2, y2, paintId = null, fl = 0) {
    const h = this.lotSpec(), f = fl === 1 ? 1 : 0, layer = this.lotLayer(f), wSet = this.wallSetOf(f);
    const ax = clamp(Math.min(x1, x2), 0, h.cols - 1), bx = clamp(Math.max(x1, x2), 0, h.cols - 1);
    const ay = clamp(Math.min(y1, y2), 0, h.rows - 2), by = clamp(Math.max(y1, y2), 0, h.rows - 2);
    const newFloors = [];
    if (f === 1) {
      const sw = this.stairwellSet();
      for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) {
        const ck = `${x},${y}`;
        if (sw.has(ck)) continue;
        if (!layer.floors[ck]) {
          if (!this.canSupportUpper(x, y)) return { ok: false, reason: 'พื้นชั้น 2 ต้องมีห้องหรือผนังชั้น 1 รองรับด้านล่าง' };
          newFloors.push(ck);
        }
      }
    }
    const edges = [];
    for (let x = ax; x <= bx; x++) { edges.push(['h', x, ay]); if (by + 1 <= h.rows - 2) edges.push(['h', x, by + 1]); }
    for (let y = ay; y <= by; y++) { edges.push(['v', ax, y]); if (bx + 1 <= h.cols) edges.push(['v', bx + 1, y]); }
    const todo = edges.filter(([d, x, y]) => (f === 1 || this.buildableEdge(d, x, y, 0)) && !wSet.has(edgeKey(d, x, y)) && !this.edgeSplitsObject(d, x, y, f));
    if (!todo.length && !newFloors.length) return { ok: false, reason: 'ไม่มีขอบผนังใหม่ให้สร้างในกรอบนี้' };
    const unit = this.data.balance.build?.wall ?? 35, floorUnit = this.data.balance.build?.floor2 ?? 15;
    const total = todo.length * unit + newFloors.length * floorUnit;
    if (this.s.money < total) return { ok: false, reason: `เงินไม่พอ (ต้องใช้ ${total} บ.)` };
    this.s.money -= total;
    for (const ck of newFloors) layer.floors[ck] = 'oak';
    for (const [d, x, y] of todo) {
      const k = edgeKey(d, x, y);
      layer.walls.push(k);
      if (f === 1 && layer.railings?.includes(k)) layer.railings = layer.railings.filter(r => r !== k);
      if (paintId) layer.wallPaint[k] = paintId;
    }
    this.settle();
    this.emit('roomBuilt', { built: todo.length, fl: f, cost: total });
    return { ok: true, built: todo.length, cost: total };
  }
  setOpening(dir, x, y, kind, fl = 0) {
    const f = fl === 1 ? 1 : 0, k = edgeKey(dir, x, y), wSet = this.wallSetOf(f), layer = this.lotLayer(f);
    if (!wSet.has(k)) return { ok: false, reason: 'ต้องมีผนังก่อนถึงจะติดประตูหรือหน้าต่างได้' };
    const cur = layer.openings?.[k] || null;
    if (kind === cur) return { ok: false, reason: 'ติดแบบนี้อยู่แล้ว' };
    const cfg = this.data.balance.build || {};
    if (!kind) {
      const refund = Math.round((cfg[cur] ?? 65) * 0.7);
      delete layer.openings[k];
      this.s.money += refund;
      this.settle();
      this.emit('openingChanged', { key: k, kind: null, fl: f, refund });
      return { ok: true, key: k, kind: null, refund };
    }
    if (!OPENING_KINDS.has(kind)) return { ok: false, reason: 'ชนิดช่องเปิดไม่ถูกต้อง' };
    const cost = cfg[kind] ?? 70;
    if (this.s.money < cost) return { ok: false, reason: `เงินไม่พอ (ต้องใช้ ${cost} บ.)` };
    this.s.money -= cost;
    layer.openings[k] = kind;
    this.settle();
    this.emit('openingChanged', { key: k, kind, fl: f, cost });
    return { ok: true, key: k, kind, cost };
  }
  roomCellsAt(x, y, fl = 0) {
    const g = this.grid, f = fl === 1 ? 1 : 0, wSet = this.wallSetOf(f);
    if (!g || !g.inside(x, y)) return [];
    const seen = new Uint8Array(g.cols * g.rows), q = [g.k(x, y, 0)], out = [[x, y]];
    seen[q[0]] = 1;
    const isIn = this.indoor(x, y, f);
    for (let i = 0; i < q.length; i++) {
      const [cx, cy] = g.xy(q[i]);
      for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy;
        if (!g.inside(nx, ny) || ny >= g.rows - 1) continue;
        const nk = g.k(nx, ny, 0);
        if (seen[nk] || this.indoor(nx, ny, f) !== isIn) continue;
        const ek = cx === nx ? edgeKey('h', cx, Math.max(cy, ny)) : edgeKey('v', Math.max(cx, nx), cy);
        if (wSet.has(ek)) continue;
        seen[nk] = 1; q.push(nk); out.push([nx, ny]);
      }
    }
    return out;
  }
  paintFloor(x, y, styleId, fillRoom = false, fl = 0) {
    const sp = this.lotSpec(), h = this.data.home, f = fl === 1 ? 1 : 0, layer = this.lotLayer(f);
    if (x < 0 || y < 0 || x >= sp.cols || y >= sp.rows - 1) return { ok: false, reason: 'ปูพื้นได้เฉพาะในเขตที่ดิน (เว้นทางเท้า)' };
    const fList = h.roomStyles?.floors || [];
    if (styleId && !fList.some(st => st.id === styleId)) return { ok: false, reason: 'ไม่พบลายพื้นนี้' };
    const cells = (fillRoom && (f === 0 || this.indoor(x, y, 1))) ? this.roomCellsAt(x, y, f) : [[x, y]];
    if (f === 1) {
      const sw = this.stairwellSet();
      if (styleId) {
        for (const [cx, cy] of cells) {
          if (sw.has(`${cx},${cy}`)) return { ok: false, reason: 'ช่องนี้เป็นช่องเจาะบันได ปูพื้นทับไม่ได้' };
          if (!this.canSupportUpper(cx, cy)) return { ok: false, reason: 'พื้นชั้น 2 ต้องมีห้องหรือผนังชั้น 1 รองรับด้านล่าง' };
        }
      } else {
        // Removing 2F floor slab
        for (const [cx, cy] of cells) {
          if (!layer.floors[`${cx},${cy}`]) continue;
          if (this.s.objects.some(o => o.fl === 1 && this.cells(o).some(c => c[0] === cx && c[1] === cy))) return { ok: false, reason: 'มีเฟอร์นิเจอร์วางอยู่บนพื้นช่องนี้' };
          if ([...this.s.people, ...this.s.guests, ...(this.s.npcs || [])].some(p => !p.away && (p.fl || 0) === 1 && Math.round(p.x) === cx && Math.round(p.y) === cy)) return { ok: false, reason: 'มีคนยืนอยู่บนพื้นช่องนี้' };
          if (this.stairsList().some(st => { const sg = stairGeo(st.x, st.y, st.rot); return sg.landing[0] === cx && sg.landing[1] === cy; })) return { ok: false, reason: 'เป็นชานพักหัวบันได ลบพื้นช่องนี้ไม่ได้' };
        }
      }
    }
    const todo = cells.filter(([cx, cy]) => (layer.floors[`${cx},${cy}`] || '') !== (styleId || ''));
    if (!todo.length) return { ok: false, reason: styleId ? 'ใช้ลายพื้นนี้อยู่แล้ว' : 'ไม่มีพื้นชั้น 2 ตรงนี้' };
    const unit = styleId ? (f === 1 ? (this.data.balance.build?.floor2 ?? 15) : (this.data.balance.build?.floor ?? 15)) : 0, cost = todo.length * unit;
    if (this.s.money < cost) return { ok: false, reason: `เงินไม่พอ (ต้องใช้ ${cost} บ.)` };
    this.s.money -= cost;
    for (const [cx, cy] of todo) {
      if (styleId) layer.floors[`${cx},${cy}`] = styleId;
      else delete layer.floors[`${cx},${cy}`];
    }
    if (f === 1) this.settle();
    this.emit('floorPainted', { count: todo.length, styleId, fl: f, cost });
    return { ok: true, count: todo.length, cost };
  }
  buildRailing(dir, x, y) {
    if (!this.buildableEdge(dir, x, y, 1)) return { ok: false, reason: 'วางราวกันตกได้เฉพาะขอบพื้นชั้น 2' };
    const k = edgeKey(dir, x, y), layer = this.lotLayer(1);
    if (this.wallSetOf(1).has(k)) return { ok: false, reason: 'มีผนังตรงนี้อยู่แล้ว' };
    if ((layer.railings || []).includes(k)) return { ok: false, reason: 'มีราวกันตกตรงนี้อยู่แล้ว' };
    const cost = this.data.balance.build?.railing ?? 25;
    if (this.s.money < cost) return { ok: false, reason: `เงินไม่พอ (ต้องใช้ ${cost} บ.)` };
    this.s.money -= cost;
    layer.railings.push(k);
    this.settle();
    this.emit('railingBuilt', { dir, x, y, cost });
    return { ok: true, key: k, cost };
  }
  removeRailing(dir, x, y) {
    const k = edgeKey(dir, x, y), layer = this.lotLayer(1);
    if (!(layer.railings || []).includes(k)) return { ok: false, reason: 'ไม่มีราวกันตกตรงนี้' };
    const refund = this.data.balance.build?.railingRefund ?? 15;
    layer.railings = layer.railings.filter(r => r !== k);
    this.s.money += refund;
    this.settle();
    this.emit('railingRemoved', { dir, x, y, refund });
    return { ok: true, key: k, refund };
  }
  paintWall(dir, x, y, styleId, fillRoom = false, fl = 0) {
    const h = this.data.home, f = fl === 1 ? 1 : 0, wSet = this.wallSetOf(f), layer = this.lotLayer(f);
    const wList = h.roomStyles?.walls || [], wDef = wList.find(w => w.id === styleId);
    if (!wDef) return { ok: false, reason: 'ไม่พบลายวอลเปเปอร์นี้' };
    if (!this.isRewardUnlocked(wDef)) return { ok: false, reason: 'ปลดล็อกจากเป้าหมายชีวิตก่อนนะ' };
    const k0 = edgeKey(dir, x, y);
    if (!wSet.has(k0)) return { ok: false, reason: 'แตะตรงเส้นผนังเพื่อทาวอลเปเปอร์' };
    let keys = [k0];
    if (fillRoom) {
      const seedCell = dir === 'h'
        ? (this.indoor(x, y, f) ? [x, y] : this.indoor(x, y - 1, f) ? [x, y - 1] : [x, y])
        : (this.indoor(x, y, f) ? [x, y] : this.indoor(x - 1, y, f) ? [x - 1, y] : [x, y]);
      const cells = this.roomCellsAt(seedCell[0], seedCell[1], f);
      const s = new Set([k0]);
      for (const [cx, cy] of cells) {
        for (const ek of [edgeKey('h', cx, cy), edgeKey('h', cx, cy + 1), edgeKey('v', cx, cy), edgeKey('v', cx + 1, cy)]) {
          if (wSet.has(ek)) s.add(ek);
        }
      }
      keys = [...s];
    }
    const todo = keys.filter(k => layer.wallPaint[k] !== styleId);
    if (!todo.length) return { ok: false, reason: 'ใช้วอลเปเปอร์ลายนี้อยู่แล้ว' };
    const isRewardWall = Boolean(wDef.rewardGoal || wDef.rewardGoals);
    const unit = isRewardWall ? 0 : (this.data.balance.build?.wallPaint ?? 15), cost = todo.length * unit;
    if (this.s.money < cost) return { ok: false, reason: `เงินไม่พอ (ต้องใช้ ${cost} บ.)` };
    this.s.money -= cost;
    for (const k of todo) layer.wallPaint[k] = styleId;
    this.emit('wallPainted', { count: todo.length, styleId, fl: f, cost });
    return { ok: true, count: todo.length, cost };
  }
  exteriorWalls(fl = 0) {
    const f = fl === 1 ? 1 : 0, layer = this.lotLayer(f), out = [];
    for (const k of layer?.walls || []) {
      const e = parseEdge(k); if (!e) continue;
      const ext = e.dir === 'h'
        ? (!this.indoor(e.x, e.y, f) || !this.indoor(e.x, e.y - 1, f))
        : (!this.indoor(e.x, e.y, f) || !this.indoor(e.x - 1, e.y, f));
      if (ext) out.push(k);
    }
    return out;
  }
  exteriorAllCost(styleId, fl = 0) {
    const f = fl === 1 ? 1 : 0, layer = this.lotLayer(f);
    const eList = this.data.home.roomStyles?.exterior || [];
    const st = eList.find(w => w.id === styleId);
    if (!st) return 0;
    const ext = this.exteriorWalls(f);
    const todo = ext.filter(k => (layer.wallExtPaint?.[k] || '') !== styleId);
    return todo.length * (st.price ?? this.data.balance.build?.wallPaint ?? 15);
  }
  paintExterior(dir, x, y, styleId, fl = 0) {
    const f = fl === 1 ? 1 : 0, wSet = this.wallSetOf(f), layer = this.lotLayer(f);
    const eList = this.data.home.roomStyles?.exterior || [];
    const st = eList.find(w => w.id === styleId);
    if (!st) return { ok: false, reason: 'ไม่พบลายผนังนอกบ้านนี้' };
    const k = edgeKey(dir, x, y);
    if (!wSet.has(k)) return { ok: false, reason: 'แตะตรงเส้นผนังเพื่อทาลายผนังนอกบ้าน' };
    layer.wallExtPaint ??= {};
    if (layer.wallExtPaint[k] === styleId) return { ok: false, reason: 'ใช้ลายผนังนอกบ้านนี้อยู่แล้ว' };
    const cost = st.price ?? this.data.balance.build?.wallPaint ?? 15;
    if (this.s.money < cost) return { ok: false, reason: `เงินไม่พอ (ต้องใช้ ${cost} บ.)` };
    this.s.money -= cost;
    layer.wallExtPaint[k] = styleId;
    this.emit('exteriorPainted', { count: 1, styleId, fl: f, cost });
    return { ok: true, count: 1, cost };
  }
  paintExteriorAll(styleId, fl = 0) {
    const f = fl === 1 ? 1 : 0, layer = this.lotLayer(f);
    const eList = this.data.home.roomStyles?.exterior || [];
    const st = eList.find(w => w.id === styleId);
    if (!st) return { ok: false, reason: 'ไม่พบลายผนังนอกบ้านนี้' };
    const ext = this.exteriorWalls(f);
    if (!ext.length) return { ok: false, reason: 'ยังไม่มีผนังรอบนอกตัวบ้าน' };
    layer.wallExtPaint ??= {};
    const todo = ext.filter(k => layer.wallExtPaint[k] !== styleId);
    if (!todo.length) return { ok: false, reason: 'ผนังนอกบ้านใช้ลายนี้ครบทุกด้านแล้ว' };
    const cost = todo.length * (st.price ?? this.data.balance.build?.wallPaint ?? 15);
    if (this.s.money < cost) return { ok: false, reason: `เงินไม่พอ (ต้องใช้ ${cost} บ.)` };
    this.s.money -= cost;
    for (const k of todo) layer.wallExtPaint[k] = styleId;
    this.emit('exteriorPainted', { count: todo.length, styleId, fl: f, cost });
    return { ok: true, count: todo.length, cost };
  }
  hasPoolLadder() { return this.s.objects.some(o => this.item(o).poolLadder); }
  poolExitSpot() {
    const lad = this.s.objects.find(o => this.item(o).poolLadder);
    if (lad) {
      const acc = this.access(lad);
      if (acc.length) return acc[0];
    }
    const gate = this.lotSpec().gate;
    return { x: gate.x, y: Math.max(0, gate.y - 1) };
  }
  houseValue() {
    const cfg = this.data.balance.build || {}, u = this.s.lot?.upper;
    const wallsVal = ((this.s.lot?.walls?.length || 0) + (u?.walls?.length || 0)) * (cfg.wall ?? 35) * 0.5;
    const floorsVal = (Object.keys(this.s.lot?.floors || {}).length + Object.keys(u?.floors || {}).length) * (cfg.floor ?? 15) * 0.5;
    const railsVal = (u?.railings?.length || 0) * (cfg.railing ?? 25) * 0.5;
    const poolVal = (this.s.lot?.pool?.length || 0) * (cfg.pool ?? 80) * 0.5;
    const opsVal = [...Object.values(this.s.lot?.openings || {}), ...Object.values(u?.openings || {})].reduce((a, k) => a + (cfg[k] ?? 70) * 0.5, 0);
    const objsVal = this.s.objects.reduce((a, o) => a + this.sellPrice(o), 0);
    return Math.round(wallsVal + floorsVal + railsVal + poolVal + opsVal + objsVal);
  }
  isPool(x, y) { return Boolean(this.poolSet?.has(`${x},${y}`)); }
  adjPool(x, y) {
    return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => this.isPool(x + dx, y + dy));
  }
  digPool(x, y) {
    const h = this.lotSpec(), gate = h.gate;
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= h.cols || y >= h.rows - 1) return { ok: false, reason: 'ขุดสระได้เฉพาะในเขตที่ดิน (เว้นทางเท้า)' };
    if (this.indoor(x, y)) return { ok: false, reason: 'ขุดสระว่ายน้ำได้เฉพาะกลางแจ้งนอกบ้าน' };
    if (x === gate.x && y === gate.y) return { ok: false, reason: 'ขวางทางเข้าบ้าน' };
    if (this.isPool(x, y)) return { ok: false, reason: 'ตรงนี้เป็นสระว่ายน้ำอยู่แล้ว' };
    if (this.s.objects.some(o => this.cells(o).some(c => c[0] === x && c[1] === y))) return { ok: false, reason: 'มีของวางอยู่ตรงนี้' };
    if (this.s.people.some(p => !p.away && Math.round(p.x) === x && Math.round(p.y) === y)) return { ok: false, reason: 'มีคนยืนอยู่' };
    const cost = this.data.balance.build?.pool ?? 80;
    if (this.s.money < cost) return { ok: false, reason: `เงินไม่พอ (ต้องใช้ ${cost} บ.)` };
    this.s.money -= cost;
    this.s.lot.pool ??= [];
    this.s.lot.pool.push(`${x},${y}`);
    delete this.s.lot.floors[`${x},${y}`];
    this.settle();
    this.emit('poolChanged', { x, y, dig: true, cost });
    return { ok: true, cost };
  }
  fillPool(x, y) {
    const k = `${x},${y}`;
    if (!this.isPool(x, y)) return { ok: false, reason: 'ตรงนี้ไม่ใช่สระว่ายน้ำ' };
    const refund = this.data.balance.build?.poolRefund ?? 50;
    this.s.lot.pool = (this.s.lot.pool || []).filter(p => p !== k);
    if (!this.s.lot.pool.length) {
      for (const p of this.s.people) if (p.inPool) { p.inPool = false; p.poolTrapped = false; }
    }
    this.s.money += refund;
    this.settle();
    this.emit('poolChanged', { x, y, dig: false, refund });
    return { ok: true, refund };
  }
  lotOccupants(lotId) {
    const lot = (this.data.home.neighborhood || []).find(l => l.id === lotId);
    if (!lot?.npcFamily || this.s.lotId === lotId) return null;
    if ((this.s.evictedFamilies || []).includes(lot.npcFamily)) return null;
    const fam = (this.data.people.npcFamilies || []).find(f => f.id === lot.npcFamily);
    if (!fam) return null;
    const visitors = this.data.people.visitors || [];
    const members = (fam.members || [])
      .filter(vid => !this.s.neighbors?.[vid]?.married)
      .map(vid => visitors.find(v => v.id === vid))
      .filter(Boolean);
    return members.length ? { family: fam, members } : null;
  }
  evictNpcLot(lotId) {
    const occ = this.lotOccupants(lotId);
    if (!occ) return { ok: false, reason: 'แปลงนี้ไม่มีครอบครัวเพื่อนบ้านอาศัยอยู่' };
    this.s.evictedFamilies ??= [];
    if (!this.s.evictedFamilies.includes(occ.family.id)) this.s.evictedFamilies.push(occ.family.id);
    this.emit('npcEvicted', { lotId, familyId: occ.family.id, familyName: occ.family.name });
    return { ok: true, lotId, familyId: occ.family.id, familyName: occ.family.name };
  }
  moveToLot(lotId, extraBlockedLots = null) {
    const list = this.data.home.neighborhood || [];
    const target = list.find(l => l.id === lotId);
    if (!target) return { ok: false, reason: 'ไม่พบแปลงที่ดินนี้' };
    if (this.repoLock) return { ok: false, reason: this.repoLock };
    if (extraBlockedLots?.has?.(lotId)) return { ok: false, reason: 'แปลงนี้มีครอบครัวอื่นของเราอาศัยอยู่แล้ว' };
    if (this.lotOccupants(lotId)) return { ok: false, reason: 'บ้านนี้มีเพื่อนบ้านอาศัยอยู่ (กดย้ายครอบครัวนี้ไปกล่องครอบครัวก่อนนะ)' };
    if (this.s.objects.some(o => o.baby)) return { ok: false, reason: 'รอให้น้องในเปลโตเป็นวัยเด็กก่อนค่อยย้ายบ้านนะ' };
    const up = (target.price || 0) > (list.find(l => l.id === this.s.lotId)?.price || 0);
    const equity = this.houseValue();
    const billsDue = (this.s.bills?.amount || 0) + (this.s.bills?.next || 0);
    const netEquity = equity - billsDue;
    const netCost = Math.max(0, (target.price || 0) - netEquity);
    if (this.s.money < netCost) return { ok: false, reason: `เงินไม่พอ (ต้องจ่ายเพิ่ม ${netCost} บ.)` };
    this.s.money = Math.max(0, this.s.money + netEquity - (target.price || 0));
    this.s.bills = null;
    const nextSpec = this.lotSpec(target.id);
    const built = presetLot(this.data, target.kind, nextSpec);
    this.s.lot = built.lot;
    this.s.lotId = target.id; this.s.townId = nextSpec.town || 'paper'; this.s.lotDay = this.s.day;
    this.s.objects = built.objects.map(o => ({ ...o, boughtDay: this.s.day }));
    this.s.nextId = this.s.objects.length + 1;
    movedHome(this);
    this.s.npcs = []; this.s.stains = []; this.s.fireLoss = 0;
    const xs = yardSpawns(nextSpec);
    this.s.people.forEach((p, i) => {
      this.stop(p); p.queue = [];
      p.away = false; p.shift = 0; p.inPool = false; p.poolTrapped = false; p.inCrisis = false; p.crisisMin = 0;
      p.x = xs[i] ?? nextSpec.gate.x; p.y = nextSpec.rows - 2; p.fl = 0; p.stair = null;
    });
    for (const pet of this.s.pets || []) { pet.cur = null; pet.stair = null; pet.fl = 0; pet.x = nextSpec.gate.x; pet.y = Math.max(0, nextSpec.rows - 2); }
    this.settle();
    this.emit('lotMoved', { lotId: target.id, name: target.name, equity, billsPaid: billsDue, price: target.price || 0, up, money: this.s.money });
    return { ok: true, lotId: target.id, name: target.name, equity, billsPaid: billsDue, money: this.s.money };
  }
  evictHousehold() {
    if (this.s.objects.some(o => o.baby)) return { ok: false, reason: 'มีทารกในเปลอยู่ ขายของทั้งหมดไม่ได้' };
    if (this.s.bills?.late || this.repoLock) return { ok: false, reason: 'มีบิลเกินกำหนด จ่ายก่อนนะ' };
    let refund = 0;
    for (const o of this.s.objects) refund += this.sellPrice(o);
    this.s.objects = [];
    this.s.money += refund;
    for (const p of this.s.people) { this.stop(p); p.queue = []; p.inPool = false; p.poolTrapped = false; p.fl = 0; p.stair = null; }
    this.s.npcs = []; this.s.stains = []; this.s.fireLoss = 0;
    this.settle();
    this.emit('evicted', { refund });
    return { ok: true, refund };
  }
  bulldoze() {
    if (this.s.objects.some(o => o.baby)) return { ok: false, reason: 'มีทารกในเปลอยู่ ทุบบ้านไม่ได้' };
    if (this.s.bills?.late || this.repoLock) return { ok: false, reason: 'มีบิลเกินกำหนด จ่ายก่อนนะ' };
    const cfg = this.data.balance.build || {}, u = this.s.lot?.upper;
    let refund = 0;
    for (const o of this.s.objects) refund += this.sellPrice(o);
    refund += ((this.s.lot?.walls?.length || 0) + (u?.walls?.length || 0)) * (cfg.wallRefund ?? 25);
    refund += [...Object.values(this.s.lot?.openings || {}), ...Object.values(u?.openings || {})].reduce((a, k) => a + Math.round((cfg[k] ?? 70) * 0.7), 0);
    refund += (Object.keys(this.s.lot?.floors || {}).length + Object.keys(u?.floors || {}).length) * Math.round((cfg.floor ?? 15) * 0.6);
    refund += (u?.railings?.length || 0) * (cfg.railingRefund ?? 15);
    refund += (this.s.lot?.pool?.length || 0) * (cfg.poolRefund ?? 50);
    this.s.objects = []; this.s.npcs = []; this.s.stains = []; this.s.fireLoss = 0;
    this.s.lot = { ...defaultLot(this.data, true), upper: emptyUpper() };
    this.s.money += refund;
    const curSpec = this.lotSpec(), xs = yardSpawns(curSpec);
    this.s.people.forEach((p, i) => { p.inPool = false; p.poolTrapped = false; p.fl = 0; p.stair = null; if (!p.away) { p.x = xs[i] ?? curSpec.gate.x; p.y = curSpec.rows - 2; } });
    for (const pet of this.s.pets || []) { pet.cur = null; pet.stair = null; pet.fl = 0; pet.x = curSpec.gate.x; pet.y = Math.max(0, curSpec.rows - 2); }
    this.settle();
    this.emit('bulldozed', { refund });
    return { ok: true, refund };
  }
  unstick(p) {
    p.x = Math.round(p.x); p.y = Math.round(p.y); p.fl = p.fl === 1 ? 1 : 0; p.stair = null;
    if (this.grid.inside(p.x, p.y, p.fl) && !this.grid.solid[this.grid.k(p.x, p.y, p.fl)]) return;
    let best = null;
    for (let y = 0; y < this.grid.rows; y++) for (let x = 0; x < this.grid.cols; x++) if (!this.grid.solid[this.grid.k(x, y, p.fl)]) { const d = Math.abs(x - p.x) + Math.abs(y - p.y); if (!best || d < best[2]) best = [x, y, d]; }
    if (best) { p.x = best[0]; p.y = best[1]; return; }
    if (p.fl === 1) {
      p.fl = 0;
      const g = this.lotSpec().gate;
      p.x = g.x; p.y = g.y;
      if (this.grid.solid[this.grid.k(p.x, p.y, 0)]) this.unstick(p);
    }
  }
  /** cells next to an object from which it can be used; the front comes first */
  access(o) {
    const fl = o.fl === 1 ? 1 : 0;
    const own = this.cells(o), [fx, fy] = DIRS[FRONT[o.rot]], out = [];
    for (const [x, y] of own) for (const [nx, ny] of this.grid.around(x, y, fl)) {
      if (own.some(c => c[0] === nx && c[1] === ny) || this.grid.solid[this.grid.k(nx, ny, fl)]) continue;
      out.push({ x: nx, y: ny, fl, front: nx - x === fx && ny - y === fy, dir: DIRS.findIndex(d => d[0] === x - nx && d[1] === y - ny) });
    }
    return out;
  }
  surfaceHostAt(type, x, y, ignore = 0, fl = 0) {
    const t = this.data.catalog.items[type], f = fl === 1 ? 1 : 0;
    if (!t?.onSurface) return null;
    for (const o of this.s.objects) {
      if (o.id === ignore || (o.fl || 0) !== f) continue;
      const ot = this.item(o);
      if (!ot.surface) continue;
      if (t.surfaceTarget && ot.surfaceKind && !t.surfaceTarget.includes(ot.surfaceKind)) continue;
      if (!this.cells(o).some(c => c[0] === x && c[1] === y)) continue;
      if (this.s.objects.some(c => c.id !== ignore && c.hostId === o.id && c.x === x && c.y === y)) continue;
      return o;
    }
    return null;
  }
  fits(type, x, y, rot, ignore = 0, fl = 0) {
    const f = fl === 1 ? 1 : 0;
    const t = this.data.catalog.items[type], [w, d] = footprint(t.w, t.d, rot), g = this.grid, gate = this.lotSpec().gate, no = reason => ({ ok: false, reason });
    if (f === 1 && t.groundOnly) return no('ของชิ้นนี้วางได้เฉพาะชั้น 1');
    if (x < 0 || y < 0 || x + w > g.cols || y + d > g.rows) return no('เลยขอบบ้าน');
    if (f === 1 && y + d > g.rows - 1) return no('เลยขอบบ้าน (เว้นทางเท้าหน้าบ้าน)');
    if (t.stairs) {
      if (f !== 0) return no('บันไดวางได้จากชั้น 1 เท่านั้น');
      if (y + d > g.rows - 1) return no('วางบันไดทับทางเท้าหน้าบ้านไม่ได้');
      const sg = stairGeo(x, y, rot);
      const [ex, ey] = sg.entry, [fx, fy] = sg.foot, [hx, hy] = sg.head, [lx, ly] = sg.landing;
      if (!g.inside(ex, ey, 0) || ey >= g.rows - 1) return no('ตีนบันไดชนขอบบ้าน ลองขยับหรือหมุน');
      if (!g.inside(lx, ly, 1) || ly >= g.rows - 1) return no('หัวบันไดชนขอบบ้าน ลองขยับหรือหมุน');
      if (this.isPool(ex, ey) || this.isPool(lx, ly)) return no('หัวหรือตีนบันไดติดสระว่ายน้ำ');
      if (!g.open(fx, fy, ex, ey, 0)) return no('ตีนบันไดติดผนัง ลองขยับหรือหมุน');
      if (!g.open(hx, hy, lx, ly, 1)) return no('หัวบันไดติดผนังชั้น 2 ลองขยับหรือหมุน');
      if (this.s.objects.some(o => o.id !== ignore && o.fl === 1 && this.cells(o).some(c => (c[0] === fx && c[1] === fy) || (c[0] === hx && c[1] === hy) || (c[0] === lx && c[1] === ly)))) return no('ชั้น 2 มีของขวางช่องบันไดอยู่');
    }
    if (t.onSurface && w === 1 && d === 1) {
      const host = this.surfaceHostAt(type, x, y, ignore, f);
      if (host) {
        const inn = this.indoor(x, y, f);
        if ((t.place === 'in' && !inn) || (t.place === 'out' && inn)) return no(t.place === 'in' ? 'วางได้เฉพาะในบ้าน' : 'วางได้เฉพาะในสวน');
        return { ok: true, hostId: host.id };
      }
    }
    const uf = f === 1 ? (this.lotLayer(1).floors || {}) : null;
    const sw = f === 1 ? this.stairwellSet() : null;
    for (let j = y; j < y + d; j++) for (let i = x; i < x + w; i++) {
      if (f === 1) {
        if (!uf[`${i},${j}`]) return no('ต้องปูพื้นชั้น 2 ก่อนวางของ');
        if (sw.has(`${i},${j}`)) return no('วางของทับช่องเจาะบันไดไม่ได้');
      }
      const inn = this.indoor(i, j, f);
      if ((t.place === 'in' && !inn) || (t.place === 'out' && inn)) return no(t.place === 'in' ? (f === 1 ? 'วางได้เฉพาะในห้องชั้น 2 (ก่อผนังล้อมก่อน)' : 'วางได้เฉพาะในบ้าน') : (f === 1 ? 'วางได้เฉพาะตรงระเบียงนอกห้อง' : 'วางได้เฉพาะในสวน'));
      if (f === 0 && this.isPool(i, j)) return no('วางทับสระว่ายน้ำไม่ได้');
      if ((i > x && !g.open(i - 1, j, i, j, f)) || (j > y && !g.open(i, j - 1, i, j, f))) return no('ติดผนัง');
      if (f === 0 && !t.flat && i === gate.x && j === gate.y) return no('ขวางทางเข้าบ้าน');
      for (const o of this.s.objects) if (o.id !== ignore && (o.fl || 0) === f && !o.hostId && Boolean(this.item(o).flat) === Boolean(t.flat) && this.cells(o).some(c => c[0] === i && c[1] === j)) return no('มีของวางอยู่แล้ว');
      if (!t.flat) for (const p of this.s.people) if (!p.away && (p.fl || 0) === f && Math.round(p.x) === i && Math.round(p.y) === j) return no('มีคนยืนอยู่');
    }
    if ((t.poolLadder || t.poolBoard) && !this.adjPool(x, y)) return no('ต้องวางติดขอบสระว่ายน้ำ');
    return { ok: true };
  }
  /** full check: it fits, and nobody or nothing gets walled in */
  canPlace(type, x, y, rot, ignore = 0, fl = 0) {
    const f0 = fl === 1 ? 1 : 0;
    const f = this.fits(type, x, y, rot, ignore, f0);
    if (!f.ok || this.data.catalog.items[type].flat || f.hostId) return f;
    if (f0 === 1 && !this.stairsList().length) return { ok: false, reason: 'ชั้น 2 ยังไม่มีบันได คนเดินขึ้นไม่ได้', fix: 'stairs' };
    const keep = this.s.objects, grid = this.grid, gate = this.lotSpec().gate;
    this.s.objects = [...keep.filter(o => o.id !== ignore), { id: -1, type, x, y, rot, ...(f0 ? { fl: 1 } : {}) }];
    this.rebuild();
    // what cannot be walked to from the gate right now: "me" is the new piece, the rest are ids
    const cut = () => {
      const reach = this.grid.flood(gate.x, gate.y, 0).dist, ok = c => reach[this.grid.k(c.x, c.y, c.fl || 0)] >= 0;
      return new Set([...this.s.objects.filter(o => this.item(o).slots && this.item(o).actions.length && !this.access(o).some(ok)).map(o => (o.id === -1 ? 'me' : `o${o.id}`)),
        ...this.s.people.filter(p => !p.away && !ok({ x: Math.round(p.x), y: Math.round(p.y), fl: p.fl || 0 })).map(p => `p${p.id}`)]);
    };
    const now = cut(), me = this.s.objects[this.s.objects.length - 1], spots = now.has('me') ? this.access(me) : [];
    let no = null;
    if (now.size) { // only what this piece itself cuts off counts: a room shut in earlier must not stop building elsewhere
      this.s.objects = keep.filter(o => o.id !== ignore); this.rebuild();
      const before = cut(), reach = this.grid.flood(gate.x, gate.y, 0).dist;
      if (now.has('me') && !this.walledOff(x, y, f0)) no = !spots.length ? 'ไม่มีช่องให้ยืนใช้ ลองขยับหรือหมุน' : spots.some(c => reach[this.grid.k(c.x, c.y, c.fl || 0)] >= 0) ? 'วางตรงนี้แล้วทางเดินตัน ลองขยับหรือหมุน' : 'มีของขวางทางเข้ามาตรงนี้ ย้ายของที่ขวางออกก่อน';
      else if (now.has('me')) no = 'door';
      else if ([...now].some(k => !before.has(k))) no = 'วางตรงนี้แล้วทางเดินตัน ลองขยับหรือหมุน';
    }
    this.s.objects = keep; this.grid = grid;
    return !no ? f : no === 'door' ? { ok: false, reason: f0 === 1 ? 'ห้องชั้น 2 ยังเข้าไม่ได้ ต้องมีประตูที่เดินไปถึงบันได' : 'ห้องนี้ยังเข้าไม่ได้ ต้องมีประตูที่เดินไปถึงหน้าบ้าน', fix: 'door', fl: f0 } : { ok: false, reason: no };
  }
  /** walls alone (furniture and pools aside) keep this cell from the gate: only a door can help */
  walledOff(x, y, fl = 0) {
    const f = fl === 1 ? 1 : 0, gate = this.lotSpec().gate, bare = Object.create(this.grid);
    bare.solid = new Uint8Array(this.grid.solid.length);
    if (f === 1) {
      const uf = this.lotLayer(1).floors || {};
      for (let yy = 0; yy < bare.rows; yy++) for (let xx = 0; xx < bare.cols; xx++) if (!uf[`${xx},${yy}`]) bare.solid[bare.k(xx, yy, 1)] = 1;
    }
    return bare.flood(gate.x, gate.y, 0).dist[bare.k(x, y, f)] < 0;
  }
  /** the wall where a door would open the closed room around this cell, nearest to the gate */
  doorSpot(x, y, fl = 0) {
    const f = fl === 1 ? 1 : 0, g = this.grid, gate = this.lotSpec().gate, bare = Object.create(g);
    bare.solid = new Uint8Array(g.solid.length);
    if (f === 1) {
      const uf = this.lotLayer(1).floors || {};
      for (let yy = 0; yy < bare.rows; yy++) for (let xx = 0; xx < bare.cols; xx++) if (!uf[`${xx},${yy}`]) bare.solid[bare.k(xx, yy, 1)] = 1;
    }
    const room = bare.flood(x, y, f).dist, out = g.flood(gate.x, gate.y, 0).dist;
    const wSet = this.wallSetOf(f), ops = this.lotLayer(f).openings || {};
    let best = null;
    for (const key of wSet) {
      const e = parseEdge(key); if (!e) continue;
      const a = [e.x, e.y], b = e.dir === 'h' ? [e.x, e.y - 1] : [e.x - 1, e.y];
      if (!g.inside(a[0], a[1], f) || !g.inside(b[0], b[1], f)) continue;
      const [ka, kb] = [g.k(a[0], a[1], f), g.k(b[0], b[1], f)];
      if (g.solid[ka] || g.solid[kb] || !((room[ka] >= 0 && out[kb] >= 0) || (room[kb] >= 0 && out[ka] >= 0))) continue;
      const d = Math.min(...[ka, kb].map(k => out[k]).filter(v => v >= 0)) + (ops[key] ? 100 : 0);
      if (!best || d < best.d) best = { dir: e.dir, x: e.x, y: e.y, fl: f, d };
    }
    return best && { dir: best.dir, x: best.x, y: best.y, fl: best.fl };
  }
  hasAlarm() { return this.s.objects.some(o => this.item(o).alarm); }
  hasFireAlarm() { return this.s.objects.some(o => this.item(o).fireAlarm); }
  callFirefighter() {
    if (!this.s.objects.some(o => o.fire)) return { ok: false, reason: 'ไม่มีไฟไหม้ในบ้าน' };
    if (this.s.npcs.some(n => n.role === 'firefighter')) return { ok: false, reason: 'พี่ดับเพลิงกำลังมาแล้ว' };
    this.spawnNpc('firefighter');
    return { ok: true };
  }
  startFire(o) {
    if (!o || o.fire) return false;
    o.fire = true; o.fireMin = 0; o.spread = 0;
    for (const p of this.s.people) { if (p.cur?.obj === o.id) this.stop(p); }
    const hasAlarm = this.hasFireAlarm();
    this.emit('fireStarted', { id: o.id, item: this.item(o).name, hasAlarm });
    if (hasAlarm) {
      this.emit('fireAlarmTriggered', { id: o.id });
      if (!this.s.npcs.some(n => n.role === 'firefighter')) this.spawnNpc('firefighter');
    }
    return true;
  }
  stepFires(dt) {
    const burnout = this.data.balance.hazards?.fireBurnout ?? 90;
    for (const o of this.s.objects) {
      if (!o.fire) continue;
      o.fireMin = (o.fireMin || 0) + dt;
      if (o.fireMin >= burnout) {
        o.fire = false; o.fireMin = 0; o.broken = true; o.dirty = true;
        o.spread = 0; burned(this, o);
        this.emit('fireBurned', { id: o.id, item: this.item(o).name });
        if (!this.s.npcs.some(n => n.role === 'firefighter')) fireReport(this);
      }
    }
    spreadFire(this);
  }
  toggleService(role) {
    if (role !== 'maid' && role !== 'gardener') return { ok: false, reason: 'ไม่พบบริการนี้' };
    this.s.services[role] = !this.s.services[role];
    this.emit('serviceToggle', { role, active: this.s.services[role] });
    return { ok: true, active: this.s.services[role] };
  }
  callRepairman() {
    if (!this.s.objects.some(o => o.broken)) return { ok: false, reason: 'ไม่มีของพังในบ้าน' };
    if (this.s.npcs.some(n => n.role === 'repairman')) return { ok: false, reason: 'ช่างซ่อมกำลังมาแล้ว' };
    this.spawnNpc('repairman');
    for (const p of this.s.people) { // whoever started on their own leaves it to the professional; an order from the player stays
      p.queue = p.queue.filter(q => !(q.auto && q.action === 'repair')); if (p.cur?.auto && p.cur.action === 'repair') this.stop(p);
    }
    return { ok: true };
  }
  spawnNpc(role) {
    const tpl = this.data.people.npcs?.[role];
    if (!tpl) return null;
    const gate = this.lotSpec().gate;
    const npc = { id: `npc_${role}`, role, name: tpl.name, look: { ...tpl.look }, x: gate.x, y: gate.y, dir: 3, cur: null, worked: 0, leaving: false, targetId: null, doneIds: [], stolen: null };
    this.s.npcs.push(npc);
    this.emit('npcArrive', { role, name: npc.name });
    return npc;
  }
  spawnTombstone(name, day = this.s.day, cause = 'starve') {
    const h = this.lotSpec();
    for (let y = h.rows - 1; y >= 0; y--) for (let x = h.cols - 1; x >= 0; x--) {
      if (this.indoor(x, y)) continue;
      if (this.canPlace('tombstone', x, y, 0).ok) {
        const o = { id: this.s.nextId++, type: 'tombstone', x, y, rot: 0, memorialName: name, memorialDay: day, memorialCause: cause };
        this.s.objects.push(o);
        this.rebuild();
        return o;
      }
    }
    return null;
  }
  spawnGhost() {
    if (this.s.npcs.some(n => n.role === 'ghost')) return null;
    const tombs = this.s.objects.filter(restless), tomb = tombs[Math.floor(this.rand() * tombs.length)];
    const mems = haunting(this.s), mem = mems[mems.length - 1];
    const ghostName = tomb?.memorialName || mem?.name || 'วิญญาณบ้านเก่า';
    const npc = this.spawnNpc('ghost');
    if (!npc) return null;
    npc.ghostName = ghostName; npc.cause = tomb?.memorialCause || mem?.cause || 'starve';
    if (tomb) { npc.x = tomb.x; npc.y = tomb.y; }
    npc.homeX = npc.x; npc.homeY = npc.y;
    this.emit('ghostArrive', { name: ghostName });
    return npc;
  }
  spawnClown() {
    if (this.s.npcs.some(n => n.role === 'clown')) return null;
    const npc = this.spawnNpc('clown');
    if (!npc) return null;
    this.emit('clownArrive', { name: npc.name });
    return npc;
  }
  dismissClown() {
    const clown = npcOf(this.s, 'clown');
    if (!clown || clown.leaving) return { ok: false, reason: 'ไม่มีตัวตลกเศร้าอยู่ในบ้าน' };
    if (npcOf(this.s, 'catcher')) return { ok: false, reason: 'คนจับตัวตลกกำลังมาแล้ว' };
    const cost = this.data.balance.quirks?.clownDismissCost ?? 250;
    if (this.s.money < cost) return { ok: false, reason: `เงินไม่พอ (ต้องใช้ ${cost} บ.)` };
    this.s.money -= cost;
    this.spawnNpc('catcher');
    this.emit('clownDismissed', { cost });
    return { ok: true, cost };
  }
  triggerPrankCall() {
    const list = this.data.narrative?.prankCalls || [];
    const pick = list.length ? list[Math.floor(this.rand() * list.length)] : { caller: 'เบอร์ปริศนา', text: 'ฮัลโหล... ตู้เย็นที่บ้านยังทำงานอยู่ไหม? รีบไปจับมันไว้ก่อนมันวิ่งหนีนะ!' };
    const awake = this.s.people.find(p => !p.away && p.cur?.action !== 'sleep') || this.s.people.find(p => !p.away);
    if (awake) {
      awake.needs.energy = clamp(awake.needs.energy - 3);
      awake.needs.fun = clamp(awake.needs.fun + 2);
    }
    this.emit('prankCall', { caller: pick.caller, text: pick.text, pid: awake?.id ?? 0 });
    return pick;
  }
  triggerWindfall() {
    const q = this.data.balance.quirks || {};
    const lo = q.windfallMin ?? 150, hi = q.windfallMax ?? 550;
    const amount = Math.round((lo + this.rand() * (hi - lo)) / 10) * 10;
    const list = this.data.narrative?.windfalls || [];
    const pick = list.length ? list[Math.floor(this.rand() * list.length)] : { title: 'มรดกจากญาติห่างๆ', text: 'ได้รับเงินขวัญถุง +{amount} บ.!' };
    this.earn(amount, 'windfall');
    this.emit('windfall', { amount, title: pick.title, text: String(pick.text || '').replace('{amount}', amount.toLocaleString('en-US')) });
    return { amount, title: pick.title };
  }
  spawnBurglar() {
    if (npcOf(this.s, 'burglar')) return false;
    this.s.burglarDay = this.s.min >= 1200 ? this.s.day + 1 : this.s.day;
    const guard = checkDogGuard(this);
    if (guard.chased) return false;
    if (!this.spawnNpc('burglar')) return false;
    this.emit('burglar', { kind: 'enter', hasAlarm: this.hasAlarm() });
    return true;
  }
  settle() { this.rebuild(); for (const p of this.s.people) { if (p.cur) this.stop(p, true); this.unstick(p); } for (const g of this.s.guests) { if (g.cur?.mate !== undefined) { const m = this.person(g.cur.mate); if (m) this.stop(m); } g.cur = null; g.on = null; if (g.leaving) g.gone = true; else this.unstick(g); } for (const n of this.s.npcs || []) { n.cur = null; this.unstick(n); } unstickPets(this); }
  buy(type, x, y, rot, fl = 0) {
    if (this.repoLock) return { ok: false, reason: this.repoLock };
    const t = this.data.catalog.items[type], f0 = fl === 1 ? 1 : 0;
    if (!t) return { ok: false, reason: 'ไม่พบสินค้าชิ้นนี้' };
    if ((t.rewardGoal || t.rewardGoals || t.petShowReward || t.limitedId) && !this.isRewardUnlocked(t)) return { ok: false, reason: t.limitedId ? 'ปลดล็อกจากซุ้มสอยดาวลานตลาดนัดอุ้งเท้าก่อนนะ' : t.petShowReward ? 'ปลดล็อกเมื่อคว้าถ้วยงานประกวดสัตว์เลี้ยงวันอาทิตย์' : 'ปลดล็อกจากเป้าหมายชีวิตก่อนนะ' };
    const f = this.canPlace(type, x, y, rot, 0, f0);
    if (!f.ok) return f;
    const free = this.isFreeReward(type), cost = free ? 0 : t.price;
    if (this.s.money < cost) return { ok: false, reason: 'เงินไม่พอ' };
    const o = { id: this.s.nextId++, type, x, y, rot, ...(f0 ? { fl: 1 } : {}), boughtDay: this.s.day, own: true, ...(free ? { freeReward: true } : {}), ...(type === 'dessert_cart' ? { servings: 6 } : {}), ...(f.hostId ? { hostId: f.hostId } : {}), ...(t.grows ? { grow: 0, wet: 0, sown: false } : {}) };
    this.s.objects.push(o); this.s.money -= cost; this.stat('bought');
    if (t.stairs) {
      const sg = stairGeo(x, y, rot), u = this.lotLayer(1);
      u.floors[`${sg.landing[0]},${sg.landing[1]}`] ||= 'oak';
      delete u.floors[`${sg.foot[0]},${sg.foot[1]}`];
      delete u.floors[`${sg.head[0]},${sg.head[1]}`];
    }
    this.settle(); this.emit('placed', { id: o.id, fl: f0, stairs: Boolean(t.stairs), reward: Boolean(t.rewardGoal || t.rewardGoals) });
    return { ok: true, id: o.id, free };
  }
  move(id, x, y, rot, fl = null) {
    if (this.repoLock) return { ok: false, reason: this.repoLock };
    const o = this.obj(id), f0 = fl === null ? (o.fl === 1 ? 1 : 0) : (fl === 1 ? 1 : 0), f = this.canPlace(o.type, x, y, rot, id, f0);
    if (f.ok) {
      const dx = x - o.x, dy = y - o.y;
      Object.assign(o, { x, y, rot });
      if (f0) o.fl = 1; else delete o.fl;
      if (f.hostId) o.hostId = f.hostId; else delete o.hostId;
      for (const ch of this.s.objects) if (ch.hostId === id) { ch.x += dx; ch.y += dy; if (f0) ch.fl = 1; else delete ch.fl; }
      if (this.item(o).stairs) {
        const sg = stairGeo(x, y, rot), u = this.lotLayer(1);
        u.floors[`${sg.landing[0]},${sg.landing[1]}`] ||= 'oak';
        delete u.floors[`${sg.foot[0]},${sg.foot[1]}`];
        delete u.floors[`${sg.head[0]},${sg.head[1]}`];
      }
      this.settle(); this.emit('placed', { id, fl: f0, stairs: Boolean(this.item(o).stairs) });
    }
    return f;
  }
  sellPrice(o) { return o?.freeReward ? 0 : Math.round(this.wornPrice(o) * (o.burnt ? 0.5 : 1)); }
  wornPrice(o) {
    const t = this.item(o), depCfg = this.data.balance.depreciation || {};
    const age = Math.max(0, (this.s.day || 1) - (o.boughtDay ?? 1));
    if (age === 0) return t.price;
    if (t.depreciate === false) {
      if (t.appreciate) {
        const rate = depCfg.appreciatePerDay ?? 0.04, cap = depCfg.appreciateCap ?? 1.8;
        return Math.round(t.price * Math.min(cap, 1 + age * rate));
      }
      return t.price;
    }
    const perDay = depCfg.perDay ?? 0.12, floor = depCfg.floor ?? 0.4;
    return Math.round(t.price * Math.max(floor, 1 - age * perDay));
  }
  sell(id) {
    const o = this.obj(id); if (!o) return 0;
    if (this.repoLock) { this.emit('fail', { pid: 0, why: this.repoLock }); return 0; }
    if (o.baby) { this.emit('fail', { pid: 0, why: 'ขายเปลที่มีทารกอยู่ไม่ได้' }); return 0; }
    if (this.item(o).memorial) { this.emit('fail', { pid: 0, why: 'ขายป้ายหลุมศพไม่ได้' }); return 0; }
    if (this.item(o).stairs && this.stairsList().length <= 1) {
      if ([...this.s.people, ...this.s.guests, ...(this.s.npcs || [])].some(p => !p.away && (p.fl || 0) === 1)) {
        this.emit('fail', { pid: 0, why: 'ยังมีคนอยู่ชั้น 2 พาลงมาก่อนค่อยรื้อบันได' }); return 0;
      }
      if (this.s.objects.some(q => q.fl === 1)) {
        this.emit('fail', { pid: 0, why: 'ยังมีเฟอร์นิเจอร์อยู่ชั้น 2 ย้ายหรือขายก่อนค่อยรื้อบันได' }); return 0;
      }
    }
    const children = this.s.objects.filter(q => q.hostId === id);
    const toRemove = [o, ...children];
    const removeIds = new Set(toRemove.map(q => q.id));
    for (const p of this.s.people) { if (removeIds.has(p.cur?.obj)) this.stop(p); p.queue = p.queue.filter(q => !removeIds.has(q.obj)); }
    for (const g of this.s.guests) if (removeIds.has(g.cur?.obj)) { g.cur = null; g.on = null; }
    const v = toRemove.reduce((sum, q) => sum + this.sellPrice(q), 0);
    const wasLadder = this.item(o).poolLadder;
    const swimmers = wasLadder ? this.s.people.filter(p => p.inPool || p.cur?.obj === id) : [];
    this.s.objects = this.s.objects.filter(q => !removeIds.has(q.id)); this.settle(); this.earn(v, 'sell'); this.emit('sold', { id });
    if (wasLadder && !this.hasPoolLadder()) {
      for (const p of swimmers) {
        p.inPool = true; p.poolTrapped = true;
        this.emit('poolTrapped', { pid: p.id, name: p.name });
      }
    }
    return v;
  }
  // ---- what can be done ----
  blocked(p, id, o, targetPerson) {
    const a = this.data.actions[id], s = this.s;
    if (a.adultOnly && p.age === 'child') return 'สำหรับผู้ใหญ่เท่านั้น';
    if (a.childOnly && p.age !== 'child') return 'สำหรับเด็กเท่านั้น';
    if (a.cost && s.money < a.cost) return 'เงินไม่พอ';
    if (a.when === 'fire') return o?.fire ? null : 'ไม่มีไฟไหม้';
    if (o?.fire) return 'ไฟกำลังไหม้! ต้องดับไฟก่อน';
    if (a.when === 'dirty') return o?.dirty ? null : 'สะอาดอยู่แล้ว';
    if (a.when === 'messy') return o?.messy ? null : 'เตียงเรียบร้อยอยู่แล้ว';
    if (id === 'kick_flamingo' && o?.down) return 'ล้มอยู่ ตั้งขึ้นก่อน';
    if (a.when === 'down') return o?.down ? null : 'ตั้งอยู่แล้ว';
    if (a.staff) return chatBlocked(this, targetPerson);
    if (a.when === 'broken') return o?.broken ? null : 'ยังไม่ได้พัง';
    if (o?.broken) return 'ของพัง ต้องซ่อมก่อน';
    if (a.when === 'cribEmpty') {
      if (o?.baby) return 'มีทารกอยู่ในเปลแล้ว';
      if (this.householdCount() >= (this.data.balance.householdMax ?? 4)) return 'บ้านเต็มแล้ว (สูงสุด 4 คน)';
      return null;
    }
    if (a.plan) return planBlocked(this, p, targetPerson === undefined ? null : this.person(targetPerson));
    if (a.when === 'cribBaby') return o?.baby ? null : 'ยังไม่มีทารกในเปล';
    if (a.when === 'homework') return p.school?.homeworkDone ? 'ทำการบ้านวันนี้เสร็จแล้ว' : null;
    const guest = isGuestId(targetPerson) ? guestById(s, targetPerson) : null;
    const bondVal = guest ? this.neighborBond(guest.vid) : s.bond;
    if (guest?.age === 'child') {
      if (id === 'flirt' || a.propose) return 'เพื่อนบ้านวัยเด็ก จีบหรือขอแต่งงานไม่ได้';
      if (a.fight) return 'ไม่ตบตีกับเด็กนะ';
    }
    if (guest) { const why = guestBlocked(this, guest, id, a); if (why) return why; }
    if (a.minBond !== undefined && bondVal < a.minBond) return `ต้องสนิทกัน ${a.minBond}`;
    if (a.maxBond !== undefined && bondVal > a.maxBond) return `ต้องเป็นศัตรู (${a.maxBond})`;
    if (a.propose) {
      if (this.s._communityLot) return 'ชวนมาที่บ้านก่อนค่อยขอแต่งงานนะ';
      if (guest?.vid?.startsWith('pf_')) return 'สมาชิกครอบครัวอื่นในย่านเดียวกัน ขอแต่งงานข้ามบ้านยังไม่ได้นะ';
      if (p.spouse !== null && p.spouse !== undefined) return 'แต่งงานแล้ว';
      if (this.householdCount() >= (this.data.balance.householdMax ?? 4)) return 'บ้านเต็มแล้ว (สูงสุด 4 คน)';
    }
    if (a.when === 'leftovers' && !s.leftovers) return 'ไม่มีของเหลือ';
    if (a.when === 'serving') return o?.serving && !o.serving.spoiled ? null : 'ไม่มีอาหารพร้อมกินบนนี้';
    if (a.when === 'spoiled') return o?.serving?.spoiled ? null : 'ไม่มีอาหารบูด';
    if (a.when === 'dessertHas') return (o?.servings ?? 6) > 0 ? null : 'ขนมหมดรถเข็นแล้ว เติมใหม่ก่อนนะ';
    if (a.when === 'dessertEmpty') return (o?.servings ?? 6) <= 0 ? null : 'ขนมยังมีอยู่เต็มรถเข็น';
    if (a.when === 'empty' && o.sown) return 'ปลูกอยู่แล้ว';
    if (a.when === 'dry' && (!o.sown || o.grow >= 1 || o.wet > 60)) return !o.sown ? 'ยังไม่ได้ปลูก' : o.grow >= 1 ? 'พร้อมเก็บแล้ว' : 'ดินยังชุ่ม';
    if (a.when === 'ripe' && !(o.sown && o.grow >= 1)) return 'ยังไม่โต';
    if (a.caffeine) {
      const now = s.day * 1440 + s.min;
      if (p.caffeineUntil && now < p.caffeineUntil) return 'เพิ่งดื่มคาเฟอีนไป พักท้องสักครู่';
    }
    return null;
  }
  options(p, target) {
    if (isNpcId(target.person)) return chatty(npcById(this.s, target.person)) ? [{ id: 'chat_staff', ...this.data.actions.chat_staff, blocked: this.blocked(p, 'chat_staff', null, target.person) }] : [];
    const o = target.obj !== undefined ? this.obj(target.obj) : null;
    const list = target.person !== undefined
      ? Object.keys(this.data.actions).filter(k => {
        const a = this.data.actions[k];
        if (!a.social) return false;
        if (a.plan && !(typeof target.person === 'number' && planOffered(p, this.person(target.person)))) return false;
        if (isGuestId(target.person)) return guestOffers(this, guestById(this.s, target.person), k, a);
        return !a.guestOnly;
      })
      : o?.fire ? ['extinguish', 'call_fire'] : o?.broken ? ['repair', 'call_repair'] : [...this.item(o).actions.filter(k => k !== 'kick_flamingo' || !o.down), ...(o?.dirty ? ['clean'] : []), ...(o?.messy ? ['make_bed'] : []), ...(o?.down ? ['prop_up'] : [])];
    const res = list.map(id => ({ id, ...this.data.actions[id], blocked: this.blocked(p, id, o, target.person) }));
    if (o?.serving && !o.serving.spoiled && !o.fire) res.push({ id: 'call_meal', ...this.data.actions.call_meal, blocked: null });
    if (o && !o.fire && !o.broken && this.item(o).groupAct && this.slot(o) >= 0) {
      const hasCompanion = visiting(this.s).some(g => !g.leaving && g.cur?.obj !== o.id)
        || this.s.people.some(q => q.id !== p.id && !q.away && q.cur?.obj !== o.id);
      if (hasCompanion) res.push({ id: 'join_group', ...this.data.actions.join_group, blocked: null });
    }
    return res;
  }
  order(pid, action, target = {}) {
    const p = this.person(pid), a = this.data.actions[action];
    if (a?.discoToggle) {
      const o = target.obj !== undefined ? this.obj(target.obj) : null;
      if (!o || o.type !== 'paper_disco_ball') return { ok: false, reason: 'ไม่พบลูกบอลดิสโก้' };
      o.on = !o.on;
      this.emit('discoToggled', { id: o.id, on: o.on });
      return { ok: true, note: o.on ? 'เปิดไฟดิสโก้กระดาษแล้ว!' : 'ปิดไฟดิสโก้แล้ว' };
    }
    if (a?.instant) return instant(this, action, a, target);
    if (a?.propose && this.s._communityLot) return { ok: false, reason: 'ชวนมาที่บ้านก่อนค่อยขอแต่งงานนะ' };
    if (p.away) return { ok: false, reason: 'ออกไปทำงานอยู่' };
    this.askedAt = this.s.day * 1440 + this.s.min;
    if (p.queue.length >= this.data.balance.queueMax) return { ok: false, reason: 'คิวเต็มแล้ว' };
    p.queue.push({ action, ...target, auto: false });
    if (p.cur?.auto) this.stop(p);
    return { ok: true };
  }
  floorTap(pid, x, y, fl = 0) {
    const f = fl === 1 ? 1 : 0;
    if (!this.grid.inside(x, y, f)) return { ok: false, reason: 'อยู่นอกพื้นที่บ้าน' };
    if (f === 0 && this.isPool(x, y)) {
      const entry = this.s.objects.find(o => !o.broken && (o.type === 'pool_ladder' || o.type === 'diving_board'));
      if (!entry) return { ok: false, reason: 'วางบันไดสระหรือสปริงบอร์ดก่อนลงว่ายน้ำ' };
      return { ...this.order(pid, entry.type === 'diving_board' ? 'dive_pool' : 'swim', { obj: entry.id }), kind: 'pool', obj: entry.id };
    }
    const mess = this.s.objects.find(o => (o.fl || 0) === f && o.x === x && o.y === y && (o.serving?.spoiled || o.dirty));
    if (mess) {
      const act = mess.serving?.spoiled ? 'clear_spoiled' : 'clean';
      return { ...this.order(pid, act, { obj: mess.id }), kind: 'clean', obj: mess.id };
    }
    if (f === 0 && stainAt(this, x, y)) return { ...this.order(pid, 'mop', { x, y, fl: f }), kind: 'clean' };
    if (this.grid.solid[this.grid.k(x, y, f)]) {
      this.emit('routeFail', { pid, x, y, fl: f, why: 'ทางเดินติดขัด' });
      return { ok: false, reason: 'ทางเดินติดขัด' };
    }
    return { ...this.order(pid, 'walk', { x, y, fl: f }), kind: 'walk' };
  }
  // Every task keeps one id from the queue until it ends, so a button always means the same task. Ids live only in memory.
  taskId(task) { return task.tid ??= this.lastTid = (this.lastTid || 0) + 1; }
  cancelTask(pid, tid) {
    const p = this.person(pid); if (!p || !tid) return false;
    if (p.cur?.tid === tid) { this.stop(p); return true; }
    const i = p.queue.findIndex(q => q.tid === tid); if (i < 0) return false;
    p.queue.splice(i, 1); return true;
  }
  cancel(pid, index) { const p = this.person(pid); if (index < 0) { if (p.cur) this.stop(p); } else p.queue.splice(index, 1); }
  stop(p, requeue = false) {
    const c = p.cur; if (!c) return;
    const wasSleep = c.action === 'sleep';
    if (wasSleep && c.phase === 'do' && c.t > 60 && (p.personality?.neat ?? 5) < 7) { const bed = this.obj(c.obj); if (bed) bed.messy = true; }
    p.cur = null; p.on = null; p.idle = 0;
    if (wasSleep && p.outfitSlot === 'sleep') this.wearSlot(p.id, 'everyday', true);
    if (requeue && !c.auto && !c.lead && c.phase !== undefined) p.queue.unshift({ action: c.action, obj: c.obj, person: c.person, x: c.x, y: c.y, auto: false, tid: c.tid, ...(c.pair ? { pair: c.pair } : {}) });
    p.x = Math.round(p.x); p.y = Math.round(p.y);
    const mate = c.mate !== undefined ? this.person(c.mate) : null;
    if (mate?.cur?.mate === p.id) { mate.cur = null; mate.on = null; mate.idle = 0; }
  }
  slot(o) {
    const cast = this.s.guests.length ? [...this.s.people, ...this.s.guests] : this.s.people;
    const used = cast.filter(q => q.cur?.obj === o.id).map(q => q.cur.slot);
    for (let i = 0; i < (this.item(o).slots || 0); i++) if (!used.includes(i)) return i;
    return -1;
  }
  inviteToObject(pid, objId) {
    const p = this.person(pid), o = this.obj(objId);
    if (!p || !o) return { ok: false, reason: 'ไม่พบวัตถุ' };
    const t = this.item(o), actId = t.actions?.[0];
    if (!t.groupAct || !actId) return { ok: false, reason: 'ชิ้นนี้ชวนร่วมวงไม่ได้' };
    if (p.cur?.obj !== objId) this.order(pid, actId, { obj: objId });
    const freeSlot = this.slot(o);
    if (freeSlot < 0) return { ok: false, reason: 'ที่นั่งเต็มแล้ว' };
    const guest = visiting(this.s).find(g => !g.leaving && g.cur?.obj !== objId && g.cur?.mate === undefined)
      || this.s.people.find(q => q.id !== pid && !q.away && q.cur?.obj !== objId && (!q.cur || q.cur.auto));
    if (!guest) return { ok: false, reason: 'ไม่มีใครว่างมาร่วมวงตอนนี้' };
    if (isGuestId(guest.id)) {
      guest.cur = null; guest.on = null;
      this.begin(guest, { action: actId, obj: objId, auto: true });
    } else {
      this.order(guest.id, actId, { obj: objId });
    }
    this.emit('groupJoin', { pid, guestId: guest.id, guestName: guest.name, item: t.name });
    return { ok: true, guestName: guest.name };
  }
  route(p, flood, o, front) {
    let best = null;
    for (const c of this.access(o)) { const d = flood.dist[this.grid.k(c.x, c.y, c.fl || 0)]; if (d < 0) continue; const cost = d + (front && !c.front ? 100 : 0); if (!best || cost < best.cost) best = { ...c, cost, d }; }
    return best;
  }
  begin(p, q) {
    const a = this.data.actions[q.action], flood = this.grid.flood(Math.round(p.x), Math.round(p.y), p.fl || 0), fail = why => { if (!q.auto) this.emit('fail', { pid: p.id, why }); return false; };
    if (p.inPool && !this.hasPoolLadder() && !a.poolEnter) return fail('ไม่มีบันไดสระ! วางบันไดสระก่อนถึงจะขึ้นได้');
    if (p.inPool && this.hasPoolLadder() && !a.poolEnter) { p.inPool = false; p.poolTrapped = false; }
    if (pairLost(this, p, q.pair)) return false; // the other one had to go
    const go = { ...q, phase: 'walk', t: 0 };
    let to;
    if (a.gate) { to = { ...this.lotSpec().gate, fl: 0, dir: 1 }; this.wearSlot(p.id, 'work', true); }
    else if (q.person !== undefined) {
      const m = this.person(q.person); if (m?.cur?.duo) breakDuo(this, m); // the player comes before small talk
      if (!m || m.away || m.leaving || (m.cur && (!m.cur.auto || m.cur.mate !== undefined))) return fail(!m || m.away || m.leaving ? 'ไม่อยู่บ้าน' : `${m.name} ยังไม่ว่าง`);
      const why = this.blocked(p, q.action, null, q.person); if (why) return fail(why);
      const mx = Math.round(m.x), my = Math.round(m.y), mfl = m.fl || 0;
      if (isGuestId(m.id) || isNpcId(m.id)) { m.cur = null; m.on = null; m.idle = 0; m.x = mx; m.y = my; } else this.stop(m);
      m.cur = { action: q.action, phase: 'wait', t: 0, auto: true, mate: p.id, lead: true };
      go.mate = m.id;
      to = this.grid.around(mx, my, mfl).filter(([x, y]) => flood.dist[this.grid.k(x, y, mfl)] >= 0 && !this.grid.solid[this.grid.k(x, y, mfl)]).map(([x, y]) => ({ x, y, fl: mfl, d: flood.dist[this.grid.k(x, y, mfl)], dir: DIRS.findIndex(d => d[0] === mx - x && d[1] === my - y) })).sort((u, v) => u.d - v.d)[0];
      if (!to) { m.cur = null; this.emit('routeFail', { pid: p.id, x: mx, y: my, fl: mfl, why: 'เดินไปไม่ถึง' }); return fail('เดินไปไม่ถึง'); }
    } else if (q.obj !== undefined) {
      const o = this.obj(q.obj); if (!o) return false;
      const why = this.blocked(p, q.action, o); if (why) return fail(why);
      go.slot = a.share ? 0 : this.slot(o); if (go.slot < 0) return fail('มีคนใช้อยู่');
      to = this.route(p, flood, o, !a.on);
      if (!to) { this.emit('routeFail', { pid: p.id, x: o.x, y: o.y, fl: o.fl || 0, objId: o.id, why: 'เดินไปไม่ถึง' }); return fail('เดินไปไม่ถึง'); }
    } else if (q.x !== undefined) { const qfl = q.fl === 1 ? 1 : 0; to = { x: q.x, y: q.y, fl: qfl, dir: p.dir }; if (this.grid.solid[this.grid.k(q.x, q.y, qfl)] || flood.dist[this.grid.k(q.x, q.y, qfl)] < 0) { this.emit('routeFail', { pid: p.id, x: q.x, y: q.y, fl: qfl, why: 'เดินไปไม่ถึง' }); return fail('เดินไปไม่ถึง'); } }
    else to = { x: Math.round(p.x), y: Math.round(p.y), fl: p.fl || 0, dir: p.dir };
    p.x = Math.round(p.x); p.y = Math.round(p.y);
    go.path = this.grid.path(flood, to.x, to.y, to.fl || 0); go.face = to.dir;
    p.cur = go;
    if (q.auto && q.action !== 'walk' && !q.lead && a?.icon) this.emit('autoHint', { pid: p.id, action: q.action, icon: a.icon });
    return true;
  }
  arrive(p) {
    const c = p.cur, a = this.data.actions[c.action], o = c.obj !== undefined ? this.obj(c.obj) : null;
    c.phase = 'do'; c.t = 0; p.dir = c.face ?? p.dir;
    if (a.gate) { p.away = true; p.shift = 0; p.attendedDay = this.s.day; p.boardMood = p.job ? this.mood(p) : null; p.cur = null; p.queue = []; this.emit('left', { pid: p.id }); return; }
    if (a.cost) { if (this.s.money < a.cost) { this.stop(p); return; } this.s.money -= a.cost; }
    if (c.action === 'leftover' || c.action === 'share_meal') this.s.leftovers = Math.max(0, this.s.leftovers - 1);
    if (o && (a.on || a.seat)) { p.on = { obj: o.id, slot: c.slot }; p.dir = FRONT[o.rot]; }
    if (c.action === 'sleep') this.wearSlot(p.id, 'sleep', true);
    if (a.poolEnter) { p.inPool = true; p.poolTrapped = !this.hasPoolLadder(); }
    if (c.mate !== undefined) {
      const m = this.person(c.mate);
      if (!m.cur || m.cur.mate !== p.id) { this.stop(p); return; }
      m.cur.phase = 'do'; m.cur.t = 0; m.dir = (p.dir + 2) % 4;
      const TOPICS = ['bowl', 'sport', 'brush', 'coin', 'note', 'heart', 'chat'];
      const topic = c.action === 'flirt' || c.action === 'propose' ? 'heart' : c.action === 'share_meal' ? 'bowl' : c.action === 'duet' ? 'note' : TOPICS[Math.floor(this.rand() * TOPICS.length)];
      this.emit('talk', { pid: p.id, mateId: c.mate, topic });
    }
    this.emit('begin', { pid: p.id, action: c.action });
  }
  finish(p) {
    const c = p.cur, a = this.data.actions[c.action], o = c.obj !== undefined ? this.obj(c.obj) : null, s = this.s;
    if (a.stat) this.stat(a.stat);
    if (a.earn) {
      let pay = a.earn.base + Math.floor(p.skills[a.earn.skill]) * a.earn.per;
      if (this.data.balance.freelance?.actions.includes(c.action)) {
        if (p.freelance?.day !== s.day) p.freelance = { day: s.day, earned: 0 };
        const left = this.freelanceCap(p) - p.freelance.earned;
        if (pay >= left && left > 0) this.emit('freelanceCap', { pid: p.id, cap: this.freelanceCap(p) });
        pay = Math.max(0, Math.min(pay, left)); p.freelance.earned += pay;
      }
      if (pay > 0) {
        this.earn(pay, c.action);
        const kind = freelanceKind(c.action);
        if (kind && !p.job && p.age !== 'child') { if (p.quitDay) this.stat('wentFree'); this.emit('freelancePaid', { pid: p.id, kind, amount: Math.round(pay) }); }
      }
    }
    if (c.action === 'cook') s.leftovers = Math.min(6, s.leftovers + 1);
    if (o && c.action === 'sow') Object.assign(o, { sown: true, grow: 0, wet: 0 });
    if (o && c.action === 'water') o.wet = this.data.balance.grow.wet;
    if (o && c.action === 'harvest') Object.assign(o, { sown: false, grow: 0, wet: 0 });
    if (o && c.action === 'have_baby') this.spawnBaby(o, p);
    if (a.plan) goTogether(this, p, c.mate);
    if (c.pair) conceive(this, p);
    if (o && o.baby && c.action === 'feed_baby') { o.baby.hunger = 100; o.baby.crying = false; o.baby.neglect = 0; this.emit('babyCared', { kind: 'feed', name: o.baby.name }); }
    if (o && o.baby && c.action === 'rock_baby') { o.baby.mood = 100; o.baby.crying = false; o.baby.neglect = 0; this.emit('babyCared', { kind: 'rock', name: o.baby.name }); }
    if (c.action === 'homework' && p.school) { p.school.homeworkDone = true; p.school.gradeXp = clamp(p.school.gradeXp + (this.hasRewardItem('honor_certificate') ? 22 : 18)); this.emit('homeworkDone', { pid: p.id, grade: this.schoolGrade(p) }); }
    if (o && c.action === 'dessert_snack') { o.servings = Math.max(0, (o.servings ?? 6) - 1); }
    if (o && c.action === 'refill_dessert') { o.servings = 6; }
    if (o && c.action === 'refill_pet_bowl') { o.petFood = 100; this.emit('petEat', { by: p.name }); }
    if (o && c.action === 'scoop_litter') { o.dirty = false; o.litterUse = 0; }
    if (o && c.action === 'bathe_pet_here') {
      const dirtiest = [...(this.s.pets || [])].sort((a, b) => (a.needs?.hygiene ?? 100) - (b.needs?.hygiene ?? 100))[0];
      if (dirtiest) { dirtiest.needs.hygiene = 100; dirtiest.happyMin = 36; this.emit('petBathe', { petId: dirtiest.id, name: dirtiest.name }); }
    }
    if (o && c.action === 'extinguish') { o.fire = false; o.fireMin = 0; o.dirty = true; this.emit('fireOut', { id: o.id, by: p.name }); }
    if (c.action === 'call_fire') { this.callFirefighter(); }
    if (c.action === 'mop') { const t = wipeStain(this, c.x, c.y); if (t) this.emit('mopped', { pid: p.id, kind: t.kind }); }
    if (o && c.action === 'make_bed') delete o.messy;
    if (o && c.action === 'kick_flamingo') o.down = true;
    if (o && c.action === 'prop_up') delete o.down;
    if (c.action === 'chat_staff') chatted(this, p, c.mate);
    if (o && c.action === 'burn_painting') { const { x, y } = o; this.stop(p); this.s.objects = this.s.objects.filter(q => q !== o); this.rebuild(); addStain(this, x, y, 'ash'); this.emit('paintingBurned', { pid: p.id }); this.emit('done', { pid: p.id, action: c.action }); return; }
    if (o && c.action === 'clean') { o.dirty = false; if (o.serving?.spoiled) o.serving = null; this.emit('cleaned', { id: o.id, pid: p.id }); }
    if (o && c.action === 'clear_spoiled') { o.serving = null; o.dirty = false; this.emit('cleaned', { id: o.id, pid: p.id }); }
    if (c.action === 'take_plate' && !o?.serving) { this.stop(p); return; } // the last plate went a moment ago
    if (o && (c.action === 'grab_plate' || c.action === 'take_plate') && o.serving) {
      o.serving.portions--;
      if (o.serving.portions <= 0) o.serving = null;
    }
    if (c.action === 'serve_meal' || c.action === 'grill_bbq') {
      const portions = this.data.balance.serving?.portions ?? 4;
      const spot = this.placeServing('feast', portions);
      if (!spot) s.leftovers = clamp(s.leftovers + portions, 0, 20);
      for (const v of visiting(s)) {
        v.needs.hunger = clamp(v.needs.hunger + 25);
        const nb = s.neighbors?.[v.vid];
        if (nb) nb.bond = clamp(nb.bond + 4, -100, 100);
      }
      this.emit('mealServed', { pid: p.id, name: p.name, portions, onTable: Boolean(spot), tableId: spot?.id ?? null });
    }
    if (a.poolEnter) {
      const othersInPool = s.people.filter(q => q.id !== p.id && !q.away && q.inPool);
      if (c.action === 'splash_pool' || othersInPool.length) {
        for (const q of othersInPool) {
          q.needs.social = clamp(q.needs.social + 8);
          q.needs.fun = clamp(q.needs.fun + 6);
        }
        s.bond = clamp(s.bond + 3);
      }
      if (this.hasPoolLadder()) {
        p.inPool = false; p.poolTrapped = false;
      } else {
        p.inPool = true; p.poolTrapped = true;
        this.emit('poolTrapped', { pid: p.id, name: p.name });
      }
    }
    if (a.caffeine) {
      p.caffeineUntil = s.day * 1440 + s.min + (this.data.balance.caffeine?.cooldownMin ?? 240);
    }
    if (c.action === 'run_dishwasher') {
      for (const q of s.objects) if (q.dirty && ['counter', 'counter_marble', 'table', 'table_family', 'table_deluxe', 'sink', 'kitchen_sink', 'stove', 'stove_deluxe'].includes(q.type)) q.dirty = false;
    }
    if (c.action === 'empty_trash') {
      for (const q of s.objects) if (q.serving?.spoiled) { q.serving = null; q.dirty = false; }
    }
    if (o && (c.action === 'tend' || c.action === 'feed_fish' || c.action === 'wind_clock')) {
      o.dirty = false;
    }
    if (c.action === 'warm_fire' && o && !o.fire) {
      const rugNear = s.objects.some(q => this.item(q).flat && Math.abs(q.x - o.x) + Math.abs(q.y - o.y) <= 1);
      if (rugNear && this.rand() < 0.14) this.startFire(o);
    }
    if (c.action === 'call_friend') {
      // ring the friend who has waited longest, so calling really keeps friendships alive
      const th = this.data.balance.work.friendBond ?? 50, wait = v => s.day - (s.neighbors[v.id].lastContactDay ?? s.day);
      const list = (this.data.people.visitors || []).filter(v => s.neighbors[v.id] && !s.neighbors[v.id].married);
      const close = list.filter(v => s.neighbors[v.id].bond >= th - 15 && wait(v) > 0), from = close.length ? close : list;
      if (from.length) {
        const most = Math.max(...from.map(wait)), tied = from.filter(v => wait(v) === most), v = tied[Math.floor(this.rand() * tied.length)], nb = s.neighbors[v.id], was = nb.bond;
        nb.bond = clamp(was + 5, -100, 100); this.touchNeighbor(v.id);
        this.emit('called', { pid: p.id, vid: v.id, name: v.name });
        if (was < th && nb.bond >= th) this.emit('neighborFriend', { vid: v.id, name: v.name });
      }
    }
    if (o && c.action === 'repair') {
      const hz = this.data.balance.hazards || {};
      const shockChance = Math.max(0.03, (hz.shockBase ?? 0.28) - (p.skills.craft || 0) * (hz.shockPerSkill ?? 0.06));
      if (this.rand() < shockChance) {
        p.needs.energy = clamp(p.needs.energy - (hz.shockEnergy ?? 35));
        p.needs.clean = clamp(p.needs.clean - 20);
        p.needs.fun = clamp(p.needs.fun - 15);
        const adultsLeft = s.people.filter(x => x.age !== 'child').length;
        const fatal = p.needs.energy <= 5 && !s.cozyMode && adultsLeft > 1;
        this.emit('shocked', { pid: p.id, name: p.name, id: o.id, item: this.item(o).name, fatal });
        if (fatal) this.triggerCrisis(p, 'shock');
      } else {
        o.broken = false; this.emit('repaired', { id: o.id, pid: p.id, paid: false });
      }
    } else if (o && c.action === 'call_repair') this.callRepairman();
    else if (o && !o.broken && !o.fire && this.item(o).break && this.rand() < this.item(o).break / (1 + (p.skills.craft || 0) * 0.12)) {
      o.broken = true;
      if (['shower', 'shower_deluxe', 'sink', 'fridge', 'stove', 'stove_deluxe'].includes(o.type)) o.dirty = true;
      if (this.item(o).group === 'plumbing') addStain(this, p.x, p.y, 'water');
      this.emit('broken', { id: o.id, itemType: o.type });
    }
    const hz = this.data.balance.hazards || {};
    const neat = p.personality?.neat ?? 5;
    const dirtMul = 1.35 - neat * 0.07; // neat 0 -> 1.35x dirt, neat 10 -> 0.65x dirt
    if (o && !o.fire && c.action === 'cook') {
      const cookSkill = p.skills.cook || 0;
      const fireMax = hz.fireSkillMax ?? 3;
      const fireChance = cookSkill < fireMax ? ((hz.fireBase ?? 0.22) / (1 + cookSkill * 0.9)) * (o.type === 'stove_deluxe' ? 0.5 : 1) : 0;
      if (fireChance > 0 && this.rand() < fireChance) this.startFire(o);
      else if (this.rand() < (hz.dirtCook ?? 0.35) * dirtMul) {
        const messTarget = s.objects.find(q => (q.type === 'counter' || q.type === 'table') && !q.dirty) || o;
        messTarget.dirty = true;
      }
    } else if (o && (c.action === 'shower' || c.action === 'wash') && this.rand() < (hz.dirtBath ?? 0.30) * dirtMul) {
      o.dirty = true;
    } else if (o && c.action === 'use_toilet' && this.rand() < (hz.dirtToilet ?? 0.22) * dirtMul) {
      o.dirty = true;
    }
    if (c.action === 'play_piano' || (c.action === 'dance' && o && this.item(o).aura?.type === 'music')) {
      for (const q of s.people) if (q.id !== p.id && !q.away) q.needs.fun = clamp(q.needs.fun + 8);
      for (const v of visiting(s)) v.needs.fun = clamp(v.needs.fun + 10);
    }
    if (isGuestId(c.mate)) {
      const v = this.person(c.mate), nb = v && s.neighbors?.[v.vid]; let moved = 0;
      if (v?.mode !== 'walk') this.stat('visits');
      if (v?.needs && a.gain) for (const [k, g] of Object.entries(a.gain)) if (k in v.needs) v.needs[k] = clamp(v.needs[k] + g * (a.min || 10));
      if (nb && a.bond) {
        const was = nb.bond, th = this.data.balance.work.friendBond ?? 50;
        const niceMul = 0.8 + (p.personality?.nice ?? 5) * 0.05; // nice 0 -> 0.8x, nice 10 -> 1.3x
        const compat = zodiacCompat(this.data, p.zodiac, v.zodiac);
        const compatMul = compat > 0 ? 1.3 : compat < 0 ? 0.75 : 1;
        const no = v && rebuffed(this, v, c.action), raw = a.bond > 0 ? a.bond * (c.auto ? 0.5 : 1.5) * niceMul * compatMul : a.bond;
        const delta = no ? -2 : v ? lands(this, v, c.action, raw) : raw;
        nb.bond = clamp(nb.bond + delta, -100, 100); moved = delta;
        this.emit('socialFeedback', { pid: p.id, mateId: c.mate, delta, symbol: delta >= 8 ? '++' : delta > 0 ? '+' : delta <= -8 ? '--' : '-' });
        if (compat !== 0 && !c.auto && a.bond > 0) this.emit('zodiacCompat', { pid: p.id, name: v.name, compat });
        if (was < th && nb.bond >= th) this.emit('neighborFriend', { vid: v.vid, name: v.name });
        if (was > -50 && nb.bond <= -50) this.emit('neighborEnemy', { vid: v.vid, name: v.name });
      }
      if (v && !a.propose) talked(this, v, c.action, a, moved);
      if (v && c.action === 'flirt') {
        partnerSees(this, v);
        const spouse = p.spouse !== null && p.spouse !== undefined ? this.person(p.spouse) : null;
        const witness = (spouse && !spouse.away && spouse.cur?.action !== 'sleep')
          ? spouse
          : (s.bond >= 75 ? s.people.find(q => q.id !== p.id && q.age !== 'child' && !q.away && q.cur?.action !== 'sleep') : null);
        if (witness) {
          const jcfg = this.data.balance.jealousy || {};
          s.bond = clamp(s.bond - (jcfg.homeBondDrop ?? 35));
          if (nb) nb.bond = clamp(nb.bond - (jcfg.visitorBondDrop ?? 20), -100, 100);
          upset(this, v, jcfg.visitorBondDrop ?? 20); // caught in the middle of a family row: goes home
          p.needs.social = clamp(p.needs.social - (jcfg.socialDrop ?? 25));
          p.needs.fun = clamp(p.needs.fun - (jcfg.funDrop ?? 20));
          witness.needs.social = clamp(witness.needs.social - 20);
          witness.needs.fun = clamp(witness.needs.fun - 20);
          this.stop(witness);
          this.emit('jealousy', { pid: p.id, witnessId: witness.id, name: p.name, witnessName: witness.name, targetName: v.name, vid: v.vid });
        }
      }
      if (v && a.fight) {
        const score = (p.skills.craft || 0) * 1.5 + p.needs.energy * 0.05 + this.rand() * 3;
        const foe = 3 + this.rand() * 4;
        const won = score >= foe;
        if (won) p.needs.fun = clamp(p.needs.fun + 8); else p.needs.energy = clamp(p.needs.energy - 12);
        this.emit('fightResult', { pid: p.id, name: v.name, won, vid: v.vid });
      }
      if (v && nb && a.propose) {
        const vMood = v.needs ? this.mood(v) : 70;
        const goodMood = !v.needs || (v.needs.hunger >= 40 && v.needs.energy >= 40 && vMood >= 55);
        const cap = this.data.balance.householdMax ?? 4;
        if (nb.bond >= 100 && goodMood && this.householdCount() < cap && (p.spouse === null || p.spouse === undefined)) {
          const b = this.data.balance, newId = s.people.length;
          const spouse = {
            id: newId, name: v.name, trait: v.trait, gender: v.gender || 'n', age: v.age === 'elder' ? 'elder' : 'adult', years: b.life.start[v.age === 'elder' ? 'elder' : 'adult'], lifespan: lifespanOf(this.data, `${s.seed}:${v.name}`), farewellDay: null, personality: normalizePersonality(this.data, v.personality, v.trait), zodiac: v.zodiac || calcZodiac(this.data, normalizePersonality(this.data, v.personality, v.trait)), look: { ...v.look }, outfitSlot: 'everyday', outfits: defaultOutfits(v.look),
            job: null, workTone: 'normal', missedWork: 0, spouse: p.id,
            x: Math.round(v.x), y: Math.round(v.y), dir: v.dir,
            needs: v.needs ? { ...v.needs } : Object.fromEntries(b.needs.map(n => [n.id, 75])),
            skills: Object.fromEntries(Object.keys(b.skills).map(k => [k, 0])),
            queue: [], cur: null, idle: 0, on: null, away: false,
          };
          s.people.push(spouse);
          for (const pet of s.pets || []) pet.bonds[newId] = 25;
          p.spouse = newId;
          nb.married = true;
          s.guests = s.guests.filter(g => g !== v);
          this.emit('married', { pid: p.id, spouseId: newId, name: v.name, vid: v.vid });
        } else {
          nb.bond = clamp(nb.bond - 10, -100, 100); upset(this, v, 10);
          const reason = nb.bond + 10 < 100 ? 'ความสัมพันธ์ยังไม่เต็ม 100' : !goodMood ? 'อีกฝ่ายยังไม่พร้อม (หิวหรือง่วงอยู่)' : 'บ้านเต็มแล้ว';
          this.emit('proposeRejected', { pid: p.id, name: v.name, reason });
        }
      }
    }
    else if (a.bond) {
      const mate = c.mate !== undefined ? this.person(c.mate) : null;
      const niceMul = 0.8 + (p.personality?.nice ?? 5) * 0.05;
      const compat = mate ? zodiacCompat(this.data, p.zodiac, mate.zodiac) : 0;
      const compatMul = compat > 0 ? 1.25 : compat < 0 ? 0.8 : 1;
      const delta = a.bond * (this.mood(p) > 40 ? 1 : 0.5) * (c.auto ? this.data.balance.auto.bond : 1) * niceMul * compatMul;
      s.bond = clamp(s.bond + delta);
      if (c.mate !== undefined) this.emit('socialFeedback', { pid: p.id, mateId: c.mate, delta, symbol: delta >= 6 ? '++' : delta > 0 ? '+' : delta <= -6 ? '--' : '-' });
    }
    if (c.action !== 'walk') this.emit('done', { pid: p.id, action: c.action });
    const objMult = o ? (this.item(o).mult || 1) : 1;
    const quality = a.then ? (1 + p.skills.cook * 0.05) * objMult : 1;
    this.stop(p);
    if (a.then) { // carry the plate to the nearest free seat, or eat standing
      const flood = this.grid.flood(Math.round(p.x), Math.round(p.y), p.fl || 0);
      const seat = s.objects.filter(q => this.item(q).seat && this.slot(q) >= 0).map(q => ({ q, r: this.route(p, flood, q, false) })).filter(x => x.r).sort((x, y) => x.r.d - y.r.d)[0];
      this.begin(p, { action: a.then, obj: seat?.q.id, auto: c.auto, quality });
    }
  }
  // ---- thinking for themselves ----
  think(p) {
    const { needs } = this.data.balance, flood = this.grid.flood(Math.round(p.x), Math.round(p.y), p.fl || 0), night = this.s.min > 1290 || this.s.min < 360, opts = [];
    const score = (a, min) => { let v = 0; for (const n of needs) { const g = a.gain[n.id]; if (!g) continue; const lack = (100 - p.needs[n.id]) / 100; v += Math.sign(g) * lack * lack * n.weight * Math.min(Math.abs(g) * min, 100 - p.needs[n.id] + 4); } return v; };
    for (const o of this.s.objects) {
      const t = this.item(o); if (!t.actions.length || this.slot(o) < 0) continue;
      const r = this.route(p, flood, o, false); if (!r) continue;
      if (o.fire) {
        if (p.age !== 'child' && !this.s.npcs.some(n => n.role === 'firefighter')) opts.push({ v: 48 / (1 + r.d * 0.03), q: { action: 'extinguish', obj: o.id, auto: true } });
        continue;
      }
      if (o.broken) {
        if (p.age !== 'child' && p.needs.energy > 35 && !this.s.npcs.some(n => n.role === 'repairman' && !n.leaving)) opts.push({ v: 13 / (1 + r.d * 0.03) * (0.85 + this.rand() * 0.3), q: { action: 'repair', obj: o.id, auto: true } });
        continue;
      }
      const neatP = p.personality?.neat ?? 5;
      const cleanMul = 0.6 + neatP * 0.09; // neat 0 -> 0.6x, neat 10 -> 1.5x
      if (o.messy && (p.personality?.neat ?? 5) >= 5 && p.needs.energy > 40 && !this.s.people.some(q => q.cur?.obj === o.id)) opts.push({ v: 8 * cleanMul / (1 + r.d * 0.03), q: { action: 'make_bed', obj: o.id, auto: true } });
      if (o.serving?.spoiled && p.needs.energy > 40) opts.push({ v: 12 * cleanMul / (1 + r.d * 0.03), q: { action: 'clear_spoiled', obj: o.id, auto: true } });
      if (o.dirty && p.needs.energy > 45 && (neatP >= 2 || p.needs.clean < 40)) opts.push({ v: 10 * cleanMul / (1 + r.d * 0.03) * (0.85 + this.rand() * 0.3), q: { action: 'clean', obj: o.id, auto: true } });
      if (o.baby?.crying && p.age !== 'child') {
        const actId = o.baby.hunger <= o.baby.mood ? 'feed_baby' : 'rock_baby';
        opts.push({ v: 42 / (1 + r.d * 0.03), q: { action: actId, obj: o.id, auto: true } });
        continue;
      }
      for (const id of t.actions) {
        const a = this.data.actions[id]; if (this.blocked(p, id, o)) continue;
        if (a.caffeine && night) continue;
        if (id === 'have_baby' || id === 'feed_baby' || id === 'rock_baby') continue;
        if (id === 'homework') {
          if (p.age === 'child' && !p.school?.homeworkDone && this.mood(p) > 40) opts.push({ v: 16 / (1 + r.d * 0.03), q: { action: 'homework', obj: o.id, auto: true } });
          continue;
        }
        let v = score(a, a.until ? 220 : a.min) * (t.mult || 1);
        if (a.until === 'energy' && p.needs.hunger < this.data.balance.auto.supper && p.needs.energy > 8) v = 0; // eat before a long sleep
        if (a.then) v += score(this.data.actions[a.then], 22) + (id === 'leftover' ? 3 : 0);
        if (id === 'use_toilet' && p.needs.bladder < 35) v *= 1.8;
        if (id === 'sleep') v *= night ? 2 : p.needs.energy < 25 ? 1 : 0.15;
        const per = p.personality || {};
        if (id === 'shower' || id === 'wash') v *= 0.8 + (per.neat ?? 5) * 0.04;
        if (id === 'workout' || id === 'hottub') v *= 0.75 + (per.active ?? 5) * 0.05;
        if (id === 'watch' || id === 'relax') v *= 1.25 - (per.active ?? 5) * 0.04;
        if (id === 'dance' || id === 'play_toys' || id === 'play_dollhouse') v *= 0.75 + (per.playful ?? 5) * 0.05;
        if (id === 'read' || id === 'read_cook') v *= 1.25 - (per.playful ?? 5) * 0.04;
        if (a.when && a.when !== 'leftovers' && a.when !== 'serving') { if (id !== 'water') continue; v += 1; } // sowing and harvesting are the player's call
        if (id === 'paint' || id === 'mourn' || id === 'browse_jobs' || id === 'serve_meal') continue;
        opts.push({ v: v / (1 + r.d * 0.03) * (0.85 + this.rand() * 0.3), q: { action: id, obj: o.id, auto: true } });
      }
    }
    if ((p.personality?.neat ?? 5) >= 6 && p.needs.energy > 45) for (const t of this.s.stains) { // tidy ones wipe the floor on their own
      const d = t.kind === 'leaf' ? -1 : flood.dist[this.grid.k(t.x, t.y)]; if (d < 0 || this.s.people.some(q => q.cur?.action === 'mop' && q.cur.x === t.x && q.cur.y === t.y)) continue;
      opts.push({ v: 8 * (0.6 + (p.personality?.neat ?? 5) * 0.09) / (1 + d * 0.03), q: { action: 'mop', x: t.x, y: t.y, auto: true } });
    }
    const m = this.s.people.find(q => q !== p && !q.away && (!q.cur || (q.cur.auto && q.cur.mate === undefined && !this.data.actions[q.cur.action].rest)));
    if (m) for (const [id, a] of Object.entries(this.data.actions)) if (a.social && !a.guestOnly && !a.plan && !this.blocked(p, id)) opts.push({ v: score(a, a.min) * (0.85 + this.rand() * 0.3), q: { action: id, person: m.id, auto: true } });
    opts.sort((a, b) => b.v - a.v);
    return opts[0]?.v > this.data.balance.auto.care ? opts[0].q : null;
  }
  // ---- time ----
  advance(minutes) { this.acc += minutes; const d = this.data.balance.step; while (this.acc >= d) { this.acc -= d; this.step(d); } }
  step(dt) {
    const s = this.s, b = this.data.balance;
    if (s._communityLot) {
      s._communityClock = (s._communityClock || 0) + dt;
      for (const p of s.people) this.live(p, dt);
      if (Array.isArray(s.guests) && s.guests.length) {
        const sp = this.lotSpec();
        const fadeDur = b.guests?.fade ?? 1.5;
        for (const g of [...s.guests]) {
          if (!s.guests.includes(g)) continue;
          if (g.leaving) {
            if (g.cur?.path?.length) {
              let left = (b.walkSpeed || 0.16) * dt;
              while (left > 0 && g.cur.path.length) {
                const [tx, ty] = g.cur.path[0];
                const dx = tx - g.x, dy = ty - g.y, d = Math.abs(dx) + Math.abs(dy);
                if (d > 1e-6) g.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : (dy > 0 ? 1 : 3);
                if (d <= left) { g.x = tx; g.y = ty; left -= d; g.cur.path.shift(); }
                else { g.x += Math.sign(dx) * Math.min(Math.abs(dx), left); g.y += Math.sign(dy) * Math.min(Math.abs(dy), left); left = 0; }
              }
              g.pose = 'walk';
              if (!g.cur.path.length) { g.cur = null; g.gone = true; }
            } else {
              g.gone = true;
            }
            if (g.gone || (g.cur?.path?.length ?? 0) <= 1) g.fade = Math.min(g.fade ?? 1, 1) - dt / fadeDur;
            if (g.gone && (g.fade ?? 0) <= 0) dropGuest(this, g.id);
            continue;
          }
          if (g.plazaNeighbor) continue;
          if (g.cur && g.cur.mate !== undefined) continue;
          if (g.cur?.path?.length) {
            let left = (b.walkSpeed || 0.16) * 0.72 * dt;
            while (left > 0 && g.cur.path.length) {
              const [tx, ty] = g.cur.path[0];
              const dx = tx - g.x, dy = ty - g.y, d = Math.abs(dx) + Math.abs(dy);
              if (d > 1e-6) g.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : (dy > 0 ? 1 : 3);
              if (d <= left) { g.x = tx; g.y = ty; left -= d; g.cur.path.shift(); }
              else { g.x += Math.sign(dx) * Math.min(Math.abs(dx), left); g.y += Math.sign(dy) * Math.min(Math.abs(dy), left); left = 0; }
            }
            if (!g.cur.path.length) { g.cur = null; g.pose = 'stand'; g._wait = 12; }
          } else {
            g._wait = (g._wait || 0) - dt;
            if (g._wait <= 0) {
              g._wait = 18 + (petRand(s) * 20);
              const tx = 1 + Math.floor(petRand(s) * Math.max(1, sp.cols - 2));
              const ty = 3 + Math.floor(petRand(s) * Math.max(1, sp.rows - 4));
              const fl = this.grid.flood(Math.round(g.x), Math.round(g.y), 0);
              const path = this.grid.path(fl, tx, ty, 0);
              if (path.length && path.length <= 12) { g.cur = { phase: 'walk', path }; g.pose = 'walk'; }
            }
          }
        }
      }
      stepPets(this, dt);
      if (s.stray) stepStray(this, dt);
      return;
    }
    s.min += dt;
    if (s.min >= 1440) { s.min -= 1440; s.day++; this.newDay(); }
    const gardenBoost = this.hasRewardItem('firefly_lantern') ? 1.15 : 1;
    for (const o of s.objects) if (o.sown && o.grow < 1) {
      const was = Math.floor(o.grow * 3); o.grow = Math.min(1, o.grow + dt / b.grow.minutes * (o.wet > 0 ? 1 : b.grow.dryRate) * gardenBoost); o.wet = Math.max(0, o.wet - dt);
      if (Math.floor(o.grow * 3) !== was) this.emit('grew', { id: o.id });
    }
    if (s.classicJobMarket && s.paperDay !== s.day && s.min >= (b.jobMarket?.paperMin ?? 480)) { s.paperDay = s.day; if (s.people.some(p => p.age !== 'child' && !p.job)) this.emit('newspaper'); }
    for (const p of s.people) this.live(p, dt);
    this.stepFires(dt);
    this.stepServings(dt);
    this.stepBabies(dt);
    stepExpecting(this, dt);
    stepGuests(this, dt);
    this.stepNpcs(dt);
    stepPets(this, dt);
    stepStray(this, dt);
    this.remember();
    tick(this, dt);
    if (this.agesDue) this.settleAges();
  }
  // One neighbour comes to visit: the one the player picked, or anyone.
  spawnVisitor(idx) {
    const list = this.data.people.visitors; if (!list?.length || visiting(this.s).length) return false;
    const avail = list.filter(v => !this.s.neighbors?.[v.id]?.married && !hasTag(this, v.id, 'slapped_or_fought'));
    const tpl = idx !== undefined ? list[idx] : avail[Math.floor(this.rand() * avail.length)];
    if (!tpl || this.s.neighbors?.[tpl.id]?.married) return false;
    return Boolean(invite(this, tpl));
  }
  // The parts of a neighbour that never change, as a body on the lot.
  guestBody(tpl) {
    const personality = normalizePersonality(this.data, tpl.personality, tpl.trait);
    return { vid: tpl.id, name: tpl.name, trait: tpl.trait, gender: tpl.gender || 'n', age: ageOf(tpl.age), personality, zodiac: tpl.zodiac || calcZodiac(this.data, personality), look: { ...tpl.look } };
  }
  stepNpcs(dt) { stepNpcs(this, dt); }
  /** real seconds while the game runs: only the hourglass of a crisis needs them */
  realTick(sec) { realTick(this, sec); }
  get repoLock() { return repoHere(this) ? REPO_LOCK : null; }
  callEmergency(kind) { return callEmergency(this, kind); }
  /** years (days) until the next stage: a child grows up, an adult turns elder. null for an elder. */
  daysToNextAge(p) {
    const L = this.data.balance.life, at = p?.age === 'child' ? L.adultAt : p?.age === 'adult' ? L.elderAt : null;
    return at === null ? null : Math.max(0, at - p.years);
  }
  setOldAge(on) { this.s.oldAge = Boolean(on); if (!on) { for (const p of this.s.people) p.farewellDay = null; clearPetFarewells(this); } }
  growUp(p) {
    this.stop(p); p.queue = [];
    p.age = 'adult'; p.raised = true; p.school = null; p.missedWork = 0;
    this.emit('grewAdult', { pid: p.id, name: p.name });
  }
  becomeElder(p) {
    p.age = 'elder';
    p.look.hairColor = greyHair(this.data, p.look.hairColor); // a real hair colour: it can be dyed again at the mirror
    this.emit('becameElder', { pid: p.id, name: p.name });
  }
  // Birthdays wait for whoever is out. At most one goodbye at a time, always announced some days before,
  // and the last grown-up of the house stays until somebody else can look after it: a home never ends by itself.
  settleAges() {
    const s = this.s, L = this.data.balance.life;
    this.agesDue = false;
    for (const p of s.people) {
      if (p.away || p.inCrisis) continue;
      if (this.daysToNextAge(p) === 0) { if (p.age === 'child') this.growUp(p); else if (!p.expecting) this.becomeElder(p); }
    }
    if (!s.oldAge) return;
    const cared = s.people.filter(p => p.age !== 'child').length > 1;
    if (!cared) { for (const p of s.people) p.farewellDay = null; return; }
    for (const p of s.people) if (p.age === 'elder' && !p.farewellDay && p.years >= p.lifespan - L.noticeDays) { p.farewellDay = s.day + L.noticeDays; this.emit('farewellSoon', { pid: p.id, name: p.name, days: L.noticeDays }); }
    const p = s.people.find(q => q.farewellDay && s.day >= q.farewellDay && !q.away && !q.inCrisis);
    if (p) this.passAway(p);
  }
  passAway(p) {
    const { name, years } = p, day = this.s.day;
    if (!this.removePerson(p.id)) return;
    remembered(this, name, 'age');
    this.emit('passedAway', { name, years, day });
  }
  newDay() {
    const s = this.s, b = this.data.balance;
    s.bond = clamp(s.bond - b.bondDecay);
    pruneMemoryTags(s.neighbors, s.day);
    this.emit('day', { day: s.day });
    this.decayFriends();
    for (const o of s.objects) if (o.baby) {
      o.baby.days = (o.baby.days || 0) + 1;
      if (o.baby.days >= (b.baby?.daysToChild ?? 3)) this.growBaby(o);
    }
    for (const p of s.people) if (p.school) p.school.homeworkDone = false;
    for (const p of s.people) p.years++;
    this.settleAges();
    newDayPets(this);
    if (s.bills && s.bills.amount > 0 && !s.bills.late) {
      s.bills.daysLeft--;
      if (s.bills.daysLeft <= 0) this.runRepo();
      else this.emit('billWarn', { amount: s.bills.amount, daysLeft: s.bills.daysLeft, stage: this.billStage() });
    }
    if ((s.day - 1) % b.bills.every === 0) {
      const v = Math.round(b.bills.base + this.houseValue() * b.bills.perValue);
      if (s.bills?.late) s.bills.next = (s.bills.next || 0) + v; // the overdue one is settled first
      else if (s.bills) s.bills.amount += v;
      else s.bills = { amount: v, daysLeft: b.bills.graceDays ?? 3 };
      if (!s.bills.late) this.emit('bill', { amount: s.bills.amount, daysLeft: s.bills.daysLeft, stage: this.billStage() });
    }
    stepYard(this);
    for (const o of s.objects) {
      if (this.item(o).care && !o.dirty && this.rand() < 0.3) o.dirty = true;
    }
    if (s.day >= 3 && this.rand() < (b.quirks?.windfallChance ?? 0.08)) this.triggerWindfall();
  }
  live(p, dt) {
    const s = this.s, b = this.data.balance, w = b.work, trait = this.data.people.traits[p.trait], act = p.cur?.phase === 'do' ? this.data.actions[p.cur.action] : null;
    const per = p.personality || {};
    // a shift has a fixed price: it is spread over the hours between boarding and the way home
    let shiftCost = null, shiftGain = null, shiftLen = 1;
    if (p.away && p.job) { const js = this.jobSchedule(p); shiftLen = Math.max(30, p.shift + ((js.end - s.min + 1440) % 1440)); shiftCost = this.shiftDrain(p); shiftGain = w.tones[p.workTone]?.gain; }
    const pDecay = {
      social: 0.78 + (per.outgoing ?? 5) * 0.05, // 0.78x..1.28x
      energy: 1.22 - (per.active ?? 5) * 0.04,   // 1.22x..0.82x
    };
    const pGain = {
      social: 0.85 + (per.outgoing ?? 5) * 0.05, // 0.85x..1.35x
      fun: 0.85 + (per.playful ?? 5) * 0.045,    // 0.85x..1.30x
    };
    if (p.age === 'elder') { pDecay.energy *= b.elder?.energyDecay ?? 1; pGain.social *= b.elder?.socialGain ?? 1; }
    for (const n of b.needs) {
      if (shiftCost) { p.needs[n.id] = clamp(p.needs[n.id] + ((shiftGain?.[n.id] || 0) - (shiftCost[n.id] || 0)) / shiftLen * dt); continue; }
      let k = n.decay * (pDecay[n.id] ?? (trait.decay[n.id] ?? 1));
      if (p.away) {
        k *= b.school?.needDrift?.[n.id] ?? 1;
      } else if (act?.rest) k *= 0.45;
      if (p.expecting) k *= b.baby.expecting.decay[n.id] ?? 1;
      if (act?.gain[n.id] > 0) k = 0;
      p.needs[n.id] = clamp(p.needs[n.id] - k * dt);
    }
    if (p.away) {
      p.shift += dt;
      if (p.age === 'child') {
        const sc = b.school || { start: 480, end: 870, leave: 30 };
        if (s.min >= sc.end || s.min < sc.start - sc.leave - 1) this.comeHome(p);
      } else {
        const js = this.jobSchedule(p);
        if ((p.shift >= 30 && inWindow(s.min, js.end, 60)) || p.shift >= js.dur + 60) this.comeHome(p);
      }
      return;
    }
    if (p.inCrisis) return;
    if (p.inPool) {
      if (!this.s.lot?.pool?.length) { p.inPool = false; p.poolTrapped = false; }
      else if (this.hasPoolLadder() && p.poolTrapped) {
        p.inPool = false; p.poolTrapped = false;
        const ex = this.poolExitSpot(); p.x = ex.x; p.y = ex.y;
        this.emit('poolEscaped', { pid: p.id, name: p.name });
      } else if (!this.hasPoolLadder()) {
        p.poolTrapped = true;
        p.needs.energy = clamp(p.needs.energy - 0.55 * dt);
        if (p.needs.energy <= 0) {
          const adultsLeft = s.people.filter(x => x.age !== 'child').length;
          p.inPool = false; p.poolTrapped = false;
          const ex = this.poolExitSpot(); p.x = ex.x; p.y = ex.y;
          if (s.cozyMode || p.age === 'child' || adultsLeft <= 1) {
            p.needs.energy = 45; this.stop(p);
            this.emit('poolRescue', { pid: p.id, name: p.name });
          } else {
            this.emit('poolDrown', { pid: p.id, name: p.name });
            this.triggerCrisis(p, 'drown');
          }
          return;
        }
      }
    }
    if ('bladder' in p.needs && p.needs.bladder <= 0 && p.cur?.action !== 'use_toilet') {
      p.needs.bladder = 75;
      p.needs.clean = clamp(p.needs.clean - 40);
      p.needs.fun = clamp(p.needs.fun - 20);
      p.needs.social = clamp(p.needs.social - 15);
      const mess = s.objects.find(o => this.indoor(o.x, o.y) && !this.item(o).flat && !o.dirty && Math.abs(o.x - p.x) + Math.abs(o.y - p.y) <= 3) || s.objects.find(o => o.type === 'toilet' || o.type === 'toilet_deluxe');
      if (!addStain(this, p.x, p.y, 'pee') && mess) mess.dirty = true;
      this.stop(p);
      this.emit('bladderAccident', { pid: p.id, name: p.name });
      return;
    }
    if (p.age !== 'child') {
      if (p.needs.hunger <= 0) {
        p.crisisMin = (p.crisisMin || 0) + dt;
        if (p.crisisMin >= (b.crisis?.starveMin ?? 180)) { this.triggerCrisis(p); return; }
      } else if (p.needs.hunger > 5) p.crisisMin = 0;
    }
    if (p.age === 'child') {
      const sc = b.school || { start: 480, end: 870, leave: 30, carpoolWait: 60 };
      const busStart = sc.start - sc.leave, busEnd = busStart + (sc.carpoolWait ?? 60);
      if (this.workday() && s.min >= busStart && s.min < busEnd && p.workedDay !== s.day && p.cur?.action !== 'school') {
        p.workedDay = s.day; if (p.cur) this.stop(p); p.queue.unshift({ action: 'school', auto: false });
      }
      if (this.workday() && s.min >= busEnd && p.workedDay === s.day && p.attendedDay !== s.day && p.missedDay !== s.day) {
        if (p.cur?.action === 'school') this.stop(p);
        p.queue = p.queue.filter(q => q.action !== 'school');
        p.missedDay = s.day;
        if (p.school) {
          p.school.missedSchool = (p.school.missedSchool || 0) + 1;
          p.school.gradeXp = clamp(p.school.gradeXp - 14);
          const grade = this.schoolGrade(p);
          if (grade === 'F') p.school.fStreak = (p.school.fStreak || 0) + 1;
          if (grade === 'F' && p.school.fStreak >= (sc.militaryDays ?? 2)) schoolFailed(this, p);
          else {
            this.emit('schoolWarn', { pid: p.id, name: p.name, grade, missed: p.school.missedSchool });
          }
        }
      }
    }
    if (p.job && p.attendedDay !== s.day && this.worksToday(p)) {
      const js = this.jobSchedule(p);
      const carActive = inWindow(s.min, js.carStart, js.wait);
      const carEnded = inWindow(s.min, (js.carStart + js.wait) % 1440, 60);
      if (carActive && p.paidDayOff && p.paidDayOff <= s.day) {
        p.paidDayOff = 0; p.offDay = s.day; this.emit('paidDayOff', { pid: p.id }); this.earn(this.jobPay(p.job.id, p.job.level), 'work');
      } else if (carActive && p.workedDay !== s.day && p.cur?.action !== 'work') {
        p.workedDay = s.day; if (p.cur) this.stop(p); p.queue.unshift({ action: 'work', auto: false });
        this.emit('carpool', { pid: p.id, kind: 'arrive', car: this.carpoolName(p) });
      } else if (carActive && p.cur?.action !== 'work' && p.carWarnDay !== s.day && this.carpoolLeftMin(p) <= w.carpoolWarn) {
        p.carWarnDay = s.day; this.emit('carpool', { pid: p.id, kind: 'warn', car: this.carpoolName(p) });
      }
      if (carEnded && p.workedDay === s.day && p.missedDay !== s.day) {
        if (p.cur?.action === 'work') this.stop(p);
        p.queue = p.queue.filter(q => q.action !== 'work');
        p.missedDay = s.day; p.missedWork = (p.missedWork || 0) + 1; p.job.streak = 0;
        if (p.missedWork >= (w.missMax ?? 2)) this.fire(p, 'missed');
        else { this.addPerformance(p, w.missPerf); this.emit('workMissed', { pid: p.id, penalty: 'warn', count: p.missedWork }); }
      }
    }
    const c = p.cur;
    if (!c) {
      if (p.queue.length) { this.begin(p, p.queue.shift()); return; }
      if ((p.idle += dt) >= b.idleWait) { p.idle = 0; const q = this.think(p); if (q) this.begin(p, q); else if (this.rand() < 0.4) this.wander(p); }
      return;
    }
    c.t += dt;
    if (c.phase === 'wait') { if (c.t > 60) this.stop(p); return; }
    if (c.phase === 'walk') {
      if (c.doorWait > 0) { c.doorWait = Math.max(0, c.doorWait - dt); if (c.doorWait <= 0 && !c.path.length) this.arrive(p); return; }
      if (c.lastX === undefined) { c.lastX = Math.round(p.x); c.lastY = Math.round(p.y); }
      let left = b.walk * (0.85 + (per.active ?? 5) * 0.035) * (this.data.actions[c.action]?.run ? 1.7 : 1) * (p.age === 'elder' ? b.elder?.walk ?? 1 : 1) * (bellyOf(this.data, p) === 2 ? b.baby.expecting.walk : 1) * dt;
      while (left > 0 && c.path.length) {
        const [x, y, nfl = 0] = c.path[0], curFl = p.fl || 0;
        if (nfl !== curFl) {
          // Stair portal traversal: fixed 3-tile walk distance with smooth z interpolation
          if (!p.stair) {
            const st = this.stairsList().find(s => {
              const sg = stairGeo(s.x, s.y, s.rot);
              return (curFl === 0 && sg.entry[0] === Math.round(p.x) && sg.entry[1] === Math.round(p.y) && sg.landing[0] === x && sg.landing[1] === y)
                || (curFl === 1 && sg.landing[0] === Math.round(p.x) && sg.landing[1] === Math.round(p.y) && sg.entry[0] === x && sg.entry[1] === y);
            });
            const sg = st ? stairGeo(st.x, st.y, st.rot) : null;
            p.stair = { id: st?.id || 0, up: nfl > curFl, dist: 0, total: 3, from: [p.x, p.y], to: [x, y], foot: sg?.foot || [p.x, p.y], head: sg?.head || [x, y] };
            p.dir = sg ? (nfl > curFl ? sg.climbDir : sg.downDir) : p.dir;
            this.emit('stairStep', { pid: p.id, up: nfl > curFl, fl: nfl });
          }
          const need = p.stair.total - p.stair.dist;
          if (need <= left) {
            p.x = x; p.y = y; p.fl = nfl; p.stair = null;
            c.lastX = x; c.lastY = y;
            left -= need; c.path.shift();
          } else {
            p.stair.dist += left;
            const prog = p.stair.dist / p.stair.total;
            p.x = p.stair.from[0] + (p.stair.to[0] - p.stair.from[0]) * prog;
            p.y = p.stair.from[1] + (p.stair.to[1] - p.stair.from[1]) * prog;
            left = 0;
          }
          continue;
        }
        const dx = x - p.x, dy = y - p.y, d = Math.abs(dx) + Math.abs(dy);
        if (d > 1e-6) p.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3;
        if (d <= left) {
          const crossed = this.doorAtEdge(c.lastX, c.lastY, x, y, curFl);
          c.lastX = x; c.lastY = y;
          p.x = x; p.y = y; left -= d; c.path.shift();
          if (crossed?.kind === 'door') { c.doorWait = b.doors?.doorDelay ?? 3.5; break; }
        } else { p.x += Math.sign(dx) * Math.min(Math.abs(dx), left); p.y += Math.sign(dy) * Math.min(Math.abs(dy), left); left = 0; }
      }
      if (!c.path.length && !(c.doorWait > 0)) this.arrive(p);
      return;
    }
    if (c.pair && pairWaits(this, p, dt)) return;
    const a = this.data.actions[c.action];
    const obj = c.obj !== undefined ? this.obj(c.obj) : null;
    if ((c.action === 'cook' || c.action === 'serve_meal') && obj) {
      if (this.s.objects.some(q => (q.type === 'counter' || q.type === 'counter_marble') && Math.abs(q.x - obj.x) + Math.abs(q.y - obj.y) <= 2)) {
        c.t += dt * (b.doors?.kitchenBonus ?? 0.2);
      }
      if (this.s.objects.some(q => this.item(q).aura?.type === 'cookSpeed' && !q.broken && Math.abs(q.x - obj.x) + Math.abs(q.y - obj.y) <= 3)) {
        c.t += dt * 0.3;
      }
    }
    if (obj && this.item(obj).groupAct) {
      const cast = this.s.guests.length ? [...this.s.people, ...this.s.guests] : this.s.people;
      const mates = cast.filter(q => q.id !== p.id && q.cur?.obj === obj.id && q.cur?.phase === 'do');
      if (mates.length) {
        p.needs.social = clamp(p.needs.social + 0.35 * dt);
        p.needs.fun = clamp(p.needs.fun + 0.25 * dt);
        const guests = mates.filter(m => isGuestId(m.id));
        if (guests.length) for (const g of guests) {
          const nb = this.s.neighbors?.[g.vid];
          if (nb) {
            const compat = zodiacCompat(this.data, p.zodiac, g.zodiac);
            nb.bond = clamp(nb.bond + 0.14 * dt * (compat > 0 ? 1.3 : compat < 0 ? 0.75 : 1), -100, 100);
          }
        } else {
          this.s.bond = clamp(this.s.bond + 0.08 * dt);
        }
      }
    }
    const objMult = obj ? (this.item(obj).mult || 1) : 1;
    for (const [k, g] of Object.entries(a.gain)) p.needs[k] = clamp(p.needs[k] + g * dt * (g > 0 ? (pGain[k] ?? (trait.gain[k] ?? 1)) * (c.quality ?? 1) * objMult : 1));
    if (trait.eatFun && a.pose === 'eat') p.needs.fun = clamp(p.needs.fun + trait.eatFun * dt);
    if (a.skill) { const was = Math.floor(p.skills[a.skill]), sage = this.hasRewardItem('origami_sage') ? 1.15 : 1; p.skills[a.skill] = Math.min(b.skillMax, p.skills[a.skill] + b.skillPerMin * dt * (trait.learn ?? 1) * sage / (1 + p.skills[a.skill] * 0.25)); if (Math.floor(p.skills[a.skill]) > was) this.emit('skill', { pid: p.id, skill: a.skill, level: was + 1 }); }
    if (c.lead) return; // the one who asked ends the scene
    if (a.until ? c.t >= a.min && p.needs[a.until] >= 98 : c.t >= a.min) this.finish(p);
  }
  wander(p) { const f = this.grid.flood(Math.round(p.x), Math.round(p.y), p.fl || 0), near = []; f.dist.forEach((d, k) => { if (d > 0 && d < 6) near.push(k); }); if (near.length) { const [x, y, fl] = this.grid.xyf(near[Math.floor(this.rand() * near.length)]); this.begin(p, { action: 'walk', x, y, fl, auto: true }); } }
  comeHome(p) {
    const shift = p.shift;
    const gate = this.lotSpec().gate;
    p.away = false; p.shift = 0; p.x = gate.x; p.y = gate.y; p.fl = 0; p.stair = null; p.dir = 3; p.idle = 0; this.agesDue = true;
    if (p.outfitSlot === 'party' || p.outfitSlot === 'work') this.wearSlot(p.id, 'everyday', true);
    if (p.age === 'child' && p.school) {
      const sc = this.data.balance.school || {}, mood = this.mood(p);
      const rawGain = (p.school.homeworkDone ? 12 : -4) + (mood >= 60 ? 8 : mood < 35 ? -6 : 2);
      const gain = rawGain > 0 && this.hasRewardItem('honor_certificate') ? Math.round(rawGain * 1.2) : rawGain;
      p.school.gradeXp = clamp(p.school.gradeXp + gain);
      p.school.missedSchool = 0;
      const grade = this.schoolGrade(p);
      this.emit('schoolReturn', { pid: p.id, name: p.name, grade });
      if (grade === 'A') {
        p.school.fStreak = 0;
        const reward = sc.honorReward ?? 120;
        this.earn(reward, 'school'); this.stat('honors');
        this.emit('schoolHonor', { pid: p.id, name: p.name, reward });
      } else if (grade === 'F') {
        p.school.fStreak = (p.school.fStreak || 0) + 1;
        if (p.school.fStreak >= (sc.militaryDays ?? 2)) schoolFailed(this, p);
        else {
          this.emit('schoolWarn', { pid: p.id, name: p.name, grade });
        }
      } else {
        p.school.fStreak = 0;
      }
      return;
    }
    if (!p.job) { this.emit('home', { pid: p.id, eventChance: 0 }); return; }
    const w = this.data.balance.work, js = this.jobSchedule(p), tone = w.tones[p.workTone] || w.tones.normal;
    const full = clamp(shift / js.dur, 0, 1), boardMood = p.boardMood ?? this.mood(p), jobId = p.job.id;
    p.missedWork = 0;
    this.earn(this.jobPay(jobId, p.job.level) * full, 'work'); this.stat('worked');
    this.addPerformance(p, tone.perf * full);
    if (tone.slack && this.rand() < w.caughtChance) { this.addPerformance(p, w.caughtPerf); this.emit('caught', { pid: p.id, amount: w.caughtPerf }); }
    if (tone.slack && boardMood < w.demoteMood) this.demote(p, 'mood');
    else if (p.job.level < w.maxLevel) {
      const req = this.promoReq(p);
      p.job.streak = req.ok && !tone.slack ? p.job.streak + 1 : 0;
      if (req.ok && (p.job.xp >= w.promote || (p.job.level >= w.highRank && p.job.streak >= w.fastTrackDays))) this.promote(p);
      else if (p.job.xp >= w.promote) this.emit('promoBlocked', { pid: p.id, missing: req.missing });
    } else if (!p.hopOffer) {
      const spread = w.hop.maxDays - w.hop.minDays + 1;
      if (!p.job.hopAt) p.job.hopAt = w.hop.minDays + Math.floor(this.rand() * spread);
      if (++p.job.top >= p.job.hopAt) { p.job.top = 0; p.job.hopAt = 0; if (this.rand() < w.hop.chance) this.careerHop(p); }
    }
    p.boardMood = null;
    this.emit('home', { pid: p.id, job: jobId, eventChance: p.job ? tone.event : 0 });
  }
  progress(m) { const s = this.s; return m.stat === 'bond' ? s.bond : m.stat === 'day' ? s.day : m.stat === 'skill' ? Math.max(...s.people.flatMap(p => Object.values(p.skills))) : s.stats[m.stat] || 0; }
  remember() { for (const m of this.data.memories) if (!this.s.memories[m.id] && this.progress(m) >= m.goal) { this.s.memories[m.id] = this.s.day; this.s.money += m.money; this.emit('memory', { id: m.id }); } }
}
export { turn };
