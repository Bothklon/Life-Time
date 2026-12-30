// Family life: asking for a baby, the days of waiting, the birth, and who is related to whom.
// Pure rules over the simulation: no drawing and no page here. Numbers live in data/balance.json under "baby".
const conf = sim => sim.data.balance.baby;
const DAY = 1440;
const other = (sim, p, pair) => (pair ? sim.s.people.find(q => q !== p && (q.cur?.pair === pair || q.queue.some(x => x.pair === pair))) : null);
const pick = (sim, list) => list[Math.floor(sim.rand() * list.length)];

export const TERM = data => data.balance.baby.termDays * DAY;
/** 0 = not expecting, 1 = small belly, 2 = big belly in the last half. */
export const bellyOf = (data, p) => (p?.expecting ? (p.expecting.left > TERM(data) / 2 ? 1 : 2) : 0);
export const onLeave = p => Boolean(p?.expecting && p.expecting.left <= DAY); // the last day at home, never counted as missed work
export const freeCrib = sim => sim.s.objects.find(o => sim.item(o).crib && !o.baby && !o.fire && !o.broken) || null;
export const waitText = p => { const h = Math.max(0, Math.ceil((p.expecting?.left ?? 0) / 60)); return h <= 0 ? 'พร้อมคลอดแล้ว' : h >= 24 ? `อีก ${Math.floor(h / 24)} วัน${h % 24 ? ` ${h % 24} ชม.` : ''}` : `อีก ${h} ชม.`; };

// Whoever grew up in this house is family with everyone here, except the one they married.
export function related(p, m) {
  const a = p.parents || [], b = m.parents || [];
  return a.includes(m.name) || b.includes(p.name) || a.some(n => b.includes(n)) || ((p.raised || m.raised) && !wed(p, m));
}
const has = v => v !== null && v !== undefined;
export const wed = (p, m) => p.spouse === m.id || m.spouse === p.id;
const parentsOf = (p, m) => (p.gender === 'f' && m.gender === 'm' ? { mom: p, dad: m } : p.gender === 'm' && m.gender === 'f' ? { mom: m, dad: p } : null);

/** Is the choice on the list at all? Only between two grown-ups who are not relatives. */
export const planOffered = (p, m) => Boolean(p && m && p !== m && p.age !== 'child' && m.age !== 'child' && !related(p, m));
/** Why not now, in the player's words. null = go ahead. inBed skips the bed itself. */
export function planBlocked(sim, p, m, inBed = false) {
  if (!planOffered(p, m)) return 'ชวนคนนี้ไม่ได้';
  const pair = parentsOf(p, m), c = conf(sim);
  if (p.inCrisis || m.inCrisis || sim.s.npcs.some(n => n.role === 'grim')) return 'ตอนนี้ยังไม่ใช่เวลา';
  if (!pair) return 'สำหรับคู่ชายหญิง คู่อื่นรับเลี้ยงได้ที่เปล';
  if (pair.mom.expecting) return 'กำลังตั้งครรภ์อยู่';
  if (pair.mom.age === 'elder') return 'วัยชราแล้ว รับเลี้ยงได้ที่เปล';
  if (!wed(p, m) && (has(p.spouse) || has(m.spouse))) return 'มีคู่สมรสอยู่แล้ว';
  if (sim.householdCount() >= (sim.data.balance.householdMax ?? 4)) return 'บ้านเต็มแล้ว (สูงสุด 4 คน)';
  if (!wed(p, m) && sim.s.bond < c.minBond) return `ต้องสนิทกัน ${c.minBond}+ หรือแต่งงานก่อน`;
  if (inBed) return null;
  const beds = sim.s.objects.filter(o => isDouble(sim, o));
  if (!beds.length) return 'ต้องมีเตียงคู่ในบ้านก่อน';
  return beds.some(o => bedFree(sim, o)) ? null : 'เตียงคู่ยังไม่ว่าง';
}
const isDouble = (sim, o) => sim.item(o).slots === 2 && sim.item(o).actions.includes('sleep');
const bedFree = (sim, o) => !o.fire && !o.broken && !sim.s.people.some(q => q.cur?.obj === o.id) && !sim.s.guests.some(q => q.cur?.obj === o.id);

