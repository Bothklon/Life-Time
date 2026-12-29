import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BLOOMS, LOW, bloomOf, petalAngle } from '../core/fx/bloom.js';
const { needs, moods } = JSON.parse(readFileSync(new URL('../data/balance.json', import.meta.url)));

test('mood flower: one look per mood name, worst look for negative or lowest mood', () => {
  const mins = moods.map(m => m.min);
  assert.equal(moods.length, BLOOMS.length);
  assert.deepEqual([100, 75, 74, 55, 54, 35, 34, 0, -20].map(m => bloomOf(m, mins).id), ['joy', 'joy', 'calm', 'calm', 'dull', 'dull', 'wilt', 'wilt', 'wilt']);
  assert.equal(bloomOf(NaN, mins).id, 'calm');
});
test('mood flower: petals are spread evenly when open and hang lower when wilted', () => {
  const n = needs.length, down = d => needs.reduce((s, _, i) => s - Math.cos(petalAngle(i, n, d)), 0);
  assert.ok(Math.abs(down(0)) < 1e-9);
  assert.ok(down(.12) > .1 && down(.55) > down(.12));
});
test('mood flower: good moods are fully open, low is smaller and greyer, only a crisis tips over', () => {
  const [joy, calm, dull, wilt] = BLOOMS;
  for (const b of [joy, calm]) assert.deepEqual([b.droop, b.lean, b.shut, b.grey], [0, 0, 1, 0]);
  assert.ok(joy.size === calm.size && dull.size < calm.size && dull.size >= .75 && wilt.size > calm.size && dull.shut < 1 && dull.grey > 0 && dull.lean === 0);
  assert.ok(wilt.lean > 0 && wilt.droop > dull.droop);
  assert.equal(LOW, .25);
});
