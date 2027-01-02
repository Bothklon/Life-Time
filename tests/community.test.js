// Unit tests for v0.9.1 Community Lots (Pet Shop, Travel Rules, Safe Home Snapshot Sync, Save v22).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../tools/load.mjs';
import { freshState, sanitize, Sim, toSave, VERSION } from '../src/logic/sim.js';
import {
  adoptKennelPet,
  buildPawParkPreset,
  buildPetShopPreset,
  buyCommunityItem,
  chatParkNeighbor,
  createCommunitySession,
  createNpcVisitSession,
  dailyKennelPets,
  enterCommunityPetContest,
  interactParkStray,
  kennelBarkFor,
  petKennelAnimal,
  stepPlazaNpcs,
  syncCommunityToHome,
  travelBlockedReason,
  travelCandidates,
  validateTravelParty,
} from '../src/logic/community.js';

const data = load();

test('v0.9.1 community: crisis blocks travel & traveler filter blocks away/child-alone', () => {
  const sim = new Sim(data, freshState(data, undefined, 55, 'cozy'));
  sim.s.people.push({ ...structuredClone(sim.s.people[0]), id: 2, name: 'น้องต้น', age: 'child', away: false, x: 3, y: 4 });
  sim.s.people[1].away = true; // working

  // Away person cannot be selected
  const cands = travelCandidates(sim);
  assert.equal(cands.people[1].allowed, false);
  assert.equal(validateTravelParty(sim, [1], []).ok, false);

  // Child alone cannot travel
  const childOnly = validateTravelParty(sim, [2], []);
  assert.equal(childOnly.ok, false);
  assert.match(childOnly.reason, /ผู้ใหญ่/);

  // Adult + child allowed
  assert.equal(validateTravelParty(sim, [0, 2], []).ok, true);

  // Crisis blocks travel: fire
  sim.s.objects[0].fire = true;
  assert.ok(travelBlockedReason(sim));
  assert.equal(validateTravelParty(sim, [0], []).ok, false);
  sim.s.objects[0].fire = false;

  // Crisis blocks travel: burglar
  sim.s.npcs.push({ id: 'npc_b', role: 'burglar', x: 5, y: 5, fl: 0 });
  assert.ok(travelBlockedReason(sim));
  sim.s.npcs = [];

  // Crisis blocks travel: warned baby
  sim.s.objects.push({ id: 999, type: 'crib', x: 2, y: 2, rot: 0, baby: { name: 'ตัวน้อย', warned: true } });
  assert.ok(travelBlockedReason(sim));
  sim.s.objects.pop();
  assert.equal(travelBlockedReason(sim), null);
});

test('v0.9.1 community: 12x12 pet shop preset, daily kennel pets (no seed mutation), and Sims 1 frozen home time', () => {
  const homeSim = new Sim(data, freshState(data, undefined, 77, 'cozy'));
  homeSim.s.money = 1200;
  homeSim.adoptPet({ species: 'dog', breed: 'corgi', name: 'ถุงทอง' });
  const seedBefore = homeSim.s.seed;
  const homeDay = homeSim.s.day;
  const homeMin = homeSim.s.min;
  const homeX = homeSim.s.people[0].x;
  const homeY = homeSim.s.people[0].y;
  const petHomeX = homeSim.s.pets[0].x;
  const petHomeY = homeSim.s.pets[0].y;

  const preset = buildPetShopPreset(data);
  assert.equal(preset.spec.cols, 12);
  assert.equal(preset.spec.rows, 12);
  assert.ok(preset.objects.some(o => o.type === 'pet_shop_counter'));
  assert.ok(preset.objects.some(o => o.type === 'pet_shop_awning'));
  assert.ok(preset.objects.some(o => o.type === 'pet_shop_fence'));
  assert.ok(preset.objects.some(o => o.type === 'pet_shop_cafe'));
  assert.ok(preset.objects.some(o => o.type === 'toilet'));

  // Daily kennel pets deterministic and never mutate sim.s.seed
  const k1 = dailyKennelPets(data, homeSim.s.petSeed, homeSim.s.day);
  const k2 = dailyKennelPets(data, homeSim.s.petSeed, homeSim.s.day);
  assert.equal(k1.length, 4);
  assert.equal(k1.filter(p => p.species === 'dog').length, 2);
  assert.equal(k1.filter(p => p.species === 'cat').length, 2);
  assert.deepEqual(k1.map(p => p.breed), k2.map(p => p.breed));
  assert.equal(homeSim.s.seed, seedBefore);

  // Enter Pet Shop session
  const res = createCommunitySession(homeSim, 'pet_shop', [0], [homeSim.s.pets[0].id]);
  assert.equal(res.ok, true);
  const session = res.session;
  assert.equal(session.sim.s.pets.length, 5); // 1 brought + 4 kennel

  // Step shop sim for 30 minutes: home time stays frozen, shop local clock advances
  const clockStart = session.sim.s._communityClock;
  session.sim.advance(30);
  assert.equal(session.sim.s.min, homeMin);
  assert.equal(session.sim.s.day, homeDay);
  assert.ok(session.sim.s._communityClock >= clockStart + 29);

  // Move person inside shop to (10, 10) — syncing to home MUST NOT overwrite home (x, y)
  session.sim.s.people[0].x = 10;
  session.sim.s.people[0].y = 10;
  session.sim.s.pets[0].x = 11;
  session.sim.s.pets[0].y = 11;
  syncCommunityToHome(session);
  assert.equal(homeSim.s.people[0].x, homeX, 'home person X must never be overwritten by shop coords');
  assert.equal(homeSim.s.people[0].y, homeY, 'home person Y must never be overwritten by shop coords');
  assert.equal(homeSim.s.pets[0].x, petHomeX, 'home pet X must never be overwritten by shop coords');
  assert.equal(homeSim.s.pets[0].y, petHomeY, 'home pet Y must never be overwritten by shop coords');
  assert.equal(homeSim.s.seed, seedBefore, 'home sim.s.seed never touched');
});

