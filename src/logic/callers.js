// Everyone who comes to the house for a reason: paid helpers, officials, rescue teams, a thief and three odd ones.
// Pure rules, no screen code. Each caller plans one errand at a time, and looks for a way only when an errand ends.
import { cell, headcount } from './guests.js';

export const STAFF = ['maid', 'gardener', 'repairman'];
export const STAIN_KINDS = ['pee', 'water', 'ash', 'leaf', 'news'];
export const CAUSES = ['starve', 'fire', 'drown', 'shock', 'age'];
// Someone who left in old age rests in peace: only the other ones walk at midnight.
export const restless = o => o.type === 'tombstone' && o.memorialCause !== 'age';
export const haunting = s => s.memorials.filter(m => m.cause !== 'age');
/** a line in the family book and a stone in the yard */
export function remembered(sim, name, cause) {
  const s = sim.s; s.memorials.push({ name, day: s.day, cause }); if (s.memorials.length > 20) s.memorials.shift();
  sim.spawnTombstone(name, s.day, cause);
}
const RESCUE = ['police', 'firefighter'];
const WASH_FIRST = ['toilet', 'toilet_deluxe', 'shower', 'shower_deluxe', 'bathtub', 'bathtub_deluxe', 'stove', 'stove_deluxe', 'counter', 'counter_marble'];
const ELECTRIC = /^(tv_|computer|fridge|stereo|arcade|piano_|dishwasher|microwave|lamp|jukebox)/;
const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
const cfg = (sim, k) => sim.data.balance[k] || {};
const within = (min, a, b) => a <= b ? min >= a && min < b : min >= a || min < b;
const far = (a, x, y) => Math.abs(a.x - x) + Math.abs(a.y - y);

// ---- saved bits ----
export const newStaff = () => Object.fromEntries(STAFF.map(r => [r, { bond: 10, day: 0 }]));
export function sanitizeStaff(raw) {
  const out = newStaff();
  for (const r of STAFF) { const v = raw?.[r]; if (Number.isFinite(v?.bond)) out[r].bond = clamp(v.bond); if (Number.isFinite(v?.day)) out[r].day = Math.max(0, Math.floor(v.day)); }
  return out;
}
export function sanitizeStains(raw, cols, rows, max = 12) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set(), out = [];
  for (const t of raw) {
    if (!t || !STAIN_KINDS.includes(t.kind) || !Number.isInteger(t.x) || !Number.isInteger(t.y) || t.x < 0 || t.y < 0 || t.x >= cols || t.y >= rows) continue;
    const k = `${t.x},${t.y}`; if (seen.has(k) || out.length >= max) continue;
    seen.add(k); out.push({ x: t.x, y: t.y, kind: t.kind });
  }
  return out;
}

// ---- who is who ----
export const isNpcId = id => typeof id === 'string' && id.startsWith('npc_');
export const npcById = (s, id) => (s.npcs || []).find(n => n.id === id) || null;
export const npcOf = (s, role) => (s.npcs || []).find(n => n.role === role) || null;
export const chatty = n => Boolean(n && STAFF.includes(n.role) && !n.leaving);
export const staffBond = (sim, role) => sim.s.staff?.[role]?.bond ?? 10;
export const goodFriend = (sim, role) => staffBond(sim, role) >= (cfg(sim, 'services').friendBond ?? 60);
export const chatBlocked = (sim, id) => { const n = npcById(sim.s, id); return !chatty(n) ? 'กลับไปแล้ว' : null; };
export function chatted(sim, p, id) {
  const n = npcById(sim.s, id); if (!n || !STAFF.includes(n.role)) return;
  const rec = sim.s.staff[n.role], c = cfg(sim, 'services'), was = rec.bond, first = rec.day !== sim.s.day;
  rec.bond = clamp(rec.bond + (first ? c.chatFirst ?? 8 : c.chatMore ?? 2)); rec.day = sim.s.day;
  sim.emit('staffChat', { pid: p.id, id: n.id, role: n.role, name: n.name, bond: rec.bond });
  if (was < (c.friendBond ?? 60) && rec.bond >= (c.friendBond ?? 60)) sim.emit('staffFriend', { role: n.role, name: n.name });
}

// ---- things on the floor ----
export const stainAt = (sim, x, y) => (sim.s.stains || []).find(t => t.x === x && t.y === y) || null;
export function addStain(sim, x, y, kind) {
  const s = sim.s; x = Math.round(x); y = Math.round(y);
  if (!sim.grid.inside(x, y) || sim.isPool(x, y) || s.stains.length >= (cfg(sim, 'mess').max ?? 12) || stainAt(sim, x, y)) return false;
  if (sim.grid.solid[sim.grid.k(x, y)]) { const free = sim.grid.around(x, y).find(([a, b]) => !sim.grid.solid[sim.grid.k(a, b)] && !stainAt(sim, a, b) && !sim.isPool(a, b)); if (!free) return false; [x, y] = free; }
  s.stains.push({ x, y, kind }); sim.emit('stain', { x, y, kind }); return true;
}
export function wipeStain(sim, x, y) {
  const i = (sim.s.stains || []).findIndex(t => t.x === x && t.y === y); if (i < 0) return null;
  return sim.s.stains.splice(i, 1)[0];
}
export function stepYard(sim) { // once a day: a few leaves, now and then an old paper
  const s = sim.s, m = cfg(sim, 'mess'), out = [], count = k => s.stains.filter(t => t.kind === k).length;
  for (let y = 0; y < sim.grid.rows; y++) for (let x = 0; x < sim.grid.cols; x++) if (!sim.indoor(x, y) && !sim.grid.solid[sim.grid.k(x, y)] && !sim.isPool(x, y) && !stainAt(sim, x, y)) out.push([x, y]);
  if (!out.length) return;
  const pick = () => out.splice(Math.floor(sim.rand() * out.length), 1)[0];
  if (s.day >= 2 && s.day % 2 === 0 && count('leaf') < (m.leaves ?? 3)) { const c = pick(); addStain(sim, ...c, 'leaf'); }
  if (s.day >= 3 && s.day % 3 === 0 && count('news') < (m.papers ?? 2) && out.length) {
    const g = sim.lotSpec().gate; out.sort((a, b) => Math.abs(a[0] - g.x) + Math.abs(a[1] - g.y) - Math.abs(b[0] - g.x) - Math.abs(b[1] - g.y));
    const near = out.filter(([x, y]) => x !== g.x || y !== g.y).slice(0, 6), c = near[Math.floor(sim.rand() * near.length)]; if (c) addStain(sim, ...c, 'news');
  }
}

