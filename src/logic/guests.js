// Guests and passers-by. Pure logic: no Pixi, no DOM. Numbers live in data/balance.json (guests), actions in data/actions.json.
// A guest is one neighbour on the lot. mode: walk = strolls past, wagon = waits at the door on move-in day, drop = a friend knocks uninvited, visit = in the house, party = invited to a party.
// They sit in state.guests with ids v, v1, v2... and are never saved: a reload finds the lot without guests.

import { afterTalk, afterVisit, memoryBlocks, newStreet, newStreetHome, notNow, phoneRefusal, sanitizeStreet, stepDuo, stepStreet } from './street.js';

const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
const IDS = ['v', 'v1', 'v2', 'v3', 'v4', 'v5', 'v6', 'v7', 'v8', 'v9'];
const TAG_MAX = 4;
const cfg = sim => sim.data.balance.guests;
export const now = s => s.day * 1440 + s.min;
export const cell = g => [Math.round(g.x), Math.round(g.y)];

export const isGuestId = id => typeof id === 'string' && id[0] === 'v';
export const guestById = (s, id) => (s.guests || []).find(g => g.id === id) || (id === 'v' ? insideGuests(s)[0] : null) || null;
export const insideGuests = s => (s.guests || []).filter(g => g.mode !== 'walk');
export const visiting = s => (s.guests || []).filter(g => g.mode === 'visit' || g.mode === 'party');
export const newLife = (pending = true, seed = 0) => ({ wagon: pending ? 'pending' : 'done', wagonDay: 1, day: 0, walks: [], seed: (0x51f3 + Math.imul(seed, 0x9e3779b1)) >>> 0, ...newStreet() });

// `visitor` stays as the short way to say "the first guest"; setting null clears the lot.
export function installVisitor(s) {
  const was = s.visitor; s.guests ??= was ? [was] : [];
  Object.defineProperty(s, 'visitor', { configurable: true, enumerable: false, get() { return insideGuests(this)[0] ?? null; }, set(v) { this.guests = v ? [v] : []; } });
}

// Repairs the saved part: the move-in welcome, today's walkers and what each neighbour remembers.
export function sanitizeLife(raw, day, vids = new Set()) {
  const l = newLife(false); if (!raw || typeof raw !== 'object') return l;
  if (raw.wagon === 'pending' || raw.wagon === 'here') l.wagon = 'pending';
  l.wagonDay = Number.isFinite(raw.wagonDay) ? clamp(Math.floor(raw.wagonDay), 1, day + 1) : day;
  l.day = Number.isFinite(raw.day) ? clamp(Math.floor(raw.day), 0, day) : 0;
  l.walks = Array.isArray(raw.walks) ? raw.walks.filter(Number.isFinite).map(m => clamp(m, 0, 1439)).slice(0, 6) : [];
  if (Number.isFinite(raw.seed)) l.seed = raw.seed >>> 0;
  return Object.assign(l, sanitizeStreet(raw, day, vids));
}
export const sanitizeTags = (raw, day) => (Array.isArray(raw) ? raw.filter(t => typeof t?.tag === 'string' && Number.isFinite(t.until) && t.until >= day).slice(-TAG_MAX).map(t => ({ tag: t.tag.slice(0, 24), until: Math.min(Math.floor(t.until), day + 60) })) : []);
export function pruneMemoryTags(neighbors, day) {
  if (!neighbors || typeof neighbors !== 'object') return 0;
  let removed = 0;
  for (const nb of Object.values(neighbors)) {
    if (!nb || typeof nb !== 'object') continue;
    const raw = [
      ...(Array.isArray(nb.tags) ? nb.tags : []),
      ...(Array.isArray(nb.memoryTags) ? nb.memoryTags : []),
    ];
    const active = sanitizeTags(raw, day);
    removed += Math.max(0, raw.length - active.length);
    nb.tags = active;
    if ('memoryTags' in nb) delete nb.memoryTags;
  }
  return removed;
}
export const hasTag = (sim, vid, tag) => Boolean(sim.s.neighbors?.[vid]?.tags?.some(t => t.tag === tag && t.until >= sim.s.day));
export function addTag(sim, vid, tag, days) {
  const nb = sim.s.neighbors?.[vid]; if (!nb) return;
  nb.tags = [...(nb.tags || []).filter(t => t.tag !== tag && t.until >= sim.s.day), { tag, until: sim.s.day + days }].slice(-TAG_MAX);
}

