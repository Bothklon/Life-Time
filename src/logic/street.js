// How neighbours live with each other and with the household: temper, memories, gossip, joint fun, quarrels, phone calls, drop-ins and rides home.
// Pure logic: no Pixi, no DOM. Numbers live in data/balance.json (street), who likes whom in data/people.json (npcRelations).
import { addGuest, addTag, cell, edgeSpawn, enterHouse, frontDoor, hasTag, headcount, insideGuests, mark, move, now, pick, rand, startLeave, visiting, walkTo } from './guests.js';

const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
const cfg = sim => sim.data.balance.street;
const trait = (g, k) => g.personality?.[k] ?? 5;
const PULSE = 5; // game minutes between two looks at the room
const BUSY = new Set(['use_toilet', 'shower', 'take_bath', 'wash', 'sleep', 'nap', 'eat', 'take_plate', 'clean', 'clear_spoiled', 'snack', 'leftover', 'homework']);
const SOUR = ['slapped_or_fought', 'caught_cheating', 'bad_host'];
const CALL_KINDS = ['miss', 'promo', 'wedding', 'baby', 'home'];

// ---- saved part ----
export const newStreet = () => ({ calls: [], callDay: 0, gossip: [], drop: null, dropDay: 0 });
export function sanitizeStreet(raw, day, vids) {
  const l = newStreet(), at = v => Number.isFinite(v) && v >= day * 1440 && v < (day + 3) * 1440, known = v => vids.has(v);
  if (Array.isArray(raw?.calls)) l.calls = raw.calls.filter(c => known(c?.vid) && CALL_KINDS.includes(c.kind) && at(c.at)).slice(0, 4).map(c => ({ vid: c.vid, kind: c.kind, at: c.at }));
  if (Array.isArray(raw?.gossip)) l.gossip = raw.gossip.filter(c => known(c?.vid) && Number.isFinite(c.day)).slice(0, 4).map(c => ({ vid: c.vid, day: Math.min(Math.floor(c.day), day + 1) }));
  if (known(raw?.drop?.vid) && at(raw.drop.at)) l.drop = { vid: raw.drop.vid, at: raw.drop.at };
  for (const k of ['callDay', 'dropDay']) if (Number.isFinite(raw?.[k])) l[k] = clamp(Math.floor(raw[k]), 0, day);
  return l;
}

// ---- who is who ----
const familyOf = (sim, vid) => sim.data.people.npcFamilies.find(f => f.members.includes(vid));
export const neighbours = sim => sim.data.people.visitors.filter(v => { const nb = sim.s.neighbors[v.id]; return nb && !nb.married && !(sim.s.evictedFamilies || []).includes(familyOf(sim, v.id)?.id); });
const kin = (sim, vid) => neighbours(sim).filter(v => v.id !== vid && familyOf(sim, vid)?.members.includes(v.id));
export function relation(sim, a, b) {
  const r = (sim.data.people.npcRelations || []).find(q => (q.a === a && q.b === b) || (q.a === b && q.b === a));
  return r?.kind || (familyOf(sim, a) && familyOf(sim, a) === familyOf(sim, b) ? 'home' : null);
}
const shift = (sim, vid, n) => { const nb = sim.s.neighbors[vid]; if (nb) nb.bond = clamp(nb.bond + n, -100, 100); };
const remember = (sim, vid, tag) => addTag(sim, vid, tag, cfg(sim).tags[tag]);
const daysLeft = (sim, vid, tag) => Math.max(1, sim.s.neighbors[vid].tags.find(t => t.tag === tag).until - sim.s.day + 1);