// ---- moving about ----
const flood = (sim, n) => sim.grid.flood(...cell(n), n.fl || 0);
const go = (n, path, phase = 'walk') => { n.cur = { action: 'walk', phase, t: 0, path, auto: true }; };
const act = (n, kind, min, extra = {}) => { n.cur = { action: n.role, phase: 'do', kind, t: 0, min, auto: true, ...extra }; };
export function sendOut(sim, n) {
  n.leaving = true; n.targetId = null; n.targetPid = null; n.fight = false;
  const g = sim.lotSpec().gate;
  if (n.role === 'ghost') { go(n, [[n.homeX ?? g.x, n.homeY ?? g.y, 0]]); return; }
  go(n, sim.grid.path(flood(sim, n), g.x, g.y, 0));
}
/** nearest cell a caller can stand on next to (or, with far, anywhere near) a place */
function spotBy(sim, f, x, y, anywhere = false, fl = 0) {
  x = Math.round(x); y = Math.round(y);
  const g = sim.grid, ok = (a, b, ff = fl) => g.inside(a, b, ff) && f.dist[g.k(a, b, ff)] >= 0 && !g.solid[g.k(a, b, ff)];
  const near = g.around(x, y, fl).filter(([a, b]) => ok(a, b, fl)).sort((a, b) => f.dist[g.k(...a, fl)] - f.dist[g.k(...b, fl)])[0];
  if (near) return [near[0], near[1], fl]; if (ok(x, y, fl)) return [x, y, fl];
  if (!anywhere) return null;
  let best = null;
  for (let b = 0; b < g.rows; b++) for (let a = 0; a < g.cols; a++) if (ok(a, b, fl)) { const d = Math.abs(a - x) + Math.abs(b - y); if (!best || d < best[2]) best = [a, b, d]; }
  return best && [best[0], best[1], fl];
}
const face = (n, x, y) => { const dx = x - n.x, dy = y - n.y; if (dx || dy) n.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3; };
function toPerson(sim, n, p) { const f = flood(sim, n), at = spotBy(sim, f, p.x, p.y, true, p.fl || 0); if (!at) return false; n.targetPid = p.id; go(n, sim.grid.path(f, at[0], at[1], at[2])); return true; }
const homeFolk = s => s.people.filter(p => !p.away);
const inDo = p => p.cur?.phase === 'do' && p.cur.action === 'sleep';
const asleep = p => inDo(p);

/** take a thing (and what stands on it) off the lot without stopping the rest of the house */
export function takeAway(sim, o) {
  const s = sim.s, gone = new Set([o.id, ...s.objects.filter(q => q.hostId === o.id).map(q => q.id)]);
  for (const p of [...s.people, ...s.guests]) { if (gone.has(p.cur?.obj)) { if (p.queue) sim.stop(p); else { p.cur = null; p.on = null; } } if (p.queue) p.queue = p.queue.filter(q => !gone.has(q.obj)); }
  s.objects = s.objects.filter(q => !gone.has(q.id)); sim.rebuild(); return gone;
}
const kidsOf = (sim, o) => sim.s.objects.filter(q => q.hostId === o.id);
const fixedDown = (sim, o) => o.baby || sim.item(o).memorial || sim.item(o).poolLadder || !(sim.item(o).price > 0);

