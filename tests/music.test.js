import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createPaperAudio } from '../core/fx/audio.js';
import { createPaperMusic } from '../core/fx/music.js';

const sfxConfig = JSON.parse(readFileSync(new URL('../data/sfx-cues.json', import.meta.url), 'utf8'));
const musicConfig = JSON.parse(readFileSync(new URL('../data/music.json', import.meta.url), 'utf8'));

function makeMockAudioContext() {
  const created = { sources: [], oscs: [], gains: [] };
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
    createGain() {
      const g = { gain: param(1), connect() {}, disconnect() {} };
      created.gains.push(g);
      return g;
    }
    createDynamicsCompressor() {
      return { threshold: param(-10), knee: param(12), ratio: param(8), attack: param(0.003), release: param(0.12), connect() {}, disconnect() {} };
    }
    createBiquadFilter() { return { type: 'lowpass', frequency: param(1000), Q: param(1), connect() {}, disconnect() {} }; }
    createBuffer(ch, len) { const arr = new Float32Array(len); return { getChannelData: () => arr }; }
    createBufferSource() {
      const n = { buffer: null, loop: false, onended: null, connect() {}, disconnect() {}, start() {}, stop() { this.stopped = true; } };
      created.sources.push(n);
      return n;
    }
    createOscillator() {
      const n = { type: 'triangle', frequency: param(440), detune: param(0), onended: null, connect() {}, disconnect() {}, start() {}, stop() { this.stopped = true; } };
      created.oscs.push(n);
      return n;
    }
    suspend() { this.state = 'suspended'; return Promise.resolve(); }
    resume() { this.state = 'running'; return Promise.resolve(); }
    close() { this.state = 'closed'; return Promise.resolve(); }
  }
  return { MockAudioContext, created };
}

test('music.json has valid build and map tracks and camera_shutter exists in sfx-cues.json', () => {
  assert.ok(musicConfig.tracks.build, 'build track exists');
  assert.ok(musicConfig.tracks.map, 'map track exists');
  assert.ok(sfxConfig.cues.camera_shutter, 'camera_shutter cue exists');
  for (const id of ['build', 'map']) {
    const t = musicConfig.tracks[id];
    assert.ok(t.bpm >= 80 && t.bpm <= 130);
    assert.ok(Array.isArray(t.sequence) && t.sequence.length >= 2);
    for (const patId of t.sequence) {
      const pat = t.patterns[patId];
      assert.ok(pat && Array.isArray(pat.notes) && pat.notes.length > 0, `pattern ${patId} valid`);
      for (const n of pat.notes) {
        assert.ok(musicConfig.instruments[n.inst], `instrument ${n.inst} exists`);
      }
    }
  }
});

test('split SFX and Music mute controls operate independently and persist cleanly', () => {
  const { MockAudioContext } = makeMockAudioContext();
  const mem = new Map();
  const storage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  const audio = createPaperAudio({ config: sfxConfig, storage, AudioContextCtor: MockAudioContext });
  audio.unlock();

  const timers = new Map();
  let nextTimer = 1;
  const music = createPaperMusic({
    config: musicConfig,
    audio,
    setTimer: (fn) => { const id = nextTimer++; timers.set(id, fn); return id; },
    clearTimer: (id) => timers.delete(id),
    random: () => 0.5,
  });

  // Play build music and camera shutter
  assert.equal(music.play('build'), true);
  assert.equal(music.currentTrack(), 'build');
  assert.ok(music.getActiveVoiceCount() <= musicConfig.maxPolyphony);
  assert.equal(audio.play('camera_shutter'), true);

  // Mute SFX only: music keeps playing, SFX blocked
  audio.setSfxMuted(true);
  assert.equal(audio.isSfxMuted(), true);
  assert.equal(audio.isMusicMuted(), false);
  assert.equal(audio.play('paper_tap'), false);
  assert.equal(music.currentTrack(), 'build');

  // Mute Music only: music stops timer & voices, SFX works again
  audio.setSfxMuted(false);
  audio.setMusicMuted(true);
  assert.equal(music.currentTrack(), null);
  assert.equal(timers.size, 0, 'scheduler timer stopped when music muted');
  assert.equal(audio.play('paper_tap'), true);

  // Unmute Music: resumes wanted track automatically
  audio.setMusicMuted(false);
  assert.equal(music.currentTrack(), 'build');

  // Switch to map track and verify visibility pause/resume
  assert.equal(music.play('map'), true);
  assert.equal(music.currentTrack(), 'map');
  audio.handleVisibility(true);
  assert.equal(music.currentTrack(), null);
  assert.equal(timers.size, 0);
  audio.handleVisibility(false);
  assert.equal(music.currentTrack(), 'map');

  // Persistence round-trip
  audio.setMusicMuted(true);
  const audio2 = createPaperAudio({ config: sfxConfig, storage, AudioContextCtor: MockAudioContext });
  assert.equal(audio2.isSfxMuted(), false);
  assert.equal(audio2.isMusicMuted(), true);

  music.destroy();
  audio.destroy();
  audio2.destroy();
});

test('home track is a valid slow loop and big moments duck only the music', () => {
  const t = musicConfig.tracks.home;
  assert.ok(t.bpm < musicConfig.tracks.build.bpm && t.gain <= musicConfig.tracks.build.gain, 'calmer than build');
  for (const id of t.sequence) for (const n of t.patterns[id].notes) {
    assert.ok(musicConfig.instruments[n.inst]);
    assert.ok(n.startBeat >= 0 && n.startBeat < t.patterns[id].lengthBeats);
  }
  const { MockAudioContext, created } = makeMockAudioContext();
  let clock = 0;
  const audio = createPaperAudio({ config: sfxConfig, AudioContextCtor: MockAudioContext, now: () => (clock += 5000) });
  audio.unlock();
  const music = createPaperMusic({ config: musicConfig, audio, setTimer: () => 1, clearTimer: () => {}, random: () => 0.5 });
  assert.equal(music.play('home'), true);
  assert.equal(music.wantedTrack(), 'home');
  const duck = created.gains[1].gain, calls = [];
  duck.setTargetAtTime = (v, at) => calls.push([v, at]);
  audio.play('paper_tap');
  assert.equal(calls.length, 0, 'small sounds leave the music alone');
  audio.play('promote_fanfare');
  assert.equal(calls.length, 2);
  assert.ok(calls[0][0] < 0.5 && calls[1][0] === 1 && calls[1][1] >= 1 && calls[1][1] <= 2, 'dips, then swells back within 1-2 s');
  audio.setMusicMuted(true);
  assert.equal(audio.duckMusic(), false);
  music.stop(); music.destroy(); audio.destroy();
});