// ---- what a memory does to an answer ----
export function phoneRefusal(sim, tpl) {
  if (hasTag(sim, tpl.id, 'slapped_or_fought')) return `${tpl.name} ยังโกรธ ไม่รับสาย ส่งคำขอโทษไปก่อนนะ`;
  if (sim.noToday?.[tpl.id] === sim.s.day) return `${tpl.name} ปฏิเสธไปแล้ววันนี้ ลองชวนพรุ่งนี้`;
  return null;
}
// Rolled when the player really asks, once a day.
export function turnsDown(sim, tpl) {
  if (hasTag(sim, tpl.id, 'great_visit') || !hasTag(sim, tpl.id, 'bad_host') || rand(sim) >= cfg(sim).badHostRefuse) return false;
  (sim.noToday ??= {})[tpl.id] = sim.s.day; return true;
}
export function memoryBlocks(sim, g, id, a) {
  if (hasTag(sim, g.vid, 'caught_cheating') && (a.propose || a.guest === 'stay' || id === 'flirt' || id === 'duet')) return `ยังเจ็บเรื่องนอกใจ (อีก ${daysLeft(sim, g.vid, 'caught_cheating')} วัน)`;
  if (a.guest === 'in' && hasTag(sim, g.vid, 'slapped_or_fought')) return 'ยังโกรธอยู่ ขอโทษก่อน';
  if (a.gift && hasTag(sim, g.vid, 'got_gift')) return 'เพิ่งให้ของไป เก็บไว้คราวหน้า';
  return null;
}
export function sendApology(sim, vid) {
  const s = sim.s, c = cfg(sim), v = sim.data.people.visitors.find(q => q.id === vid);
  if (!v || !hasTag(sim, vid, 'slapped_or_fought')) return { ok: false, reason: 'ไม่ได้โกรธกันแล้ว' };
  if (s.money < c.sorryCost) return { ok: false, reason: 'เงินไม่พอซื้อขนมขอโทษ' };
  s.money -= c.sorryCost; forgive(sim, vid); return { ok: true };
}
function forgive(sim, vid) {
  const nb = sim.s.neighbors[vid], v = sim.data.people.visitors.find(q => q.id === vid);
  nb.tags = nb.tags.filter(t => t.tag !== 'slapped_or_fought'); shift(sim, vid, cfg(sim).sorryBond); sim.touchNeighbor(vid); sim.emit('forgiven', { vid, name: v.name });
}

// ---- talks between the household and a guest ----
// True when a shy or not-so-close guest turns a romantic move down.
export function rebuffed(sim, g, action) {
  const c = cfg(sim); if (action !== 'flirt' || sim.neighborBond(g.vid) >= sim.data.balance.guests.closeBond) return false;
  const odds = c.refuse + (trait(g, 'outgoing') <= 3 ? c.shyRefuse : 0) - (hasTag(sim, g.vid, 'got_gift') ? c.giftEase : 0) - (hasTag(sim, g.vid, 'great_visit') ? c.giftEase : 0);
  if (rand(sim) >= odds) return false;
  sim.emit('guestRefuse', { id: g.id, vid: g.vid, name: g.name }); return true;
}
// The same words land differently on different people.
export function lands(sim, g, action, delta) {
  if (delta <= 0) return delta;
  const c = cfg(sim), fun = trait(g, 'playful');
  if (action === 'joke' && fun <= 3) { if (rand(sim) < c.jokeFlop) { sim.emit('jokeFlop', { id: g.id, name: g.name }); return -3; } delta *= 0.5; }
  if (action === 'joke' && fun >= 7) delta *= 1.3;
  if (action === 'chat' && hasTag(sim, g.vid, 'heard_promotion') && !g.cheered) { g.cheered = true; return Math.max(delta, 8); }
  return delta < 8 && hasTag(sim, g.vid, 'great_visit') && rand(sim) < c.warmPlus ? 8 : delta;
}
// Called when a talk with the player ends, for the actions that belong to this file.
export function afterTalk(sim, g, a) {
  if (a.sorry && hasTag(sim, g.vid, 'slapped_or_fought')) forgive(sim, g.vid);
  if (a.gift) { remember(sim, g.vid, 'got_gift'); sim.touchNeighbor(g.vid); mark(sim, g, 'gift'); sim.emit('giftGiven', { id: g.id, vid: g.vid, name: g.name }); }
  if (a.calm) settle(sim, g);
}
export function partnerSees(sim, g) {
  const c = cfg(sim), mate = visiting(sim.s).find(q => q !== g && !q.leaving && q.cur?.action !== 'sleep' && relation(sim, q.vid, g.vid) === 'couple'); if (!mate) return;
  shift(sim, mate.vid, -c.partnerBond); remember(sim, mate.vid, 'caught_cheating'); mark(sim, mate, 'rude'); remember(sim, g.vid, 'caught_cheating');
  sim.emit('partnerJealous', { id: mate.id, vid: mate.vid, name: mate.name, target: g.name }); gossipSeen(sim);
  startLeave(sim, mate, 'storm');
}
export function afterVisit(sim, g, kind) {
  const b = sim.data.balance.guests; if (kind === 'great') {
    remember(sim, g.vid, 'great_visit');
    if (g.mode === 'party') { remember(sim, g.vid, 'party_legend'); const home = kin(sim, g.vid); if (home.length) { const v = pick(sim, home); shift(sim, v.id, cfg(sim).legendBond); sim.emit('goodNews', { name: g.name, to: v.name }); } }
  } else if (g.score < b.badHost) remember(sim, g.vid, 'bad_host');
}

