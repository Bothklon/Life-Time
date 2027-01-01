import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createPaperAudio, periodFromMinute } from '../core/fx/audio.js';
import { createFoley } from '../core/fx/foley.js';

const foleyMap = JSON.parse(readFileSync(new URL('../data/foley.json', import.meta.url), 'utf8'));
const sfxConfig = JSON.parse(readFileSync(new URL('../data/sfx-cues.json', import.meta.url), 'utf8'));
const narrativeData = JSON.parse(readFileSync(new URL('../data/narrative.json', import.meta.url), 'utf8'));

function makeMockAudioContext() {
  const created = { sources: [], oscs: [], suspended: 0, resumed: 0, closed: 0 };
  const param = (v = 0) => ({
    value: v,
    setValueAtTime(x) { this.value = x; },
    linearRampToValueAtTime(x) { this.value = x; },
    exponentialRampToValueAtTime(x) { this.value = x; },
    setTargetAtTime(x) { this.value = x; },
    cancelScheduledValues() {},
  });
  class MockAudioContext {
    constructor() {
      this.sampleRate = 44100;
      this.currentTime = 0;
      this.state = 'running';
      this.destination = { id: 'dest' };
    }
    createGain() { return { gain: param(1), connect() {}, disconnect() {} }; }
    createDynamicsCompressor() {
      return { threshold: param(-10), knee: param(12), ratio: param(8), attack: param(0.003), release: param(0.12), connect() {}, disconnect() {} };
    }
    createBiquadFilter() { return { type: 'bandpass', frequency: param(1000), Q: param(1), connect() {}, disconnect() {} }; }
    createBuffer(ch, len) { const arr = new Float32Array(len); return { getChannelData: () => arr }; }
    createBufferSource() {
      const n = { buffer: null, loop: false, onended: null, connect() {}, disconnect() {}, start() {}, stop() { this.stopped = true; } };
      created.sources.push(n);
      return n;
    }
    createOscillator() {
      const n = { type: 'sine', frequency: param(440), onended: null, connect() {}, disconnect() {}, start() {}, stop() { this.stopped = true; } };
      created.oscs.push(n);
      return n;
    }
    suspend() { this.state = 'suspended'; created.suspended++; return Promise.resolve(); }
    resume() { this.state = 'running'; created.resumed++; return Promise.resolve(); }
    close() { this.state = 'closed'; created.closed++; return Promise.resolve(); }
  }
  return { MockAudioContext, created };
}

test('every cue referenced in data/foley.json exists in data/sfx-cues.json', () => {
  for (const [event, entry] of Object.entries(foleyMap)) {
    const sound = typeof entry === 'string' ? entry : entry.sound;
    assert.ok(Object.hasOwn(sfxConfig.cues, sound), `missing cue "${sound}" for event "${event}"`);
  }
});

test('unknown cues and locked state fail safely without throwing', () => {
  const { MockAudioContext } = makeMockAudioContext();
  const audio = createPaperAudio({ config: sfxConfig, AudioContextCtor: MockAudioContext });
  assert.equal(audio.play('paper_tap'), false, 'should not play before unlock');
  assert.equal(audio.unlock(), true);
  assert.equal(audio.play('non_existent_cue'), false, 'unknown cue must be skipped safely');
  assert.equal(audio.play('paper_tap'), true, 'known cue plays after unlock');
  audio.destroy();
});

test('enforces polyphony cap, cooldowns, mute persistence, and visibility hygiene', () => {
  const { MockAudioContext, created } = makeMockAudioContext();
  const mem = new Map();
  const storage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  let clock = 1000;
  const audio = createPaperAudio({ config: { ...sfxConfig, maxPolyphony: 4 }, storage, AudioContextCtor: MockAudioContext, now: () => clock });
  audio.unlock();

  assert.equal(audio.play('paper_tap'), true);
  assert.equal(audio.play('paper_tap'), false, 'cooldown blocks rapid duplicate');
  clock += 100;
  assert.equal(audio.play('promote_fanfare'), true);
  assert.ok(audio.getActiveVoiceCount() <= 4, 'polyphony stays within cap');

  audio.setMuted(true);
  clock += 500;
  assert.equal(audio.play('paper_tap'), false, 'muted blocks playback');
  const saved = JSON.parse(mem.get('papercut:life-time:audio'));
  assert.equal(saved.muted, true);

  audio.setMuted(false);
  audio.handleVisibility(true);
  assert.equal(created.suspended, 1);
  audio.handleVisibility(false);
  assert.equal(created.resumed, 1);

  assert.equal(periodFromMinute(420), 'morning');
  assert.equal(periodFromMinute(780), 'day');
  assert.equal(periodFromMinute(1140), 'evening');
  assert.equal(periodFromMinute(60), 'night');
  assert.equal(audio.setTimeOfDay(1140), 'evening');
  audio.setSpeed(0);
  assert.equal(audio.getSettings().speed, 0);
  audio.destroy();
});

