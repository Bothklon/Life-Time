import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../tools/load.mjs';
import { Sim, exportSaveData, freshState, parseImportSave, sanitize, toSave } from '../src/logic/sim.js';
import { pleadOdds } from '../src/logic/callers.js';
import * as G from '../src/logic/goals.js';
const data = load(), all = data.goals.goals, lots = data.home.neighborhood, byId = id => all.find(d => d.id === id);
const make = (preset = 'cozy', meta = {}, people = undefined) => new Sim(data, freshState(data, people, 5, preset, meta));
const of = (s, type) => s.drain().filter(e => e.type === type);
const again = s => new Sim(data, sanitize(data, JSON.parse(JSON.stringify(toSave(s.s)))));
const pass = s => { s.s.day++; s.emit('day', { day: s.s.day }); G.evaluate(s); }; // a night without living through it
const old = s => { const raw = JSON.parse(JSON.stringify(toSave(s.s))); delete raw.goals; raw.v = raw.version = 17; return raw; };

test('goal data: 36 goals, valid rewards, categories, first steps and rising tiers', () => {
  assert.equal(all.length, 36); assert.equal(new Set(all.map(d => d.id)).size, 36);
  for (const d of all) { assert.ok(['work', 'home', 'folk', 'skill', 'legend'].includes(d.cat), d.id); assert.ok(d.pts > 0 && d.need > 0 && d.title && d.hint, d.id); assert.ok(d.cash > 0 || d.prize?.name || d.stages, d.id); }
  for (const p of ['empty', 'built']) { const o = data.goals.onboarding[p]; assert.equal(o.steps.length, 5); assert.ok(o.opensAfter <= 5); }
  data.goals.tiers.slice(2).forEach((t, i) => assert.ok(t.pts > (data.goals.tiers[i + 1].pts || 0)));
  const s = make(); for (const d of all) { const p = G.progress(s, d); assert.ok(p.need > 0 && p.parts.length, `${d.id} shows how far it is`); assert.ok(Number.isFinite(p.have)); }
});
test('every lot starts at tier 1 with nothing done, also after one night', () => {
  for (const l of lots.filter(l => (l.price || 0) <= 20000 && !l.npcFamily)) for (const preset of ['cozy', 'classic']) {
    const s = make(preset, { lotId: l.id }); G.evaluate(s); assert.equal(s.s.goals.tier, 1, l.id); assert.deepEqual(Object.keys(s.s.goals.done), [], l.id);
    pass(s); pass(s); assert.equal(s.s.goals.tier, 1, l.id); assert.deepEqual(Object.keys(s.s.goals.done), [], `${l.id} gives no goal for free`);
  }
});
test('buying and selling on the same day unlocks nothing; keeping it does', () => {
  const s = make(); s.s.money = 200000; s.s.goals.first.skipped = true;
  const ids = []; for (const t of ['hottub', 'piano', 'pool_table', 'tv_home']) { let r = null; for (let y = 0; y < s.grid.rows && !r?.ok; y++) for (let x = 0; x < s.grid.cols && !r?.ok; x++) if (s.fits(t, x, y, 0).ok) r = s.buy(t, x, y, 0); if (r?.ok) ids.push(s.s.objects.at(-1).id); }
  assert.ok(ids.length >= 3, 'luxury fits'); assert.ok(s.s.objects.at(-1).own); G.evaluate(s); assert.deepEqual(Object.keys(s.s.goals.done), []);
  const t = again(s); for (const id of ids) t.sell(id); pass(t); pass(t); pass(t); assert.equal(t.s.goals.done.hom_luxury_trio, undefined);
  pass(s); pass(s); assert.ok(!s.s.goals.done.hom_luxury_trio); pass(s); assert.ok(s.s.goals.done.hom_luxury_trio, 'three days in a row');
});
test('room goal needs one night, own furniture and does not depend on the hour', () => {
  const s = make(), d = { ...byId('hom_room_score'), need: 1 }; s.s.goals.hold.room = 0;
  assert.equal(G.progress(s, d).ok, false); for (const o of s.s.objects) o.own = true;
  const p = G.progress(s, d); assert.equal(p.base, true); assert.equal(p.ok, false, 'not on the same day');
  s.s.goals.hold.room = 1; s.s.day = 2; assert.equal(G.progress(s, d).ok, true);
  s.s.min = 720; const noon = G.progress(s, byId('hom_room_score')).have; s.s.min = 1380; assert.equal(G.progress(s, byId('hom_room_score')).have, noon);
  s.s.objects.forEach(o => { o.own = false; }); G.evaluate(s); assert.equal(s.s.goals.hold.room, 0, 'selling it starts over');
});
test('save and load keep progress, waiting rewards and claims; a reward is paid once', () => {
  let s = make(); G.skipFirst(s); s.person(0).skills.cook = 5; G.evaluate(s); assert.deepEqual(G.waiting(s).map(d => d.id), ['skl_any_5']); s.s.goals.n.income = 1234;
  s = again(s); assert.deepEqual(G.waiting(s).map(d => d.id), ['skl_any_5']); assert.equal(s.s.goals.n.income, 1234);
  const m = s.s.money; assert.ok(G.claim(s, 'skl_any_5').ok); assert.equal(s.s.money, m + 250); assert.equal(G.claim(s, 'skl_any_5').ok, false);
  s = again(s); assert.equal(G.claim(s, 'skl_any_5').ok, false); assert.equal(s.s.money, m + 250); assert.equal(G.claim(s, 'car_max_tier').ok, false, 'not done yet'); assert.equal(G.claim(s, 'nope').ok, false);
  assert.equal(s.s.goals.n.income, 1234, 'a goal reward is not income');
});
test('an old save is looked back once, without first steps', () => {
  const s = make(); s.s.day = 40; s.person(0).skills.cook = 10; const raw = old(s), t = new Sim(data, sanitize(data, raw)), ev = of(t, 'goalsRetro');
  assert.equal(ev.length, 1); assert.equal(ev[0].n, G.waiting(t).length); assert.ok(ev[0].n >= 2); assert.equal(G.first(t), null); assert.ok(G.isOpen(t));
  const u = again(t); G.evaluate(u); assert.equal(of(u, 'goalsRetro').length, 0); assert.equal(G.waiting(u).length, ev[0].n);
});
test('broken goal data is repaired', () => {
  for (const junk of [5, [], { n: 7, done: { skl_any_5: 'x', bad: 3 }, claimed: { car_max_tier: 1 }, tier: 99, pin: 'bad', acts: 'no', first: { path: 'x', step: -4 } }]) {
    const g = G.sanitizeGoals(data, junk); assert.ok(g.tier >= 1 && g.tier <= 6); assert.deepEqual(g.claimed, {}); assert.equal(g.pin, null); assert.equal(g.first.step, 0); assert.ok(!('bad' in g.done));
  }
});
test('families of 1 and 4, cozy and classic: no goal is silently blocked', () => {
  const one = data.people.start.slice(0, 1), base = data.people.start[0], four = [0, 1, 2, 3].map(i => ({ ...base, name: `คน${i}` }));
  for (const people of [one, four]) for (const preset of ['cozy', 'classic']) {
    const s = make(preset, {}, people); assert.equal(s.s.people.length, people.length);
    const off = all.filter(d => !G.playable(s, d)); assert.deepEqual(off.map(d => d.id), preset === 'cozy' ? all.filter(d => d.classic).map(d => d.id) : []);
    for (const v of G.views(s)) assert.equal(v.off, v.classic && preset === 'cozy', v.id);
    if (people.length === 4) { s.s.bond = 80; for (const p of s.s.people) p.skills.wit = 8; for (const id of ['soc_married', 'soc_raise_child', 'soc_grade_a']) assert.ok(G.progress(s, byId(id)).ok, `${id} has another way in a full house`); }
    else { s.s.bond = 80; assert.equal(G.progress(s, byId('soc_married')).ok, false, 'one person can still marry'); }
  }
  assert.ok(data.goals.tiers.at(-1).pts <= all.filter(d => !d.classic).reduce((a, d) => a + d.pts, 0), 'cozy can reach the top');
});
test('first steps: built path pays each step once and opens the book after four', () => {
  const s = make(); assert.equal(G.first(s).now, 0); assert.equal(G.bar(s).id, 'first'); assert.equal(G.waiting(s).length, 0); const m = s.s.money;
  s.emit('done', { pid: 0, action: 'snack' }); G.evaluate(s); assert.equal(s.s.goals.first.step, 1); assert.equal(s.s.money, m + 100);
  s.s.stats.worked = 1; s.s.stats.visits = 1; s.s.stats.bought = 1; s.drain(); G.evaluate(s); assert.equal(s.s.goals.first.step, 4); assert.ok(G.isOpen(s)); assert.equal(s.s.money, m + 450);
  assert.equal(of(s, 'goalsOpen').length, 1); assert.equal(G.first(s).now, 4, 'the bill step stays in the book'); assert.notEqual(G.bar(s).id, 'first');
  s.emit('billPaid', {}); G.evaluate(s); assert.equal(G.first(s), null); G.evaluate(s); assert.equal(s.s.money, m + 600);
});
test('first steps: empty lot asks for a room first, and skipping opens everything at once', () => {
  const s = make('cozy', { lotId: 'lot_empty' }); G.evaluate(s); assert.equal(s.s.goals.first.path, 'empty'); assert.equal(G.first(s).steps[0].id, 'room'); assert.equal(G.isOpen(s), false);
  for (const w of ['h:2,2', 'h:3,2', 'h:2,4', 'h:3,4', 'v:2,2', 'v:2,3', 'v:4,2', 'v:4,3']) s.s.lot.walls.push(w); s.s.lot.openings['h:2,4'] = 'door'; s.settle(); G.evaluate(s); assert.equal(s.s.goals.first.step, 1, 'a closed room with a door');
  const m = s.s.money; assert.ok(G.skipFirst(s).opened); assert.ok(G.isOpen(s)); assert.equal(s.s.money, m, 'skipping is free and pays nothing'); assert.equal(G.first(s), null);
});
test('pin, hide and show again; the bar moves on after a claim', () => {
  const s = make(); G.skipFirst(s); assert.ok(G.bar(s)); G.pin(s, 'skl_any_5'); assert.equal(G.bar(s).id, 'skl_any_5'); G.hide(s); assert.equal(G.bar(s), null);
  G.pin(s, 'skl_any_5'); assert.equal(G.bar(s).id, 'skl_any_5'); G.pin(s, 'skl_any_5'); assert.equal(G.bar(s), null, 'second tap takes the pin off'); G.pin(s, 'skl_any_5');
  s.person(0).skills.cook = 5; G.evaluate(s); assert.equal(G.bar(s).state, 'ready'); G.claim(s, 'skl_any_5'); assert.notEqual(G.bar(s).id, 'skl_any_5'); assert.ok(G.bar(s));
});
test('tier rises with prestige and wealth and never drops', () => {
  const s = make(); for (const d of all.slice(0, 12)) s.s.goals.done[d.id] = 1; s.s.money = 60000; G.evaluate(s); const t = s.s.goals.tier; assert.ok(t >= 3); assert.equal(of(s, 'tierUp').length, 1);
  s.s.money = 0; s.s.objects.length = 0; s.settle(); G.evaluate(s); assert.equal(s.s.goals.tier, t); assert.equal(again(s).s.goals.tier, t);
});
test('a love rival who catches the flirt makes it not count', () => {
  const s = make(); s.s.bond = 80; s.emit('jealousy', {}); s.emit('done', { pid: 0, action: 'flirt' }); assert.equal(s.s.goals.n.flirts, 0); s.emit('done', { pid: 0, action: 'flirt' }); assert.equal(s.s.goals.n.flirts, 1);
});
test('looking at all goals takes under 1 ms', () => {
  const s = make('classic', { lotId: 'lot_starter' }); G.skipFirst(s); for (let i = 0; i < 200; i++) G.evaluate(s);
  const t = []; for (let i = 0; i < 300; i++) { const a = performance.now(); G.evaluate(s); t.push(performance.now() - a); } t.sort((a, b) => a - b); console.log(`evaluate median ${t[150].toFixed(3)} ms, p95 ${t[285].toFixed(3)} ms`); assert.ok(t[150] < 1, `${t[150]} ms`);
});
test('stage 2 rewards: locked before claim, free first piece, zero-sell anti-exploit, bonuses and survive move', () => {
  const s = make(); G.skipFirst(s);
  const spot = type => { for (let y = 0; y < s.grid.rows; y++) for (let x = 0; x < s.grid.cols; x++) if (s.canPlace(type, x, y, 0).ok) return [x, y]; return null; };
  // Locked reward cannot be bought before claiming
  const p0 = spot('career_trophy_case'); assert.ok(p0);
  assert.equal(s.buy('career_trophy_case', p0[0], p0[1], 0).ok, false);
  // Claim car_max_tier -> first copy is free, selling gives 0 (anti-exploit), and free copy returns after sell/move
  s.s.goals.done.car_max_tier = 1; assert.ok(G.claim(s, 'car_max_tier').ok);
  assert.equal(s.isFreeReward('career_trophy_case'), true);
  const m0 = s.s.money, r1 = s.buy('career_trophy_case', p0[0], p0[1], 0);
  assert.equal(r1.ok, true); assert.equal(r1.free, true); assert.equal(s.s.money, m0);
  assert.equal(s.isFreeReward('career_trophy_case'), false);
  const obj1 = s.obj(r1.id); assert.equal(s.sellPrice(obj1), 0);
  // Trophy case boosts work performance gain by +12%
  s.person(0).job = { id: 'military', level: 1, xp: 0, from: 1, streak: 0, top: 0, hopAt: 0 };
  s.addPerformance(s.person(0), 25);
  assert.equal(s.person(0).job.xp, 28);
  // Selling free piece gives 0 cash and restores free placement right (never lost on move/bulldoze)
  assert.equal(s.sell(r1.id), 0);
  assert.equal(s.isFreeReward('career_trophy_case'), true);
  // Fate hourglass boosts grim plead odds by +35% total
  const baseOdds = pleadOdds(s);
  s.s.goals.done.chs_beat_reaper = 1; G.claim(s, 'chs_beat_reaper');
  const hp = spot('fate_hourglass'); assert.ok(hp);
  assert.ok(s.buy('fate_hourglass', hp[0], hp[1], 0).ok);
  assert.ok(pleadOdds(s) >= Math.min(0.95, baseOdds + 0.34));
  // Dessert cart starts with 6 servings and disco ball toggles on/off
  s.s.goals.done.soc_popular_6 = 1; G.claim(s, 'soc_popular_6');
  s.s.goals.done.soc_party_hit = 1; G.claim(s, 'soc_party_hit');
  const dp = spot('dessert_cart'), bp = spot('paper_disco_ball'); assert.ok(dp && bp);
  const dc = s.buy('dessert_cart', dp[0], dp[1], 0), db = s.buy('paper_disco_ball', bp[0], bp[1], 0);
  assert.equal(s.obj(dc.id).servings, 6);
  assert.ok(s.order(0, 'toggle_disco', { obj: db.id }).ok);
  assert.equal(s.obj(db.id).on, true);
  // Reward wallpapers and clothes respect goal locks
  assert.equal(s.ownsCloth('hat', data.people.looks.hat.indexOf('crown')), false);
  assert.equal(s.ownsPartySwim(), false);
  s.s.goals.done.chs_day_100 = 1; G.claim(s, 'chs_day_100');
  s.s.goals.done.hom_pool_ready = 1; G.claim(s, 'hom_pool_ready');
  assert.equal(s.ownsCloth('hat', data.people.looks.hat.indexOf('crown')), true);
  assert.equal(s.ownsPartySwim(), true);
});
test('no day limit: day 100 stops nothing, the story of the house can be read any day', () => {
  const s = make(); s.s.day = 100; s.s.goals.n.income = 55000; G.evaluate(s);
  assert.equal(of(s, 'legacyReady').length, 0);
  const st = G.legacyStats(s, false);
  assert.equal(st.days, 100); assert.equal(st.earned, 55000); assert.equal(st.over, false); assert.ok(st.title.length > 0);
  const over = G.legacyStats(s, true); assert.equal(over.over, true);
  s.s.day = 1500; for (let i = 0; i < 4; i++) { s.s.day++; s.newDay(); } G.evaluate(s);
  assert.equal(again(s).s.day, 1504); assert.equal(G.legacyStats(s).days, 1504);
});
test('4-mode wardrobe and export/import save round-trip safely', () => {
  const s = make(); s.s.day = 18; s.s.money = 4321; s.s.familyName = 'บ้านทดสอบ';
  assert.ok(s.wearSlot(0, 'swim'));
  assert.equal(s.person(0).outfitSlot, 'swim');
  assert.ok(s.wearSlot(0, 'party'));
  assert.equal(s.person(0).outfitSlot, 'party');
  assert.ok(s.wearSlot(0, 'work'));
  assert.equal(s.person(0).outfitSlot, 'party', 'legacy work slot maps to party');
  const txt = exportSaveData(s.s, '0.8.12');
  const parsed = parseImportSave(data, txt);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.summary.familyName, 'บ้านทดสอบ');
  assert.equal(parsed.summary.day, 18);
  assert.equal(parsed.state.money, 4321);
  assert.equal(parseImportSave(data, '{not json').ok, false);
  assert.equal(parseImportSave(data, JSON.stringify({ v: 1, game: 'other', data: {} })).ok, false);
  assert.equal(parseImportSave(data, JSON.stringify({ v: 999, game: 'life-time', data: {} })).ok, false);
});
test('pool goal shows 0/3 counter cleanly while keeping self-built guard', () => {
  const s = make('cozy', { lotId: 'lot_villa' });
  const p = G.progress(s, byId('hom_pool_ready'));
  assert.equal(p.need, 3);
  assert.equal(p.ok, false, 'pre-built villa pool does not auto-complete without player action');
});
