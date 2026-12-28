import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../tools/load.mjs';
import { Sim, freshState, sanitize, toSave } from '../src/logic/sim.js';
import { isoOrder } from '../core/iso/order.js';
import { iso, unIso, turn, inBox } from '../core/iso/project.js';
const data = load(), make = seed => new Sim(data, freshState(data, undefined, seed));

test('projection goes there and back', () => { const [x, y] = unIso(...iso(3.25, 7.5)); assert.ok(Math.abs(x - 3.25) < 1e-9 && Math.abs(y - 7.5) < 1e-9); assert.deepEqual(turn(0, 2, 1, 2, 1), [0, 0]); assert.ok(inBox(...iso(.5, .5, .5), [0, 0, 0, 1, 1, 1])); });
test('iso order puts back boxes first', () => { assert.deepEqual(isoOrder([[1, 1, 0, 2, 2, 1], [0, 0, 0, 1, 1, 1], [0, 0, 1, 1, 1, 2]]), [1, 2, 0]); });
test('starting home is valid and every item is reachable', () => {
  const s = make(1), reach = s.grid.flood(5, 9).dist;
  const probe = new Sim(data, { ...freshState(data), objects: [], people: [] });
  for (const o of s.s.objects) { assert.ok(probe.fits(o.type, o.x, o.y, o.rot).ok, `${o.type} ${o.x},${o.y}`); probe.s.objects.push(o); probe.rebuild(); if (s.item(o).actions.length) assert.ok(s.access(o).some(c => reach[s.grid.k(c.x, c.y)] >= 0), o.type); }
});
test('data refers to things that exist', () => {
  for (const t of Object.values(data.catalog.items)) { assert.ok(data.catalog.groups.some(g => g.id === t.group)); for (const a of t.actions) assert.ok(data.actions[a], a); }
  for (const a of Object.values(data.actions)) { for (const n of Object.keys(a.gain)) assert.ok(data.balance.needs.some(x => x.id === n)); if (a.skill) assert.ok(data.balance.skills[a.skill]); if (a.then) assert.ok(data.actions[a.then]); }
});
test('walls block walking', () => { const g = make(1).grid; assert.equal(g.open(3, 1, 4, 1), false); assert.equal(g.open(5, 7, 5, 8), true); assert.equal(g.open(4, 7, 4, 8), false); });
test('cooking costs money, leaves a portion and feeds', () => {
  const s = make(2), p = s.person(0), stove = s.s.objects.find(o => o.type === 'stove'); s.s.day = 6; p.needs.hunger = 20;
  const m = s.s.money; assert.ok(s.order(0, 'cook', { obj: stove.id }).ok); s.advance(90);
  assert.equal(s.s.stats.cooked, 1); assert.ok(s.s.money <= m - 20 + 60); assert.ok(p.needs.hunger > 60);
});
test('two people talk and the bond grows', () => { const s = make(3); s.s.day = 6; const b = s.s.bond; s.order(0, 'chat', { person: 1 }); s.advance(50); assert.ok(s.s.bond > b); });
test('work pays and brings them home', () => { const s = make(4); s.advance(300); assert.ok(s.person(0).away); const m = s.s.money; s.advance(240); assert.ok(!s.person(0).away); assert.ok(s.s.money > m); });
test('buy, move, sell and refusals', () => {
  const s = make(5); s.s.money = 1000;
  assert.equal(s.buy('plot', 3, 6, 0).ok, false); assert.equal(s.buy('chair', 7, 5, 0).ok, false); assert.equal(s.buy('chair', 20, 5, 0).ok, false);
  const r = s.buy('chair', 5, 7, 0); assert.equal(r.reason, 'ทางเดินตัน'); // seals the front door
  const ok = s.buy('chair', 8, 7, 1); assert.ok(ok.ok); assert.equal(s.s.money, 930); assert.ok(s.move(ok.id, 8, 7, 2).ok); s.sell(ok.id); assert.equal(s.s.money, 972);
});
test('a hungry person eats before going to bed', () => { const s = make(9), p = s.person(0); s.s.day = 6; Object.assign(p.needs, { hunger: 12, energy: 15 }); s.advance(40); assert.notEqual(p.cur?.action, 'sleep'); s.advance(60); assert.ok(p.needs.hunger > 12); });
test('garden: sow, water, harvest', () => {
  const s = make(6), o = s.s.objects.find(q => q.type === 'plot'); s.order(0, 'sow', { obj: o.id }); s.s.day = 6; s.advance(60); assert.ok(o.sown); assert.equal(s.blocked(s.person(0), 'harvest', o), 'ยังไม่โต');
  o.grow = 1; assert.equal(s.blocked(s.person(0), 'harvest', o), null);
});
test('selling an item in use never crashes', () => { const s = make(7); s.s.day = 6; const sofa = s.s.objects.find(o => o.type === 'sofa'); s.order(0, 'nap', { obj: sofa.id }); s.advance(30); assert.equal(s.person(0).on.obj, sofa.id); s.sell(sofa.id); assert.equal(s.person(0).on, null); s.advance(200); });
test('save round trip and broken saves', () => {
  const s = make(8); s.advance(3000); const text = JSON.stringify(toSave(s.s)); assert.ok(text.length < 20000);
  const back = sanitize(data, JSON.parse(text)); assert.equal(back.money, s.s.money); assert.equal(back.objects.length, s.s.objects.length); new Sim(data, back).advance(1440);
  const bad = sanitize(data, { money: null, day: 'x', min: NaN, bond: 1e9, objects: [{ type: '__proto__', x: 0, y: 0, rot: 0 }, { type: 'bed', x: 0.5, y: 0, rot: 0 }, null], people: [{ needs: { hunger: 'a' }, look: { hair: 99 }, x: 1e9 }] });
  assert.equal(bad.objects.length, 0); assert.equal(bad.bond, 100); assert.ok(Number.isFinite(bad.money)); new Sim(data, bad).advance(500);
});
test('30 days on their own stay finite and sane', () => {
  for (const seed of [11, 12, 13]) { const s = make(seed); for (let i = 0; i < 30 * 48; i++) { s.advance(30); for (const p of s.s.people) { assert.ok(Object.values(p.needs).every(v => v >= 0 && v <= 100)); assert.ok(p.x >= 0 && p.x < 11 && p.y >= 0 && p.y < 10); } assert.ok(Number.isFinite(s.s.money)); } assert.ok(s.s.stats.worked > 20); }
});