test('every sfx in data/narrative.json resolves through foley.json to sfx-cues.json', () => {
  const events = Array.isArray(narrativeData.events) ? narrativeData.events : [];
  assert.ok(events.length > 0, 'narrative events exist');
  for (const ev of events) {
    const refs = [ev.juice?.sfx, ...(ev.choices || []).map(c => c.juice?.sfx)].filter(Boolean);
    for (const ref of refs) {
      const mapped = Object.hasOwn(foleyMap, ref) ? foleyMap[ref] : ref;
      const sound = typeof mapped === 'string' ? mapped : mapped.sound;
      assert.ok(Object.hasOwn(sfxConfig.cues, sound), `narrative sfx "${ref}" -> "${sound}" missing in sfx-cues.json`);
    }
  }
});

test('handles iOS interrupted state resume and fast-forward 8x cooldown scaling', () => {
  const { MockAudioContext, created } = makeMockAudioContext();
  let clock = 2000;
  const audio = createPaperAudio({ config: sfxConfig, AudioContextCtor: MockAudioContext, now: () => clock });
  audio.unlock();

  // Simulate iOS Safari phone-call interruption
  created.resumed = 0;
  audio.handleVisibility(true);
  audio.handleVisibility(false);
  assert.equal(created.resumed, 1, 'resumes after visibility return');

  // At 8x speed, sfx cooldown stretches (paper_tick base 65ms * 2.5 = 162.5ms), while ui tap stays crisp (45ms)
  audio.setSpeed(8);
  assert.equal(audio.play('paper_tick'), true);
  clock += 100;
  assert.equal(audio.play('paper_tick'), false, '8x stretches sfx cooldown to prevent chatter spam');
  clock += 80;
  assert.equal(audio.play('paper_tick'), true, 'plays once stretched cooldown passes');

  assert.equal(audio.play('paper_tap'), true);
  clock += 50;
  assert.equal(audio.play('paper_tap'), true, 'ui channel stays responsive at 8x');
  audio.destroy();
});

test('Pack 2 service and burglar/police cues exist, stay within safe gain, and play cleanly', () => {
  const pack2Events = [
    'service.arrive', 'maid.clean', 'gardener.water',
    'burglar.arrive', 'alarm.ring', 'police.arrive', 'burglar.caught', 'burglar.steal',
  ];
  const { MockAudioContext } = makeMockAudioContext();
  let clock = 5000;
  const audio = createPaperAudio({ config: sfxConfig, AudioContextCtor: MockAudioContext, now: () => clock });
  audio.unlock();
  for (const ev of pack2Events) {
    const sound = foleyMap[ev];
    assert.ok(sound, `foley.json maps ${ev}`);
    const cue = sfxConfig.cues[sound];
    assert.ok(cue, `sfx-cues.json defines ${sound}`);
    assert.ok(cue.gain <= 0.35, `${sound} gain stays mobile-safe`);
    clock += 1000;
    assert.equal(audio.play(sound), true, `${sound} plays cleanly`);
  }
  audio.destroy();
});

test('Pack 3 baby/child/school and grim reaper cues exist, stay within safe gain, and play cleanly', () => {
  const pack3Events = [
    'baby.born', 'baby.cry', 'baby.care', 'child.grow', 'school.bus', 'homework.done',
    'grim.arrive', 'grim.saved', 'grim.depart',
  ];
  const { MockAudioContext } = makeMockAudioContext();
  let clock = 15000;
  const audio = createPaperAudio({ config: sfxConfig, AudioContextCtor: MockAudioContext, now: () => clock });
  audio.unlock();
  for (const ev of pack3Events) {
    const sound = foleyMap[ev];
    assert.ok(sound, `foley.json maps ${ev}`);
    const cue = sfxConfig.cues[sound];
    assert.ok(cue, `sfx-cues.json defines ${sound}`);
    assert.ok(cue.gain <= 0.35, `${sound} gain stays mobile-safe`);
    clock += 1000;
    assert.equal(audio.play(sound), true, `${sound} plays cleanly`);
  }
  audio.destroy();
});

