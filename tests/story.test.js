// v0.8.21: ต่อเนื้อเรื่องเข้ากับเกม (งานอิสระ คำพูดตามนิสัย คำบรรยายรูป ความทรงจำใหม่ คำโปรยของ ยมทูต)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Sim, freshState, sanitize, toSave } from '../src/logic/sim.js';
import { prestige } from '../src/logic/goals.js';
import { CAPTION_MAX, CAPTION_ORDER, captionFor, captionMoments, fillCaption, freelanceEvent, freelanceKind, needLines } from '../src/logic/story.js';

const load = n => JSON.parse(readFileSync(new URL(`../data/${n}.json`, import.meta.url)));
const data = Object.fromEntries(['actions', 'balance', 'catalog', 'home', 'people', 'memories', 'narrative', 'goals'].map(n => [n, load(n)]));
const make = (seed = 1, opt) => { const s = new Sim(data, freshState(data, undefined, seed, 'cozy', opt)); s.s.life.wagon = 'done'; s.s.nextVisitDay = 99; return s; };
const reload = s => new Sim(data, sanitize(data, JSON.parse(JSON.stringify(toSave(s.s)))));
const earnBy = (s, pid, action) => { const p = s.person(pid); s.stop(p); p.queue = []; s.drain(); p.cur = { action, phase: 'do', t: 0, path: [] }; s.finish(p); return s.drain(); };
const calm = s => { s.s.day = 5; s.s.lotDay = 1; s.s.min = 720; s.s.goals.party = null; s.s.guests = []; for (const p of s.s.people) { p.cur = null; p.promotedDay = 0; } return s; };
const texts = data.narrative.albumCaptions;

