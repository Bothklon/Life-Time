// v0.8.18: เอฟเฟกต์กระดาษ ของประจำถนน อารมณ์ตุ๊กตา ของในมือ ตัวเชื่อมหน้าเว็บที่ครอบเกม และค่ากู้ชีพ
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AMBIENT_KINDS, ambientPose } from '../core/fx/ambient.js';
import { attachHostBridge, createSafeBackend, isEmbedded, reportLoading, shouldCheckVersion, storageAtRisk } from '../core/host.js';
import { createSlots } from '../core/slots.js';
import { LAMP_SIZE, TRASH_SIZE, streetLampKey, streetLampPositions, trashCanKey, trashCanPos } from '../src/render/street-props.js';
import { ACTION_PROP, CHILD_PROPORTION, DOLL_MOODS, HAND_PROPS, moodForDoll, propForAction } from '../src/render/doll.js';

const actions = JSON.parse(readFileSync(new URL('../data/actions.json', import.meta.url)));

test('ambient: every particle fades out, stays finite and small', () => {
  assert.equal(AMBIENT_KINDS.length, 9);
  for (const kind of AMBIENT_KINDS) for (const seed of [0, 1.37, 99]) {
    assert.ok(ambientPose(kind, 1, seed).alpha < .01, kind);
    assert.ok(ambientPose(kind, .5, seed).alpha > .2, kind);
    for (let k = -.2; k <= 1.2; k += .1) {
      const q = ambientPose(kind, k, seed);
      for (const v of Object.values(q)) assert.ok(Number.isFinite(v), kind);
      assert.ok(Math.abs(q.dx) < 60 && Math.abs(q.dy) < 60 && q.scaleX > 0 && q.scaleY > 0, kind);
    }
    assert.deepEqual(ambientPose(kind, .4, seed), ambientPose(kind, .4, seed));
  }
});
test('street props: inside the lot on every size, bin clear of gate and lamps', () => {
  for (const cols of [9, 11, 14, 16]) for (const theme of ['suburb', 'fountain']) {
    const spec = { cols, rows: 10, theme, gate: { x: Math.floor(cols / 2) } }, bin = trashCanPos(spec), lamps = streetLampPositions(spec);
    assert.equal(lamps.length, 2);
    for (const l of lamps) { assert.ok(l.x > 0 && l.x < cols); assert.ok(Math.abs(l.x - bin.x) >= (LAMP_SIZE.w + TRASH_SIZE.w) / 2, `${cols} ${theme}`); }
    assert.ok(bin.x - spec.gate.x >= 1);
  }
  assert.equal(new Set([0, 1, 2, 3].flatMap(r => [streetLampKey(false, r), streetLampKey(true, r), trashCanKey(r)])).size, 12);
  assert.equal(trashCanKey(-1), trashCanKey(3)); assert.equal(streetLampKey(true, 4), streetLampKey(true, 0));
});
test('dolls: four moods, crisis beats a good mood, props match real actions, child head is bigger', () => {
  assert.deepEqual([90, 72, 50, 32, 31].map(m => moodForDoll({}, m)), ['happy', 'happy', 'normal', 'normal', 'sad']);
  assert.equal(moodForDoll({ inCrisis: true }, 95), 'angry'); assert.equal(moodForDoll(null, 95), 'normal'); assert.equal(DOLL_MOODS.length, 4);
  assert.ok(HAND_PROPS.length >= 6 && HAND_PROPS.length <= 8);
  assert.deepEqual([...new Set(Object.values(ACTION_PROP))].sort(), [...HAND_PROPS].sort());
  for (const id of Object.keys(ACTION_PROP)) assert.ok(actions[id], `no action ${id}`);
  assert.equal(propForAction('sleep'), null); assert.ok(CHILD_PROPORTION.headScale > 1 && CHILD_PROPORTION.bodyScale < 1);
});

