// Automatic picture quality: global 30 FPS lock for steady mobile battery/thermals; scales resolution when frames drop under ~22 fps.
export const TARGET_FPS = 30;
const FRAME_GAP = 30; // ms: global 30 FPS cap across all devices (60/90/120 Hz)
export const LEVELS = [
  { resolution: 2, grain: true, gap: FRAME_GAP },
  { resolution: 1.5, grain: false, gap: FRAME_GAP },
  { resolution: 1.25, grain: false, gap: FRAME_GAP },
  { resolution: 1, grain: false, gap: FRAME_GAP },
];
// Picture modes the player can pick. 'auto' measures; the others stay on one level.
export const MODES = { auto: null, sharp: 0, smooth: 2, saver: 3 };
const SLOW_MS = 44;     // a median frame above 44ms is under ~22 fps on a 30 fps target
const WINDOW_MS = 1500;
const MIN_FRAMES = 12;
const SETTLE_MS = 1000; // ignore frames right after a change, a page or the first load
const HITCH_MS = 400;   // one long stop (tab switch, saving) says nothing about drawing speed
const GAIN = 0.9;       // lower quality must be at least 10% faster, or it is not worth it

// saved = { mode, index, done } from an earlier visit, so a slow phone starts smooth.
export function createQuality(apply, saved = null, levels = LEVELS) {
  let mode = Object.hasOwn(MODES, saved?.mode) ? saved.mode : 'auto';
  let index = MODES[mode] ?? Math.min(levels.length - 1, Math.max(0, saved?.index | 0)), done = mode !== 'auto' || Boolean(saved?.done);
  let first = 0, last = 0, from = null, frames = [];
  const go = (i, now) => {
    index = i;
    from = now + SETTLE_MS;
    frames = [];
    apply(levels[i], { mode, index, done });
  };
  return {
    get level() { return levels[index]; },
    get mode() { return mode; },
    setMode(next, now) {
      if (!Object.hasOwn(MODES, next) || next === mode) return;
      mode = next;
      done = mode !== 'auto';
      first = 0;
      last = now;
      go(MODES[mode] ?? 0, now);
    },
    sample(now, covered) {
      if (done) return;
      const gap = now - last;
      last = now;
      from ??= now + SETTLE_MS;
      if (covered || gap > HITCH_MS) { frames = []; from = now + SETTLE_MS; return; }
      if (now < from) return;
      frames.push(gap);
      if (now - from < WINDOW_MS || frames.length < MIN_FRAMES) return;
      const median = frames.sort((a, b) => a - b)[frames.length >> 1];
      frames = [];
      from = now;
      if (median <= SLOW_MS) return;
      first ||= median;
      const lowest = levels.length - 2;
      if (index < lowest) { go(index + 1, now); return; }
      // Still slow at the smallest picture: keep it if it helped, else the picture was not the cause.
      done = true;
      go(median < first * GAIN ? levels.length - 1 : 0, now);
    },
  };
}
