// มีลูก ตั้งครรภ์ คลอด รับเลี้ยง และความเป็นญาติ
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../tools/load.mjs';
import { freshState, MIGRATIONS, sanitize, Sim, toSave } from '../src/logic/sim.js';
import { bellyOf, onLeave, TERM } from '../src/logic/family.js';

const data = load(), who = (name, gender, age = 'adult') => ({ ...structuredClone(data.people.newMember), name, gender, age });
const calm = s => { s.s.nextVisitDay = 999; Object.assign(s.s.life, { wagon: 'done', day: 999, dropDay: 999, callDay: 999, calls: [], drop: null }); s.s.burglarDay = s.s.ghostDay = s.s.prankDay = 999; for (const p of s.s.people) { p.auto = false; for (const k in p.needs) p.needs[k] = 95; } };
const put = (s, type) => { const t = data.catalog.items[type]; for (let y = 0; y < 10; y++) for (let x = 0; x < 11; x++) { const r = s.buy(type, x, y, 0); if (r.ok) return s.obj(r.id); } throw new Error(`no room for ${type} ${t.w}`); };
const home = (people = [who('เอ', 'f'), who('บี', 'm')], bond = 80) => { const s = new Sim(data, freshState(data, people, 7)); s.s.money = 9000; s.s.min = 600; s.s.bond = bond; for (const o of [...s.s.objects]) if (o.type === 'bed') s.sell(o.id); s.bed = put(s, 'bed_double_basic'); calm(s); return s; };
const again = s => new Sim(data, sanitize(data, JSON.parse(JSON.stringify(toSave(s.s)))));
const run = (s, min, seen = []) => { for (let i = 0; i < min; i += 5) { for (const p of s.s.people) for (const k in p.needs) p.needs[k] = 95; for (const o of s.s.objects) if (o.baby) { o.baby.hunger = o.baby.mood = 95; } s.advance(5); seen.push(...s.drain()); } return seen; };
const plan = (s, a = 0, b = 1) => s.options(s.person(a), { person: b }).find(o => o.id === 'plan_baby');
const expecting = (s = home()) => { assert.ok(s.order(0, 'plan_baby', { person: 1 }).ok); const seen = run(s, 240); assert.ok(seen.some(e => e.type === 'expecting'), seen.map(e => e.type + (e.why || '')).join()); return s; };