// ---- paid helpers ----
const JOB_MIN = { dishes: 5, sinkwash: 8, stain: 6, scrub: 11, bed: 6, paper: 3, water: 6, rake: 6, prop: 4, fix: 14, look: 6 };
function jobsFor(sim, n) {
  const s = sim.s, item = o => sim.item(o), used = new Set(s.people.filter(p => p.cur).map(p => p.cur.obj)), objs = f => s.objects.filter(o => !o.fire && !n.doneIds.includes(o.id) && !used.has(o.id) && f(o)); // never two pairs of hands on one thing
  const floor = f => s.stains.filter(t => f(t) && !n.doneIds.includes(`${t.x},${t.y}`)).map(t => ({ stain: t }));
  const wrap = list => list.map(obj => ({ obj }));
  if (n.role === 'maid') return [
    ['dishes', wrap(objs(o => o.serving?.spoiled))],
    ['stain', floor(t => ['pee', 'water', 'ash'].includes(t.kind))],
    ['scrub', wrap(objs(o => o.dirty && !item(o).care && WASH_FIRST.includes(o.type)))],
    ['scrub', wrap(objs(o => o.dirty && !item(o).care))],
    ['bed', wrap(objs(o => o.messy && !s.people.some(p => p.cur?.obj === o.id)))],
    ['paper', floor(t => t.kind === 'news')]
  ];
  if (n.role === 'gardener') return [
    ['water', wrap(objs(o => item(o).care === 'water' && o.dirty))],
    ['rake', floor(t => t.kind === 'leaf')],
    ['water', wrap(objs(o => o.sown && o.grow < 1 && o.wet < cfg(sim, 'grow').wet * 0.8))],
    ['prop', wrap(objs(o => o.down))]
  ];
  return [
    ['fix', wrap(objs(o => o.broken && ELECTRIC.test(o.type)))],
    ['fix', wrap(objs(o => o.broken && item(o).group === 'plumbing'))],
    ['fix', wrap(objs(o => o.broken))]
  ];
}
function nextJob(sim, n) {
  const f = flood(sim, n);
  for (const [kind, list] of jobsFor(sim, n)) {
    let best = null;
    for (const j of list) {
      const r = j.obj ? sim.route(n, f, j.obj, false) : (([x, y]) => ({ x, y, d: f.dist[sim.grid.k(x, y)] }))(spotBy(sim, f, j.stain.x, j.stain.y) || [j.stain.x, j.stain.y]);
      if (!r || r.d < 0) { // no way through: show it, count it, and carry on with the rest
        n.doneIds.push(j.obj ? j.obj.id : `${j.stain.x},${j.stain.y}`); n.skipped = (n.skipped || 0) + 1;
        const at = j.obj || j.stain; face(n, at.x, at.y); n.cur = { action: n.role, phase: 'stuck', t: 0, auto: true };
        sim.emit('npcBlocked', { id: n.id, role: n.role, name: n.name, x: at.x, y: at.y }); return true;
      }
      if (!best || r.d < best.r.d) best = { ...j, r };
    }
    if (best) { n.job = { kind, id: best.obj?.id ?? null, x: best.stain?.x ?? best.obj.x, y: best.stain?.y ?? best.obj.y }; n.targetId = best.obj?.id ?? null; go(n, sim.grid.path(f, best.r.x, best.r.y)); return true; }
  }
  return false;
}
function finishJob(sim, n) {
  const s = sim.s, j = n.job, o = j.id ? sim.obj(j.id) : null; n.job = null; n.targetId = null; n.cur = null;
  if (j.kind === 'sinkwash') { n.carry = null; sim.emit('npcWork', { id: n.id, role: n.role, name: n.name, kind: 'dishes' }); return; }
  n.doneIds.push(j.id ?? `${j.x},${j.y}`);
  let did = false;
  if (j.kind === 'stain' || j.kind === 'paper' || j.kind === 'rake') did = Boolean(wipeStain(sim, j.x, j.y));
  else if (o && j.kind === 'dishes') {
    did = Boolean(o.serving?.spoiled); o.serving = null; o.dirty = false;
    const f = flood(sim, n), to = types => s.objects.filter(q => types.includes(q.type) && !q.broken && !q.fire).map(q => ({ q, r: sim.route(n, f, q, false) })).filter(q => q.r).sort((a, b) => a.r.d - b.r.d)[0];
    const at = did && (to(['kitchen_sink', 'sink']) || to(['trash_bin']));
    if (at) { n.carry = 'dishes'; n.job = { kind: 'sinkwash', id: at.q.id, x: at.q.x, y: at.q.y }; n.worked++; go(n, sim.grid.path(f, at.r.x, at.r.y)); return; }
  } else if (o && j.kind === 'scrub') { did = Boolean(o.dirty); o.dirty = false; }
  else if (o && j.kind === 'bed') { did = Boolean(o.messy); delete o.messy; }
  else if (o && j.kind === 'water') { did = true; if (o.sown) o.wet = cfg(sim, 'grow').wet; if (sim.item(o).care) o.dirty = false; }
  else if (o && j.kind === 'prop') { did = Boolean(o.down); delete o.down; }
  else if (o && j.kind === 'fix' && o.broken) { did = true; o.broken = false; sim.stat('repaired'); sim.emit('repaired', { id: o.id, pid: 0, paid: true }); }
  if (!did) return;
  n.worked++;
  if (n.role === 'maid') for (const p of s.people) if (!p.away) { p.needs.clean = clamp(p.needs.clean + 4); p.needs.fun = clamp(p.needs.fun + 2); }
  sim.emit('npcWork', { id: n.id, role: n.role, name: n.name, kind: j.kind });
}
export function wage(sim, role, minutes) {
  const c = cfg(sim, 'services')[role] || {}, hours = Math.max(1, Math.ceil(minutes / 60));
  const full = Math.max(c.rate ?? 40, hours * (c.hourly ?? 0));
  return Math.max(1, Math.round(full * (goodFriend(sim, role) ? 1 - (cfg(sim, 'services').friendOff ?? 0.15) : 1)));
}
export function seizeSmall(sim, amount) {
  const keep = /^(bed|crib|fridge|stove|toilet|shower|bathtub)/, list = sim.s.objects.filter(o => !fixedDown(sim, o) && !keep.test(o.type) && !kidsOf(sim, o).length);
  if (sim.s.objects.length <= 1 || !list.length) return null;
  const o = list.map(q => ({ q, d: Math.abs(sim.item(q).price - amount) })).sort((a, b) => a.d - b.d)[0].q, name = sim.item(o).name;
  takeAway(sim, o); return name;
}
function settleWage(sim, n) {
  if (n.charged) return; n.charged = true;
  const s = sim.s, skipped = n.skipped || 0;
  s.staff[n.role].bond = clamp(s.staff[n.role].bond + (n.worked ? 1 : 0));
  if (!n.worked) { sim.emit('serviceIdle', { role: n.role, name: n.name, skipped }); return; }
  const amount = wage(sim, n.role, n.onLot || 0), off = goodFriend(sim, n.role);
  if (s.money >= amount) { s.money -= amount; sim.emit('servicePaid', { role: n.role, name: n.name, amount, skipped, off }); return; }
  const ended = Boolean(s.services[n.role]); if (n.role in s.services) s.services[n.role] = false;
  const item = s.cozyMode ? null : seizeSmall(sim, amount), paid = item ? 0 : Math.max(0, s.money); s.money -= paid;
  sim.emit('serviceShort', { role: n.role, name: n.name, amount, paid, item, ended, skipped });
}
function planStaff(sim, n) {
  const c = cfg(sim, 'services')[n.role] || {}, day = n.role !== 'repairman' && (sim.s.min >= 1140 || sim.s.min < 360);
  if (n.worked < (c.tasks ?? 8) && !day && nextJob(sim, n)) return;
  settleWage(sim, n); sendOut(sim, n);
}