test('v0.9.1 community: shop cookies, fashion collars 7 & 8, kennel adoption, and v22 save/load safety', () => {
  const homeSim = new Sim(data, freshState(data, undefined, 88, 'cozy'));
  homeSim.adoptPet({ species: 'dog', breed: 'corgi', name: 'ถุงทอง' });
  homeSim.s.money = 1000;
  const petId = homeSim.s.pets[0].id;

  const { session } = createCommunitySession(homeSim, 'pet_shop', [0], [petId]);

  // Buy Paw Cookie (40 บ.) & Tartan Scarf (150 บ.) & Pastel Bow (150 บ.)
  const c1 = buyCommunityItem(session, 'paw_cookie');
  assert.equal(c1.ok, true);
  assert.equal(homeSim.s.petShow.premiumTreats, 1);
  assert.equal(homeSim.s.money, 960);

  const f1 = buyCommunityItem(session, 'collar_tartan');
  assert.equal(f1.ok, true);
  assert.deepEqual(homeSim.s.petShow.shopCollars, [7]);
  assert.equal(homeSim.s.money, 810);

  const f2 = buyCommunityItem(session, 'collar_bow');
  assert.equal(f2.ok, true);
  assert.deepEqual(homeSim.s.petShow.shopCollars, [7, 8]);
  assert.equal(homeSim.s.money, 660);

  // Equip collar 7 and feed Paw Cookie (2x bond, no cooldown, happy eyes)
  assert.equal(session.sim.setPetCollar(petId, 7).ok, true);
  const bondBefore = session.sim.pet(petId).bonds[0];
  const feed = session.sim.interactPet(0, petId, 'premium_treat', { paused: true });
  assert.equal(feed.ok, true);
  assert.equal(session.sim.pet(petId).bonds[0], Math.min(100, bondBefore + 10));
  assert.ok(session.sim.pet(petId).happyMin >= 60);
  syncCommunityToHome(session);
  assert.equal(homeSim.pet(petId).collar, 7);
  assert.equal(homeSim.s.petShow.premiumTreats || 0, 0);

  // Pet & adopt a kennel kitten (300 บ.)
  const kitten = session.sim.s.pets.find(p => p.kennel === 'cat');
  assert.ok(petKennelAnimal(session, kitten.id, 0).ok);
  const adopt = adoptKennelPet(session, kitten.id, 300);
  assert.equal(adopt.ok, true);
  assert.equal(homeSim.s.pets.length, 2);
  assert.equal(homeSim.s.money, 360);

  // Simulate closing browser mid-shop: save homeSim.s & reload from VERSION = 22
  assert.equal(VERSION, 22);
  const saved = toSave(homeSim.s);
  const reloaded = sanitize(data, saved);
  assert.equal(reloaded.pets.length, 2);
  assert.equal(reloaded.pets[0].collar, 7, 'tartan scarf collar survives save/reload');
  assert.deepEqual(reloaded.petShow.shopCollars, [7, 8]);
  assert.equal(reloaded.lotId, 'lot_starter', 'reload returns safely to home lot, never stuck in shop');
});

