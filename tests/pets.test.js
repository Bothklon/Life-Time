import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../tools/load.mjs';
import { exportSaveData, freshState, MIGRATIONS, parseImportSave, sanitize, Sim, toSave, VERSION } from '../src/logic/sim.js';
import { createStorage, DEFAULT_MAX_SAVE_BYTES } from '../core/storage.js';
import { createFamilyCodec } from '../src/logic/cloud-save.js';
import { isDoorOrStairCell, lowestPetNeed, petStage } from '../src/logic/pets.js';
import { ICONS } from '../src/render/icons.js';

const data = load();

function makeMemoryBackend() {
  const map = new Map();
  return {
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: k => map.delete(k),
    map,
  };
}

const REAL_GOAL_ID = data.goals.goals[0].id;
const REAL_PIN_ID = data.goals.goals[1]?.id || REAL_GOAL_ID;

function legacyPayload(version) {
  const st = toSave(freshState(data, undefined, 42, 'cozy'));
  st.day = 12;
  st.money = 2450;
  st.goals = { done: { [REAL_GOAL_ID]: 2 }, claimed: { [REAL_GOAL_ID]: 2 }, pin: REAL_PIN_ID, n: { cooked: 3 }, retro: false };
  delete st.pets;
  delete st.petShow;
  delete st.petSeed;
  if (version <= 20 && st.lot) delete st.lot.upper;
  return st;
}

test('pets data: 8 breeds, 8 coats, 6 collars, 4 tricks, valid icons, non-breaking baht', () => {
  const P = data.pets;
  assert.equal(P.maxPets, 2);
  assert.equal(P.breeds.filter(b => b.species === 'dog').length, 4);
  assert.equal(P.breeds.filter(b => b.species === 'cat').length, 4);
  assert.equal(P.coats.length, 8);
  assert.equal(P.collars.length, 6);
  assert.deepEqual(P.tricks.map(t => t.id), ['sit', 'spin', 'instinct', 'bond']);
  for (const b of P.breeds) assert.equal(b.tones.length, 8, `breed ${b.id} must have 8 coat tones`);
  for (const n of P.needs) assert.ok(ICONS[n.icon], `missing icon ${n.icon}`);
  assert.ok(ICONS.paw, 'missing paw icon');
  const raw = JSON.stringify(P);
  assert.equal(/\d บ\./.test(raw), false, 'must use \\u00A0 before บ.');
});

test('backward-compatible saves: v19 (v0.8.29), v20, v21 (v0.8.33) migrate cleanly across Local, Cloud, and Export/Import without resetting goals', () => {
  assert.equal(VERSION, 22);
  for (const oldV of [19, 20, 21]) {
    const rawOld = legacyPayload(oldV);

    // 1) Local StorageAdapter
    const backend = makeMemoryBackend();
    backend.setItem('papercut:life-time', JSON.stringify({ v: oldV, game: 'life-time', data: rawOld }));
    const storage = createStorage({ backend, gameId: 'life-time', version: VERSION, migrations: MIGRATIONS, sanitize: r => sanitize(data, r) });
    const loaded = storage.load();
    assert.ok(loaded, `local load failed for v${oldV}`);
    assert.deepEqual(loaded.pets, []);
    assert.deepEqual(loaded.petShow, { lastWeek: 0, trophies: [] });
    assert.equal(loaded.goals.done[REAL_GOAL_ID], 2, `v${oldV} goals must not reset`);
    assert.equal(loaded.day, 12);
    assert.equal(loaded.money, 2450);

    // 2) Export/Import .json
    const jsonText = JSON.stringify({ v: oldV, game: 'life-time', appVersion: oldV === 19 ? '0.8.29' : '0.8.33', data: rawOld });
    const imp = parseImportSave(data, jsonText);
    assert.equal(imp.ok, true, `import failed for v${oldV}: ${imp.reason}`);
    assert.deepEqual(imp.state.pets, []);
    assert.deepEqual(imp.state.petShow, { lastWeek: 0, trophies: [] });
    assert.equal(imp.state.goals.done[REAL_GOAL_ID], 2);

    // 3) Cloud codec
    const codec = createFamilyCodec(data);
    const oldBox = { v: oldV, game: 'life-time', slots: [{ slot: 0, data: rawOld, town: null }] };
    const code = 'LIFEV1.' + Buffer.from(JSON.stringify(oldBox)).toString('base64url');
    const dec = codec.importCode(code);
    assert.ok(dec, `cloud decode failed for v${oldV}`);
    assert.deepEqual(dec.slots[0].data.pets, []);
    assert.equal(dec.slots[0].data.goals.done[REAL_GOAL_ID], 2);
  }

  // Cross-version guard: newer save (v23) is rejected by local, import, and cloud
  const futureBox = { v: VERSION + 1, game: 'life-time', data: legacyPayload(21) };
  const impFuture = parseImportSave(data, JSON.stringify(futureBox));
  assert.equal(impFuture.ok, false);
  const codec = createFamilyCodec(data);
  assert.equal(codec.appVersion, `1.${VERSION}.0`);
  const futureCode = 'LIFEV1.' + Buffer.from(JSON.stringify({ v: VERSION + 1, game: 'life-time', slots: [{ slot: 0, data: legacyPayload(21), town: null }] })).toString('base64url');
  assert.equal(codec.importCode(futureCode), null);
});

