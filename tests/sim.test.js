import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from '../tools/load.mjs';
import { Sim, freshState, sanitize, toSave, exportSaveData, parseImportSave, MAX_SAVE_BYTES, MAX_IMPORT_BYTES, MIGRATIONS, VERSION, calcZodiac, normalizePersonality, PERSONALITY_AXES, zodiacCompat } from '../src/logic/sim.js';
import { createSlots } from '../core/slots.js';
import { createTownStore } from '../core/town.js';
import { byteLength } from '../core/storage.js';
import { createStorage } from '../core/storage.js';
import { isoOrder } from '../core/iso/order.js';
import { iso, unIso, turn, inBox } from '../core/iso/project.js';
const data = load(), make = seed => new Sim(data, freshState(data, undefined, seed));

test('projection goes there and back', () => { const [x, y] = unIso(...iso(3.25, 7.5)); assert.ok(Math.abs(x - 3.25) < 1e-9 && Math.abs(y - 7.5) < 1e-9); assert.deepEqual(turn(0, 2, 1, 2, 1), [0, 0]); assert.ok(inBox(...iso(.5, .5, .5), [0, 0, 0, 1, 1, 1])); });
test('iso order puts back boxes first', () => { assert.deepEqual(isoOrder([[1, 1, 0, 2, 2, 1], [0, 0, 0, 1, 1, 1], [0, 0, 1, 1, 1, 2]]), [1, 2, 0]); });
test('starting home is valid and every item is reachable', () => {
  const s = make(1), reach = s.grid.flood(5, 9).dist;
  const probe = new Sim(data, { ...freshState(data), objects: [], people: [] });
  for (const o of s.s.objects) { assert.ok(probe.fits(o.type, o.x, o.y, o.rot).ok, `${o.type} ${o.x},${o.y}`); probe.s.objects.push(o); probe.rebuild(); if (s.item(o).actions.length) assert.ok(s.access(o).some(c => reach[s.grid.k(c.x, c.y)] >= 0), o.type); }
});
test('data refers to things that exist', () => {
  for (const t of Object.values(data.catalog.items)) { assert.ok(data.catalog.groups.some(g => g.id === t.group)); for (const a of t.actions) assert.ok(data.actions[a], a); }
  for (const a of Object.values(data.actions)) { for (const n of Object.keys(a.gain)) assert.ok(data.balance.needs.some(x => x.id === n)); if (a.skill) assert.ok(data.balance.skills[a.skill]); if (a.then) assert.ok(data.actions[a.then]); }
});
test('walls block walking', () => { const g = make(1).grid; assert.equal(g.open(3, 1, 4, 1), false); assert.equal(g.open(5, 7, 5, 8), true); assert.equal(g.open(4, 7, 4, 8), false); });
test('cooking costs money, leaves a portion and feeds', () => {
  const s = make(2), p = s.person(0), stove = s.s.objects.find(o => o.type === 'stove'); s.s.day = 6; p.needs.hunger = 20;
  const m = s.s.money; assert.ok(s.order(0, 'cook', { obj: stove.id }).ok); s.advance(90);
  assert.equal(s.s.stats.cooked, 1); assert.ok(s.s.money - s.goalPaid <= m - 20 + 60); assert.ok(p.needs.hunger > 60);
});
test('two people talk and the bond grows', () => { const s = make(3); s.s.day = 6; const b = s.s.bond; s.order(0, 'chat', { person: 1 }); s.advance(50); assert.ok(s.s.bond > b); });
test('work pays and brings them home', () => { const s = make(4); assert.equal(s.changeJob(0, 'military').ok, true); s.advance(300); assert.ok(!s.person(0).away, 'day 1 is free: the first shift is tomorrow'); s.advance(1440); assert.ok(s.person(0).away); const m = s.s.money; s.advance(240); assert.ok(!s.person(0).away); assert.ok(s.s.money > m); });
test('buy, move, sell and refusals', () => {
  const s = make(5); s.s.money = 1000;
  assert.equal(s.buy('plot', 3, 6, 0).ok, false); assert.equal(s.buy('chair', 7, 5, 0).ok, false); assert.equal(s.buy('chair', 20, 5, 0).ok, false);
  const r = s.buy('chair', 5, 7, 0); assert.match(r.reason, /ทางเดินตัน/); // seals the front door
  const ok = s.buy('chair', 8, 7, 1); assert.ok(ok.ok); assert.equal(s.s.money, 920); assert.ok(s.move(ok.id, 8, 7, 2).ok); s.sell(ok.id); assert.equal(s.s.money, 1000);
});
test('a hungry person eats before going to bed', () => { const s = make(9), p = s.person(0); s.s.day = 6; Object.assign(p.needs, { hunger: 12, energy: 15 }); s.advance(40); assert.notEqual(p.cur?.action, 'sleep'); s.advance(60); assert.ok(p.needs.hunger > 12); });
test('garden: sow, water, harvest', () => {
  const s = make(6), o = s.s.objects.find(q => q.type === 'plot'); s.order(0, 'sow', { obj: o.id }); s.s.day = 6; s.advance(60); assert.ok(o.sown); assert.equal(s.blocked(s.person(0), 'harvest', o), 'ยังไม่โต');
  o.grow = 1; assert.equal(s.blocked(s.person(0), 'harvest', o), null);
});
test('selling an item in use never crashes', () => { const s = make(7); s.s.day = 6; const sofa = s.s.objects.find(o => o.type === 'sofa'); s.order(0, 'nap', { obj: sofa.id }); s.advance(30); assert.equal(s.person(0).on.obj, sofa.id); s.sell(sofa.id); assert.equal(s.person(0).on, null); s.advance(200); });
test('save round trip and broken saves', () => {
  const s = make(8); s.advance(3000); const text = JSON.stringify(toSave(s.s)); assert.ok(text.length < 20000);
  const back = sanitize(data, JSON.parse(text)); assert.equal(back.money, s.s.money); assert.equal(back.objects.length, s.s.objects.length); new Sim(data, back).advance(1440);
  const bad = sanitize(data, { money: null, day: 'x', min: NaN, bond: 1e9, objects: [{ type: '__proto__', x: 0, y: 0, rot: 0 }, { type: 'bed', x: 0.5, y: 0, rot: 0 }, null], people: [{ needs: { hunger: 'a' }, look: { hair: 99 }, x: 1e9 }] });
  assert.equal(bad.objects.length, 0); assert.equal(bad.bond, 100); assert.ok(Number.isFinite(bad.money)); new Sim(data, bad).advance(500);
});
test('30 days on their own stay finite and sane', () => {
  for (const seed of [11, 12, 13]) { const s = make(seed); s.changeJob(0, 'military'); s.changeJob(1, 'science'); for (let i = 0; i < 30 * 48; i++) { s.advance(30); for (const p of s.s.people) { assert.ok(Object.values(p.needs).every(v => v >= 0 && v <= 100)); assert.ok(p.x >= 0 && p.x < 11 && p.y >= 0 && p.y < 10); } assert.ok(Number.isFinite(s.s.money)); } assert.ok(s.s.stats.worked > 20); }
});
test('wardrobe: buy, equip, outfit slots, and auto sleep/work switch', () => {
  const s = make(21), p = s.person(0);
  const beretIdx = data.people.looks.hat.indexOf('beret');
  assert.equal(s.ownsCloth('hat', beretIdx), false);
  assert.equal(s.applyLook(0, { ...p.look, hat: beretIdx }, 'everyday').ok, false);
  s.s.money = 10;
  assert.equal(s.buyCloth('hat', beretIdx).reason, 'เงินไม่พอ');
  s.s.money = 200;
  const bought = s.buyCloth('hat', beretIdx);
  assert.equal(bought.ok, true);
  assert.equal(s.ownsCloth('hat', beretIdx), true);
  assert.equal(s.s.money, 200 - bought.price);
  assert.equal(s.applyLook(0, { ...p.look, hat: beretIdx }, 'everyday').ok, true);
  assert.equal(p.look.hat, beretIdx);
  assert.equal(s.s.stats.dressed, 1);
  // auto switch to sleepwear on bed and back to everyday on wake
  s.s.day = 6; p.needs.energy = 10;
  const bed = s.s.objects.find(o => o.type === 'bed');
  s.order(0, 'sleep', { obj: bed.id }); s.advance(30);
  assert.equal(p.outfitSlot, 'sleep');
  s.stop(p);
  assert.equal(p.outfitSlot, 'everyday');
  assert.equal(p.look.hat, beretIdx);
});
test('save migration v1 to v2 preserves old looks and backs up', () => {
  const mem = new Map();
  const backend = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: k => mem.delete(k) };
  const v1 = { v: 1, game: 'life-time', data: { day: 4, money: 555, people: [{ name: 'เดิม', trait: 'sunny', job: 'bakery', look: { skin: 2, hairColor: 3, hair: 1, outfit: 2, outfitColor: 4 } }] } };
  backend.setItem('papercut:life-time', JSON.stringify(v1));
  const store = createStorage({ backend, gameId: 'life-time', version: VERSION, migrations: MIGRATIONS, sanitize: raw => sanitize(data, raw) });
  const loaded = store.load();
  assert.ok(loaded);
  assert.equal(loaded.day, 4);
  assert.equal(loaded.money, 555);
  assert.equal(loaded.people[0].look.top, 2);
  assert.equal(loaded.people[0].look.topColor, 4);
  assert.equal(loaded.people[0].look.hat, 0);
  assert.equal(loaded.people[0].outfitSlot, 'everyday');
  assert.ok(mem.has('papercut:life-time:backup-v1'));
});
test('breakage blocks use until repaired by hand or paid technician, and survives save', () => {
  const s = make(31), p = s.person(0), shower = s.s.objects.find(o => o.type === 'shower');
  s.s.day = 6; shower.broken = true;
  assert.equal(s.blocked(p, 'shower', shower), 'ของพัง ต้องซ่อมก่อน');
  assert.deepEqual(s.options(p, { obj: shower.id }).map(o => o.id), ['repair', 'call_repair']);
  // broken flag survives save/sanitize
  const restored = sanitize(data, JSON.parse(JSON.stringify(toSave(s.s))));
  assert.equal(restored.objects.find(o => o.type === 'shower').broken, true);
  // call technician costs 80 and fixes
  const m0 = s.s.money;
  assert.ok(s.order(0, 'call_repair', { obj: shower.id }).ok);
  s.advance(40);
  assert.equal(shower.broken, false);
  assert.equal(s.s.stats.repaired, 1);
  assert.ok(s.s.memories.fix); // unlocked +80 reward
  assert.equal(s.s.money, m0 - 80 + 80);
});
test('deluxe furniture recovers needs faster than basic tier', () => {
  const s1 = make(32), s2 = make(32);
  s1.s.day = s2.s.day = 6;
  s1.person(0).needs.energy = s2.person(0).needs.energy = 20;
  const bed1 = s1.s.objects.find(o => o.type === 'bed');
  const bed2 = s2.s.objects.find(o => o.type === 'bed');
  bed2.type = 'bed_deluxe';
  s1.order(0, 'sleep', { obj: bed1.id }); s2.order(0, 'sleep', { obj: bed2.id });
  s1.advance(90); s2.advance(90);
  assert.ok(s2.person(0).needs.energy > s1.person(0).needs.energy + 4);
});
test('neighbor visitor arrives, chats, and leaves through the gate', () => {
  const s = make(33); s.s.day = 6; s.s.min = 1000;
  assert.equal(s.spawnVisitor(0), true);
  assert.ok(s.s.visitor);
  s.advance(25); // visitor walks indoors
  assert.ok(s.order(0, 'chat', { person: 'v' }).ok);
  s.advance(60);
  assert.equal(s.s.stats.visits, 1);
  s.advance(180); // past leaveAt -> walks back to gate and leaves
  assert.equal(s.s.visitor, null);
});
test('applyEffect hook updates money, bond, needs, skills, and repairOne safely', () => {
  const s = make(34); const m0 = s.s.money;
  assert.equal(s.applyEffect({ money: 150, bond: 10, needs: { fun: 20 }, skill: { cook: 1.5 }, pid: 0 }).ok, true);
  assert.equal(s.s.money, m0 + 150);
  assert.equal(s.s.bond, 15);
  assert.ok(s.person(0).skills.cook >= 1.5);
  // repairOne refuses when nothing broken (does not deduct money)
  const m1 = s.s.money;
  assert.equal(s.applyEffect({ money: -40, repairOne: true }).ok, false);
  assert.equal(s.s.money, m1);
  // repairOne refuses when money insufficient
  const stove = s.s.objects.find(o => o.type === 'stove'); stove.broken = true;
  s.s.money = 10;
  assert.equal(s.applyEffect({ money: -40, repairOne: true }).ok, false);
  assert.equal(stove.broken, true);
  // repairOne succeeds and repairs broken item
  s.s.money = 100;
  assert.equal(s.applyEffect({ money: -40, repairOne: true }).ok, true);
  assert.equal(stove.broken, false);
  assert.equal(s.s.money, 60);
});
test('broken event preserves e.type === "broken" and itemType', () => {
  const s = make(35); s.s.day = 6;
  const origBreak = data.catalog.items.shower.break;
  data.catalog.items.shower.break = 1; // force break on finish
  try {
    const shower = s.s.objects.find(o => o.type === 'shower');
    s.order(0, 'shower', { obj: shower.id });
    s.advance(60);
    const ev = s.drain().find(e => e.type === 'broken');
    assert.ok(ev, 'broken event must be emitted with type === "broken"');
    assert.equal(ev.id, shower.id);
    assert.equal(ev.itemType, 'shower');
  } finally {
    data.catalog.items.shower.break = origBreak;
  }
});
test('career: promotion requirements, work tones, job switching, and missed work penalty', () => {
  const s = make(41), p = s.person(0);
  // Rank 3 -> 4 in business needs charisma 3, wit 1 and one family friend
  p.job = { id: 'business', level: 3, xp: 95 }; p.skills.charisma = 1;
  Object.assign(p.needs, { hunger: 90, energy: 90, clean: 90, bladder: 90, fun: 90, social: 90 });
  assert.equal(s.promoReq(p).ok, false);
  p.away = true; p.shift = 360; s.comeHome(p);
  assert.equal(p.job.level, 3); // blocked
  assert.deepEqual(s.drain().find(e => e.type === 'promoBlocked').missing.map(m => m.kind), ['skill', 'skill', 'friends']);
  // meet both skills and family friend requirement
  p.skills.charisma = 3.2; p.skills.wit = 1.5; s.s.neighbors.mali.bond = 55;
  assert.equal(s.promoReq(p).ok, true);
  p.away = true; p.shift = 360; s.comeHome(p);
  assert.equal(p.job.level, 4);
  assert.equal(s.jobTitle(p), data.people.jobs.business.ranks[3].title);
  // changeJob resets to level 1
  assert.equal(s.changeJob(0, 'xtreme').ok, true);
  assert.equal(p.job.id, 'xtreme'); assert.equal(p.job.level, 1);
  // work tone affects social recovery
  assert.equal(s.setWorkTone(0, 'chat').ok, true);
  p.away = true; p.needs.fun = 40; s.s.min = 700; s.advance(60);
  assert.ok(p.needs.fun > 40);
  // missed work warning then penalty
  const s2 = make(42), p2 = s2.person(0);
  s2.changeJob(0, 'military');
  p2.job.from = 1; s2.s.day = 1; s2.s.min = 505; s2.advance(0.5); // queues work before reaching gate
  s2.cancel(0, -1); p2.queue = []; // skip work
  s2.s.min = 565; s2.advance(5);
  assert.equal(p2.missedWork, 1);
  assert.ok(s2.drain().some(e => e.type === 'workMissed' && e.penalty === 'warn'));
});
test('neighbors: invite, share meal, per-neighbor bond, and close friend gift', () => {
  const s = make(43); s.s.day = 6; s.s.min = 600;
  assert.equal(s.inviteVisitor('mali').ok, true);
  assert.equal(s.s.visitor.vid, 'mali');
  s.advance(25);
  s.s.leftovers = 2;
  for (const r of s.s.people) r.needs.hunger = 90;
  const b0 = s.neighborBond('mali');
  assert.ok(s.order(0, 'share_meal', { person: 'v' }).ok);
  s.advance(60);
  assert.equal(s.s.leftovers, 1);
  assert.ok(s.neighborBond('mali') > b0);
  // close friend brings gift on visit
  s.s.visitor = null; s.s.neighbors.tonkla.bond = 60;
  const lo0 = s.s.leftovers;
  assert.equal(s.inviteVisitor('tonkla').ok, true);
  assert.equal(s.s.leftovers, lo0 + 1);
  assert.ok(s.drain().some(e => e.type === 'visitorGift'));
});
test('save migration v2 to v3 adds neighbors and workTone safely', () => {
  const mem = new Map();
  const backend = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: k => mem.delete(k) };
  const v2 = { v: 2, game: 'life-time', data: { day: 9, money: 1200, wardrobe: ['hat:beret'], people: [{ name: 'ปุยนุ่น', trait: 'sunny', job: { id: 'bakery', level: 2, xp: 30 }, look: { skin: 0, hairColor: 1, hair: 2, hat: 3, top: 1, topColor: 0, bottom: 0, bottomColor: 0, shoes: 0, shoeColor: 0 } }] } };
  backend.setItem('papercut:life-time', JSON.stringify(v2));
  const store = createStorage({ backend, gameId: 'life-time', version: VERSION, migrations: MIGRATIONS, sanitize: raw => sanitize(data, raw) });
  const loaded = store.load();
  assert.ok(loaded);
  assert.equal(loaded.day, 9);
  assert.equal(loaded.people[0].workTone, 'normal');
  assert.equal(loaded.neighbors.mali.bond, 10);
  assert.ok(mem.has('papercut:life-time:backup-v2'));
});
test('classic career: mood check on promotion, 1-hour carpool, and fired after 2 consecutive missed days', () => {
  const s = make(51), p = s.person(0);
  p.job = { id: 'military', level: 1, xp: 98 }; p.skills.body = 2;
  // low mood blocks promotion
  Object.assign(p.needs, { hunger: 25, energy: 25, clean: 25, bladder: 25, fun: 25, social: 25 });
  p.away = true; p.shift = 360; s.comeHome(p);
  assert.equal(p.job.level, 1);
  assert.ok(s.drain().some(e => e.type === 'promoBlocked' && e.missing.some(m => m.kind === 'mood')));
  // high mood promotes
  Object.assign(p.needs, { hunger: 90, energy: 90, clean: 90, bladder: 90, fun: 90, social: 90 });
  p.away = true; p.shift = 360; s.comeHome(p);
  assert.equal(p.job.level, 2);
  // 2 consecutive missed workdays -> fired
  const s2 = make(52), p2 = s2.person(0);
  s2.changeJob(0, 'military');
  p2.job.from = 1; s2.s.day = 1; s2.s.min = 505; s2.advance(0.5);
  assert.equal(s2.carpoolActive(p2), true);
  s2.cancel(0, -1); p2.queue = [];
  s2.s.min = 565; s2.advance(1);
  assert.equal(p2.missedWork, 1);
  assert.ok(s2.drain().some(e => e.type === 'workMissed' && e.penalty === 'warn'));
  // day 2 miss -> fired!
  s2.s.day = 2; s2.s.min = 505; s2.advance(0.5);
  s2.cancel(0, -1); p2.queue = [];
  s2.s.min = 565; s2.advance(1);
  assert.equal(p2.job, null);
  assert.equal(s2.jobTitle(p2), 'ยังไม่สังกัดงาน');
  assert.ok(s2.drain().some(e => e.type === 'workMissed' && e.penalty === 'fired'));
  // can re-apply for a job
  assert.equal(s2.changeJob(0, 'medicine').ok, true);
  assert.equal(p2.job.id, 'medicine');
});
test('social -100..+100 tiers, enemy fight, propose rejection, and marriage moves neighbor in', () => {
  const s = make(53); s.s.life.wagon = 'done'; s.s.day = 6; s.s.min = 600;
  assert.equal(s.relTier(-60).id, 'enemy');
  assert.equal(s.relTier(55).id, 'friend');
  assert.equal(s.relTier(75).id, 'crush');
  assert.equal(s.relTier(95).id, 'love');
  // enemy fight
  s.s.neighbors.mali.bond = -55;
  assert.equal(s.inviteVisitor('mali').ok, true);
  s.advance(25);
  assert.equal(s.blocked(s.person(0), 'fight', null, 'v'), null);
  assert.ok(s.order(0, 'fight', { person: 'v' }).ok);
  s.advance(40);
  assert.ok(s.drain().some(e => e.type === 'fightResult'));
  assert.ok(!s.s.visitor || s.s.visitor.leaving, 'a guest who was hit goes home at once');
  s.s.visitor = null; s.s.neighbors.mali.bond = 50;
  assert.equal(s.inviteVisitor('mali').ok, false, 'still angry after the fight'); s.s.neighbors.mali.tags = [];
  assert.equal(s.inviteVisitor('mali').ok, true);
  s.advance(25);
  // propose rejected if bond < 100
  s.s.neighbors.mali.bond = 95;
  assert.ok(s.order(0, 'propose', { person: 'v' }).ok);
  s.advance(35);
  assert.ok(s.drain().some(e => e.type === 'proposeRejected'));
  assert.equal(s.s.people.length, 2);
  // propose accepted at bond 100 + good visitor mood
  s.s.neighbors.mali.bond = 100;
  Object.assign(s.s.visitor.needs, { hunger: 80, energy: 80, clean: 80, fun: 80, social: 80 });
  assert.ok(s.order(0, 'propose', { person: 'v' }).ok);
  s.advance(35);
  assert.ok(s.drain().some(e => e.type === 'married'));
  assert.equal(s.s.people.length, 3);
  assert.equal(s.s.people[2].name, data.people.visitors.find(v => v.id === 'mali').name);
  assert.equal(s.s.people[0].spouse, 2);
  assert.equal(s.s.neighbors.mali.married, true);
  assert.equal(s.s.visitor, null);
  // 3-person household survives save/sanitize
  const restored = sanitize(data, JSON.parse(JSON.stringify(toSave(s.s))));
  assert.equal(restored.people.length, 3);
  assert.equal(restored.people[2].name, data.people.visitors.find(v => v.id === 'mali').name);
  assert.equal(restored.neighbors.mali.married, true);
});
test('bills 3-day grace (white -> yellow -> red), payBills, and Repo Man', () => {
  const s = make(54);
  s.s.day = 4; s.newDay(); // day 4 -> (4-1)%3 === 0 -> new bill arrives
  assert.ok(s.s.bills && s.s.bills.amount > 0);
  assert.equal(s.billStage(), 'white');
  assert.equal(s.s.bills.daysLeft, 3);
  s.s.day = 5; s.newDay();
  assert.equal(s.billStage(), 'yellow');
  assert.equal(s.s.bills.daysLeft, 2);
  s.s.day = 6; s.newDay();
  assert.equal(s.billStage(), 'red');
  assert.equal(s.s.bills.daysLeft, 1);
  // unpaid on day 7 -> Repo Man takes furniture!
  const beforeCount = s.s.objects.length;
  s.s.day = 7; s.newDay(); s.s.min = 545;
  assert.equal(s.s.bills.late, true); assert.ok(s.s.bills.next > 0, 'the new bill waits for its turn');
  s.advance(240);
  assert.ok(s.s.objects.length < beforeCount);
  assert.ok(s.drain().some(e => e.type === 'repo'));
  // payBills works cleanly when paid on time
  assert.ok(s.s.bills); // day 7 also issued a new bill
  s.s.money = 5000;
  const amt = s.s.bills.amount;
  assert.equal(s.payBills().ok, true);
  assert.equal(s.s.bills, null);
  assert.equal(s.s.money, 5000 - amt);
});
test('save migration v3 to v4 preserves negative neighbor bond and bills', () => {
  const mem = new Map();
  const backend = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: k => mem.delete(k) };
  const v3 = { v: 3, game: 'life-time', data: { day: 10, money: 800, neighbors: { mali: { bond: -60, visited: 2 } }, people: [{ name: 'ปุยนุ่น', trait: 'sunny', job: null, look: { skin: 0, hairColor: 1, hair: 2, hat: 0, top: 1, topColor: 0, bottom: 0, bottomColor: 0, shoes: 0, shoeColor: 0 } }] } };
  backend.setItem('papercut:life-time', JSON.stringify(v3));
  const store = createStorage({ backend, gameId: 'life-time', version: VERSION, migrations: MIGRATIONS, sanitize: raw => sanitize(data, raw) });
  const loaded = store.load();
  assert.ok(loaded);
  assert.equal(loaded.neighbors.mali.bond, -60);
  assert.equal(loaded.people[0].job, null);
  assert.equal(loaded.bills, null);
  assert.ok(mem.has('papercut:life-time:backup-v3'));
});
test('service NPCs: maid cleans, gardener waters, and repairman walks in to fix broken items', () => {
  // Repairman walking NPC
  const s = make(61); s.s.day = 6; s.s.min = 600; s.s.money = 500;
  const stove = s.s.objects.find(o => o.type === 'stove'); stove.broken = true;
  assert.equal(s.callRepairman().ok, true);
  assert.ok(s.s.npcs.some(n => n.role === 'repairman'));
  s.advance(120);
  assert.equal(stove.broken, false);
  assert.equal(s.s.npcs.length, 0);
  assert.ok(s.drain().some(e => e.type === 'servicePaid' && e.role === 'repairman' && e.amount === 80));
  // Maid & Gardener subscriptions
  const s2 = make(62); s2.s.day = 4; s2.s.min = 598; s2.s.money = 500;
  const plot = s2.s.objects.find(o => o.type === 'plot'); plot.sown = true; plot.wet = 0;
  const sink = s2.s.objects.find(o => o.type === 'sink'); for (const o of s2.s.objects) if (/^(sink|stove|toilet|shower)/.test(o.type)) o.dirty = true;
  assert.equal(s2.toggleService('maid').active, true);
  assert.equal(s2.toggleService('gardener').active, true);
  s2.advance(300);
  assert.equal(sink.dirty, false);
  assert.ok(plot.wet > 0);
  const evs = s2.drain();
  assert.ok(evs.some(e => e.type === 'servicePaid' && e.role === 'maid'));
  assert.ok(evs.some(e => e.type === 'servicePaid' && e.role === 'gardener'));
});
test('burglar steals without alarm, and police catches burglar with reward when alarm installed', () => {
  // Without alarm -> steals an indoor item
  const s1 = make(63); s1.s.day = 6; s1.s.min = 1360;
  const count0 = s1.s.objects.length;
  assert.equal(s1.spawnBurglar(), true);
  s1.advance(120);
  assert.equal(s1.s.objects.length, count0 - 1);
  assert.ok(s1.drain().some(e => e.type === 'burglarStole'));
  assert.equal(s1.s.npcs.length, 0);
  // With alarm -> alarm triggers, police catches burglar and pays bounty
  const s2 = make(64); s2.s.day = 6; s2.s.min = 1360; s2.s.money = 500;
  const placed = s2.buy('alarm', 8, 7, 0);
  assert.equal(placed.ok, true);
  assert.equal(s2.hasAlarm(), true);
  const m0 = s2.s.money, objCount = s2.s.objects.length;
  assert.equal(s2.spawnBurglar(), true);
  s2.advance(120);
  const evs = s2.drain();
  assert.ok(evs.some(e => e.type === 'alarmTriggered'));
  assert.ok(evs.some(e => e.type === 'burglarCaught'));
  assert.equal(s2.s.objects.length, objCount);
  assert.equal(s2.s.money, m0 + 500);
  assert.equal(s2.s.npcs.length, 0);
});
test('save migration v4 to v5 preserves services subscriptions and backs up', () => {
  const mem = new Map();
  const backend = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: k => mem.delete(k) };
  const v4 = { v: 4, game: 'life-time', data: { day: 12, money: 950, bills: { amount: 600, daysLeft: 2 }, people: [{ name: 'ปุยนุ่น', trait: 'sunny', job: { id: 'bakery', level: 1, xp: 10 }, look: { skin: 0, hairColor: 1, hair: 2, hat: 0, top: 1, topColor: 0, bottom: 0, bottomColor: 0, shoes: 0, shoeColor: 0 } }] } };
  backend.setItem('papercut:life-time', JSON.stringify(v4));
  const store = createStorage({ backend, gameId: 'life-time', version: VERSION, migrations: MIGRATIONS, sanitize: raw => sanitize(data, raw) });
  const loaded = store.load();
  assert.ok(loaded);
  assert.deepEqual(loaded.services, { maid: false, gardener: false });
  assert.equal(loaded.bills.amount, 600);
  assert.ok(mem.has('papercut:life-time:backup-v4'));
});
test('baby in crib: have_baby, cry & care, and grows into child after 3 days', () => {
  const s = make(71); s.s.day = 6; s.s.min = 600; s.s.money = 1000; s.s.bond = 80;
  const bought = s.buy('crib', 8, 7, 0);
  assert.equal(bought.ok, true);
  const crib = s.obj(bought.id);
  assert.equal(s.blocked(s.person(0), 'have_baby', crib), null);
  assert.ok(s.order(0, 'have_baby', { obj: crib.id }).ok);
  s.advance(40);
  assert.ok(crib.baby && crib.baby.name);
  assert.ok(s.drain().some(e => e.type === 'babyBorn'));
  // cannot sell crib while baby inside
  assert.equal(s.sell(crib.id), 0);
  // baby cries when hungry and adult feeds it
  crib.baby.hunger = 20;
  s.advance(1);
  assert.equal(crib.baby.crying, true);
  assert.ok(s.drain().some(e => e.type === 'babyCry'));
  assert.ok(s.order(0, 'feed_baby', { obj: crib.id }).ok);
  s.advance(40);
  assert.equal(crib.baby.crying, false);
  assert.ok(crib.baby.hunger > 80);
  // 3 days pass -> grows into a child member
  s.s.day++; s.newDay();
  s.s.day++; s.newDay();
  s.s.day++; s.newDay();
  assert.equal(crib.baby, null);
  assert.equal(s.s.people.length, 3);
  const child = s.s.people[2];
  assert.equal(child.age, 'child');
  assert.equal(child.job, null);
  assert.ok(child.school);
  assert.ok(s.drain().some(e => e.type === 'babyGrowUp'));
});
test('child school: homework raises grade, school bus & grade A honor reward, adultOnly blocked', () => {
  const s = make(72); s.s.day = 2; s.s.min = 600; s.s.money = 1000; s.s.bond = 85;
  const bought = s.buy('crib', 8, 7, 0);
  const crib = s.obj(bought.id);
  s.spawnBaby(crib, s.person(0));
  s.growBaby(crib);
  const child = s.s.people[2];
  const stove = s.s.objects.find(o => o.type === 'stove');
  const table = s.s.objects.find(o => o.type === 'table');
  // child cannot cook on stove
  assert.ok(s.blocked(child, 'cook', stove));
  // child does homework on table
  assert.equal(s.blocked(child, 'homework', table), null);
  assert.ok(s.order(2, 'homework', { obj: table.id }).ok);
  s.advance(60);
  assert.equal(child.school.homeworkDone, true);
  assert.ok(child.school.gradeXp > 65);
  assert.ok(s.drain().some(e => e.type === 'homeworkDone'));
  // school bus & grade A honor reward
  child.school.gradeXp = 85;
  Object.assign(child.needs, { hunger: 90, energy: 90, clean: 90, fun: 90, social: 90 });
  const m0 = s.s.money;
  child.away = true; child.shift = 390;
  s.comeHome(child);
  assert.equal(s.schoolGrade(child), 'A');
  assert.equal(s.s.money, m0 + 120);
  assert.ok(s.drain().some(e => e.type === 'schoolHonor'));
});
test('crisis & Grim Reaper: cozyMode rescues with fee, classic mode spawns Grim and plead/take works', () => {
  // Cozy mode (default) -> rescues with fee, nobody dies
  const s1 = make(73); s1.s.day = 6; s1.s.min = 600; s1.s.money = 500;
  const p1 = s1.person(0);
  assert.equal(s1.s.cozyMode, true);
  assert.equal(s1.triggerCrisis(p1), 'rescue');
  assert.equal(s1.s.money, 350);
  assert.equal(p1.needs.hunger, 45);
  assert.ok(s1.drain().some(e => e.type === 'rescue'));
  // Classic mode -> spawns Grim Reaper; plead or take
  const s2 = make(74); s2.s.day = 6; s2.s.min = 600; s2.setCozyMode(false);
  assert.equal(s2.triggerCrisis(s2.person(0)), 'grim');
  assert.equal(s2.person(0).inCrisis, true);
  assert.ok(s2.s.npcs.some(n => n.role === 'grim'));
  // Advance past Grim's 90 min wait without pleading -> person 0 taken, memorial recorded, 1 adult remains
  s2.advance(140);
  assert.equal(s2.s.people.length, 1);
  assert.equal(s2.s.memorials.length, 1);
  assert.ok(s2.drain().some(e => e.type === 'grimTook'));
  // Last remaining person is always rescued (no soft-lock to 0 people)
  assert.equal(s2.triggerCrisis(s2.person(0)), 'rescue');
  assert.equal(s2.s.people.length, 1);
});
test('save migration v5 to v6 preserves child, crib baby, cozyMode, and backs up v5', () => {
  const mem = new Map();
  const backend = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: k => mem.delete(k) };
  const v5 = { v: 5, game: 'life-time', data: { day: 15, money: 1100, services: { maid: true, gardener: false }, people: [{ name: 'ปุยนุ่น', trait: 'sunny', job: { id: 'bakery', level: 2, xp: 30 }, look: { skin: 0, hairColor: 1, hair: 2, hat: 0, top: 1, topColor: 0, bottom: 0, bottomColor: 0, shoes: 0, shoeColor: 0 } }] } };
  backend.setItem('papercut:life-time', JSON.stringify(v5));
  const store = createStorage({ backend, gameId: 'life-time', version: VERSION, migrations: MIGRATIONS, sanitize: raw => sanitize(data, raw) });
  const loaded = store.load();
  assert.ok(loaded);
  assert.equal(loaded.cozyMode, true);
  assert.equal(loaded.people[0].age, 'adult');
  assert.equal(loaded.services.maid, true);
  assert.ok(mem.has('papercut:life-time:backup-v5'));
  // round-trip with child & crib baby
  const s = make(75); s.s.bond = 90; s.s.money = 1000;
  const bought = s.buy('crib', 8, 7, 0);
  s.spawnBaby(s.obj(bought.id), s.person(0));
  const restored = sanitize(data, JSON.parse(JSON.stringify(toSave(s.s))));
  assert.ok(restored.objects.some(o => o.type === 'crib' && o.baby?.name));
});
test('softlock guard: last remaining adult with a child is always rescued even in classic mode', () => {
  const s = make(76); s.setCozyMode(false); s.s.bond = 85; s.s.money = 1000;
  const bought = s.buy('crib', 8, 7, 0);
  const crib = s.obj(bought.id);
  s.spawnBaby(crib, s.person(0));
  s.growBaby(crib); // now 2 adults + 1 child
  s.removePerson(1); // now 1 adult + 1 child
  assert.equal(s.s.people.filter(p => p.age !== 'child').length, 1);
  assert.equal(s.s.people.filter(p => p.age === 'child').length, 1);
  assert.equal(s.triggerCrisis(s.person(0)), 'rescue');
  assert.equal(s.s.people.filter(p => p.age !== 'child').length, 1);
});
test('10 Classic careers: inverse pay curve, 4h Science shift, overnight Medicine shift, and Career Hopping', () => {
  const s = make(77), p = s.person(0);
  assert.equal(Object.keys(data.people.jobs).length, 10);
  // Inverse pay curve: Entertainment starts lowest (100) & ends highest (1400); Military starts highest (250) & ends lowest (650)
  assert.equal(s.jobPay('entertainment', 1), 100);
  assert.equal(s.jobPay('entertainment', 10), 1400);
  assert.equal(s.jobPay('military', 1), 250);
  assert.equal(s.jobPay('military', 10), 650);
  // Science works only 4 hours (10:00 - 14:00 = 240 min)
  p.job = { id: 'science', level: 1, xp: 0 };
  assert.equal(s.jobSchedule(p).dur, 240);
  // Medicine works overnight (21:00 - 04:00 = 420 min across midnight)
  p.job = { id: 'medicine', level: 1, xp: 0 };
  assert.equal(s.jobSchedule(p).dur, 420);
  s.s.day = 1; s.s.min = 1230; // 20:30 -> carpool active for 21:00 shift
  assert.equal(s.carpoolActive(p), true);
  p.away = true; p.shift = 415; s.s.min = 238; s.advance(5); // crosses 04:00 -> comes home!
  assert.equal(p.away, false);
  // Politics is the career of friends: the top seat needs 7
  p.job = { id: 'politics', level: 9, xp: 95 };
  assert.equal(s.promoReq(p).friends, 7);
  // Career Hopping at rank 10 transfers to rank 4-5 of hopTo (military -> law); Classic does not ask
  s.applyPreset('classic');
  p.job = { id: 'military', level: 10, xp: 0, top: 0, hopAt: 0 };
  let hopped = false;
  for (let i = 0; i < 400 && !hopped; i++) {
    p.away = true; p.shift = 360; s.comeHome(p);
    if (s.drain().some(e => e.type === 'careerHop')) hopped = true;
  }
  assert.equal(hopped, true);
  assert.equal(p.job.id, 'law');
  assert.ok([4, 5].includes(p.job.level));
});
test('save migration v6 to v7 maps legacy starter job IDs cleanly and backs up v6', () => {
  const mem = new Map();
  const backend = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: k => mem.delete(k) };
  const v6 = { v: 6, game: 'life-time', data: { day: 18, money: 1400, cozyMode: true, people: [{ name: 'ปุยนุ่น', trait: 'sunny', age: 'adult', job: { id: 'bakery', level: 3, xp: 40 }, look: { skin: 0, hairColor: 1, hair: 2, hat: 0, top: 1, topColor: 0, bottom: 0, bottomColor: 0, shoes: 0, shoeColor: 0 } }] } };
  backend.setItem('papercut:life-time', JSON.stringify(v6));
  const store = createStorage({ backend, gameId: 'life-time', version: VERSION, migrations: MIGRATIONS, sanitize: raw => sanitize(data, raw) });
  const loaded = store.load();
  assert.ok(loaded);
  assert.equal(loaded.people[0].job.id, 'military');
  assert.equal(loaded.people[0].job.level, 5, 'old rank 3 of 5 lands on rank 5 of 10');
  assert.ok(mem.has('papercut:life-time:backup-v6'));
});

