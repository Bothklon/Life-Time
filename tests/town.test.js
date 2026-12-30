import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createTownStore } from '../core/town.js';
import { freshState, MIGRATIONS, sanitize, Sim, toSave, VERSION } from '../src/logic/sim.js';
import P from '../src/people-data.js';

const loadJ = (f) => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url), 'utf8'));
const data = Object.fromEntries(['home', 'catalog', 'actions', 'balance', 'people', 'memories', 'foley', 'narrative', 'sfx-cues', 'goals'].map((f) => [f, loadJ(f)]));
Object.assign(P, data.people);

function makeBackend() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    keys: () => [...m.keys()],
  };
}

test('town store supports adding, switching, freezing needs, and clearing multiple families in one neighborhood', () => {
  const backend = makeBackend();
  const town = createTownStore({
    backend,
    gameId: 'life-time',
    version: VERSION,
    migrations: MIGRATIONS,
    sanitize: (raw) => sanitize(data, raw),
  });

  const famA = freshState(data, [data.people.start[0]], 11, 'cozy', { familyName: 'คาร์เตอร์', lotId: 'lot_starter' });
  famA.day = 5;
  famA.money = 3450;
  famA.people[0].needs.hunger = 82;

  const m0 = town.ensure(0, famA);
  assert.equal(m0.families.length, 1);
  assert.equal(m0.activeId, 'h1');

  // Create Family B on another vacant lot in the SAME neighborhood
  const famB = freshState(data, [data.people.start[1]], 22, 'cozy', { familyName: 'มิลเลอร์', lotId: 'lot_cozy' });
  famB.day = 1;
  famB.money = 10500;
  const added = town.addFamily(0, famA, famB, toSave);
  assert.equal(added.ok, true);
  assert.equal(added.id, 'h2');
  assert.equal(town.list(0).length, 2);

  // Family A now shows up as an occupied player family on lot_starter while playing Family B
  const atStarter = town.familyAtLot(0, 'lot_starter', famB);
  assert.ok(atStarter);
  assert.equal(atStarter.familyName, 'คาร์เตอร์');
  assert.equal(atStarter.people[0].id, 'pf_h1_0');

  // Cannot place a third family on an already-occupied lot
  const clash = town.addFamily(0, famB, freshState(data, [data.people.start[0]], 33, 'cozy', { familyName: 'ชนกัน', lotId: 'lot_starter' }), toSave);
  assert.equal(clash.ok, false);

  // Advance Family B's day & money, then switch back to Family A
  famB.day = 9;
  famB.money = 7777;
  famB.evictedFamilies.push('fam_rich');
  const backA = town.switchFamily(0, famB, 'h1', toSave);
  assert.equal(backA.ok, true);
  assert.equal(backA.state.familyName, 'คาร์เตอร์');
  assert.equal(backA.state.day, 5, 'Family A time/needs stayed frozen while inactive');
  assert.equal(backA.state.money, 3450);
  assert.equal(backA.state.people[0].needs.hunger, 82);
  assert.ok(backA.state.evictedFamilies.includes('fam_rich'), 'shared evicted NPCs stay synced across the neighborhood');

  // Export & import bundle into slot 1 preserves both families
  const bundle = town.exportBundle(0, backA.state);
  assert.ok(bundle && bundle.families.length === 2 && bundle.parked.h2);
  town.importBundle(1, backA.state, bundle, toSave);
  assert.equal(town.list(1).length, 2);
  const loadedB = town.switchFamily(1, backA.state, 'h2', toSave);
  assert.equal(loadedB.ok, true);
  assert.equal(loadedB.state.money, 7777);

  // Clear slot 0 cleans every per-lot key
  town.clearSlot(0);
  assert.equal(town.list(0).length, 0);
  assert.equal(backend.keys().some((k) => k.startsWith('papercut:life-time:slot1:')), false);
});

test('Sim invites player-family neighbors across lots, preserves pf_* bonds, blocks lot overlap and cross-house propose', () => {
  const famA = freshState(data, [data.people.start[0]], 101, 'cozy', { familyName: 'คาร์เตอร์', lotId: 'lot_starter' });
  const famB = freshState(data, [data.people.start[1]], 202, 'cozy', { familyName: 'เบเกอร์', lotId: 'lot_cozy' });
  const simB = new Sim(data, famB);
  simB.s.min = 600; // 10:00 AM

  const guestTpl = {
    id: 'pf_h1_0',
    name: famA.people[0].name,
    age: 'adult',
    gender: famA.people[0].gender,
    trait: famA.people[0].trait,
    zodiac: famA.people[0].zodiac,
    personality: famA.people[0].personality,
    look: famA.people[0].look,
  };
  const inv = simB.inviteCustomVisitor(guestTpl);
  assert.equal(inv.ok, true);
  assert.ok(simB.s.guests.some((g) => g.vid === 'pf_h1_0'));

  // Bond persists through toSave -> sanitize
  simB.s.neighbors.pf_h1_0.bond = 95;
  const g = simB.s.guests.find((x) => x.vid === 'pf_h1_0');
  const proposeOpt = simB.options(simB.person(0), { person: g.id }).find((a) => a.id === 'propose');
  assert.ok(proposeOpt?.blocked && proposeOpt.blocked.includes('ย่านเดียวกัน'), 'propose blocked for other player family member');

  const reloaded = sanitize(data, toSave(simB.s));
  assert.equal(reloaded.neighbors.pf_h1_0?.bond, 95, 'pf_* bond survives save round-trip');

  // Cannot move onto another player family's occupied lot
  simB.s.money = 99999;
  const mv = simB.moveToLot('lot_starter', new Set(['lot_starter']));
  assert.equal(mv.ok, false);
});
