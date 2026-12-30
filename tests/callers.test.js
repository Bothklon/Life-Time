// Everyone who comes to the lot on business: helpers, rescue teams, the repo man, child welfare, the Reaper, ghosts and the clown.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Sim, freshState, sanitize, toSave } from '../src/logic/sim.js';
import { addStain, goodFriend, neglected, pleadOdds, sanitizeStains, schoolFailed, spreadFire, stainAt, wage } from '../src/logic/callers.js';
import { suckAt } from '../core/fx/puff.js';

const load = n => JSON.parse(readFileSync(new URL(`../data/${n}.json`, import.meta.url)));
const data = Object.fromEntries(['actions', 'balance', 'catalog', 'home', 'people', 'memories', 'narrative', 'goals'].map(n => [n, load(n)]));
const make = (seed = 1, at = 600) => { const s = new Sim(data, freshState(data, undefined, seed)); s.s.life.wagon = 'done'; s.s.nextVisitDay = 99; s.s.life.day = 99; s.s.life.dropDay = s.s.life.callDay = 1; s.s.askedAt = 1e9; s.s.day = 5; s.s.min = at; s.s.money = 1000; s.s.burglarDay = s.s.ghostDay = s.s.prankDay = 99; s.drain(); return s; };
const run = (s, min, stop = () => false) => { const ev = []; for (let t = 0; t < min && !stop(ev); t++) { s.advance(1); for (const p of s.s.people) if (!p.inCrisis) for (const k of Object.keys(p.needs)) p.needs[k] = Math.max(p.needs[k], 80); ev.push(...s.drain()); } return ev; };
const has = (ev, type, f = {}) => ev.find(e => e.type === type && Object.entries(f).every(([k, v]) => e[k] === v));
const got = type => ev => Boolean(has(ev, type));
const put = (s, type, x, y) => { const o = { id: s.s.nextId++, type, x, y, rot: 0 }; s.s.objects.push(o); s.rebuild(); return o; };