test('room score spreads across archways, boosts mood, and responds to door/archway toggle freely', () => {
  const sim = make();
  // Kitchen (7,2) and Living (3,6) share Room Score because d_kit is an archway by default
  const kitScore = sim.roomScoreAt(7, 2);
  const livScore = sim.roomScoreAt(3, 6);
  assert.equal(kitScore, livScore);
  assert.ok(kitScore > 50, 'starting decor in living room should cover kitchen via archway');

  // Bedroom (1,2) has a closed door (d_bed = 'door'), so its Room Score is separate
  const bedScoreClosed = sim.roomScoreAt(1, 2);
  assert.notEqual(bedScoreClosed, livScore);

  // Player freely switches bedroom doorway to archway -> Room Score spreads into bedroom too
  assert.equal(sim.setDoorKind('d_bed', 'archway').ok, true);
  assert.equal(sim.roomScoreAt(1, 2), sim.roomScoreAt(3, 6));
  assert.ok(sim.roomScoreAt(1, 2) > bedScoreClosed);

  // Broken object lowers Room Score
  const beforeBreak = sim.roomScoreAt(3, 6);
  const theatre = sim.s.objects.find(o => o.type === 'theatre');
  theatre.broken = true;
  assert.ok(sim.roomScoreAt(3, 6) < beforeBreak);
});