// ---- the repo man ----
/** the set of furniture whose worth lands closest to the debt, with as few pieces as possible */
export function pickForDebt(sim, debt) {
  const units = sim.s.objects.filter(o => !o.hostId || !sim.obj(o.hostId)).map(o => { const all = [o, ...kidsOf(sim, o)]; return { ids: all.map(q => q.id), n: all.length, v: all.reduce((t, q) => t + (sim.item(q).price || 0), 0), no: all.some(q => fixedDown(sim, q)) }; }).filter(u => !u.no);
  if (!units.length || debt <= 0) return [];
  const step = 5, top = Math.ceil((debt * 2 + Math.max(...units.map(u => u.v))) / step), best = Array(top + 1).fill(null); best[0] = { n: 0, prev: null, u: null };
  for (const u of units) { const w = Math.max(1, Math.round(u.v / step)); for (let i = top; i >= w; i--) { const b = best[i - w]; if (b && (!best[i] || b.n + u.n < best[i].n)) best[i] = { n: b.n + u.n, prev: b, u }; } }
  let at = null; const room = sim.s.objects.length - 1;
  for (let i = 1; i <= top; i++) if (best[i] && best[i].n <= room) { const d = Math.abs(i * step - debt); if (!at || d < at.d || (d === at.d && best[i].n < at.b.n)) at = { d, b: best[i] }; }
  const out = []; for (let b = at?.b; b?.u; b = b.prev) out.push(b.u.ids[0]);
  return out;
}
export const repoHere = sim => Boolean((sim.s.npcs || []).some(n => n.role === 'repo' && !n.leaving));
export const REPO_LOCK = 'รอเจ้าหน้าที่ยึดของกลับก่อนนะ';
function closeDebt(sim, n) {
  const s = sim.s, next = s.bills?.next || 0;
  if (!n.names.length) s.money -= Math.min(Math.max(0, s.money), n.debt); // nothing left to carry out
  s.bills = next ? { amount: next, daysLeft: sim.data.balance.bills.graceDays ?? 3 } : null;
  sim.emit('repo', { debt: n.debt, count: n.names.length, items: n.names, value: n.value });
  if (next) sim.emit('bill', { amount: next, daysLeft: s.bills.daysLeft, stage: sim.billStage() });
}
function planRepo(sim, n) {
  const s = sim.s;
  if (!n.list) { if (!s.bills?.late) { sendOut(sim, n); return; } n.debt = s.bills.amount; n.list = pickForDebt(sim, n.debt); n.names = []; n.value = 0; }
  let o = null; while (n.list.length && !(o = sim.obj(n.list[0]))) n.list.shift();
  if (!o || s.objects.length <= 1) { closeDebt(sim, n); sendOut(sim, n); return; }
  const f = flood(sim, n), r = sim.route(n, f, o, false), at = r ? [r.x, r.y] : spotBy(sim, f, o.x, o.y, true);
  n.targetId = o.id; go(n, sim.grid.path(f, at[0], at[1]));
}
function repoTake(sim, n) {
  const s = sim.s, o = sim.obj(n.targetId); n.cur = null; n.targetId = null; n.list.shift();
  if (!o || o.baby || s.objects.length <= 1) return;
  const all = [o, ...kidsOf(sim, o)], v = all.reduce((t, q) => t + (sim.item(q).price || 0), 0);
  for (const q of all) n.names.push(sim.item(q).name); n.value += v; n.worked++;
  if (s.bills) s.bills.amount = Math.max(1, s.bills.amount - v);
  for (const p of homeFolk(s)) if (far(p, o.x, o.y) <= 7) { p.needs.fun = clamp(p.needs.fun - 12); p.needs.social = clamp(p.needs.social - 6); }
  sim.emit('repoTake', { x: o.x, y: o.y, tx: n.x, ty: n.y, objType: o.type, item: sim.item(o).name });
  takeAway(sim, o);
}

// ---- baby and school officers ----
export function neglected(sim, o) { // called by the baby clock when the crying went on too long
  const bb = o.baby, c = cfg(sim, 'baby'), max = c.neglectMax ?? 720;
  if (!bb.warned) { bb.warned = true; bb.neglect = Math.max(0, max - (c.lastChance ?? 360)); sim.emit('babyWarn', { id: o.id, name: bb.name }); return; }
  bb.neglect = max; if (!npcOf(sim.s, 'social')) { const n = sim.spawnNpc('social'); if (n) n.targetId = o.id; }
}
const inNeed = (sim, o) => o?.baby?.crying && o.baby.neglect >= (cfg(sim, 'baby').neglectMax ?? 720);
export function schoolFailed(sim, p) {
  const s = sim.s; p.school.officer = s.cozyMode || s.people.length < 2 ? 'tutor' : 'boarding';
  sim.emit('schoolOfficer', { pid: p.id, name: p.name, kind: p.school.officer });
}

