// The street as people: memories, gossip, joint fun, quarrels, calls, drop-ins and rides home.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Sim, freshState, sanitize, toSave } from '../src/logic/sim.js';
import { canInvite, hasTag, startWalk } from '../src/logic/guests.js';
import { answerCall, breakDuo, heard, lands, rebuffed, relation, sendApology, startDrop, startDuo, startRow } from '../src/logic/street.js';

const load = n => JSON.parse(readFileSync(new URL(`../data/${n}.json`, import.meta.url)));
const data = Object.fromEntries(['actions', 'balance', 'catalog', 'home', 'people', 'memories', 'narrative', 'goals'].map(n => [n, load(n)]));
const make = (seed = 1) => { const s = new Sim(data, freshState(data, undefined, seed)); s.s.life.wagon = 'done'; s.s.nextVisitDay = 99; s.s.life.day = 99; s.s.life.dropDay = s.s.life.callDay = 1; s.s.min = 660; for (const p of s.s.people) p.job = null; return s; };
const fill = s => { for (const p of [...s.s.people, ...s.s.guests]) if (!p.cur?.action || p.cur.auto) for (const k of Object.keys(p.needs)) p.needs[k] = 85; };
const run = (s, min, stop = () => false, keep = true) => { const ev = []; for (let t = 0; t < min && !stop(ev); t++) { s.advance(1); if (keep) fill(s); ev.push(...s.drain()); } return ev; };
const guest = (s, vid, x, y) => { assert.equal(s.inviteVisitor(vid).ok, true); const g = s.s.guests.find(q => q.vid === vid); g.fade = 1; g.cur = null; if (x === undefined) s.advance(20); else { g.x = x; g.y = y; } return g; };
const tpl = id => data.people.visitors.find(v => v.id === id);
const day = (s, n = 1) => { s.s.day += n; s.s.life.day = 99; };