test('pet schema: max 2 pets separate from 4-person quota, round-trip save, sanitize NaN/bad fields, reindex bonds on removePerson', () => {
  const fourPeople = [
    ...data.people.start,
    { ...data.people.start[0], name: 'คนที่สาม' },
    { ...data.people.start[1], name: 'คนที่สี่' },
  ];
  const sim = new Sim(data, freshState(data, fourPeople, 11, 'cozy'));
  assert.equal(sim.s.people.length, 4);

  const r1 = sim.adoptPet({ species: 'dog', breed: 'corgi', coat: 3, collar: 2, name: 'ถุงทอง' });
  const r2 = sim.adoptPet({ species: 'cat', breed: 'siamese', coat: 5, collar: 4, name: 'มะลิ' });
  const r3 = sim.adoptPet({ species: 'dog', breed: 'poodle', coat: 1, collar: 0, name: 'เกินโควตา' });
  assert.equal(r1.ok, true);
  assert.equal(r2.ok, true);
  assert.equal(r3.ok, false);
  assert.equal(sim.s.pets.length, 2);

  // Set distinct bonds and verify removePerson re-indexes them cleanly
  sim.s.pets[0].bonds = { 0: 80, 1: 40, 2: 65, 3: 90 };
  assert.equal(sim.removePerson(1), true);
  assert.equal(sim.s.people.length, 3);
  assert.deepEqual(sim.s.pets[0].bonds, { 0: 80, 1: 65, 2: 90 });

  // Export/Import round-trip & size under 500 KB
  const exported = exportSaveData(sim.s, '0.8.34');
  assert.ok(Buffer.byteLength(exported, 'utf8') < DEFAULT_MAX_SAVE_BYTES);
  const imported = parseImportSave(data, exported);
  assert.equal(imported.ok, true);
  assert.equal(imported.state.pets.length, 2);
  assert.equal(imported.state.pets[0].name, 'ถุงทอง');
  assert.equal(imported.state.pets[0].breed, 'corgi');
  assert.equal(imported.state.pets[0].collar, 2);
  assert.equal(imported.state.pets[0].prefersIndoorsOnRain, true);
  assert.equal(imported.state.pets[0].coldSensitivity, 0.5);
  assert.deepEqual(imported.state.pets[0].bonds, { 0: 80, 1: 65, 2: 90 });

  // Corrupted / NaN sanitization & stale bond cleanup
  const broken = toSave(sim.s);
  broken.pets.push({ id: 'extra', name: 'ตัวที่สาม', species: 'dog', breed: 'golden' });
  broken.pets[0].needs = { hunger: NaN, fun: -50, hygiene: 999, bond: 'bad' };
  broken.pets[0].traits = { affectionate: 99, playful: NaN, smart: 0 };
  broken.pets[0].bonds = { 0: 70, 99: 88, 1: NaN };
  broken.pets[0].coat = 999;
  broken.pets[0].collar = -5;
  const clean = sanitize(data, broken);
  assert.equal(clean.pets.length, 2);
  assert.ok(Number.isFinite(clean.pets[0].needs.hunger));
  assert.equal(clean.pets[0].needs.fun, 0);
  assert.equal(clean.pets[0].needs.hygiene, 100);
  assert.equal(clean.pets[0].traits.affectionate, 5);
  assert.equal(clean.pets[0].traits.smart, 1);
  assert.equal(clean.pets[0].bonds[99], undefined);
  assert.equal(clean.pets[0].bonds[0], 70);
  assert.ok(clean.pets[0].coat >= 0 && clean.pets[0].coat <= 7);
  assert.ok(clean.pets[0].collar >= 0 && clean.pets[0].collar <= 5);
});