// ---- rescue teams ----
export function callEmergency(sim, kind) {
  const s = sim.s, role = kind === 'fire' ? 'firefighter' : 'police';
  if (npcOf(s, role)) return { ok: false, reason: role === 'police' ? 'ตำรวจกำลังมาแล้ว' : 'พี่ดับเพลิงกำลังมาแล้ว' };
  const real = role === 'police' ? npcOf(s, 'burglar') || s.theftDay === s.day : s.objects.some(o => o.fire);
  const n = sim.spawnNpc(role); if (!n) return { ok: false, reason: 'โทรไม่ติด' };
  n.scold = !real; n.report = role === 'police' && !npcOf(s, 'burglar') && s.theftDay === s.day;
  return { ok: true, real: Boolean(real) };
}
function houseFront(sim, n) { // the last step outside on the way to the first room
  const g = sim.grid, f = flood(sim, n); let best = null;
  for (let y = 0; y < g.rows; y++) for (let x = 0; x < g.cols; x++) if (sim.indoor(x, y)) { const d = f.dist[g.k(x, y)]; if (d >= 0 && (!best || d < best[2])) best = [x, y, d]; }
  if (!best) return spotBy(sim, f, Math.floor(g.cols / 2), Math.floor(g.rows / 2), true);
  return [...g.path(f, best[0], best[1])].reverse().find(([x, y]) => !sim.indoor(x, y)) || cell(n);
}
function planVisitDoor(sim, n) { const at = houseFront(sim, n); n.atDoor = true; go(n, sim.grid.path(flood(sim, n), at[0], at[1])); }
function planFire(sim, n) {
  if (n.scold) { planVisitDoor(sim, n); return; }
  const f = flood(sim, n), list = sim.s.objects.filter(o => o.fire).map(o => { const r = sim.route(n, f, o, false), at = r ? [r.x, r.y] : spotBy(sim, f, o.x, o.y, true); return { o, at, d: r ? r.d : 500 }; }).sort((a, b) => a.d - b.d);
  if (!list.length) { fireReport(sim); sendOut(sim, n); return; }
  n.targetId = list[0].o.id; go(n, sim.grid.path(f, ...list[0].at));
}
export function burned(sim, o) { // an object was lost to fire: it still stands, but it is worth half and needs a repair
  const h = cfg(sim, 'hazards'), s = sim.s, loss = o.burnt ? 0 : Math.round((sim.item(o).price || 0) * (h.burnLoss ?? 0.5));
  o.burnt = true; s.fireLoss = (s.fireLoss || 0) + loss; addStain(sim, o.x, o.y, 'ash');
}
export function fireReport(sim) {
  const s = sim.s, h = cfg(sim, 'hazards'), loss = s.fireLoss || 0; if (!loss || s.objects.some(o => o.fire)) return;
  s.fireLoss = 0; const back = loss >= (h.insureFrom ?? 300) ? Math.min(h.insureMax ?? 500, Math.round(loss * (h.insure ?? 0.4) / 10) * 10) : 0;
  if (back) sim.earn(back, 'insurance'); sim.emit('fireReport', { loss, back });
}
export function spreadFire(sim) {
  const s = sim.s, h = cfg(sim, 'hazards'), hot = s.objects.filter(o => o.fire); if (!hot.length || hot.length >= (h.fireMost ?? 4)) return;
  for (const o of hot) {
    const step = Math.floor((o.fireMin || 0) / (h.spreadEvery ?? 30)); if (!step || step === (o.spread || 0)) continue; o.spread = step;
    if (sim.rand() >= (s.cozyMode ? h.spreadCozy ?? 0.15 : h.spread ?? 0.35)) continue;
    const near = s.objects.filter(q => !q.fire && !q.burnt && !q.baby && !sim.item(q).memorial && !sim.item(q).poolLadder && !sim.item(q).flat && sim.indoor(q.x, q.y) && far(q, o.x, o.y) <= 2);
    if (near.length) { const q = near[Math.floor(sim.rand() * near.length)]; sim.startFire(q); return; }
  }
}
const LOOT = /^(tv_|computer|laptop|stereo|painting_|sculpture|clock_antique|guitar|aquarium|arcade)/;
function lootList(sim) {
  const s = sim.s, ok = o => sim.indoor(o.x, o.y) && !fixedDown(sim, o) && !sim.item(o).flat && !sim.item(o).alarm && !o.fire && !kidsOf(sim, o).length, price = (a, b) => sim.item(b).price - sim.item(a).price;
  const all = s.objects.filter(ok), good = all.filter(o => LOOT.test(o.type)).sort(price);
  return good.length ? good : all.filter(o => !/^(bed|crib|fridge|stove|toilet|shower|bathtub|sink|kitchen|counter)/.test(o.type)).sort(price);
}
function planBurglar(sim, n) {
  if (n.frozen) { n.cur = { action: n.role, phase: 'frozen', t: 0, auto: true }; return; }
  const f = flood(sim, n);
  if (!n.stolen) for (const o of lootList(sim)) { if (n.doneIds.includes(o.id)) continue; const r = sim.route(n, f, o, false); if (!r) continue; n.targetId = o.id; go(n, sim.grid.path(f, r.x, r.y)); return; }
  sendOut(sim, n);
}
function ringAlarm(sim, n) {
  n.frozen = true; n.targetId = null; n.cur = { action: n.role, phase: 'frozen', t: 0, auto: true };
  sim.emit('alarmTriggered', {}); for (const p of sim.s.people) if (p.cur?.action === 'sleep') sim.stop(p);
  if (!npcOf(sim.s, 'police')) sim.spawnNpc('police');
}
function planPolice(sim, n) {
  const thief = npcOf(sim.s, 'burglar'); if (n.scold || n.report) { planVisitDoor(sim, n); return; }
  if (!thief) { sendOut(sim, n); return; }
  const f = flood(sim, n), at = spotBy(sim, f, thief.x, thief.y, true); n.chase = 0; go(n, sim.grid.path(f, at[0], at[1]));
}
function giveBack(sim, o) {
  if (o.hostId && !sim.obj(o.hostId)) delete o.hostId;
  if (sim.canPlace(o.type, o.x, o.y, o.rot).ok) { sim.s.objects.push(o); sim.rebuild(); for (const p of sim.s.people) if (!p.cur) sim.unstick(p); } else sim.earn(sim.sellPrice(o), 'returned');
}
function caught(sim, n, thief) {
  const s = sim.s, reward = cfg(sim, 'burglar').reward ?? 500; let returned = null;
  if (thief.stolen) { returned = sim.item(thief.stolen).name; giveBack(sim, thief.stolen); thief.stolen = null; }
  s.npcs = s.npcs.filter(q => q !== thief); s.theftDay = 0; sim.earn(reward, 'bounty');
  sim.emit('burglarCaught', { reward, returned }); n.fight = false; sendOut(sim, n);
}
function fine(sim, n) {
  const s = sim.s, c = cfg(sim, 'emergency'), lo = c.fineMin ?? 100, hi = c.fineMax ?? 150, amount = Math.min(Math.max(0, s.money), Math.round((lo + sim.rand() * (hi - lo)) / 10) * 10);
  s.money -= amount; sim.emit('falseAlarm', { role: n.role, name: n.name, amount });
}