test('Career 10-tier cues (carpool, milestone, demote/fire, phone, hop, job market) exist, stay mobile-safe, and play cleanly', () => {
  const careerEvents = [
    'carpool.arrive', 'carpool.warn', 'promoted.max',
    'career.demoted', 'career.fired', 'career.boss_warn', 'career.sick_call', 'career.hop',
    'job.newspaper', 'job.hired',
  ];
  const { MockAudioContext } = makeMockAudioContext();
  let clock = 25000;
  const audio = createPaperAudio({ config: sfxConfig, AudioContextCtor: MockAudioContext, now: () => clock });
  audio.unlock();
  for (const ev of careerEvents) {
    const sound = foleyMap[ev];
    assert.ok(sound, `foley.json maps ${ev}`);
    const cue = sfxConfig.cues[sound];
    assert.ok(cue, `sfx-cues.json defines ${sound}`);
    assert.ok(cue.gain <= 0.35, `${sound} gain stays mobile-safe`);
    clock += 1000;
    assert.equal(audio.play(sound), true, `${sound} plays cleanly`);
  }
  audio.setSpeed(8);
  assert.equal(audio.getSettings().speed, 8);
  audio.destroy();
});

const actions = JSON.parse(readFileSync(new URL('../data/actions.json', import.meta.url), 'utf8'));

test('v0.8.22 dedicated cues are mapped, mobile-safe, and every done.<action> key is a real action', () => {
  const events = ['mailbox.open', 'job.quit', 'bill.paid', 'pool.splash', 'fire.start', 'wedding', 'party', 'disco.toggle', 'clown.arrive', 'clown.annoy', 'clown.sob', 'ghost.arrive', 'ghost.scare'];
  for (const ev of events) assert.ok(Object.hasOwn(foleyMap, ev), `foley.json maps ${ev}`);
  for (const [name, cue] of Object.entries(sfxConfig.cues)) {
    assert.ok(cue.gain <= 0.35, `${name} gain stays mobile-safe`);
    assert.ok(cue.layers.length <= 6, `${name} leaves room in the polyphony cap`);
  }
  const done = Object.keys(foleyMap).filter(k => k.startsWith('done.'));
  assert.ok(done.length >= 30);
  const known = JSON.stringify(actions);
  for (const k of done) assert.ok(known.includes(`"${k.slice(5)}"`), `${k} is a real action`);
});

test('foley falls back to the shared event when an action has no sound of its own', () => {
  const played = [];
  let clock = 0;
  const foley = createFoley({ map: foleyMap, play: s => played.push(s), now: () => (clock += 1000) });
  foley.emit('done.cook', 'action.done');
  foley.emit('done.sleep', 'action.done');
  foley.emit('action.done');
  assert.deepEqual(played, ['act_kitchen', 'paper_tick', 'paper_tick']);
});

test('three loudness steps persist, scale the buses, and survive a mute toggle', () => {
  const { MockAudioContext } = makeMockAudioContext();
  const mem = new Map();
  const storage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  const make = () => createPaperAudio({ config: sfxConfig, storage, AudioContextCtor: MockAudioContext });
  const audio = make();
  audio.unlock();
  assert.equal(audio.getLevel('music'), 'normal');
  const full = audio.getMusicBus().bus.gain.value;
  assert.equal(audio.setLevel('music', 'soft'), true);
  assert.ok(Math.abs(audio.getMusicBus().bus.gain.value - full / 2) < 1e-9, 'soft is half of normal');
  assert.equal(audio.getLevel('sfx'), 'normal', 'sfx is separate');
  audio.setLevel('music', 'off');
  assert.equal(audio.isMusicMuted(), true);
  assert.equal(audio.getLevel('music'), 'off');
  audio.setMusicMuted(false);
  assert.equal(audio.getLevel('music'), 'soft', 'unmute returns to the last level');
  assert.equal(audio.setLevel('music', 'loud'), false);
  assert.equal(audio.setLevel('voice', 'soft'), false);
  audio.setLevel('sfx', 'off');
  audio.destroy();
  const again = make();
  assert.equal(again.getLevel('music'), 'soft');
  assert.equal(again.getLevel('sfx'), 'off');
  mem.set('papercut:life-time:audio', JSON.stringify({ muted: true, sfxMuted: false, musicMuted: true }));
  const old = make();
  assert.equal(old.getLevel('music'), 'off', 'saves from before v0.8.22 still load');
  assert.equal(old.getLevel('sfx'), 'normal');
});