/** The talk went well: both walk to the nearest free double bed. */
export function goTogether(sim, p, mateId) {
  const m = sim.person(mateId); if (!m || planBlocked(sim, p, m)) return false;
  const flood = sim.grid.flood(Math.round(p.x), Math.round(p.y), p.fl || 0), flood2 = sim.grid.flood(Math.round(m.x), Math.round(m.y), m.fl || 0);
  const bed = sim.s.objects.filter(o => isDouble(sim, o) && bedFree(sim, o)).map(o => ({ o, r: sim.route(p, flood, o, false) })).filter(x => x.r && sim.route(m, flood2, x.o, false)).sort((a, b) => a.r.d - b.r.d)[0];
  if (!bed) { sim.emit('fail', { pid: p.id, why: 'เดินไปที่เตียงคู่ไม่ถึง' }); return false; }
  const pair = sim.pairs = (sim.pairs || 0) + 1;
  for (const q of [p, m]) q.queue.unshift({ action: 'cuddle', obj: bed.o.id, auto: false, pair });
  sim.emit('babyPlan', { pid: p.id, mateId: m.id, name: p.name, mate: m.name });
  return true;
}
export const pairLost = (sim, p, pair) => Boolean(pair) && !other(sim, p, pair);
/** The clock of the scene only runs while both sit there. true = keep waiting. */
export function pairWaits(sim, p, dt) {
  const c = p.cur, m = other(sim, p, c.pair);
  if (m?.cur?.pair === c.pair && m.cur.phase === 'do') return false;
  c.t = 0; c.alone = (c.alone || 0) + dt;
  if (!m || c.alone > conf(sim).waitMin) {
    if (m) { m.queue = m.queue.filter(q => q.pair !== c.pair); if (m.cur?.pair === c.pair) sim.stop(m); }
    sim.stop(p); sim.emit('babyPlanOff', { pid: p.id, name: p.name });
  }
  return true;
}
/** The scene is over: a baby is on the way. */
export function conceive(sim, p) {
  const m = other(sim, p, p.cur?.pair); if (!m) return false;
  const pair = parentsOf(p, m), why = planBlocked(sim, p, m, true);
  sim.stop(m);
  if (!pair || why) return false;
  pair.mom.expecting = { left: TERM(sim.data), dad: pair.dad.name, look: { ...pair.dad.look }, asked: 0 };
  sim.s.bond = Math.min(100, sim.s.bond + 5);
  sim.emit('expecting', { pid: pair.mom.id, mateId: pair.dad.id, name: pair.mom.name, mate: pair.dad.name });
  return true;
}
export function stepExpecting(sim, dt) {
  for (const p of sim.s.people) {
    const e = p.expecting; if (!e) continue;
    const was = bellyOf(sim.data, p);
    e.left = Math.max(0, e.left - dt);
    if (was === 1 && bellyOf(sim.data, p) === 2) sim.emit('bellyGrow', { pid: p.id, name: p.name });
    if (e.left > DAY) continue;
    const crib = freeCrib(sim);
    if (!crib) { if (e.asked !== sim.s.day) { e.asked = sim.s.day; sim.emit('cribNeeded', { pid: p.id, name: p.name, due: e.left <= 0 }); } continue; } // the little one waits, never lost
    if (e.left > 0 || p.away || p.inCrisis) continue;
    birth(sim, p, crib);
  }
}
function birth(sim, p, crib) {
  const e = p.expecting, gender = sim.rand() < .5 ? 'f' : 'm';
  p.expecting = null; p.offDay = sim.s.day;
  const r = sim.spawnBaby(crib, p, { gender, look: mixLook(sim, gender, p.look, e.look), parents: [p.name, e.dad], born: true });
  if (!r.ok) { p.expecting = e; return; }
  if (p.cur?.action === 'work') sim.stop(p);
  p.queue = p.queue.filter(q => q.action !== 'work');
  sim.stat('babies'); sim.s.bond = Math.min(100, sim.s.bond + 8);
}

// ---- faces of the next generation ----
const KID_HAIR = { f: ['bob', 'tail', 'twinTails', 'twinBuns'], m: ['short', 'bowl', 'curtain'] };
export function mixLook(sim, gender, a, b) {
  const L = sim.data.people.looks, grey = sim.data.balance.elder?.hairColors || [], look = { ...a };
  for (const k of ['skin', 'hairColor', 'face', 'eyes', 'eyeColor', 'mouth']) look[k] = pick(sim, [a, b || a])[k] ?? 0;
  if (grey.includes(look.hairColor)) look.hairColor = [a, b || a].map(x => x.hairColor ?? 0).find(c => !grey.includes(c)) ?? 0;
  return dressKid(sim, look, gender, L);
}
/** An adopted child looks like nobody in the house on purpose. */
export function ownLook(sim, gender) {
  const L = sim.data.people.looks, any = k => Math.floor(sim.rand() * (L[k]?.length || 1));
  return dressKid(sim, { ...sim.data.people.newMember.look, skin: any('skin'), hairColor: Math.floor(sim.rand() * 4), eyeColor: any('eyeColor'), face: 0, eyes: 0, mouth: 0 }, gender, L);
}
function dressKid(sim, look, gender, L) {
  const hair = L.hair.indexOf(pick(sim, KID_HAIR[gender] || KID_HAIR.m));
  return { ...look, hair: Math.max(0, hair), hat: 0, top: 0, topColor: Math.floor(sim.rand() * L.topColor.length), bottom: 1, bottomColor: Math.floor(sim.rand() * 4), shoes: 0 };
}

// ---- save files ----
const text = v => String(v).trim().slice(0, 14);
export const cleanLook = (data, raw) => { if (!raw || typeof raw !== 'object') return null; const L = data.people.looks, out = {}; for (const k of Object.keys(L)) if (Number.isInteger(raw[k]) && L[k][raw[k]] !== undefined) out[k] = raw[k]; return Object.keys(out).length ? out : null; };
export const cleanParents = raw => (Array.isArray(raw) ? raw.filter(n => typeof n === 'string' && n.trim()).slice(0, 2).map(text) : []);
export const cleanGender = g => (g === 'm' || g === 'f' ? g : 'n');
export function cleanExpecting(data, p, raw) {
  if (!raw || typeof raw !== 'object' || !Number.isFinite(raw.left) || p.age !== 'adult' || p.gender !== 'f') return null;
  return { left: Math.min(TERM(data), Math.max(0, raw.left)), dad: typeof raw.dad === 'string' ? text(raw.dad) : '', look: cleanLook(data, raw.look), asked: 0 };
}
export const cleanBaby = (data, raw) => ({ gender: cleanGender(raw.gender), look: cleanLook(data, raw.look), parents: cleanParents(raw.parents), born: Boolean(raw.born) });
export const saveBaby = b => ({ gender: b.gender || 'n', look: b.look ? { ...b.look } : null, parents: [...(b.parents || [])], born: Boolean(b.born) });
