import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Sim, VERSION, MIGRATIONS, freshState, sanitize, toSave, stairGeo } from '../src/logic/sim.js';
import { planBuild } from '../src/logic/buildplan.js';
import { createPaperAudio } from '../core/fx/audio.js';
import { MODELS } from '../src/render/furniture.js';

const load = f => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url), 'utf8'));
const data = {
  home: load('home.json'),
  catalog: load('catalog.json'),
  actions: load('actions.json'),
  people: load('people.json'),
  balance: load('balance.json'),
  memories: load('memories.json'),
  narrative: load('narrative.json'),
  goals: load('goals.json'),
  sfx: load('sfx-cues.json'),
  foley: load('foley.json'),
};

function makeSim(lotId = 'lot_starter', money = 50000) {
  const s = freshState(data, data.people.start, 42, 'cozy', { lotId });
  s.money = money;
  return new Sim(data, s);
}

test('2F: all 3 stair models exist and catalog has groundOnly flags', () => {
  for (const id of ['stairs_wood', 'stairs_modern', 'stairs_runner']) {
    assert.ok(data.catalog.items[id]?.stairs, `catalog missing ${id}`);
    assert.ok(MODELS.includes(id), `furniture model missing ${id}`);
  }
  for (const id of ['plot', 'tree', 'bush', 'flamingo', 'pool_ladder', 'diving_board', 'hottub', 'bbq']) {
    assert.equal(data.catalog.items[id]?.groundOnly, true, `${id} must be groundOnly`);
  }
});

test('2F: place stairs, auto-create 2F landing, build 2F room, walk upstairs & downstairs', () => {
  const sim = makeSim('lot_starter', 50000);
  // Move starter residents clear of the stair spot
  sim.s.people[0].x = 2; sim.s.people[0].y = 6;
  if (sim.s.people[1]) { sim.s.people[1].x = 3; sim.s.people[1].y = 6; }
  // Living room in starter house is x=0..8, y=4..7; place stairs at (5, 5, rot=0) -> head=(5,5), foot=(5,6), entry=(5,7), landing=(5,4)
  const rStair = sim.buy('stairs_wood', 5, 5, 0, 0);
  assert.equal(rStair.ok, true, rStair.reason);
  const sg = stairGeo(5, 5, 0);
  assert.ok(sim.s.lot.upper.floors[`${sg.landing[0]},${sg.landing[1]}`], '2F landing floor auto-created');

  // Build 2F room (3,2) to (6,4) -> wall h:5,5 separates stairwell head (5,5) from landing (5,4)
  const rRoom = sim.buildRoom(3, 2, 6, 4, 'sky_stars', 1);
  assert.equal(rRoom.ok, true, rRoom.reason);

  // Without a door on h:5,5, placing a bed on 2F gives fix:'door' on fl:1
  const blocked = sim.canPlace('bed', 3, 2, 0, 0, 1);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.fix, 'door');
  assert.equal(blocked.fl, 1);

  // Add door on h:5,5 (between stair head and landing) -> now 2F room is reachable!
  assert.equal(sim.setOpening('h', 5, 5, 'door', 1).ok, true);
  const rBed = sim.buy('bed', 3, 2, 0, 1);
  assert.equal(rBed.ok, true, rBed.reason);
  assert.equal(sim.obj(rBed.id).fl, 1);

  // Order person 0 (on 1F) to sleep on the 2F bed
  const p = sim.person(0);
  assert.equal(p.fl || 0, 0);
  const ord = sim.order(0, 'sleep', { obj: rBed.id });
  assert.equal(ord.ok, true);

  let sawStairUp = false;
  for (let i = 0; i < 400; i++) {
    sim.step(0.5);
    for (const ev of sim.drain()) if (ev.type === 'stairStep' && ev.up) sawStairUp = true;
    if (p.cur?.phase === 'do' && p.cur.action === 'sleep') break;
  }
  assert.equal(p.fl, 1, 'person climbed to 2F');
  assert.equal(sawStairUp, true, 'emitted stairStep up');

  // Cannot sell last stair while person or furniture is on 2F
  const soldBlocked = sim.sell(rStair.id);
  assert.equal(soldBlocked, 0, 'blocked selling last stair while 2F occupied');

  // Order person back to 1F front area
  sim.stop(p);
  const back = sim.floorTap(0, 5, 7, 0);
  assert.equal(back.ok, true);
  let sawStairDown = false;
  for (let i = 0; i < 400; i++) {
    sim.step(0.5);
    for (const ev of sim.drain()) if (ev.type === 'stairStep' && !ev.up) sawStairDown = true;
    if (!p.cur && p.fl === 0) break;
  }
  assert.equal(p.fl, 0, 'person walked back down to 1F');
  assert.equal(sawStairDown, true, 'emitted stairStep down');
});

test('2F: groundOnly blocked on 2F, Option A support rule, railings, and planBuild dry-run', () => {
  const sim = makeSim('lot_starter', 50000);
  // Paint 2F floor over 1F indoor cell (2,2) -> allowed
  const pOk = planBuild(sim, 'paintFloor', [2, 2, 'oak', false, 1]);
  assert.equal(pOk.ok, true, pOk.reason);
  assert.equal(sim.paintFloor(2, 2, 'oak', false, 1).ok, true);

  // Far yard cell (10, 7) has no 1F support -> rejected
  const pFar = planBuild(sim, 'paintFloor', [10, 7, 'oak', false, 1]);
  assert.equal(pFar.ok, false);

  // Railings on 2F edge bordering (2,2)
  const rRail = planBuild(sim, 'buildRailing', ['h', 2, 2]);
  assert.equal(rRail.ok, true, rRail.reason);
  assert.equal(sim.buildRailing('h', 2, 2).ok, true);
  assert.equal(sim.removeRailing('h', 2, 2).ok, true);

  // Ground-only item rejected on 2F
  const fTree = sim.canPlace('tree', 2, 2, 0, 0, 1);
  assert.equal(fTree.ok, false);
  assert.match(fTree.reason, /ชั้น 1/);

  // Object on 2F without stairs gives fix: 'stairs'
  sim.buildRoom(1, 1, 3, 3, 'sky_stars', 1);
  const noStair = sim.canPlace('chair', 2, 2, 0, 0, 1);
  assert.equal(noStair.ok, false);
  assert.equal(noStair.fix, 'stairs');
});