test('v0.9.1 Phase 1 fixes: awning shifted outside (y=5), restroom mint_tile, closed kennel bounds, pet_first +100, kennel cooldown', () => {
  assert.ok(data.community && data.community.kennel?.barks, 'data/community.json loaded by tools/load.mjs');

  const preset = buildPetShopPreset(data);
  const awning = preset.objects.find(o => o.type === 'pet_shop_awning');
  assert.ok(awning, 'pet_shop_awning exists');
  assert.equal(awning.x, 5);
  assert.equal(awning.y, 5, 'pet_shop_awning shifted 1 tile outside front doorway (y=5, flush with wall h,5,5)');
  assert.equal(data.catalog.items.pet_shop_awning.walkable, true);
  assert.equal(Boolean(data.catalog.items.pet_shop_awning.flat), false);
  assert.equal(preset.lot.floors['8,0'], 'mint_tile', 'shop restroom floor uses valid mint_tile');
  assert.equal(preset.lot.floors['10,2'], 'mint_tile', 'shop restroom corner uses valid mint_tile');

  // Dog & Cat pens closed on all 4 sides (20 fence pieces total)
  const fences = preset.objects.filter(o => o.type === 'pet_shop_fence');
  assert.equal(fences.length, 20);

  // Adopting FIRST pet from kennel preserves pet_first (+100 บ.) memory reward!
  const homeSim = new Sim(data, freshState(data, undefined, 91, 'cozy'));
  homeSim.s.money = 1000;
  const { session } = createCommunitySession(homeSim, 'pet_shop', [0], []);
  const puppy = session.sim.s.pets.find(p => p.kennel === 'dog');

  // Pause guard & 20-min cooldown on petKennelAnimal
  assert.equal(petKennelAnimal(session, puppy.id, 0, { paused: true }).ok, false);
  assert.equal(petKennelAnimal(session, puppy.id, 0, { paused: false }).ok, true);
  assert.equal(petKennelAnimal(session, puppy.id, 0, { paused: false }).ok, false, 'second immediate pet blocked by cooldown');
  session.sim.advance(25);
  assert.equal(petKennelAnimal(session, puppy.id, 0, { paused: false }).ok, true, 'allowed after 20+ min on _communityClock');

  // Kennel pets stay strictly inside kennelBounds after stepping
  for (const kp of session.sim.s.pets.filter(p => p.kennel)) {
    const kb = kp.kennelBounds;
    assert.ok(kp.x >= kb.x0 && kp.x <= kb.x1, `${kp.name} x within kennelBounds`);
    assert.ok(kp.y >= kb.y0 && kp.y <= kb.y1, `${kp.name} y within kennelBounds`);
  }

  // Kennel bark reads from data/community.json
  const bark = kennelBarkFor(data, puppy);
  assert.ok(bark.includes(puppy.name));

  // Adopt first pet: 1000 - 300 + 100 (pet_first) = 800
  const ad = adoptKennelPet(session, puppy.id, 300);
  assert.equal(ad.ok, true);
  assert.equal(homeSim.s.money, 800, 'pet_first +100 memory reward must be preserved');
  assert.equal(session.sim.s.money, 800);
});