test('pet AI: isolated PRNG, avoids doors/stairs, climbs 2F stairs, and shows single lowest need bubble', () => {
  const sim = new Sim(data, freshState(data, undefined, 77, 'cozy'));
  const seedBefore = sim.s.seed;
  const r = sim.adoptPet({ species: 'dog', breed: 'thai_ridgeback', name: 'ข้าวต้ม' });
  assert.equal(r.ok, true);
  assert.equal(sim.s.seed, seedBefore, 'adoptPet must not consume main sim.s.seed');

  const pet = sim.s.pets[0];
  // Lowest need bubble check
  pet.needs = { hunger: 80, fun: 70, hygiene: 90, bond: 60 };
  assert.equal(lowestPetNeed(data, pet), null);
  pet.needs = { hunger: 25, fun: 15, hygiene: 28, bond: 40 };
  assert.equal(lowestPetNeed(data, pet).id, 'fun');

  // Force pet onto front gate (door/gate cell) -> must yield off it immediately and never idle on a door/stair cell
  const gate = sim.lotSpec().gate;
  pet.x = gate.x; pet.y = gate.y; pet.fl = 0; pet.cur = null;
  assert.equal(isDoorOrStairCell(sim, pet.x, pet.y, 0), true);
  for (let i = 0; i < 60; i++) {
    sim.advance(1);
    if (!pet.cur && (Math.round(pet.x) !== gate.x || Math.round(pet.y) !== gate.y)) break;
  }
  assert.equal(Math.round(pet.x) === gate.x && Math.round(pet.y) === gate.y, false, 'pet must immediately leave the gate cell');
  if (!pet.cur) assert.equal(isDoorOrStairCell(sim, pet.x, pet.y, pet.fl), false, 'idle pet must not stand on door/stair cell');

  // 2nd floor stair traversal check: if a pet has a path crossing a stair portal, stepPets climbs cleanly
  pet.x = 2; pet.y = 2; pet.fl = 0;
  pet.cur = { phase: 'walk', path: [[2, 2, 1], [3, 2, 1]], mode: 'wander' };
  for (let i = 0; i < 60; i++) sim.advance(1);
  assert.equal(pet.fl, 1, 'pet must climb stair portal to floor 2');

  // Collar update & permanent rehome with explicit neighbor name
  assert.equal(sim.setPetCollar(pet.id, 4).ok, true);
  assert.equal(pet.collar, 4);
  const reh = sim.rehomePet(pet.id, 'คุณป้าสมศรี');
  assert.equal(reh.ok, true);
  assert.equal(reh.neighbor, 'คุณป้าสมศรี');
  assert.equal(sim.s.pets.length, 0);
});

