import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../tools/load.mjs';
import { Sim, freshState, sanitize, toSave, MIGRATIONS } from '../src/logic/sim.js';
const data = load(), W = data.balance.work, NEEDS = data.balance.needs.map(n => n.id);
const make = (job = 'athlete', level = 1, preset = 'cozy') => {
  const s = new Sim(data, freshState(data, undefined, 5, preset)), p = s.person(0);
  p.job = { id: job, level, xp: 0, from: 1, streak: 0, top: 0, hopAt: 0 }; fill(p); s.s.day = 2; return { s, p };
};
const fill = (p, v = 90) => { for (const n of NEEDS) p.needs[n] = v; };
const shift = (s, p, mood = 90) => { fill(p, mood); p.away = true; p.boardMood = mood; p.shift = 9999; s.comeHome(p); return s.drain(); };
const of = (ev, type) => ev.filter(e => e.type === type);

test('career data: 10 careers x 10 ranks, rising pay, bonus table, 3 skills, 4 cars and full drain', () => {
  const jobs = Object.entries(data.people.jobs); assert.equal(jobs.length, 10);
  for (const [id, J] of jobs) {
    assert.equal(J.ranks.length, 10, id); assert.equal(J.skills.length, 3); assert.equal(J.cars.length, 4);
    assert.ok(J.skills.every(k => k in data.balance.skills)); assert.ok(data.people.jobs[J.hopTo]); assert.deepEqual(Object.keys(J.drain).sort(), [...NEEDS].sort());
    J.ranks.forEach((r, i) => { if (!i) return; const q = J.ranks[i - 1]; assert.ok(r.pay > q.pay && r.bonus >= 150, `${id} ${i + 1}`); assert.ok(r.skills.every((v, k) => v >= q.skills[k] && v <= data.balance.skillMax)); assert.ok(r.friends >= q.friends && r.friends <= data.people.visitors.length); });
  }
  assert.ok(data.people.jobs.military.ranks.every(r => r.friends === 0));
});
test('shift drain: rank multiplier, pace after it, and the 75 cap last', () => {
  const { s, p } = make('military', 1);
  assert.equal(s.shiftDrain(p).energy, 40);
  assert.equal(s.shiftDrain(p, 'chat').energy, 24);
  p.job.level = 10; assert.ok(Math.abs(s.shiftDrain(p).hunger - 28 * 1.72) < 1e-6); assert.equal(s.shiftDrain(p, 'hard').energy, 75);
});
test('a real shift costs exactly the table drain, however early they boarded, and pays the flat wage', () => {
  for (const [job, at] of [['athlete', 485], ['athlete', 535], ['medicine', 1210], ['crime', 1030]]) {
    const { s, p } = make(job), J = data.people.jobs[job], m = s.s.money; s.s.people.length = 1; s.s.min = at;
    p.away = true; p.boardMood = 90; p.shift = 0; p.attendedDay = 2;
    for (let i = 0; i < 700 && p.away; i++) s.advance(1);
    assert.equal(p.away, false, job);
    for (const n of NEEDS) assert.ok(Math.abs(90 - J.drain[n] - p.needs[n]) < 2.5, `${job} ${n} ${p.needs[n]}`);
    assert.equal(of(s.drain(), 'money').find(e => e.why === 'work').amount, J.ranks[0].pay); assert.ok(s.s.money >= m);
  }
});
test('four paces move performance, slacking can be caught, range is clamped', () => {
  const { s, p } = make('science', 1); s.rand = () => .99;
  for (const [k, v] of [['normal', 15], ['hard', 30], ['easy', 5], ['chat', -10]]) { p.job.xp = 0; p.workTone = k; shift(s, p); assert.equal(p.job.xp, v, k); }
  s.rand = () => 0; p.job.xp = 0; assert.equal(of(shift(s, p), 'caught').length, 1); assert.equal(p.job.xp, -35);
  s.addPerformance(p, -999); assert.equal(p.job.xp, -100);
});
test('promotion uses the mood at boarding, pays the bonus once, resets performance, upgrades the car at 4/7/10', () => {
  const { s, p } = make('military', 3); Object.assign(p.skills, { body: 10, craft: 10, cook: 10 });
  p.job.xp = 90; assert.equal(of(shift(s, p, 50), 'promoted').length, 0);
  p.boardMood = null; const ev = (() => { fill(p, 20); p.away = true; p.boardMood = 90; p.shift = 9999; s.comeHome(p); return s.drain(); })();
  const up = of(ev, 'promoted')[0]; assert.equal(up.level, 4); assert.equal(up.bonus, 250); assert.equal(up.car, data.people.jobs.military.cars[1]); assert.equal(p.job.xp, 0);
  assert.equal(of(ev, 'money').filter(e => e.why === 'promotion').length, 1);
  assert.deepEqual([1, 3, 4, 6, 7, 9, 10].map(l => s.carTier(l)), [0, 0, 1, 1, 2, 2, 3]);
});
test('high ranks need mood 70 and climb after two good days in a row', () => {
  const { s, p } = make('military', 6); Object.assign(p.skills, { body: 10, craft: 10, cook: 10 });
  assert.equal(s.promoReq(p).moodMin, 70);
  shift(s, p); assert.equal(p.job.level, 6); shift(s, p); assert.equal(p.job.level, 7);
  shift(s, p); shift(s, p, 50); shift(s, p); assert.equal(p.job.level, 7, 'a bad day breaks the streak');
});
test('slacking in a rotten mood demotes, and at rank 1 it means fired', () => {
  const { s, p } = make('law', 4); s.rand = () => .99; p.workTone = 'chat';
  const e = of(shift(s, p, 10), 'demoted')[0]; assert.equal(e.level, 3); assert.equal(p.job.xp, -30);
  p.job.level = 1; assert.equal(of(shift(s, p, 10), 'workMissed')[0].penalty, 'fired'); assert.equal(p.job, null);
});
test('missed days: -35 then fired, and a worked day in between forgives', () => {
  const { s, p } = make('athlete', 2); s.s.people.length = 1;
  const miss = day => { p.x = 4; p.y = 6; p.cur = null; s.s.day = day; s.s.min = 485; s.advance(.5); s.cancel(0, -1); p.queue = []; s.s.min = 541; s.advance(1); };
  miss(2); assert.equal(p.job.xp, -35); shift(s, p); assert.equal(p.missedWork, 0); p.job.xp = 0;
  p.attendedDay = 0; miss(3); assert.ok(p.job); miss(4); assert.equal(p.job, null);
});
test('sick call: before the deadline, once a week, no pay, no car, no miss', () => {
  const { s, p } = make('athlete'); s.s.people.length = 1; s.s.min = 460; assert.equal(s.callSick(0).ok, false, 'too late');
  s.s.min = 400; p.needs.energy = 40; const m = s.s.money; assert.equal(s.callSick(0).ok, true); assert.equal(p.needs.energy, 40 + W.sick.energy);
  s.s.min = 485; s.advance(120); assert.equal(p.away, false); assert.equal(p.missedWork, 0); assert.equal(of(s.drain(), 'money').filter(e => e.why === 'work').length, 0); assert.ok(s.s.money <= m + 200);
  s.s.day = 8; s.s.min = 400; assert.equal(s.callSick(0).ok, false); s.s.day = 9; assert.equal(s.callSick(0).ok, true);
});
test('weekend: Cozy and Classic both rest on weekends, school keeps its weekend in both', () => {
  const { s, p } = make('athlete'); s.s.min = 485; s.s.day = 6; assert.equal(s.carpoolActive(p), false);
  s.s.cozyMode = false; assert.equal(s.carpoolActive(p), false); assert.equal(s.workday(), false);
  s.s.day = 0; assert.equal(s.carpoolActive(p), false);
  s.s.day = 1; assert.equal(s.carpoolActive(p), true);
});
test('switching job never honks twice on one day', () => {
  const { s, p } = make('athlete'); s.s.min = 485; assert.equal(s.carpoolActive(p), true);
  assert.ok(s.changeJob(0, 'crime').ok); s.s.min = 1030; assert.equal(s.carpoolActive(p), false); s.s.day++; assert.equal(s.carpoolActive(p), true);
});
test('family friends ignore whoever married in; friendships fade after 2 quiet days but never below the floor', () => {
  const { s } = make(), n = s.s.neighbors; n.mali.bond = 80; n.pim.bond = 80; n.pim.married = true; n.mek.bond = 11;
  assert.equal(s.familyFriends(), 1);
  for (const v of Object.values(n)) v.lastContactDay = 2;
  s.s.day = 4; s.decayFriends(); assert.equal(n.mali.bond, 80);
  s.s.day = 5; s.decayFriends(); assert.ok(n.mali.bond === 78 || n.mali.bond === 77); assert.equal(n.pim.bond, 80); assert.equal(n.mek.bond, 10);
  assert.equal(of(s.drain(), 'friendDecay').length, 1);
  s.touchNeighbor('mali'); const b = n.mali.bond; s.decayFriends(); assert.equal(n.mali.bond, b);
});
test('career hop: Cozy offers and waits, Classic moves with 1,000', () => {
  const { s, p } = make('business', 10); s.rand = () => 0;
  for (let i = 0; i < 5; i++) shift(s, p); assert.deepEqual(p.hopOffer, { id: 'politics', level: 4 }); assert.equal(p.job.id, 'business');
  s.answerHop(0, false); assert.equal(p.job.level, 10); for (let i = 0; i < 5; i++) shift(s, p); const m = s.s.money; s.answerHop(0, true);
  assert.equal(p.job.id, 'politics'); assert.equal(p.job.from, 3); assert.equal(s.s.money - m, 1000);
  const c = make('business', 10, 'classic'); c.s.rand = () => 0; for (let i = 0; i < 5; i++) shift(c.s, c.p); assert.equal(c.p.job.id, 'politics');
});
test('job market: no repeats, own career hidden, hired-today list stays put, paper at 08:00', () => {
  const { s, p } = make('athlete', 1, 'classic'); s.hasComputer = () => true;
  for (let d = 2; d < 60; d++) { s.s.day = d; const l = s.dailyJobs(p); assert.equal(new Set(l).size, 3); assert.ok(!l.includes('athlete')); }
  const l = s.dailyJobs(p); s.s.min = 600; assert.ok(s.changeJob(0, l[0]).ok); const again = s.dailyJobs(p); assert.ok(again.includes(l[0]), 'no fourth offer');
  s.s.day = 10; s.s.min = 479; p.job = null; s.s.paperDay = 9; s.drain(); s.advance(2); assert.equal(of(s.drain(), 'newspaper').length, 1);
});
test('chance cards reach the job: promote, demote, fine, performance, paid day off, gamble', () => {
  const { s, p } = make('law', 3); s.s.people.length = 1;
  s.applyEffect({ promote: true }, 0); assert.equal(p.job.level, 4); s.applyEffect({ demote: true }, 0); assert.equal(p.job.level, 3); assert.equal(p.job.xp, -20);
  s.s.money = 100; s.applyEffect({ fineDays: 2 }, 0); assert.equal(s.s.money, 0, 'a fine never creates debt'); s.applyEffect({ bonusCash: 70 }, 0); assert.equal(s.s.money, 70);
  s.rand = () => .9; const r = s.applyEffect({ promote: true, chance: .5, failEffects: { performance: -35, money: -500 } }, 0); assert.deepEqual(r, { ok: true, failed: true }); assert.equal(p.job.level, 3); assert.equal(p.job.xp, -55); assert.equal(s.s.money, 0);
  s.applyEffect({ paidDayOff: true }, 0); s.s.day = 3; s.s.min = 545; s.drain(); s.advance(90); assert.equal(p.away, false); assert.equal(p.missedWork, 0); assert.equal(of(s.drain(), 'money').filter(e => e.why === 'work')[0].amount, s.jobPay('law', 3));
});
test('freelance: 120 to 380 a day per person, below any rank 8 wage', () => {
  const { s, p } = make(); const paint = () => { p.cur = { action: 'paint', phase: 'do', t: 90 }; s.finish(p); };
  for (const [skill, cap] of [[0, 120], [10, 380]]) { p.skills.craft = skill; p.freelance = { day: 0, earned: 0 }; const m = s.s.money; for (let i = 0; i < 12; i++) paint(); assert.equal(s.s.money - m, cap); }
  assert.ok(Object.values(data.people.jobs).every(J => J.ranks[7].pay > 380));
});
test('quiet house: only when everyone is out or asleep and nothing is wrong', () => {
  const { s } = make(); assert.equal(s.quietHouse(), false);
  for (const p of s.s.people) p.away = true; assert.equal(s.quietHouse(), true);
  s.s.objects[0].fire = true; assert.equal(s.quietHouse(), false); s.s.objects[0].fire = false; s.s.npcs.push({ role: 'burglar' }); assert.equal(s.quietHouse(), false);
});
test('save v17: rank map 1/3/5/7/10, new fields survive a round trip, bad numbers are repaired', () => {
  const lv = [1, 2, 3, 4, 5].map(level => MIGRATIONS[16]({ day: 9, people: [{ job: { id: 'law', level, xp: 40 } }, { job: null }], neighbors: { mali: { bond: 60 } } })).map(r => r.people[0].job.level);
  assert.deepEqual(lv, [1, 3, 5, 7, 10]);
  const { s, p } = make('law', 7); Object.assign(p, { boardMood: 71, sickLeaveDay: 2, missedDay: 2, paidDayOff: 3, hopOffer: { id: 'crime', level: 5 }, freelance: { day: 2, earned: 90 } }); p.job.xp = -40; s.s.neighbors.mali.lastContactDay = 1;
  const q = sanitize(data, JSON.parse(JSON.stringify(toSave(s.s)))), r = q.people[0];
  assert.deepEqual([r.job.xp, r.job.level, r.boardMood, r.sickLeaveDay, r.missedDay, r.paidDayOff, r.hopOffer, r.freelance], [-40, 7, 71, 2, 2, 3, { id: 'crime', level: 5 }, { day: 2, earned: 90 }]); assert.equal(q.neighbors.mali.lastContactDay, 1);
  const raw = JSON.parse(JSON.stringify(toSave(s.s))); Object.assign(raw.people[0], { boardMood: 'x', sickLeaveDay: null, hopOffer: { id: 'nope' }, freelance: 5 }); raw.people[0].job.xp = 'NaN'; raw.people[0].job.level = 99;
  const z = sanitize(data, raw).people[0]; assert.equal(z.job.level, 10); assert.ok(Number.isFinite(z.job.xp)); assert.equal(z.boardMood, null); assert.equal(z.hopOffer, null);
});