test('v0.9.1 Phase 2: 14x12 Paw Park, plazaZone, +25% trick bonus, neighbor chat, park stray adoption & Live Sunday Contest', () => {
  const homeSim = new Sim(data, freshState(data, undefined, 102, 'cozy'));
  homeSim.s.day = 7; // Sunday (7 % 7 === 0)
  homeSim.s.min = 660; // 11:00 AM (within 10:00-16:00 contest window)
  homeSim.s.money = 1200;
  homeSim.adoptPet({ species: 'dog', breed: 'corgi', name: 'ข้าวต้ม' });
  const petId = homeSim.s.pets[0].id;
  homeSim.s.pets[0].tricks.sit = 3;
  homeSim.s.pets[0].needs.hygiene = 95;
  homeSim.s.pets[0].needs.bond = 90;
  homeSim.s.pets[0].bonds[0] = 90;
  const seedBefore = homeSim.s.seed;

  // Normal park preset vs Sunday stage preset
  const normalPark = buildPawParkPreset(data, { sundayStage: false });
  assert.equal(normalPark.spec.cols, 14);
  assert.equal(normalPark.spec.rows, 12);
  assert.ok(normalPark.plazaZone && normalPark.plazaZone.w === 4);
  assert.equal(normalPark.lot.floors['11,1'], 'mint_tile', 'park restroom tiled');
  assert.ok(normalPark.objects.some(o => o.type === 'park_fountain'));
  assert.ok(normalPark.objects.some(o => o.type === 'park_vending'));
  assert.ok(normalPark.objects.some(o => o.type === 'park_water_bowl'));
  assert.equal(normalPark.objects.some(o => o.type === 'park_contest_stage'), false);

  // Enter Paw Park on Sunday 11:00 -> live contest stage erected in plazaZone!
  const res = createCommunitySession(homeSim, 'paw_park', [0], [petId]);
  assert.equal(res.ok, true);
  const session = res.session;
  assert.equal(session.sundayStage, true);
  assert.ok(session.sim.s.objects.some(o => o.type === 'park_contest_stage'));
  assert.ok(session.sim.s.guests.length >= 3 && session.sim.s.guests.length <= 4, '3-4 park neighbors');
  assert.ok(session.sim.s.pets.some(p => p.parkPet), 'at least 1 neighbor pet');
  assert.ok(session.sim.s.stray, 'park stray spawned when household has < 2 pets');
  assert.equal(homeSim.s.seed, seedBefore, 'homeSim.s.seed untouched');

  // +25% trick training bonus in Paw Park (shorter cooldown 22 min instead of 30)
  const tr = session.sim.interactPet(0, petId, 'train', { trickId: 'spin' });
  assert.equal(tr.ok, true);
  assert.equal(tr.parkBonus, true);
  assert.match(tr.msg, /\+25%/);

  // Neighbor chat (pause guard + cooldown)
  const nb = session.sim.s.guests[0];
  assert.equal(chatParkNeighbor(session, nb.id, 0, { paused: true }).ok, false);
  const ch = chatParkNeighbor(session, nb.id, 0, { paused: false });
  assert.equal(ch.ok, true);
  assert.equal(chatParkNeighbor(session, nb.id, 0, { paused: false }).ok, false, 'neighbor chat cooldown');

  // Live Sunday Contest from Paw Park (cheer bubbles interpolate {petName})
  const contest = enterCommunityPetContest(session, petId, 'rookie');
  assert.equal(contest.ok, true);
  assert.equal(contest.won, true);
  assert.equal(contest.livePark, true);
  assert.ok(contest.cheerBubbles.length >= 3);
  assert.ok(contest.cheerBubbles.every(b => !b.text.includes('{petName}')), 'cheer bubbles replace {petName}');
  assert.ok(homeSim.s.petShow.trophies.length >= 1);

  // Park stray greet & free adoption at bond >= 60
  session.sim.s.stray.bond = 60;
  const adoptStray = interactParkStray(session, 0, 'adopt');
  assert.equal(adoptStray.ok, true);
  assert.equal(homeSim.s.pets.length, 2);
  assert.equal(session.sim.s.stray, null);
});

test('v0.9.1 stray banner uses "ในสวน" in paw_park (not "หน้าบ้าน")', async () => {
  const { readFileSync } = await import('node:fs');
  const mainSrc = readFileSync(new URL('../src/ui/main.js', import.meta.url), 'utf8');
  assert.match(mainSrc, /communitySession\?\.lotId === 'paw_park' \? 'ในสวน' : 'หน้าบ้าน'/);
  assert.ok(data.community?.park?.strayPark?.banner?.includes('ในสวน'));
});

