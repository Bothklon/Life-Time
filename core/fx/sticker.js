// PaperCut Core fx: die-cut stickers (thick white border, spring pop) and paper scraps from one pooled ParticleContainer.
import { Container, Particle, ParticleContainer, Sprite, Texture } from '../../vendor/pixi.min.mjs';
import { createPool } from '../pool.js';
import { createSpring } from '../spring.js';
import { canvas, rng, toTexture } from '../paper.js';

export function stickerTexture(text, { size = 17, color = '#1f6a45', font = '"IBM Plex Sans Thai Looped"', scale = 3 } = {}) {
  const css = `600 ${size}px ${font}, "Leelawadee UI", Thonburi, sans-serif`;
  const [, m] = canvas(4, 4, 1); m.font = css;
  const w = Math.ceil(m.measureText(text).width) + 18, h = Math.ceil(size * 1.7) + 12;
  const [c, g] = canvas(w, h, scale);
  g.font = css; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round';
  const x = w / 2, y = h * .62;
  g.shadowColor = 'rgba(22,27,51,.4)'; g.shadowBlur = 3 * scale; g.shadowOffsetY = 2 * scale;
  g.strokeStyle = '#fffdf6'; g.lineWidth = 8; g.strokeText(text, x, y);
  g.shadowColor = 'transparent';
  g.strokeStyle = '#fffdf6'; g.lineWidth = 7; g.strokeText(text, x, y);
  g.fillStyle = color; g.fillText(text, x, y);
  return toTexture(c, scale);
}
let scrap;
export function scrapTexture() {
  if (scrap && !scrap.destroyed) return scrap;
  const [c, g] = canvas(8, 6, 3);
  g.fillStyle = '#fff'; g.beginPath(); g.moveTo(.6, 1); g.lineTo(7.2, .5); g.lineTo(7.6, 5); g.lineTo(1.2, 5.6); g.fill();
  return (scrap = toTexture(c, 3));
}

export function createStickers(layer, { max = 12, scraps = 90, reduced = () => false, colors = [0xe8b84a, 0xd9513d, 0x4f9083, 0xfff8ee, 0x9a6fb0] } = {}) {
  const pops = [], sprites = createPool(() => new Sprite(Texture.EMPTY), max);
  const bits = new ParticleContainer({ dynamicProperties: { position: true, rotation: true, color: true, vertex: false } });
  const tex = scrapTexture(), pool = createPool(() => new Particle({ texture: tex, anchorX: .5, anchorY: .5 }), scraps), flying = [], r = rng(77);
  const top = new Container(); layer.addChild(bits, top);
  bits.texture = tex;
  return {
    pop(text, x, y, { color, scale = 1, delay = 0, life = 1.35, size } = {}) {
      const sp = sprites.take(); if (!sp) return false;
      sp.texture = stickerTexture(text, { color, size }); sp.anchor.set(.5, .6); sp.position.set(x, y); sp.visible = false; sp.alpha = 1; sp.rotation = (r() - .5) * .16;
      top.addChild(sp);
      pops.push({ sp, y, scale, t: -delay, life, spring: Object.assign(createSpring(reduced() ? 1 : 0, 230, 13), { target: 1 }) });
      return true;
    },
    burst(x, y, n = 12, power = 1) {
      if (reduced()) return;
      for (let i = 0; i < n; i++) {
        const p = pool.take(); if (!p) return;
        p.x = x; p.y = y; p.rotation = r() * 6; p.tint = colors[Math.floor(r() * colors.length)]; p.alpha = 1; p.scaleX = p.scaleY = .45 + r() * .6;
        bits.addParticle(p); flying.push({ p, vx: (r() - .5) * 170 * power, vy: (-60 - r() * 150) * power, spin: (r() - .5) * 12, t: 0, life: .9 + r() * .7 });
      }
    },
    step(dt) {
      for (let i = pops.length - 1; i >= 0; i--) {
        const s = pops[i]; s.t += dt;
        if (s.t < 0) continue;
        s.sp.visible = true; s.sp.scale.set(s.scale * Math.max(0, s.spring.step(dt))); s.sp.y = s.y - Math.min(1, s.t / s.life) * 20 * s.scale;
        s.sp.alpha = Math.min(1, (s.life - s.t) * 4);
        if (s.t >= s.life) { top.removeChild(s.sp); s.sp.texture.destroy(true); s.sp.texture = Texture.EMPTY; sprites.give(s.sp); pops.splice(i, 1); }
      }
      for (let i = flying.length - 1; i >= 0; i--) {
        const f = flying[i]; f.t += dt; f.vy += 330 * dt; f.vx *= 1 - dt * 1.4;
        f.p.x += f.vx * dt; f.p.y += f.vy * dt; f.p.rotation += f.spin * dt; f.p.alpha = Math.max(0, Math.min(1, (f.life - f.t) * 3));
        if (f.t >= f.life) { bits.removeParticle(f.p); pool.give(f.p); flying.splice(i, 1); }
      }
    },
    get busy() { return pops.length + flying.length; },
  };
}