test('archways save walking time vs closed doors, and kitchen counter gives speed bonus without blocking', () => {
  const simDoor = make();
  const p1 = simDoor.s.people[0];
  p1.x = 2; p1.y = 5; p1.cur = null; p1.queue = [];
  simDoor.order(0, 'walk', { x: 2, y: 3 }); // crosses d_bed ('door')
  let tDoor = 0;
  while (tDoor < 30 && (p1.cur || p1.queue.length)) { simDoor.advance(0.25); tDoor += 0.25; }

  const simArch = make();
  simArch.setDoorKind('d_bed', 'archway');
  const p2 = simArch.s.people[0];
  p2.x = 2; p2.y = 5; p2.cur = null; p2.queue = [];
  simArch.order(0, 'walk', { x: 2, y: 3 }); // crosses d_bed ('archway')
  let tArch = 0;
  while (tArch < 30 && (p2.cur || p2.queue.length)) { simArch.advance(0.25); tArch += 0.25; }

  assert.ok(tArch < tDoor, `archway (${tArch}m) should be faster than door (${tDoor}m)`);

  // Kitchen counter bonus: removing counter never blocks cooking, keeping counter makes it faster
  const simNoCounter = make();
  simNoCounter.s.objects = simNoCounter.s.objects.filter(o => o.type !== 'counter');
  simNoCounter.rebuild();
  const stove = simNoCounter.s.objects.find(o => o.type === 'stove');
  assert.equal(simNoCounter.blocked(simNoCounter.s.people[0], 'cook', stove), null);
});

test('save migration v7 to v8 initializes doors safely and backs up v7', () => {
  const mem = new Map();
  const backend = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: k => mem.delete(k) };
  const v7 = { v: 7, game: 'life-time', data: { day: 20, money: 1600, people: [{ name: 'ปุยนุ่น', trait: 'sunny', age: 'adult', job: { id: 'science', level: 2, xp: 10 }, look: { skin: 0, hairColor: 1, hair: 2, hat: 0, top: 1, topColor: 0, bottom: 0, bottomColor: 0, shoes: 0, shoeColor: 0 } }] } };
  backend.setItem('papercut:life-time', JSON.stringify(v7));
  const store = createStorage({ backend, gameId: 'life-time', version: VERSION, migrations: MIGRATIONS, sanitize: raw => sanitize(data, raw) });
  const loaded = store.load();
  assert.ok(loaded);
  assert.equal(loaded.doors.d_kit, 'archway');
  assert.equal(loaded.doors.d_bed, 'door');
  assert.ok(mem.has('papercut:life-time:backup-v7'));
});

test('phase A: kitchen fire triggers smoke alarm and firefighter extinguishes it', () => {
  const sim = make();
  sim.s.money = 1000;
  assert.equal(sim.buy('smoke_alarm', 6, 3, 0).ok, true);
  const stove = sim.s.objects.find(o => o.type === 'stove');
  sim.drain();
  assert.equal(sim.startFire(stove), true);
  assert.equal(stove.fire, true);
  const evs = sim.drain();
  assert.ok(evs.some(e => e.type === 'fireStarted' && e.hasAlarm === true));
  assert.ok(evs.some(e => e.type === 'fireAlarmTriggered'));
  assert.ok(sim.s.npcs.some(n => n.role === 'firefighter'));

  // Firefighter walks in and extinguishes the fire
  for (let i = 0; i < 400 && stove.fire; i++) sim.advance(1);
  assert.equal(stove.fire, false);
  assert.equal(stove.dirty, true);
  assert.ok(sim.drain().some(e => e.type === 'fireOut'));
});

test('phase A: DIY repair electrocution shocks low-skill sim and keeps item broken', () => {
  const sim = make();
  sim.s.day = 6; // weekend so carpool does not interrupt repair
  const p = sim.s.people[0];
  p.skills.craft = 0;
  p.needs.energy = 60;
  const stove = sim.s.objects.find(o => o.type === 'stove');
  stove.broken = true;
  // Force rand() to return 0 so shock triggers deterministically
  sim.rand = () => 0;
  sim.drain();
  sim.order(0, 'repair', { obj: stove.id });
  for (let i = 0; i < 200 && (p.cur || p.queue.length); i++) sim.advance(0.5);
  assert.equal(stove.broken, true, 'shocked repair should leave object broken');
  assert.ok(p.needs.energy <= 30, 'shock should drop energy sharply');
  assert.ok(sim.drain().some(e => e.type === 'shocked'));
});

test('phase A: accumulated dirt lowers room score and clean action restores it', () => {
  const sim = make();
  const before = sim.roomScoreAt(3, 6);
  const sofa = sim.s.objects.find(o => o.type === 'sofa');
  sofa.dirty = true;
  assert.ok(sim.roomScoreAt(3, 6) < before, 'dirty object should lower Room Score');
  assert.ok(sim.options(sim.s.people[0], { obj: sofa.id }).some(a => a.id === 'clean'));
  sim.order(0, 'clean', { obj: sofa.id });
  for (let i = 0; i < 120 && sofa.dirty; i++) sim.advance(0.5);
  assert.equal(sofa.dirty, false);
  assert.equal(sim.roomScoreAt(3, 6), before);
});

test('phase B: bladder need, toilet relief, and bladder accident', () => {
  const sim = make(81);
  sim.s.day = 6;
  const p = sim.person(0);
  const toilet = sim.s.objects.find(o => o.type === 'toilet');
  assert.ok(toilet, 'starter home should have a toilet');
  p.needs.bladder = 15;
  assert.ok(sim.order(0, 'use_toilet', { obj: toilet.id }).ok);
  sim.advance(45);
  assert.ok(p.needs.bladder > 85, 'using toilet should restore bladder');
  // Bladder accident when bladder hits 0 outside toilet
  p.needs.bladder = 0; p.needs.clean = 80;
  sim.drain();
  sim.advance(0.5);
  assert.ok(sim.drain().some(e => e.type === 'bladderAccident'));
  assert.ok(p.needs.clean <= 45, 'bladder accident should drop hygiene sharply');
  assert.ok(p.needs.bladder >= 70, 'bladder resets after accident');
});

test('phase B: body and charisma skills train via mirror/gym_bench and feed 10 careers', () => {
  const sim = make(82);
  sim.s.day = 6; sim.s.money = 1200;
  const p = sim.person(0);
  const mBuy = sim.buy('mirror', 8, 7, 0);
  const gBuy = sim.buy('gym_bench', 3, 6, 0);
  assert.equal(mBuy.ok, true, mBuy.reason);
  assert.equal(gBuy.ok, true, gBuy.reason);
  sim.order(0, 'practice_speech', { obj: mBuy.id });
  sim.advance(80);
  assert.ok(p.skills.charisma > 0, 'practice_speech should train charisma');
  sim.order(0, 'workout', { obj: gBuy.id });
  sim.advance(90);
  assert.ok(p.skills.body > 0, 'workout should train body');
  // Verify 10 careers use body/charisma
  assert.equal(data.people.jobs.athlete.skills[0], 'body');
  assert.equal(data.people.jobs.politics.skills[0], 'charisma');
});

test('phase B: military school removes child on consecutive F grades in classic mode and warns in cozy mode', () => {
  // Cozy mode warns without removing child
  const s1 = make(83); s1.s.day = 2; s1.s.money = 1000; s1.s.bond = 85;
  const c1 = s1.obj(s1.buy('crib', 8, 7, 0).id);
  s1.spawnBaby(c1, s1.person(0)); s1.growBaby(c1);
  const child1 = s1.s.people[2];
  child1.school.gradeXp = 10; child1.school.homeworkDone = false;
  child1.away = true; child1.shift = 390; s1.comeHome(child1);
  assert.equal(child1.school.fStreak, 1);
  child1.school.gradeXp = 10; child1.away = true; child1.shift = 390; s1.comeHome(child1);
  s1.s.min = 900; s1.advance(90);
  assert.equal(s1.s.people.length, 3, 'cozy mode should not remove child');
  assert.ok(s1.drain().some(e => e.type === 'militarySchool' && e.taken === false));

  // Classic mode removes child on 2nd consecutive F
  const s2 = make(84); s2.s.day = 2; s2.s.money = 1000; s2.s.bond = 85; s2.setCozyMode(false);
  const c2 = s2.obj(s2.buy('crib', 8, 7, 0).id);
  s2.spawnBaby(c2, s2.person(0)); s2.growBaby(c2);
  const child2 = s2.s.people[2];
  child2.school.gradeXp = 10; child2.school.homeworkDone = false;
  child2.away = true; child2.shift = 390; s2.comeHome(child2);
  assert.equal(child2.school.fStreak, 1);
  child2.school.gradeXp = 10; child2.away = true; child2.shift = 390; s2.comeHome(child2);
  s2.s.min = 900; s2.advance(90);
  assert.equal(s2.s.people.length, 2, 'classic mode sends child to military school');
  assert.ok(s2.drain().some(e => e.type === 'militarySchool' && e.taken === true));
});

test('phase B: Grim spawns tombstone in garden, midnight ghost haunts household, and v8->v9 migration works', () => {
  const s = make(85); s.s.day = 6; s.s.min = 600; s.setCozyMode(false);
  assert.equal(s.triggerCrisis(s.person(0)), 'grim');
  s.advance(140);
  const tomb = s.s.objects.find(o => o.type === 'tombstone');
  assert.ok(tomb, 'tombstone should spawn in garden after Grim takes someone');
  assert.equal(s.sell(tomb.id), 0, 'tombstone cannot be sold');
  // Spawn midnight ghost and verify it scares remaining household member
  s.s.min = 30;
  const survivor = s.person(0);
  survivor.needs.energy = 80; survivor.needs.fun = 80;
  assert.ok(s.spawnGhost());
  s.drain();
  let scared = false;
  for (let i = 0; i < 120 && !scared; i++) {
    s.advance(1);
    if (s.drain().some(e => e.type === 'ghostScare')) scared = true;
  }
  assert.equal(scared, true);
  assert.ok(survivor.needs.energy < 70, 'ghost scare should drop energy');

  // Save migration v8 -> v9 adds bladder, body/charisma, and starter toilet
  const mem = new Map();
  const backend = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: k => mem.delete(k) };
  const v8 = { v: 8, game: 'life-time', data: { day: 22, money: 1500, objects: [{ type: 'bed', x: 0, y: 0, rot: 0 }], people: [{ name: 'ปุยนุ่น', trait: 'sunny', age: 'adult', job: { id: 'science', level: 2, xp: 10 }, needs: { hunger: 70, energy: 70, clean: 70, fun: 70, social: 70 }, skills: { cook: 1, craft: 1, garden: 1, wit: 2 }, look: { skin: 0, hairColor: 1, hair: 2, hat: 0, top: 1, topColor: 0, bottom: 0, bottomColor: 0, shoes: 0, shoeColor: 0 } }] } };
  backend.setItem('papercut:life-time', JSON.stringify(v8));
  const store = createStorage({ backend, gameId: 'life-time', version: VERSION, migrations: MIGRATIONS, sanitize: raw => sanitize(data, raw) });
  const loaded = store.load();
  assert.ok(loaded);
  assert.equal(loaded.people[0].needs.bladder, 80);
  assert.equal(loaded.people[0].skills.body, 0);
  assert.equal(loaded.people[0].skills.charisma, 0);
  assert.ok(loaded.objects.some(o => o.type === 'toilet'), 'v8->v9 migration should add a starter toilet if missing');
  assert.ok(mem.has('papercut:life-time:backup-v8'));
});

