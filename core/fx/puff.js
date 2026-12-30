// PaperCut Core fx: cartoon dust cloud (a scuffle hides inside) and the suction pull. Pooled, no game knowledge.
import { Container, Sprite } from '../../vendor/pixi.min.mjs';
import { createPool } from '../pool.js';
import { bakeCanvas, cut, dot, oval } from '../paper.js';
import { beatAt } from './puppet.js';

let puffTex;
const puffTexture = () => (puffTex && !puffTex.destroyed ? puffTex : (puffTex = bakeCanvas(44, 36, g => { cut(g, oval(22, 17, 18, 13), '#efe2c6', { depth: 2.5, rim: 1, wash: .6 }); dot(g, 16, 13, 4, '#fffaf0', .7); }, 3)));
/** Where one item is on its way into the mouth: 0..1 in, position, size and turn out. Pure. */
export function suckAt(from, to, k) {
  const e = k * k, up = Math.sin(k * Math.PI) * 26, wob = Math.sin(k * 26) * 5 * (1 - k);
  return { x: from[0] + (to[0] - from[0]) * e + wob, y: from[1] + (to[1] - from[1]) * e - up, scale: Math.max(.02, 1 - e), rotation: e * 5 };
}
export function createPuffs(layer, { max = 24, reduced = () => false, stopMotion = () => true } = {}) {
  const top = new Container(), clouds = [], pulls = []; layer.addChild(top);
  const pool = createPool(() => { const s = new Sprite(puffTexture()); s.anchor.set(.5); return s; }, max);
  const drop = c => { for (const q of c.puffs) { top.removeChild(q.sp); pool.give(q.sp); } };
  return {
    /** A rolling cloud of paper dust, about a doll wide. */
    cloud(x, y, life = 2.4, n = 8) {
      const puffs = [];
      for (let i = 0; i < n; i++) { const sp = pool.take(); if (!sp) break; top.addChild(sp); puffs.push({ sp, a: i / n * 6.283, r: 14 + (i % 3) * 9 }); }
      if (puffs.length) clouds.push({ x, y, life, t: 0, puffs });
    },
    /** Pulls a sprite the caller hands over into a point; done() gets it back for clean-up. */
    suck(sprite, from, to, { life = .7, done } = {}) { top.addChild(sprite); sprite.position.set(...from); pulls.push({ sprite, from, to, life: reduced() ? .01 : life, t: 0, done }); },
    step(dt) {
      for (let i = clouds.length - 1; i >= 0; i--) {
        const c = clouds[i]; c.t += dt; const k = c.t / c.life, beat = reduced() ? 0 : (stopMotion() ? beatAt(c.t) : c.t);
        for (const q of c.puffs) { const a = q.a + beat * 5; q.sp.position.set(c.x + Math.cos(a) * q.r * 1.25, c.y + Math.sin(a) * q.r * .7); q.sp.scale.set(.75 + Math.abs(Math.sin(a * 2 + beat * 9)) * .5); q.sp.alpha = Math.max(0, Math.min(1, k < .08 ? k / .08 : (1 - k) * 4)); }
        if (k >= 1) { drop(c); clouds.splice(i, 1); }
      }
      for (let i = pulls.length - 1; i >= 0; i--) {
        const p = pulls[i]; p.t += dt; const k = Math.min(1, p.t / p.life), q = suckAt(p.from, p.to, k);
        p.sprite.position.set(q.x, q.y); p.sprite.scale.set(q.scale); p.sprite.rotation = q.rotation;
        if (k >= 1) { top.removeChild(p.sprite); p.done?.(p.sprite); pulls.splice(i, 1); }
      }
    },
    /** Lets every cloud blow away within a moment. */
    settle(left = .4) { for (const c of clouds) c.life = Math.min(c.life, c.t + left); },
    clear() { for (const c of clouds) drop(c); for (const p of pulls) { top.removeChild(p.sprite); p.done?.(p.sprite); } clouds.length = pulls.length = 0; },
    get busy() { return clouds.length + pulls.length; },
  };
}
