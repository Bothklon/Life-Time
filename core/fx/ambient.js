// PaperCut Core fx: reusable 12 FPS paper-cut ambient & activity particles (pooled, zero per-frame allocations).
import { Container, Sprite, Texture } from '../../vendor/pixi.min.mjs';
import { createPool } from '../pool.js';
import { bakeCanvas, cut, dot, line, oval, path, round } from '../paper.js';
import { beatAt } from './puppet.js';

export const AMBIENT_KINDS = ['steam', 'bubble', 'zzz', 'note', 'spark', 'drip', 'ripple', 'mote', 'heart'];

const DEFAULT_LIFE = {
  steam: 1.55,
  bubble: 1.35,
  zzz: 1.75,
  note: 1.45,
  spark: .85,
  drip: .95,
  ripple: 1.15,
  mote: 2.6,
  heart: 1.9,
};

/** Pure deterministic paper-cut motion for one particle at normalized age k in [0..1]. */
export function ambientPose(kind, k, seed = 0) {
  const t = Math.max(0, Math.min(1, k));
  const fadeIn = Math.min(1, t / .16);
  const fadeOut = Math.min(1, (1 - t) / .32);
  const alpha = fadeIn * fadeOut;
  const s = Math.sin(seed * 3.7);
  if (kind === 'steam') {
    return {
      dx: Math.sin(t * 5.2 + seed) * 5.5 + s * 3,
      dy: -t * 28,
      scaleX: .6 + t * .65,
      scaleY: .6 + t * .65,
      alpha: alpha * .76,
      rotation: Math.sin(t * 3 + seed) * .22,
    };
  }
  if (kind === 'bubble') {
    return {
      dx: Math.sin(t * 6.5 + seed) * 6.5 + s * 4,
      dy: -t * 32,
      scaleX: .55 + Math.sin(t * Math.PI) * .55,
      scaleY: .55 + Math.sin(t * Math.PI) * .55,
      alpha: alpha * .9,
      rotation: Math.sin(t * 4 + seed) * .15,
    };
  }
  if (kind === 'zzz') {
    return {
      dx: t * 14 + Math.sin(t * 4 + seed) * 3,
      dy: -t * 34,
      scaleX: .55 + t * .55,
      scaleY: .55 + t * .55,
      alpha: alpha * .95,
      rotation: -.16 + t * .32,
    };
  }
  if (kind === 'note') {
    return {
      dx: Math.sin(t * 5.5 + seed) * 8 + s * 6,
      dy: -t * 34,
      scaleX: .72 + Math.sin(t * Math.PI) * .3,
      scaleY: .72 + Math.sin(t * Math.PI) * .3,
      alpha: alpha * .95,
      rotation: Math.sin(t * 6 + seed) * .24,
    };
  }
  if (kind === 'heart') {
    return {
      dx: Math.sin(t * 4.4 + seed) * 7 + s * 5,
      dy: -t * 38,
      scaleX: .6 + Math.sin(t * Math.PI) * .42,
      scaleY: .6 + Math.sin(t * Math.PI) * .42,
      alpha: alpha * .95,
      rotation: Math.sin(t * 5 + seed) * .2,
    };
  }
  if (kind === 'spark') {
    return {
      dx: s * 14 * t + Math.sin(t * 10 + seed) * 3,
      dy: -t * 26 + t * t * 10,
      scaleX: 1.05 - t * .65,
      scaleY: 1.05 - t * .65,
      alpha: Math.min(1, (1 - t) * 2.2),
      rotation: t * 2.4 + seed,
    };
  }
  if (kind === 'drip') {
    return {
      dx: s * 5 * t,
      dy: t * t * 22 - 4,
      scaleX: .85 - t * .2,
      scaleY: .85 + t * .35,
      alpha: Math.min(1, (1 - t) * 2.4) * .9,
      rotation: 0,
    };
  }
  if (kind === 'ripple') {
    const grow = .45 + t * 1.1;
    return {
      dx: 0,
      dy: 0,
      scaleX: grow,
      scaleY: grow,
      alpha: (1 - t) * .78,
      rotation: 0,
    };
  }
  // mote (gentle sunlit dust speck)
  return {
    dx: Math.sin(t * 3.1 + seed) * 9 + s * 6,
    dy: -6 + Math.cos(t * 2.4 + seed) * 6 - t * 8,
    scaleX: .65 + Math.sin(t * Math.PI) * .4,
    scaleY: .65 + Math.sin(t * Math.PI) * .4,
    alpha: Math.sin(t * Math.PI) * .68,
    rotation: t * .6,
  };
}

