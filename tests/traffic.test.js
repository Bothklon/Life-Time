import test from 'node:test';
import assert from 'node:assert/strict';
import { carStyleFor, createTraffic, VEHICLE_DIMS } from '../src/logic/traffic.js';
import { Sim, freshState } from '../src/logic/sim.js';
import { load } from '../tools/load.mjs';

const data = load();

test('carStyleFor maps all 10 careers x 4 tiers to valid paper-cut vehicle specs', () => {
  for (const [jobId, job] of Object.entries(data.people.jobs)) {
    for (let t = 0; t < job.cars.length; t++) {
      const spec = carStyleFor(jobId, t, job.cars[t]);
      assert.ok(VEHICLE_DIMS[spec.body], `${jobId}[${t}] body ${spec.body} exists`);
      assert.match(spec.color, /^#[0-9a-f]{6}$/i);
    }
  }
  assert.equal(carStyleFor('entertainment', 3, 'ลีมูซีนชมพู').body, 'limo');
  assert.equal(carStyleFor('entertainment', 3, 'ลีมูซีนชมพู').color, '#e096a8');
  assert.equal(carStyleFor('law', 1, 'รถสายตรวจใหม่').siren, 'police');
  assert.equal(carStyleFor('xtreme', 3, 'รถสปอร์ตเปิดประทุน').body, 'sport');
});

test('createTraffic drives carpool to curb, separates simultaneous vehicles, and clears cleanly', () => {
  const sim = new Sim(data, freshState(data));
  const traffic = createTraffic(data.home);
  const p0 = sim.person(0), p1 = sim.person(1);
  p1.job = null;
  p0.job = { id: 'entertainment', level: 10, xp: 0, from: 1, streak: 0, top: 0, hopAt: 0 };
  sim.s.day = 2;
  sim.s.min = sim.jobSchedule(p0).carStart + 5;
  p0.offDay = 0;

  // Normal live step: spawns off-screen left and drives in toward the curb
  let list = traffic.step(sim, 0.1);
  assert.equal(list.length, 1);
  assert.equal(list[0].body, 'limo');
  assert.equal(list[0].phase, 'in');
  assert.ok(list[0].y > data.home.rows && list[0].y < data.home.rows + 1.5, 'stays in near curb lane');

  // Advance until parked right in front of the house
  for (let i = 0; i < 60; i++) list = traffic.step(sim, 0.1);
  assert.equal(list[0].phase, 'park');
  assert.ok(Math.abs(list[0].x - (data.home.gate.x + 2.6)) < 0.1);

  // Add a police NPC already inside the house -> snaps immediately to parked in a separate curb slot
  sim.s.npcs.push({ id: 'npc_police', role: 'police', x: 5, y: 4 });
  list = traffic.step(sim, 0.1);
  assert.equal(list.length, 2);
  assert.equal(list.find(v => v.id === 'npc_npc_police').phase, 'park');
  assert.ok(Math.abs(list[0].x - list[1].x) >= 3.0, 'simultaneous vehicles park in distinct curb slots');
  assert.equal(list.find(v => v.id === 'npc_npc_police').siren, 'police');

  // Add pizza pulse -> spawns pizza compact car, expires cleanly
  traffic.pulse('pizza', 0.5);
  list = traffic.step(sim, 0.1, { instant: true });
  assert.equal(list.length, 3);
  assert.equal(list.find(v => v.id === 'pizza').roof, 'pizza');

  // End carpool, remove NPC, let pizza expire -> all vehicles drive away
  p0.job = null;
  sim.s.npcs.length = 0;
  for (let i = 0; i < 80; i++) list = traffic.step(sim, 0.1);
  assert.equal(list.length, 0, 'all vehicles drive off cleanly when no longer needed');
});

test('createTraffic adapts to narrow 9x9 and wide 14x12 lots with 3 simultaneous vehicles cleanly separated', () => {
  const sim = new Sim(data, freshState(data, undefined, 77, 'cozy', { lotId: 'lot_nook' }));
  const sp9 = sim.lotSpec();
  assert.equal(sp9.cols, 9);
  assert.equal(sp9.rows, 9);
  const traffic = createTraffic(sp9);
  const p0 = sim.person(0);
  p0.job = { id: 'business', level: 10, xp: 0, from: 1, streak: 0, top: 0, hopAt: 0 };
  sim.s.day = 2;
  sim.s.min = sim.jobSchedule(p0).carStart + 5;
  p0.offDay = 0;
  sim.s.npcs.push({ id: 'npc_police', role: 'police', x: 4, y: 4 });
  traffic.pulse('pizza', 2.0);
  let list = traffic.step(sim, 0.1, { instant: true });
  assert.equal(list.length, 3);
  for (const v of list) assert.ok(v.y > sp9.rows && v.y < sp9.rows + 1.5, 'lane tracks 9x9 rows');
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      assert.ok(Math.abs(list[i].x - list[j].x) >= 3.2, `narrow 9x9 vehicles ${list[i].id} & ${list[j].id} overlap`);
    }
  }

  // Switch lot dynamically to 14x12 -> laneY updates immediately and old vehicles clear
  sim.s.money = 100000;
  assert.equal(sim.moveToLot('lot_mega').ok, true);
  const sp14 = sim.lotSpec();
  traffic.setLot(sp14);
  assert.equal(traffic.vehicles().length, 0);
  assert.ok(traffic.laneY > sp14.rows && traffic.laneY < sp14.rows + 1.5);
});
