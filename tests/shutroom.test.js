import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../tools/load.mjs';
import { Sim, freshState } from '../src/logic/sim.js';
const data = load();
const make = () => { const s = new Sim(data, freshState(data, undefined, 5, 'cozy', { lotId: 'lot_empty' })); s.s.money = 90000; return s; };
const shut = () => { const s = make(); assert.ok(s.buildRoom(0, 0, 6, 5).ok); return s; };

test('a room without a door says what is missing, and the suggested door fixes it', () => {
  const s = shut(), no = s.canPlace('bed_double_basic', 1, 1, 0);
  assert.equal(no.ok, false); assert.equal(no.fix, 'door'); assert.match(no.reason, /ประตู/);
  const e = s.doorSpot(1, 1); assert.ok(e);
  assert.ok(s.setOpening(e.dir, e.x, e.y, 'door').ok); assert.ok(s.buy('bed_double_basic', 1, 1, 0).ok);
});
test('a window or a door that leads nowhere is not a way in', () => {
  const s = shut(); assert.ok(s.setOpening('h', 2, 6, 'window').ok); assert.ok(s.setOpening('v', 0, 2, 'door').ok);
  assert.equal(s.canPlace('bed_double_basic', 1, 1, 0).fix, 'door');
  const e = s.doorSpot(1, 1); s.setOpening(e.dir, e.x, e.y, 'archway'); assert.ok(s.canPlace('bed_double_basic', 1, 1, 0).ok);
});
test('things and people already shut in do not stop building elsewhere', () => {
  const s = shut(), e = s.doorSpot(1, 1); s.setOpening(e.dir, e.x, e.y, 'door'); assert.ok(s.buy('bed_double_basic', 1, 1, 0).ok);
  s.setOpening(e.dir, e.x, e.y, null); // the door is gone, the bed is shut in, and so is one person
  const p = s.person(0); p.x = 4; p.y = 4;
  const { cols, rows } = s.lotSpec(); let out = null;
  for (let y = 0; y < rows - 1 && !out; y++) for (let x = 0; x < cols && !out; x++) if (!s.indoor(x, y) && s.canPlace('plot', x, y, 0).ok) out = [x, y];
  assert.ok(out);
});
test('checking a place changes nothing', () => {
  const s = shut(), was = JSON.stringify(s.s), grid = s.grid; s.canPlace('bed_double_basic', 1, 1, 0); s.doorSpot(1, 1);
  assert.equal(JSON.stringify(s.s), was); assert.equal(s.grid, grid);
});
