// v0.8.26: a building action is shown first and built on confirm; faces and ages the player picks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../tools/load.mjs';
import { freshState, sanitize, Sim, toSave } from '../src/logic/sim.js';
import { PLAN_ACTIONS, planBuild } from '../src/logic/buildplan.js';
import { CHILD_JOINTS, JOINTS, jointsOf, lookKey, lookOf } from '../src/render/doll.js';

const data = load(), make = () => { const s = new Sim(data, freshState(data, undefined, 7)); s.s.money = 50000; return s; };
const snap = s => JSON.stringify([s.s, s.events.length, [...s.wallSet].sort()]);
const wall = s => { const m = /^([hv]):(\d+),(\d+)$/.exec(s.s.lot.walls.find(k => !s.s.lot.openings[k])); return [m[1], +m[2], +m[3]]; };

test('plan: shows the real price and changes nothing until it is confirmed', () => {
  const cases = {
    buildWall: s => { for (let y = 1; y < 8; y++) for (let x = 0; x < 9; x++) if (planBuild(s, 'buildWall', ['h', x, y, null]).ok) return ['h', x, y, null]; },
    removeWall: s => wall(s), setOpening: s => [...wall(s), 'window'], buildRoom: () => [0, 0, 4, 4, null],
    paintFloor: () => [1, 1, data.home.roomStyles.floors.at(-1).id, true], paintWall: s => [...wall(s), data.home.roomStyles.walls[1].id, false],
    paintExterior: null, paintExteriorAll: () => [data.home.roomStyles.exterior.at(-1).id],
    digPool: s => { for (let y = 0; y < s.lotSpec().rows - 1; y++) for (let x = 0; x < s.lotSpec().cols; x++) if (planBuild(s, 'digPool', [x, y]).ok) return [x, y]; }, fillPool: null,
    buildRailing: s => { s.paintFloor(2, 2, 'oak', false, 1); return ['h', 2, 2]; },
    removeRailing: s => { s.paintFloor(2, 2, 'oak', false, 1); s.buildRailing('h', 2, 2); return ['h', 2, 2]; },
  };
  assert.deepEqual(Object.keys(cases).sort(), [...PLAN_ACTIONS].sort());
  let good = 0;
  for (const [m, find] of Object.entries(cases)) {
    if (!find) continue;
    const s = make(), args = find(s); assert.ok(args, m);
    const was = snap(s), p = planBuild(s, m, args); assert.equal(snap(s), was, `${m} must not touch the game`);
    const money = s.s.money, r = s[m](...args);
    assert.equal(p.ok, r.ok, m);
    if (!r.ok) { assert.equal(p.reason, r.reason, m); continue; }
    good++; assert.equal(p.cost, r.cost || 0, m); assert.equal(p.refund, r.refund || 0, m); assert.equal(s.s.money - money, p.refund - p.cost, m);
    assert.ok(p.edges.length + p.cells.length > 0, `${m} has something to show`);
  }
  assert.ok(good >= 6, `only ${good} cases were real builds`);
});
test('plan: a dug pool can be planned full again', () => {
  const s = make(); let at;
  for (let y = 0; y < 9 && !at; y++) for (let x = 0; x < s.lotSpec().cols && !at; x++) if (s.digPool(x, y).ok) at = [x, y];
  const p = planBuild(s, 'fillPool', at); assert.ok(p.ok); assert.equal(p.kind, 'remove'); assert.deepEqual(p.cells, [at]); assert.equal(s.s.lot.pool.length, 1);
});
test('plan: says why a spot is wrong, marks it, and refuses unknown actions', () => {
  const s = make(), w = wall(s);
  const twice = planBuild(s, 'buildWall', [...w, null]); assert.equal(twice.ok, false); assert.match(twice.reason, /มีผนัง/); assert.deepEqual(twice.edges, [w]);
  assert.match(planBuild(s, 'setOpening', [...w, null]).reason, /ยังไม่มีประตู/);
  s.s.money = 0; assert.match(planBuild(s, 'setOpening', [...w, 'door']).reason, /เงินไม่พอ/);
  assert.equal(planBuild(s, 'bulldoze', []).ok, false);
});
test('faces: every choice has a name, is kept in the save, and old saves keep their face', () => {
  const L = data.people.looks, names = data.people.wardrobe.labels;
  for (const k of ['face', 'eyes', 'mouth']) { assert.equal(names[k].length, L[k].length, k); assert.equal(new Set(names[k]).size, L[k].length, k); }
  const s = make(), p = s.s.people[0], plain = lookKey(p.look);
  assert.equal(s.commitWardrobe(p.id, { ...p.look, face: 3, eyes: 2, eyeColor: 4, mouth: 5 }, p.outfits, p.outfitSlot || 'everyday', true).ok, true);
  assert.notEqual(lookKey(s.s.people[0].look), plain);
  const back = sanitize(data, JSON.parse(JSON.stringify(toSave(s.s).data ?? toSave(s.s)))).people[0].look;
  assert.deepEqual([back.face, back.eyes, back.eyeColor, back.mouth], [3, 2, 4, 5]);
  const old = make().s, raw = JSON.parse(JSON.stringify(old)); for (const q of raw.people) for (const k of ['face', 'eyes', 'eyeColor', 'mouth']) delete q.look[k];
  for (const q of sanitize(data, raw).people) for (const k of ['face', 'eyes', 'eyeColor', 'mouth']) assert.equal(q.look[k] ?? 0, 0);
});
test('ages: a child is drawn on its own, shorter skeleton', () => {
  const p = { age: 'child', look: { hair: 1 } }, kid = lookOf(p), adult = lookOf({ ...p, age: 'adult' });
  assert.equal(p.look.child, undefined); assert.notEqual(lookKey(kid), lookKey(adult));
  assert.equal(jointsOf(kid), CHILD_JOINTS); assert.equal(jointsOf(adult), JOINTS);
  assert.ok(Math.abs(CHILD_JOINTS.head.y) < Math.abs(JOINTS.head.y) * .85);
});