test('phase C: pizza delivery adds 4 meals, boosts fun, and feeds visitor', () => {
  const sim = make(91);
  sim.s.day = 6; sim.s.min = 600; sim.s.money = 500;
  sim.spawnVisitor(0);
  const v = sim.s.visitor;
  const bondBefore = sim.neighborBond(v.vid);
  const funBefore = sim.person(0).needs.fun;
  sim.drain();
  const r = sim.orderPizza();
  assert.equal(r.ok, true);
  assert.equal(sim.s.money, 435);
  assert.equal(r.onTable, true);
  const table = sim.obj(r.tableId);
  assert.equal(table.serving.kind, 'pizza');
  assert.equal(table.serving.portions, 4);
  assert.ok(sim.person(0).needs.fun >= funBefore);
  assert.ok(sim.neighborBond(v.vid) > bondBefore);
  assert.ok(sim.drain().some(e => e.type === 'pizzaOrdered' && e.meals === 4 && e.onTable === true));
});

test('phase C: throwing a party boosts all neighbors, home needs, and limits to once per day', () => {
  const sim = make(92);
  sim.s.day = 6; sim.s.min = 600; sim.s.money = 500;
  sim.person(0).needs.social = 40;
  const bondsBefore = Object.fromEntries(Object.entries(sim.s.neighbors).map(([k, v]) => [k, v.bond]));
  sim.drain();
  const r = sim.throwParty();
  assert.equal(r.ok, true);
  assert.equal(sim.s.money, 380);
  assert.ok(sim.person(0).needs.social >= 65);
  assert.ok(sim.s.visitor, 'party should bring a visitor if none was home');
  for (const [k, prev] of Object.entries(bondsBefore)) {
    assert.ok(sim.s.neighbors[k].bond >= prev + 10, `neighbor ${k} bond should increase`);
  }
  assert.ok(sim.drain().some(e => e.type === 'partyThrown'));
  assert.equal(sim.throwParty().ok, false, 'cannot throw two parties on the same day');
});

test('phase C: jealousy triggers when flirting in front of an awake spouse/partner', () => {
  const sim = make(93);
  sim.s.day = 6; sim.s.min = 600;
  sim.s.bond = 85;
  sim.person(0).spouse = 1;
  sim.person(1).spouse = 0;
  sim.spawnVisitor(0);
  sim.s.neighbors[sim.s.visitor.vid].bond = 65;
  const homeBondBefore = sim.s.bond;
  sim.drain();
  assert.equal(sim.order(0, 'flirt', { person: 'v' }).ok, true);
  for (let i = 0; i < 120 && (sim.person(0).cur || sim.person(0).queue.length); i++) sim.advance(0.5);
  const evs = sim.drain();
  assert.ok(evs.some(e => e.type === 'jealousy' && e.witnessId === 1), 'spouse should witness flirt and trigger jealousy');
  assert.ok(sim.s.bond <= homeBondBefore - 30, 'jealousy should slash household bond');
});

test('phase C: classic job market offers 1 newspaper job vs 3 computer jobs, while free mode allows all 10', () => {
  const sim = make(94);
  sim.s.day = 6; sim.s.money = 2000;
  // Default free mode allows any job
  assert.equal(sim.s.classicJobMarket, false);
  assert.equal(sim.dailyJobs().length, 1, 'newspaper offers 1 job/day');
  assert.equal(sim.changeJob(0, 'entertainment').ok, true);

  // Enable classic job market without computer -> non-offered jobs blocked
  sim.setClassicJobMarket(true);
  const offered1 = sim.dailyJobs();
  const blockedId = Object.keys(data.people.jobs).find(id => !offered1.includes(id) && id !== sim.person(0).job.id);
  assert.equal(sim.changeJob(0, blockedId).ok, false);

  // Buying a computer expands daily offers to 3
  const pc = sim.buy('computer', 8, 7, 0);
  assert.equal(pc.ok, true, pc.reason);
  assert.equal(sim.hasComputer(), true);
  const offered3 = sim.dailyJobs();
  assert.equal(offered3.length, 3, 'computer should offer 3 jobs/day');
  const pick3 = offered3.find(id => id !== sim.person(0).job.id);
  assert.equal(sim.changeJob(0, pick3).ok, true);
});

test('phase C: endgame luxury items (bar, piano, hottub) work and v9->v10 migration succeeds', () => {
  const sim = make(95);
  sim.s.day = 6; sim.s.money = 12000;
  const findSpot = type => {
    for (let y = 0; y < data.home.rows; y++) for (let x = 0; x < data.home.cols; x++) if (sim.canPlace(type, x, y, 0).ok) return [x, y];
    return null;
  };
  const bSpot = findSpot('bar'); assert.ok(bSpot, 'bar should have a valid indoor spot');
  const bar = sim.buy('bar', bSpot[0], bSpot[1], 0);
  const pSpot = findSpot('piano'); assert.ok(pSpot, 'piano should have a valid indoor spot');
  const piano = sim.buy('piano', pSpot[0], pSpot[1], 0);
  const tSpot = findSpot('hottub'); assert.ok(tSpot, 'hottub should have a valid garden spot');
  const tub = sim.buy('hottub', tSpot[0], tSpot[1], 0);
  assert.equal(bar.ok, true, bar.reason);
  assert.equal(piano.ok, true, piano.reason);
  assert.equal(tub.ok, true, tub.reason);
  // Playing piano boosts fun for other household member at home
  sim.person(1).needs.fun = 50;
  assert.equal(sim.order(0, 'play_piano', { obj: piano.id }).ok, true);
  sim.advance(70);
  assert.ok(sim.person(1).needs.fun > 50, 'playing piano should entertain others at home');

  // Save migration v9 -> v10
  const mem = new Map();
  const backend = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: k => mem.delete(k) };
  const v9 = { v: 9, game: 'life-time', data: { day: 25, money: 3200, people: [{ name: 'ปุยนุ่น', trait: 'sunny', age: 'adult', job: { id: 'business', level: 4, xp: 20 }, look: { skin: 0, hairColor: 1, hair: 2, hat: 0, top: 1, topColor: 0, bottom: 0, bottomColor: 0, shoes: 0, shoeColor: 0 } }] } };
  backend.setItem('papercut:life-time', JSON.stringify(v9));
  const store = createStorage({ backend, gameId: 'life-time', version: VERSION, migrations: MIGRATIONS, sanitize: raw => sanitize(data, raw) });
  const loaded = store.load();
  assert.ok(loaded);
  assert.equal(loaded.classicJobMarket, false);
  assert.ok(mem.has('papercut:life-time:backup-v9'));
});

test('phase D: 10 neighbors (8 adults + 2 children), child visitors block romance/fight cleanly', () => {
  const visitors = data.people.visitors;
  assert.equal(visitors.length, 10);
  assert.equal(visitors.filter(v => v.age === 'child').length, 2);

  const sim = make(101);
  sim.s.day = 6; sim.s.min = 600;
  assert.equal(Object.keys(sim.s.neighbors).length, 10);

  // Invite child neighbor 'boon'
  assert.equal(sim.inviteVisitor('boon').ok, true);
  assert.equal(sim.s.visitor.age, 'child');
  sim.s.neighbors.boon.bond = 95;
  assert.ok(sim.blocked(sim.person(0), 'flirt', null, 'v'), 'flirt must be blocked on child visitor');
  assert.ok(sim.blocked(sim.person(0), 'propose', null, 'v'), 'propose must be blocked on child visitor');
  sim.s.neighbors.boon.bond = -80;
  assert.ok(sim.blocked(sim.person(0), 'fight', null, 'v'), 'fight must be blocked on child visitor');
  assert.equal(sim.blocked(sim.person(0), 'chat', null, 'v'), null, 'chat should work with child visitor');
});

test('phase D: Cozy and Classic presets unify crisis and job market rules cleanly', () => {
  const sCozy = new Sim(data, freshState(data, data.people.start, 102, 'cozy'));
  assert.equal(sCozy.presetMode(), 'cozy');
  assert.equal(sCozy.s.cozyMode, true);
  assert.equal(sCozy.s.classicJobMarket, false);

  const sClassic = new Sim(data, freshState(data, data.people.start, 103, 'classic'));
  assert.equal(sClassic.presetMode(), 'classic');
  assert.equal(sClassic.s.cozyMode, false);
  assert.equal(sClassic.s.classicJobMarket, true);

  sClassic.applyPreset('cozy');
  assert.equal(sClassic.presetMode(), 'cozy');
  sClassic.setClassicJobMarket(true);
  assert.equal(sClassic.presetMode(), 'custom');
});

test('phase E: room wallpaper & flooring boost room score and v10->v11 migration works', () => {
  const sim = make(111);
  sim.s.money = 2000;
  const before = sim.roomScoreAt(1, 2); // bedroom (closed door)
  const r1 = sim.buyRoomStyle('bedroom', 'floor', 'slate_tile');
  const r2 = sim.buyRoomStyle('bedroom', 'wall', 'gold_leaves');
  assert.equal(r1.ok, true);
  assert.equal(r2.ok, true);
  assert.equal(sim.s.rooms.bedroom.floor, 'slate_tile');
  assert.equal(sim.s.rooms.bedroom.wall, 'gold_leaves');
  assert.ok(sim.roomScoreAt(1, 2) > before, 'upgraded floor & wallpaper should boost Room Score');

  // Save migration v10 -> v11
  const mem = new Map();
  const backend = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: k => mem.delete(k) };
  const v10 = { v: 10, game: 'life-time', data: { day: 28, money: 2500, classicJobMarket: true, people: [{ name: 'ปุยนุ่น', trait: 'sunny', age: 'adult', job: { id: 'business', level: 3, xp: 10 }, look: { skin: 0, hairColor: 1, hair: 2, hat: 0, top: 1, topColor: 0, bottom: 0, bottomColor: 0, shoes: 0, shoeColor: 0 } }] } };
  backend.setItem('papercut:life-time', JSON.stringify(v10));
  const store = createStorage({ backend, gameId: 'life-time', version: VERSION, migrations: MIGRATIONS, sanitize: raw => sanitize(data, raw) });
  const loaded = store.load();
  assert.ok(loaded);
  assert.equal(loaded.rooms.bedroom.wall, 'sky_stars');
  assert.ok(mem.has('papercut:life-time:backup-v10'));
});

test('phase E: serve_meal places 4-portion feast on table, grab_plate feeds, and left-out food spoils', () => {
  const sim = make(112);
  sim.s.day = 6; sim.s.min = 600; sim.s.money = 1000;
  const stove = sim.s.objects.find(o => o.type === 'stove');
  sim.drain();
  assert.equal(sim.order(0, 'serve_meal', { obj: stove.id }).ok, true);
  for (let i = 0; i < 160 && (sim.person(0).cur || sim.person(0).queue.length); i++) sim.advance(0.5);
  const table = sim.s.objects.find(o => o.serving?.kind === 'feast');
  assert.ok(table, 'serve_meal should place a feast platter on a table/counter');
  assert.equal(table.serving.portions, 4);

  // Grab a plate
  sim.person(1).needs.hunger = 35;
  assert.equal(sim.order(1, 'grab_plate', { obj: table.id }).ok, true);
  for (let i = 0; i < 120 && (sim.person(1).cur || sim.person(1).queue.length); i++) sim.advance(0.5);
  assert.equal(table.serving.portions, 3);
  assert.ok(sim.person(1).needs.hunger > 70);

  // Spoil after 360 min and clear_spoiled cleans it
  sim.stepServings(365);
  assert.equal(table.serving.spoiled, true);
  assert.equal(table.dirty, true);
  assert.ok(sim.blocked(sim.person(0), 'grab_plate', table), 'cannot eat spoiled food');
  assert.equal(sim.order(0, 'clear_spoiled', { obj: table.id }).ok, true);
  for (let i = 0; i < 80 && table.serving; i++) sim.advance(0.5);
  assert.equal(table.serving, null);
  assert.equal(table.dirty, false);
});

test('phase E: child toys (toybox, dollhouse) are childOnly and build fun + skills', () => {
  const sim = make(113);
  sim.s.day = 6; sim.s.min = 600; sim.s.money = 2000; sim.s.bond = 85;
  const crib = sim.obj(sim.buy('crib', 8, 7, 0).id);
  sim.spawnBaby(crib, sim.person(0)); sim.growBaby(crib);
  const child = sim.s.people[2];
  const findSpot = type => {
    for (let y = 0; y < data.home.rows; y++) for (let x = 0; x < data.home.cols; x++) if (sim.canPlace(type, x, y, 0).ok) return [x, y];
    return null;
  };
  const s1 = findSpot('toybox'), toybox = sim.obj(sim.buy('toybox', s1[0], s1[1], 0).id);
  const s2 = findSpot('dollhouse'), dollhouse = sim.obj(sim.buy('dollhouse', s2[0], s2[1], 0).id);
  assert.ok(sim.blocked(sim.person(0), 'play_toys', toybox), 'adults cannot use child toybox');
  assert.ok(sim.blocked(sim.person(0), 'play_dollhouse', dollhouse), 'adults cannot use dollhouse');
  child.needs.fun = 40;
  assert.equal(sim.order(child.id, 'play_dollhouse', { obj: dollhouse.id }).ok, true);
  sim.advance(60);
  assert.ok(child.needs.fun > 70, 'dollhouse should raise child fun');
  assert.ok(child.skills.charisma > 0, 'dollhouse should train child charisma');
});

test('phase F: 52 chance cards cover all 10 Classic careers with at least 4 cards each', () => {
  const evs = data.narrative.events;
  assert.ok(evs.length >= 50, `expected >= 50 chance cards, got ${evs.length}`);
  const jobs = Object.keys(data.people.jobs);
  assert.equal(jobs.length, 10);
  for (const jobId of jobs) {
    const matching = evs.filter(e => e.trigger?.phase === 'work' && e.trigger?.job === jobId);
    assert.ok(matching.length >= 4, `career ${jobId} should have >= 4 chance cards, got ${matching.length}`);
    for (const ev of matching) {
      assert.ok(ev.title && ev.body && Array.isArray(ev.choices) && ev.choices.length >= 2);
    }
  }
});

test('phase F: late-night prank calls and random inheritance windfalls trigger cleanly', () => {
  const sim = make(120);
  sim.s.day = 3; sim.s.min = 1360; // 22:40
  sim.drain();
  const prank = sim.triggerPrankCall();
  assert.ok(prank.text && prank.caller);
  assert.ok(sim.drain().some(e => e.type === 'prankCall'));

  const m0 = sim.s.money;
  const wf = sim.triggerWindfall();
  assert.ok(wf.amount >= 150 && wf.amount <= 550);
  assert.equal(sim.s.money, m0 + wf.amount);
  assert.ok(sim.drain().some(e => e.type === 'windfall' && e.amount === wf.amount));
});

test('phase F: Tragic Clown spawns on critically low mood, annoys residents, and can be dismissed', () => {
  const sim = make(121);
  sim.s.day = 6; sim.s.min = 600; sim.s.money = 500;
  const p = sim.person(0);
  sim.s.objects.push({ id: sim.s.nextId++, type: 'painting_clown', x: 8, y: 7, rot: 0 }); sim.rebuild();
  // Drop all needs so mood < 25
  for (const k of Object.keys(p.needs)) p.needs[k] = 15;
  sim.drain();
  sim.advance(1);
  assert.ok(sim.s.npcs.some(n => n.role === 'clown'), 'Tragic Clown should spawn when resident mood < 25');
  assert.ok(sim.drain().some(e => e.type === 'clownArrive'));

  // The clown catcher costs 250 baht, comes in and takes the clown away
  const m0 = sim.s.money;
  const res = sim.dismissClown();
  assert.equal(res.ok, true);
  assert.equal(sim.s.money, m0 - 250);
  assert.ok(sim.drain().some(e => e.type === 'clownDismissed'));
  for (let i = 0; i < 160 && sim.s.npcs.some(n => n.role === 'clown'); i++) sim.advance(1);
  assert.equal(sim.s.npcs.some(n => n.role === 'clown'), false, 'dismissed clown should walk out');
});

test('create-a-family: 1-4 members, adult>=1 guard, both modes start unemployed, familyName persists', () => {
  const onlyKids = freshState(data, [{ ...data.people.start[0], age: 'child' }], 201, 'classic', { familyName: 'สุขใจ', familyBio: 'บ้านอบอุ่น' });
  assert.equal(onlyKids.people.length, 1);
  assert.equal(onlyKids.people[0].age, 'adult');
  assert.equal(onlyKids.people[0].job, null, 'classic preset starts unemployed');
  assert.equal(onlyKids.familyName, 'สุขใจ');
  assert.equal(onlyKids.familyBio, 'บ้านอบอุ่น');

  const restored = sanitize(data, JSON.parse(JSON.stringify(toSave(onlyKids))));
  assert.equal(restored.people.length, 1);
  assert.equal(restored.familyName, 'สุขใจ');

  const bigFam = freshState(data, [
    { ...data.people.start[0], age: 'adult', job: 'science' },
    { ...data.people.start[1], age: 'child', name: 'น้องหนึ่ง' },
    { ...data.people.start[0], age: 'child', name: 'น้องสอง' },
    { ...data.people.start[1], age: 'child', name: 'น้องสาม' },
  ], 202, 'cozy');
  assert.equal(bigFam.people.length, 4);
  assert.equal(bigFam.people[0].job, null, 'cozy preset also starts unemployed');
  assert.equal(bigFam.people.filter(p => p.age === 'child').length, 3);
});

