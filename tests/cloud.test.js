// Online save rules, against a stand-in server. No real network.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AUTH_STORAGE_KEY, createCloudApi, createCloudSync, errorCodeOf } from '../core/cloud.js';
import { createSlots } from '../core/slots.js';
import { createTownStore } from '../core/town.js';
import { CLOUD_CONFIG } from '../src/cloud-config.js';
import { applyFamilies, createFamilyCodec, familiesMeta, readFamilies } from '../src/logic/cloud-save.js';
import { freshState, MIGRATIONS, sanitize, Sim, toSave, VERSION } from '../src/logic/sim.js';
import { makeServer } from './cloud-server.mjs';

const data = Object.fromEntries(['home', 'catalog', 'actions', 'balance', 'people', 'memories', 'narrative', 'goals'].map(f => [f, JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url)))]));
const codec = createFamilyCodec(data), config = { enabled: true, url: 'https://cloud.test', publishableKey: 'k', gameId: 'life-time', maxSaveChars: 600000 };
const family = (name, day = 1, money = 500, lotId = 'lot_starter') => { const s = new Sim(data, freshState(data, undefined, 7, 'cozy', { familyName: name, lotId })).s; s.familyName = name; s.day = day; s.money = money; return s; };

function device(srv, clock = { t: 1e6 }) {
  const map = new Map(), d = { map, clock, full: Infinity };
  const backend = { getItem: k => map.get(k) ?? null, setItem: (k, v) => { if (String(v).length > d.full) throw new Error('quota'); map.set(k, String(v)); }, removeItem: k => map.delete(k) };
  const common = { backend, gameId: 'life-time', version: VERSION, migrations: MIGRATIONS, sanitize: raw => sanitize(data, raw) };
  d.backend = backend; d.town = createTownStore(common); d.slots = createSlots({ ...common, count: 4, extraBytes: () => d.town.totalBytes(4) });
  d.open = () => createCloudSync({ getLocal: () => readFamilies(d.slots, d.town), codec, saveMeta: familiesMeta, config, storage: backend, now: () => clock.t, api: createCloudApi({ appVersion: codec.appVersion, config, storage: backend, fetchImpl: srv.fetch, now: () => clock.t, timeoutMs: 500 }) });
  d.sync = d.open(); d.phase = () => d.sync.get().phase;
  d.put = (i, s) => { assert.equal(d.slots.save(i, toSave(s)), true); d.town.ensure(i, s); d.sync.touch(); };
  d.day = async () => { clock.t += 100000; await d.sync.onDay(); };
  d.take = () => d.sync.takeCloud(state => { d.last = applyFamilies({ backend, slots: d.slots, town: d.town, state }); return d.last.ok; });
  d.names = () => d.slots.list().map(x => x.data?.familyName || '').join();
  return d;
}
const online = (srv, uid = 'u1') => familiesMeta(codec.importCode(srv.rows.get(uid).save_code)).families;
const writes = srv => srv.log.filter(l => /game_saves/.test(l.path) && l.method !== 'GET').length;