test('pet lifespan: stages 0-2/3-19/20+, never dies in Cozy or oldAge=false, passes peacefully 24-28d in Classic with 3-day notice', () => {
  // Cozy mode: never dies even after 40 days
  const cozySim = new Sim(data, freshState(data, undefined, 19, 'cozy'));
  cozySim.adoptPet({ species: 'cat', breed: 'calico', name: 'ส้มจี๊ด' });
  const cPet = cozySim.s.pets[0];
  assert.equal(petStage(data, cPet), 'baby');
  for (let d = 0; d < 3; d++) cozySim.newDay();
  assert.equal(petStage(data, cPet), 'adult');
  for (let d = 0; d < 17; d++) cozySim.newDay();
  assert.equal(petStage(data, cPet), 'senior');
  for (let d = 0; d < 20; d++) cozySim.newDay();
  assert.equal(cozySim.s.pets.length, 1, 'cozy mode must never kill pets');

  // Classic mode + oldAge=true: 3-day notice, 1-day notice, peaceful passing at 24-28 days
  const classicSim = new Sim(data, freshState(data, undefined, 23, 'classic'));
  classicSim.adoptPet({ species: 'dog', breed: 'golden', name: 'โกโก้' });
  const life = classicSim.s.pets[0].lifespan;
  assert.ok(life >= 24 && life <= 28, `lifespan ${life} must be 24..28`);

  const notices = [];
  let passed = null;
  for (let d = 0; d < 35; d++) {
    classicSim.s.day++;
    classicSim.newDay();
    for (const e of classicSim.drain()) {
      if (e.type === 'petFarewellSoon') notices.push(e.daysLeft);
      if (e.type === 'petPassedAway') passed = e;
    }
    if (passed) break;
  }
  assert.deepEqual(notices, [3, 1], 'must emit 3-day and 1-day farewell notices once each');
  assert.ok(passed, 'pet must pass away peacefully in classic mode');
  assert.equal(classicSim.s.pets.length, 0);
  assert.ok(passed.ageDays >= 24 && passed.ageDays <= 28);
  assert.equal(classicSim.s.memories.pet_farewell, classicSim.s.day, 'must record pet_farewell memory on peaceful passing');
  const reloaded = sanitize(data, toSave(classicSim.s));
  assert.equal(reloaded.memories.pet_farewell, classicSim.s.day, 'pet_farewell memory must survive save/load');
});

test('balance parity: empty pets[] never touches sim.s.seed across 14 days', () => {
  const sim = new Sim(data, freshState(data, undefined, 100, 'cozy'));
  assert.deepEqual(sim.s.pets, []);
  const petSeed0 = sim.s.petSeed;
  for (let m = 0; m < 14 * 1440; m += 5) sim.advance(5);
  assert.equal(sim.s.petSeed, petSeed0, 'petSeed must remain untouched when pets: []');
});


test('phase 2 catalog: 16 pet items (15 in pets + pet_trophy in rewards), all have paper-cut models and 2F support', async () => {
  const { MODELS } = await import('../src/render/furniture.js');
  assert.ok(data.catalog.groups.some(g => g.id === 'pets'), 'must have pets buy group');
  const petItems = Object.entries(data.catalog.items).filter(([, it]) => Boolean(it.petRole));
  assert.equal(petItems.length, 16, `expected 16 pet items, got ${petItems.length}`);
  assert.equal(data.catalog.items.pet_trophy.group, 'rewards', 'pet_trophy must be in rewards category');
  for (const [id, it] of petItems) {
    assert.ok(MODELS.includes(id), `missing model for ${id}`);
    assert.notEqual(it.groundOnly, true, `${id} should support 2nd floor`);
  }
});