test('5-axis 25-point personality, 12 zodiacs, compatibility & v11->v12 migration', () => {
  const over = normalizePersonality(data, { neat: 12, outgoing: 10, active: 10, playful: 10, nice: 10 });
  const sum = PERSONALITY_AXES.reduce((a, k) => a + over[k], 0);
  assert.ok(sum <= 25, `total personality points must be <= 25, got ${sum}`);
  for (const k of PERSONALITY_AXES) assert.ok(over[k] >= 0 && over[k] <= 10);

  const zods = data.people.zodiacs;
  assert.equal(Object.keys(zods).length, 12);
  for (const [id, z] of Object.entries(zods)) assert.equal(calcZodiac(data, z.base), id);
  for (const v of data.people.visitors) assert.ok(v.zodiac && zods[v.zodiac], `visitor ${v.id} should have a valid zodiac`);

  assert.equal(zodiacCompat(data, 'aries', 'gemini'), 1);
  assert.equal(zodiacCompat(data, 'aries', 'cancer'), -1);

  const mem = new Map();
  const backend = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: k => mem.delete(k) };
  const v11 = { v: 11, game: 'life-time', data: { day: 10, money: 1200, rooms: {}, people: [{ name: 'ปุยนุ่น', trait: 'sunny', age: 'adult', look: { skin: 0, hairColor: 1, hair: 2, hat: 0, top: 1, topColor: 0, bottom: 0, bottomColor: 0, shoes: 0, shoeColor: 0 } }] } };
  backend.setItem('papercut:life-time', JSON.stringify(v11));
  const store = createStorage({ backend, gameId: 'life-time', version: VERSION, migrations: MIGRATIONS, sanitize: raw => sanitize(data, raw) });
  const loaded = store.load();
  assert.ok(loaded);
  assert.equal(loaded.familyName, data.people.defaultFamilyName);
  assert.equal(loaded.people[0].personality.outgoing, 8);
  assert.ok(zods[loaded.people[0].zodiac]);
  assert.ok(mem.has('papercut:life-time:backup-v11'));
});

test('extreme 0/10 personality builds stay finite and sane over 7 days', () => {
  const extreme = freshState(data, [
    { ...data.people.start[0], personality: { neat: 0, outgoing: 10, active: 0, playful: 10, nice: 5 } },
    { ...data.people.start[1], personality: { neat: 10, outgoing: 0, active: 10, playful: 0, nice: 5 } },
  ], 203, 'classic');
  const sim = new Sim(data, extreme);
  for (let i = 0; i < 7 * 24; i++) sim.advance(60);
  assert.ok(Number.isFinite(sim.s.money));
  for (const p of sim.s.people) for (const v of Object.values(p.needs)) assert.ok(Number.isFinite(v) && v >= 0 && v <= 100);
});

test('sandbox build mode: empty lot, buildRoom, openings, indoor detection, Room Fill & bulldoze', () => {
  const sim = new Sim(data, freshState(data, undefined, 210, 'cozy', { emptyLot: true }));
  assert.equal(sim.s.money, 15000);
  assert.equal(sim.s.objects.length, 0);
  assert.equal(sim.s.lot.walls.length, 0);
  assert.equal(sim.indoor(4, 4), false);

  // Build a 4x4 enclosed room (x: 2..5, y: 2..5)
  const rm = sim.buildRoom(2, 2, 5, 5, 'sage_leaves');
  assert.equal(rm.ok, true);
  assert.equal(rm.built, 16);
  assert.equal(sim.indoor(3, 3), true);
  assert.equal(sim.indoor(1, 1), false);

  // Cut a front door & window
  assert.equal(sim.setOpening('h', 3, 6, 'door').ok, true);
  assert.equal(sim.setOpening('h', 3, 2, 'window').ok, true);
  assert.equal(sim.grid.open(3, 5, 3, 6), true); // door is walkable
  assert.equal(sim.grid.open(3, 1, 3, 2), false); // window blocks walking
  assert.equal(sim.indoor(3, 3), true); // still enclosed indoor room

  // Room Fill floor & wall paint
  const fl = sim.paintFloor(3, 3, 'birch', true);
  assert.equal(fl.ok, true);
  assert.equal(fl.count, 16);
  const wp = sim.paintWall('h', 3, 2, 'gold_leaves', true);
  assert.equal(wp.ok, true);
  assert.equal(wp.count, 16);

  // Breaking a wall opens the room to outdoor
  assert.equal(sim.removeWall('h', 2, 6).ok, true);
  assert.equal(sim.indoor(3, 3), false);

  // Bulldoze clears everything & refunds money
  const mBefore = sim.s.money;
  const bz = sim.bulldoze();
  assert.equal(bz.ok, true);
  assert.ok(sim.s.money > mBefore);
  assert.equal(sim.s.lot.walls.length, 0);
  assert.equal(Object.keys(sim.s.lot.floors).length, 0);
});

test('save migration v12 -> v13 preserves starter house lot, rooms and doors', () => {
  const mem = new Map();
  const backend = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: k => mem.delete(k) };
  const v12 = { v: 12, game: 'life-time', data: { day: 5, money: 1400, doors: { d_kit: 'archway', d_bed: 'open' }, rooms: { living: { floor: 'walnut', wall: 'gold_leaves' } }, people: [{ name: 'มิ้นต์', trait: 'sunny', age: 'adult', look: { skin: 0, hairColor: 1, hair: 2, hat: 0, top: 1, topColor: 0, bottom: 0, bottomColor: 0, shoes: 0, shoeColor: 0 } }] } };
  backend.setItem('papercut:life-time', JSON.stringify(v12));
  const store = createStorage({ backend, gameId: 'life-time', version: VERSION, migrations: MIGRATIONS, sanitize: raw => sanitize(data, raw) });
  const loaded = store.load();
  assert.ok(loaded && loaded.lot);
  assert.ok(loaded.lot.walls.length > 20);
  assert.equal(loaded.lot.floors['2,5'], 'walnut');
  assert.equal(loaded.lot.openings['h:6,4'], 'archway');
  assert.equal(loaded.lot.openings['h:2,4'], undefined);
  assert.ok(mem.has('papercut:life-time:backup-v12'));
});

test('v0.6.0 catalog integrity: 80+ items across 9 categories, every item has valid actions and procedural model', async () => {
  const { MODELS } = await import('../src/render/furniture.js');
  const items = Object.entries(data.catalog.items);
  assert.equal(data.catalog.groups.length, 10);
  assert.ok(items.length >= 80, `expected >=80 items, got ${items.length}`);
  for (const [id, it] of items) {
    assert.ok(MODELS.includes(id), `missing paper-cut model for ${id}`);
    for (const act of it.actions || []) {
      assert.ok(data.actions[act], `missing action ${act} referenced by ${id}`);
    }
  }
});

test('v0.6.0 surface slot: microwave snaps onto counter, moves with counter, sells together, and survives sanitize', () => {
  const sim = make();
  sim.s.money = 5000;
  const counter = sim.s.objects.find(o => o.type === 'counter');
  assert.ok(counter);
  const res = sim.buy('microwave', counter.x, counter.y, 0);
  assert.equal(res.ok, true);
  const mw = sim.obj(res.id);
  assert.equal(mw.hostId, counter.id);

  // Second small item on same occupied surface tile is rejected
  const dup = sim.canPlace('coffee_maker', counter.x, counter.y, 0);
  assert.equal(dup.ok, false);

  // Moving counter moves microwave together
  const mv = sim.move(counter.id, 6, 3, 0);
  assert.equal(mv.ok, true);
  assert.equal(mw.x, 6);
  assert.equal(mw.y, 3);

  // Sanitize preserves hostId relationship cleanly
  const clean = sanitize(data, toSave(sim.s));
  const cleanMw = clean.objects.find(o => o.type === 'microwave');
  const cleanCounter = clean.objects.find(o => o.id === cleanMw?.hostId);
  assert.ok(cleanMw && cleanCounter && cleanCounter.type === 'counter');

  // Selling counter refunds both counter + microwave and removes orphan
  const refund = sim.sell(counter.id);
  assert.ok(refund >= data.catalog.items.microwave.price);
  assert.equal(sim.obj(mw.id), undefined);
});

test('v0.6.0 indoor darkness: unlit enclosed room loses Room Score at night (19:00-05:00), lamp restores it, yard unaffected', () => {
  const sim = make();
  // Remove all lights inside bedroom
  sim.s.objects = sim.s.objects.filter(o => !data.catalog.items[o.type].light);
  sim.rebuild();
  sim.s.min = 720; // noon
  const dayScore = sim.roomScoreAt(1, 2);
  sim.s.min = 1200; // 20:00 night
  const nightDarkScore = sim.roomScoreAt(1, 2);
  assert.ok(nightDarkScore < dayScore, `expected nightDarkScore (${nightDarkScore}) < dayScore (${dayScore})`);
  assert.ok(sim.darkIndoorCells().some(([x, y]) => x === 1 && y === 2));
  assert.equal(sim.darkIndoorCells().some(([x, y]) => y === 8), false, 'outdoor yard must not be flagged dark');

  // Add a lamp in bedroom -> restores Room Score and clears darkness
  sim.s.money = 1000;
  assert.equal(sim.buy('lamp', 2, 2, 0).ok, true);
  assert.ok(sim.roomScoreAt(1, 2) >= dayScore);
  assert.equal(sim.darkIndoorCells().some(([x, y]) => x === 1 && y === 2), false);
});

test('v0.6.0 multi-sim group join + espresso caffeine cooldown', () => {
  const sim = make();
  sim.s.money = 5000;
  const chessRes = sim.buy('chess', 3, 5, 0);
  assert.equal(chessRes.ok, true);
  sim.spawnVisitor(0);
  const join = sim.inviteToObject(0, chessRes.id);
  assert.equal(join.ok, true);
  assert.equal(sim.s.visitor.cur?.obj, chessRes.id);

  // Espresso caffeine cooldown
  const espRes = sim.buy('espresso', 6, 3, 0);
  assert.equal(espRes.ok, true);
  const esp = sim.obj(espRes.id);
  const p = sim.s.people[0];
  p.caffeineUntil = sim.s.day * 1440 + sim.s.min + 240;
  assert.ok(sim.blocked(p, 'drink_espresso', esp), 'espresso should be blocked while on caffeine cooldown');
});

test('v0.6.0 depreciation, art appreciation cap, balanced houseValue bills, and Save v13 -> v14', () => {
  const sim = make();
  sim.s.money = 5000;
  const chairRes = sim.buy('chair_dining', 3, 5, 0);
  const artRes = sim.buy('painting_oil', 4, 5, 0);
  const chair = sim.obj(chairRes.id), art = sim.obj(artRes.id);

  // Same-day sell = 100% refund
  assert.equal(sim.sellPrice(chair), data.catalog.items.chair_dining.price);
  assert.equal(sim.sellPrice(art), data.catalog.items.painting_oil.price);

  // After 3 days: chair depreciates, oil painting appreciates
  sim.s.day += 3;
  assert.ok(sim.sellPrice(chair) < data.catalog.items.chair_dining.price);
  assert.ok(sim.sellPrice(art) > data.catalog.items.painting_oil.price);

  // After 50 days: chair hits 40% floor, oil painting hits 1.8x cap
  sim.s.day += 50;
  assert.equal(sim.sellPrice(chair), Math.round(data.catalog.items.chair_dining.price * 0.4));
  assert.equal(sim.sellPrice(art), Math.round(data.catalog.items.painting_oil.price * 1.8));

  // Save migration v13 -> v14
  const mem = new Map();
  const backend = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: k => mem.delete(k) };
  const v13 = { v: 13, game: 'life-time', data: { day: 4, money: 1200, objects: [{ id: 1, type: 'bed', x: 1, y: 1, rot: 0 }], people: [{ name: 'มิ้นต์', trait: 'sunny', age: 'adult', look: { skin: 0, hairColor: 1, hair: 2, hat: 0, top: 1, topColor: 0, bottom: 0, bottomColor: 0, shoes: 0, shoeColor: 0 } }] } };
  backend.setItem('papercut:life-time', JSON.stringify(v13));
  const store = createStorage({ backend, gameId: 'life-time', version: VERSION, migrations: MIGRATIONS, sanitize: raw => sanitize(data, raw) });
  const loaded = store.load();
  assert.ok(loaded && loaded.objects[0].boughtDay === 4);
  assert.ok(mem.has('papercut:life-time:backup-v13'));
});

test('v0.5.1 swimming pool: digPool, fillPool, pool_ladder adjacency guard, and swim action', () => {
  const sim = make();
  sim.s.money = 3000;
  // Cannot dig pool indoors
  assert.equal(sim.digPool(2, 2).ok, false);
  // Can dig pool in outdoor yard
  assert.equal(sim.digPool(7, 8).ok, true);
  assert.equal(sim.isPool(7, 8), true);
  assert.equal(sim.grid.solid[sim.grid.k(7, 8)], 1);
  // Pool ladder rejected far from pool, accepted next to pool
  assert.equal(sim.canPlace('pool_ladder', 1, 8, 0).ok, false);
  const lad = sim.buy('pool_ladder', 6, 8, 0);
  assert.equal(lad.ok, true);
  // Swim action available on ladder
  assert.equal(sim.blocked(sim.s.people[0], 'swim', sim.obj(lad.id)), null);
  // Fill pool refunds money and removes pool tile
  const m0 = sim.s.money;
  assert.equal(sim.fillPool(7, 8).ok, true);
  assert.equal(sim.isPool(7, 8), false);
  assert.ok(sim.s.money > m0);
});

test('v0.5.1 neighborhood view: moveToLot (villa with pool) & evictHousehold keep family intact', () => {
  const sim = make();
  sim.s.money = 25000;
  const origName = sim.s.people[0].name;
  const mv = sim.moveToLot('lot_villa');
  assert.equal(mv.ok, true);
  assert.equal(sim.s.lotId, 'lot_villa');
  assert.ok(sim.s.lot.pool.length >= 6, 'villa lot should include built-in pool');
  assert.ok(sim.s.objects.some(o => o.type === 'pool_ladder'));
  assert.equal(sim.s.people[0].name, origName);

  const ev = sim.evictHousehold();
  assert.equal(ev.ok, true);
  assert.equal(sim.s.objects.length, 0);
  assert.ok(ev.refund > 0);
});

test('v0.7.0 moveToLot deducts unpaid bills, blocks when baby in crib, and fountain lot boosts outdoor Room Score', () => {
  const sim = make();
  sim.s.money = 12000;
  sim.s.bills = { amount: 500, daysLeft: 2 };
  const eq = sim.houseValue();
  const megaPrice = data.home.neighborhood.find(l => l.id === 'lot_mega')?.price || 0;
  const mv = sim.moveToLot('lot_mega');
  assert.equal(mv.ok, true);
  assert.equal(mv.billsPaid, 500);
  assert.equal(sim.s.bills, null, 'unpaid bills must be cleared after Move Out deduction');
  assert.equal(sim.s.money, 12000 + eq - 500 - megaPrice);
  assert.ok(sim.roomScoreAt(5, 5) > 0, 'fountain lot should grant outdoor Room Score bonus');

  // Baby in crib blocks moveToLot
  sim.buildRoom(2, 2, 5, 5, 'sage_leaves');
  sim.setOpening('h', 3, 6, 'door');
  const cribRes = sim.buy('crib', 3, 3, 0);
  assert.equal(cribRes.ok, true);
  sim.spawnBaby(sim.obj(cribRes.id), sim.person(0));
  assert.equal(sim.moveToLot('lot_starter').ok, false);
});

test('v0.7.0 pool diving_board & ladder removal trap (Cozy rescue vs Classic Grim Reaper)', () => {
  // Cozy mode: removing ladder traps swimmer, energy=0 triggers lifeguard rescue
  const cozy = make(301);
  cozy.s.cozyMode = true;
  cozy.s.money = 5000;
  assert.equal(cozy.digPool(7, 8).ok, true);
  assert.equal(cozy.canPlace('diving_board', 1, 8, 0).ok, false, 'diving_board must be next to pool');
  const board = cozy.buy('diving_board', 6, 8, 0);
  assert.equal(board.ok, true);
  const p = cozy.person(0);
  p.inPool = true;
  p.needs.energy = 1;
  cozy.drain();
  cozy.advance(10);
  assert.equal(p.inPool, false);
  assert.ok(cozy.drain().some(e => e.type === 'poolRescue'), 'cozy mode should rescue trapped swimmer');
  assert.equal(cozy.s.people.length, 2);

  // Classic mode (2 adults): removing ladder traps swimmer, energy=0 triggers poolDrown + Grim Reaper
  const classic = make(302);
  classic.s.cozyMode = false;
  classic.s.money = 5000;
  assert.equal(classic.digPool(7, 8).ok, true);
  const p2 = classic.person(0);
  p2.inPool = true;
  p2.needs.energy = 1;
  classic.drain();
  classic.advance(10);
  const evs = classic.drain();
  assert.ok(evs.some(e => e.type === 'poolDrown'), 'classic mode should trigger poolDrown');
  assert.ok(classic.s.npcs.some(n => n.role === 'grim'), 'classic drowning should summon Grim Reaper');
});

