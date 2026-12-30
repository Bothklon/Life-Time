// Living street: walkers, the move-in welcome, guests' needs, etiquette, visit score and going home.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Sim, VERSION, freshState, sanitize, toSave } from '../src/logic/sim.js';
import { decide, mayUse, startWalk, startWagon, wagonTeam } from '../src/logic/guests.js';

const load = n => JSON.parse(readFileSync(new URL(`../data/${n}.json`, import.meta.url)));
const data = Object.fromEntries(['actions', 'balance', 'catalog', 'home', 'people', 'memories', 'narrative', 'goals'].map(n => [n, load(n)]));
const make = (seed = 1, over = {}) => { const s = new Sim(data, { ...freshState(data, undefined, seed), ...over }); s.s.life.wagon = 'done'; return s; };
const quiet = s => { s.askedAt = 1e9; s.s.nextVisitDay = 99; s.s.life.day = s.s.day; s.s.life.walks = []; for (const p of s.s.people) p.job = null; };
const fill = p => { for (const k of Object.keys(p.needs)) p.needs[k] = 90; };
const guest = (s, vid = 'mali') => { assert.equal(s.inviteVisitor(vid).ok, true); const g = s.s.guests.find(q => q.vid === vid); s.advance(20); return g; };
const run = (s, min, stop = () => false) => { const ev = []; for (let t = 0; t < min && !stop(); t += 1) { s.advance(1); for (const p of s.s.people) if (!p.cur?.action || p.cur.auto) fill(p); ev.push(...s.drain()); } return ev; };