test('v0.9.2 Phase 1: Paw Town multi-town lots, cross-town move, legacy save & petShow schema', async () => {
  const { sanitize, toSave, VERSION } = await import('../src/logic/sim.js');
  const { sanitizePetShow, serializePetShow, LIMITED_ITEM_IDS } = await import('../src/logic/pets.js');
  const { communityLots } = await import('../src/logic/community.js');
  const { townBgSvg, communityPinSvg } = await import('../src/ui/map-art.js');
  const { townTabsHtml } = await import('../src/ui/community-ui.js');

  assert.equal(VERSION, 22, 'save schema version stays 22');

  // 4 Paw Town residential lots with paw_town theme + exact prices/sizes
  const pawHomes = (data.home.neighborhood || []).filter(l => l.town === 'paw');
  assert.equal(pawHomes.length, 4, '4 residential lots in Paw Town');
  assert.deepEqual(
    pawHomes.map(l => [l.id, l.cols, l.rows, l.price, l.theme]),
    [
      ['lot_paw_garden', 10, 10, 8500, 'paw_town'],
      ['lot_paw_meadow', 12, 11, 11500, 'paw_town'],
      ['lot_paw_lane', 12, 11, 17500, 'paw_town'],
      ['lot_paw_manor', 14, 12, 36000, 'paw_town'],
    ],
  );

  // 3 community lots on Paw Town map (all 3 open in Phase 2)
  const comm = communityLots(data).filter(c => c.town === 'paw');
  assert.equal(comm.length, 3, '3 community lots in Paw Town');
  assert.equal(comm.find(c => c.id === 'pet_shop')?.open, true);
  assert.equal(comm.find(c => c.id === 'paw_park')?.open, true);
  assert.equal(comm.find(c => c.id === 'paw_plaza')?.open, true);

  // Legacy save without townId defaults to "paper" and preserves VERSION = 22
  const legacySim = new Sim(data, freshState(data, undefined, 21));
  const rawLegacy = toSave(legacySim.s);
  delete rawLegacy.townId;
  const restored = sanitize(data, rawLegacy);
  assert.equal(restored.townId, 'paper');

  // Cross-town move: Paper Town -> Paw Town (empty lot, ready-built garden, manor) -> back to Paper Town
  const sim = new Sim(data, freshState(data, undefined, 22));
  const seedBefore = sim.s.seed;
  sim.s.money = 50000;
  const r1 = sim.moveToLot('lot_paw_garden');
  assert.equal(r1.ok, true);
  assert.equal(sim.s.townId, 'paw');
  assert.equal(sim.lotSpec().theme, 'paw_town');
  assert.ok(sim.s.objects.length > 0, 'paw_garden is pre-furnished');

  const r2 = sim.moveToLot('lot_paw_meadow');
  assert.equal(r2.ok, true);
  assert.equal(sim.s.townId, 'paw');
  assert.equal(sim.s.objects.length, 0, 'paw_meadow is empty lot');

  const r3 = sim.moveToLot('lot_paw_manor');
  assert.equal(r3.ok, true);
  assert.equal(sim.s.townId, 'paw');
  assert.ok(sim.s.lot.pool.length > 0, 'paw_manor includes pool');

  const savedPaw = toSave(sim.s);
  assert.equal(savedPaw.townId, 'paw');
  assert.equal(sanitize(data, savedPaw).townId, 'paw');

  const rBack = sim.moveToLot('lot_starter');
  assert.equal(rBack.ok, true);
  assert.equal(sim.s.townId, 'paper');
  assert.equal(sim.s.seed, seedBefore, 'moving across towns does not consume homeSim.s.seed');

  // petShow Phase 2 forward-compatible schema (busk/booth quotas + limitedItems)
  const ps = sanitizePetShow({
    lastWeek: 2,
    trophies: ['แชมป์'],
    buskDay: 5,
    buskCount: 3,
    boothDay: 5,
    boothCount: 2,
    limitedItems: ['paw_rug', 'paw_lamp', 'paw_rug', 'invalid_item'],
  });
  assert.deepEqual(ps.limitedItems, ['paw_rug', 'paw_lamp']);
  assert.equal(ps.buskCount, 3);
  assert.equal(ps.boothCount, 2);
  assert.equal(LIMITED_ITEM_IDS.length, 4);
  assert.deepEqual(serializePetShow(ps).limitedItems, ['paw_rug', 'paw_lamp']);

  // SVG & UI helpers render cleanly
  assert.match(townBgSvg('paw'), /#d9a082/);
  assert.match(communityPinSvg({ id: 'paw_plaza' }), /<svg/);
  assert.match(townTabsHtml('paw', data), /บ้านกระดาษ/);
  assert.match(townTabsHtml('paw', data), /เมืองอุ้งเท้า/);
});

test('v0.9.2 Phase 2: Paw Market Plaza 14x14, paw_town community themes, NPC AI, 4 activities & anti-exploit caps', async () => {
  const {
    buildPetShopPreset,
    buildPawParkPreset,
    buildPawPlazaPreset,
    buyPlazaFood,
    chatPlazaNeighbor,
    performPlazaBusking,
    playLuckyBooth,
    stagePlazaPhoto,
    stepPlazaNpcs,
  } = await import('../src/logic/community.js');
  const { PET_MODELS } = await import('../src/render/pet-furniture.js');

  // 1) All 3 Paw Town community lots use theme: "paw_town"
  assert.equal(buildPetShopPreset(data).spec.theme, 'paw_town');
  assert.equal(buildPawParkPreset(data).spec.theme, 'paw_town');
  const plazaPreset = buildPawPlazaPreset(data);
  assert.equal(plazaPreset.spec.theme, 'paw_town');
  assert.equal(plazaPreset.spec.cols, 14);
  assert.equal(plazaPreset.spec.rows, 14);

  // 2) All 4 plaza stalls support 4-way forRot(0..3) and all 4 limited items have paper-cut models
  for (const id of ['market_busk_mat', 'market_food_stall', 'market_lucky_booth', 'market_photo_arch']) {
    const m = PET_MODELS[id]();
    assert.equal(typeof m.forRot, 'function', `${id} supports 4-way forRot`);
    for (let r = 0; r < 4; r++) assert.ok(m.forRot(r).parts.length > 0);
  }
  for (const id of ['paw_rug', 'paw_statue', 'paw_lamp', 'paw_cushion']) {
    assert.equal(typeof PET_MODELS[id], 'function', `${id} has paper-cut model`);
    assert.equal(data.catalog.items[id].price, 0, `${id} resell/price is 0`);
    assert.equal(data.catalog.items[id].limitedId, id);
  }

  // 3) Create Paw Plaza session with 1 person + 1 trained pet (Lv.2 tricks)
  const homeSim = new Sim(data, freshState(data, undefined, 41));
  homeSim.s.money = 2000;
  const adopted = homeSim.adoptPet({ species: 'dog', breed: 'corgi', coat: 1, collar: 0, name: 'ปังปอนด์', fee: 0 });
  assert.equal(adopted.ok, true);
  homeSim.s.pets[0].tricks = { sit: 1, spin: 1, instinct: 0, bond: 0 };
  const seedBefore = homeSim.s.seed;

  const res = createCommunitySession(homeSim, 'paw_plaza', [0], [adopted.pet.id]);
  assert.equal(res.ok, true);
  const session = res.session;
  assert.ok(session.sim.s.guests.length >= 1 && session.sim.s.guests.length <= 5, 'NPC cap <= 5');
  const plazaPets = session.sim.s.pets.filter(p => p.plazaPet);
  assert.ok(plazaPets.length >= 1 && plazaPets.length <= 2, 'neighbor pets 1-2');

  // Step lightweight NPC routine AI without touching homeSim.s.seed
  stepPlazaNpcs(session, 10);
  assert.equal(homeSim.s.seed, seedBefore, 'NPC AI never touches homeSim.s.seed');

  // NPC chat guard (paused blocked + cooldown)
  const g0 = session.sim.s.guests[0];
  assert.equal(chatPlazaNeighbor(session, g0.id, 0, { paused: true }).ok, false);
  assert.equal(chatPlazaNeighbor(session, g0.id, 0, { paused: false }).ok, true);
  assert.equal(chatPlazaNeighbor(session, g0.id, 0, { paused: false }).ok, false, 'NPC chat cooldown');

  // 4) Pet Busking: pause guard + 35m cooldown + max 3 rounds/day cap (~<=300 baht/day)
  assert.equal(performPlazaBusking(session, 0, adopted.pet.id, { paused: true }).ok, false);
  let totalTips = 0;
  for (let round = 1; round <= 3; round++) {
    const b = performPlazaBusking(session, 0, adopted.pet.id, { paused: false });
    assert.equal(b.ok, true, `busking round ${round}`);
    totalTips += b.tip;
    assert.ok(b.cheerBubbles.length >= 1);
    if (round < 3) {
      assert.equal(performPlazaBusking(session, 0, adopted.pet.id, { paused: false }).ok, false, 'busk cooldown active');
      session.sim.s._communityClock += 40;
    }
  }
  assert.ok(totalTips <= 300, `3-round busking tips ${totalTips} <= 300`);
  session.sim.s._communityClock += 40;
  assert.equal(performPlazaBusking(session, 0, adopted.pet.id, { paused: false }).ok, false, '4th busking round blocked by daily cap');

  // 5) Food Stall: 20-30 baht purchase deducts money & boosts hunger
  const moneyBeforeFood = session.sim.s.money;
  const fd = buyPlazaFood(session, 0, 'plaza_set');
  assert.equal(fd.ok, true);
  assert.equal(session.sim.s.money, moneyBeforeFood - 30);

  // 6) Lucky Star Booth: 50 baht, max 2/day, 4 unique limited items then cookies
  assert.equal(homeSim.isRewardUnlocked(data.catalog.items.paw_rug), false, 'limited item locked before draw');
  const wonIds = [];
  for (let day = 1; day <= 3; day++) {
    homeSim.s.day = day;
    session.sim.s.day = day;
    for (let draw = 1; draw <= 2; draw++) {
      const r = playLuckyBooth(session, 0);
      assert.equal(r.ok, true, `day ${day} draw ${draw}`);
      if (r.reward.kind === 'limited') wonIds.push(r.reward.itemId);
    }
    assert.equal(playLuckyBooth(session, 0).ok, false, `day ${day} 3rd draw blocked`);
  }
  assert.equal(wonIds.length, 4, 'all 4 unique limited items won across 4 draws');
  assert.equal(new Set(wonIds).size, 4, 'no duplicate limited items');
  assert.equal(homeSim.s.petShow.limitedItems.length, 4);
  assert.ok(homeSim.s.petShow.premiumTreats >= 4, '5th & 6th draws granted paw cookies');
  assert.equal(homeSim.isRewardUnlocked(data.catalog.items.paw_rug), true, 'limited item unlocked after draw');

  // 7) Photo Arch: arranges family + pet and returns auto caption + lotName
  const ph = stagePlazaPhoto(session);
  assert.equal(ph.ok, true);
  assert.equal(ph.lotName, 'ลานตลาดนัดอุ้งเท้า');
  assert.ok(ph.caption.length > 0);
  assert.equal(homeSim.s.seed, seedBefore, 'all plaza activities preserve homeSim.s.seed');
});

test('v0.9.3: community NPCs support full social options and sync neighbor bond back home', () => {
  const homeSim = new Sim(data, freshState(data, undefined, 88, 'cozy'));
  const { ok, session } = createCommunitySession(homeSim, 'paw_plaza', [0], []);
  assert.equal(ok, true);
  const g0 = session.sim.s.guests[0];
  assert.ok(g0.id.startsWith('v'), 'community guest id must satisfy isGuestId');
  assert.ok(session.sim.person(g0.id), 'sim.person resolves community guest');

  const opts = session.sim.options(session.sim.person(0), { person: g0.id });
  const ids = opts.map(x => x.id);
  assert.ok(ids.includes('chat'), 'chat available on community NPC');
  assert.ok(ids.includes('joke'), 'joke available on community NPC');
  assert.ok(ids.includes('flirt'), 'flirt available on community NPC');
  assert.equal(ids.includes('ask_leave'), false, 'home-only ask_leave hidden in community lot');
  assert.equal(ids.includes('invite_stay'), false, 'home-only invite_stay hidden in community lot');

  const bondBefore = homeSim.s.neighbors?.[g0.vid]?.bond ?? 0;
  const q = session.sim.order(0, 'chat', { person: g0.id });
  assert.equal(q.ok, true, 'can order full social chat with community NPC');
  session.sim.advance(60);
  syncCommunityToHome(session);
  const bondAfter = homeSim.s.neighbors?.[g0.vid]?.bond ?? 0;
  assert.ok(bondAfter > bondBefore, `neighbor bond synced back home (${bondBefore} -> ${bondAfter})`);
});

test('v0.9.3: createNpcVisitSession loads NPC house with resident hosts and preserves home state', () => {
  const homeSim = new Sim(data, freshState(data, undefined, 91, 'cozy'));
  const homeLotBefore = homeSim.s.lotId;
  const homeXBefore = homeSim.s.people[0].x;
  const seedBefore = homeSim.s.seed;

  const { ok, session } = createNpcVisitSession(homeSim, 'lot_npc_couple', [0], []);
  assert.equal(ok, true);
  assert.equal(session.isNpcVisit, true);
  assert.equal(session.npcLotId, 'lot_npc_couple');
  assert.ok(session.sim.s.objects.length > 0, 'NPC house has real furniture');
  assert.ok(session.sim.s.guests.length > 0, 'resident NPC hosts spawned');
  assert.ok(session.sim.s.guests.every(g => g.hostNpc && g.id.startsWith('v_host_')));

  const host = session.sim.s.guests[0];
  const opts = session.sim.options(session.sim.person(0), { person: host.id });
  assert.ok(opts.some(x => x.id === 'chat' && !x.blocked), 'can chat with NPC host');

  const bondBefore = homeSim.s.neighbors?.[host.vid]?.bond ?? 0;
  assert.equal(session.sim.order(0, 'chat', { person: host.id }).ok, true);
  session.sim.advance(60);
  syncCommunityToHome(session);
  assert.ok((homeSim.s.neighbors?.[host.vid]?.bond ?? 0) > bondBefore, 'host bond synced back home');
  assert.equal(homeSim.s.lotId, homeLotBefore, 'home lot untouched');
  assert.equal(homeSim.s.people[0].x, homeXBefore, 'home coordinates untouched');
  assert.equal(homeSim.s.seed, seedBefore, 'home seed untouched');
});

test('QA bugfixes: park/plaza NPCs spawn visible (fade=1), propose blocked, leaving cleaned up, and plaza AI conflict-free', () => {
  const homeSim = new Sim(data, freshState(data, undefined, 105, 'cozy'));
  // 1) Park & plaza guests spawn with fade=1 and stay visible after stepping
  for (const lotId of ['paw_park', 'paw_plaza']) {
    const { ok, session } = createCommunitySession(homeSim, lotId, [0], []);
    assert.equal(ok, true);
    assert.ok(session.sim.s.guests.length > 0, `${lotId} has guests`);
    assert.ok(session.sim.s.guests.every(g => g.fade === 1), `${lotId} guests start with fade=1`);
    session.sim.advance(60);
    assert.ok(session.sim.s.guests.every(g => g.fade === 1), `${lotId} guests stay visible after 60m`);

    // 2) Propose blocked even at max bond in community lots
    const adult = session.sim.s.guests.find(g => g.age !== 'child');
    assert.ok(adult, `${lotId} has adult guest`);
    session.sim.s.neighbors[adult.vid] = { bond: 100, met: true, tags: [] };
    const why = session.sim.blocked(session.sim.person(0), 'propose', null, adult.id);
    assert.ok(why, `${lotId} blocks propose`);
    assert.equal(session.sim.order(0, 'propose', { person: adult.id }).ok, false);
  }

  // 2b) Propose blocked in NPC house visits too, and fighting host does not eject host from own home
  const visit = createNpcVisitSession(homeSim, 'lot_npc_couple', [0], []);
  assert.equal(visit.ok, true);
  const host = visit.session.sim.s.guests[0];
  visit.session.sim.s.neighbors[host.vid] = { bond: 100, met: true, tags: [] };
  assert.ok(visit.session.sim.blocked(visit.session.sim.person(0), 'propose', null, host.id), 'NPC visit blocks propose');
  // Fight host -> host stays in own house (leaving stays false)
  visit.session.sim.s.neighbors[host.vid].bond = -50;
  assert.equal(visit.session.sim.order(0, 'fight', { person: host.id }).ok, true);
  visit.session.sim.advance(40);
  assert.equal(host.leaving, false, 'host does not storm out of own house');
  assert.ok(visit.session.sim.s.guests.some(g => g.id === host.id), 'host remains in own house');

  // 4) Non-host guest in paw_park who storms out after fight is blocked while leaving and removed cleanly
  const park = createCommunitySession(homeSim, 'paw_park', [0], []);
  const pg = park.session.sim.s.guests.find(g => g.age !== 'child');
  assert.ok(pg);
  park.session.sim.s.neighbors[pg.vid] = { bond: -60, met: true, tags: [] };
  assert.equal(park.session.sim.order(0, 'fight', { person: pg.id }).ok, true);
  park.session.sim.advance(30);
  assert.equal(pg.leaving, true, 'park guest starts leaving after fight');
  assert.ok(park.session.sim.blocked(park.session.sim.person(0), 'chat', null, pg.id), 'leaving park guest cannot be ordered');
  park.session.sim.advance(160);
  assert.equal(park.session.sim.s.guests.some(g => g.id === pg.id), false, 'leaving park guest is cleanly removed');

  // 5) Plaza AI does not conflict with sim.step()
  const plaza = createCommunitySession(homeSim, 'paw_plaza', [0], []);
  for (let i = 0; i < 60; i++) {
    plaza.session.sim.advance(1);
    stepPlazaNpcs(plaza.session, 1);
    for (const g of plaza.session.sim.s.guests) {
      assert.equal(g.cur, null, 'sim.step must not assign conflicting cur.path to plazaNeighbor');
    }
  }
});