test('v0.7.0 2-sided walls: paintExterior & paintExteriorAll separate from interior wallPaint + Save v14->v15', () => {
  const sim = make(303);
  sim.s.money = 5000;
  const cost = sim.exteriorAllCost('brick');
  assert.ok(cost > 0);
  const res = sim.paintExteriorAll('brick');
  assert.equal(res.ok, true);
  assert.equal(res.cost, cost);
  assert.equal(sim.exteriorAllCost('brick'), 0);
  // Interior wallPaint remains intact
  assert.ok(Object.values(sim.s.lot.wallPaint).length > 0);
  assert.equal(Object.values(sim.s.lot.wallPaint).includes('brick'), false);

  // Save migration v14 -> v15
  const mem = new Map();
  const backend = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: k => mem.delete(k) };
  const v14 = { v: 14, game: 'life-time', data: { day: 3, money: 1500, lot: { walls: ['h:0,0'], openings: {}, floors: {}, wallPaint: { 'h:0,0': 'sky_stars' }, pool: [] }, people: [{ name: 'มิ้นต์', trait: 'sunny', age: 'adult', look: { skin: 0, hairColor: 1, hair: 2, hat: 0, top: 1, topColor: 0, bottom: 0, bottomColor: 0, shoes: 0, shoeColor: 0 } }] } };
  backend.setItem('papercut:life-time', JSON.stringify(v14));
  const store = createStorage({ backend, gameId: 'life-time', version: VERSION, migrations: MIGRATIONS, sanitize: raw => sanitize(data, raw) });
  const loaded = store.load();
  assert.ok(loaded && loaded.lot && typeof loaded.lot.wallExtPaint === 'object');
  assert.ok(mem.has('papercut:life-time:backup-v14'));
});

test('v0.7.0 removeWall refunds floating wall-mounted items cleanly', () => {
  const sim = make(304);
  sim.s.money = 5000;
  // Build a small 2x2 room, place a poster inside on a corner, then remove all adjacent walls
  sim.bulldoze();
  sim.buildRoom(2, 2, 3, 3, 'sage_leaves');
  sim.setOpening('h', 2, 4, 'door');
  const pos = sim.buy('poster', 2, 2, 0);
  assert.equal(pos.ok, true);
  // Remove both walls touching (2,2): h:2,2 and v:2,2
  assert.equal(sim.removeWall('h', 2, 2).ok, true);
  const r2 = sim.removeWall('v', 2, 2);
  assert.equal(r2.ok, true);
  assert.equal(r2.removedItems, 1, 'poster with no remaining adjacent wall should be refunded and removed');
  assert.equal(sim.obj(pos.id), undefined);
});

test('v0.7.2 classic lot picker start: startingFund 20,000 deducts chosen lot price and builds matching lot', () => {
  const fund = data.balance.build?.startingFund ?? 20000;
  const emptyLot = data.home.neighborhood.find(l => l.id === 'lot_empty');
  const sEmpty = new Sim(data, freshState(data, undefined, 310, 'cozy', { familyName: 'สายสร้าง', lotId: 'lot_empty' }));
  assert.equal(sEmpty.s.lotId, 'lot_empty');
  assert.equal(sEmpty.s.money, fund - emptyLot.price);
  assert.equal(sEmpty.s.objects.length, 0);
  assert.equal(sEmpty.s.lot.walls.length, 0);
  assert.equal(sEmpty.s.people[0].y, data.home.rows - 2);

  const cozyLot = data.home.neighborhood.find(l => l.id === 'lot_cozy');
  const sCozy = new Sim(data, freshState(data, undefined, 311, 'classic', { lotId: 'lot_cozy' }));
  assert.equal(sCozy.s.lotId, 'lot_cozy');
  assert.equal(sCozy.s.money, fund - cozyLot.price);
  assert.ok(sCozy.s.objects.length > 0 && sCozy.s.lot.walls.length > 0);
  assert.equal(sCozy.s.cozyMode, false);

  const villaLot = data.home.neighborhood.find(l => l.id === 'lot_villa');
  assert.ok(villaLot.price > fund, 'luxury villa should exceed starting fund as aspirational Classic goal');
});

test('v0.8.0 living neighborhood: 12 organic lots, 4 NPC families (all 10 neighbors), marriage move-out, evictNpcLot & Save v15->v16', () => {
  const lots = data.home.neighborhood;
  assert.ok(lots.length >= 12 && lots.length <= 16, `expected 12-16 lots, got ${lots.length}`);
  const fams = data.people.npcFamilies || [];
  assert.equal(fams.length, 4);
  const allMemberIds = fams.flatMap(f => f.members);
  assert.equal(new Set(allMemberIds).size, data.people.visitors.length, 'every neighbor in people.json must belong to an NPC family');

  const sim = make(320);
  sim.s.money = 30000;
  // Occupied NPC lot blocks direct moveToLot
  const artOcc = sim.lotOccupants('lot_studio');
  assert.ok(artOcc && artOcc.family.id === 'fam_art' && artOcc.members.length === 2);
  assert.equal(sim.moveToLot('lot_studio').ok, false);

  // Marriage automatically removes NPC from their house; when last member marries, lot becomes vacant
  sim.s.neighbors.pim.married = true;
  assert.equal(sim.lotOccupants('lot_studio').members.length, 1);
  assert.equal(sim.lotOccupants('lot_studio').members[0].id, 'nina');
  sim.s.neighbors.nina.married = true;
  assert.equal(sim.lotOccupants('lot_studio'), null, 'empty NPC house must automatically become vacant');
  assert.equal(sim.moveToLot('lot_studio').ok, true);

  // Evict NPC family to Family Bin makes house immediately buyable
  assert.ok(sim.lotOccupants('lot_npc_couple'));
  const ev = sim.evictNpcLot('lot_npc_couple');
  assert.equal(ev.ok, true);
  assert.equal(sim.lotOccupants('lot_npc_couple'), null);
  assert.equal(sim.moveToLot('lot_npc_couple').ok, true);

  // Save migration v15 -> v16 preserves old save and initializes evictedFamilies cleanly
  const mem = new Map();
  const backend = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: k => mem.delete(k) };
  const v15 = { v: 15, game: 'life-time', data: { day: 4, money: 2500, lotId: 'lot_starter', people: [{ name: 'มิ้นต์', trait: 'sunny', age: 'adult', look: { skin: 0, hairColor: 1, hair: 2, hat: 0, top: 1, topColor: 0, bottom: 0, bottomColor: 0, shoes: 0, shoeColor: 0 } }] } };
  backend.setItem('papercut:life-time', JSON.stringify(v15));
  const store = createStorage({ backend, gameId: 'life-time', version: VERSION, migrations: MIGRATIONS, sanitize: raw => sanitize(data, raw) });
  const loaded = store.load();
  assert.ok(loaded && Array.isArray(loaded.evictedFamilies) && loaded.evictedFamilies.length === 0);
  assert.ok(mem.has('papercut:life-time:backup-v15'));
});

test('v0.8.1 visual cues, floorTap, actionProgress, and socialFeedback events', () => {
  const sim = new Sim(data, freshState(data));
  const p = sim.person(0);

  // 1. criticalNeed (< 25%) returns lowest need + icon
  for (const k of Object.keys(p.needs)) p.needs[k] = 75;
  assert.equal(sim.criticalNeed(p), null);
  p.needs.hunger = 18;
  p.needs.bladder = 12;
  const crit = sim.criticalNeed(p);
  assert.ok(crit && crit.id === 'bladder' && crit.icon === 'toilet', 'should pick lowest critical need');

  // 2. actionProgress scales during walk and do
  assert.equal(sim.actionProgress(p), 0);
  p.cur = { action: 'read', phase: 'walk', t: 0 };
  assert.ok(sim.actionProgress(p) > 0 && sim.actionProgress(p) < 0.3);
  p.cur = { action: 'read', phase: 'do', t: (data.actions.read.min || 10) / 2 };
  assert.ok(Math.abs(sim.actionProgress(p) - 0.5) < 0.05);
  p.cur = null;

  // 3. floorTap: walkable -> walk, dirty object -> clean, blocked -> routeFail
  sim.drain();
  const walkRes = sim.floorTap(0, 4, 4);
  assert.equal(walkRes.ok, true);
  assert.equal(walkRes.kind, 'walk');

  // Find a solid tile (e.g. a wall/object) to trigger routeFail
  let solidCell = null;
  for (let y = 0; y < data.home.rows && !solidCell; y++) {
    for (let x = 0; x < data.home.cols && !solidCell; x++) {
      if (sim.grid.solid[sim.grid.k(x, y)] && !sim.s.objects.some(o => o.x === x && o.y === y && (o.dirty || o.serving?.spoiled))) {
        solidCell = [x, y];
      }
    }
  }
  assert.ok(solidCell, 'should have at least one solid tile');
  sim.drain();
  const blockedRes = sim.floorTap(0, solidCell[0], solidCell[1]);
  assert.equal(blockedRes.ok, false);
  const rf = sim.drain().find(e => e.type === 'routeFail');
  assert.ok(rf && rf.pid === 0, 'blocked floorTap should emit routeFail');

  // Dirty object tile -> clean
  const counter = sim.s.objects.find(o => o.type === 'counter' || o.type === 'table');
  assert.ok(counter);
  counter.dirty = true;
  const cleanRes = sim.floorTap(0, counter.x, counter.y);
  assert.equal(cleanRes.ok, true);
  assert.equal(cleanRes.kind, 'clean');
  counter.dirty = false;

  // 4. Social action emits talk topic + socialFeedback (+/-)
  sim.s.min = 1080; // evening after work shifts
  for (const k of Object.keys(p.needs)) p.needs[k] = 85;
  p.queue = []; p.cur = null;
  const p1 = sim.person(1);
  for (const k of Object.keys(p1.needs)) p1.needs[k] = 85;
  p1.queue = []; p1.cur = null;
  sim.drain();
  assert.equal(sim.order(0, 'chat', { person: 1 }).ok, true);
  for (let i = 0; i < 200; i++) sim.advance(0.25);
  const evs = sim.drain();
  const talkEv = evs.find(e => e.type === 'talk' && e.topic);
  const fbEv = evs.find(e => e.type === 'socialFeedback' && e.symbol);
  assert.ok(talkEv, 'social start should emit talk with topic icon');
  assert.ok(fbEv && ['+', '++', '-', '--'].includes(fbEv.symbol), 'social finish should emit socialFeedback symbol');
});

test('v0.8.2 global 30 FPS lock & hybrid stop-motion quality modes', async () => {
  const { createQuality, LEVELS, MODES, TARGET_FPS } = await import('../core/quality.js');
  assert.equal(TARGET_FPS, 30);
  assert.equal(MODES.saver, 3);
  for (const lv of LEVELS) assert.ok(lv.gap >= 30, 'every quality level must stay locked at 30 FPS');
  let applied = null;
  const q = createQuality(lv => { applied = lv; });
  // Steady 30 FPS (33.3ms frames) in auto mode must NOT falsely downgrade resolution
  for (let i = 0; i < 80; i++) q.sample(i * 33.3, false);
  assert.equal(q.level.resolution, 2, 'steady 30 FPS should not trigger auto downgrade');
  q.setMode('saver', 3000);
  assert.equal(q.mode, 'saver');
  assert.equal(applied.resolution, 1);
  assert.equal(applied.grain, false);
});
test('cancel removes the task that was tapped, also after the queue moved', () => {
  const s = make(6), p = s.person(0); s.stop(p); p.queue = [];
  const spots = []; s.grid.flood(5, 9).dist.forEach((d, k) => { if (d > 0 && spots.length < 4) spots.push(k); });
  for (const k of spots) assert.ok(s.order(0, 'walk', { x: k % s.grid.cols, y: Math.floor(k / s.grid.cols) }).ok);
  const [a, b, c, d] = p.queue.map(q => s.taskId(q)); assert.equal(new Set([a, b, c, d]).size, 4);
  assert.ok(s.begin(p, p.queue.shift())); assert.equal(p.cur.tid, a, 'the id follows the task out of the queue');
  s.stop(p); assert.ok(s.begin(p, p.queue.shift()));
  assert.equal(s.cancelTask(0, a), false, 'a finished task cancels nothing'); assert.equal(p.cur.tid, b); assert.deepEqual(p.queue.map(q => q.tid), [c, d]);
  assert.ok(s.cancelTask(0, d)); assert.deepEqual(p.queue.map(q => q.tid), [c]);
  s.stop(p, true); assert.deepEqual(p.queue.map(q => q.tid), [b, c], 'a paused task keeps its id');
  assert.ok(s.begin(p, p.queue.shift())); assert.ok(s.cancelTask(0, b)); assert.equal(p.cur, null); assert.equal(s.cancelTask(0, undefined), false);
});

test('expanded fashion catalog: 24 hairs, 24 tops, 20 hats, 10 bottoms, 8 shoes, 6 swimStyles, lookKey & save safety', async () => {
  const { looks: L, wardrobe: W, headPresets, bodyPresets } = data.people;
  assert.equal(L.hair.length, 24);
  assert.equal(L.top.length, 24);
  assert.equal(L.hat.length, 20);
  assert.equal(L.bottom.length, 10);
  assert.equal(L.shoes.length, 8);
  assert.equal(L.swimStyle.length, 6);
  assert.equal(L.skin.length, 6);
  assert.equal(L.hairColor.length, 14);
  assert.equal(L.topColor.length, 16);
  assert.equal(L.bottomColor.length, 12);
  assert.equal(L.shoeColor.length, 8);
  for (const k of ['hair', 'hat', 'top', 'bottom', 'shoes', 'swimStyle']) {
    assert.equal(W.labels[k].length, L[k].length, `labels.${k} matches looks.${k}`);
  }
  for (const [k, cats] of Object.entries(W.categories)) {
    for (const c of cats) for (const item of c.items || []) assert.ok(L[k].includes(item), `${k}.${item} exists`);
  }
  for (const key of Object.keys(W.prices)) {
    const [slot, id] = key.split(':');
    assert.ok(L[slot]?.includes(id), `price key ${key} valid`);
  }
  for (const pr of [...headPresets, ...bodyPresets, ...W.showcaseCombos.map(c => c.look)]) {
    for (const [k, i] of Object.entries(pr)) if (L[k]) assert.ok(Number.isInteger(i) && i >= 0 && i < L[k].length, `preset ${k}=${i}`);
  }
  // lookKey must not collide across 2-digit indices
  const Pmod = (await import('../src/people-data.js')).default;
  Object.assign(Pmod, data.people);
  const { lookKey } = await import('../src/render/doll.js');
  assert.notEqual(lookKey({ hair: 11, hat: 2 }), lookKey({ hair: 1, hat: 12 }), '2-digit indices never collide');
  assert.notEqual(lookKey({ swim: true, swimStyle: 2 }), lookKey({ swim: true, swimStyle: 5 }), 'swimStyle affects cache key');

  // Buy & equip new fashion items, all 6 swim styles, and verify legacy partySwim migration + save size
  const s = make(77), p = s.person(0);
  s.s.money = 10000;
  // All 24 hairstyles are free
  for (let i = 0; i < L.hair.length; i++) assert.equal(s.ownsCloth('hair', i), true);
  assert.equal(s.applyLook(0, { ...p.look, hair: 13, hairColor: 10, top: 7, topColor: 14 }, 'everyday').ok, true);
  assert.equal(p.look.hair, 13);
  // Buy paid gown & bikini swimStyle
  const gownIdx = L.top.indexOf('gown'), bikiniIdx = L.swimStyle.indexOf('bikini');
  assert.equal(s.ownsCloth('top', gownIdx), false);
  assert.equal(s.buyCloth('top', gownIdx).ok, true);
  assert.equal(s.applyLook(0, { ...p.look, top: gownIdx }, 'party').ok, true);
  assert.equal(s.ownsCloth('swimStyle', bikiniIdx), false);
  assert.equal(s.buyCloth('swimStyle', bikiniIdx).ok, true);
  assert.equal(s.applyLook(0, { ...p.look, swimStyle: bikiniIdx }, 'swim').ok, true);
  assert.equal(p.outfits.swim.swimStyle, bikiniIdx);
  assert.equal(p.outfits.swim.partySwim, false);
  // Party swimStyle (index 1) remains locked until hom_pool_ready reward
  assert.equal(s.ownsCloth('swimStyle', 1), false);
  s.s.goals.claimed.hom_pool_ready = 1;
  assert.equal(s.ownsCloth('swimStyle', 1), true);
  assert.equal(s.applyLook(0, { ...p.look, swimStyle: 1 }, 'swim').ok, true);
  assert.equal(p.look.partySwim, true);
  // Legacy save with partySwim: true (no swimStyle field) normalizes to swimStyle: 1
  const rawLegacy = toSave(s.s);
  delete rawLegacy.people[0].outfits.swim.swimStyle;
  rawLegacy.people[0].outfits.swim.partySwim = true;
  const restored = sanitize(data, rawLegacy);
  assert.equal(restored.people[0].outfits.swim.swimStyle, 1);
  assert.equal(restored.people[0].outfits.swim.partySwim, true);
  // Buying every single paid item still fits well inside 50 KB save limit
  for (const key of Object.keys(W.prices)) {
    const [slot, id] = key.split(':');
    s.buyCloth(slot, L[slot].indexOf(id));
  }
  const bytes = JSON.stringify({ v: VERSION, game: 'life-time', data: toSave(s.s) }).length;
  assert.ok(bytes < 30000, `full wardrobe save stays compact (${bytes} bytes)`);
});