const fakeWin = () => { const h = {}, sent = []; return { h, sent, parent: { postMessage: (...a) => sent.push(a) }, addEventListener: (t, f) => { h[t] = f; }, removeEventListener: t => { delete h[t]; } }; };
test('host: blocked storage falls back to memory, working storage is kept', () => {
  const bad = createSafeBackend({ getItem() { throw Error('no'); }, setItem() { throw Error('no'); }, removeItem() {} });
  assert.equal(bad.persistent, false); bad.backend.setItem('a', 1); assert.equal(bad.backend.getItem('a'), '1'); assert.equal(bad.backend.getItem('b'), null);
  const good = createSafeBackend(bad.backend); assert.equal(good.persistent, true); assert.equal(good.backend, bad.backend);
});
test('host: PlayDeck message shapes from its official guide, silent outside an iframe', () => {
  const win = fakeWin(), log = [];
  assert.equal(reportLoading(100, win, false), false); assert.equal(win.sent.length, 0);
  assert.equal(reportLoading(100, win, true), true); assert.deepEqual(win.sent[0], [{ playdeck: { method: 'loading', value: 100 } }, '*']);
  const bridge = attachHostBridge({ win, doc: null, embedded: true, onPause: () => log.push('pause'), onResume: () => log.push('resume'), onMute: m => log.push(m) });
  for (const data of [{ playdeck: { method: 'getPlaydeckState', value: true } }, { playdeck: { method: 'getPlaydeckState', value: false } }, { playdeck: { method: 'play' } }, { playdeck: { method: 'other' } }, 'papercut:mute', null, 7, {}]) win.h.message({ data });
  assert.deepEqual(log, ['pause', 'resume', 'resume', true]);
  bridge.destroy(); assert.equal(Object.keys(win.h).length, 0);
});
test('host: which browsers may wipe a save by themselves', () => {
  const at = (userAgent, embedded, more = {}) => storageAtRisk({ navigator: { userAgent, ...more } }, embedded);
  const phone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1', mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15';
  assert.equal(at(phone, true), true); assert.equal(at(phone, false), true); assert.equal(at(phone.replace('Version/18.0', 'CriOS/130.0'), true), true);
  assert.equal(at(phone, false, { standalone: true }), false, 'Home Screen app'); assert.equal(at(mac, false, { maxTouchPoints: 5 }), true, 'iPad asks for desktop pages');
  assert.equal(at(mac, true, { maxTouchPoints: 0 }), true); assert.equal(at(mac, false, { maxTouchPoints: 0 }), false);
  assert.equal(at(mac.replace('Version/18.0', 'Chrome/130.0.0.0'), true), false); assert.equal(at('Mozilla/5.0 (Windows NT 10.0) Chrome/130.0 Safari/537.36', true), false); assert.equal(at('Mozilla/5.0 (Linux; Android 14) Chrome/130.0 Mobile Safari/537.36', true), false);
  assert.equal(storageAtRisk(null), false);
});
test('host: version check only on a normal page', () => {
  const page = protocol => { const w = { location: { protocol } }; w.self = w.top = w; return w; };
  assert.equal(shouldCheckVersion(page('https:')), true); assert.equal(shouldCheckVersion(page('file:')), false);
  assert.equal(shouldCheckVersion({ location: { protocol: 'https:' }, self: 1, top: 2 }), false);
  assert.equal(isEmbedded({ get self() { throw Error('x'); } }), true);
});
test('slots: town data counts toward the total limit', () => {
  let extra = 0; const { backend } = createSafeBackend(null);
  const slots = createSlots({ backend, gameId: 't', version: 1, maxBytes: 1000, maxTotalBytes: 1500, extraBytes: () => extra });
  assert.equal(slots.totalBytes(), 0); extra = 1490; assert.equal(slots.totalBytes(), 1490);
});
test('rescue: the fee never pushes money below zero and never wipes an old debt', async () => {
  const { Sim } = await import('../src/logic/sim.js');
  const pay = money => { const s = Object.create(Sim.prototype), ev = []; Object.assign(s, { data: { balance: { crisis: { rescueFee: 150 } } }, s: { cozyMode: true, money, leftovers: 0, people: [{ age: 'adult' }], npcs: [] }, stop() {}, emit: (type, e) => ev.push({ type, ...e }) }); s.triggerCrisis({ id: 0, name: 'a', needs: {} }); return [s.s.money, ev[0].fee, ev[0].waived, s.s.leftovers]; };
  assert.deepEqual(pay(500), [350, 150, false, 0]); assert.deepEqual(pay(90), [0, 90, true, 1]); assert.deepEqual(pay(0), [0, 0, true, 1]); assert.deepEqual(pay(-40), [-40, 0, true, 1]);
});