test('sparse ambience keeps one timer, stays quiet when it should, and stops when hidden or muted', () => {
  const { MockAudioContext, created } = makeMockAudioContext();
  const timers = new Map();
  let id = 0, clock = 0;
  const audio = createPaperAudio({
    config: sfxConfig, AudioContextCtor: MockAudioContext, now: () => clock, random: () => 0.5,
    setTimer: (fn, ms) => { timers.set(++id, { fn, ms }); return id; }, clearTimer: k => timers.delete(k),
  });
  const fire = () => { const [k, t] = [...timers][0]; timers.delete(k); clock += 20000; const n = created.sources.length + created.oscs.length; t.fn(); return created.sources.length + created.oscs.length - n; };
  audio.unlock(); audio.unlock();
  assert.equal(timers.size, 1, 'one timer however often the screen is tapped');
  assert.ok([...timers.values()][0].ms >= 9000);
  audio.setTimeOfDay(420);
  assert.ok(fire() > 0, 'plays in the morning');
  for (const n of [...created.sources, ...created.oscs]) n.onended?.();
  audio.setSpeed(0); assert.equal(fire(), 0, 'silent when paused');
  audio.setSpeed(8); assert.equal(fire(), 0, 'silent when fast-forwarding');
  audio.setSpeed(1); audio.setMusicActive(true); assert.equal(fire(), 0, 'silent under music');
  audio.setMusicActive(false); assert.ok(fire() > 0);
  assert.equal(timers.size, 1);
  audio.handleVisibility(true); assert.equal(timers.size, 0);
  audio.handleVisibility(false); assert.equal(timers.size, 1);
  audio.setSfxMuted(true); assert.equal(timers.size, 0);
  audio.setSfxMuted(false); assert.equal(timers.size, 1);
  audio.destroy(); assert.equal(timers.size, 0);
});

test('Phase 2 pet SFX cues exist, stay mobile-safe, respect sfx level, and play cleanly', () => {
  const petEvents = [
    'pet.bark', 'pet.bark_warn', 'pet.meow', 'pet.purr',
    'pet.eat', 'pet.play', 'pet.bath', 'pet.scratch', 'pet.trick', 'pet.adopt', 'pet.stray',
    'pet.show_applause', 'pet.show_win',
  ];
  const { MockAudioContext } = makeMockAudioContext();
  let clock = 40000;
  const audio = createPaperAudio({ config: sfxConfig, AudioContextCtor: MockAudioContext, now: () => clock });
  audio.unlock();
  for (const ev of petEvents) {
    const sound = foleyMap[ev];
    assert.ok(sound, `foley.json maps ${ev}`);
    const cue = sfxConfig.cues[sound];
    assert.ok(cue, `sfx-cues.json defines ${sound}`);
    assert.ok(cue.gain <= 0.35, `${sound} gain stays mobile-safe`);
    assert.ok(cue.layers.length <= 6, `${sound} fits polyphony budget`);
    assert.ok(cue.channel === 'sfx' || cue.channel === 'foley', `${sound} routes through sfx level`);
    clock += 1000;
    assert.equal(audio.play(sound), true, `${sound} plays cleanly`);
  }
  audio.setLevel('sfx', 'off');
  clock += 1000;
  assert.equal(audio.play('pet_bark_happy'), false, 'pet cues respect sfx off');
  audio.setLevel('sfx', 'soft');
  clock += 1000;
  assert.equal(audio.play('pet_meow'), true, 'pet cues resume on sfx soft');
  audio.destroy();
});

test('Phase 3 pet show applause and celebration cues exist, stay mobile-safe, and play cleanly', () => {
  const showEvents = ['pet.show_applause', 'pet.show_win'];
  const { MockAudioContext } = makeMockAudioContext();
  let clock = 60000;
  const audio = createPaperAudio({ config: sfxConfig, AudioContextCtor: MockAudioContext, now: () => clock });
  audio.unlock();
  for (const ev of showEvents) {
    const sound = foleyMap[ev];
    assert.ok(sound, `foley.json maps ${ev}`);
    const cue = sfxConfig.cues[sound];
    assert.ok(cue, `sfx-cues.json defines ${sound}`);
    assert.ok(cue.gain <= 0.35, `${sound} gain stays mobile-safe`);
    assert.ok(cue.layers.length <= 6, `${sound} fits polyphony budget`);
    assert.ok(cue.channel === 'sfx' || cue.channel === 'foley', `${sound} routes through sfx level`);
    clock += 1000;
    assert.equal(audio.play(sound), true, `${sound} plays cleanly`);
  }
  assert.ok(sfxConfig.cues.pet_show_win.duck, 'pet_show_win gently ducks music');
  audio.destroy();
});