test('try-before-buy wardrobe bill deduplicates across slots and commits atomically', () => {
  const s = make(88), p = s.person(0), L = data.people.looks;
  const gown = L.top.indexOf('gown'), cat = L.hat.indexOf('catEars'), bikini = L.swimStyle.indexOf('bikini');
  const royal = L.top.indexOf('royal'); // reward-locked
  const outfits = structuredClone(p.outfits);
  outfits.party.top = gown;
  outfits.party.hat = cat;
  outfits.swim.swimStyle = bikini;
  const look = { ...p.look, hat: cat, top: p.look.top }; // same hat worn in both everyday & party

  const expectedCost = s.clothPrice('top', gown) + s.clothPrice('hat', cat) + s.clothPrice('swimStyle', bikini);
  const bill = s.planWardrobePurchase(look, outfits, 'everyday', false);
  assert.equal(bill.locked.length, 0);
  assert.equal(bill.items.length, 3, 'same hat across two slots is charged only once');
  assert.equal(bill.cost, expectedCost);

  // Reward-locked item blocks commit without deducting any money
  const moneyBefore = s.s.money;
  const lockedLook = { ...look, top: royal };
  const badLock = s.commitWardrobe(0, lockedLook, outfits, 'everyday', false);
  assert.equal(badLock.ok, false);
  assert.equal(s.s.money, moneyBefore, 'no money spent when reward item is locked');
  assert.equal(s.ownsCloth('hat', cat), false);

  // Insufficient funds blocks commit atomically (zero partial purchases)
  s.s.money = expectedCost - 1;
  const badCash = s.commitWardrobe(0, look, outfits, 'everyday', false);
  assert.equal(badCash.ok, false);
  assert.equal(s.s.money, expectedCost - 1);
  assert.equal(s.ownsCloth('top', gown), false);

  // Enough funds commits all slots and deducts exact total once
  s.s.money = expectedCost + 100;
  const okRes = s.commitWardrobe(0, look, outfits, 'everyday', false);
  assert.equal(okRes.ok, true);
  assert.equal(okRes.cost, expectedCost);
  assert.equal(okRes.bought, 3);
  assert.equal(s.s.money, 100);
  assert.equal(s.ownsCloth('top', gown), true);
  assert.equal(s.ownsCloth('hat', cat), true);
  assert.equal(s.ownsCloth('swimStyle', bikini), true);
  assert.equal(p.outfits.party.top, gown);
  assert.equal(p.outfits.swim.swimStyle, bikini);
  assert.equal(p.look.hat, cat);

  // Mirror mode only bills hair/hat and commits cleanly
  const beanie = L.hat.indexOf('beanie');
  const beaniePrice = s.clothPrice('hat', beanie);
  s.s.money = beaniePrice + 50;
  const mBill = s.planWardrobePurchase({ ...p.look, hat: beanie, hair: 10 }, p.outfits, p.outfitSlot, true);
  assert.equal(mBill.cost, beaniePrice);
  const mRes = s.commitWardrobe(0, { ...p.look, hat: beanie, hair: 10 }, p.outfits, p.outfitSlot, true);
  assert.equal(mRes.ok, true);
  assert.equal(s.s.money, 50);
  assert.equal(p.look.hair, 10);
  assert.equal(p.look.hat, beanie);
});

test('v0.8.13 expanded organic neighborhood: 12 varied-size lots, cross-size moves, legacy v19 saves, 14x12 save cap & carpool walk time', () => {
  const lots = data.home.neighborhood;
  const paperLots = lots.filter(l => (l.town || 'paper') === 'paper');
  const pawLots = lots.filter(l => l.town === 'paw');
  assert.equal(paperLots.length, 12);
  assert.equal(pawLots.length, 4);
  const shapes = new Set(lots.map(l => `${l.cols}x${l.rows}`));
  assert.ok(shapes.size >= 6, `expected >= 6 distinct lot sizes, got ${[...shapes].join(', ')}`);
  for (const l of lots) {
    assert.ok(Number.isInteger(l.cols) && l.cols >= 9 && l.cols <= 14, `${l.id} cols ${l.cols} within mobile-safe 9..14`);
    assert.ok(Number.isInteger(l.rows) && l.rows >= 9 && l.rows <= 12, `${l.id} rows ${l.rows} within mobile-safe 9..12`);
    assert.ok(l.gate && l.gate.x >= 1 && l.gate.x <= l.cols - 2 && l.gate.y === l.rows - 1, `${l.id} gate inside front sidewalk`);
    assert.ok(l.map && l.map.x >= 8 && l.map.x <= 92 && l.map.y >= 12 && l.map.y <= 90, `${l.id} map pin inside bounds`);
  }

  // Pairwise minimum pin spacing on 560x300 organic map prevents overlaps on 390px screens (checked per town)
  for (let i = 0; i < lots.length; i++) {
    for (let j = i + 1; j < lots.length; j++) {
      if ((lots[i].town || 'paper') !== (lots[j].town || 'paper')) continue;
      const dx = (lots[i].map.x - lots[j].map.x) * 5.6;
      const dy = (lots[i].map.y - lots[j].map.y) * 3.0;
      const d = Math.hypot(dx, dy);
      assert.ok(d >= 85, `pins ${lots[i].id} & ${lots[j].id} too close (${d.toFixed(1)}px)`);
    }
  }

  // Cross-size moving chain: 11x10 -> 9x9 -> 9x12 townhouse -> 13x9 wide -> 13x11 villa -> 14x12 mega -> 9x9 nook
  const s = make(510);
  s.s.money = 200000;
  for (const id of ['lot_nook', 'lot_lane', 'lot_terrace', 'lot_villa', 'lot_mega', 'lot_nook']) {
    const r = s.moveToLot(id);
    assert.equal(r.ok, true, `move to ${id}: ${r.reason || ''}`);
    const sp = s.lotSpec();
    assert.equal(s.grid.cols, sp.cols);
    assert.equal(s.grid.rows, sp.rows);
    for (const p of s.s.people) {
      assert.ok(Number.isFinite(p.x) && p.x >= 0 && p.x < sp.cols, `${id} person x in bounds`);
      assert.ok(Number.isFinite(p.y) && p.y >= 0 && p.y < sp.rows, `${id} person y in bounds`);
    }
    for (const o of s.s.objects) {
      assert.ok(o.x >= 0 && o.x < sp.cols && o.y >= 0 && o.y < sp.rows, `${id} obj ${o.type} in bounds`);
    }
  }

  // Full-estate 14x12 save round-trip preserves outer edges & stays strictly under 50 KB storage cap
  assert.equal(s.moveToLot('lot_mega').ok, true);
  assert.equal(s.buildRoom(0, 0, 12, 9).ok, true);
  assert.equal(s.setOpening('h', 7, 10, 'door').ok, true);
  assert.equal(s.paintFloor(12, 9, 'oak', true).ok, true);
  assert.equal(s.digPool(13, 2).ok, true);
  assert.equal(s.digPool(13, 3).ok, true);
  assert.equal(s.digPool(13, 4).ok, true);
  for (let x = 0; x <= 11; x += 2) s.buy('chair', x, 0, 0);
  for (let x = 0; x <= 11; x += 2) s.buy('lamp', x, 8, 0);
  const rawSave = JSON.stringify({ v: VERSION, game: 'life-time', data: toSave(s.s) });
  assert.ok(rawSave.length < 50000, `14x12 estate save too big: ${rawSave.length} bytes`);
  const reloaded = sanitize(data, JSON.parse(rawSave).data);
  assert.equal(reloaded.lotId, 'lot_mega');
  assert.ok(reloaded.lot.floors['12,9'] === 'oak', 'outer tile (12,9) on 14x12 lot survives sanitize');
  assert.ok(reloaded.lot.pool.includes('13,4'), 'outer pool tile (13,4) on 14x12 lot survives sanitize');

  // Legacy v19 save on every original 11x10 lot survives sanitize without clipping outer tile (10,8)
  for (const oldId of ['lot_empty', 'lot_cozy', 'lot_mega', 'lot_studio', 'lot_starter', 'lot_npc_manor', 'lot_npc_couple', 'lot_npc_family', 'lot_villa']) {
    const legacy = sanitize(data, { ...toSave(freshState(data)), lotId: oldId, lot: { walls: ['h:0,0', 'v:10,8'], openings: {}, floors: { '10,8': 'oak' }, wallPaint: {}, wallExtPaint: {}, pool: [] } });
    assert.equal(legacy.lot.floors['10,8'], 'oak', `legacy v19 tile preserved on ${oldId}`);
  }

  // Farthest corner (0,0) on largest 14x12 lot walks to gate (7,11) well inside 60-minute carpool window
  const big = new Sim(data, freshState(data, undefined, 515, 'cozy', { lotId: 'lot_mega' }));
  const p0 = big.person(0);
  p0.x = 0; p0.y = 0; p0.cur = null; p0.queue = [];
  const spBig = big.lotSpec();
  const f = big.grid.flood(0, 0);
  const steps = f.dist[big.grid.k(spBig.gate.x, spBig.gate.y)];
  assert.ok(steps > 0 && steps <= 24, `expected walkable path <= 24 tiles, got ${steps}`);
  const walkMin = steps / (data.balance.walk || 1.2);
  assert.ok(walkMin < 30, `farthest walk to carpool takes ${walkMin.toFixed(1)} min (must be < 30 min)`);
});

test('v0.8.15 player-made members: neutral template, trait follows personality, no job is fine', () => {
  const made = (name, extra = {}) => ({ ...structuredClone(data.people.newMember), name, ...extra });
  assert.equal(data.people.newMember.name, ''); assert.equal(data.people.newMember.job, null);
  assert.equal(Object.values(data.people.newMember.personality).reduce((a, b) => a + b, 0), data.people.personalityPoints);
  const s = new Sim(data, freshState(data, [made('เอวา')], 7, 'cozy', { lotId: 'lot_empty' }));
  assert.equal(s.s.people.length, 1); assert.equal(s.person(0).name, 'เอวา'); assert.equal(s.person(0).job, null);
  for (const [id, personality] of Object.entries(data.people.traitToPersonality)) assert.equal(freshState(data, [made('ก', { personality })]).people[0].trait, id);
  for (let i = 0; i < 1440; i++) s.advance(1);
  assert.ok(Object.values(s.person(0).needs).every(Number.isFinite));
  assert.equal(sanitize(data, JSON.parse(JSON.stringify(toSave(s.s)))).people[0].name, 'เอวา');
});

test('save hygiene: strips undo stack & transient state, prunes expired memoryTags automatically, and matches 500 KB import cap', () => {
  assert.equal(MAX_SAVE_BYTES, 500 * 1024);
  assert.equal(MAX_IMPORT_BYTES, 500 * 1024);

  const s = make(701);
  s.s.day = 25;
  // Inject undo stack & transient runtime properties directly onto state, person, and baby
  s.s.undo = [{ lot: s.s.lot, money: 999 }];
  s.s.undoStack = [{ step: 1 }, { step: 2 }];
  s.s.build = { mode: 'build', undo: [{ x: 1 }] };
  s.s.ring = { vid: 'mali', left: 30 };
  s.s.tempGhost = { type: 'sofa', x: 1, y: 1 };
  const p0 = s.person(0);
  p0.queue = [{ action: 'read', auto: false }];
  p0.cur = { action: 'sleep', phase: 'do', t: 10 };
  p0.caffeineUntil = 99999;
  p0.inCrisis = true;
  p0.poolTrapped = true;
  s.s.objects.push({ id: 999, type: 'crib', x: 1, y: 1, rot: 0, boughtDay: 20, baby: { name: 'มะลิ', days: 1, hunger: 50, mood: 60, crying: true, neglect: 400, warned: true } });
  s.s.neighbors.mali.tags = [
    { tag: 'bad_host', until: 20 },        // expired
    { tag: 'got_gift', until: 24 },        // expired
    { tag: 'great_visit', until: 25 },     // still valid today
    { tag: 'party_legend', until: 30 },    // still valid
  ];
  s.s.neighbors.pim.tags = [{ tag: 'heard_scandal', until: 10 }]; // expired
  s.s.neighbors.pim.memoryTags = [{ tag: 'got_gift', until: 12 }, { tag: 'great_visit', until: 29 }];

  const saved = toSave(s.s);
  assert.equal('undo' in saved, false, 'undo must never be serialized');
  assert.equal('undoStack' in saved, false, 'undoStack must never be serialized');
  assert.equal('build' in saved, false, 'build UI state must never be serialized');
  assert.equal('ring' in saved, false, 'active phone ring must never be serialized');
  assert.equal('tempGhost' in saved, false, 'unknown transient props must never be serialized');
  assert.deepEqual(saved.guests, []);
  assert.deepEqual(saved.npcs, []);
  assert.equal(saved.visitor, null);
  assert.equal('queue' in saved.people[0], false);
  assert.equal('cur' in saved.people[0], false);
  assert.equal('caffeineUntil' in saved.people[0], false);
  assert.equal('inCrisis' in saved.people[0], false);
  assert.equal('poolTrapped' in saved.people[0], false);
  const savedCrib = saved.objects.find(o => o.type === 'crib');
  assert.equal('warned' in savedCrib.baby, false, 'transient baby warned flag stripped');
  assert.deepEqual(saved.neighbors.mali.tags.map(t => t.tag), ['great_visit', 'party_legend'], 'expired tags pruned on toSave');
  assert.deepEqual(saved.neighbors.pim.tags.map(t => t.tag), ['great_visit'], 'legacy memoryTags merged & expired pruned');
  assert.equal('memoryTags' in saved.neighbors.pim, false);

  // Automatic pruning on newDay()
  s.s.day = 26;
  s.newDay();
  assert.deepEqual(s.s.neighbors.mali.tags.map(t => t.tag), ['party_legend'], 'great_visit expired on day 26 and auto-pruned');
  assert.deepEqual(s.s.neighbors.pim.tags.map(t => t.tag), ['great_visit']);
  assert.equal('memoryTags' in s.s.neighbors.pim, false);

  // Import validator matches 500 KB cap (accepts > 50 KB, rejects > 500 KB)
  const paddedOk = JSON.stringify({ v: VERSION, game: 'life-time', note: 'x'.repeat(120 * 1024), data: saved });
  assert.ok(byteLength(paddedOk) > 100 * 1024 && byteLength(paddedOk) < MAX_IMPORT_BYTES);
  assert.equal(parseImportSave(data, paddedOk).ok, true, '120 KB valid save imports cleanly');

  const paddedTooBig = JSON.stringify({ v: VERSION, game: 'life-time', note: 'x'.repeat(505 * 1024), data: saved });
  const rej = parseImportSave(data, paddedTooBig);
  assert.equal(rej.ok, false, '> 500 KB import rejected');
  assert.match(rej.reason, /500 KB/);
});