// ---- gossip ----
function gossipSeen(sim) {
  const l = sim.s.life; for (const g of sim.s.guests) if (trait(g, 'outgoing') >= 7 && g.fade > 0 && !l.gossip.some(q => q.vid === g.vid)) l.gossip.push({ vid: g.vid, day: sim.s.day + 1 });
  l.gossip = l.gossip.slice(-4);
}
function stepGossip(sim) {
  const s = sim.s, l = s.life, c = cfg(sim); if (s.min < c.gossipFrom || !l.gossip.length) return;
  const due = l.gossip.filter(q => q.day <= s.day); if (!due.length) return;
  l.gossip = l.gossip.filter(q => q.day > s.day);
  for (const q of due) {
    const folk = kin(sim, q.vid); if (!folk.length || rand(sim) >= c.gossipChance) continue;
    for (const v of folk) { shift(sim, v.id, -c.gossipBond); remember(sim, v.id, 'heard_scandal'); }
    sim.emit('gossip', { vid: q.vid, name: sim.data.people.visitors.find(v => v.id === q.vid).name, n: folk.length, bond: c.gossipBond });
  }
}

// ---- things that happen at home and reach the street ----
export function heard(sim, type, e) {
  if (!sim.s.life?.calls || !cfg(sim)) return;
  if (type === 'promoted') { for (const v of friends(sim)) remember(sim, v.id, 'heard_promotion'); congratulate(sim, 'promo'); }
  else if (type === 'married') congratulate(sim, 'wedding', e.vid);
  else if (type === 'babyBorn') congratulate(sim, 'baby');
  else if (type === 'fightResult') { remember(sim, e.vid, 'slapped_or_fought'); gossipSeen(sim); }
  else if (type === 'jealousy') { remember(sim, e.vid, 'caught_cheating'); gossipSeen(sim); }
  else if (type === 'home') rideHome(sim, sim.person(e.pid), false);
  else if (type === 'schoolReturn') rideHome(sim, sim.person(e.pid), true);
  else if (type === 'homeworkDone') studied(sim, sim.person(e.pid));
}
const friends = sim => neighbours(sim).filter(v => v.age !== 'child' && sim.neighborBond(v.id) >= (sim.data.balance.work.friendBond ?? 50) && !SOUR.some(t => hasTag(sim, v.id, t)));
function congratulate(sim, kind, not) {
  const s = sim.s, l = s.life, c = cfg(sim), list = friends(sim).filter(v => v.id !== not && !l.calls.some(q => q.vid === v.id)).sort((a, b) => sim.neighborBond(b.id) - sim.neighborBond(a.id));
  if (!list.length || l.calls.length >= 4) return;
  let at = now(s) + 30 + Math.floor(rand(sim) * 120); const min = at % 1440; if (min < 540 || min > c.callTo) at = (Math.floor(at / 1440) + (min < 540 ? 0 : 1)) * 1440 + 600; // nobody rings at night
  l.calls.push({ vid: list[0].id, kind, at });
}
export function newStreetHome(sim) {
  sim.ring = null; sim.noToday = {}; const l = Object.assign(sim.s.life, { ...newStreet(), gossip: sim.s.life.gossip || [] });
  l.callDay = l.dropDay = sim.s.day; const lot = sim.data.home.neighborhood.find(q => q.id === sim.s.lotId);
  if ((lot?.price || 0) >= cfg(sim).luxury) congratulate(sim, 'home');
}

