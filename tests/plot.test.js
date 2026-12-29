import test from 'node:test';
import assert from 'node:assert/strict';
import { plotView, quarter } from '../core/iso/plot.js';

const C = 12, R = 9;
test('camera turn: a point goes out to the picture and comes back to the same tile from all four corners', () => {
  for (let q = 0; q < 4; q++) {
    const V = plotView(C, R, q);
    assert.deepEqual([V.cols, V.rows], q % 2 ? [R, C] : [C, R]);
    for (const [x, y] of [[0, 0], [3.25, 7.5], [11.9, .1], [C, R]]) { const [a, b] = V.unIso(...V.iso(x, y)); assert.ok(Math.abs(a - x) < 1e-9 && Math.abs(b - y) < 1e-9); }
    const seen = new Set();
    for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) { const [a, b] = V.cell(x, y); assert.ok(a >= 0 && b >= 0 && a < V.cols && b < V.rows); seen.add(`${a},${b}`); }
    assert.equal(seen.size, C * R);
  }
  assert.deepEqual([-1, 4, 7].map(quarter), [3, 0, 3]);
});

test('camera turn: four quarter turns bring floors, walls, doors, paint and the indoor mask back', () => {
  const lot = { floors: { '0,0': 'oak', '5,2': 'tile' }, pool: ['7,3'], walls: ['h:2,0', 'v:12,4', 'h:3,9'], openings: { 'h:2,0': 'door' }, wallPaint: { 'v:12,4': 'mint' }, wallExtPaint: { 'h:3,9': 'brick' }, other: 7 };
  const mask = Uint8Array.from({ length: C * R }, (_, i) => (i * 7) % 3 === 0);
  let l = lot, m = mask, w = C, h = R;
  for (let i = 0; i < 4; i++) { const V = plotView(w, h, 1); l = V.lot(l); m = V.mask(m); [w, h] = [V.cols, V.rows]; if (i < 3) assert.notDeepEqual(l, lot); }
  assert.deepEqual(l, lot); assert.deepEqual(m, mask);
  assert.deepEqual(plotView(C, R, 2).lot(lot), plotView(R, C, 1).lot(plotView(C, R, 1).lot(lot)));
});

test('camera turn: a wall stays between the same two tiles', () => {
  for (let q = 0; q < 4; q++) {
    const V = plotView(C, R, q), sides = e => (e.dir === 'h' ? [[e.x, e.y - 1], [e.x, e.y]] : [[e.x - 1, e.y], [e.x, e.y]]).map(String).sort();
    for (const e of [{ dir: 'h', x: 4, y: 3 }, { dir: 'v', x: 6, y: 2 }]) {
      const want = (e.dir === 'h' ? [[e.x, e.y - 1], [e.x, e.y]] : [[e.x - 1, e.y], [e.x, e.y]]).map(c => String(V.cell(...c))).sort();
      assert.deepEqual(sides(V.edge(e.dir, e.x, e.y)), want);
    }
  }
});
