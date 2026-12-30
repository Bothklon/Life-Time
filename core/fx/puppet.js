// PaperCut Core fx: paper dolls on a 12 fps stop-motion beat, plus shadow puppetry (big silhouettes cast on the paper wall).
import { Sprite, Texture } from '../../vendor/pixi.min.mjs';

export const FPS = 12;
export const beatAt = t => Math.floor(t * FPS) / FPS;
/** Stop-motion (12 fps) stays on at normal speed, and steps aside for reduced motion or fast-forward (>1x). */
export const shouldStep = ({ reduced = false, speed = 1 } = {}) => !reduced && !(speed > 1);
// Pure pose maths: returns { r, sy, y } for a motion at a stepped time.
export function pose(motion, t, seed = 0) {
  const p = t + seed * .77;
  if (motion === 'happy') { const b = Math.abs(Math.sin(p * 5.4)); return { r: Math.sin(p * 5.4) * .05, sy: .96 + b * .08, y: -b * 3.4 }; }
  if (motion === 'angry') { const c = p % 1.55; return { r: 0, sy: 1, y: 0, x: c < .35 ? (Math.floor(c * FPS) % 2 ? 1.3 : -1.3) : 0 }; }
  if (motion === 'sleepy') return { r: Math.sin(p * 1.5) * .045, sy: .975 + Math.cos(p * 1.5) * .02, y: 0 };
  if (motion === 'walk') { const s = Math.sin(p * 9); return { r: s * .07, sy: 1, y: -Math.abs(s) * 1.8 }; }
  return { r: Math.sin(p * 2.2) * .04, sy: .985 + Math.cos(p * 2.2) * .015, y: 0 };
}

export function createDolls({ reduced = () => false } = {}) {
  const dolls = new Set();
  let last = -1;
  return {
    add(node, { motion = 'idle', seed = 0, on = null } = {}) { const d = { node, motion, seed, on, x: node.x, y: node.y, s: node.scale.y }; dolls.add(d); node.once?.('destroyed', () => dolls.delete(d)); return d; },
    step(t) {
      const b = beatAt(t);
      if (b === last || reduced()) return;
      last = b;
      for (const d of dolls) {
        if (d.on && !d.on()) continue;
        const p = pose(d.motion, b, d.seed);
        d.node.rotation = p.r; d.node.scale.y = d.s * p.sy; d.node.y = d.y + p.y; d.node.x = d.x + (p.x || 0);
      }
    },
    get size() { return dolls.size; },
  };
}

// Shadow theatre: a silhouette is the doll's own texture tinted to night blue. No runtime filter.
export function createShadowPlay(layer, { max = 8, tint = 0x161b33, reduced = () => false } = {}) {
  const live = [], free = [];
  const gone = c => { layer.removeChild(c.sp); c.sp.texture = Texture.EMPTY; free.push(c.sp); c.done?.(); };
  return {
    // path: from {x,y} to {x,y}; size grows like a lamp behind the puppet
    cast(texture, { from, to, scale = 1, grow = .15, alpha = .34, time = 3, skew = -.18, delay = 0, walk = true, done } = {}) { // done() runs once when the shadow leaves, so the owner can release the texture
      if (reduced() || live.length >= max || !texture) { done?.(); return false; }
      const sp = free.pop() || new Sprite();
      sp.texture = texture; sp.anchor.set(.5, 1); sp.tint = tint; sp.alpha = 0; sp.visible = true;
      layer.addChild(sp);
      live.push({ sp, from, to, scale, grow, alpha, time, skew, t: -delay, walk, done });
      return true;
    },
    step(dt) {
      for (let i = live.length - 1; i >= 0; i--) {
        const c = live[i]; c.t += dt;
        if (c.t < 0) continue;
        const p = Math.min(1, c.t / c.time), b = beatAt(c.t), q = Math.min(1, b / c.time);
        c.sp.position.set(c.from.x + (c.to.x - c.from.x) * q, c.from.y + (c.to.y - c.from.y) * q);
        c.sp.scale.set(c.scale * (1 + c.grow * q)); c.sp.skew.x = c.skew;
        c.sp.rotation = c.walk ? Math.sin(b * 7) * .05 : Math.sin(b * 2) * .02;
        c.sp.alpha = c.alpha * Math.min(1, p * 6, (1 - p) * 4);
        if (p >= 1) { live.splice(i, 1); gone(c); }
      }
    },
    clear() { for (const c of live.splice(0)) gone(c); },
    get busy() { return live.length; },
  };
}
