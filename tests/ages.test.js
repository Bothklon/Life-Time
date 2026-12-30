// วัย ช่วงชีวิต นาฬิกา และราศี
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../tools/load.mjs';
import { calcZodiac, freshState, PERSONALITY_AXES, sanitize, Sim, toSave } from '../src/logic/sim.js';
import { haunting, restless } from '../src/logic/callers.js';
import { ELDER_JOINTS, jointsOf, lookKey, lookOf } from '../src/render/doll.js';

const data = load(), E = data.balance.elder, L = data.balance.life, make = people => new Sim(data, freshState(data, people, 7));
const again = s => new Sim(data, sanitize(data, JSON.parse(JSON.stringify(toSave(s.s)))));
const nextDay = s => { s.s.day++; s.newDay(); };
const who = age => ({ ...structuredClone(data.people.newMember), name: 'ก', age });

const at = (age, years, more = {}) => ({ ...who(age), years, ...more });
const days = (s, n) => { const news = []; for (let i = 0; i < n; i++) { nextDay(s); news.push(...s.drain().map(e => ({ ...e, on: s.s.day }))); } return news; };

test('the clock: one real second is one minute at home, a walk looks as fast as before', () => {
  const b = data.balance; assert.equal(b.minutesPerSecond, 1); assert.equal(1440 / b.minutesPerSecond / 60, 24, 'a day is 24 real minutes');
  assert.ok(Math.abs(b.walk * b.minutesPerSecond - 2.2) < 1e-9); assert.ok(b.minutesPerSecond / b.step >= 8, 'at least 8 moves a second, or walking stutters');
});
test('one day is one year: a child grows up, an adult turns elder, and saves keep the count', () => {
  let s = make([at('adult', 58), at('child', 15)]); s.person(1).look.hair = 3; const hair = s.person(1).look.hairColor;
  assert.equal(s.daysToNextAge(s.person(0)), 2); assert.equal(s.daysToNextAge(s.person(1)), 3); assert.equal(days(s, 1).filter(e => /grew|became/.test(e.type)).length, 0);
  s = again(s); assert.equal(s.person(0).years, 59);
  assert.deepEqual(days(s, 1).filter(e => e.type === 'becameElder').map(e => e.pid), [0]); assert.ok(E.hairColors.includes(s.person(0).look.hairColor));
  assert.deepEqual(days(s, 1).filter(e => e.type === 'grewAdult').map(e => e.pid), [1]);
  const g = s.person(1); assert.equal(g.age, 'adult'); assert.equal(g.years, 18); assert.equal(g.school, null); assert.equal(g.look.hair, 3); assert.equal(g.look.hairColor, hair);
  g.job = { id: 'law', level: 1, xp: 0, from: 1, streak: 0, top: 0, hopAt: 0 }; const r = again(s); assert.equal(r.person(1).job.id, 'law'); assert.equal(r.person(0).age, 'elder'); assert.equal(r.person(1).lifespan, g.lifespan);
});
test('around 70 an elder leaves in peace, announced days before, with a stone and no ghost', () => {
  const [lo, hi] = L.lifespan; assert.ok(lo < 70 && hi > 70);
  for (const mode of ['cozy', 'classic']) {
    const s = new Sim(data, freshState(data, [at('adult', 30), at('elder', 60)], 7, mode)); s.person(0).spouse = 1; s.person(1).spouse = 0; const full = s.person(1).lifespan;
    const news = days(s, 20), soon = news.find(e => e.type === 'farewellSoon'), bye = news.filter(e => e.type === 'passedAway');
    assert.equal(bye.length, 1); assert.equal(bye[0].years, full); assert.ok(full >= lo && full <= hi); assert.equal(bye[0].on - soon.on, L.noticeDays);
    assert.equal(s.s.people.length, 1); assert.equal(s.person(0).spouse, null);
    assert.ok(s.s.objects.some(o => o.type === 'tombstone' && o.memorialCause === 'age')); assert.equal(again(s).s.memorials[0].cause, 'age');
    assert.equal(haunting(s.s).length, 0); assert.equal(s.s.objects.some(restless), false);
  }
});
test('lifespans differ from person to person and stay inside the range', () => {
  const all = new Set(); for (let seed = 1; seed < 200; seed++) for (const p of freshState(data, data.people.start, seed).people) { assert.ok(p.lifespan >= L.lifespan[0] && p.lifespan <= L.lifespan[1]); all.add(p.lifespan); }
  assert.equal(all.size, L.lifespan[1] - L.lifespan[0] + 1);
});
test('the last grown-up stays until someone else can look after the house, then gets the same notice', () => {
  const s = make([at('elder', 75), at('child', 2)]); let news = days(s, 15);
  assert.equal(news.some(e => /farewell|passed/.test(e.type)), false); assert.equal(s.s.people.length, 2);
  news = days(s, 4); assert.ok(news.some(e => e.type === 'grewAdult')); assert.ok(news.some(e => e.type === 'farewellSoon')); assert.ok(news.some(e => e.type === 'passedAway')); assert.equal(s.s.people.length, 1);
  const alone = make([at('elder', 70)]); days(alone, 100); assert.equal(alone.s.people.length, 1);
  const pair = make([at('elder', 80), at('elder', 80)]); assert.equal(days(pair, 60).filter(e => e.type === 'passedAway').length, 1);
});
test('the switch keeps every elder at home, and birthdays wait for whoever is out', () => {
  let s = make([at('adult', 30), at('elder', 80)]); days(s, 1); assert.ok(s.person(1).farewellDay); s = again(s); assert.ok(s.person(1).farewellDay);
  s.setOldAge(false); s = again(s); assert.equal(s.s.oldAge, false); days(s, 25); assert.equal(s.s.people.length, 2);
  const w = make([at('adult', 59), at('elder', 80)]); for (const p of w.s.people) p.away = true; days(w, 9); assert.equal(w.person(0).age, 'adult'); assert.equal(w.s.people.length, 2);
  w.comeHome(w.person(0)); w.settleAges(); assert.equal(w.person(0).age, 'elder');
});
test('old saves start at the first year of their stage, bad ages are repaired', () => {
  const raw = JSON.parse(JSON.stringify(toSave(make([who('adult'), who('elder'), who('child')]).s))); raw.day = 900; for (const p of raw.people) { delete p.years; delete p.lifespan; delete p.farewellDay; p.ageDays = 50; } delete raw.oldAge;
  const s = new Sim(data, sanitize(data, raw)); assert.deepEqual(s.s.people.map(p => p.years), [L.start.adult, L.start.elder, L.start.child]); assert.equal(s.s.oldAge, true);
  assert.equal(days(s, 1).filter(e => /grew|became|farewell|passed/.test(e.type)).length, 0);
  raw.people[0].age = 'ghost'; raw.people[0].years = -5; raw.people[0].lifespan = 3; const p = sanitize(data, raw).people[0]; assert.equal(p.age, 'adult'); assert.equal(p.years, L.start.adult); assert.equal(p.lifespan, L.lifespan[0]);
});
test('an elder is a grown-up: may live alone, marry, work and starve like an adult; children stay children', () => {
  const s = make([who('elder'), who('child')]); const [e, c] = s.s.people;
  assert.equal(e.age, 'elder'); assert.equal(e.school, null); assert.equal(s.daysToNextAge(e), null);
  s.s.people[0].job = { id: 'law', level: 1, xp: 0, from: 1, streak: 0, top: 0, hopAt: 0 }; assert.equal(again(s).person(0).job.id, 'law');
  const w = make([who('elder'), who('adult')]); w.s.people[0].spouse = 1; w.s.people[1].spouse = 0; assert.equal(again(w).person(0).spouse, 1);
  e.needs.hunger = 0; s.live(e, 1); assert.ok(e.crisisMin > 0);
  assert.equal(c.age, 'child');
});
test('an elder tires a little sooner and is drawn apart from an adult', () => {
  const s = make([who('adult'), who('elder')]), [a, e] = s.s.people; a.needs.energy = e.needs.energy = 80;
  s.live(a, 10); s.live(e, 10); assert.ok(e.needs.energy < a.needs.energy);
  const old = lookOf(e); assert.equal(e.look.elder, undefined); assert.notEqual(lookKey(old), lookKey(a.look)); assert.equal(jointsOf(old), ELDER_JOINTS);
});
test('zodiac: the chosen one survives any points, in a new game and in a save; a grown baby keeps its own', () => {
  const pick = { ...who('adult'), zodiac: 'leo', personality: { ...data.people.zodiacs.pisces.base } };
  assert.notEqual(calcZodiac(data, pick.personality), 'leo');
  const s = make([pick]); assert.equal(s.person(0).zodiac, 'leo');
  for (const k of PERSONALITY_AXES) s.person(0).personality[k] = 2; assert.equal(again(s).person(0).zodiac, 'leo');
  const crib = { id: 999, type: Object.keys(data.catalog.items).find(k => data.catalog.items[k].crib), x: 5, y: 5, rot: 0 }; s.s.objects.push(crib); s.spawnBaby(crib, s.person(0)); s.growBaby(crib);
  const kid = s.person(1); assert.ok(data.people.zodiacs[kid.zodiac]); assert.equal(again(s).person(1).zodiac, kid.zodiac);
});