// ---- the three odd ones ----
export const pleadOdds = sim => { const c = cfg(sim, 'crisis'), hasFate = sim.s.objects.some(o => o.type === 'fate_hourglass' && !o.broken && !o.fire); return clamp((c.pleadChance ?? 0.25) + sim.s.bond * (c.pleadBond ?? 0.005) + (sim.s.objects.some(o => sim.item(o).hourglass) ? c.hourglass ?? 0.2 : 0) + (hasFate ? 0.15 : 0), 0.1, 0.95); };
export function grimTakes(sim, n) {
  const s = sim.s, p = sim.person(n.targetPid), adults = s.people.filter(x => x.age !== 'child').length;
  if (p?.inCrisis && adults > 1) {
    const { name } = p, cause = n.cause || 'starve';
    sim.removePerson(p.id); remembered(sim, name, cause); sim.emit('grimTook', { name, day: s.day, cause });
  } else if (p) { p.inCrisis = false; p.needs.hunger = 45; p.needs.energy = 45; p.crisisMin = 0; }
  sendOut(sim, n);
}
export function grimSpares(sim, n, by) {
  const p = sim.person(n.targetPid), up = cfg(sim, 'crisis').revive ?? 30;
  for (const k of Object.keys(p.needs)) p.needs[k] = up; p.crisisMin = 0; p.inCrisis = false;
  sendOut(sim, n); sim.emit('grimSpared', { pid: p.id, name: p.name, by: by.name });
}
/** real seconds, only while the game is running: the time the family has to plead */
export function realTick(sim, sec) {
  const n = npcOf(sim.s, 'grim'); if (!n || n.leaving || n.cur?.phase !== 'do') return;
  n.real = true; n.left -= sec; if (n.left <= 0) grimTakes(sim, n);
}
function planGhost(sim, n) {
  const s = sim.s, c = cfg(sim, 'ghost');
  if (n.cause === 'starve' && !n.snack) { n.snack = true; const o = s.objects.find(q => /^fridge/.test(q.type)); if (o) { n.targetId = o.id; go(n, [[o.x, o.y + 0.5]]); return; } }
  const who = homeFolk(s).filter(p => !n.doneIds.includes(p.id));
  if (!who.length || n.worked >= (c.scares ?? 2) || !within(s.min, c.startMin ?? 0, c.endMin ?? 240)) { sendOut(sim, n); return; }
  const p = who[Math.floor(sim.rand() * who.length)]; n.targetPid = p.id; go(n, [[p.x + 0.7, p.y]]);
}
function ghostDone(sim, n) {
  const s = sim.s, c = cfg(sim, 'ghost'), p = n.targetPid === null || n.targetPid === undefined ? null : sim.person(n.targetPid); n.cur = null;
  if (n.targetId) { n.targetId = null; s.leftovers = Math.max(0, s.leftovers - 1); sim.emit('ghostFridge', { ghostName: n.ghostName }); return; }
  n.targetPid = null; if (!p || p.away) return;
  const drop = (k, v) => { if (k in p.needs) p.needs[k] = Math.max(Math.min(p.needs[k], 5), p.needs[k] - v); }; // a fright, never a danger
  drop('energy', c.energyDrop ?? 18); drop('fun', c.funDrop ?? 15); drop('bladder', c.bladderDrop ?? 12);
  if (p.cur?.action === 'sleep') sim.stop(p);
  n.doneIds.push(p.id); n.worked++; if (n.cause === 'drown') addStain(sim, p.x, p.y, 'water');
  sim.emit('ghostScare', { pid: p.id, name: p.name, ghostName: n.ghostName || n.name });
}
export const clownPainting = sim => sim.s.objects.find(o => sim.item(o).clown) || null;
function planClown(sim, n) {
  const s = sim.s, q = cfg(sim, 'quirks'), home = homeFolk(s).filter(p => !p.inCrisis);
  if (n.held) { n.cur = { action: n.role, phase: 'frozen', t: 0, auto: true }; return; }
  const happy = home.length > 0 && home.every(p => sim.mood(p) > (q.clownLeaveMood ?? 60));
  if (happy) { sim.emit('clownCheered'); sendOut(sim, n); return; }
  if (!home.length || !clownPainting(sim)) { sendOut(sim, n); return; }
  if (n.jokeDay !== s.day) { n.jokeDay = s.day; n.jokes = 0; n.doneIds = []; }
  toPerson(sim, n, [...home].sort((a, b) => sim.mood(a) - sim.mood(b))[0]);
}
function clownDone(sim, n) {
  const s = sim.s, q = cfg(sim, 'quirks'), p = sim.person(n.targetPid); n.targetPid = null;
  act(n, 'mope', q.clownRest ?? 45); if (!p || p.away) return;
  if (asleep(p)) { if (n.doneIds.includes(p.id)) return; n.doneIds.push(p.id); sim.stop(p); p.needs.energy = clamp(p.needs.energy - 3, Math.min(5, p.needs.energy)); sim.emit('clownSob', { pid: p.id, name: p.name }); return; }
  if (n.jokes >= (q.clownJokes ?? 5)) return; n.jokes++; n.worked++;
  p.needs.fun = clamp(p.needs.fun - (q.clownFunDrop ?? 6)); p.needs.social = clamp(p.needs.social - (q.clownSocialDrop ?? 5));
  sim.emit('clownAnnoy', { pid: p.id, name: p.name });
}

// ---- when they come ----
function callIn(sim, dt) {
  const s = sim.s, srv = cfg(sim, 'services'), bg = cfg(sim, 'burglar'), gh = cfg(sim, 'ghost'), qk = cfg(sim, 'quirks'), here = r => Boolean(npcOf(s, r));
  const full = headcount(sim) >= (cfg(sim, 'street').lotMax ?? 8), due = (role, d, till = 900) => s.services[role] && s[d] !== s.day && !here(role) && s.min >= (srv[role]?.hour ?? 600) && s.min < till;
  if (!full && due('maid', 'maidDay')) { s.maidDay = s.day; sim.spawnNpc('maid'); }
  if (!full && (s.day - 1) % (srv.gardener?.every ?? 3) === 0 && due('gardener', 'gardenerDay')) { s.gardenerDay = s.day; sim.spawnNpc('gardener'); }
  if (s.bills?.late && !here('repo') && s.min >= (sim.data.balance.bills.repoHour ?? 540) && s.min < 1200) sim.spawnNpc('repo');
  if (s.min >= 420 && s.min < 1200) for (const p of s.people) if (p.school?.officer && !p.away && !p.inCrisis && !here(p.school.officer)) sim.spawnNpc(p.school.officer).targetPid = p.id;
  if (!full && within(s.min, bg.startMin ?? 0, bg.endMin ?? 240) && (s.burglarDay || 0) < s.day && s.people.length && s.people.every(p => p.away || asleep(p))) {
    s.burglarDay = s.day; if (sim.rand() < (bg.chance ?? 0.08)) sim.spawnBurglar();
  }
  if (!full && within(s.min, gh.startMin ?? 0, gh.endMin ?? 240) && s.ghostDay !== s.day && !here('ghost') && (haunting(s).length || s.objects.some(restless))) {
    s.ghostDay = s.day; if (sim.rand() < (gh.chance ?? 0.35)) sim.spawnGhost();
  }
  if (within(s.min, qk.prankStartMin ?? 1320, qk.prankEndMin ?? 180) && s.prankDay !== s.day && s.day >= 2 && s.people.some(p => !p.away) && !here('burglar')) {
    s.prankDay = s.day; if (sim.rand() < (qk.prankChance ?? 0.14)) sim.triggerPrankCall();
  }
  if (!full && s.clownDay !== s.day && !here('clown') && clownPainting(sim) && s.people.some(p => !p.away && !p.inCrisis && sim.mood(p) < (qk.clownMoodBelow ?? 25))) { s.clownDay = s.day; sim.spawnClown(); }
}

