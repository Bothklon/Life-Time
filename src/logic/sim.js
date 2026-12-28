// Life Time rules. Pure logic: no Pixi, no DOM. All numbers and content come from data/*.json.
import { IsoGrid } from '../../core/iso/grid.js';
import { footprint, turn } from '../../core/iso/project.js';

const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
const num = (v, d, a = -Infinity, b = Infinity) => (Number.isFinite(v) ? clamp(v, a, b) : d);
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
export const FRONT = [1, 2, 3, 0]; // object rot -> direction index of its front
export const VERSION = 1;

export function freshState(data, people = data.people.start, seed = 7) {
  const b = data.balance;
  return {
    seed, day: 1, min: b.startMin, money: b.money, bond: 5, leftovers: 0, memories: {}, stats: {}, nextId: data.home.objects.length + 1,
    objects: data.home.objects.map((o, i) => ({ id: i + 1, ...o, ...(data.catalog.items[o.type].grows ? { grow: 0, wet: 0, sown: false } : {}) })),
    people: people.map((p, i) => ({
      id: i, name: p.name, trait: p.trait, look: { ...p.look }, job: { id: p.job, level: 1, xp: 0 }, x: 4 + i * 2, y: 6, dir: 1,
      needs: Object.fromEntries(b.needs.map((n, j) => [n.id, 72 - ((i * 9 + j * 7) % 20)])), skills: Object.fromEntries(Object.keys(b.skills).map(s => [s, 0])),
    })),
  };
}

// Repairs whatever a save file holds, so a broken number never reaches the game.
export function sanitize(data, raw) {
  const s = freshState(data), { home, catalog, balance: b, people: P } = data;
  if (!raw || typeof raw !== 'object') return null;
  s.seed = num(raw.seed, 7) >>> 0; s.day = Math.floor(num(raw.day, 1, 1, 1e6)); s.min = num(raw.min, b.startMin, 0, 1439.99); s.money = Math.round(num(raw.money, b.money, -1e9, 1e9));
  s.bond = num(raw.bond, 5, 0, 100); s.leftovers = Math.floor(num(raw.leftovers, 0, 0, 20));
  for (const m of data.memories) if (raw.memories?.[m.id]) s.memories[m.id] = Math.floor(num(raw.memories[m.id], 1, 1));
  for (const [k, v] of Object.entries(raw.stats ?? {}).slice(0, 40)) s.stats[k] = num(v, 0, 0, 1e9);
  if (Array.isArray(raw.objects)) {
    s.objects = [];
    const probe = new Sim(data, { ...s, people: [] });
    for (const o of raw.objects.slice(0, 120)) {
      const t = Object.hasOwn(catalog.items, o?.type) && catalog.items[o.type];
      if (!t || ![o.x, o.y, o.rot].every(Number.isInteger) || o.rot < 0 || o.rot > 3 || !probe.fits(o.type, o.x, o.y, o.rot).ok) continue;
      const c = { id: s.objects.length + 1, type: o.type, x: o.x, y: o.y, rot: o.rot };
      if (t.grows) Object.assign(c, { grow: num(o.grow, 0, 0, 1), wet: num(o.wet, 0, 0, b.grow.wet), sown: Boolean(o.sown) });
      s.objects.push(c); probe.rebuild();
    }
    s.nextId = s.objects.length + 1;
  }
  const L = P.looks;
  s.people.forEach((p, i) => {
    const r = raw.people?.[i]; if (!r) return;
    if (typeof r.name === 'string' && r.name.trim()) p.name = r.name.trim().slice(0, 14);
    if (Object.hasOwn(P.traits, r.trait)) p.trait = r.trait;
    for (const k of Object.keys(L)) if (Number.isInteger(r.look?.[k]) && L[k][r.look[k]]) p.look[k] = r.look[k];
    if (Object.hasOwn(P.jobs, r.job?.id)) p.job = { id: r.job.id, level: Math.floor(num(r.job.level, 1, 1, b.work.maxLevel)), xp: num(r.job.xp, 0, 0, b.work.promote) };
    for (const k of Object.keys(p.needs)) p.needs[k] = num(r.needs?.[k], 60, 0, 100);
    for (const k of Object.keys(p.skills)) p.skills[k] = num(r.skills?.[k], 0, 0, b.skillMax);
    if (r.away) { p.x = home.gate.x; p.y = home.gate.y; p.away = true; p.shift = num(r.shift, 0, 0, 1440); }
    else { p.x = Math.round(num(r.x, p.x, 0, home.cols - 1)); p.y = Math.round(num(r.y, p.y, 0, home.rows - 1)); }
  });
  return s;
}
export const toSave = s => ({ ...s, people: s.people.map(({ id, name, trait, look, job, x, y, needs, skills, away, shift }) => ({ id, name, trait, look, job, x, y, needs, skills, away: Boolean(away), shift: shift || 0 })) });