test('welcome: day 1, 2-3 adults from the nearest homes come at 10:00, knock, and all come in together', () => {
  const s = new Sim(data, freshState(data, undefined, 3)); assert.equal(s.s.life.wagon, 'pending');
  s.s.min = 595; const ev = run(s, 45, () => s.s.guests.some(g => g.ready));
  const team = s.s.guests.filter(g => g.mode === 'wagon');
  assert.ok(team.length >= 2 && team.length <= 3); assert.ok(team.every(g => g.age === 'adult' && !s.indoor(g.x, g.y)));
  ev.push(...run(s, 3)); assert.ok(ev.some(e => e.type === 'guestKnock'));
  const was = team.map(g => s.neighborBond(g.vid));
  assert.deepEqual(s.options(s.person(0), { person: team[0].id }).map(o => o.id).sort(), ['ask_leave', 'welcome_in']);
  assert.ok(s.order(0, 'welcome_in', { person: team[0].id }).ok);
  const ev2 = run(s, 60, () => s.s.life.wagon === 'done');
  assert.equal(ev2.find(e => e.type === 'wagon').kind, 'in'); assert.ok(team.every(g => g.mode === 'visit'));
  team.forEach((g, i) => { const up = s.neighborBond(g.vid) - was[i]; assert.ok(up >= 5 && up <= 11, `bond +${up}`); });
  run(s, 25); assert.ok(team.filter(g => s.indoor(Math.round(g.x), Math.round(g.y))).length >= 2);
});
test('welcome: nobody opens the door for 90 minutes, so the snacks stay and they walk home', () => {
  const s = new Sim(data, freshState(data, undefined, 4)); s.s.min = 600; const food = s.s.leftovers;
  for (const p of s.s.people) p.job = null;
  const ev = run(s, 170, () => s.s.life.wagon === 'done'); assert.equal(ev.find(e => e.type === 'wagon').kind, 'left');
  assert.ok(s.s.leftovers >= food + 1); run(s, 40); assert.ok(!s.s.guests.some(g => g.mode === 'wagon'));
});
test('welcome: an empty lot waits for a door, moving out brings a new welcome, an old save gets none', () => {
  const s = new Sim(data, freshState(data, undefined, 5, 'cozy', { lotId: 'lot_empty' })); s.s.min = 600;
  run(s, 60); assert.equal(s.s.life.wagon, 'pending'); assert.equal(startWagon(s), false);
  const m = make(6); m.s.money = 1e6; quiet(m); guest(m); assert.ok(m.moveToLot('lot_cozy').ok || m.moveToLot('lot_studio').ok || m.moveToLot('lot_empty').ok);
  assert.equal(m.s.guests.length, 0); assert.equal(m.s.life.wagon, 'pending');
  const old = { ...toSave(make(7).s), v: undefined }; delete old.life; assert.equal(sanitize(data, old).life.wagon, 'done');
});
test('welcome team leaves out married and moved-away families', () => {
  const s = make(8); s.s.evictedFamilies = ['fam_mali', 'fam_rich']; s.s.neighbors.pim.married = true;
  for (let i = 0; i < 20; i++) for (const v of wagonTeam(s)) assert.ok(!['mali', 'tonkla', 'mek', 'khao', 'pim', 'boon', 'plai'].includes(v.id));
});
test('walkers: 2-4 a day between 08:00 and 20:00, cross the pavement in 45-60 minutes, never crowd the lot', () => {
  const s = make(9); s.s.day = 6; s.s.nextVisitDay = 99; s.s.min = 420; let n = 0, max = 0;
  for (let t = 0; t < 900; t += 2) { s.advance(2); for (const p of s.s.people) fill(p); for (const e of s.drain()) if (e.type === 'walkBy') { n++; assert.ok(s.s.min >= 480 && s.s.min <= 1290); } max = Math.max(max, s.s.guests.length + s.s.people.length); }
  assert.ok(n >= 1 && n <= 4, `walkers ${n}`); assert.ok(max <= 8);
  const w = make(10); quiet(w); w.s.min = 700; startWalk(w, 'mali'); let t = 0; const xs = new Set();
  while (w.s.guests.length && t < 120) { w.advance(.25); t += .25; if (w.s.guests[0]) { xs.add(Math.round(w.s.guests[0].x)); assert.ok(!w.indoor(Math.round(w.s.guests[0].x), Math.round(w.s.guests[0].y))); } }
  assert.ok(t >= 40 && t <= 66, `crossed in ${t}`); assert.ok(xs.has(0) && xs.has(10));
});
test('walkers: go out and say hello, then ask them in', () => {
  const s = make(11); quiet(s); s.s.min = 700; const g = startWalk(s, 'pim'); s.advance(6);
  assert.deepEqual(s.options(s.person(0), { person: g.id }).map(o => o.id), ['greet']);
  assert.ok(s.order(0, 'greet', { person: g.id }).ok); run(s, 60, () => g.met); assert.equal(g.met, true); assert.ok(!s.indoor(Math.round(s.person(0).x), Math.round(s.person(0).y)));
  assert.ok(s.options(s.person(0), { person: g.id }).some(o => o.id === 'invite_in' && !o.blocked));
  assert.ok(s.order(0, 'invite_in', { person: g.id }).ok); assert.equal(g.mode, 'visit'); run(s, 30); assert.ok(s.indoor(Math.round(g.x), Math.round(g.y)));
  s.s.neighbors.mek.bond = -40; const m = startWalk(s, 'mek'); m.met = true; assert.equal(s.order(0, 'invite_in', { person: m.id }).ok, false);
});
test('needs: start at 65-85, fall like ours, and a guest finds the toilet alone', () => {
  const s = make(12); quiet(s); s.s.min = 600; assert.ok(s.inviteVisitor('mali').ok); const g = s.s.guests[0];
  for (const v of Object.values(g.needs)) assert.ok(v >= 65 && v <= 85);
  s.advance(20); g.needs.bladder = 30; run(s, 40, () => g.cur?.action === 'use_toilet'); assert.equal(g.cur?.action, 'use_toilet'); run(s, 40); assert.ok(g.needs.bladder > 60);
});
test('etiquette: shower, fridge and bed depend on closeness; children never count as close', () => {
  const s = make(13); quiet(s); s.s.min = 600; const g = guest(s, 'sorn'); s.s.neighbors.sorn.bond = 30; g.needs.hunger = 20;
  for (const a of ['shower', 'snack', 'leftover', 'sleep', 'repair', 'cook', 'work', 'dress']) assert.equal(mayUse(s, g, a), false, a);
  for (const a of ['use_toilet', 'take_plate', 'watch_tv', 'dance', 'soak_tub', 'swim']) assert.equal(mayUse(s, g, a), true, a);
  s.s.neighbors.sorn.bond = 75; assert.equal(mayUse(s, g, 'shower'), true); assert.equal(mayUse(s, g, 'snack'), true); g.needs.hunger = 60; assert.equal(mayUse(s, g, 'snack'), false);
  assert.ok(s.order(0, 'invite_stay', { person: g.id }).ok); assert.equal(mayUse(s, g, 'sleep'), true);
  g.age = 'child'; assert.equal(mayUse(s, g, 'shower'), false);
});
test('a hungry guest with nothing to eat rubs the belly instead of opening the fridge', () => {
  const s = make(14); quiet(s); s.s.min = 600; const g = guest(s); s.s.leftovers = 3; g.needs.hunger = 30; g.needs.bladder = 80; g.cur = null; s.drain(); decide(s, g);
  assert.ok(s.drain().some(e => e.type === 'guestHint' && e.need === 'hunger')); assert.equal(s.s.leftovers, 3);
});
test('call to meal: the host and the guests come and eat from the table', () => {
  const s = make(15); quiet(s); s.s.min = 600; const g = guest(s), o = s.placeServing('feast', 4); g.needs.hunger = 50; s.person(0).needs.hunger = 50; g.needs.bladder = 90;
  assert.ok(s.options(s.person(0), { obj: o.id }).some(x => x.id === 'call_meal')); assert.ok(s.order(0, 'call_meal', { obj: o.id }).ok);
  let ate = false; for (let i = 0; i < 90 && !ate; i++) { s.advance(1); ate = Boolean(g.marks.eat); } assert.ok(ate); assert.ok(g.needs.hunger > 60);
});
test('leaving: great visit gives bond and a memory, a bad one costs bond and says why', () => {
  const s = make(16); quiet(s); s.s.min = 600; const g = guest(s); g.score = 25; const b = s.neighborBond('mali'); g.leaveAt = 0; s.drain(); s.advance(30);
  const bye = s.drain().find(e => e.type === 'guestBye'); assert.equal(bye.kind, 'great'); assert.ok(Math.abs(s.neighborBond('mali') - b - 6) < 0.6); assert.equal(s.s.neighbors.mali.tags[0].tag, 'great_visit');
  const back = sanitize(data, JSON.parse(JSON.stringify(toSave(s.s)))); assert.equal(back.neighbors.mali.tags[0].tag, 'great_visit'); assert.equal(back.guests.length, 0);
  run(s, 40); const h = guest(s, 'pim'); h.needs.hunger = 14; h.score = -7; h.marks.hungry = 1; h.cur = null; const c = s.neighborBond('pim'); s.drain(); s.advance(1);
  const bad = s.drain().find(e => e.type === 'guestBye'); assert.equal(bad.kind, 'bad'); assert.equal(bad.reason, 'hunger'); assert.ok(Math.abs(s.neighborBond('pim') - c + 5) < 0.6);
});
test('leaving: children at 20:00, adults at 22:30, party until 01:00, overnight until morning', () => {
  const s = make(17); quiet(s); s.s.min = 1100; const kid = guest(s, 'boon'), man = guest(s, 'mek'); const keep = () => { for (const g of s.s.guests) { fill(g); g.leaveAt = 1e9; } for (const p of s.s.people) { fill(p); if (p.cur?.action === 'sleep') s.stop(p); } };
  for (let i = 0; i < 90; i++) { s.advance(1); keep(); if (s.s.min < 1199) assert.equal(kid.leaving, false); } assert.equal(kid.leaving, true); assert.equal(man.leaving, false);
  for (let i = 0; i < 140; i++) { s.advance(1); keep(); } assert.equal(man.leaving, true);
  const p = make(18); quiet(p); p.s.min = 1200; p.s.money = 999; const r = p.throwParty(); assert.ok(r.coming >= 3 && r.coming <= 6);
  const keepP = () => { for (const g of p.s.guests) fill(g); for (const q of p.s.people) { fill(q); if (q.cur?.action === 'sleep') p.stop(q); } };
  for (let i = 0; i < 235; i++) { p.advance(1); keepP(); assert.ok(p.s.guests.length + p.s.people.length <= 8); } assert.ok(p.s.guests.length >= 3 && p.s.guests.every(g => !g.leaving)); // 23:55
  for (let i = 0; i < 75; i++) { p.advance(1); keepP(); } assert.ok(p.s.guests.every(g => g.leaving)); // 01:10
  const o = make(19); quiet(o); o.s.min = 1200; o.s.neighbors.mek.bond = 90; const l = guest(o, 'mek'); assert.ok(o.order(0, 'invite_stay', { person: l.id }).ok); l.needs.energy = 22;
  let slept = false; for (let i = 0; i < 500; i++) { o.advance(1); for (const q of o.s.people) { fill(q); if (i < 60 && q.cur?.action === 'sleep') o.stop(q); } l.needs.hunger = l.needs.bladder = 80; slept ||= ['sleep', 'nap'].includes(l.cur?.action); } assert.ok(slept); assert.equal(l.leaving, false);
  for (let i = 0; i < 330; i++) { o.advance(1); for (const q of o.s.people) fill(q); l.needs.hunger = l.needs.bladder = 80; } assert.ok(!o.s.guests.includes(l));
});
test('leaving: no toilet, nobody awake, and a guest who was hurt', () => {
  const s = make(20); quiet(s); s.s.min = 600; s.s.objects = s.s.objects.filter(o => !o.type.startsWith('toilet')); s.settle(); const g = guest(s); g.needs.bladder = 5; const ev = run(s, 45); assert.equal(ev.find(e => e.type === 'guestBye').why, 'toilet');
  const a = make(21); quiet(a); a.s.min = 600; const h = guest(a); fill(h); for (const p of a.s.people) { a.stop(p); p.away = true; p.shift = 0; } a.live = () => {}; a.advance(50); assert.equal(a.drain().find(e => e.type === 'guestBye').why, 'alone');
  const f = make(22); quiet(f); f.s.min = 600; const m = guest(f); for (let i = 0; i < 2; i++) { f.order(0, 'argue', { person: m.id }); f.advance(40); } assert.ok(f.drain().some(e => e.type === 'guestBye' && e.why === 'storm'));
});
test('ask to leave: early costs 3, later costs nothing', () => {
  const s = make(23); quiet(s); s.s.min = 600; const g = guest(s), b = s.neighborBond('mali'); g.score = 5; assert.ok(s.order(0, 'ask_leave', { person: g.id }).ok); assert.equal(s.neighborBond('mali'), b - 3); assert.equal(g.leaving, true);
  const h = guest(s, 'pim'), c = s.neighborBond('pim'); h.enteredAt -= 90; h.score = 5; assert.ok(s.order(0, 'ask_leave', { person: h.id }).ok); assert.equal(s.neighborBond('pim'), c);
});
test('several guests: four at most, no doubles, talks reach the right one, boxed-in guest fades away', () => {
  const s = make(24); quiet(s); s.s.min = 600; for (const v of ['mali', 'tonkla', 'pim', 'mek']) assert.ok(s.inviteVisitor(v).ok); assert.equal(s.inviteVisitor('fah').ok, false); assert.equal(s.inviteVisitor('mali').ok, false); s.advance(20);
  const pim = s.s.guests.find(g => g.vid === 'pim'), b = s.neighborBond('pim'), o = s.neighborBond('mek'); assert.ok(s.order(0, 'chat', { person: pim.id }).ok); run(s, 60, () => s.s.stats.visits); assert.ok(s.neighborBond('pim') > b); assert.equal(s.neighborBond('mek'), o); assert.ok(s.s.goals.talked.includes('pim'));
  s.grid.solid.fill(1); s.order(0, 'ask_leave', { person: pim.id }); s.advance(6); assert.ok(!s.s.guests.includes(pim));
});
test('save v19: life survives, an ongoing welcome starts again, guests are never written', () => {
  const s = make(25); s.s.life.wagon = 'here'; s.s.life.walks = [700, 800]; const raw = JSON.parse(JSON.stringify(toSave(s.s))); assert.deepEqual(raw.guests, []); assert.equal(raw.visitor, null);
  const l = sanitize(data, raw).life; assert.equal(l.wagon, 'pending'); assert.deepEqual(l.walks, [700, 800]); assert.equal(VERSION, 19);
});
test('soak: 12 lively days keep every number sane and the lot never overflows', () => {
  const s = make(26); s.s.life.wagon = 'pending'; let top = 0, bye = 0; const r = (() => { let x = 5; return () => (x = (x * 16807) % 2147483647) / 2147483647; })();
  for (let i = 0; i < 12 * 72; i++) { s.advance(20); s.s.money = 5000;
    if (r() < 0.15) s.inviteVisitor(data.people.visitors[Math.floor(r() * 10)].id); if (r() < 0.02) s.throwParty();
    for (const g of s.s.guests) { if (r() < 0.2) { const o = s.options(s.person(0), { person: g.id }).filter(x => !x.blocked && !x.propose); if (o.length) s.order(0, o[Math.floor(r() * o.length)].id, { person: g.id }); }
      assert.ok(Number.isFinite(g.x + g.y + g.score) && Object.values(g.needs).every(Number.isFinite)); }
    assert.equal(new Set(s.s.guests.map(g => g.id)).size, s.s.guests.length); assert.equal(new Set(s.s.guests.map(g => g.vid)).size, s.s.guests.length);
    top = Math.max(top, s.s.guests.length); bye += s.drain().filter(e => e.type === 'guestBye').length; }
  assert.ok(top <= 7, `top ${top}`); assert.ok(bye > 5); assert.ok(Object.values(s.s.neighbors).every(n => Number.isFinite(n.bond) && (n.tags || []).length <= 4));
});