// ---- phone ----
const awake = sim => sim.s.people.filter(p => !p.away && !p.inCrisis && p.cur?.action !== 'sleep');
function stepCalls(sim, dt) {
  const s = sim.s, l = s.life, c = cfg(sim);
  if (sim.ring) { if ((sim.ring.left -= dt) <= 0) { sim.emit('callMissed', { vid: sim.ring.vid, name: sim.ring.name }); sim.ring = null; } return; }
  if (s.min >= c.callFrom && l.callDay !== s.day) {
    l.callDay = s.day; const gap = v => s.day - (s.neighbors[v.id].lastContactDay ?? s.day);
    const v = friends(sim).filter(q => gap(q) >= c.callAfter && !l.calls.some(k => k.vid === q.id)).sort((a, b) => gap(b) - gap(a))[0];
    if (v && s.min < c.callTo && rand(sim) < c.callChance) l.calls.push({ vid: v.id, kind: 'miss', at: now(s) + Math.floor(rand(sim) * (c.callTo - s.min)) });
  }
  const i = l.calls.findIndex(q => q.at <= now(s)); if (i < 0) return;
  const q = l.calls[i], v = neighbours(sim).find(k => k.id === q.vid);
  if (!v || now(s) > q.at + 90 || s.guests.some(g => g.vid === q.vid) || (q.kind === 'miss' && s.neighbors[q.vid].lastContactDay === s.day)) { l.calls.splice(i, 1); return; }
  if (!awake(sim).length) return;
  l.calls.splice(i, 1); sim.ring = { vid: v.id, name: v.name, kind: q.kind, left: c.ringMin }; sim.emit('ring', { vid: v.id, name: v.name, kind: q.kind });
}
export function answerCall(sim, pid) {
  const r = sim.ring, c = cfg(sim); if (!r) return { ok: false, reason: 'สายวางไปแล้ว' };
  const p = [sim.person(pid), ...awake(sim)].find(q => q && awake(sim).includes(q)); if (!p) return { ok: false, reason: 'ไม่มีใครว่างรับสาย' };
  sim.ring = null; shift(sim, r.vid, c.callBond); sim.touchNeighbor(r.vid); p.needs.social = clamp(p.needs.social + 12); p.needs.fun = clamp(p.needs.fun + 4); sim.stat('calls');
  let cash = 0, food = 0;
  if (r.kind !== 'miss' && rand(sim) < c.giftChance) { if (rand(sim) < 0.5) { cash = c.giftCash[0] + Math.floor(rand(sim) * (c.giftCash[1] - c.giftCash[0] + 1)); sim.earn(cash, 'gift'); } else { food = 2; sim.s.leftovers = clamp(sim.s.leftovers + food, 0, 20); } }
  sim.emit('callDone', { pid: p.id, vid: r.vid, name: r.name, kind: r.kind, cash, food }); return { ok: true };
}