// ---- what each one plans next, and what happens when an errand is done ----
const PLAN = {
  maid: planStaff, gardener: planStaff, repairman: planStaff, repo: planRepo, police: planPolice, firefighter: planFire, burglar: planBurglar, ghost: planGhost, clown: planClown,
  grim(sim, n) { const p = sim.person(n.targetPid); if (!p?.inCrisis || !toPerson(sim, n, p)) sendOut(sim, n); },
  social(sim, n) { const o = sim.obj(n.targetId); if (!inNeed(sim, o)) { if (o?.baby) sim.emit('babySafe', { id: o.id, name: o.baby.name }); sendOut(sim, n); return; } const f = flood(sim, n), at = spotBy(sim, f, o.x, o.y, true), id = o.id; go(n, sim.grid.path(f, at[0], at[1])); n.targetId = id; },
  boarding(sim, n) { const p = sim.person(n.targetPid); if (!p?.school?.officer || p.away || !toPerson(sim, n, p)) sendOut(sim, n); },
  tutor(sim, n) { PLAN.boarding(sim, n); },
  catcher(sim, n) { const c = npcOf(sim.s, 'clown'); if (!c || c.leaving) { sendOut(sim, n); return; } c.held = true; c.cur = null; const f = flood(sim, n), at = spotBy(sim, f, c.x, c.y, true); go(n, sim.grid.path(f, at[0], at[1])); }
};
function arrive(sim, n) {
  const look = () => { const p = n.targetPid !== null && n.targetPid !== undefined ? sim.person(n.targetPid) : null; if (p) face(n, p.x, p.y); };
  if (STAFF.includes(n.role)) { if (!n.job) { n.cur = null; return; } face(n, n.job.x, n.job.y); act(n, n.job.kind, JOB_MIN[n.job.kind] / (goodFriend(sim, n.role) ? cfg(sim, 'services').friendSpeed ?? 1.2 : 1)); return; }
  if (n.atDoor) { act(n, 'scold', 9); return; }
  if (n.role === 'firefighter') { const o = sim.obj(n.targetId); if (o) face(n, o.x, o.y); act(n, 'spray', 7); return; }
  if (n.role === 'repo') { const o = sim.obj(n.targetId); if (o) face(n, o.x, o.y); act(n, 'suck', 6); return; }
  if (n.role === 'burglar') { const o = sim.obj(n.targetId); if (o) face(n, o.x, o.y); act(n, 'grab', 8); return; }
  if (n.role === 'police') { n.cur = null; return; }
  look();
  if (n.role === 'grim') { n.left = cfg(sim, 'crisis').pleadSeconds ?? 20; act(n, 'wait', cfg(sim, 'crisis').pleadMin ?? 90); sim.emit('grimWaits', { pid: n.targetPid, name: sim.person(n.targetPid)?.name, seconds: n.left }); return; }
  act(n, n.role, { ghost: 8, clown: 10, social: 8, boarding: 8, tutor: 20, catcher: 8 }[n.role] ?? 8);
}
function done(sim, n) {
  const s = sim.s, kind = n.cur.kind;
  if (STAFF.includes(n.role)) { if (n.job) finishJob(sim, n); else n.cur = null; return; }
  if (kind === 'scold') { if (n.scold) fine(sim, n); else sim.emit('policeReport', { name: n.name }); if (n.report) s.theftDay = 0; sendOut(sim, n); return; }
  if (n.role === 'firefighter') { const o = sim.obj(n.targetId); n.cur = null; n.targetId = null; if (o?.fire) { o.fire = false; o.fireMin = 0; o.spread = 0; o.dirty = true; sim.emit('fireOut', { id: o.id, by: n.name }); } return; }
  if (n.role === 'repo') { repoTake(sim, n); return; }
  if (n.role === 'burglar') {
    const o = sim.obj(n.targetId); n.cur = null; n.targetId = null;
    if (o && s.objects.length > 1) { takeAway(sim, o); n.stolen = o; n.worked++; s.theftDay = s.day; sim.emit('burglarStole', { item: sim.item(o).name, price: sim.item(o).price }); }
    sendOut(sim, n); return;
  }
  if (n.role === 'ghost') { ghostDone(sim, n); return; }
  if (n.role === 'clown') { if (kind === 'mope') n.cur = null; else clownDone(sim, n); return; }
  if (n.role === 'grim') { if (!n.real) grimTakes(sim, n); return; }
  if (n.role === 'social') {
    const o = sim.obj(n.targetId);
    if (inNeed(sim, o)) { const { name } = o.baby; for (const p of s.people) if (p.cur?.obj === o.id) sim.stop(p); o.baby = null; n.carry = 'baby'; sim.stat('babiesLost'); sim.emit('babyTaken', { id: o.id, name }); } else if (o?.baby) sim.emit('babySafe', { id: o.id, name: o.baby.name });
    sendOut(sim, n); return;
  }
  const p = sim.person(n.targetPid);
  if (n.role === 'boarding') {
    if (p?.school?.officer && !p.away && s.people.length > 1) { const { name } = p; n.kid = { ...p.look }; sim.removePerson(p.id); sim.emit('militarySchool', { name, taken: true }); } else if (p?.school && !p.away) p.school.officer = null;
    sendOut(sim, n); return;
  }
  if (n.role === 'tutor') {
    if (p?.school) { const c = cfg(sim, 'school'), amount = Math.min(Math.max(0, s.money), c.tutorFee ?? 120); s.money -= amount; p.school.officer = null; p.school.fStreak = 0; p.school.gradeXp = clamp(p.school.gradeXp + (c.tutorXp ?? 15)); sim.emit('militarySchool', { pid: p.id, name: p.name, taken: false, amount }); }
    sendOut(sim, n); return;
  }
  if (n.role === 'catcher') { const c = npcOf(s, 'clown'); if (c) sendOut(sim, c); for (const q of homeFolk(s)) q.needs.fun = clamp(q.needs.fun + 10); sim.emit('clownCaught', {}); }
  sendOut(sim, n);
}
function walk(sim, n, dt) {
  const c = n.cur; let left = sim.data.balance.walk * (RESCUE.includes(n.role) ? 1.5 : 1) * dt;
  while (left > 0 && c.path.length) {
    const [x, y, nfl = 0] = c.path[0], curFl = n.fl || 0;
    if (nfl !== curFl) {
      if (!n.stair) n.stair = { up: nfl > curFl, dist: 0, total: 3, from: [n.x, n.y], to: [x, y] };
      const need = n.stair.total - n.stair.dist;
      if (need <= left) { n.x = x; n.y = y; n.fl = nfl; n.stair = null; left -= need; c.path.shift(); }
      else { n.stair.dist += left; const prog = n.stair.dist / n.stair.total; n.x = n.stair.from[0] + (n.stair.to[0] - n.stair.from[0]) * prog; n.y = n.stair.from[1] + (n.stair.to[1] - n.stair.from[1]) * prog; left = 0; }
      continue;
    }
    const dx = x - n.x, dy = y - n.y, d = Math.hypot(dx, dy); if (d > 1e-6) face(n, x, y);
    if (d <= left) { n.x = x; n.y = y; left -= d; c.path.shift(); } else { n.x += dx / d * left; n.y += dy / d * left; left = 0; }
  }
}
export function stepNpcs(sim, dt) {
  const s = sim.s; callIn(sim, dt);
  const fade = cfg(sim, 'street').fade ?? 4;
  for (const n of [...s.npcs]) {
    if (!s.npcs.includes(n)) continue;
    n.onLot = (n.onLot || 0) + dt;
    if (n.leaving) {
      const g = sim.lotSpec().gate, away = n.role !== 'ghost' && (Math.round(n.x) !== g.x || Math.round(n.y) !== g.y);
      if (!n.cur?.path && away) sendOut(sim, n);
      if (n.cur?.path?.length) walk(sim, n, dt);
      if ((n.cur?.path?.length ?? 0) <= 1) n.fade = Math.min(n.fade ?? 1, 1) - dt / fade;
      if (!n.cur?.path?.length && (n.fade ?? 0) <= 0) { s.npcs = s.npcs.filter(q => q !== n); if (n.role === 'burglar' && n.stolen) sim.emit('burglarGone', { item: sim.item(n.stolen).name }); sim.emit('npcLeave', { role: n.role, name: n.name }); }
      else if (n.role === 'burglar') meet(sim, n);
      continue;
    }
    if (n.cur?.mate !== undefined) { if (sim.s.people[n.cur.mate]?.cur?.mate !== n.id) n.cur = null; else { n.cur.t += dt; continue; } }
    if (n.fight) continue; // the police officer keeps this clock
    if (!n.cur) { if (n.job && STAFF.includes(n.role)) { n.job = null; n.targetId = null; } PLAN[n.role]?.(sim, n); if (!PLAN[n.role]) sendOut(sim, n); if (!n.cur) continue; }
    const c = n.cur; c.t += dt;
    if (c.phase === 'walk') {
      walk(sim, n, dt);
      if (n.role === 'police') { n.chase = (n.chase || 0) + dt; if (meetPolice(sim, n)) continue; if (n.chase > 3 && !n.atDoor) { n.cur = null; continue; } }
      if (n.role === 'burglar' && !n.frozen && sim.hasAlarm() && sim.indoor(...cell(n))) { ringAlarm(sim, n); continue; }
      if (!c.path.length) arrive(sim, n);
    } else if (c.phase === 'fight') {
      const thief = npcOf(s, 'burglar'); if (!thief) { n.cur = null; continue; }
      if (c.t >= (cfg(sim, 'burglar').fightMin ?? 10)) caught(sim, n, thief);
    } else if (c.phase === 'stuck') { if (c.t >= 3) n.cur = null; }
    else if (c.phase === 'frozen') { if (n.role === 'burglar' && !npcOf(s, 'police')) sim.spawnNpc('police'); if (n.role === 'clown' && !npcOf(s, 'catcher')) { n.held = false; n.cur = null; } }
    else if (c.t >= c.min) done(sim, n);
  }
}
function meetPolice(sim, n) {
  const thief = npcOf(sim.s, 'burglar'); if (!thief || n.scold || n.report || Math.hypot(thief.x - n.x, thief.y - n.y) > 1.5) return false;
  thief.fight = true; thief.leaving = false; thief.fade = 1; thief.cur = { action: 'burglar', phase: 'fight', t: 0, auto: true }; face(thief, n.x, n.y); face(n, thief.x, thief.y);
  n.fight = false; n.cur = { action: 'police', phase: 'fight', t: 0, auto: true }; sim.emit('policeFight', { x: (n.x + thief.x) / 2, y: (n.y + thief.y) / 2 }); return true;
}
const meet = (sim, thief) => { const n = npcOf(sim.s, 'police'); if (n && !n.leaving && n.cur?.phase === 'walk') meetPolice(sim, n); };