export class Sim {
  constructor(data, state) {
    this.data = data; this.s = state; this.events = []; this.acc = 0;
    for (const p of state.people) { p.queue = []; p.cur = null; p.idle = 0; p.on = null; p.away ??= false; p.dir ??= 1; }
    this.rebuild();
    for (const p of state.people) this.unstick(p);
  }
  // ---- small helpers ----
  emit(type, data = {}) { this.events.push({ type, ...data }); if (this.events.length > 200) this.events.shift(); }
  drain() { const e = this.events; this.events = []; return e; }
  rand() { const s = this.s; s.seed = (s.seed + 0x6d2b79f5) >>> 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  item(o) { return this.data.catalog.items[o.type]; }
  obj(id) { return this.s.objects.find(o => o.id === id); }
  person(id) { return this.s.people[id]; }
  size(o) { const t = this.item(o); return footprint(t.w, t.d, o.rot); }
  cells(o) { const [w, d] = this.size(o), out = []; for (let y = o.y; y < o.y + d; y++) for (let x = o.x; x < o.x + w; x++) out.push([x, y]); return out; }
  indoor(x, y) { return x < this.data.home.house.w && y < this.data.home.house.h; }
  mood(p) { let a = 0, b = 0; for (const n of this.data.balance.needs) { a += p.needs[n.id] * n.weight; b += n.weight; } const low = Math.min(...Object.values(p.needs)); return a / b - (low < 15 ? (15 - low) * 1.5 : 0); }
  moodName(p) { const m = Math.max(0, this.mood(p)); return this.data.balance.moods.find(x => m >= x.min).name; }
  bondName() { return this.data.balance.bonds.find(x => this.s.bond >= x.min).name; }
  workday(day = this.s.day) { return !this.data.balance.work.daysOff.includes(day % 7); }
  stat(k, n = 1) { this.s.stats[k] = (this.s.stats[k] || 0) + n; }
  earn(n, why) { this.s.money += Math.round(n); this.emit('money', { amount: Math.round(n), why }); }
  // ---- the house ----
  rebuild() {
    const h = this.data.home, g = new IsoGrid(h.cols, h.rows, h.walls);
    for (const o of this.s.objects) if (!this.item(o).flat) for (const [x, y] of this.cells(o)) g.solid[g.k(x, y)] = 1;
    this.grid = g;
  }
  unstick(p) {
    p.x = Math.round(p.x); p.y = Math.round(p.y);
    if (!this.grid.solid[this.grid.k(p.x, p.y)]) return;
    let best = null;
    for (let y = 0; y < this.grid.rows; y++) for (let x = 0; x < this.grid.cols; x++) if (!this.grid.solid[this.grid.k(x, y)]) { const d = Math.abs(x - p.x) + Math.abs(y - p.y); if (!best || d < best[2]) best = [x, y, d]; }
    if (best) [p.x, p.y] = best;
  }
  /** cells next to an object from which it can be used; the front comes first */
  access(o) {
    const own = this.cells(o), [fx, fy] = DIRS[FRONT[o.rot]], out = [];
    for (const [x, y] of own) for (const [nx, ny] of this.grid.around(x, y)) {
      if (own.some(c => c[0] === nx && c[1] === ny) || this.grid.solid[this.grid.k(nx, ny)]) continue;
      out.push({ x: nx, y: ny, front: nx - x === fx && ny - y === fy, dir: DIRS.findIndex(d => d[0] === x - nx && d[1] === y - ny) });
    }
    return out;
  }
  fits(type, x, y, rot, ignore = 0) {
    const t = this.data.catalog.items[type], [w, d] = footprint(t.w, t.d, rot), g = this.grid, gate = this.data.home.gate, no = reason => ({ ok: false, reason });
    if (x < 0 || y < 0 || x + w > g.cols || y + d > g.rows) return no('เลยขอบบ้าน');
    for (let j = y; j < y + d; j++) for (let i = x; i < x + w; i++) {
      const inn = this.indoor(i, j);
      if ((t.place === 'in' && !inn) || (t.place === 'out' && inn)) return no(t.place === 'in' ? 'วางได้เฉพาะในบ้าน' : 'วางได้เฉพาะในสวน');
      if ((i > x && !g.open(i - 1, j, i, j)) || (j > y && !g.open(i, j - 1, i, j))) return no('ติดผนัง');
      if (!t.flat && i === gate.x && j === gate.y) return no('ขวางทางเข้าบ้าน');
      for (const o of this.s.objects) if (o.id !== ignore && Boolean(this.item(o).flat) === Boolean(t.flat) && this.cells(o).some(c => c[0] === i && c[1] === j)) return no('มีของวางอยู่แล้ว');
      if (!t.flat) for (const p of this.s.people) if (!p.away && Math.round(p.x) === i && Math.round(p.y) === j) return no('มีคนยืนอยู่');
    }
    return { ok: true };
  }
  /** full check: it fits, and nobody or nothing gets walled in */
  canPlace(type, x, y, rot, ignore = 0) {
    const f = this.fits(type, x, y, rot, ignore);
    if (!f.ok || this.data.catalog.items[type].flat) return f;
    const keep = this.s.objects, grid = this.grid, gate = this.data.home.gate;
    this.s.objects = [...keep.filter(o => o.id !== ignore), { id: -1, type, x, y, rot }];
    this.rebuild();
    const reach = this.grid.flood(gate.x, gate.y).dist, ok = c => reach[this.grid.k(c.x, c.y)] >= 0;
    const bad = this.s.objects.some(o => this.item(o).slots && this.item(o).actions.length && !this.access(o).some(ok)) || this.s.people.some(p => !p.away && !ok({ x: Math.round(p.x), y: Math.round(p.y) }));
    this.s.objects = keep; this.grid = grid;
    return bad ? { ok: false, reason: 'ทางเดินตัน' } : f;
  }
  settle() { this.rebuild(); for (const p of this.s.people) { if (p.cur) this.stop(p, true); this.unstick(p); } }
  buy(type, x, y, rot) {
    const t = this.data.catalog.items[type], f = this.canPlace(type, x, y, rot);
    if (!f.ok) return f;
    if (this.s.money < t.price) return { ok: false, reason: 'เงินไม่พอ' };
    const o = { id: this.s.nextId++, type, x, y, rot, ...(t.grows ? { grow: 0, wet: 0, sown: false } : {}) };
    this.s.objects.push(o); this.s.money -= t.price; this.stat('bought'); this.settle(); this.emit('placed', { id: o.id });
    return { ok: true, id: o.id };
  }
  move(id, x, y, rot) {
    const o = this.obj(id), f = this.canPlace(o.type, x, y, rot, id);
    if (f.ok) { Object.assign(o, { x, y, rot }); this.settle(); this.emit('placed', { id }); }
    return f;
  }
  sellPrice(o) { return Math.round(this.item(o).price * this.data.balance.sellBack); }
  sell(id) {
    const o = this.obj(id); if (!o) return 0;
    for (const p of this.s.people) { if (p.cur?.obj === id) this.stop(p); p.queue = p.queue.filter(q => q.obj !== id); }
    const v = this.sellPrice(o);
    this.s.objects = this.s.objects.filter(q => q !== o); this.settle(); this.earn(v, 'sell'); this.emit('sold', { id });
    return v;
  }
  // ---- what can be done ----
  blocked(p, id, o) {
    const a = this.data.actions[id], s = this.s;
    if (a.cost && s.money < a.cost) return 'เงินไม่พอ';
    if (a.minBond && s.bond < a.minBond) return `ต้องสนิทกัน ${a.minBond}`;
    if (a.when === 'leftovers' && !s.leftovers) return 'ไม่มีของเหลือ';
    if (a.when === 'empty' && o.sown) return 'ปลูกอยู่แล้ว';
    if (a.when === 'dry' && (!o.sown || o.grow >= 1 || o.wet > 60)) return !o.sown ? 'ยังไม่ได้ปลูก' : o.grow >= 1 ? 'พร้อมเก็บแล้ว' : 'ดินยังชุ่ม';
    if (a.when === 'ripe' && !(o.sown && o.grow >= 1)) return 'ยังไม่โต';
    return null;
  }
  options(p, target) {
    const list = target.person !== undefined ? Object.keys(this.data.actions).filter(k => this.data.actions[k].social) : this.item(this.obj(target.obj)).actions;
    return list.map(id => ({ id, ...this.data.actions[id], blocked: this.blocked(p, id, this.obj(target.obj)) }));
  }
  order(pid, action, target = {}) {
    const p = this.person(pid);
    if (p.away) return { ok: false, reason: 'ออกไปทำงานอยู่' };
    if (p.queue.length >= this.data.balance.queueMax) return { ok: false, reason: 'คิวเต็มแล้ว' };
    p.queue.push({ action, ...target, auto: false });
    if (p.cur?.auto) this.stop(p);
    return { ok: true };
  }
  cancel(pid, index) { const p = this.person(pid); if (index < 0) { if (p.cur) this.stop(p); } else p.queue.splice(index, 1); }
  stop(p, requeue = false) {
    const c = p.cur; if (!c) return;
    p.cur = null; p.on = null; p.idle = 0;
    if (requeue && !c.auto && !c.lead && c.phase !== undefined) p.queue.unshift({ action: c.action, obj: c.obj, person: c.person, x: c.x, y: c.y, auto: false });
    p.x = Math.round(p.x); p.y = Math.round(p.y);
    const mate = c.mate !== undefined ? this.person(c.mate) : null;
    if (mate?.cur?.mate === p.id) { mate.cur = null; mate.on = null; mate.idle = 0; }
  }
  slot(o) { const used = this.s.people.filter(q => q.cur?.obj === o.id).map(q => q.cur.slot); for (let i = 0; i < this.item(o).slots; i++) if (!used.includes(i)) return i; return -1; }
  route(p, flood, o, front) {
    let best = null;
    for (const c of this.access(o)) { const d = flood.dist[this.grid.k(c.x, c.y)]; if (d < 0) continue; const cost = d + (front && !c.front ? 100 : 0); if (!best || cost < best.cost) best = { ...c, cost, d }; }
    return best;
  }
  begin(p, q) {
    const a = this.data.actions[q.action], flood = this.grid.flood(Math.round(p.x), Math.round(p.y)), fail = why => { if (!q.auto) this.emit('fail', { pid: p.id, why }); return false; };
    const go = { ...q, phase: 'walk', t: 0 };
    let to;
    if (a.gate) to = { ...this.data.home.gate, dir: 1 };
    else if (q.person !== undefined) {
      const m = this.person(q.person);
      if (m.away || !m || (m.cur && (!m.cur.auto || m.cur.mate !== undefined))) return fail(m.away ? 'ไม่อยู่บ้าน' : `${m.name} ยังไม่ว่าง`);
      const why = this.blocked(p, q.action); if (why) return fail(why);
      const mx = Math.round(m.x), my = Math.round(m.y);
      this.stop(m);
      m.cur = { action: q.action, phase: 'wait', t: 0, auto: true, mate: p.id, lead: true };
      go.mate = m.id;
      to = this.grid.around(mx, my).filter(([x, y]) => flood.dist[this.grid.k(x, y)] >= 0 && !this.grid.solid[this.grid.k(x, y)]).map(([x, y]) => ({ x, y, d: flood.dist[this.grid.k(x, y)], dir: DIRS.findIndex(d => d[0] === mx - x && d[1] === my - y) })).sort((u, v) => u.d - v.d)[0];
      if (!to) { m.cur = null; return fail('เดินไปไม่ถึง'); }
    } else if (q.obj !== undefined) {
      const o = this.obj(q.obj); if (!o) return false;
      const why = this.blocked(p, q.action, o); if (why) return fail(why);
      go.slot = this.slot(o); if (go.slot < 0) return fail('มีคนใช้อยู่');
      to = this.route(p, flood, o, !a.on);
      if (!to) return fail('เดินไปไม่ถึง');
    } else if (q.x !== undefined) { to = { x: q.x, y: q.y, dir: p.dir }; if (this.grid.solid[this.grid.k(q.x, q.y)] || flood.dist[this.grid.k(q.x, q.y)] < 0) return fail('เดินไปไม่ถึง'); }
    else to = { x: Math.round(p.x), y: Math.round(p.y), dir: p.dir };
    p.x = Math.round(p.x); p.y = Math.round(p.y);
    go.path = this.grid.path(flood, to.x, to.y); go.face = to.dir;
    p.cur = go;
    return true;
  }
  arrive(p) {
    const c = p.cur, a = this.data.actions[c.action], o = c.obj !== undefined ? this.obj(c.obj) : null;
    c.phase = 'do'; c.t = 0; p.dir = c.face ?? p.dir;
    if (a.gate) { p.away = true; p.shift = 0; p.cur = null; p.queue = []; this.emit('left', { pid: p.id }); return; }
    if (a.cost) { if (this.s.money < a.cost) { this.stop(p); return; } this.s.money -= a.cost; }
    if (c.action === 'leftover') this.s.leftovers = Math.max(0, this.s.leftovers - 1);
    if (o && (a.on || a.seat)) { p.on = { obj: o.id, slot: c.slot }; p.dir = FRONT[o.rot]; }
    if (c.mate !== undefined) { const m = this.person(c.mate); if (!m.cur || m.cur.mate !== p.id) { this.stop(p); return; } m.cur.phase = 'do'; m.cur.t = 0; m.dir = (p.dir + 2) % 4; this.emit('talk', { pid: p.id }); }
    this.emit('begin', { pid: p.id, action: c.action });
  }
  finish(p) {
    const c = p.cur, a = this.data.actions[c.action], o = c.obj !== undefined ? this.obj(c.obj) : null, s = this.s;
    if (a.stat) this.stat(a.stat);
    if (a.earn) this.earn(a.earn.base + Math.floor(p.skills[a.earn.skill]) * a.earn.per, c.action);
    if (c.action === 'cook') s.leftovers = Math.min(6, s.leftovers + 1);
    if (o && c.action === 'sow') Object.assign(o, { sown: true, grow: 0, wet: 0 });
    if (o && c.action === 'water') o.wet = this.data.balance.grow.wet;
    if (o && c.action === 'harvest') Object.assign(o, { sown: false, grow: 0, wet: 0 });
    if (a.bond) s.bond = clamp(s.bond + a.bond * (this.mood(p) > 40 ? 1 : 0.5) * (c.auto ? this.data.balance.auto.bond : 1));
    if (c.action !== 'walk') this.emit('done', { pid: p.id, action: c.action });
    const quality = a.then ? 1 + p.skills.cook * 0.05 : 1;
    this.stop(p);
    if (a.then) { // carry the plate to the nearest free seat, or eat standing
      const flood = this.grid.flood(p.x, p.y);
      const seat = s.objects.filter(q => this.item(q).seat && this.slot(q) >= 0).map(q => ({ q, r: this.route(p, flood, q, false) })).filter(x => x.r).sort((x, y) => x.r.d - y.r.d)[0];
      this.begin(p, { action: a.then, obj: seat?.q.id, auto: c.auto, quality });
    }
  }
  // ---- thinking for themselves ----
  think(p) {
    const { needs } = this.data.balance, flood = this.grid.flood(Math.round(p.x), Math.round(p.y)), night = this.s.min > 1290 || this.s.min < 360, opts = [];
    const score = (a, min) => { let v = 0; for (const n of needs) { const g = a.gain[n.id]; if (!g) continue; const lack = (100 - p.needs[n.id]) / 100; v += Math.sign(g) * lack * lack * n.weight * Math.min(Math.abs(g) * min, 100 - p.needs[n.id] + 4); } return v; };
    for (const o of this.s.objects) {
      const t = this.item(o); if (!t.actions.length || this.slot(o) < 0) continue;
      const r = this.route(p, flood, o, false); if (!r) continue;
      for (const id of t.actions) {
        const a = this.data.actions[id]; if (this.blocked(p, id, o)) continue;
        let v = score(a, a.until ? 220 : a.min);
        if (a.until === 'energy' && p.needs.hunger < this.data.balance.auto.supper && p.needs.energy > 8) v = 0; // eat before a long sleep
        if (a.then) v += score(this.data.actions[a.then], 22) + (id === 'leftover' ? 3 : 0);
        if (id === 'sleep') v *= night ? 2 : p.needs.energy < 25 ? 1 : 0.15;
        if (a.when && a.when !== 'leftovers') { if (id !== 'water') continue; v += 1; } // sowing and harvesting are the player's call
        if (id === 'paint') continue;
        opts.push({ v: v / (1 + r.d * 0.03) * (0.85 + this.rand() * 0.3), q: { action: id, obj: o.id, auto: true } });
      }
    }
    const m = this.s.people.find(q => q !== p && !q.away && (!q.cur || (q.cur.auto && q.cur.mate === undefined && !this.data.actions[q.cur.action].rest)));
    if (m) for (const [id, a] of Object.entries(this.data.actions)) if (a.social && !this.blocked(p, id)) opts.push({ v: score(a, a.min) * (0.85 + this.rand() * 0.3), q: { action: id, person: m.id, auto: true } });
    opts.sort((a, b) => b.v - a.v);
    return opts[0]?.v > this.data.balance.auto.care ? opts[0].q : null;
  }
  // ---- time ----
  advance(minutes) { this.acc += minutes; const d = this.data.balance.step; while (this.acc >= d) { this.acc -= d; this.step(d); } }
  step(dt) {
    const s = this.s, b = this.data.balance;
    s.min += dt;
    if (s.min >= 1440) { s.min -= 1440; s.day++; this.newDay(); }
    for (const o of s.objects) if (o.sown && o.grow < 1) {
      const was = Math.floor(o.grow * 3); o.grow = Math.min(1, o.grow + dt / b.grow.minutes * (o.wet > 0 ? 1 : b.grow.dryRate)); o.wet = Math.max(0, o.wet - dt);
      if (Math.floor(o.grow * 3) !== was) this.emit('grew', { id: o.id });
    }
    for (const p of s.people) this.live(p, dt);
    this.remember();
  }
  newDay() {
    const s = this.s, b = this.data.balance;
    s.bond = clamp(s.bond - b.bondDecay);
    this.emit('day', { day: s.day });
    if ((s.day - 1) % b.bills.every === 0) { const v = Math.round(b.bills.base + s.objects.reduce((a, o) => a + this.item(o).price, 0) * b.bills.perValue); s.money -= v; this.emit('bill', { amount: v }); }
  }
  live(p, dt) {
    const s = this.s, b = this.data.balance, w = b.work, trait = this.data.people.traits[p.trait], act = p.cur?.phase === 'do' ? this.data.actions[p.cur.action] : null;
    for (const n of b.needs) {
      let k = n.decay * (trait.decay[n.id] ?? 1);
      if (p.away) k *= w.needDrift[n.id]; else if (act?.rest) k *= 0.45;
      if (act?.gain[n.id] > 0) k = 0;
      p.needs[n.id] = clamp(p.needs[n.id] - k * dt);
    }
    if (p.away) {
      p.shift += dt;
      if (s.min >= w.end || s.min < w.start - w.leave - 1) this.comeHome(p);
      return;
    }
    const job = this.workday() && s.min >= w.start - w.leave && s.min < w.start + 90;
    if (job && p.workedDay !== s.day && p.cur?.action !== 'work') { p.workedDay = s.day; if (p.cur) this.stop(p); p.queue.unshift({ action: 'work', auto: false }); }
    const c = p.cur;
    if (!c) {
      if (p.queue.length) { this.begin(p, p.queue.shift()); return; }
      if ((p.idle += dt) >= b.idleWait) { p.idle = 0; const q = this.think(p); if (q) this.begin(p, q); else if (this.rand() < 0.4) this.wander(p); }
      return;
    }
    c.t += dt;
    if (c.phase === 'wait') { if (c.t > 60) this.stop(p); return; }
    if (c.phase === 'walk') {
      let left = b.walk * dt;
      while (left > 0 && c.path.length) {
        const [x, y] = c.path[0], dx = x - p.x, dy = y - p.y, d = Math.abs(dx) + Math.abs(dy);
        if (d > 1e-6) p.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3;
        if (d <= left) { p.x = x; p.y = y; left -= d; c.path.shift(); } else { p.x += Math.sign(dx) * Math.min(Math.abs(dx), left); p.y += Math.sign(dy) * Math.min(Math.abs(dy), left); left = 0; }
      }
      if (!c.path.length) this.arrive(p);
      return;
    }
    const a = this.data.actions[c.action];
    for (const [k, g] of Object.entries(a.gain)) p.needs[k] = clamp(p.needs[k] + g * dt * (g > 0 ? (trait.gain[k] ?? 1) * (c.quality ?? 1) : 1));
    if (trait.eatFun && a.pose === 'eat') p.needs.fun = clamp(p.needs.fun + trait.eatFun * dt);
    if (a.skill) { const was = Math.floor(p.skills[a.skill]); p.skills[a.skill] = Math.min(b.skillMax, p.skills[a.skill] + b.skillPerMin * dt * (trait.learn ?? 1) / (1 + p.skills[a.skill] * 0.25)); if (Math.floor(p.skills[a.skill]) > was) this.emit('skill', { pid: p.id, skill: a.skill, level: was + 1 }); }
    if (c.lead) return; // the one who asked ends the scene
    if (a.until ? c.t >= a.min && p.needs[a.until] >= 98 : c.t >= a.min) this.finish(p);
  }
  wander(p) { const f = this.grid.flood(Math.round(p.x), Math.round(p.y)), near = []; f.dist.forEach((d, k) => { if (d > 0 && d < 6) near.push(k); }); if (near.length) { const [x, y] = this.grid.xy(near[Math.floor(this.rand() * near.length)]); this.begin(p, { action: 'walk', x, y, auto: true }); } }
  comeHome(p) {
    const w = this.data.balance.work, J = this.data.people.jobs[p.job.id], full = clamp(p.shift / (w.end - w.start), 0, 1), mood = this.mood(p);
    p.away = false; p.shift = 0; p.x = this.data.home.gate.x; p.y = this.data.home.gate.y; p.dir = 3; p.idle = 0;
    this.earn((J.pay + J.raise * (p.job.level - 1)) * full * (0.8 + clamp(mood) / 250), 'work'); this.stat('worked');
    p.job.xp += (12 + clamp(mood) * 0.2 + p.skills[J.skill] * 4) * full;
    if (p.job.xp >= w.promote && p.job.level < w.maxLevel) { p.job.xp = 0; p.job.level++; this.stat('promoted'); this.emit('promoted', { pid: p.id, level: p.job.level }); }
    p.job.xp = Math.min(p.job.xp, w.promote);
    this.emit('home', { pid: p.id });
  }
  progress(m) { const s = this.s; return m.stat === 'bond' ? s.bond : m.stat === 'day' ? s.day : m.stat === 'skill' ? Math.max(...s.people.flatMap(p => Object.values(p.skills))) : s.stats[m.stat] || 0; }
  remember() { for (const m of this.data.memories) if (!this.s.memories[m.id] && this.progress(m) >= m.goal) { this.s.memories[m.id] = this.s.day; this.s.money += m.money; this.emit('memory', { id: m.id }); } }
}
export { turn };