test('2F: roomScoreAt and darkIndoorCells are isolated per floor', () => {
  const sim = makeSim('lot_starter', 50000);
  sim.s.people[0].x = 2; sim.s.people[0].y = 6;
  if (sim.s.people[1]) { sim.s.people[1].x = 3; sim.s.people[1].y = 6; }
  assert.equal(sim.buy('stairs_wood', 5, 5, 0, 0).ok, true);
  assert.equal(sim.buildRoom(3, 2, 6, 4, 'sky_stars', 1).ok, true);
  assert.equal(sim.setOpening('h', 5, 5, 'door', 1).ok, true);
  sim.s.min = 1260; // night
  // 2F room has no lamp -> must still be dark on 2F even if 1F has lights!
  const dark2 = sim.darkIndoorCells(1);
  assert.ok(dark2.some(([x, y]) => x === 4 && y === 3), '2F room is dark even if 1F has lights');
  const scoreBefore = sim.roomScoreAt(4, 3, false, 1);
  assert.equal(sim.buy('lamp', 4, 3, 0, 1).ok, true);
  const dark2After = sim.darkIndoorCells(1);
  assert.equal(dark2After.length, 0, '2F lamp lights up 2F room');
  assert.ok(sim.roomScoreAt(4, 3, false, 1) > scoreBefore, '2F lamp raises 2F room score');
});

test('2F: save migration v20 -> v21 and 14x12 2F save stays well under 60KB cloud keepalive limit', () => {
  // v20 save migrates cleanly
  const base = makeSim('lot_starter', 50000);
  const v20Raw = toSave(base.s);
  delete v20Raw.lot.upper;
  const migrated = sanitize(data, MIGRATIONS[20](v20Raw));
  assert.ok(migrated.lot.upper);
  assert.equal(migrated.people[0].fl, 0);

  // Full 2F house on 14x12 lot round-trips cleanly and stays compact
  const big = makeSim('lot_mega', 200000);
  big.buildRoom(1, 1, 11, 9, 'rose_leaves', 0);
  big.setOpening('h', 6, 10, 'door', 0);
  assert.equal(big.buy('stairs_modern', 6, 6, 0, 0).ok, true);
  assert.equal(big.buildRoom(2, 2, 10, 8, 'sky_stars', 1).ok, true);
  assert.equal(big.buy('bed_double_deluxe', 3, 3, 0, 1).ok, true);
  assert.equal(big.buy('piano', 8, 3, 0, 1).ok, true);
  big.s.people[0].x = 6; big.s.people[0].y = 5; big.s.people[0].fl = 1;

  const saved = toSave(big.s);
  const bytes = Buffer.byteLength(JSON.stringify({ v: VERSION, game: 'life-time', data: saved }), 'utf8');
  assert.ok(bytes < 45000, `2F save too big: ${bytes} bytes`);

  const restored = new Sim(data, sanitize(data, saved));
  assert.equal(restored.hasUpperFloor(), true);
  assert.equal(restored.s.people[0].fl, 1);
  assert.equal(restored.s.objects.filter(o => o.fl === 1).length, 2);
});

test('2F: audio cues, foley hooks, setViewFloor, and high-speed stair step skip', () => {
  for (const cue of ['floor_up', 'floor_down', 'stairs_place', 'stairs_step_up', 'stairs_step_down', 'floor_tile_place', 'build_blocked']) {
    assert.ok(Object.hasOwn(data.sfx.cues, cue), `missing sfx cue ${cue}`);
  }
  for (const hook of ['floor.up', 'floor.down', 'stairs.placed', 'stairs.up', 'stairs.down', 'floor2.placed', 'build.blocked']) {
    assert.ok(Object.hasOwn(data.foley, hook), `missing foley hook ${hook}`);
  }
  // Mock minimal AudioContext to test skipHighSpeed
  class MockCtx {
    constructor() { this.state = 'running'; this.currentTime = 0; this.sampleRate = 44100; this.destination = {}; }
    createGain() { return { gain: { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} }, connect() {}, disconnect() {} }; }
    createBuffer(_, len) { return { getChannelData: () => new Float32Array(len) }; }
    createBufferSource() { return { buffer: null, loop: false, connect() {}, disconnect() {}, start() {}, stop() {} }; }
    createBiquadFilter() { return { type: 'bandpass', frequency: { value: 500, setValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {} }, Q: { value: 1, setTargetAtTime() {} }, connect() {}, disconnect() {} }; }
    createOscillator() { return { type: 'sine', frequency: { value: 440, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {}, disconnect() {}, start() {}, stop() {} }; }
  }
  const aud = createPaperAudio({ config: data.sfx, AudioContextCtor: MockCtx, now: () => 10000 });
  aud.unlock();
  aud.setViewFloor(1);
  assert.equal(aud.play('stairs_step_up'), true);
  aud.setSpeed(8);
  assert.equal(aud.play('stairs_step_down'), false, 'skips stair footsteps at 8x');
  aud.destroy();
});
