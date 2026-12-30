import test from 'node:test';
import assert from 'node:assert/strict';
import { createSlots } from '../core/slots.js';

const mem = (start = {}) => {
  const m = new Map(Object.entries(start));
  return { m, full: false, getItem: k => m.get(k) ?? null, setItem(k, v) { if (this.full) throw new Error('quota'); m.set(k, v); }, removeItem: k => m.delete(k) };
};
let clock = 1000;
const make = (backend, more = {}) => createSlots({ backend, gameId: 'g', version: 2, migrations: { 1: d => ({ ...d, up: true }) }, sanitize: d => (d?.name ? d : null), now: () => (clock += 1000), ...more });
const box = (data, v = 2) => JSON.stringify({ v, game: 'g', data });

test('four slots stay apart, and a full list has no free slot', () => {
  const b = mem(), s = make(b);
  assert.equal(s.last(), -1);
  for (let i = 0; i < 4; i++) { assert.equal(s.free(), i); assert.equal(s.save(i, { name: `n${i}` }, s.claim(i)), true); }
  assert.equal(s.free(), -1);
  assert.deepEqual(s.list().map(x => x.data.name), ['n0', 'n1', 'n2', 'n3']);
  s.save(1, { name: 'changed' });
  assert.deepEqual(s.list().map(x => x.data.name), ['n0', 'changed', 'n2', 'n3']);
  s.clear(2);
  assert.equal(s.free(), 2);
  assert.deepEqual(make(b).list().map(x => x.state), ['ok', 'ok', 'empty', 'ok']);
  assert.equal(s.save(4, { name: 'x' }), false);
  assert.equal(s.save(-1, { name: 'x' }), false);
});
test('the old single save moves to slot 1 once and the original stays', () => {
  const old = box({ name: 'old' }, 1), b = mem({ 'papercut:g': old }), s = make(b);
  assert.equal(s.last(), 0);
  assert.deepEqual(s.load(0), { name: 'old', up: true });
  s.save(0, { name: 'later' }, s.claim(0));
  assert.equal(b.m.get('papercut:g'), old);
  s.clear(0);
  assert.equal(b.m.get('papercut:g'), old);
  assert.equal(make(b).peek(0).state, 'empty', 'a deleted family must not come back');
  assert.ok(![...b.m.keys()].some(k => k.includes('slot1')), 'nothing of the deleted slot is left');
});
test('an old save never lands on a used slot', () => {
  const b = mem({ 'papercut:g': box({ name: 'old' }), 'papercut:g:slot1': box({ name: 'new' }) }), s = make(b);
  assert.equal(s.load(0).name, 'new'); assert.equal(s.load(1).name, 'old');
});
test('no room for the copy: the old save still opens and saves', () => {
  const b = mem({ 'papercut:g': box({ name: 'old' }) }); b.full = true;
  const s = make(b);
  assert.equal(s.load(0).name, 'old'); assert.equal(s.last(), 0);
  b.full = false; assert.equal(s.save(0, { name: 'more' }, s.claim(0)), true);
  assert.equal(make(b).load(0).name, 'more');
});
test('damaged and newer saves are shown, never treated as empty', () => {
  const b = mem({ 'papercut:g:slot1': '{oops', 'papercut:g:slot2': box({ name: 'future' }, 9), 'papercut:g:slot3': box({ nothing: 1 }) }), s = make(b);
  assert.deepEqual(s.list().map(x => x.state), ['damaged', 'newer', 'damaged', 'empty']);
  assert.equal(s.free(), 3); assert.equal(s.last(), -1); assert.equal(s.raw(0), '{oops');
});
test('a second tab takes the slot over, and a deleted slot is not brought back', () => {
  const b = mem(), one = make(b), two = make(b), a = one.claim(0);
  assert.equal(one.save(0, { name: 'a' }, a), true);
  const c = two.claim(0);
  assert.equal(two.save(0, { name: 'b' }, c), true);
  assert.equal(one.save(0, { name: 'a2' }, a), 'taken');
  assert.equal(two.load(0).name, 'b');
  one.clear(0);
  assert.equal(two.save(0, { name: 'b2' }, c), 'taken');
  assert.equal(two.peek(0).state, 'empty');
  const x = one.claim(1); two.claim(2);
  assert.equal(one.save(1, { name: 'x' }, x), true, 'another slot in another tab is fine');
});
test('continue opens the last played slot, then the newest one', () => {
  const s = make(mem());
  for (const i of [0, 1, 2]) s.save(i, { name: `n${i}` }, s.claim(i));
  s.claim(0); assert.equal(s.last(), 0);
  s.clear(0); assert.equal(s.last(), 2);
});
test('failed saves say so: storage full, too big, or blocked', () => {
  const b = mem(), s = make(b, { maxBytes: 60 }), id = s.claim(0);
  assert.equal(s.save(0, { name: 'x'.repeat(100) }, id), false);
  b.full = true; assert.equal(s.save(0, { name: 'a' }, id), false); assert.equal(s.claim(0), null);
  const none = make(null);
  assert.equal(none.claim(0), null); assert.equal(none.save(0, { name: 'a' }), false); assert.equal(none.free(), 0); assert.equal(none.last(), -1); none.clear(0);
});
test('default 500 KB per-slot cap and 2 MB total cap across 4 slots', () => {
  const b = mem(), s = make(b);
  assert.equal(s.maxBytes, 500 * 1024);
  assert.equal(s.maxTotalBytes, 4 * 500 * 1024);
  assert.ok(s.maxTotalBytes <= 2 * 1024 * 1024);
  // 120 KB save (exceeds old 50 KB cap) succeeds now
  const medium = { name: 'm', pad: 'a'.repeat(120 * 1024) };
  assert.equal(s.save(0, medium, s.claim(0)), true);
  assert.equal(s.load(0).name, 'm');
  // Over 500 KB fails
  const huge = { name: 'h', pad: 'b'.repeat(501 * 1024) };
  assert.equal(s.save(1, huge, s.claim(1)), false);
  // 4 slots filled near 450 KB each stay within 2 MB total
  const nearCap = { name: 'n', pad: 'c'.repeat(450 * 1024) };
  for (let i = 0; i < 4; i++) assert.equal(s.save(i, nearCap, s.claim(i)), true);
  assert.ok(s.totalBytes() <= 2 * 1024 * 1024, `4 slots total ${s.totalBytes()} bytes must be <= 2 MB`);
  // Custom total cap enforcement
  const tight = make(mem(), { maxBytes: 200, maxTotalBytes: 300 });
  assert.equal(tight.save(0, { name: 'a'.repeat(120) }, tight.claim(0)), true);
  assert.equal(tight.save(1, { name: 'b'.repeat(120) }, tight.claim(1)), false, 'rejects save that pushes total past maxTotalBytes');
});