test('phase 2 adoption channels: shelter 300 fee, stray bond >= 60 free adopt, and direct pet interactions', () => {
  const sim = new Sim(data, freshState(data, undefined, 41, 'cozy'));
  sim.s.money = 100;
  const failFee = sim.adoptPet({ species: 'dog', breed: 'corgi', fee: 300, name: 'ปุย' });
  assert.equal(failFee.ok, false, 'shelter adoption must reject when money < 300');

  sim.s.money = 500;
  const okFee = sim.adoptPet({ species: 'dog', breed: 'corgi', fee: 300, name: 'ปุย' });
  assert.equal(okFee.ok, true);
  assert.equal(sim.s.memories.pet_first, 1, 'first adoption triggers pet_first memory (+100 baht)');
  assert.equal(sim.s.money, 300); // 500 - 300 fee + 100 pet_first memory bonus

  // Stray walk-by -> greet + treat + (cooldown wait) + greet -> bond >= 60 -> free adopt
  const st = sim.spawnStray({ breed: 'calico', name: 'เจ้าส้ม' });
  assert.ok(st);
  assert.equal(sim.interactStray(0, 'adopt').ok, false, 'cannot adopt stray before bond 60');
  assert.equal(sim.interactStray(0, 'greet', { paused: true }).ok, false, 'cannot greet stray while paused');
  assert.equal(sim.interactStray(0, 'greet').ok, true);
  assert.equal(sim.interactStray(0, 'greet').ok, false, 'stray greet must enforce cooldown');
  assert.equal(sim.interactStray(0, 'treat').ok, true);
  sim.s.min += 30;
  assert.equal(sim.interactStray(0, 'greet').ok, true);
  assert.ok(sim.s.stray.bond >= 60);
  const adStray = sim.interactStray(0, 'adopt');
  assert.equal(adStray.ok, true);
  assert.equal(sim.s.stray, null);
  assert.equal(sim.s.pets.length, 2);

  // Direct interactions & happy eyes timer + ordered actions + pause/cooldown guard
  const dog = sim.s.pets[0];
  dog.needs.hygiene = 20;
  const acts = sim.petActionsFor(dog.id, 0);
  assert.equal(acts[0].available, true, 'available actions must be sorted first');
  assert.equal(acts[0].id, 'bathe', 'urgent dirty pet must prioritize bathe');
  assert.equal(sim.interactPet(0, dog.id, 'pet', { paused: true }).ok, false, 'cannot pet while paused');
  assert.equal(sim.interactPet(0, dog.id, 'pet').ok, true);
  assert.equal(sim.interactPet(0, dog.id, 'pet').ok, false, 'pet action must enforce cooldown');
  assert.ok(dog.happyMin > 0, 'petting must trigger happy eyes timer');
  assert.equal(sim.interactPet(0, dog.id, 'train', { trickId: 'sit', paused: true }).ok, false, 'cannot train while paused');
  assert.equal(sim.interactPet(0, dog.id, 'train', { trickId: 'sit' }).ok, true);
  assert.equal(sim.interactPet(0, dog.id, 'train', { trickId: 'sit' }).ok, false, 'train must enforce cooldown');
  assert.equal(dog.tricks.sit, 1);
});

test('phase 2 species gameplay & Classic neglect rescue (no Grim Reaper)', () => {
  // Classic neglect rescue after 2 starving days (Cozy never rescues)
  const classic = new Sim(data, freshState(data, undefined, 55, 'classic'));
  classic.adoptPet({ species: 'cat', breed: 'siamese', name: 'มอมแมม' });
  const cat = classic.s.pets[0];
  cat.needs.hunger = 0;
  classic.s.day++; classic.newDay();
  assert.equal(classic.s.pets.length, 1);
  cat.needs.hunger = 0;
  classic.s.day++; classic.newDay();
  const evs = classic.drain();
  assert.ok(evs.some(e => e.type === 'petRescued'), 'Classic starving pet must be rescued by Animal Rescue Center');
  assert.equal(classic.s.pets.length, 0);

  // Dog burglar guard wakes sleepers & can chase burglar away
  const guardSim = new Sim(data, freshState(data, undefined, 88, 'classic'));
  guardSim.adoptPet({ species: 'dog', breed: 'thai_ridgeback', name: 'แดง' });
  guardSim.s.pets[0].tricks.instinct = 5;
  guardSim.s.objects.push({ id: 999, type: 'pet_sign_guard', x: 2, y: 8, rot: 0, fl: 0 });
  let chased = false;
  for (let i = 0; i < 6; i++) {
    guardSim.s.npcs = [];
    guardSim.spawnBurglar();
    if (guardSim.drain().some(e => e.type === 'burglarChasedByDog')) { chased = true; break; }
  }
  assert.equal(chased, true, 'trained guard dog must be able to chase burglar away');
});