test('data: every tag has a length and a Thai line, relations point at real people from the right homes', () => {
  for (const k of Object.keys(data.balance.street.tags)) assert.ok(data.narrative.barks.guest.tags[k], k);
  for (const r of data.people.npcRelations) assert.ok(tpl(r.a) && tpl(r.b));
  const s = make(), fam = id => data.people.npcFamilies.find(f => f.members.includes(id)).id;
  const best = data.people.npcRelations.find(r => r.kind === 'best'), feud = data.people.npcRelations.find(r => r.kind === 'feud');
  assert.notEqual(fam(best.a), fam(best.b)); assert.deepEqual([fam(feud.a), fam(feud.b)].sort(), ['fam_art', 'fam_rich']);
  assert.equal(relation(s, 'fah', 'sorn'), 'couple'); assert.equal(relation(s, 'pim', 'nina'), 'home'); assert.equal(relation(s, 'pim', 'mek'), null);
  for (const id of data.balance.street.joint) assert.ok(data.actions[id] && data.balance.guests.allow[id], id);
});
test('memories: at most four, a fifth pushes the oldest out, they run out, and they survive a save', () => {
  const s = make(2), nb = s.s.neighbors.mali; nb.bond = 60;
  heard(s, 'fightResult', { vid: 'mali' }); heard(s, 'jealousy', { vid: 'mali' }); nb.tags.push({ tag: 'party_legend', until: 7 }, { tag: 'got_gift', until: 5 });
  heard(s, 'fightResult', { vid: 'mali' }); assert.equal(nb.tags.length, 4); assert.equal(nb.tags.at(-1).tag, 'slapped_or_fought');
  s.s.neighbors.pim.tags = [1, 2, 3, 4].map(n => ({ tag: 't' + n, until: 9 })); heard(s, 'jealousy', { vid: 'pim' }); assert.deepEqual(s.s.neighbors.pim.tags.map(t => t.tag), ['t2', 't3', 't4', 'caught_cheating']);
  const back = sanitize(data, JSON.parse(JSON.stringify(toSave(s.s)))); assert.equal(back.neighbors.mali.tags.length, 4);
  day(s, 6); assert.equal(hasTag(s, 'mali', 'slapped_or_fought'), false); assert.equal(hasTag(s, 'mali', 'caught_cheating'), true);
});
test('memories: a bad visit is remembered for three days and half the invitations are refused, a great one is never refused', () => {
  const s = make(3); s.askedAt = 1e9; const g = guest(s, 'mek'); g.score = -12; s.order(0, 'ask_leave', { person: g.id }); assert.ok(hasTag(s, 'mek', 'bad_host')); s.s.guests = [];
  let no = 0; for (let i = 0; i < 200; i++) { s.noToday = {}; if (!s.inviteVisitor('mek').ok) no++; s.s.guests = []; } assert.ok(no > 70 && no < 130, `refused ${no}`);
  s.noToday = { mek: 1 }; assert.match(canInvite(s, tpl('mek')), /พรุ่งนี้/); s.noToday = {};
  s.s.neighbors.mek.tags.push({ tag: 'great_visit', until: 5 }); for (let i = 0; i < 30; i++) { assert.ok(s.inviteVisitor('mek').ok); s.s.guests = []; }
});
test('after a fight: no phone answer until an apology is sent or said on the street', () => {
  const s = make(4); heard(s, 'fightResult', { vid: 'fah' }); assert.match(canInvite(s, tpl('fah')), /ขอโทษ/); s.s.money = 10; assert.equal(sendApology(s, 'fah').ok, false);
  s.s.money = 500; assert.equal(sendApology(s, 'fah').ok, true); assert.equal(s.s.money, 420); assert.equal(canInvite(s, tpl('fah')), null); assert.equal(sendApology(s, 'fah').ok, false);
  heard(s, 'fightResult', { vid: 'fah' }); const g = startWalk(s, 'fah'); s.advance(8); g.met = true;
  const opts = s.options(s.person(0), { person: g.id }); assert.ok(opts.find(o => o.id === 'invite_in').blocked); assert.ok(opts.some(o => o.id === 'apologize'));
  assert.ok(s.order(0, 'apologize', { person: g.id }).ok); run(s, 40, () => !hasTag(s, 'fah', 'slapped_or_fought')); assert.equal(hasTag(s, 'fah', 'slapped_or_fought'), false);
});
test('caught cheating: romance is refused, and the partner in the room is jealous and walks out', () => {
  const s = make(5); s.s.people.length = 1; const g = guest(s, 'fah', 5, 5), m = guest(s, 'sorn', 7, 5); s.s.neighbors.fah.bond = 80; s.s.neighbors.sorn.bond = 60;
  assert.ok(s.order(0, 'flirt', { person: g.id }).ok); const ev = run(s, 60, e => e.some(q => q.type === 'partnerJealous'));
  assert.equal(ev.find(e => e.type === 'partnerJealous').name, tpl('sorn').name); assert.ok(m.leaving); assert.ok(hasTag(s, 'sorn', 'caught_cheating') && s.neighborBond('sorn') <= 46);
  assert.match(s.blocked(s.person(0), 'flirt', null, g.id), /นอกใจ/);
});
test('gossip: seen by an outgoing neighbour, told next morning 40 percent of the time, five points off for the home', () => {
  let told = 0; for (let i = 0; i < 120; i++) {
    const s = make(100 + i), g = startWalk(s, 'mali'); g.fade = 1; heard(s, 'fightResult', { vid: 'pim' }); assert.equal(s.s.life.gossip.length, 1);
    const was = s.neighborBond('tonkla'); s.s.guests = []; day(s); s.s.min = 485; s.advance(6); const e = s.drain().find(q => q.type === 'gossip');
    if (e) { told++; assert.equal(s.neighborBond('tonkla'), was - 5); assert.ok(hasTag(s, 'boon', 'heard_scandal')); } else assert.equal(s.neighborBond('tonkla'), was); assert.equal(s.s.life.gossip.length, 0);
  } assert.ok(told > 30 && told < 66, `told ${told}`);
  const q = make(9); startWalk(q, 'pim').fade = 1; heard(q, 'fightResult', { vid: 'pim' }); assert.equal(q.s.life.gossip.length, 0);
});
test('temper: shy people turn down a flirt more, a gift helps, jokes land by playfulness', () => {
  const s = make(6), rate = (vid, n = 600) => { let k = 0; for (let i = 0; i < n; i++) if (rebuffed(s, { vid, id: 'v', ...tpl(vid) }, 'flirt')) k++; return k / n; };
  for (const v of ['pim', 'mali']) s.s.neighbors[v].bond = 55; const shy = rate('pim'), open = rate('mali'); assert.ok(shy > open + 0.1, `${shy} ${open}`);
  s.s.neighbors.pim.tags = [{ tag: 'got_gift', until: 9 }]; assert.ok(rate('pim') < shy - 0.07); s.s.neighbors.pim.bond = 75; assert.equal(rate('pim'), 0);
  assert.ok(lands(s, { vid: 'nina', id: 'v', ...tpl('nina') }, 'joke', 5) > 6); assert.ok(lands(s, { vid: 'fah', id: 'v', ...tpl('fah') }, 'joke', 5) < 3);
  s.s.neighbors.nina.tags = [{ tag: 'heard_promotion', until: 9 }]; const g = { vid: 'nina', id: 'v', ...tpl('nina') }; assert.equal(lands(s, g, 'chat', 4), 8); assert.equal(lands(s, g, 'chat', 4), 4);
});
test('guests entertain each other once the player has been quiet for 20 minutes, and stay out of the way before that', () => {
  const both = quiet => { let n = 0; for (let i = 0; i < 6; i++) { const s = make(30 + i); if (!quiet) s.askedAt = 1e9; guest(s, 'mali'); guest(s, 'nina'); n += run(s, 150).filter(e => e.type === 'duo' && typeof e.mateId === 'string').length; } return n; };
  assert.ok(both(true) >= 6); assert.equal(both(false), 0);
});
test('best friends lift the whole room, and a player order takes a guest out of small talk', () => {
  const s = make(7), a = guest(s, 'mali', 5, 5), b = guest(s, 'nina', 6, 5); assert.ok(startDuo(s, a, b, 'joke', 15)); const ev = run(s, 40, e => e.some(q => q.type === 'cheer'));
  assert.ok(ev.some(e => e.type === 'cheer')); assert.ok(a.marks.cheer && b.marks.mingle); assert.equal(a.cur?.duo, undefined);
  assert.ok(startDuo(s, a, b, 'chat', 30)); run(s, 5); assert.ok(b.cur.duo); assert.ok(s.order(0, 'chat', { person: b.id }).ok); const e2 = run(s, 4); assert.ok(!e2.some(e => e.type === 'fail')); assert.equal(b.cur.mate, 0); assert.ok(!a.cur?.duo);
  s.dropGuest?.(b.id); breakDuo(s, a);
});
test('a quarrel: the host can calm it, otherwise both feel worse', () => {
  const s = make(8); s.askedAt = 1e9; const a = guest(s, 'pim', 5, 5), b = guest(s, 'khao', 7, 5); guest(s, 'nina', 5, 7); assert.ok(startRow(s, a, b)); assert.equal(startRow(s, b, a), false);
  assert.ok(s.options(s.person(0), { person: a.id }).some(o => o.id === 'calm')); assert.ok(s.order(0, 'calm', { person: a.id }).ok);
  const ev = run(s, 50, e => e.some(q => q.type === 'rowEnd')); assert.equal(ev.find(e => e.type === 'rowEnd').calm, true); assert.ok(!a.row && !b.row && a.marks.calm && b.marks.calm); assert.ok(!s.options(s.person(0), { person: a.id }).some(o => o.id === 'calm'));
  const t = make(9); t.askedAt = 1e9; const c = guest(t, 'pim', 5, 5), d = guest(t, 'khao', 7, 5); c.score = d.score = -2; startRow(t, c, d); const e2 = run(t, 70, e => e.some(q => q.type === 'rowEnd'));
  assert.equal(e2.find(e => e.type === 'rowEnd').calm, false); assert.ok(c.marks.row && d.marks.row); assert.ok(c.leaving || d.leaving);
  const u = make(10); u.askedAt = 1e9; const x = guest(u, 'pim', 5, 5), y = guest(u, 'khao', 7, 5); startRow(u, x, y); u.order(0, 'ask_leave', { person: x.id }); run(u, 10); assert.ok(!y.row && !y.cur?.duo);
});
test('feuding neighbours do clash in the house sooner or later', () => {
  let n = 0; for (let i = 0; i < 12; i++) { const s = make(60 + i); guest(s, 'pim', 5, 5); guest(s, 'khao', 7, 5); if (run(s, 180, e => e.some(q => q.type === 'row')).some(e => e.type === 'row')) n++; } assert.ok(n >= 4, `rows ${n}`);
});
test('calls: a quiet friend rings in the evening, answering is worth 4 and stops the drift', () => {
  let rang = 0; for (let i = 0; i < 40; i++) { const s = make(200 + i); s.s.day = 5; s.s.min = 1018; for (const n of Object.values(s.s.neighbors)) n.lastContactDay = 5; Object.assign(s.s.neighbors.mek, { bond: 60, lastContactDay: 3 });
    const ev = run(s, 270, e => e.some(q => q.type === 'ring')), r = ev.find(e => e.type === 'ring'); if (!r) continue; rang++; assert.equal(r.vid, 'mek'); assert.ok(s.s.min >= 1020 && s.s.min <= 1290);
    if (i % 2) { assert.ok(answerCall(s, 0).ok); assert.equal(s.neighborBond('mek'), 64); assert.equal(s.s.neighbors.mek.lastContactDay, 5); } else { assert.ok(run(s, 40).some(e => e.type === 'callMissed')); assert.equal(s.neighborBond('mek'), 60); } assert.equal(answerCall(s, 0).ok, false); }
  assert.ok(rang > 14 && rang < 34, `rang ${rang}`);
});
test('good news: a promotion is remembered by friends and someone calls, nobody rings in the night', () => {
  const s = make(11); s.s.neighbors.mek.bond = 70; s.s.min = 1230; heard(s, 'promoted', {}); assert.ok(hasTag(s, 'mek', 'heard_promotion') && !hasTag(s, 'pim', 'heard_promotion'));
  assert.equal(s.s.life.calls.length, 1); const at = s.s.life.calls[0].at % 1440; assert.ok(at >= 540 && at <= 1260);
  const back = sanitize(data, JSON.parse(JSON.stringify(toSave(s.s)))); assert.deepEqual(back.life.calls, s.s.life.calls);
  const bad = sanitize(data, { ...JSON.parse(JSON.stringify(toSave(s.s))), life: { calls: [{ vid: 'x', kind: 'promo', at: 1 }, 5], gossip: 'no', drop: { vid: 'mek' }, callDay: 'z' } }); assert.deepEqual(bad.life.calls, []); assert.equal(bad.life.drop, null);
});
test('drop-in: a close friend knocks, may be let in, told not now (-2), or gives up after an hour', () => {
  const at = seed => { const s = make(seed); s.askedAt = 1e9; s.s.neighbors.mek.bond = 70; const g = startDrop(s, 'mek'); assert.ok(g); run(s, 60, () => g.ready); assert.ok(g.ready && !s.indoor(Math.round(g.x), Math.round(g.y))); return [s, g]; };
  let [s, g] = at(12); assert.deepEqual(s.options(s.person(0), { person: g.id }).filter(o => !o.blocked).map(o => o.id).sort(), ['ask_leave', 'invite_in']); assert.ok(s.order(0, 'invite_in', { person: g.id }).ok); assert.equal(g.mode, 'visit');
  [s, g] = at(13); s.order(0, 'ask_leave', { person: g.id }); assert.equal(s.neighborBond('mek'), 68); assert.ok(g.leaving);
  [s, g] = at(14); const ev = run(s, 75, e => e.some(q => q.type === 'dropGone')); assert.ok(ev.some(e => e.type === 'dropGone')); assert.equal(s.neighborBond('mek'), 70);
  let n = 0; for (let i = 0; i < 40; i++) { const d = make(300 + i); d.s.day = 6; d.s.min = 595; d.s.neighbors.mek.bond = 70; if (run(d, 500, e => e.some(q => q.type === 'dropKnock')).some(e => e.type === 'dropKnock')) n++; } assert.ok(n >= 6 && n <= 24, `drops ${n}`);
});
test('rides: work friends 17 percent, 30 when chatty, school friends 25, one a day and never over the limit', () => {
  const rate = (type, tone) => { let n = 0; for (let i = 0; i < 300; i++) { const s = make(1000 + i), p = s.person(0); s.s.min = 990; if (type === 'home') p.job = { id: 'science', level: 1 }; p.workTone = tone; heard(s, type, { pid: 0 }); const g = s.s.guests[0]; if (g) { n++; assert.equal(g.age === 'child', type === 'schoolReturn'); heard(s, type, { pid: 0 }); assert.equal(s.s.guests.length, 1); } } return n / 300; };
  const a = rate('home', 'normal'), b = rate('home', 'chat'), c = rate('schoolReturn'); assert.ok(a > 0.1 && a < 0.24, `${a}`); assert.ok(b > a && b < 0.38, `${b}`); assert.ok(c > 0.18 && c < 0.33, `${c}`);
});
test('moving house clears the street state', () => {
  const s = make(15); s.ring = { vid: 'mek', left: 5 }; s.s.life.calls = [{ vid: 'mek', kind: 'miss', at: 9e9 }]; s.s.life.drop = { vid: 'mek', at: 1 }; guest(s, 'pim'); s.s.money = 1e6; s.s.neighbors.mek.bond = 70;
  assert.ok(s.moveToLot('lot_villa').ok); assert.equal(s.ring, null); assert.equal(s.s.guests.length, 0); assert.equal(s.s.life.drop, null); assert.deepEqual(s.s.life.calls.map(c => c.kind), ['home']);
});
test('two full weeks with a busy street never pass the limits or break', () => {
  const s = make(16); s.s.life.day = 0; s.s.nextVisitDay = 1; for (const n of Object.values(s.s.neighbors)) n.bond = 72; let max = 0, seen = new Set();
  for (let t = 0; t < 14 * 1440; t += 5) { s.advance(5); if (t % 60 === 0) for (const p of s.s.people) for (const k in p.needs) p.needs[k] = Math.max(p.needs[k], 60); if (sim2(s) > max) max = sim2(s); for (const e of s.drain()) seen.add(e.type); if (s.ring && t % 3 === 0) answerCall(s, 0); if (t % 2880 === 900) s.throwParty(); s.s.money = 5000;
    for (const g of s.s.guests) { assert.ok(Number.isFinite(g.x + g.y)); if (g.cur?.mate !== undefined) assert.ok(s.person(g.cur.mate)); } }
  assert.ok(max <= 8, `crowd ${max}`); for (const e of ['duo', 'ring', 'dropKnock']) assert.ok(seen.has(e), e);
});
const sim2 = s => s.s.guests.length + s.s.people.filter(p => !p.away).length;
