// PaperCut Core fx: procedural tactile paper audio manager (Web Audio API, zero audio files).
// Listens to "papercut:sfx" (and optional "papercut:time"), unlocks safely on first mobile gesture,
// limits polyphony + gain staging, and suspends cleanly when the tab is hidden.

const DEFAULT_CHANNELS = { sfx: 0.85, foley: 0.9, ui: 0.75, ambient: 0.22, nature: 0.5, music: 0.55 };
// Player-facing loudness steps. "off" is the mute flag, so it is not listed here.
const LEVEL_SCALE = { soft: 0.5, normal: 1 };
const DEFAULT_AMBIENT = {
  morning: { freq: 520, q: 0.9, gain: 0.14 },
  day: { freq: 680, q: 0.8, gain: 0.16 },
  evening: { freq: 380, q: 1.1, gain: 0.13 },
  night: { freq: 240, q: 1.4, gain: 0.1 },
};

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function periodFromMinute(min) {
  const m = ((Number(min) || 0) % 1440 + 1440) % 1440;
  if (m >= 300 && m < 660) return 'morning';
  if (m >= 660 && m < 1020) return 'day';
  if (m >= 1020 && m < 1260) return 'evening';
  return 'night';
}

function makeNoiseBuffers(ctx, seconds = 1.2) {
  const len = Math.max(1, Math.floor((ctx.sampleRate || 44100) * seconds));
  const white = ctx.createBuffer(1, len, ctx.sampleRate || 44100);
  const pink = ctx.createBuffer(1, len, ctx.sampleRate || 44100);
  const w = white.getChannelData(0), p = pink.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < len; i++) {
    const r = Math.random() * 2 - 1;
    w[i] = r * 0.65;
    b0 = 0.99886 * b0 + r * 0.0555179;
    b1 = 0.99332 * b1 + r * 0.0750759;
    b2 = 0.96900 * b2 + r * 0.1538520;
    b3 = 0.86650 * b3 + r * 0.3104856;
    b4 = 0.55000 * b4 + r * 0.5329522;
    b5 = -0.7616 * b5 - r * 0.0168980;
    p[i] = clamp((b0 + b1 + b2 + b3 + b4 + b5 + b6 + r * 0.5362) * 0.09, -1, 1);
    b6 = r * 0.115926;
  }
  return { white, pink };
}