// The street has its own dice, so walkers never change what happens to the household.
export function rand(sim) { const l = sim.s.life; l.seed = (l.seed + 0x6d2b79f5) >>> 0; let t = Math.imul(l.seed ^ (l.seed >>> 15), 1 | l.seed); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
export const pick = (sim, list) => list[Math.floor(rand(sim) * list.length)];

// ---- who may do what ----
export const isClose = (sim, g) => g.age !== 'child' && sim.neighborBond(g.vid) >= cfg(sim).closeBond;
export function mayUse(sim, g, action) {
  const rule = cfg(sim).allow[action];
  if (!rule) return false;
  if (rule === 'close') return isClose(sim, g);
  if (rule === 'hungry') return isClose(sim, g) && g.needs.hunger < cfg(sim).fridgeBelow;
  if (rule === 'neat') return (g.personality?.neat ?? 5) >= 7 || isClose(sim, g);
  if (rule === 'stay') return Boolean(g.stay);
  if (rule === 'child') return g.age === 'child';
  return true;
}
// What the player may ask of this guest.
export function guestOffers(sim, g, id, a) {
  if (!g) return false;
  if (sim.s._communityLot && (a.guest === 'stay' || a.guest === 'leave' || a.guest === 'in' || a.guest === 'meal')) return false;
  const modes = a.modes || ['visit', 'party'];
  if (!modes.includes(g.mode)) return false;
  if (g.mode === 'walk' && a.met !== undefined && a.met !== Boolean(g.met)) return false;
  if (a.calm) return Boolean(g.row);
  if (a.sorry) return hasTag(sim, g.vid, 'slapped_or_fought');
  return id !== 'comfort';
}
export function guestBlocked(sim, g, id, a) {
  if (g?.leaving) return 'กำลังกลับบ้าน';
  if (sim.s._communityLot && a.propose) return 'ชวนมาที่บ้านก่อนค่อยขอแต่งงานนะ';
  const past = memoryBlocks(sim, g, id, a); if (past) return past;
  if (a.guest === 'in') {
    if (sim.neighborBond(g.vid) < cfg(sim).refuseBond) return 'ยังเคืองอยู่ ไม่อยากเข้าบ้าน';
    if (visiting(sim.s).length >= cfg(sim).max) return `แขกเต็มบ้านแล้ว (สูงสุด ${cfg(sim).max} คน)`;
  }
  if (a.guest === 'stay') {
    if (g.age === 'child') return 'เด็กต้องกลับไปนอนบ้าน';
    if (g.stay) return 'ชวนค้างไว้แล้ว';
    if (!isClose(sim, g)) return `ต้องสนิทกัน ${cfg(sim).closeBond}`;
    if (!sim.s.objects.some(o => !o.broken && !o.fire && sim.item(o).actions?.includes('sleep'))) return 'ยังไม่มีเตียง';
  }
  return null;
}

// ---- coming and going ----
export const headcount = sim => sim.s.people.filter(p => !p.away).length + sim.s.guests.length + sim.s.npcs.length;
export function addGuest(sim, tpl, mode, at) {
  const s = sim.s, id = (mode === 'walk' ? [...IDS].reverse() : IDS).find(i => !s.guests.some(g => g.id === i)); if (!id) return null;
  const g = {
    ...sim.guestBody(tpl), id, mode, x: at.x, y: at.y, dir: at.dir ?? 3, cur: null, idle: 0, on: null, away: false, leaving: false, fade: 0,
    needs: Object.fromEntries(sim.data.balance.needs.map(n => [n.id, 65 + Math.floor(rand(sim) * 21)])),
    score: sim.hasRewardItem?.('golden_flamingo') ? 6 : 0, marks: {}, hurt: 0, enteredAt: now(s), leaveAt: now(s) + cfg(sim).stayMin, noToilet: 0, alone: 0, roomT: 0,
  };
  s.guests.push(g); return g;
}
export function dropGuest(sim, id) {
  const s = sim.s; s.guests = s.guests.filter(g => g.id !== id);
  for (const p of s.people) { if (p.cur?.mate === id) sim.stop(p); p.queue = p.queue.filter(q => q.person !== id); }
}
export function edgeSpawn(sim) {
  const { gate, rows, cols } = sim.lotSpec(), f = sim.grid.flood(gate.x, gate.y);
  const edges = [0, cols - 1].filter(x => f.dist[sim.grid.k(x, rows - 1)] >= 0);
  return edges.length ? { x: pick(sim, edges), y: rows - 1 } : { ...gate };
}
export function walkTo(sim, g, x, y, extra = {}) {
  const fl = extra.fl === 1 ? 1 : 0;
  const f = sim.grid.flood(...cell(g), g.fl || 0); if (f.dist[sim.grid.k(x, y, fl)] < 0) return false;
  g.cur = { action: 'walk', phase: 'walk', t: 0, auto: true, path: sim.grid.path(f, x, y, fl), face: g.dir, ...extra }; g.on = null; return true;
}
function goInside(sim, g) {
  const { rows } = sim.lotSpec(), f = sim.grid.flood(...cell(g), g.fl || 0), spots = [];
  f.dist.forEach((d, k) => { if (d >= 0 && d < 28) { const [x, y, fl] = sim.grid.xyf(k); if (fl === 0 && sim.indoor(x, y, 0) && y < rows - 1) spots.push([x, y, d]); } });
  spots.sort((a, b) => a[2] - b[2]);
  if (spots.length) { const [x, y] = pick(sim, spots.slice(0, 12)); walkTo(sim, g, x, y); }
}
// The neighbour is now a guest in the house.
export function enterHouse(sim, g, mode = 'visit') {
  const s = sim.s; g.mode = mode; g.met = true; g.enteredAt = now(s); g.leaveAt = now(s) + cfg(sim).stayMin - ((g.personality?.active ?? 5) <= 3 ? cfg(sim).tiredEarly : 0); g.leaving = g.gone = false; g.rest = 0; g.plan = null;
  const nb = s.neighbors[g.vid] || (s.neighbors[g.vid] = { bond: 10, visited: 0, married: false });
  nb.visited++; sim.touchNeighbor(g.vid);
  if (!g.cur || g.cur.mate === undefined) { g.cur = null; goInside(sim, g); }
  if (nb.bond >= (sim.data.balance.work.friendBond ?? 50) && !g.gave) { g.gave = true; s.leftovers = Math.min(20, s.leftovers + 1); sim.emit('visitorGift', { vid: g.vid, name: g.name }); }
  sim.emit('visitor', { kind: 'arrive', id: g.id, name: g.name, vid: g.vid, again: hasTag(sim, g.vid, 'great_visit') });
}
export function invite(sim, tpl, mode = 'visit') {
  const old = sim.s.guests.find(g => g.vid === tpl.id);
  const g = old || addGuest(sim, tpl, mode, edgeSpawn(sim)); if (!g) return null;
  if (g.cur?.mate !== undefined) { const p = sim.person(g.cur.mate); if (p) sim.stop(p); g.cur = null; }
  enterHouse(sim, g, mode); return g;
}
export function canInvite(sim, tpl) {
  const s = sim.s, c = cfg(sim), here = s.guests.find(g => g.vid === tpl.id);
  if (here?.leaving && here.mode !== 'walk') return `${tpl.name} กำลังเดินกลับบ้าน`;
  if (here?.mode === 'wagon' || here?.mode === 'drop') return `${tpl.name} ยืนรออยู่หน้าประตูบ้านแล้ว`;
  if (here && here.mode !== 'walk') return `${tpl.name} อยู่ที่บ้านแล้ว`;
  const cold = phoneRefusal(sim, tpl); if (cold) return cold;
  if (s.min < c.inviteFrom || s.min > c.inviteTo) return 'ดึกเกินไปแล้ว ชวนพรุ่งนี้นะ';
  if (tpl.age === 'child' && s.min > c.lateChild - 60) return 'เย็นแล้ว เด็กต้องกลับบ้านก่อน 2 ทุ่ม';
  if (!s.people.some(p => !p.away)) return 'ไม่มีใครอยู่บ้านรับแขก';
  if (visiting(s).length >= c.max) return `แขกเต็มบ้านแล้ว (สูงสุด ${c.max} คน)`;
  return null;
}

// ---- visit score ----
export function mark(sim, g, key) {
  const r = cfg(sim).score[key]; if (!r || g.mode === 'walk' || g.leaving) return;
  if ((g.marks[key] || 0) >= r.max) return;
  g.marks[key] = (g.marks[key] || 0) + 1; g.score += r.n;
}
// Called when a household member ends a talk with a guest. delta = how much the bond moved.
export function talked(sim, g, action, a, delta) {
  afterTalk(sim, g, a);
  if (g.mode === 'walk') { g.rest = cfg(sim).linger; if (action === 'greet') { g.met = true; sim.touchNeighbor(g.vid); sim.emit('guestMet', { id: g.id, vid: g.vid, name: g.name }); } return; }
  if (action === 'welcome_in') { openDoor(sim); return; }
  if (a.calm || a.sorry || a.gift) return;
  if (action === 'share_meal') { mark(sim, g, 'eat'); return; }
  if (delta >= 8) mark(sim, g, 'chatGreat'); else if (delta > 0) mark(sim, g, 'chat');
  if (delta < 0) { mark(sim, g, 'rude'); g.hurt -= delta; if (a.fight || g.hurt >= cfg(sim).stormAt) storm(sim, g); }
}
export const upset = (sim, g, amount) => { mark(sim, g, 'rude'); g.hurt += amount; if (g.hurt >= cfg(sim).stormAt) storm(sim, g); };
function storm(sim, g) { g.cur = null; g.on = null; startLeave(sim, g, 'storm'); }

// ---- leaving ----
const WORST = { rude: 'rude', noToilet: 'toilet', bladder: 'toilet', hungry: 'hunger', dirty: 'dirty', drab: 'dull', row: 'row' };
function verdict(sim, g, why) {
  if (why === 'storm') return { kind: 'storm', reason: 'rude' };
  if (['hunger', 'energy', 'toilet'].includes(why)) return { kind: g.score >= cfg(sim).great ? 'ok' : g.score < 0 ? 'bad' : 'ok', reason: why };
  if (g.score >= cfg(sim).great) return { kind: 'great', reason: null };
  if (g.score >= 0) return { kind: 'ok', reason: why === 'late' ? 'late' : why === 'alone' ? 'alone' : null };
  const bad = Object.keys(WORST).filter(k => g.marks[k]).sort((a, b) => cfg(sim).score[a].n * g.marks[a] - cfg(sim).score[b].n * g.marks[b])[0];
  return { kind: 'bad', reason: WORST[bad] || 'dull' };
}
export function startLeave(sim, g, why) {
  if (g.leaving) return;
  const s = sim.s, nb = s.neighbors?.[g.vid], wasIn = g.mode === 'visit' || g.mode === 'party';
  if (g.cur?.mate !== undefined) { const p = sim.person(g.cur.mate); if (p?.cur?.mate === g.id) sim.stop(p); }
  g.row = null;
  // A host in their own home does not storm out of their own house; they just end the interaction upset.
  if (g.hostNpc) {
    g.cur = null; g.on = null; g.pose = 'stand';
    if (nb && g.score < 0) nb.bond = clamp(nb.bond - cfg(sim).badBond, -100, 100);
    return;
  }
  if (wasIn) {
    const v = verdict(sim, g, why);
    if (nb && v.kind === 'great') { nb.bond = clamp(nb.bond + cfg(sim).greatBond, -100, 100); sim.stat('greatVisits'); }
    if (nb && (v.kind === 'bad' || (v.kind === 'storm' && g.score < 0))) nb.bond = clamp(nb.bond - cfg(sim).badBond, -100, 100);
    if (nb) afterVisit(sim, g, v.kind);
    sim.emit('guestBye', { id: g.id, vid: g.vid, name: g.name, why, score: Math.round(g.score), ...v });
  }
  g.leaving = true; g.why = why; g.left = 0; g.cur = null; g.on = null; g.inPool = false; g.wasIn = wasIn;
  g.x = Math.round(g.x); g.y = Math.round(g.y);
  const { rows, cols, gate } = sim.lotSpec(), f = sim.grid.flood(...cell(g));
  const to = [[0, rows - 1], [cols - 1, rows - 1], [gate.x, gate.y]].map(([x, y]) => ({ x, y, d: f.dist[sim.grid.k(x, y)] })).filter(e => e.d >= 0);
  const edge = to.filter(e => e.x !== gate.x).sort((a, b) => a.d - b.d)[0] || to[0];
  if (edge) walkTo(sim, g, edge.x, edge.y); else g.gone = true; // boxed in: fade away on the spot
}
export function askLeave(sim, g) {
  if (g.leaving) return { ok: false, reason: 'กำลังกลับอยู่แล้ว' };
  const nb = sim.s.neighbors?.[g.vid], soon = g.mode !== 'walk' && g.mode !== 'wagon' && now(sim.s) - g.enteredAt < 60;
  if (g.mode === 'drop') { notNow(sim, g); return { ok: true }; }
  if (g.mode === 'wagon') { endWagon(sim, 'sent'); return { ok: true }; }
  if (soon && nb) nb.bond = clamp(nb.bond - cfg(sim).earlyLeaveBond, -100, 100);
  startLeave(sim, g, 'asked');
  return { ok: true, soon };
}
// Things the player asks that need no walk: come in, stay the night, time to go, food is ready.
export function instant(sim, id, a, target) {
  if (a.guest === 'meal') return callMeal(sim, target.obj);
  const g = guestById(sim.s, target.person); if (!g) return { ok: false, reason: 'กลับไปแล้ว' };
  const why = a.guest === 'leave' ? null : guestBlocked(sim, g, id, a); if (why) return { ok: false, reason: why };
  if (a.guest === 'in') { if (g.cur?.mate !== undefined) { const p = sim.person(g.cur.mate); if (p) sim.stop(p); g.cur = null; } enterHouse(sim, g); return { ok: true, note: `${g.name} กำลังเข้าบ้าน` }; }
  if (a.guest === 'stay') { g.stay = true; sim.emit('guestStay', { id: g.id, vid: g.vid, name: g.name }); return { ok: true }; }
  const r = askLeave(sim, g); return r.ok ? { ok: true, note: r.soon ? `${g.name} เพิ่งมาเอง เลยน้อยใจนิดหน่อย (−${cfg(sim).earlyLeaveBond})` : null } : r;
}
function callMeal(sim, objId) {
  const o = sim.obj(objId); if (!o?.serving || o.serving.spoiled) return { ok: false, reason: 'ไม่มีอาหารพร้อมกินบนนี้' };
  const full = cfg(sim).fullAt; let n = 0;
  for (const p of sim.s.people) if (!p.away && p.needs.hunger < full && !p.queue.length && (!p.cur || p.cur.auto) && n < o.serving.portions) { if (sim.order(p.id, 'take_plate', { obj: o.id }).ok) n++; }
  for (const g of visiting(sim.s)) if (!g.leaving && g.needs.hunger < full && n < o.serving.portions && g.cur?.mate === undefined) { g.called = o.id; if (g.cur && g.cur.action !== 'use_toilet') { g.cur = null; g.on = null; } g.idle = 99; n++; }
  if (!n) return { ok: false, reason: 'ตอนนี้ยังไม่มีใครหิว' };
  sim.emit('mealCall', { id: o.id, n }); return { ok: true, note: `เรียกกินข้าว ${n} คน` };
}

// ---- move-in welcome ----
export function frontDoor(sim) {
  const { gate } = sim.lotSpec(), g = sim.grid, f = g.flood(gate.x, gate.y); let best = null;
  f.dist.forEach((d, k) => { if (d > 0 && (!best || d < best.d)) { const [x, y] = g.xy(k); if (sim.indoor(x, y)) best = { d, x, y }; } });
  if (!best) return null;
  const path = [[gate.x, gate.y], ...g.path(f, best.x, best.y)], out = path[path.length - 2]; if (!out) return null;
  const back = g.flood(...out), spots = [];
  back.dist.forEach((d, k) => { if (d >= 0 && d < 5) { const [x, y] = g.xy(k); if (!sim.indoor(x, y)) spots.push({ x, y, d }); } });
  return { in: best, spots: spots.sort((a, b) => a.d - b.d).slice(0, 3) };
}
export function wagonTeam(sim) {
  const { neighborhood: lots = [] } = sim.data.home, P = sim.data.people, s = sim.s, home = lots.find(l => l.id === s.lotId)?.map || { x: 50, y: 50 };
  const near = lots.filter(l => l.npcFamily && l.id !== s.lotId && !(s.evictedFamilies || []).includes(l.npcFamily)).sort((a, b) => Math.hypot((a.map?.x ?? 50) - home.x, (a.map?.y ?? 50) - home.y) - Math.hypot((b.map?.x ?? 50) - home.x, (b.map?.y ?? 50) - home.y));
  const folk = near.flatMap(l => (P.npcFamilies.find(f => f.id === l.npcFamily)?.members || [])).map(id => P.visitors.find(v => v.id === id)).filter(v => v && v.age !== 'child' && !s.neighbors[v.id]?.married && !s.guests.some(g => g.vid === v.id));
  const want = 2 + (rand(sim) < 0.5 ? 1 : 0), pool = folk.slice(0, 4), out = [];
  while (pool.length && out.length < want) out.push(...pool.splice(Math.floor(rand(sim) * pool.length), 1));
  return out;
}
export function startWagon(sim) {
  const door = frontDoor(sim), team = door ? wagonTeam(sim) : []; if (!team.length || !door.spots.length) return false;
  const at = edgeSpawn(sim);
  team.forEach((v, i) => { const g = addGuest(sim, v, 'wagon', at), spot = door.spots[i % door.spots.length]; if (!g) return; g.fade = -i * 0.9; g.wait = { ...spot, face: door.in }; g.basket = i === 0; walkTo(sim, g, spot.x, spot.y); });
  sim.s.life.wagon = 'here'; sim.wagon = { t: 0, knock: 0 };
  return true;
}
function openDoor(sim) {
  const s = sim.s, c = cfg(sim), team = s.guests.filter(g => g.mode === 'wagon'); if (!team.length) return;
  for (const g of team) { const nb = s.neighbors[g.vid]; if (nb) nb.bond = clamp(nb.bond + c.wagonBond[0] + Math.floor(rand(sim) * (c.wagonBond[1] - c.wagonBond[0] + 1)), -100, 100); g.gave = true; g.cur = null; enterHouse(sim, g); g.score += 6; }
  const spot = sim.placeServing('feast', c.wagonSnacks); if (!spot) s.leftovers = clamp(s.leftovers + c.wagonSnacks, 0, 20);
  s.life.wagon = 'done'; sim.wagon = null; sim.stat('welcomed');
  sim.emit('wagon', { kind: 'in', n: team.length, names: team.map(g => g.name), onTable: Boolean(spot) });
}
function endWagon(sim, kind) {
  const s = sim.s, team = s.guests.filter(g => g.mode === 'wagon' && !g.leaving);
  s.life.wagon = 'done'; sim.wagon = null; if (!team.length) return;
  s.leftovers = clamp(s.leftovers + cfg(sim).wagonLeft, 0, 20);
  for (const g of team) startLeave(sim, g, 'wagon');
  sim.emit('wagon', { kind, n: team.length, name: team[0].name, meals: cfg(sim).wagonLeft });
}
function stepWagon(sim, dt) {
  const s = sim.s, c = cfg(sim), l = s.life;
  if (l.wagon === 'pending') {
    if (s.day < l.wagonDay || s.min < c.wagonFrom || s.min > c.wagonTo || s.guests.length > 1 || s.objects.some(o => o.fire) || !s.people.some(p => !p.away)) return;
    if ((sim.wagonTry = (sim.wagonTry || 0) - dt) > 0) return;
    sim.wagonTry = 10; startWagon(sim); return; // an empty lot has no door to knock on yet: try again later
  }
  if (l.wagon !== 'here') return;
  const team = s.guests.filter(g => g.mode === 'wagon'); if (!team.length) { l.wagon = 'done'; sim.wagon = null; return; }
  if (!sim.wagon) sim.wagon = { t: 0, knock: 0 };
  if (!team.some(g => g.ready)) return;
  if (team.some(g => g.cur?.mate !== undefined)) return; // somebody is at the door
  sim.wagon.t += dt; sim.wagon.knock -= dt;
  if (sim.wagon.knock <= 0) { sim.wagon.knock = c.knockEvery; const g = team.find(q => q.ready); sim.emit('guestKnock', { id: g.id, vid: g.vid, name: g.name, n: team.length }); }
  if (sim.wagon.t >= c.wagonWait) endWagon(sim, 'left');
}

// ---- people strolling past ----
function planWalks(sim) {
  const s = sim.s, c = cfg(sim), l = s.life; if (l.day === s.day) return;
  l.day = s.day; const n = c.walks[0] + Math.floor(rand(sim) * (c.walks[1] - c.walks[0] + 1)), span = (c.walkTo - 60 - c.walkFrom) / n;
  l.walks = Array.from({ length: n }, (_, i) => Math.floor(c.walkFrom + span * (i + rand(sim) * 0.8))).filter(m => m >= s.min);
}
export function startWalk(sim, vid) {
  const s = sim.s, c = cfg(sim), { neighborhood: lots = [] } = sim.data.home, { cols, rows } = sim.lotSpec(), school = sim.data.balance.school || {};
  const gone = new Set(sim.data.people.npcFamilies.filter(f => (s.evictedFamilies || []).includes(f.id)).flatMap(f => f.members));
  const list = sim.data.people.visitors.filter(v => (vid ? v.id === vid : v.id !== sim.lastWalk) && !s.neighbors[v.id]?.married && !gone.has(v.id) && !s.guests.some(g => g.vid === v.id)
    && !(v.age === 'child' && (s.min > c.lateChild - 60 || (sim.workday() && s.min < (school.end ?? 870)))));
  if (!lots.length || !list.length) return null;
  const tpl = pick(sim, list), right = rand(sim) < 0.5, y = rows - 1, g = addGuest(sim, tpl, 'walk', { x: right ? 0 : cols - 1, y, dir: right ? 0 : 2 }); if (!g) return null;
  sim.lastWalk = tpl.id;
  const stops = rand(sim) < 0.5 ? [0.3, 0.7] : [0.25, 0.55, 0.8], rest = c.walkRest / stops.length;
  g.plan = [...stops, 1].map((q, i) => ({ x: Math.round((right ? q : 1 - q) * (cols - 1)), rest: i < stops.length ? rest : 0 }));
  sim.emit('walkBy', { id: g.id, vid: g.vid, name: g.name });
  return g;
}
function stepWalks(sim) {
  const s = sim.s, c = cfg(sim), l = s.life; planWalks(sim);
  if (!l.walks.length || s.min < l.walks[0]) return;
  if (s.min > l.walks[0] + 90) { l.walks.shift(); return; }
  if (s.people.some(p => sim.carpoolActive(p) || sim.schoolBusActive(p)) || headcount(sim) >= c.crowd || s.guests.filter(g => g.mode === 'walk').length >= 2) return;
  l.walks.shift(); startWalk(sim);
}
function strollOn(sim, g, dt) {
  if (g.rest > 0) { g.rest -= dt; g.idle += dt; return; }
  const next = g.plan?.shift(); if (!next) { startLeave(sim, g, 'past'); return; }
  g.rest = next.rest;
  if (!g.glared && hasTag(sim, g.vid, 'caught_cheating')) { g.glared = true; sim.emit('guestGlare', { id: g.id, name: g.name }); }
  const y = sim.lotSpec().rows - 1, f = sim.grid.flood(...cell(g)), k = sim.grid.k(next.x, y), path = f.dist[k] >= 0 ? sim.grid.path(f, next.x, y) : null;
  if (path && !path.some(([x, cy]) => sim.indoor(x, cy))) { g.cur = { action: 'walk', phase: 'walk', t: 0, auto: true, path, face: 3 }; return; }
  const straight = []; for (let x = Math.round(g.x), d = Math.sign(next.x - x) || 1; x !== next.x;) { x += d; straight.push([x, y]); }
  g.cur = { action: 'walk', phase: 'walk', t: 0, auto: true, path: straight, face: 3 };
}

// ---- a guest's own mind ----
const usable = (sim, g, flood, action) => sim.s.objects.filter(o => !o.broken && !o.fire && (action === 'take_plate' ? o.serving : sim.item(o).actions?.includes(action) && sim.slot(o) >= 0) && !sim.blocked(g, action, o))
  .map(o => ({ o, r: sim.route(g, flood, o, !sim.data.actions[action].on) })).filter(x => x.r).sort((a, b) => a.r.d - b.r.d);
function act(sim, g, flood, action) {
  if (!mayUse(sim, g, action)) return false;
  const spot = usable(sim, g, flood, action)[0];
  if (!spot) return false;
  return sim.begin(g, { action, obj: spot.o.id, auto: true });
}
function hint(sim, g, need) {
  if (g.hintAt && now(sim.s) - g.hintAt < 40) return; g.hintAt = now(sim.s);
  sim.emit('guestHint', { id: g.id, vid: g.vid, name: g.name, need });
}
// The household sleeps in its own beds first.
const spareBed = sim => { let free = 0; for (const o of sim.s.objects) if (!o.broken && !o.fire && sim.item(o).actions?.includes('sleep')) free += sim.item(o).slots - sim.s.guests.concat(sim.s.people).filter(q => q.cur?.obj === o.id).length; return free > sim.s.people.filter(p => !p.away && p.cur?.action !== 'sleep').length; };
export function decide(sim, g) {
  const s = sim.s, c = cfg(sim), n = g.needs, flood = sim.grid.flood(...cell(g)), night = s.min >= c.lateAdult || s.min < 360;
  if (n.bladder < c.toiletBelow) { if (act(sim, g, flood, 'use_toilet')) { g.noToilet = 0; return; } mark(sim, g, 'noToilet'); hint(sim, g, 'bladder'); }
  if (g.tidy !== undefined) { // tidy guests clear the table and do the dishes
    const o = sim.obj(g.tidy), dirty = o?.dirty && !o.serving && !sim.blocked(g, 'clean', o); g.tidy = undefined;
    if ((dirty && sim.begin(g, { action: 'clean', obj: o.id, auto: true })) || act(sim, g, flood, 'wash')) { sim.emit('guestDishes', { id: g.id, name: g.name }); return; }
  }
  const called = g.called !== undefined ? sim.obj(g.called) : null; g.called = undefined;
  if (called && !sim.blocked(g, 'take_plate', called) && sim.begin(g, { action: 'take_plate', obj: called.id, auto: true })) return;
  if (n.hunger < c.hungerBelow || (g.mode === 'party' && n.hunger < 70)) {
    if (act(sim, g, flood, 'take_plate')) return;
    if (n.hunger < c.hungerBelow) { if (s.leftovers > 0 && act(sim, g, flood, 'leftover')) return; if (act(sim, g, flood, 'snack')) return; hint(sim, g, 'hunger'); }
  }
  if (g.stay && (night || n.energy < 25)) { if ((spareBed(sim) && act(sim, g, flood, 'sleep')) || act(sim, g, flood, 'nap')) return; hint(sim, g, 'energy'); } // no free bed: the sofa will do
  else if (n.energy < 25) hint(sim, g, 'energy');
  if (n.clean < 30 && (act(sim, g, flood, 'shower') || act(sim, g, flood, 'wash'))) return;
  if ((g.personality?.neat ?? 5) >= 7 && rand(sim) < 0.35 && (act(sim, g, flood, 'clear_spoiled') || act(sim, g, flood, 'clean'))) return;
  if (rand(sim) < c.playChance) {
    const per = g.personality || {}, opts = [];
    for (const o of s.objects) {
      if (o.broken || o.fire || sim.slot(o) < 0) continue; const t = sim.item(o);
      for (const id of t.actions || []) {
        const like = c.play[id], a = sim.data.actions[id]; if (!like || a.cost || !mayUse(sim, g, id) || g.last === id || sim.blocked(g, id, o)) continue;
        const taste = like[0] ? Math.max(0.1, like[1] > 0 ? (per[like[0]] ?? 5) / 5 : 2 - (per[like[0]] ?? 5) / 5) : 1;
        const company = t.groupAct && s.people.some(p => p.cur?.obj === o.id && p.cur.phase === 'do') ? 1 + (per.outgoing ?? 5) / 4 : 1;
        const r = sim.route(g, flood, o, !a.on); if (r) opts.push({ v: taste * company * (0.6 + rand(sim) * 0.8) / (1 + r.d * 0.05), id, o });
      }
    }
    opts.sort((a, b) => b.v - a.v);
    if (opts[0] && sim.begin(g, { action: opts[0].id, obj: opts[0].o.id, auto: true })) { g.last = opts[0].id; return; }
  }
  let near = []; flood.dist.forEach((d, k) => { if (d > 0 && d < 5) { const [x, y] = sim.grid.xy(k); if (sim.indoor(x, y)) near.push([x, y]); } });
  if (near.length > 3 && (g.personality?.outgoing ?? 5) <= 3) { const crowd = ([x, y]) => Math.min(99, ...[...s.people, ...s.guests].filter(q => q !== g && !q.away).map(q => Math.abs(q.x - x) + Math.abs(q.y - y))); near = near.map(p => [p, crowd(p)]).sort((a, b) => b[1] - a[1]).slice(0, Math.ceil(near.length / 3)).map(q => q[0]); } // shy: a quiet corner
  if (near.length) walkTo(sim, g, ...pick(sim, near)); else if (!sim.indoor(...cell(g))) goInside(sim, g);
}
function begun(sim, g) {
  const c = g.cur, a = sim.data.actions[c.action], o = c.obj !== undefined ? sim.obj(c.obj) : null;
  c.phase = 'do'; c.t = 0; g.dir = c.face ?? g.dir;
  if (c.action === 'leftover') { if (sim.s.leftovers <= 0) { g.cur = null; return; } sim.s.leftovers--; }
  if (o && (a.on || a.seat)) { g.on = { obj: o.id, slot: c.slot }; g.dir = [1, 2, 3, 0][o.rot]; }
  if (a.poolEnter) g.inPool = true;
}
function done(sim, g) {
  const c = g.cur, o = c.obj !== undefined ? sim.obj(c.obj) : null, s = sim.s, neat = g.personality?.neat ?? 5;
  if (c.action === 'take_plate') { g.cur = null; g.on = null; if (!o?.serving) return; if (--o.serving.portions <= 0) o.serving = null; const seat = usable(sim, g, sim.grid.flood(...cell(g)), 'relax')[0]; sim.begin(g, { action: 'eat', obj: seat?.o.id, auto: true, from: o.id }); return; } // carry it to a free seat
  if (c.action === 'eat' && c.from !== undefined) { const o = sim.obj(c.from); if (o && neat <= 3 && !o.dirty) { o.dirty = true; sim.emit('guestMess', { id: g.id, name: g.name, obj: o.id }); } }
  if (c.action === 'leftover') { const seat = usable(sim, g, sim.grid.flood(...cell(g)), 'relax')[0]; g.cur = null; sim.begin(g, { action: 'eat', obj: seat?.o.id, auto: true }); return; }
  if (['eat', 'snack'].includes(c.action)) mark(sim, g, 'eat');
  if (o && c.action === 'use_toilet' && rand(sim) < 0.16 * (1.35 - neat * 0.07)) o.dirty = true;
  if (o && neat <= 3 && !o.dirty && ['wash', 'shower', 'take_bath'].includes(c.action) && rand(sim) < cfg(sim).splashOdds) { o.dirty = true; sim.emit('guestMess', { id: g.id, name: g.name, obj: o.id }); }
  if (neat >= 7 && c.action === 'eat') g.tidy = c.from ?? true;
  if (o && (c.action === 'clean' || c.action === 'clear_spoiled')) { if (o.serving?.spoiled) o.serving = null; o.dirty = false; sim.emit('cleaned', { id: o.id, pid: g.id, guest: g.name }); }
  if (cfg(sim).play[c.action]) mark(sim, g, 'fun');
  g.x = Math.round(g.x); g.y = Math.round(g.y); g.cur = null; g.on = null; g.idle = 0;
}
function watchVisit(sim, g, dt) {
  const s = sim.s, c = cfg(sim), n = g.needs, min = s.min, t = now(s);
  for (const need of sim.data.balance.needs) n[need.id] = clamp(n[need.id] - need.decay * c.decay * (g.cur?.action === 'sleep' ? 0.35 : need.id === 'energy' && (g.personality?.active ?? 5) <= 3 ? 1.35 : 1) * dt);
  // a member of another family we play: counted once per visit, when really inside (or settled in the yard of a house without rooms)
  if (!g.counted && String(g.vid).startsWith('pf_') && (sim.indoor(...cell(g)) || t - g.enteredAt >= 30)) { g.counted = true; sim.stat('familyVisits'); }
  if (n.hunger < 20) mark(sim, g, 'hungry');
  if (n.bladder < 15) mark(sim, g, 'bladder');
  if ((g.roomT += dt) >= c.roomEvery) {
    g.roomT = 0;
    if (sim.indoor(...cell(g))) { const pts = sim.roomScoreAt(g.x, g.y); if (pts >= c.niceRoom) mark(sim, g, 'room'); else if (pts < 0) mark(sim, g, 'drab'); }
    if (s.objects.filter(o => o.serving?.spoiled).length || s.objects.filter(o => o.dirty).length >= 3) mark(sim, g, 'dirty');
  }
  if (n.bladder < 10 && g.cur?.action !== 'use_toilet') g.noToilet += dt; else g.noToilet = 0;
  g.alone = s.people.some(p => !p.away && p.cur?.action !== 'sleep') || g.cur?.action === 'sleep' || (g.stay && (min >= c.lateAdult || min < 540)) ? 0 : g.alone + dt;
  const busy = g.cur?.mate !== undefined, eating = g.cur?.phase === 'do' && g.cur.action === 'eat' || g.cur?.action === 'take_plate';
  const late = g.party ? t >= g.party : g.stay ? false : min >= c.lateAdult || min < 300;
  if (g.age === 'child' && (min >= c.lateChild || min < 360)) return startLeave(sim, g, 'late');
  if (late) return startLeave(sim, g, 'late');
  if (g.noToilet > 30) return startLeave(sim, g, 'toilet');
  if (n.hunger < 15 && !eating) return startLeave(sim, g, 'hunger');
  if (n.energy < 15 && g.cur?.action !== 'sleep' && !g.stay) return startLeave(sim, g, 'energy');
  if (g.alone > 45) return startLeave(sim, g, 'alone');
  if (busy) return;
  if (g.stay) { if (t - g.enteredAt > 600 && min >= 540 && min < 720) startLeave(sim, g, 'morning'); return; }
  if (!g.party && t >= g.leaveAt) startLeave(sim, g, 'time');
}
export function move(sim, g, dt) {
  const c = g.cur, slow = g.mode === 'walk' && !g.leaving ? cfg(sim).strollPace : g.why === 'storm' ? 1.5 : 1;
  let left = sim.data.balance.walk * (0.85 + (g.personality?.active ?? 5) * 0.035) * slow * dt;
  while (left > 0 && c.path.length) {
    const [x, y, nfl = 0] = c.path[0], curFl = g.fl || 0;
    if (nfl !== curFl) {
      if (!g.stair) g.stair = { up: nfl > curFl, dist: 0, total: 3, from: [g.x, g.y], to: [x, y] };
      const need = g.stair.total - g.stair.dist;
      if (need <= left) { g.x = x; g.y = y; g.fl = nfl; g.stair = null; left -= need; c.path.shift(); }
      else { g.stair.dist += left; const prog = g.stair.dist / g.stair.total; g.x = g.stair.from[0] + (g.stair.to[0] - g.stair.from[0]) * prog; g.y = g.stair.from[1] + (g.stair.to[1] - g.stair.from[1]) * prog; left = 0; }
      continue;
    }
    const dx = x - g.x, dy = y - g.y, d = Math.abs(dx) + Math.abs(dy);
    if (d > 1e-6) g.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3;
    if (d <= left) { g.x = x; g.y = y; left -= d; c.path.shift(); } else { g.x += Math.sign(dx) * Math.min(Math.abs(dx), left); g.y += Math.sign(dy) * Math.min(Math.abs(dy), left); left = 0; }
  }
  return !c.path.length;
}
function stepGuest(sim, g, dt) {
  const c = cfg(sim), s = sim.s;
  if (g.leaving) {
    if (!g.cur && !g.gone) g.gone = true;
    if (g.cur && move(sim, g, dt)) g.gone = true;
    if ((g.left += dt) > c.leaveMax) g.gone = true;
    if (g.gone || (g.cur?.path.length ?? 9) <= 1) g.fade = Math.min(g.fade, 1) - dt / c.fade; else g.fade = Math.min(1, g.fade + dt / c.fade);
    if (g.gone && g.fade <= 0) { dropGuest(sim, g.id); sim.emit(g.wasIn ? 'visitor' : 'walkedOff', { kind: 'leave', id: g.id, name: g.name, vid: g.vid }); }
    return;
  }
  if (g.fade < 1) { g.fade = Math.min(1, g.fade + dt / c.fade); if (g.fade < 0) return; }
  if (g.mode === 'visit' || g.mode === 'party') { watchVisit(sim, g, dt); if (g.leaving) return; }
  const cur = g.cur;
  if (!cur) {
    if (g.mode === 'walk') return strollOn(sim, g, dt);
    if (g.mode === 'wagon' || g.mode === 'drop') { const w = g.wait; if (w && (Math.round(g.x) !== w.x || Math.round(g.y) !== w.y) && !g.ready && walkTo(sim, g, w.x, w.y)) return; g.ready = true; if (w) { const dx = w.face.x - g.x, dy = w.face.y - g.y; g.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3; } return; }
    if (g.row) return; // still glaring at each other
    if ((g.idle += dt) >= c.think) { g.idle = 0; decide(sim, g); }
    return;
  }
  cur.t += dt;
  if (cur.duo) return stepDuo(sim, g, dt);
  if (cur.phase === 'wait') { if (cur.t > 60) g.cur = null; return; }
  if (cur.phase === 'walk') { if (move(sim, g, dt)) { if (cur.action === 'walk') g.cur = null; else begun(sim, g); } return; }
  if (cur.mate !== undefined) { const p = sim.person(cur.mate); if (p?.cur?.mate !== g.id) { g.cur = null; g.on = null; } return; } // the one who asked ends the scene
  const o = cur.obj !== undefined ? sim.obj(cur.obj) : null, a = sim.data.actions[cur.action];
  if (cur.obj !== undefined && (!o || o.broken || o.fire)) { g.cur = null; g.on = null; return; }
  for (const [k, v] of Object.entries(a.gain || {})) if (k in g.needs) g.needs[k] = clamp(g.needs[k] + v * dt);
  if (o && sim.item(o).groupAct && s.people.some(p => p.cur?.obj === o.id && p.cur.phase === 'do')) { g.needs.social = clamp(g.needs.social + 0.35 * dt); if ((cur.with = (cur.with || 0) + dt) >= 10) { cur.with = -1e4; mark(sim, g, 'group'); } }
  if (cur.action === 'sleep') { if (g.needs.energy >= 98 || (s.min >= 520 && s.min < 720)) done(sim, g); return; }
  if (a.until ? cur.t >= a.min && g.needs[a.until] >= 98 : cur.t >= a.min) done(sim, g);
}
function dailyVisit(sim) {
  const s = sim.s;
  if (s.day >= s.nextVisitDay && s.min >= 960 && s.min < 1140 && !insideGuests(s).length && s.people.some(p => !p.away)) { sim.spawnVisitor(); s.nextVisitDay = s.day + 1; }
}
export function stepGuests(sim, dt) {
  const s = sim.s; if (!sim.data.people.visitors?.length) return;
  dailyVisit(sim); stepWagon(sim, dt); stepWalks(sim); stepStreet(sim, dt);
  for (const q of (sim.coming || []).slice()) if (now(s) >= q.at) { // party guests come one after another
    sim.coming.splice(sim.coming.indexOf(q), 1);
    if (headcount(sim) < cfg(sim).crowd && !s.guests.some(g => g.vid === q.tpl.id && g.mode !== 'walk')) partyGuest(sim, q.tpl);
  }
  for (const g of [...s.guests]) if (s.guests.includes(g)) stepGuest(sim, g, dt);
}
function partyGuest(sim, tpl) {
  const g = invite(sim, tpl, 'party'); if (!g) return;
  g.party = sim.s.partyDay * 1440 + cfg(sim).partyEnd; g.needs.fun = clamp(g.needs.fun + 15); g.needs.social = clamp(g.needs.social + 15);
}
// Everyone is invited, but only as many as the lot can hold walk in.
export function startParty(sim, list) {
  const s = sim.s, c = cfg(sim);
  for (const g of visiting(s)) if (!g.leaving) { g.mode = 'party'; g.party = s.partyDay * 1440 + c.partyEnd; }
  const free = list.filter(v => !hasTag(sim, v.id, 'slapped_or_fought') && !visiting(s).some(g => g.vid === v.id) && !(v.age === 'child' && s.min > c.lateChild - 60));
  const room = Math.min(c.partyMax - visiting(s).length, c.crowd - s.people.filter(p => !p.away).length - s.npcs.length - visiting(s).length), team = [];
  while (free.length && team.length < room) team.push(...free.splice(Math.floor(rand(sim) * free.length), 1));
  if (team.length) partyGuest(sim, team[0]);
  sim.coming = team.slice(1).map((tpl, i) => ({ tpl, at: now(s) + (i + 1) * 5 }));
  return visiting(s).length + sim.coming.length;
}
// A new home: old guests are gone and the new street comes to say hello.
export function movedHome(sim) {
  const s = sim.s; s.guests = []; sim.coming = []; sim.wagon = null; sim.wagonTry = 0; newStreetHome(sim);
  s.life.wagon = 'pending'; s.life.wagonDay = s.min < cfg(sim).wagonFrom ? s.day : s.day + 1;
}