// ---- a friend at the door ----
function stepDrop(sim, dt) {
  const s = sim.s, l = s.life, c = cfg(sim), g = s.guests.find(q => q.mode === 'drop' && !q.leaving);
  if (g) {
    if (!g.ready || g.cur?.mate !== undefined) return;
    if (((g.knock ?? 0) - dt) <= 0) { g.knock = 30; sim.emit('dropKnock', { id: g.id, vid: g.vid, name: g.name }); } else g.knock -= dt;
    if ((g.doorT = (g.doorT || 0) + dt) >= c.dropWait) { sim.emit('dropGone', { name: g.name }); startLeave(sim, g, 'door'); }
    return;
  }
  const off = !sim.workday(), from = off ? 600 : 1020, to = off ? 1080 : 1170;
  if (l.dropDay !== s.day && s.min >= from) {
    l.dropDay = s.day; const list = neighbours(sim).filter(v => v.age !== 'child' && sim.neighborBond(v.id) >= c.dropBond && !SOUR.some(t => hasTag(sim, v.id, t)));
    if (list.length && s.min < to && rand(sim) < (off ? c.dropChance : c.dropChance / 2)) l.drop = { vid: pick(sim, list).id, at: now(s) + Math.floor(rand(sim) * (to - s.min)) };
  }
  if (!l.drop || now(s) < l.drop.at) return;
  if (now(s) > l.drop.at + 60) { l.drop = null; return; }
  const v = neighbours(sim).find(q => q.id === l.drop.vid); if (!v || s.guests.some(q => q.vid === v.id)) { l.drop = null; return; }
  if (insideGuests(s).length || sim.coming?.length || l.wagon === 'here' || headcount(sim) >= sim.data.balance.guests.crowd || !awake(sim).length || s.objects.some(o => o.fire)) return;
  l.drop = null; startDrop(sim, v.id);
}
export function startDrop(sim, vid) {
  const door = frontDoor(sim), v = neighbours(sim).find(q => q.id === vid); if (!door?.spots.length || !v) return null;
  const g = addGuest(sim, v, 'drop', edgeSpawn(sim)); if (!g) return null;
  g.met = true; g.wait = { ...door.spots[0], face: door.in }; walkTo(sim, g, g.wait.x, g.wait.y); return g;
}
export function notNow(sim, g) { shift(sim, g.vid, -cfg(sim).notNowBond); sim.emit('dropDeclined', { id: g.id, name: g.name, bond: cfg(sim).notNowBond }); startLeave(sim, g, 'door'); }

// ---- a friend rides along ----
function rideHome(sim, p, kid) {
  const s = sim.s, c = cfg(sim), b = sim.data.balance.guests; if (!p || sim.rideDay === s.day || (!kid && !p.job)) return;
  if (s.min < b.inviteFrom || s.min > (kid ? b.lateChild - 60 : b.inviteTo) || visiting(s).length >= b.max || headcount(sim) >= b.crowd) return;
  if (rand(sim) >= (kid ? c.schoolRide : ['chat', 'easy'].includes(p.workTone) ? c.workRideChatty : c.workRide)) return;
  const list = neighbours(sim).filter(v => (v.age === 'child') === kid && sim.neighborBond(v.id) > b.refuseBond && !SOUR.some(t => hasTag(sim, v.id, t)) && !s.guests.some(g => g.vid === v.id)); if (!list.length) return;
  const v = pick(sim, list), g = addGuest(sim, v, 'visit', { ...sim.lotSpec().gate }); if (!g) return;
  sim.rideDay = s.day; if (kid) g.study = p.id; enterHouse(sim, g); sim.emit('rideHome', { id: g.id, pid: p.id, vid: v.id, name: v.name, kid });
}
function studied(sim, p) {
  const pals = visiting(sim.s).filter(g => g.age === 'child' && !g.leaving); if (!p || !pals.length) return;
  p.needs.fun = clamp(p.needs.fun + 10); for (const g of pals) { g.needs.fun = clamp(g.needs.fun + 10); mark(sim, g, 'group'); if (g.cur?.action === 'homework') { g.cur = null; g.on = null; } }
  sim.emit('studyPal', { pid: p.id, name: pals[0].name });
}