test('freelance: only an adult without a job who was really paid brings the art or garden events', () => {
  const s = make(); const a = s.person(0); a.job = null;
  const paid = earnBy(s, 0, 'paint').filter(e => e.type === 'freelancePaid');
  assert.deepEqual(paid.map(e => [e.pid, e.kind]), [[0, 'art']]); assert.ok(paid[0].amount > 0);
  a.freelance = { day: s.s.day, earned: s.freelanceCap(a) };
  assert.ok(!earnBy(s, 0, 'paint').some(e => e.type === 'freelancePaid'), 'the daily limit pays nothing');
  a.freelance = null; assert.equal(earnBy(s, 0, 'harvest').find(e => e.type === 'freelancePaid').kind, 'garden');
  a.freelance = null; a.age = 'child'; assert.ok(!earnBy(s, 0, 'harvest').some(e => e.type === 'freelancePaid')); a.age = 'adult';
  a.job = { id: Object.keys(data.people.jobs)[0], level: 1, xp: 0, from: 1, streak: 0, top: 0, hopAt: 0 };
  a.freelance = null; assert.ok(!earnBy(s, 0, 'paint').some(e => e.type === 'freelancePaid'));
  const pool = k => data.narrative.events.filter(freelanceEvent(k)).length;
  assert.equal(pool('art'), 3); assert.equal(pool('garden'), 2); assert.equal(freelanceKind('cook'), null); assert.equal(freelanceKind('toString'), null);
});
test('barks: strong personality lines join the trait lines, never replace them', () => {
  const all = data.narrative.barks.needLow, mid = { neat: 5, outgoing: 5, active: 5, playful: 5, nice: 5 };
  for (const [need, axis] of [['clean', 'neat'], ['social', 'outgoing'], ['energy', 'active'], ['fun', 'playful'], ['hunger', 'nice']]) {
    const node = all[need], base = needLines(node, { trait: 'none', personality: mid });
    assert.deepEqual(base, node.default);
    for (const [v, end] of [[7, 'high'], [10, 'high'], [2, 'low'], [0, 'low']]) assert.deepEqual(needLines(node, { trait: 'none', personality: { ...mid, [axis]: v } }), [...node.default, ...node[`${axis}_${end}`]]);
    for (const v of [3, 6]) assert.deepEqual(needLines(node, { trait: 'none', personality: { ...mid, [axis]: v } }), node.default);
    assert.deepEqual(needLines(node, { trait: 'maker', personality: mid }), node.maker);
  }
  assert.deepEqual(needLines(undefined, {}), []); assert.deepEqual(needLines(all.hunger, undefined), all.hunger.default);
});
test('captions: every moment picks its own group, in the agreed order', () => {
  const s = calm(make()), has = () => CAPTION_ORDER.find(k => captionMoments(s)[k]);
  assert.equal(has(), 'default');
  s.s.min = 1260; assert.equal(has(), 'night'); s.s.min = 299; assert.equal(has(), 'night'); s.s.min = 300; assert.equal(has(), 'default');
  s.s.min = 1200; const spot = s.person(0);
  let inside; for (let y = 0; y < 9 && !inside; y++) for (let x = 0; x < 9; x++) if (s.indoor(x, y)) { inside = [x, y]; break; }
  const g = { id: 'g1', name: 'มะลิ', mode: 'visit', x: inside[0], y: inside[1] }; s.s.guests = [g]; assert.equal(has(), 'guest'); assert.match(fillCaption('{guest}', captionMoments(s).guest), /มะลิ/);
  g.leaving = true; assert.equal(has(), 'default'); g.leaving = false; g.mode = 'walk'; assert.equal(has(), 'default'); g.mode = 'visit';
  spot.cur = { action: 'eat', phase: 'do' }; assert.equal(has(), 'guest', 'one eater is not a dinner');
  s.person(1).cur = { action: 'eat', phase: 'walk' }; assert.equal(has(), 'guest', 'still walking to the table');
  s.person(1).cur.phase = 'do'; assert.equal(has(), 'dinner');
  s.s.objects[0].baby = { name: 'น้อง' }; assert.equal(has(), 'baby');
  s.person(1).promotedDay = 5; assert.equal(has(), 'promotion'); assert.equal(captionMoments(s).promotion.name, s.person(1).name);
  s.s.goals.party = { left: 10, sum: 0, cnt: 0 }; assert.equal(has(), 'party');
  s.s.lotDay = 5; assert.equal(has(), 'moveIn');
});
test('captions: no braces, no gaps, at most 80 letters, also with a long, odd or empty family name', () => {
  for (const family of ['', 'คาร์เตอร์', 'บ้านใหม่ 2', 'นามสกุลที่ยาวมากๆๆ', 'ก'.repeat(200), '{day}']) {
    for (const lines of Object.values(texts)) for (const l of lines) {
      const t = fillCaption(l, { family, day: 1234, name: 'ชื่อยาวสิบสี่ตัว', guest: 'มะลิ' });
      assert.ok(t.length > 4 && t.length <= CAPTION_MAX, `${t.length} ${t}`); assert.doesNotMatch(t, /[{}]|\s\s|^\s|\s$|undefined|บ้านบ้าน/);
    }
    const s = calm(make()); s.s.familyName = family;
    for (const [day, min] of [[5, 720], [5, 1300], [1, 720]]) { s.s.day = day; s.s.min = min; for (let r = 0; r < 1; r += .1) { const t = captionFor(s, texts, () => r); assert.ok(t && t.length <= 80); assert.doesNotMatch(t, /[{}]|บ้าน เ|บ้าน$/); } }
  }
  const s = calm(make()); s.person(0).cur = { action: 'eat', phase: 'do' }; s.person(1).cur = { action: 'eat', phase: 'do' };
  s.s.min = 480; for (const r of [0, .5, .99]) assert.doesNotMatch(captionFor(s, texts, () => r), /มื้อเย็น/, 'breakfast is not called dinner');
  assert.equal(captionFor(s, undefined), '');
});
test('captions: the move-in day and today\'s promotion survive a save; an older save is not a new home', () => {
  const s = make(2); s.s.day = 9; s.s.money = 1e6; const to = ['lot_cozy', 'lot_studio', 'lot_empty'].find(id => s.moveToLot(id).ok); assert.ok(to);
  s.person(0).job = { id: Object.keys(data.people.jobs)[0], level: 1, xp: 0, from: 1, streak: 0, top: 0, hopAt: 0 }; assert.ok(s.promote(s.person(0)));
  const b = reload(s); assert.ok(captionMoments(b).moveIn && captionMoments(b).promotion); b.s.day = 10; assert.ok(!captionMoments(b).moveIn && !captionMoments(b).promotion);
  const raw = JSON.parse(JSON.stringify(toSave(calm(make()).s))); delete raw.lotDay; for (const p of raw.people) { delete p.quitDay; delete p.promotedDay; } delete raw.stats.photos;
  const old = new Sim(data, sanitize(data, raw)); assert.deepEqual(Object.keys(captionMoments(old)), ['default']); assert.equal(old.person(0).quitDay, 0); assert.ok(!old.s.stats.photos);
});
test('memories: quit first, then earn alone; it survives a save and opens once', () => {
  const s = make(); const p = s.person(0); p.job = null; earnBy(s, 0, 'paint'); assert.ok(!s.s.stats.wentFree, 'never had a job to quit');
  p.job = { id: Object.keys(data.people.jobs)[0], level: 1, xp: 0, from: 1, streak: 0, top: 0, hopAt: 0 }; assert.ok(s.quitJob(0).ok);
  const b = reload(s); b.person(0).freelance = null; earnBy(b, 0, 'paint'); assert.equal(b.s.stats.wentFree, 1);
  const m = b.s.money; b.remember(); assert.ok(b.s.memories.selfboss); assert.equal(b.s.money, m + 120); b.remember(); assert.equal(b.s.money, m + 120);
  assert.equal(reload(b).s.stats.wentFree, 1);
  b.stat('photos'); b.remember(); assert.ok(reload(b).s.memories.photo);
});
test('memories: another family of ours counts once per visit, on arrival; town neighbours do not', () => {
  const s = make(3); for (const p of s.s.people) p.job = null; s.s.min = 600;
  const go = min => { for (let i = 0; i < min; i++) { s.advance(1); for (const p of s.s.people) for (const k of Object.keys(p.needs)) p.needs[k] = 90; } };
  assert.ok(s.inviteVisitor('mali').ok); go(50); assert.ok(!s.s.stats.familyVisits);
  const tpl = { ...data.people.visitors[0], id: 'pf_town1_0', name: 'ลูนา' }; assert.ok(s.inviteCustomVisitor(tpl).ok);
  assert.ok(!s.s.stats.familyVisits, 'still at the gate'); go(50); assert.equal(s.s.stats.familyVisits, 1); go(20); assert.equal(s.s.stats.familyVisits, 1);
  assert.ok(s.s.memories.nextdoor); assert.equal(reload(s).s.stats.familyVisits, 1);
});
test('memories: the three new ones add 15 points and cannot lift a new family a tier by themselves', () => {
  const s = make(), was = prestige(s); for (const id of ['photo', 'selfboss', 'nextdoor']) s.s.memories[id] = 1;
  assert.equal(prestige(s) - was, 15); assert.ok(15 < data.goals.tiers[1].pts / 2);
});
test('notes: every item with a placing hint or a bonus has a catalogue note, and the tray prints both', () => {
  const items = Object.entries(data.catalog.items).filter(([, t]) => t.onSurface || t.bonus); assert.ok(items.length >= 20);
  for (const [id] of items) assert.ok(data.narrative.catalogNotes[id], id);
  assert.match(readFileSync(new URL('../src/ui/main.js', import.meta.url), 'utf8'), /surfaceHint && note \? `<p class="note cat-note">/);
});
test('grim bargain stays unwired: it would hand out what pleading has to win', () => {
  const ev = data.narrative.events.find(e => e.id === 'evt_grim_bargain'); assert.ok(ev.choices.every(c => c.effects.needs.energy > 0));
  const ui = readFileSync(new URL('../src/ui/main.js', import.meta.url), 'utf8'); assert.doesNotMatch(ui, /npc === 'grim'/); assert.match(ui, /sim\.pleadGrim\(/);
});
