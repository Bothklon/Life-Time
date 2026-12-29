import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BLOOMS, bloomOf, petalAngle } from '../core/fx/bloom.js';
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
  assert.ok(down(.42) > 1 && down(.8) > down(.42));
});
