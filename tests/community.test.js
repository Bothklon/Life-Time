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
  dailyKennelPets,
  enterCommunityPetContest,
  interactParkStray,
  kennelBarkFor,
  petKennelAnimal,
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
