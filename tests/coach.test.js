import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../tools/load.mjs';
import { Sim, freshState, toSave } from '../src/logic/sim.js';
import * as K from '../src/logic/coach.js';
const data = load(), C = data.coach;
const make = (lotId = 'lot_starter') => new Sim(data, freshState(data, undefined, 5, 'cozy', { lotId }));
const put = (s, type) => { for (let y = 0; y < s.grid.rows; y++) for (let x = 0; x < s.grid.cols; x++) if (s.fits(type, x, y, 0).ok) return s.buy(type, x, y, 0); };

test('every step and tip has words, short enough for two lines', () => {
  for (const id of Object.values(C.ways).flat()) assert.ok(C.text[id] || ['room'].includes(id), id);
  for (const t of [...Object.values(C.text), ...Object.values(C.tips)]) { const seen = t.replace(/[\u0e31\u0e34-\u0e3a\u0e47-\u0e4e]/g, ''); assert.ok(seen.length <= 52, `${seen.length} ${t}`); assert.ok(!/—/.test(t)); }
  for (const id of Object.values(C.buy)) assert.ok(data.catalog.items[id].price <= 500, id);
});
test('a ready house: meal, mood, speed, job; done things pass in any order', () => {
  const s = make(), c = K.newCoach(C, { path: 'built' }), next = () => K.nextStep(c, s, C);
  assert.equal(next(), 'meal'); K.note(c, 'speed'); assert.equal(next(), 'meal'); K.note(c, 'meal'); assert.equal(next(), 'mood');
  K.note(c, 'mood'); assert.equal(next(), 'job'); for (const p of s.s.people) p.job = { id: 'military', level: 1, xp: 0 }; assert.equal(next(), null);
});
test('an empty lot: room, door, basics, finish, then the same four', () => {
  const s = make('lot_empty'), c = K.newCoach(C, { path: 'empty' }), next = () => K.nextStep(c, s, C);
  assert.equal(next(), 'room'); assert.ok(s.buildRoom(3, 2, 7, 6).ok); assert.equal(next(), 'door'); assert.ok(s.setOpening('h', 5, 7, 'door').ok); assert.equal(next(), 'sleep');
  assert.ok(put(s, 'toilet').ok); assert.ok(put(s, 'bed_iron').ok); assert.equal(next(), 'snack'); assert.deepEqual(K.missingBasics(s), ['snack']);
  assert.ok(put(s, 'fridge').ok); assert.equal(next(), 'finish'); K.note(c, 'finish'); assert.equal(next(), 'meal'); assert.equal(K.foodObject(s, C).type, 'fridge');
});
test('leaving a bare lot early skips the building steps and the meal nobody can cook', () => {
  const s = make('lot_empty'), c = K.newCoach(C, { path: 'empty' }); K.note(c, 'finish'); assert.equal(K.nextStep(c, s, C), 'mood');
});
test('the clock waits only until the first order or speed press, never in a replay', () => {
  const c = K.newCoach(C); assert.equal(K.waits(c, 'meal'), true); K.note(c, 'go'); assert.equal(K.waits(c, 'meal'), false);
  assert.equal(K.waits(K.newCoach(C, { replay: true }), 'meal'), false); assert.equal(K.waits(K.newCoach(C), null), false);
});
test('only the first family is taught; skip and the end stay', () => {
  assert.equal(K.wants(null, false), true); assert.equal(K.wants(null, true), false);
  const c = K.newCoach(C); assert.equal(K.wants(c, false), true); c.off = true; assert.equal(K.wants(c, false), false); assert.equal(K.nextStep(c, make(), C), null); assert.equal(K.note(c, 'meal'), false);
  assert.equal(K.wants({ ...K.newCoach(C), end: true }, false), false);
});
test('storage may hold anything; the family save is never touched', () => {
  for (const bad of [null, 1, 'x', {}, { path: 'nope', slot: 0 }, { path: 'built', slot: 'a' }]) assert.equal(K.readCoach(C, bad), null);
  const c = K.newCoach(C, { slot: 2, family: 'ก' }); K.note(c, 'meal'); c.tips.bill = 1; assert.deepEqual(K.readCoach(C, JSON.parse(JSON.stringify(c))), c);
  assert.deepEqual(K.readCoach(C, { path: 'built', slot: 0, done: { hack: 1 }, tips: { hack: 1 } }).done, {});
  const s = make(), before = JSON.stringify(toSave(s.s)); K.nextStep(K.newCoach(C), s, C); K.missingBasics(s); assert.equal(JSON.stringify(toSave(s.s)), before);
});