test('phase 3 v0.9.0: Sunday pet contest, 4 goals (36), 3 memories (24), 10 pet events (90), and version sync', async () => {
  const fs = await import('node:fs');
  // 1) Version sync across all 4 files
  const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
  const ver = JSON.parse(fs.readFileSync('version.json', 'utf8'));
  const html = fs.readFileSync('index.html', 'utf8');
  const mainSrc = fs.readFileSync('src/ui/main.js', 'utf8');
  assert.equal(pkg.version, '0.9.2');
  assert.equal(ver.version, '0.9.2');
  assert.match(html, /<meta name="game-version" content="0\.9\.2">/);
  assert.match(mainSrc, /const APP_VERSION = '0\.9\.2'/);

  // 2) Counts: 36 goals, 24 memories, 90 narrative events (10 pet events)
  assert.equal(data.goals.goals.length, 36);
  assert.equal(data.memories.length, 24);
  assert.equal(data.narrative.events.length, 90);
  const petEvents = data.narrative.events.filter(e => e.trigger?.phase === 'pet');
  assert.equal(petEvents.length, 10);

  // 3) Sunday Pet Contest: open only Sunday 10:00–16:00, transparent 40/25/25/10 score, champion unlocks trophy & gold collar
  const sim = new Sim(data, freshState(data, undefined, 91, 'cozy'));
  sim.s.money = 1000;
  sim.s.day = 6; sim.s.min = 720; // Saturday
  sim.adoptPet({ species: 'dog', breed: 'corgi', name: 'ถุงทอง' });
  const pet = sim.s.pets[0];
  assert.equal(sim.isPetShowOpen().open, false, 'closed on Saturday and with 0 tricks');
  assert.equal(sim.s.memories.pet_first, 6, 'adopting first pet records pet_first memory');

  pet.tricks = { sit: 5, spin: 4, instinct: 3, bond: 2 };
  pet.needs.hygiene = 96;
  pet.needs.bond = 95;
  pet.bonds[0] = 100;
  pet.traits.smart = 5;
  sim.s.day = 7; sim.s.min = 720; // Sunday 12:00
  assert.equal(sim.isPetShowOpen().open, true);
  assert.equal(sim.isRewardUnlocked(data.catalog.items.pet_trophy), false);

  const res = sim.enterPetContest(pet.id, 'champ');
  assert.equal(res.ok, true);
  assert.equal(res.won, true);
  assert.equal(res.prize, 1200);
  assert.equal(res.goldCollar, true);
  assert.equal(res.score.parts.reduce((a, p) => a + p.pts, 0), res.score.total);
  assert.equal(sim.s.petShow.goldCollar, true);
  assert.equal(sim.isRewardUnlocked(data.catalog.items.pet_trophy), true, 'winning contest unlocks pet_trophy in rewards');
  assert.equal(sim.s.memories.pet_champ, 7, 'winning contest records pet_champ memory');
  assert.equal(sim.setPetCollar(pet.id, 6).ok, true, 'can equip unlocked gold collar');
  assert.equal(pet.collar, 6);

  // Save/load round-trip preserves goldCollar + collar 6 + trophies
  const round = sanitize(data, toSave(sim.s));
  assert.equal(round.petShow.goldCollar, true);
  assert.equal(round.pets[0].collar, 6);
  assert.ok(round.petShow.trophies.length >= 1);

  // Pet event applyEffect updates petNeeds & petBond
  pet.needs.fun = 40;
  const effRes = sim.applyEffect({ petNeeds: { fun: 20 }, petBond: 5, petId: pet.id }, 0);
  assert.equal(effRes.ok, true);
  assert.equal(pet.needs.fun, 60);

  // Copy polish checks: champ closing message & compact bathe subtitle for 360px
  const { petShowModalHtml } = await import('../src/ui/pet-ui.js');
  const champHtml = petShowModalHtml(sim, data, { result: res });
  assert.match(champHtml, /ครองบัลลังก์แชมป์เมืองกระดาษแล้ว!/);
  assert.doesNotMatch(champHtml, /พร้อมล่ารางวัลรุ่นสูงสุดได้เลย/);
  const batheAct = sim.petActionsFor(pet.id, 0).find(a => a.id === 'bathe');
  assert.equal(batheAct.sub, 'ให้หอมสดชื่น');
});