const ART = {
  steam: () => bakeCanvas(24, 24, g => {
    cut(g, oval(10, 14, 6.5, 5.5), '#fffaf0', { depth: 1, rim: .9, wash: .25 });
    cut(g, oval(15, 10, 5.5, 4.8), '#fffdf7', { depth: .8, rim: .95, wash: .2 });
  }, 2),
  bubble: () => bakeCanvas(20, 20, g => {
    cut(g, oval(10, 10, 7.2, 7.2), '#d8f4fa', { depth: 1, rim: .95, wash: .2 });
    cut(g, oval(10, 10, 5.6, 5.6), '#eaf9fd', { depth: 0, rim: .4, wash: .1 });
    dot(g, 7.5, 7.4, 2.0, '#ffffff', .95);
    dot(g, 12.6, 12.5, 1.0, '#fff8ee', .75);
  }, 2),
  zzz: () => bakeCanvas(22, 22, g => {
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = '#fff8ee'; g.lineWidth = 5.4;
    g.stroke(new Path2D('M5.5 6H16.5L5.5 16.5H16.5'));
    g.strokeStyle = '#31456a'; g.lineWidth = 2.6;
    g.stroke(new Path2D('M5.5 6H16.5L5.5 16.5H16.5'));
  }, 2),
  note: () => bakeCanvas(22, 22, g => {
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = '#fff8ee'; g.lineWidth = 5;
    g.stroke(new Path2D('M10 15.5V5.5L17 4.2V13.2'));
    cut(g, oval(8.2, 16, 3.8, 2.8, -.3), '#fff8ee', { depth: 1, rim: 0, wash: 0 });
    g.strokeStyle = '#d06a4c'; g.lineWidth = 2.2;
    g.stroke(new Path2D('M10 15.5V5.5L17 4.2V12.8'));
    cut(g, oval(8.2, 16, 2.8, 2.1, -.3), '#d06a4c', { depth: 0, rim: 0, wash: .15 });
    cut(g, oval(15.2, 13.5, 2.5, 1.9, -.3), '#d06a4c', { depth: 0, rim: 0, wash: .15 });
  }, 2),
  heart: () => bakeCanvas(22, 22, g => {
    cut(g, path('M11 19C4.5 14.4 2 11 2 7.4C2 2.6 8.4 1.6 11 6C13.6 1.6 20 2.6 20 7.4C20 11 17.5 14.4 11 19Z', 1, 1, 20, 19), '#fff8ee', { depth: 1, rim: 0, wash: 0 });
    cut(g, path('M11 16.6C6 13 4 10.4 4 7.8C4 4.4 8.8 3.8 11 8C13.2 3.8 18 4.4 18 7.8C18 10.4 16 13 11 16.6Z', 3, 3, 16, 14), '#d8586a', { depth: 0, rim: .4, wash: .2 });
  }, 2),
  spark: () => bakeCanvas(18, 18, g => {
    cut(g, path('M9 1.5L11.6 6.4L16.5 9L11.6 11.6L9 16.5L6.4 11.6L1.5 9L6.4 6.4Z', 1, 1, 16, 16), '#f5a638', { depth: 1, rim: .95, wash: .2 });
    dot(g, 9, 9, 2.4, '#fff8d6', .95);
  }, 2),
  drip: () => bakeCanvas(16, 20, g => {
    cut(g, path('M8 2C11.5 7 13.5 10.5 13.5 13A5.5 5.5 0 1 1 2.5 13C2.5 10.5 4.5 7 8 2Z', 2, 2, 12, 17), '#7cc4da', { depth: 1, rim: .95, wash: .2 });
    dot(g, 6.2, 12.2, 1.5, '#ffffff', .9);
  }, 2),
  ripple: () => bakeCanvas(40, 22, g => {
    line(g, 'M4 11a16 7 0 1 0 32 0a16 7 0 1 0 -32 0', '#fff8ee', 2.4, .9);
    line(g, 'M9 11a11 4.8 0 1 0 22 0a11 4.8 0 1 0 -22 0', '#b8f0fa', 1.4, .75);
  }, 2),
  mote: () => bakeCanvas(14, 14, g => {
    cut(g, oval(7, 7, 3.8, 3.8), '#fff2b8', { depth: 0, rim: .8, wash: .15 });
    dot(g, 7, 7, 1.8, '#ffffff', .9);
  }, 2),
};

const texCache = new Map();
function getTexture(kind) {
  const cur = texCache.get(kind);
  if (cur && !cur.destroyed) return cur;
  const t = (ART[kind] || ART.steam)();
  texCache.set(kind, t);
  return t;
}

export function createAmbientFx(layer, { max = 56, reduced = () => false, stopMotion = () => true } = {}) {
  const top = new Container();
  layer.addChild(top);
  const pool = createPool(() => {
    const sp = new Sprite(Texture.EMPTY);
    sp.anchor.set(.5);
    return sp;
  }, max);
  const active = [];
  let seq = 0;

  function spawn(kind, x, y, { tint = 0xffffff, scale = 1, life, seed } = {}) {
    if (!ART[kind]) return false;
    if (reduced() && (kind === 'mote' || active.length >= Math.max(8, Math.floor(max / 4)))) return false;
    const sp = pool.take();
    if (!sp) return false;
    sp.texture = getTexture(kind);
    sp.tint = tint;
    sp.position.set(x, y);
    sp.scale.set(scale);
    sp.alpha = 0;
    sp.rotation = 0;
    top.addChild(sp);
    active.push({
      sp,
      kind,
      x,
      y,
      scale,
      t: 0,
      life: life ?? DEFAULT_LIFE[kind] ?? 1.4,
      seed: seed ?? (++seq * 1.37),
    });
    return true;
  }

  function step(dt) {
    if (!active.length) return;
    const useStep = stopMotion() && !reduced();
    for (let i = active.length - 1; i >= 0; i--) {
      const p = active[i];
      p.t += dt;
      if (p.t >= p.life) {
        top.removeChild(p.sp);
        p.sp.texture = Texture.EMPTY;
        pool.give(p.sp);
        active.splice(i, 1);
        continue;
      }
      const effT = useStep ? beatAt(p.t) : p.t;
      const k = Math.max(0, Math.min(1, effT / p.life));
      const q = ambientPose(p.kind, k, p.seed);
      p.sp.position.set(p.x + q.dx, p.y + q.dy);
      p.sp.scale.set(q.scaleX * p.scale, q.scaleY * p.scale);
      p.sp.alpha = q.alpha;
      p.sp.rotation = q.rotation;
    }
  }

  function clear() {
    for (const p of active) {
      top.removeChild(p.sp);
      p.sp.texture = Texture.EMPTY;
      pool.give(p.sp);
    }
    active.length = 0;
  }

  function destroy() {
    clear();
    top.destroy({ children: true });
  }

  return {
    spawn,
    step,
    clear,
    destroy,
    get busy() { return active.length; },
    get cap() { return max; },
  };
}