test('config: only the public key, the right game', () => {
  assert.match(CLOUD_CONFIG.publishableKey, /^sb_publishable_/); assert.match(CLOUD_CONFIG.url, /^https:/); assert.equal(CLOUD_CONFIG.gameId, 'life-time');
});
test('codec: every family and its neighbourhood comes back the same', () => {
  const d = device(makeServer()), a = family('ใจดี', 9, 1200), n = family('ข้างบ้าน', 1, 300, 'lot_empty');
  d.put(0, a); d.put(2, family('ทะเล', 3)); assert.equal(d.town.addFamily(0, a, n, toSave).ok, true); d.slots.save(0, toSave(n)); d.town.ensure(0, n);
  const local = readFamilies(d.slots, d.town), code = codec.exportCode(local.state), back = codec.importCode(code);
  assert.match(code, /^LIFEV1\.[\w-]+$/); assert.deepEqual(back.slots.map(x => x.slot), [0, 2]);
  const e = device(makeServer()); assert.equal(applyFamilies({ backend: e.backend, slots: e.slots, town: e.town, state: back }).ok, true);
  assert.equal(e.town.list(0).length, 2); assert.equal(codec.exportCode(readFamilies(e.slots, e.town).state), code, 'stable, so two equal devices are seen as equal');
  assert.equal(e.town.switchFamily(0, e.slots.load(0), 'h1', toSave).state.familyName, 'ใจดี');
  for (const bad of ['', 'x', 'LIFEV1.', 'LIFEV1.@@', code.slice(0, -9), null, code.replace('LIFEV1', 'OOPS1')]) assert.equal(codec.importCode(bad), null);
  const forge = box => 'LIFEV1.' + Buffer.from(JSON.stringify(box)).toString('base64url'), one = { slot: 0, data: toSave(a) };
  assert.ok(codec.importCode(forge({ v: VERSION, game: 'life-time', slots: [one] })));
  for (const box of [{ v: VERSION + 1, slots: [one] }, { v: VERSION, slots: [] }, { v: VERSION, slots: [one, one] }, { v: VERSION, slots: [{ ...one, slot: 4 }] }, { v: VERSION, slots: [{ slot: 0 }] }]) assert.equal(codec.importCode(forge({ game: 'life-time', ...box })), null);
});
test('meta: columns stay in range for a very long life', () => {
  const m = familiesMeta({ slots: [{ slot: 0, data: family('ก'.repeat(60), 365), town: null }, { slot: 1, data: family('ข', 2), town: null }] });
  assert.ok(m.name.length <= 40 && m.week >= 1 && m.week <= 52); assert.equal(m.year, 2); assert.equal(m.progress, 367);
});
test('sign up sends the families, a new day follows, the password is never kept', async () => {
  const srv = makeServer(), d = device(srv); d.put(0, family('ใจดี', 3));
  assert.equal((await d.sync.signUp('nope', '123456')).code, 'EMAIL'); assert.equal((await d.sync.signUp('a@b.co', '123')).code, 'PASSWORD'); assert.equal(srv.log.length, 0);
  await d.day(); assert.equal(srv.log.length, 0, 'nothing leaves the device before the player signs in');
  await d.sync.signUp(' A@B.co ', 'secret1'); assert.equal(d.phase(), 'synced'); assert.equal(online(srv)[0].day, 3);
  d.put(0, family('ใจดี', 4)); d.put(1, family('ทะเล', 1)); await d.day(); assert.deepEqual(online(srv).map(f => f.day), [4, 1]);
  assert.ok(![...d.map.values()].join().includes('secret1')); assert.equal(srv.rows.get('u1').game_id, 'life-time');
  const e = device(srv); assert.equal((await e.sync.signIn('a@b.co', 'wrong-pass')).code, 'LOGIN'); assert.equal((await e.sync.signUp('a@b.co', 'secret1')).code, 'TAKEN'); assert.equal(e.phase(), 'signed_out');
});
test('a second device asks first, and an old device never writes over newer days', async () => {
  const srv = makeServer(), a = device(srv), b = device(srv); a.put(0, family('ใจดี', 5)); await a.sync.signUp('a@b.co', 'secret1');
  b.put(0, family('อื่น', 2)); b.put(1, family('สอง', 1)); const n = writes(srv);
  await b.sync.signIn('a@b.co', 'secret1'); assert.equal(b.phase(), 'conflict'); assert.equal(writes(srv), n); await b.day(); assert.equal(writes(srv), n);
  assert.equal(b.take(), true); assert.equal(b.names(), 'ใจดี,,,'); assert.deepEqual(b.last.replaced, [0, 1, 2, 3]); assert.equal(b.slots.last(), 0);
  b.put(0, family('ใจดี', 9)); await b.day(); assert.equal(online(srv)[0].day, 9);
  a.put(0, family('ใจดี', 6)); await a.day(); assert.equal(a.phase(), 'conflict'); assert.equal(online(srv)[0].day, 9);
  await a.sync.keepLocal(); assert.equal(a.phase(), 'synced'); assert.equal(online(srv)[0].day, 6);
});
test('no room on the device: the old families stay exactly as they were', async () => {
  const srv = makeServer(), a = device(srv), b = device(srv); a.put(0, family('ใจดี', 5)); a.put(1, family('ยาว'.repeat(8), 5)); await a.sync.signUp('a@b.co', 'secret1');
  b.put(3, family('ของเดิม', 2)); await b.sync.signIn('a@b.co', 'secret1');
  const before = JSON.stringify([...b.map].sort()), set = b.backend.setItem; let blocked = true;
  b.backend.setItem = (k, v) => { if (blocked && k.endsWith(':slot2')) { blocked = false; throw new Error('quota'); } set(k, v); };
  assert.equal(b.take(), false); assert.equal(JSON.stringify([...b.map].sort()), before); assert.equal(b.phase(), 'conflict'); assert.equal(b.names(), ',,,ของเดิม');
});
test('a damaged family here is never pushed over a good online copy', async () => {
  const srv = makeServer(), d = device(srv); d.put(0, family('ใจดี', 5)); d.put(1, family('ทะเล', 2)); await d.sync.signUp('a@b.co', 'secret1');
  d.map.set('papercut:life-time:slot2', '{broken'); d.sync.touch(); await d.day(); assert.equal(online(srv).length, 2); assert.match(d.sync.get().error, /เปิดไม่ได้/);
});
test('all families deleted here: the online ones are kept and offered back', async () => {
  const srv = makeServer(), d = device(srv); d.put(0, family('ใจดี', 5)); await d.sync.signUp('a@b.co', 'secret1');
  d.slots.clear(0); d.town.clearSlot(0); d.sync.touch(); await d.day(); assert.equal(online(srv).length, 1);
  const again = d.open(); await again.start(); assert.equal(again.get().phase, 'conflict'); assert.equal(again.get().cloud.recommended, 'cloud');
});
test('an account from another game: this game is sent only after the player asks', async () => {
  const srv = makeServer(), d = device(srv); d.put(0, family('ใจดี', 5));
  const other = device(srv); await other.sync.signUp('a@b.co', 'secret1'); d.map.set(AUTH_STORAGE_KEY, other.map.get(AUTH_STORAGE_KEY));
  d.sync = d.open(); await d.sync.start(); assert.equal(d.phase(), 'empty'); d.sync.touch(); await d.day(); assert.equal(writes(srv), 0);
  d.clock.t += 20000; await d.sync.syncNow(); assert.equal(d.phase(), 'synced'); assert.equal(online(srv).length, 1);
});
test('two tabs of one device do not fight', async () => {
  const srv = makeServer(), d = device(srv); d.put(0, family('ใจดี', 5)); await d.sync.signUp('a@b.co', 'secret1'); const tab = d.open(); await tab.start(); assert.equal(tab.get().phase, 'synced');
  d.put(0, family('ใจดี', 6)); await d.day(); d.put(0, family('ใจดี', 7)); tab.touch(); d.clock.t += 100000; await tab.onDay(); assert.equal(tab.get().phase, 'synced'); assert.equal(online(srv)[0].day, 7);
});
test('no net, a lost answer and a server that refuses all keep the game and say why', async () => {
  const srv = makeServer(), d = device(srv); d.put(0, family('ใจดี', 5)); srv.reject = true; await d.sync.signUp('a@b.co', 'secret1');
  assert.equal(d.phase(), 'empty'); assert.match(d.sync.get().error, /ยังไม่รับเซฟ/); srv.reject = false; d.clock.t += 20000; await d.sync.syncNow(); assert.equal(d.phase(), 'synced');
  srv.down = true; d.put(0, family('ใจดี', 6)); await d.day(); assert.match(d.sync.get().error, /ต่อเน็ตไม่ได้/); srv.down = false; await d.day(); assert.equal(online(srv)[0].day, 6);
  srv.dropAnswer = true; d.put(0, family('ใจดี', 7)); await d.day(); srv.dropAnswer = false; await d.day(); assert.equal(d.phase(), 'synced'); assert.equal(online(srv)[0].day, 7); assert.equal(d.names(), 'ใจดี,,,');
});
test('delete online and sign out leave the families here', async () => {
  const srv = makeServer(), d = device(srv); d.put(0, family('ใจดี', 5)); await d.sync.signUp('a@b.co', 'secret1');
  await d.sync.deleteCloud(); assert.equal(srv.rows.size, 0); assert.equal(d.phase(), 'empty'); d.sync.touch(); await d.day(); assert.equal(srv.rows.size, 0, 'a deleted online save does not come back by itself');
  await d.sync.signOut(); assert.equal(d.phase(), 'signed_out'); assert.equal(d.map.has(AUTH_STORAGE_KEY), false); assert.equal(d.names(), 'ใจดี,,,');
  assert.equal(errorCodeOf(400, '{"code":"23514"}'), 'REJECTED');
});