test('talk, walk to the double bed together, sit side by side, then a baby is on the way', () => {
  const s = home(); assert.equal(plan(s).blocked, null); assert.ok(s.order(1, 'plan_baby', { person: 0 }).ok, 'either of them can ask');
  let both = 0; const seen = []; for (let i = 0; i < 240; i++) { s.advance(1); seen.push(...s.drain()); if (s.s.people.every(p => p.cur?.action === 'cuddle' && p.cur.phase === 'do' && p.on?.obj === s.bed.id)) { both++; assert.notEqual(s.person(0).on.slot, s.person(1).on.slot); } }
  assert.ok(both >= 15, `together ${both}`); assert.ok(seen.some(e => e.type === 'babyPlan')); assert.equal(seen.filter(e => e.type === 'expecting').length, 1);
  assert.ok(s.person(0).expecting); assert.equal(s.person(1).expecting, null); assert.ok(s.s.people.every(p => !p.on && p.cur?.action !== 'cuddle')); assert.equal(s.householdCount(), 3);
});
test('who may ask: adults, a man and a woman, close or married, room left, a double bed', () => {
  const pairs = (a, b, age = 'adult') => home([who('เอ', a), who('บี', b, age)]);
  assert.match(plan(pairs('f', 'f')).blocked, /รับเลี้ยง/); assert.match(plan(pairs('m', 'm')).blocked, /รับเลี้ยง/); assert.equal(plan(pairs('f', 'm', 'child')), undefined);
  assert.match(plan(home([who('เอ', 'f', 'elder'), who('บี', 'm')])).blocked, /รับเลี้ยง/); assert.equal(plan(pairs('f', 'm', 'elder')).blocked, null);
  const s = home(); s.s.bond = 40; assert.match(plan(s).blocked, /75/); s.person(0).spouse = 1; s.person(1).spouse = 0; assert.equal(plan(s).blocked, null);
  s.sell(s.bed.id); assert.match(plan(s).blocked, /เตียงคู่/);
  assert.match(plan(home([who('เอ', 'f'), who('บี', 'm'), who('ซี', 'm'), who('ดี', 'f')])).blocked, /เต็ม/);
});
test('relatives are never offered: parent and child, siblings, and whoever grew up here', () => {
  const s = home([who('เอ', 'f'), who('บี', 'm'), who('ซี', 'm')]); const [a, b, c] = s.s.people;
  b.parents = ['เอ']; assert.equal(plan(s), undefined); b.parents = ['ก']; a.parents = ['ก']; assert.equal(plan(s), undefined); a.parents = []; b.parents = []; b.raised = true; assert.equal(plan(s), undefined);
  assert.ok(plan(s, 0, 2)); assert.equal(again(s).person(1).raised, true); assert.ok(c);
});
test('it never starts by itself', () => { const s = home(); for (const p of s.s.people) p.auto = true; const seen = run(s, 1440 * 3); assert.ok(!seen.some(e => e.type === 'babyPlan' || e.type === 'expecting')); });
test('a partner who is called away ends the scene once, without a baby', () => {
  const s = home(); s.order(0, 'plan_baby', { person: 1 }); const seen = []; for (let i = 0; i < 200 && !s.s.people.some(p => p.cur?.action === 'cuddle' && p.cur.phase === 'do'); i++) { s.advance(1); seen.push(...s.drain()); }
  const m = s.person(1); m.queue = []; s.stop(m); m.queue = []; run(s, 200, seen); assert.equal(seen.filter(e => e.type === 'babyPlanOff').length, 1); assert.ok(s.s.people.every(p => !p.expecting && p.cur?.action !== 'cuddle'));
});
test('two days later the baby is born into the crib, looks like the parents, and grows up as their child', () => {
  let s = expecting(); put(s, 'crib'); calm(s); assert.equal(bellyOf(data, s.person(0)), 1); assert.equal(onLeave(s.person(0)), false);
  s = again(s); assert.ok(s.person(0).expecting.left > 0 && s.person(0).expecting.left <= TERM(data)); assert.equal(s.person(0).expecting.dad, 'บี'); calm(s);
  const seen = run(s, TERM(data) / 2 + 200); assert.ok(seen.some(e => e.type === 'bellyGrow')); assert.equal(bellyOf(data, s.person(0)), 2); assert.equal(onLeave(s.person(0)), true);
  run(s, TERM(data) / 2, seen); const born = seen.filter(e => e.type === 'babyBorn'); assert.equal(born.length, 1); assert.deepEqual(born[0].parents, ['เอ', 'บี']); assert.equal(born[0].born, true);
  assert.equal(s.person(0).expecting, null); assert.equal(s.householdCount(), 3);
  s = again(s); const baby = s.s.objects.find(o => o.baby).baby; for (const k of ['skin', 'eyeColor']) assert.ok([s.person(0), s.person(1)].some(p => (p.look[k] ?? 0) === baby.look[k]), k);
  calm(s); run(s, 1440 * 4); const kid = s.person(2); assert.equal(kid.age, 'child'); assert.equal(kid.gender, baby.gender); assert.equal(kid.look.skin ?? 0, baby.look.skin); assert.deepEqual(again(s).person(2).parents, ['เอ', 'บี']); assert.equal(kid.raised, true);
});
test('no crib: the baby waits, the house is told, and it comes as soon as there is one', () => {
  const s = expecting(), seen = run(s, TERM(data) + 1440); assert.ok(seen.filter(e => e.type === 'cribNeeded').length >= 2); assert.ok(s.person(0).expecting); assert.equal(s.person(0).expecting.left, 0);
  put(s, 'crib'); assert.ok(run(s, 30).some(e => e.type === 'babyBorn')); assert.equal(s.person(0).expecting, null);
});
test('a pregnant person is always rescued, does not turn elder, and rests from work on the last day without a warning', () => {
  const s = expecting(), p = s.person(0); s.s.cozyMode = false; assert.equal(s.triggerCrisis(p), 'rescue');
  p.years = 60; s.s.day++; s.newDay(); assert.equal(p.age, 'adult'); p.expecting.left = 1000; p.job = { id: 'medicine', level: 1, xp: 0, from: 1, streak: 0, top: 0, hopAt: 0 }; assert.equal(s.worksToday(p), false);
});
test('adoption at the crib is for everyone: same sex, single, not close', () => {
  for (const people of [[who('เอ', 'f'), who('บี', 'f')], [who('เอ', 'm'), who('บี', 'm')], [who('เอ', 'n')]]) {
    const s = home(people, 5), crib = put(s, 'crib'); calm(s); assert.equal(s.blocked(s.person(0), 'have_baby', crib), null); s.order(0, 'have_baby', { obj: crib.id });
    const e = run(s, 60).find(x => x.type === 'babyBorn'); assert.equal(e.born, false); assert.deepEqual(e.parents, ['เอ']); assert.ok(crib.baby.look);
  }
});
test('a full house never loses a baby', () => {
  const s = home([who('เอ', 'f'), who('บี', 'm'), who('ซี', 'm')]), crib = put(s, 'crib'); s.spawnBaby(crib, s.person(0)); assert.equal(s.householdCount(), 4);
  s.s.people.push({ ...s.person(2), id: 3, name: 'ดี', queue: [], needs: { ...s.person(2).needs } }); assert.equal(s.growBaby(crib), false); assert.ok(crib.baby); s.removePerson(3); assert.equal(s.growBaby(crib), true); assert.equal(s.s.people.length, 4);
});
test('old saves: children at home are family, neighbours who married in get their gender back, junk is dropped', () => {
  const s = home([who('เอ', 'f'), who(data.people.visitors[1].name, 'n'), who('หนู', 'm', 'child')]); s.person(0).spouse = 1; s.person(1).spouse = 0; const raw = JSON.parse(JSON.stringify(toSave(s.s))); raw.version = 19; for (const p of raw.people) { delete p.parents; delete p.raised; delete p.expecting; }
  const n = sanitize(data, MIGRATIONS[19](raw)); assert.equal(n.people[2].raised, true); assert.equal(n.people[0].raised, false); assert.equal(n.people[1].gender, data.people.visitors[1].gender);
  raw.people[1].expecting = { left: 50 }; raw.people[0].expecting = { left: 'x' }; const m = sanitize(data, raw); assert.equal(m.people[0].expecting, null); assert.equal(m.people[1].expecting, null);
});
