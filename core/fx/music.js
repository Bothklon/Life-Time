// PaperCut Core fx: data-driven procedural Web Audio music loop engine (zero audio files).
// Uses a low-CPU lookahead scheduler, shares PaperAudio's AudioContext/master limiter via a dedicated `music` bus,
// and suspends its timer completely whenever stopped, muted, or hidden.

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const midiToHz = (midi) => 440 * Math.pow(2, (Number(midi) - 69) / 12);

export function createPaperMusic({
  config = {},
  audio = null,
  setTimer = (fn, ms) => setInterval(fn, ms),
  clearTimer = (id) => clearInterval(id),
  random = () => Math.random(),
} = {}) {
  const instruments = config.instruments || {};
  const tracks = config.tracks || {};
  const maxPolyphony = Math.max(1, config.maxPolyphony || 5);
  const lookaheadSec = clamp(config.lookaheadSec ?? 0.12, 0.04, 0.35);
  const intervalMs = Math.max(15, Math.round(config.scheduleIntervalMs ?? 35));

  let wantedTrack = null;
  let playingTrack = null;
  let trackGain = null;
  let timerId = null;
  let stepIndex = 0;
  let nextBeatTime = 0;
  let timeline = [];
  let totalBeats = 0;
  let secPerBeat = 0.6;
  let activeVoices = [];
  let hidden = false;
  let enabled = audio ? !audio.isMusicMuted?.() : true;
  let destroyed = false;

  // Flatten a track's sequence of patterns into a sorted beat timeline once per switch.
  function compileTrack(track) {
    const events = [];
    let offset = 0;
    const seq = Array.isArray(track.sequence) ? track.sequence : [];
    const patterns = track.patterns || {};
    for (const key of seq) {
      const pat = patterns[key];
      if (!pat) continue;
      const len = Number(pat.lengthBeats) || 16;
      const notes = Array.isArray(pat.notes) ? pat.notes : [];
      for (const n of notes) {
        events.push({
          ...n,
          beat: offset + (Number(n.startBeat) || 0),
        });
      }
      offset += len;
    }
    events.sort((a, b) => a.beat - b.beat);
    return { events, totalBeats: Math.max(4, offset) };
  }

  function stopVoices(fade = 0.06) {
    const busInfo = audio?.getMusicBus?.();
    const t = busInfo?.ctx?.currentTime || 0;
    while (activeVoices.length) {
      const v = activeVoices.pop();
      try {
        if (v.env?.gain?.cancelScheduledValues) {
          v.env.gain.cancelScheduledValues(t);
          v.env.gain.setTargetAtTime(0.0001, t, Math.max(0.01, fade * 0.35));
        }
        v.stop?.(t + fade + 0.02);
      } catch { /* already stopped */ }
    }
  }

  function trimPolyphony(tNow) {
    while (activeVoices.length >= maxPolyphony) {
      const oldest = activeVoices.shift();
      try {
        if (oldest.env?.gain?.cancelScheduledValues) {
          oldest.env.gain.cancelScheduledValues(tNow);
          oldest.env.gain.setTargetAtTime(0.0001, tNow, 0.012);
        }
        oldest.stop?.(tNow + 0.03);
      } catch { /* ignore */ }
    }
  }

  function triggerNote(ev, when, busInfo, track) {
    const inst = instruments[ev.inst];
    if (!inst) return false;
    if (typeof ev.prob === 'number' && ev.prob < 1 && random() > ev.prob) return false;

    const { ctx, buffers } = busInfo;
    if (!ctx || !trackGain) return false;

    const hum = track.humanize || {};
    const timeJitter = ((random() * 2 - 1) * (hum.timeMs || 0)) / 1000;
    const velJitter = 1 + (random() * 2 - 1) * (hum.velJitter || 0);
    const detuneJitter = (random() * 2 - 1) * (hum.detuneCents || 0);

    // Subtle swing on off-beat eighth notes
    const frac = ((ev.beat % 1) + 1) % 1;
    const swingOffset = Math.abs(frac - 0.5) < 0.05 ? (track.swing || 0) * secPerBeat * 0.5 : 0;

    const t0 = Math.max(ctx.currentTime || 0, when + swingOffset + timeJitter);
    const holdDur = Math.max(0.03, (Number(ev.durBeats) || 0.25) * secPerBeat);
    const adsr = inst.adsr || { a: 0.01, d: 0.15, s: 0.2, r: 0.12 };
    const a = Math.max(0.002, adsr.a ?? 0.01);
    const d = Math.max(0.01, adsr.d ?? 0.15);
    const s = clamp(adsr.s ?? 0.2, 0.001, 1);
    const r = Math.max(0.015, adsr.r ?? 0.12);
    const vel = clamp((ev.vel ?? 0.7) * velJitter, 0.05, 1);
    const peak = clamp((inst.gain ?? 0.25) * vel, 0.002, 0.85);
    const sustainLvl = Math.max(0.0002, peak * s);

    trimPolyphony(t0);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(peak, t0 + a);
    env.gain.exponentialRampToValueAtTime(sustainLvl, t0 + a + d);
    const releaseStart = Math.max(t0 + a + 0.01, t0 + holdDur);
    env.gain.setValueAtTime(sustainLvl, releaseStart);
    env.gain.exponentialRampToValueAtTime(0.0001, releaseStart + r);
    env.connect(trackGain);

    let src = null;
    let filter = null;
    if (inst.filter) {
      filter = ctx.createBiquadFilter();
      filter.type = inst.filter.type || 'lowpass';
      filter.frequency.setValueAtTime(clamp(inst.filter.freq || 1400, 80, 12000), t0);
      filter.Q.value = inst.filter.q ?? 0.8;
      filter.connect(env);
    }
    const dest = filter || env;

    if (inst.kind === 'noise') {
      if (!buffers) return false;
      src = ctx.createBufferSource();
      src.buffer = inst.color === 'white' ? buffers.white : buffers.pink;
      src.connect(dest);
    } else {
      src = ctx.createOscillator();
      src.type = inst.wave || 'triangle';
      const hz = ev.freq || midiToHz(ev.midi ?? 60);
      src.frequency.setValueAtTime(clamp(hz, 40, 8000), t0);
      if (src.detune && typeof src.detune.setValueAtTime === 'function') {
        src.detune.setValueAtTime((inst.detune || 0) + detuneJitter, t0);
      }
      src.connect(dest);
    }

    const voice = {
      env,
      stop: (tStop) => { try { src.stop(tStop); } catch { /* ignore */ } },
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
    src.stop(releaseStart + r + 0.025);
    return true;
  }

  function scheduleTick() {
    if (!playingTrack || !enabled || hidden || destroyed) return;
    const busInfo = audio?.getMusicBus?.();
    if (!busInfo?.ctx) return;
    const track = tracks[playingTrack];
    if (!track || !timeline.length) return;

    const now = busInfo.ctx.currentTime || 0;
    const horizon = now + lookaheadSec;

    // Catch up cleanly if the browser paused timers while throttled
    if (nextBeatTime < now - 0.5) {
      nextBeatTime = now + 0.02;
      stepIndex = 0;
    }

    let guard = 0;
    while (guard++ < 32) {
      const ev = timeline[stepIndex];
      if (!ev) break;
      const evTime = nextBeatTime + ev.beat * secPerBeat;
      if (evTime > horizon) break;
      triggerNote(ev, evTime, busInfo, track);
      stepIndex += 1;
      if (stepIndex >= timeline.length) {
        stepIndex = 0;
        nextBeatTime += totalBeats * secPerBeat;
      }
    }
  }

  function haltScheduler(fadeOut = 0.25) {
    if (timerId !== null) {
      clearTimer(timerId);
      timerId = null;
    }
    const busInfo = audio?.getMusicBus?.();
    if (trackGain && busInfo?.ctx) {
      const t = busInfo.ctx.currentTime || 0;
      const oldGain = trackGain;
      trackGain = null;
      try {
        if (oldGain.gain.cancelScheduledValues) oldGain.gain.cancelScheduledValues(t);
        if (oldGain.gain.setTargetAtTime) oldGain.gain.setTargetAtTime(0.0001, t, Math.max(0.02, fadeOut * 0.35));
        else oldGain.gain.value = 0.0001;
      } catch { /* ignore */ }
    }
    stopVoices(Math.min(0.18, fadeOut));
    playingTrack = null;
    audio?.setMusicActive?.(false);
  }

  function startWanted() {
    if (destroyed || !wantedTrack || !enabled || hidden) return false;
    const track = tracks[wantedTrack];
    if (!track) return false;
    const busInfo = audio?.getMusicBus?.();
    if (!busInfo?.ctx || !busInfo?.bus) return false; // waits for first mobile unlock gesture

    if (playingTrack === wantedTrack && timerId !== null) return true;
    if (playingTrack) haltScheduler(tracks[playingTrack]?.fadeOut ?? 0.35);

    const compiled = compileTrack(track);
    timeline = compiled.events;
    totalBeats = compiled.totalBeats;
    secPerBeat = 60 / Math.max(40, Number(track.bpm) || 100);
    stepIndex = 0;
    nextBeatTime = (busInfo.ctx.currentTime || 0) + 0.04;

    const g = busInfo.ctx.createGain();
    const t = busInfo.ctx.currentTime || 0;
    const targetGain = clamp(track.gain ?? 0.26, 0.01, 0.6);
    const fadeIn = clamp(track.fadeIn ?? 0.6, 0.05, 2.5);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(targetGain, t + fadeIn);
    g.connect(busInfo.bus);
    trackGain = g;
    playingTrack = wantedTrack;
    audio?.setMusicActive?.(true);

    scheduleTick();
    timerId = setTimer(scheduleTick, intervalMs);
    return true;
  }

  function play(trackId) {
    if (!trackId || !Object.hasOwn(tracks, trackId)) {
      stop();
      return false;
    }
    wantedTrack = trackId;
    if (!enabled || hidden) return false;
    return startWanted();
  }

  function stop() {
    const fade = playingTrack ? (tracks[playingTrack]?.fadeOut ?? 0.5) : 0.25;
    wantedTrack = null;
    if (playingTrack || timerId !== null) haltScheduler(fade);
  }

  function setEnabled(next) {
    enabled = Boolean(next);
    if (!enabled) {
      if (playingTrack || timerId !== null) haltScheduler(0.18);
    } else if (wantedTrack && !hidden) {
      startWanted();
    }
  }

  function handleVisibility(isHidden) {
    hidden = Boolean(isHidden);
    if (hidden) {
      if (playingTrack || timerId !== null) haltScheduler(0.08);
    } else if (wantedTrack && enabled) {
      startWanted();
    }
  }

  // Hook into PaperAudio lifecycle if attached
  const unsub = audio?.onStateChange?.((ev) => {
    if (ev.type === 'unlock') {
      if (wantedTrack && enabled && !hidden && !playingTrack) startWanted();
    } else if (ev.type === 'musicMute') {
      setEnabled(!ev.muted);
    } else if (ev.type === 'visibility') {
      handleVisibility(ev.hidden);
    }
  });

  function destroy() {
    destroyed = true;
    unsub?.();
    stop();
  }

  return {
    play,
    stop,
    setEnabled,
    handleVisibility,
    tick: scheduleTick,
    currentTrack: () => playingTrack,
    wantedTrack: () => wantedTrack,
    isEnabled: () => enabled,
    getActiveVoiceCount: () => activeVoices.length,
    hasTrack: (id) => Object.hasOwn(tracks, id),
    destroy,
  };
}