test('maid mops, scrubs and makes the bed, then takes her pay and leaves', () => {
  const s = make(2, 598); const bed = s.s.objects.find(o => o.type.startsWith('bed')); bed.messy = true;
  const toilet = s.s.objects.find(o => o.type === 'toilet'); for (const o of s.s.objects) if (/^(toilet|stove|sink|shower)/.test(o.type)) o.dirty = true;
  s.toggleService('maid'); s.drain(); const m0 = s.s.money, ev = run(s, 260, got('npcLeave'));
  assert.equal(toilet.dirty, false); assert.ok(!bed.messy); const paid = has(ev, 'servicePaid', { role: 'maid' });
  assert.ok(paid && paid.amount >= 40); assert.ok(s.s.money <= m0 - paid.amount + 400); assert.equal(s.s.npcs.length, 0); assert.ok(s.s.staff.maid.bond > 10);
});
test('a walled-off job: the helper shows the dead end, skips it and says so on the bill', () => {
  const s = make(3), stove = s.s.objects.find(o => o.type === 'stove'); stove.broken = true;
  const route = s.route.bind(s); s.route = (who, f, o, any) => (who.role && o === stove ? null : route(who, f, o, any));
  assert.equal(s.callRepairman().ok, true); const ev = run(s, 80, got('npcLeave'));
  assert.ok(has(ev, 'npcBlocked')); assert.equal(has(ev, 'serviceIdle').skipped, 1); assert.equal(has(ev, 'servicePaid'), undefined); assert.equal(stove.broken, true);
});
test('short of cash: cozy takes what is there, classic takes a small thing, both end the contract', () => {
  for (const cozy of [true, false]) {
    const s = make(4, 598); s.s.cozyMode = cozy; s.s.money = 12; s.earn = () => {}; for (const o of s.s.objects) if (/^(toilet|stove|sink|shower)/.test(o.type)) o.dirty = true;
    s.s.services.maid = true; const n = s.s.objects.length, ev = run(s, 260, got('serviceShort')), e = has(ev, 'serviceShort');
    assert.ok(e, `cozy ${cozy}`); assert.equal(e.ended, true); assert.equal(s.s.services.maid, false);
    if (cozy) { assert.equal(e.item, null); assert.ok(s.s.money <= 0.001 && s.s.money >= 0); assert.equal(s.s.objects.length, n); } else { assert.ok(e.item); assert.equal(s.s.objects.length, n - 1); }
  }
});
test('talking to the helpers makes friends: 60 and up is 15% cheaper', () => {
  const s = make(5); s.s.objects.find(o => o.type === 'stove').broken = true; s.callRepairman(); run(s, 3); const npc = s.s.npcs[0], before = s.s.staff.repairman.bond, p = s.s.people[0];
  assert.ok(s.options(p, { person: npc.id }).some(a => a.id === 'chat_staff')); assert.equal(s.order(p.id, 'chat_staff', { person: npc.id }).ok, true);
  const ev = run(s, 60, got('staffChat')); assert.ok(has(ev, 'staffChat')); assert.ok(s.s.staff.repairman.bond > before);
  const full = wage(s, 'repairman', 30); s.s.staff.repairman.bond = 60; assert.ok(goodFriend(s, 'repairman')); assert.equal(wage(s, 'repairman', 30), Math.round(full * .85));
  run(s, 120); assert.equal(s.s.npcs.length, 0, 'the chat never traps the helper');
  const o = s.s.objects.find(q => q.type === 'stove'); o.broken = true; p.cur = { action: 'repair', obj: o.id, phase: 'do', t: 0, dur: 60, auto: true, tid: 9 }; assert.equal(s.callRepairman().ok, true); assert.ok(p.cur?.action !== 'repair', 'the resident leaves it to the professional');
});
test('repo man: the house is locked, the nearest set goes, never the crib, and the debt is gone', () => {
  const s = make(6, 545); const crib = put(s, 'crib', 1, 8); s.s.bills = { ...s.s.bills, amount: 200, daysLeft: 0, late: true }; s.s.money = 20; const n = s.s.objects.length;
  const ev = run(s, 3); assert.ok(has(ev, 'npcArrive', { role: 'repo' })); assert.ok(s.repoLock); assert.equal(s.buy('lamp', 7, 8, 0).ok, false); assert.equal(s.payBills().ok, false);
  const back = new Sim(data, sanitize(data, JSON.parse(JSON.stringify(toSave(s.s))))); assert.equal(back.s.bills.late, true, 'closing the page does not cancel the debt');
  ev.push(...run(s, 300, got('repo'))); const e = has(ev, 'repo'); assert.ok(e.count >= 1 && e.value >= 1); assert.ok(has(ev, 'repoTake')); assert.equal(s.s.objects.length <= n - e.count, true); assert.ok(s.obj(crib.id));
  run(s, 60); assert.ok(!s.s.bills, "the debt is gone"); assert.equal(s.repoLock, null);
});
test('child welfare: one warning, then the baby is carried out, unless somebody helps in time', () => {
  for (const saved of [false, true]) {
    const s = make(7); const crib = put(s, 'crib', 1, 8); crib.baby = { name: 'ใบบัว', days: 0, hunger: 0, fun: 0, clean: 0, crying: true, neglect: 9999 };
    neglected(s, crib); assert.ok(has(s.drain(), 'babyWarn')); assert.equal(s.s.npcs.length, 0);
    neglected(s, crib); assert.equal(s.s.npcs[0].role, 'social'); if (saved) { crib.baby.crying = false; crib.baby.neglect = 0; }
    const ev = run(s, 90, e => got('babyTaken')(e) || got('babySafe')(e)); assert.ok(has(ev, saved ? 'babySafe' : 'babyTaken')); assert.equal(Boolean(crib.baby), saved);
    if (!saved) { run(s, 60); assert.ok(s.s.memories.crib, 'kept in the memory book'); }
  }
});
test('grade F twice: classic boarding school, cozy tutor who costs money and lifts the grade', () => {
  for (const cozy of [true, false]) {
    const s = make(8, 900); s.s.cozyMode = cozy; const kid = s.s.people[s.s.people.length - 1]; Object.assign(kid, { age: 'child', job: null, school: { gradeXp: 5, fStreak: 2 } }); const n = s.s.people.length, m = s.s.money;
    schoolFailed(s, kid); const ev = run(s, 160, got('militarySchool')), e = has(ev, 'militarySchool'); assert.ok(e, `cozy ${cozy}`); assert.equal(e.taken, !cozy);
    assert.equal(s.s.people.length, cozy ? n : n - 1); if (cozy) { assert.ok(kid.school.gradeXp > 5); assert.ok(e.amount > 0 && s.s.money < m); }
    run(s, 60); assert.equal(s.s.npcs.length, 0);
  }
});
test('fire: it can spread, one crew puts out every fire, and insurance pays back a part', () => {
  const s = make(9), items = s.s.objects.filter(o => s.indoor(o.x, o.y)).slice(0, 2); for (const o of items) { o.fire = true; o.fireMin = 0; } s.s.fireLoss = 500;
  assert.equal(s.callEmergency('fire').real, true); const ev = run(s, 120, got('fireReport')), e = has(ev, 'fireReport'); assert.ok(e); assert.equal(s.s.objects.some(o => o.fire), false); assert.ok(e.back > 0 && e.back < e.loss);
  run(s, 60); assert.equal(s.s.npcs.length, 0);
  const t = make(10), hot = t.s.objects.find(o => o.type === 'stove'); t.rand = () => 0; hot.fire = true; hot.fireMin = 31; spreadFire(t); assert.ok(t.s.objects.filter(o => o.fire).length <= 2);
});
test('a prank call costs 100 to 150', () => {
  for (const kind of ['police', 'fire']) { const s = make(11), m = s.s.money; assert.equal(s.callEmergency(kind).real, false); assert.equal(s.callEmergency(kind).ok, false, 'already coming'); const ev = run(s, 90, got('falseAlarm')), e = has(ev, 'falseAlarm'); assert.ok(e && e.amount >= 100 && e.amount <= 150, kind); assert.ok(s.s.money <= m); run(s, 60); assert.equal(s.s.npcs.length, 0); }
});
test('burglar without an alarm can still be caught by a phone call: the loot comes home with 500', () => {
  const s = make(12, 60); s.s.people.forEach(p => { p.needs.energy = 5; }); const n = s.s.objects.length; assert.equal(s.spawnBurglar(), true);
  const a = run(s, 90, got('burglarStole')); assert.ok(has(a, 'burglarStole')); assert.equal(s.s.objects.length, n - 1); assert.equal(s.callEmergency('police').real, true);
  const cash = s.s.money, ev = run(s, 90, e => got('burglarCaught')(e) || got('burglarGone')(e)), e = has(ev, 'burglarCaught');
  if (e) { assert.ok(has(ev, 'policeFight')); assert.equal(e.reward, 500); assert.ok(e.returned); assert.ok(s.s.objects.length === n || s.s.money > cash + 500, 'back in its place, or its price if somebody stands there'); } else assert.ok(has(ev, 'burglarGone').item);
  run(s, 90); assert.equal(s.s.npcs.length, 0);
});
test('Reaper: 20 real seconds, plead wins at 30, plead fails or time runs out leaves a stone', () => {
  const start = () => { const s = make(13); s.s.cozyMode = false; assert.equal(s.triggerCrisis(s.s.people[1], 'fire'), 'grim'); const ev = run(s, 60, got('grimWaits')); assert.equal(has(ev, 'grimWaits').seconds, 20); return s; };
  let s = start(); const p = s.s.people[1]; s.realTick(19); assert.ok(s.person(1).inCrisis); s.rand = () => 0; assert.equal(s.pleadGrim(0).won, true); assert.equal(p.inCrisis, false); assert.equal(p.needs.hunger, 30);
  s = start(); const { name } = s.s.people[1], n = s.s.people.length; s.realTick(21); assert.equal(s.s.people.length, n - 1); const stone = s.s.objects.find(o => o.type === 'tombstone'); assert.equal(stone.memorialName, name); assert.equal(stone.memorialCause, 'fire');
  s = start(); s.rand = () => .999; assert.equal(s.pleadGrim(0).won, false); assert.ok(has(s.drain(), 'grimTook'));
  s = start(); const o0 = pleadOdds(s); put(s, 'hourglass', 7, 8); assert.ok(pleadOdds(s) > o0); s.s.bond = 0; const low = pleadOdds(s); s.s.bond = 100; assert.ok(pleadOdds(s) > low);
});
test('ghost: about 35% of nights with a stone, scares but never kills, drowned ones leave water', () => {
  let nights = 0; for (let i = 0; i < 300; i++) { const s = make(100 + i, 5); put(s, 'tombstone', 1, 8); s.s.ghostDay = 0; s.advance(.25); if (s.s.npcs.some(n => n.role === 'ghost')) nights++; } assert.ok(nights > 75 && nights < 135, `${nights}/300`);
  const s = make(14, 5); s.s.stains = []; const t = put(s, 'tombstone', 1, 8); t.memorialCause = 'drown'; t.memorialName = 'ปู่'; s.s.people.forEach(p => { for (const k of Object.keys(p.needs)) p.needs[k] = 6; }); s.spawnGhost(); assert.equal(s.s.npcs[0].cause, 'drown');
  const ev = []; for (let i = 0; i < 90 && !has(ev, 'ghostScare'); i++) { s.advance(1); ev.push(...s.drain()); } assert.ok(has(ev, 'ghostScare')); assert.ok(s.s.stains.some(q => q.kind === 'water')); assert.ok(s.s.people.every(p => !p.inCrisis)); assert.equal(s.s.people.length, data.people.people?.length ?? s.s.people.length);
});
test('clown needs the painting and a sad house; good moods, the catcher or fire end it', () => {
  const sad = s => { for (const p of s.s.people) for (const k of Object.keys(p.needs)) p.needs[k] = 8; };
  let s = make(15); sad(s); s.advance(1); assert.ok(!s.s.npcs.some(n => n.role === 'clown'), 'no painting, no clown');
  s = make(16); const art = put(s, 'painting_clown', 7, 8); sad(s); s.advance(1); assert.ok(s.s.npcs.some(n => n.role === 'clown')); let ev = run(s, 120, got('clownCheered')); assert.ok(has(ev, 'clownCheered'));
  s = make(17); put(s, 'painting_clown', 7, 8); sad(s); s.advance(1); const m = s.s.money; assert.equal(s.dismissClown().ok, true); assert.equal(s.s.money, m - 250); assert.equal(s.dismissClown().ok, false); assert.ok(art);
  ev = []; for (let i = 0; i < 160 && s.s.npcs.length; i++) { s.advance(1); sad(s); ev.push(...s.drain()); } assert.ok(has(ev, 'clownCaught'));
});
test('lot limits: never more than 8 heads, stains stay sane, moving out clears everyone', () => {
  const s = make(18, 598); s.s.services.maid = s.s.services.gardener = true; while (s.s.people.length + s.s.guests.length < 8) s.s.guests.push({ id: 5000 + s.s.guests.length, vid: 'x', name: 'x', needs: {}, x: 1, y: 1, mode: 'visit', leaving: true });
  s.s.min = 601; s.s.maidDay = 0; s.advance(.25); assert.equal(s.s.npcs.length, 0, 'full lot: the maid waits'); s.s.guests = []; s.advance(.25); assert.ok(s.s.npcs.some(n => n.role === 'maid'));
  const m = make(19); m.spawnClown(); addStain(m, 1, 1, 'leaf'); m.s.money = 1e6; const lot = data.home.neighborhood.find(l => l.kind === 'empty'); assert.equal(m.moveToLot(lot.id).ok, true); assert.equal(m.s.npcs.length, 0); assert.equal(m.s.stains.length, 0);
  for (let i = 0; i < 40; i++) addStain(s, i % 10, Math.floor(i / 10), 'leaf'); assert.ok(s.s.stains.length <= 12); const q = s.s.stains[0]; assert.ok(stainAt(s, q.x, q.y));
  assert.deepEqual(sanitizeStains([{ x: 1, y: 1, kind: 'leaf' }, { x: 1, y: 1, kind: 'pee' }, { x: -1, y: 0, kind: 'ash' }, { x: 2, y: 2, kind: 'lava' }, null], 10, 10), [{ x: 1, y: 1, kind: 'leaf' }]);
});
test('suction: starts at the piece, ends in the bag, shrinking', () => {
  const a = suckAt([10, 20], [100, 200], 0), b = suckAt([10, 20], [100, 200], 1); assert.deepEqual([a.x, a.y, a.scale], [10, 20, 1]); assert.ok(Math.abs(b.x - 100) < .01 && Math.abs(b.y - 200) < .01 && b.scale < .05);
});