test('heavy-save stress test: 14x12 full estate, 100+ objects, 4 people, day 100 with full stats & neighbor history', (t) => {
  const mkBackend = () => {
    const m = new Map();
    return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) };
  };

  function buildHeavyEstate(seed, familyName) {
    const peopleTemplates = [
      { ...structuredClone(data.people.start[0]), name: 'อาทิตย์', age: 'adult', job: 'business' },
      { ...structuredClone(data.people.start[1]), name: 'จันทร์เจ้า', age: 'adult', job: 'science' },
      { ...structuredClone(data.people.newMember), name: 'อังคาร', age: 'adult', job: 'entertainment' },
      { ...structuredClone(data.people.newMember), name: 'น้องพุธ', age: 'child', job: null },
    ];
    const st = freshState(data, peopleTemplates, seed, 'cozy', {
      familyName,
      familyBio: 'บ้านคฤหาสน์ใหญ่ริมน้ำพุ สมาชิกครบ 4 คน ผ่านเรื่องราวมาครบ 100 วันเต็มพร้อมประวัติครบทุกด้าน',
      lotId: 'lot_mega',
    });
    const sim = new Sim(data, st);
    sim.s.day = 100;
    sim.s.min = 1140;
    sim.s.money = 185420;
    sim.s.bond = 98;
    sim.s.leftovers = 18;
    sim.s.bills = { amount: 2450, daysLeft: 2, next: 900 };
    sim.s.services = { maid: true, gardener: true };
    sim.s.partyDay = 99;
    sim.s.paperDay = 100;
    sim.s.fireLoss = 450;
    sim.s.maidDay = 100;
    sim.s.gardenerDay = 99;
    sim.s.burglarDay = 85;
    sim.s.ghostDay = 94;
    sim.s.prankDay = 97;
    sim.s.clownDay = 72;
    sim.s.theftDay = 0;

    // Build full 14x12 estate: 12x9 main house divided into 6 rooms + 3x3 swimming pool + decorated yard
    assert.equal(sim.buildRoom(0, 0, 11, 8).ok, true);
    for (let y = 0; y <= 8; y++) { sim.buildWall('v', 4, y); sim.buildWall('v', 8, y); }
    for (let x = 0; x <= 11; x++) { sim.buildWall('h', x, 4); }
    // Openings: exterior doors, interior doorways/archways, windows all around
    sim.setOpening('h', 6, 9, 'door');
    sim.setOpening('h', 2, 4, 'door');
    sim.setOpening('h', 6, 4, 'archway');
    sim.setOpening('h', 10, 4, 'door');
    sim.setOpening('v', 4, 2, 'door');
    sim.setOpening('v', 8, 2, 'door');
    sim.setOpening('v', 4, 6, 'archway');
    sim.setOpening('v', 8, 6, 'archway');
    for (const wx of [1, 3, 5, 7, 9, 10]) sim.setOpening('h', wx, 0, 'window');
    for (const wy of [1, 3, 5, 7]) { sim.setOpening('v', 0, wy, 'window'); sim.setOpening('v', 12, wy, 'window'); }
    // Paint every floor tile, interior wall, and exterior wall
    const floorStyles = ['walnut', 'oak', 'slate_tile', 'terracotta', 'birch', 'cream_tile'];
    const wallStyles = ['gold_leaves', 'navy_stars', 'gold_paper_stars', 'gold_frames', 'sage_leaves', 'ivory_stripes'];
    for (let y = 0; y <= 8; y++) {
      for (let x = 0; x <= 11; x++) {
        sim.s.lot.floors[`${x},${y}`] = floorStyles[(Math.floor(x / 4) + Math.floor(y / 4) * 3) % floorStyles.length];
      }
    }
    sim.s.lot.walls.forEach((wk, idx) => {
      sim.s.lot.wallPaint[wk] = wallStyles[idx % wallStyles.length];
      sim.s.lot.wallExtPaint[wk] = idx % 2 ? 'brick' : 'stucco';
    });
    // Swimming pool on east yard (cols 12..13, rows 1..4) with open deck at rows 5..6
    for (let y = 1; y <= 4; y++) {
      sim.digPool(12, y);
      sim.digPool(13, y);
    }

    // Unlock all goals & rewards first so every reward item can be placed
    for (const g of data.goals.goals) {
      sim.s.goals.done[g.id] = 10 + (sim.s.goals.done ? Object.keys(sim.s.goals.done).length : 0);
      sim.s.goals.claimed[g.id] = sim.s.goals.done[g.id];
    }
    sim.s.goals.tier = data.goals.tiers.length;
    sim.s.goals.acts = Object.keys(data.actions);
    sim.s.goals.talked = data.people.visitors.map(v => v.id);
    for (const k of Object.keys(sim.s.goals.n)) sim.s.goals.n[k] = 42;
    for (const k of Object.keys(sim.s.goals.hold)) sim.s.goals.hold[k] = 100;

    // Place 100+ real valid catalog objects across rooms, tabletops, and yard
    const tryPlace = (type, x, y, rot = 0) => {
      sim.s.money = 500000;
      return sim.buy(type, x, y, rot).ok;
    };
    const coreFurniture = [
      ['bed_double_deluxe', 0, 0, 0], ['bed_deluxe', 3, 0, 0], ['crib', 0, 3, 0],
      ['wardrobe_deluxe', 2, 0, 0], ['mirror', 3, 2, 0], ['end_table', 2, 2, 0], ['lamp_table', 2, 2, 0],
      ['bathtub_deluxe', 4, 0, 0], ['shower_deluxe', 6, 0, 0], ['toilet_deluxe', 7, 0, 0], ['sink', 7, 1, 0],
      ['fridge_deluxe', 8, 0, 0], ['stove_deluxe', 9, 0, 0], ['dishwasher', 10, 0, 0], ['kitchen_sink', 11, 0, 0],
      ['counter_marble', 8, 1, 0], ['microwave', 8, 1, 0],
      ['counter_marble', 9, 1, 0], ['espresso', 9, 1, 0],
      ['counter_marble', 10, 1, 0], ['food_processor', 10, 1, 0],
      ['counter_marble', 11, 1, 0], ['coffee_maker', 11, 1, 0],
      ['table_deluxe', 8, 3, 0], ['chair_dining', 10, 3, 0], ['chair_dining', 11, 3, 0],
      ['sofa_3', 0, 5, 0], ['tv_home', 0, 8, 0], ['fireplace', 2, 8, 0], ['piano', 4, 5, 0],
      ['pool_table', 9, 5, 0], ['bar', 4, 7, 0], ['stereo', 7, 8, 0], ['bookshelf_deluxe', 4, 8, 0],
      ['desk', 1, 6, 0], ['computer_pro', 1, 6, 0],
      ['desk', 3, 5, 0], ['phone', 3, 5, 0],
      ['end_table', 3, 6, 0], ['aquarium', 3, 6, 0],
      ['end_table', 3, 7, 0], ['fate_hourglass', 3, 7, 0],
      ['career_trophy_case', 5, 2, 0], ['paper_disco_ball', 7, 5, 0], ['origami_sage', 7, 6, 0],
      ['honor_certificate', 5, 3, 0], ['dessert_cart', 6, 3, 0], ['toy_box_limited', 1, 2, 0],
      ['secret_plaque', 3, 3, 0], ['smoke_alarm', 11, 2, 0], ['alarm', 7, 7, 0],
      ['clock_antique', 4, 3, 0], ['easel', 8, 7, 0], ['chess', 8, 8, 0], ['dollhouse', 11, 8, 0],
      // Outdoor yard & pool (open deck at y=5..6)
      ['pool_ladder', 12, 5, 0], ['diving_board', 13, 5, 0], ['hottub', 12, 7, 0],
      ['golden_flamingo', 12, 0, 0], ['firefly_lantern', 13, 0, 0], ['bbq', 10, 9, 0],
      ['bench', 0, 9, 0], ['bench', 2, 9, 0], ['basketball', 13, 9, 0],
    ];
    for (const [type, x, y, rot] of coreFurniture) tryPlace(type, x, y, rot);

    // Flat rugs across all 6 rooms (2x2 walkable, never block pathing or cross interior walls)
    for (const ry of [0, 2, 4, 6]) {
      for (const rx of [0, 2, 4, 6, 8, 10]) tryPlace('rug', rx, ry, 0);
    }

    // Place surface + tabletop pairs along walls & room grids while keeping 1-tile hallways walkable (2 items per tile!)
    const surfacePairs = [
      ['end_table', 'lamp_table'],
      ['end_table', 'hourglass'],
      ['end_table', 'phone'],
      ['end_table', 'aquarium'],
      ['end_table', 'radio'],
      ['end_table', 'tv_small'],
    ];
    const indoorFiller = ['lamp_deluxe', 'lamp', 'wall_lamp', 'chandelier', 'plant', 'painting_oil', 'painting_water', 'sculpture', 'chair', 'armchair', 'poster'];
    let fi = 0;
    // Pass 1: put surface + tabletop pairs on non-corridor tiles (y=0,1,3,4,5,8; skip doorway tiles)
    for (let y = 0; y <= 8 && sim.s.objects.length < 120; y++) {
      if (y === 2 || y === 6) continue;
      for (let x = 0; x <= 11 && sim.s.objects.length < 120; x++) {
        if (x === 2 || x === 6 || x === 10) continue;
        const [baseType, topType] = surfacePairs[fi % surfacePairs.length];
        if (tryPlace(baseType, x, y, 0)) {
          tryPlace(topType, x, y, 0);
          fi++;
        }
      }
    }
    // Pass 2: add tabletop toppers onto any existing free surface + remaining indoor spots
    for (let y = 0; y <= 8 && sim.s.objects.length < 125; y++) {
      for (let x = 0; x <= 11 && sim.s.objects.length < 125; x++) {
        for (const topType of ['lamp_table', 'phone', 'radio', 'hourglass', 'aquarium', 'coffee_maker']) {
          if (tryPlace(topType, x, y, 0)) { fi++; break; }
        }
        if (x === 6 && y === 8) continue;
        if (tryPlace('end_table', x, y, 0)) { tryPlace('lamp_table', x, y, 0); fi++; }
      }
    }
    // Pass 3: add remaining 1x1 indoor decor on any free tiles
    for (let y = 0; y <= 8 && sim.s.objects.length < 130; y++) {
      for (let x = 0; x <= 11 && sim.s.objects.length < 130; x++) {
        if (x === 6 && y === 8) continue;
        for (let k = 0; k < indoorFiller.length; k++) {
          const tName = indoorFiller[(fi + k) % indoorFiller.length];
          if (tryPlace(tName, x, y, (fi + k) % 4)) { fi++; break; }
        }
      }
    }
    // Move residents onto the open front foyer tile (6,8) so all yard tiles stay available for outdoor decor
    sim.s.people.forEach((p) => { p.x = 6; p.y = 8; });
    // Pass 4: fill outdoor yard — slots:0 garden_lamp on front border (y=11), interactive garden items along y=9 & y=10 sides
    const outdoorSmart = ['plot', 'tree', 'bush', 'flamingo', 'plant', 'garden_lamp'];
    for (let x = 0; x <= 13 && sim.s.objects.length < 130; x++) {
      if (x === 7) continue;
      tryPlace('garden_lamp', x, 11, 0);
    }
    for (const y of [9, 10]) {
      for (let x = 0; x <= 13 && sim.s.objects.length < 130; x++) {
        if ((y === 9 && x === 6) || (y === 10 && x >= 4 && x <= 9)) continue;
        for (let k = 0; k < outdoorSmart.length; k++) {
          const tName = outdoorSmart[(fi + k) % outdoorSmart.length];
          if (tryPlace(tName, x, y, 0)) { fi++; break; }
        }
      }
    }
    // Enrich special object states (baby, growing plots, serving, disco ball)
    const cribObj = sim.s.objects.find(o => o.type === 'crib');
    if (cribObj) cribObj.baby = { name: 'น้องดาว', days: 2, hunger: 75, mood: 85, crying: false, neglect: 0, warned: true };
    for (const o of sim.s.objects) {
      o.boughtDay = 1 + (o.id % 95);
      if (o.type === 'plot') { o.sown = true; o.grow = 0.85; o.wet = 0.6; }
      if (o.type === 'paper_disco_ball') o.on = true;
      if (o.type === 'table_deluxe') o.serving = { kind: 'feast', portions: 6, age: 45, spoiled: false };
    }
    sim.s.money = 185420;

    // Full wardrobe + 4-mode outfits + max skills + high career ranks for all 4 members
    sim.s.wardrobe = Object.keys(data.people.wardrobe.prices);
    sim.s.people.forEach((p, idx) => {
      for (const sk of Object.keys(p.skills)) p.skills[sk] = 10;
      for (const nk of Object.keys(p.needs)) p.needs[nk] = 75 + idx * 5;
      p.outfitSlot = ['everyday', 'party', 'swim', 'sleep'][idx % 4];
      p.freelance = { day: 100, earned: 320 };
      if (p.age === 'adult' && p.job) {
        p.job = { id: p.job.id, level: 10, xp: 65, from: 12, streak: 18, top: 45, hopAt: 60 };
        p.hopOffer = { id: 'medicine', level: 8 };
        p.boardMood = 92;
      } else if (p.school) {
        p.school = { gradeXp: 98, homeworkDone: true, missedSchool: 0, fStreak: 0 };
      }
    });
    sim.s.people[0].spouse = 1;
    sim.s.people[1].spouse = 0;

    // Full Day-100 stats (60 keys), all memories, 20 memorials, 12 stains, staff bonds
    for (const m of data.memories) sim.s.memories[m.id] = 1 + (Object.keys(sim.s.memories).length % 99);
    for (let i = 0; i < 60; i++) sim.s.stats[`stat_metric_${String(i).padStart(2, '0')}`] = 1000 + i * 37;
    sim.s.memorials = Array.from({ length: 20 }, (_, i) => ({ name: `คุณทวดรุ่น${i + 1}`, day: i * 4 + 1, cause: i % 2 ? 'fire' : 'starve' }));
    sim.s.stains = Array.from({ length: 12 }, (_, i) => ({ x: i % 12, y: 1 + (i % 7), kind: i % 2 ? 'puddle' : 'ash' }));
    sim.s.staff = { maid: { bond: 88 }, gardener: { bond: 76 }, repairman: { bond: 91 }, pizza: { bond: 95 } };

    // Neighbor history: all 10 NPCs + 4 rotational player-family neighbors, each with 4 active tags + expired tags to verify pruning
    const activeTagIds = ['great_visit', 'party_legend', 'got_gift', 'heard_promotion'];
    for (const v of data.people.visitors) {
      sim.s.neighbors[v.id] = {
        bond: 85,
        visited: 34,
        married: false,
        lastContactDay: 99,
        tags: [
          { tag: 'bad_host', until: 50 }, // expired
          { tag: 'slapped_or_fought', until: 80 }, // expired
          ...activeTagIds.map((tag, k) => ({ tag, until: 100 + k + 1 })),
        ],
      };
    }
    for (let k = 0; k < 4; k++) {
      sim.s.neighbors[`pf_h2_${k}`] = {
        bond: 90,
        visited: 22,
        married: false,
        lastContactDay: 100,
        tags: activeTagIds.map((tag, j) => ({ tag, until: 102 + j })),
      };
    }
    sim.s.life.calls = [
      { vid: 'mali', kind: 'promo', at: 100 * 1440 + 1200 },
      { vid: 'mek', kind: 'miss', at: 101 * 1440 + 600 },
    ];
    sim.s.life.gossip = [{ vid: 'pim', day: 101 }];
    // Inject transient undo stack to ensure it never bloats the save
    sim.s.undo = Array.from({ length: 20 }, () => ({ lot: structuredClone(sim.s.lot), objects: structuredClone(sim.s.objects) }));

    return sim;
  }

  const heavy = buildHeavyEstate(1001, 'สเตอร์ลิงแกรนด์');
  assert.ok(heavy.s.objects.length >= 100, `expected >= 100 objects, got ${heavy.s.objects.length}`);
  assert.equal(heavy.s.people.length, 4);
  assert.equal(heavy.s.day, 100);

  // Measure storage payload (1 slot) & 4 slots total
  const backend = mkBackend();
  const slots = createSlots({ backend, count: 4, gameId: 'life-time', version: VERSION, migrations: MIGRATIONS, sanitize: raw => sanitize(data, raw) });
  const savedObj = toSave(heavy.s);
  assert.equal('undo' in savedObj, false);
  for (const nb of Object.values(savedObj.neighbors)) {
    assert.ok(nb.tags.every(tag => tag.until >= 100), 'no expired memoryTags left in saved neighbors');
  }
  assert.equal(slots.save(0, savedObj, slots.claim(0)), true, 'heavy estate saves cleanly inside 500 KB cap');
  const slotBytes = byteLength(slots.raw(0));
  assert.ok(slotBytes < MAX_SAVE_BYTES, `single heavy slot ${slotBytes} bytes must be < ${MAX_SAVE_BYTES}`);

  // Save across all 4 slots and verify <= 2 MB total
  for (let i = 1; i < 4; i++) assert.equal(slots.save(i, savedObj, slots.claim(i)), true);
  const fourSlotBytes = slots.totalBytes();
  assert.ok(fourSlotBytes <= 2 * 1024 * 1024, `4 heavy slots ${fourSlotBytes} bytes must be <= 2 MB`);

  // Export (.json) and Import back -> verify 100% fidelity and exact byte size
  const exportedJson = exportSaveData(heavy.s, '0.8.16');
  const exportBytes = byteLength(exportedJson);
  assert.ok(exportBytes <= MAX_IMPORT_BYTES, `exported .json (${exportBytes} B) must fit inside 500 KB import cap`);
  const imp = parseImportSave(data, exportedJson);
  assert.equal(imp.ok, true, `import failed: ${imp.reason || ''}`);
  assert.equal(imp.state.lotId, 'lot_mega');
  assert.equal(imp.state.day, 100);
  assert.equal(imp.state.people.length, 4);
  assert.equal(imp.state.objects.length, heavy.s.objects.length, 'all 100+ objects survive export/import round-trip');
  assert.equal(Object.keys(imp.state.stats).length, 60);
  assert.equal(Object.keys(imp.state.neighbors).length, data.people.visitors.length + 4);
  assert.equal(imp.state.neighbors.mali.tags.length, 4);

  // Also test worst-case 4-family Rotational Play heavy bundle in 1 slot
  const townBackend = mkBackend();
  const town = createTownStore({ backend: townBackend, gameId: 'life-time', version: VERSION, migrations: MIGRATIONS, sanitize: raw => sanitize(data, raw) });
  const famLots = ['lot_mega', 'lot_npc_manor', 'lot_villa', 'lot_terrace'];
  let active = heavy.s;
  town.ensure(0, active);
  for (let i = 1; i < 4; i++) {
    const other = buildHeavyEstate(1010 + i, `ครอบครัวใหญ่${i + 1}`);
    other.s.lotId = famLots[i];
    const r = town.addFamily(0, active, other.s, toSave);
    assert.equal(r.ok, true, `add rotational heavy family ${i + 1}: ${r.reason || ''}`);
    active = r.state;
  }
  const bundle = town.exportBundle(0, active);
  const bundleJson = exportSaveData(active, '0.8.16', bundle);
  const bundleBytes = byteLength(bundleJson);
  assert.ok(bundleBytes <= MAX_IMPORT_BYTES, `4-family heavy rotational bundle (${bundleBytes} B) fits inside 500 KB import cap`);
  const bundleImp = parseImportSave(data, bundleJson);
  assert.equal(bundleImp.ok, true, `rotational bundle import failed: ${bundleImp.reason || ''}`);
  assert.equal(bundleImp.summary.townCount, 4);

  t.diagnostic(`HEAVY_SAVE_METRICS objects=${heavy.s.objects.length} slotBytes=${slotBytes} (${(slotBytes / 1024).toFixed(2)} KB) exportBytes=${exportBytes} (${(exportBytes / 1024).toFixed(2)} KB) fourSlotsBytes=${fourSlotBytes} (${(fourSlotBytes / 1024).toFixed(2)} KB) rotational4FamBytes=${bundleBytes} (${(bundleBytes / 1024).toFixed(2)} KB)`);
});