// ---- two guests, one thing to do ----
const free = g => !g.leaving && g.fade >= 1 && !g.inPool && g.called === undefined && !g.row && (!g.cur || (g.cur.mate === undefined && !BUSY.has(g.cur.action)));
const idler = (sim, p) => !p.away && !p.inCrisis && p.auto !== false && !p.inPool && !p.queue.length && (!p.cur || (p.cur.auto && p.cur.mate === undefined && !BUSY.has(p.cur.action))) && sim.data.balance.needs.every(n => p.needs[n.id] > 25);
const reach = (sim, a, b, max) => { const d = sim.grid.flood(...cell(a), a.fl || 0).dist[sim.grid.k(...cell(b), b.fl || 0)]; return d >= 0 && d <= max && (a.fl || 0) === (b.fl || 0) && sim.indoor(...cell(a), a.fl || 0) === sim.indoor(...cell(b), b.fl || 0); };
// a walks up to b, then both do `action` for `min` minutes.
export function startDuo(sim, a, b, action, min) {
  const [bx, by] = cell(b), bfl = b.fl || 0, f = sim.grid.flood(...cell(a), a.fl || 0), DX = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const to = sim.grid.around(bx, by, bfl).filter(([x, y]) => f.dist[sim.grid.k(x, y, bfl)] >= 0 && !sim.grid.solid[sim.grid.k(x, y, bfl)]).sort((p, q) => f.dist[sim.grid.k(...p, bfl)] - f.dist[sim.grid.k(...q, bfl)])[0]; if (!to) return false;
  if (typeof b.id === 'string') { b.cur = null; b.on = null; } else sim.stop(b);
  a.x = cell(a)[0]; a.y = cell(a)[1]; a.on = null; b.x = bx; b.y = by; b.idle = 0;
  b.cur = { action, phase: 'wait', t: 0, auto: true, mate: a.id, lead: true, duo: true };
  a.cur = { action, phase: 'walk', t: 0, auto: true, mate: b.id, duo: true, host: true, min, path: sim.grid.path(f, to[0], to[1], bfl), face: DX.findIndex(d => d[0] === bx - to[0] && d[1] === by - to[1]) };
  a.duoAt = b.duoAt = now(sim.s) + cfg(sim).duoEvery; return true;
}
export function breakDuo(sim, g) {
  if (!g?.cur?.duo) return; const o = sim.person(g.cur.mate); g.cur = null; g.idle = 0;
  if (o?.cur?.duo && o.cur.mate === g.id) { o.cur = null; o.on = null; o.idle = 0; }
}
export function stepDuo(sim, g, dt) {
  const c = g.cur, o = sim.person(c.mate); if (!o || o.away || o.leaving || o.cur?.mate !== g.id) { g.cur = null; return; }
  if (!c.host) { if (c.phase === 'wait' && c.t > 60) breakDuo(sim, g); return; }
  if (c.phase === 'walk') {
    if (!move(sim, g, dt)) return;
    if (c.face >= 0) { g.dir = c.face; o.dir = (c.face + 2) % 4; }
    c.phase = o.cur.phase = 'do'; c.t = o.cur.t = 0; sim.emit('duo', { id: g.id, mateId: o.id, name: g.name, mate: o.name, action: c.action, best: relation(sim, g.vid, o.vid) === 'best' }); return;
  }
  const a = sim.data.actions[c.action]; for (const q of [g, o]) if (typeof q.id === 'string') for (const [k, v] of Object.entries(a.gain || {})) if (k in q.needs) q.needs[k] = clamp(q.needs[k] + v * dt);
  if (c.t < c.min) return;
  const action = c.action; breakDuo(sim, g); if (action === 'argue') return; // the row itself is closed by settle or stepRow
  if (typeof o.id !== 'string') { mark(sim, g, 'chat'); shift(sim, g.vid, 1); sim.touchNeighbor(g.vid); return; }
  mark(sim, g, 'mingle'); mark(sim, o, 'mingle');
  if (relation(sim, g.vid, o.vid) === 'best') { for (const q of visiting(sim.s)) mark(sim, q, 'cheer'); for (const p of sim.s.people) if (!p.away) p.needs.fun = clamp(p.needs.fun + 5); sim.emit('cheer', { id: g.id, mateId: o.id, name: g.name, mate: o.name }); }
}
export function startRow(sim, a, b) {
  if (sim.s.guests.some(g => g.row) || !startDuo(sim, a, b, 'argue', cfg(sim).rowMin)) return false;
  const until = now(sim.s) + cfg(sim).rowMin; a.row = { with: b.id, until }; b.row = { with: a.id, until }; a.rowed = b.rowed = true;
  let n = 0; for (const g of visiting(sim.s)) if (g !== a && g !== b && free(g) && n < 3) { const f = sim.grid.flood(...cell(g)), spots = []; f.dist.forEach((d, k) => { if (d < 0) return; const [x, y] = sim.grid.xy(k), far = Math.abs(x - b.x) + Math.abs(y - b.y); if (far >= 2 && far <= 3) spots.push([x, y]); }); if (spots.length && walkTo(sim, g, ...pick(sim, spots))) n++; }
  for (const p of sim.s.people) if (!p.away) p.needs.fun = clamp(p.needs.fun - 4);
  sim.emit('row', { id: a.id, mateId: b.id, name: a.name, mate: b.name }); return true;
}
function closeRow(sim, g) { const o = sim.s.guests.find(q => q.id === g.row?.with); breakDuo(sim, g); g.row = null; if (o) { breakDuo(sim, o); o.row = null; } return o; }
function settle(sim, g) {
  if (!g.row) return; const o = closeRow(sim, g);
  for (const q of [g, o]) if (q) { mark(sim, q, 'calm'); q.needs.fun = clamp(q.needs.fun + 15); }
  for (const q of visiting(sim.s)) mark(sim, q, 'cheer'); sim.stat('peace'); sim.emit('rowEnd', { calm: true, name: g.name, mate: o?.name });
}
function stepRow(sim) {
  const g = sim.s.guests.find(q => q.row); if (!g) return;
  const o = sim.s.guests.find(q => q.id === g.row.with), held = [g, o].some(q => q?.cur && !q.cur.duo && q.cur.mate !== undefined); // the host is talking to them right now
  if (!o || g.leaving || o.leaving) { closeRow(sim, g); return; }
  if (held || now(sim.s) < g.row.until) return;
  closeRow(sim, g); for (const q of [g, o]) mark(sim, q, 'row'); sim.emit('rowEnd', { calm: false, name: g.name, mate: o.name });
  const cross = trait(g, 'nice') <= trait(o, 'nice') ? g : o; if (cross.score < 0) startLeave(sim, cross, 'row');
}
const use = (sim, g, action) => { const o = sim.s.objects.find(q => !q.broken && !q.fire && sim.item(q).actions?.includes(action) && sim.slot(q) >= 0 && !sim.blocked(g, action, q)); return Boolean(o) && sim.begin(g, { action, obj: o.id, auto: true }); };
function together(sim, a, b) {
  const s = sim.s, c = cfg(sim), liked = (g, id) => { const t = sim.data.balance.guests.play[id]; return t?.[0] ? (t[1] > 0 ? trait(g, t[0]) : 10 - trait(g, t[0])) : 5; }, opts = [];
  for (const o of s.objects) {
    if (o.broken || o.fire || !reach(sim, a, o, 14) && !sim.route(a, sim.grid.flood(...cell(a)), o, false)) continue;
    const t = sim.item(o); if ((t.slots || 0) - [...s.people, ...s.guests].filter(q => q.cur?.obj === o.id && q !== a && q !== b).length < 2) continue;
    for (const id of t.actions || []) if (c.joint.includes(id) && !sim.blocked(a, id, o) && !sim.blocked(b, id, o)) opts.push({ id, o, v: (liked(a, id) + liked(b, id)) * (0.6 + rand(sim) * 0.8) });
  }
  const best = opts.sort((p, q) => q.v - p.v)[0]; if (!best || best.v < 8 || rand(sim) < 0.4) return false;
  a.cur = b.cur = null; a.on = b.on = null; const q = { action: best.id, obj: best.o.id, auto: true }; if (!sim.begin(a, { ...q })) return false; if (!sim.begin(b, { ...q })) return true;
  a.duoAt = b.duoAt = now(s) + c.duoEvery; mark(sim, a, 'mingle'); mark(sim, b, 'mingle'); sim.emit('duo', { id: a.id, mateId: b.id, name: a.name, mate: b.name, action: best.id, best: relation(sim, a.vid, b.vid) === 'best' }); return true;
}
function mingle(sim) {
  const s = sim.s, c = cfg(sim), all = visiting(s), t = now(s);
  for (const g of all) { // a kind guest sees a sad face first
    const sad = trait(g, 'nice') >= 7 && free(g) && t >= (g.kindAt || 0) ? s.people.find(p => idler(sim, p) && sim.mood(p) < c.sadBelow && reach(sim, g, p, 12)) : null;
    if (sad && startDuo(sim, g, sad, 'comfort', 8)) { g.kindAt = t + 180; sim.emit('guestComfort', { id: g.id, pid: sad.id, name: g.name }); return; }
    const kid = g.study !== undefined && free(g) ? sim.person(g.study) : null;
    if (kid?.school && !kid.school.homeworkDone && idler(sim, kid) && t - g.enteredAt > 20 && use(sim, kid, 'homework')) { use(sim, g, 'homework'); g.study = undefined; return; }
  }
  if (t - (sim.askedAt ?? -1e9) < c.quiet) return; // the player is busy with the house: stay out of the way
  for (const g of all.slice().sort(() => rand(sim) - 0.5)) {
    if (!free(g) || t < (g.duoAt || 0)) continue;
    const mates = all.filter(q => q !== g && free(q) && t >= (q.duoAt || 0) && reach(sim, g, q, c.roomReach)), out = trait(g, 'outgoing');
    if (trait(g, 'nice') <= 3 && !g.rowed && (g.score < 0 || sim.mood(g) < c.crossBelow)) {
      if (rand(sim) < 0.5 && use(sim, g, 'kick_flamingo')) { g.rowed = true; sim.emit('guestKick', { id: g.id, name: g.name }); return; }
      if (mates.length && g.age !== 'child') { const b = mates.find(q => q.age !== 'child' && relation(sim, g.vid, q.vid) !== 'couple'); if (b && startRow(sim, g, b)) return; }
    }
    const foe = !g.rowed && mates.find(q => !q.rowed && relation(sim, g.vid, q.vid) === 'feud'); if (foe && rand(sim) < c.feudChance && startRow(sim, g, foe)) return;
    const pal = mates.find(q => relation(sim, g.vid, q.vid) === 'best');
    if (rand(sim) > c.duoBase + out * c.duoOut + (pal ? 0.3 : 0)) continue;
    const talker = out >= 7 && (!mates.length || rand(sim) < 0.35) ? s.people.find(p => idler(sim, p) && reach(sim, g, p, c.roomReach)) : null;
    if (talker && startDuo(sim, g, talker, 'chat', 15)) return;
    const b = pal || mates.filter(q => relation(sim, g.vid, q.vid) !== 'feud')[0]; if (!b) continue;
    if (together(sim, g, b)) return;
    if (startDuo(sim, g, b, pal || trait(g, 'playful') >= 7 ? 'joke' : 'chat', 15)) return;
  }
}
function noses(sim) { // a tidy guest cannot hide what the face thinks of a dirty room
  const s = sim.s, t = now(s); for (const g of visiting(s)) {
    if (trait(g, 'neat') < 7 || g.leaving || g.cur?.action === 'sleep' || t < (g.yuckAt || 0)) continue;
    const o = s.objects.find(q => (q.dirty || q.serving?.spoiled) && Math.abs(q.x - g.x) + Math.abs(q.y - g.y) <= 4 && reach(sim, g, sim.access(q)[0] || q, 6)); if (!o) continue;
    g.yuckAt = t + 90; g.needs.fun = clamp(g.needs.fun - 5); mark(sim, g, 'dirty'); sim.emit('guestYuck', { id: g.id, name: g.name, obj: o.id }); return;
  }
}
export function stepStreet(sim, dt) {
  const s = sim.s, l = s.life; if (!cfg(sim)) return; if (!l.calls) Object.assign(l, { ...newStreet(), ...l });
  stepCalls(sim, dt); stepDrop(sim, dt);
  if ((sim.streetT = (sim.streetT || 0) + dt) < PULSE) return; sim.streetT = 0;
  stepGossip(sim); stepRow(sim); if (visiting(s).length) { noses(sim); mingle(sim); }
}