export function createPaperAudio({
  config = {},
  storage = null,
  storageKey = 'papercut:life-time:audio',
  AudioContextCtor = null,
  now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()),
  random = () => Math.random(),
  setTimer = (fn, ms) => { const id = setTimeout(fn, ms); id?.unref?.(); return id; },
  clearTimer = (id) => clearTimeout(id),
} = {}) {
  const cues = config.cues || {};
  const ambientPresets = { ...DEFAULT_AMBIENT, ...(config.ambient || {}) };
  const maxPolyphony = Math.max(1, config.maxPolyphony || 8);
  const masterLevel = clamp(config.masterGain ?? 0.72, 0.1, 0.95);

  const saved = (() => {
    try { return storage ? JSON.parse(storage.getItem(storageKey)) || {} : {}; } catch { return {}; }
  })();

  const legacyMuted = Boolean(saved.muted);
  const state = {
    muted: legacyMuted,
    sfxMuted: saved.sfxMuted !== undefined ? Boolean(saved.sfxMuted) : legacyMuted,
    musicMuted: saved.musicMuted !== undefined ? Boolean(saved.musicMuted) : legacyMuted,
    sfxLevel: Object.hasOwn(LEVEL_SCALE, saved.sfxLevel) ? saved.sfxLevel : 'normal',
    musicLevel: Object.hasOwn(LEVEL_SCALE, saved.musicLevel) ? saved.musicLevel : 'normal',
    channels: { ...DEFAULT_CHANNELS, ...(config.channels || {}), ...(saved.channels || {}) },
    period: 'day',
    speed: 1,
    viewFloor: 0,
    hidden: false,
    musicActive: false,
  };

  let ctx = null, master = null, limiter = null, buffers = null, duckGain = null, sparseTimer = null;
  const buses = {};
  const activeVoices = [];
  const lastPlayed = new Map();
  let ambientNode = null;
  let detachFns = [];
  const listeners = new Set();

  const emitState = (ev) => {
    for (const fn of listeners) {
      try { fn(ev); } catch { /* ignore listener errors */ }
    }
  };

  const persist = () => {
    if (!storage) return;
    try {
      storage.setItem(storageKey, JSON.stringify({
        muted: state.sfxMuted && state.musicMuted,
        sfxMuted: state.sfxMuted,
        musicMuted: state.musicMuted,
        sfxLevel: state.sfxLevel,
        musicLevel: state.musicLevel,
        channels: state.channels,
      }));
    } catch { /* ignore private-mode quota */ }
  };

  const resolveCtor = () => {
    if (AudioContextCtor) return AudioContextCtor;
    if (typeof window !== 'undefined') return window.AudioContext || window.webkitAudioContext || null;
    return null;
  };

  const allMuted = () => state.sfxMuted && state.musicMuted;

  const busLevel = (ch) => clamp((state.channels[ch] ?? 0.8) * LEVEL_SCALE[ch === 'music' ? state.musicLevel : state.sfxLevel], 0, 1);

  const applyGains = () => {
    if (!ctx || !master) return;
    const t = ctx.currentTime || 0;
    const targetMaster = (allMuted() || state.hidden) ? 0.0001 : masterLevel;
    if (master.gain.setTargetAtTime) master.gain.setTargetAtTime(targetMaster, t, 0.02);
    else master.gain.value = targetMaster;
    for (const [k, bus] of Object.entries(buses)) {
      const busMuted = k === 'music' ? state.musicMuted : state.sfxMuted;
      const v = (busMuted || state.hidden) ? 0.0001 : busLevel(k);
      if (bus.gain.setTargetAtTime) bus.gain.setTargetAtTime(v, t, 0.02);
      else bus.gain.value = v;
    }
    updateAmbientNode();
    syncSparse();
  };

  // Sparse ambience: one short nature cue now and then on top of the wind bed. A single timer, and none at all while silent.
  const sparse = config.sparseAmbient || null;
  const stopSparse = () => {
    if (sparseTimer !== null) clearTimer(sparseTimer);
    sparseTimer = null;
  };
  const syncSparse = () => {
    if (!sparse || !ctx || state.sfxMuted || state.hidden) return stopSparse();
    if (sparseTimer !== null) return;
    const lo = Math.max(2, sparse.minGapSec ?? 9), hi = Math.max(lo, sparse.maxGapSec ?? 20);
    sparseTimer = setTimer(() => {
      sparseTimer = null;
      const list = sparse.periods?.[state.period] || [];
      const quiet = state.speed > 0 && state.speed < 6 && !state.musicActive && activeVoices.length <= 3;
      if (quiet && list.length) play(list[Math.min(list.length - 1, Math.floor(random() * list.length))], { velocity: 0.35 + random() * 0.45 });
      syncSparse();
    }, (lo + random() * (hi - lo)) * 1000);
  };

  // Dip the music under a big moment, then let it swell back. The music bus itself keeps the player's level.
  const duckMusic = ({ depth = 0.4, hold = 1.2 } = {}) => {
    if (!ctx || !duckGain || state.musicMuted || state.hidden) return false;
    const t = ctx.currentTime || 0, g = duckGain.gain;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(clamp(depth, 0.1, 1), t, 0.05);
    g.setTargetAtTime(1, t + clamp(hold, 0.1, 3), 0.3);
    return true;
  };

  const updateAmbientNode = () => {
    if (!ctx || !ambientNode) return;
    const preset = ambientPresets[state.period] || ambientPresets.day;
    const speedScale = state.speed === 0 ? 0.25 : state.speed >= 6 ? 0.55 : 1;
    const floorScale = state.viewFloor > 0 && (state.period === 'morning' || state.period === 'day') ? 1.12 : 1;
    const freqScale = (state.speed >= 6 ? 1.15 : 1) * floorScale;
    const t = ctx.currentTime || 0;
    const g = (state.sfxMuted || state.hidden) ? 0.0001 : clamp(preset.gain * speedScale, 0.0001, 0.4);
    const f = clamp(preset.freq * freqScale, 120, 4000);
    if (ambientNode.filter.frequency.setTargetAtTime) {
      ambientNode.filter.frequency.setTargetAtTime(f, t, 0.35);
      ambientNode.filter.Q.setTargetAtTime(preset.q, t, 0.35);
      ambientNode.gain.gain.setTargetAtTime(g, t, 0.35);
    } else {
      ambientNode.filter.frequency.value = f;
      ambientNode.filter.Q.value = preset.q;
      ambientNode.gain.gain.value = g;
    }
  };

  const startAmbient = () => {
    if (!ctx || !buffers || ambientNode || !buses.ambient) return;
    try {
      const src = ctx.createBufferSource();
      src.buffer = buffers.pink;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      const gain = ctx.createGain();
      gain.gain.value = 0.0001;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(buses.ambient);
      src.start();
      ambientNode = { src, filter, gain };
      updateAmbientNode();
    } catch { /* ignore on minimal mocks */ }
  };

  const unlock = () => {
    if (!ctx) {
      const Ctor = resolveCtor();
      if (!Ctor) return false;
      ctx = new Ctor();
      master = ctx.createGain();
      master.gain.value = state.muted ? 0.0001 : masterLevel;
      if (typeof ctx.createDynamicsCompressor === 'function') {
        limiter = ctx.createDynamicsCompressor();
        limiter.threshold.value = -10;
        limiter.knee.value = 12;
        limiter.ratio.value = 8;
        limiter.attack.value = 0.003;
        limiter.release.value = 0.12;
        master.connect(limiter);
        limiter.connect(ctx.destination);
      } else {
        master.connect(ctx.destination);
      }
      duckGain = ctx.createGain();
      duckGain.gain.value = 1;
      duckGain.connect(master);
      for (const ch of Object.keys(DEFAULT_CHANNELS)) {
        const g = ctx.createGain();
        g.gain.value = busLevel(ch);
        g.connect(ch === 'music' ? duckGain : master);
        buses[ch] = g;
      }
      buffers = makeNoiseBuffers(ctx);
      startAmbient();
    }
    if (ctx.state !== 'running' && !state.hidden && typeof ctx.resume === 'function') {
      ctx.resume().catch(() => {});
    }
    applyGains();
    emitState({ type: 'unlock' });
    return true;
  };

  const trimPolyphony = () => {
    while (activeVoices.length >= maxPolyphony) {
      const oldest = activeVoices.shift();
      try {
        const t = ctx?.currentTime || 0;
        if (oldest.env?.gain?.cancelScheduledValues) {
          oldest.env.gain.cancelScheduledValues(t);
          oldest.env.gain.setTargetAtTime(0.0001, t, 0.01);
        }
        oldest.stop?.(t + 0.03);
      } catch { /* already stopped */ }
    }
  };

  const triggerLayer = (layer, bus, baseGain, jitterFactor, velocity) => {
    const t0 = (ctx.currentTime || 0) + (layer.delay || 0);
    const dur = Math.max(0.015, layer.dur || 0.08);
    const velScale = 0.65 + clamp(velocity, 0, 1) * 0.55;
    const peak = clamp(baseGain * (layer.gain ?? 0.5) * velScale, 0.001, 0.9);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(peak, t0 + (layer.attack ? Math.min(layer.attack, dur * 0.7) : Math.min(0.012, dur * 0.25)));
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    env.connect(bus);

    let src = null, filter = null;
    if (layer.kind === 'noise') {
      src = ctx.createBufferSource();
      src.buffer = layer.color === 'white' ? buffers.white : buffers.pink;
      filter = ctx.createBiquadFilter();
      filter.type = layer.filter || 'bandpass';
      const fStart = clamp((layer.freq || 1200) * jitterFactor * (0.85 + velocity * 0.3), 80, 12000);
      filter.frequency.setValueAtTime(fStart, t0);
      if (layer.freqEnd) {
        const fEnd = clamp(layer.freqEnd * jitterFactor * (0.85 + velocity * 0.3), 80, 12000);
        filter.frequency.exponentialRampToValueAtTime(fEnd, t0 + dur);
      }
      filter.Q.value = layer.q ?? 1.5;
      src.connect(filter);
      filter.connect(env);
    } else {
      src = ctx.createOscillator();
      src.type = layer.wave || 'triangle';
      const fStart = clamp((layer.freq || 440) * jitterFactor, 40, 8000);
      src.frequency.setValueAtTime(fStart, t0);
      if (layer.freqEnd) {
        src.frequency.exponentialRampToValueAtTime(clamp(layer.freqEnd * jitterFactor, 40, 8000), t0 + dur);
      }
      src.connect(env);
    }

    const voice = {
      env,
      stop: (when) => { try { src.stop(when); } catch { /* ignore */ } },
    };
    activeVoices.push(voice);

    const cleanup = () => {
      const idx = activeVoices.indexOf(voice);
      if (idx !== -1) activeVoices.splice(idx, 1);
      try { src.disconnect(); } catch {}
      try { filter?.disconnect(); } catch {}
      try { env.disconnect(); } catch {}
    };
    src.onended = cleanup;

    src.start(t0);
    src.stop(t0 + dur + 0.02);
  };

  const play = (soundName, { velocity = 0.7, gainScale = 1 } = {}) => {
    if (!soundName || !Object.hasOwn(cues, soundName)) return false;
    if (state.sfxMuted || state.hidden || !ctx) return false;
    const cue = cues[soundName];
    if (cue.skipHighSpeed && state.speed >= 8) return false;
    const isUi = cue.channel === 'ui';
    const speedCooldownScale = isUi ? 1 : (state.speed >= 6 ? 2.5 : state.speed >= 3 ? 1.6 : 1);
    const speedGainScale = isUi ? 1 : (state.speed >= 6 ? 0.72 : state.speed >= 3 ? 0.85 : 1);
    const tNow = now();
    const wait = (cue.cooldown ?? 60) * speedCooldownScale;
    if (tNow - (lastPlayed.get(soundName) ?? -Infinity) < wait) return false;
    lastPlayed.set(soundName, tNow);

    const bus = buses[cue.channel] || buses.sfx || master;
    const jitter = cue.jitter ?? 0.08;
    const jitterFactor = 1 + (random() * 2 - 1) * jitter;
    const baseGain = clamp((cue.gain ?? 0.25) * gainScale * speedGainScale, 0.01, 0.9);
    const layers = Array.isArray(cue.layers) ? cue.layers : [];

    for (const layer of layers) {
      trimPolyphony();
      triggerLayer(layer, bus, baseGain, jitterFactor, velocity);
    }
    if (cue.duck) duckMusic(cue.duck);
    return true;
  };

  const setMuted = (muted) => {
    const v = Boolean(muted);
    state.muted = v;
    state.sfxMuted = v;
    state.musicMuted = v;
    persist();
    applyGains();
    emitState({ type: 'musicMute', muted: state.musicMuted });
  };

  const setSfxMuted = (muted) => {
    state.sfxMuted = Boolean(muted);
    state.muted = allMuted();
    persist();
    applyGains();
  };

  const setMusicMuted = (muted) => {
    state.musicMuted = Boolean(muted);
    state.muted = allMuted();
    persist();
    applyGains();
    emitState({ type: 'musicMute', muted: state.musicMuted });
  };

  // kind: 'sfx' | 'music', level: 'off' | 'soft' | 'normal'. Unmuting later returns to the last audible level.
  const setLevel = (kind, level) => {
    if (kind !== 'sfx' && kind !== 'music') return false;
    if (level !== 'off' && !Object.hasOwn(LEVEL_SCALE, level)) return false;
    if (level !== 'off') state[`${kind}Level`] = level;
    (kind === 'sfx' ? setSfxMuted : setMusicMuted)(level === 'off');
    return true;
  };
  const getLevel = (kind) => (kind === 'music'
    ? (state.musicMuted ? 'off' : state.musicLevel)
    : (state.sfxMuted ? 'off' : state.sfxLevel));

  const setChannelVolume = (channel, value) => {
    if (!Object.hasOwn(DEFAULT_CHANNELS, channel)) return;
    state.channels[channel] = clamp(Number(value) || 0, 0, 1);
    persist();
    applyGains();
  };

  const setTimeOfDay = (minuteOfDay) => {
    const next = periodFromMinute(minuteOfDay);
    if (next === state.period) return next;
    state.period = next;
    updateAmbientNode();
    return next;
  };

  const setSpeed = (speed) => {
    const next = Number(speed) || 0;
    if (next === state.speed) return;
    state.speed = next;
    updateAmbientNode();
  };

  const handleVisibility = (hidden) => {
    state.hidden = Boolean(hidden);
    if (!ctx) return;
    if (state.hidden) {
      if (typeof ctx.suspend === 'function') ctx.suspend().catch(() => {});
    } else if (!allMuted()) {
      if (typeof ctx.resume === 'function') ctx.resume().catch(() => {});
    }
    applyGains();
    emitState({ type: 'visibility', hidden: state.hidden });
  };

  const attachWindow = (win = typeof window !== 'undefined' ? window : null, doc = typeof document !== 'undefined' ? document : null) => {
    if (!win) return () => {};
    const onGesture = () => unlock();
    const onSfx = (e) => {
      const d = e?.detail;
      if (!d) return;
      const name = typeof d === 'string' ? d : d.sound;
      play(name, { velocity: d.velocity ?? 0.7, gainScale: d.gainScale ?? 1 });
    };
    const onTime = (e) => {
      const d = e?.detail;
      if (!d) return;
      if (d.min !== undefined) setTimeOfDay(d.min);
      if (d.speed !== undefined) setSpeed(d.speed);
    };
    const onVis = () => handleVisibility(Boolean(doc?.hidden));

    const gestures = ['pointerdown', 'touchstart', 'touchend', 'click', 'keydown'];
    const gestureOpts = { capture: true, passive: true };
    for (const g of gestures) win.addEventListener(g, onGesture, gestureOpts);
    win.addEventListener('papercut:sfx', onSfx);
    win.addEventListener('papercut:time', onTime);
    doc?.addEventListener('visibilitychange', onVis);

    const detach = () => {
      for (const g of gestures) win.removeEventListener(g, onGesture, gestureOpts);
      win.removeEventListener('papercut:sfx', onSfx);
      win.removeEventListener('papercut:time', onTime);
      doc?.removeEventListener('visibilitychange', onVis);
    };
    detachFns.push(detach);
    return detach;
  };

  const destroy = () => {
    for (const fn of detachFns) fn();
    detachFns = [];
    stopSparse();
    try { ambientNode?.src.stop(); ambientNode?.src.disconnect(); } catch {}
    ambientNode = null;
    while (activeVoices.length) {
      const v = activeVoices.pop();
      v.stop?.();
    }
    if (ctx && typeof ctx.close === 'function') ctx.close().catch(() => {});
    ctx = null;
    duckGain = null;
  };

  return {
    unlock,
    play,
    setMuted,
    isMuted: () => allMuted(),
    setSfxMuted,
    isSfxMuted: () => state.sfxMuted,
    setMusicMuted,
    isMusicMuted: () => state.musicMuted,
    setLevel,
    getLevel,
    duckMusic,
    setMusicActive: (active) => { state.musicActive = Boolean(active); },
    getMusicBus: () => (ctx && buses.music ? { ctx, bus: buses.music, buffers } : null),
    onStateChange: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
    setChannelVolume,
    setTimeOfDay,
    setSpeed,
    setViewFloor: (fl) => { const next = fl ? 1 : 0; if (state.viewFloor === next) return; state.viewFloor = next; updateAmbientNode(); },
    handleVisibility,
    attachWindow,
    destroy,
    getSettings: () => ({ muted: allMuted(), sfxMuted: state.sfxMuted, musicMuted: state.musicMuted, channels: { ...state.channels }, period: state.period, speed: state.speed }),
    getActiveVoiceCount: () => activeVoices.length,
    hasCue: (name) => Object.hasOwn(cues, name),
  };
}
