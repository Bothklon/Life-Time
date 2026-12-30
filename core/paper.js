// Watercolor paper-cut baking toolkit (Canvas 2D -> Pixi texture).
// Everything expensive (soft shadow, wash, grain) is baked once. No runtime filters.
import { Texture, ImageSource } from '../vendor/pixi.min.mjs';

export const S = 2; // bake resolution
export const INK = '#2a2142', RIM = '#fff8ee', SHADOW = '22,27,51';

export function rng(seed = 1) {
  let s = seed >>> 0 || 1;
  return () => ((s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) >>> 0) / 4294967296);
}
const hash = (str) => [...str].reduce((a, ch) => (Math.imul(a, 31) + ch.charCodeAt(0)) >>> 0, 7);

export function canvas(w, h, scale = S) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * scale); c.height = Math.ceil(h * scale);
  const g = c.getContext('2d');
  g.scale(scale, scale);
  return [c, g];
}

let noise;
export function noiseTile() {
  if (noise) return noise;
  const [c, g] = canvas(256, 256, 1);
  const r = rng(11);
  g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) {
    const v = 176 + Math.floor(r() * 74);
    g.fillStyle = `rgba(${v},${v - 6},${v - 16},${0.12 + r() * 0.3})`;
    g.fillRect(r() * 256, r() * 256, 1 + r() * 1.6, 1);
  }
  for (let i = 0; i < 420; i++) { // paper fibres
    const x = r() * 256, y = r() * 256, a = r() * Math.PI;
    g.strokeStyle = `rgba(140,122,104,${0.1 + r() * 0.2})`;
    g.lineWidth = 0.7;
    g.beginPath(); g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a) * 4, y + Math.sin(a) * 2, x + Math.cos(a) * 9, y + Math.sin(a) * 8);
    g.stroke();
  }
  return (noise = c);
}

// ---- shapes: every one returns { path, box } ----
export const shape = (path, x, y, w, h) => ({ path, box: [x, y, w, h] });

// Hand-cut polygon: edges subdivided and nudged so nothing is machine straight.
export function cutPoly(points, seed = 3, jitter = 0.7, step = 11) {
  const r = rng(seed), p = new Path2D();
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  points.forEach(([ax, ay], i) => {
    const [bx, by] = points[(i + 1) % points.length];
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / step));
    for (let k = 0; k < n; k++) {
      const x = ax + ((bx - ax) * k) / n + (k ? (r() - 0.5) * jitter * 2 : 0);
      const y = ay + ((by - ay) * k) / n + (k ? (r() - 0.5) * jitter * 2 : 0);
      if (!i && !k) p.moveTo(x, y); else p.lineTo(x, y);
    }
    x0 = Math.min(x0, ax); y0 = Math.min(y0, ay); x1 = Math.max(x1, ax); y1 = Math.max(y1, ay);
  });
  p.closePath();
  return shape(p, x0, y0, x1 - x0, y1 - y0);
}
export const rect = (x, y, w, h, seed = 3, jitter = 0.6) =>
  cutPoly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], seed, jitter);
export function round(x, y, w, h, r) {
  const p = new Path2D(); p.roundRect(x, y, w, h, r);
  return shape(p, x, y, w, h);
}
export function oval(cx, cy, rx, ry = rx, rot = 0) {
  const p = new Path2D(); p.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
  return shape(p, cx - rx, cy - ry, rx * 2, ry * 2);
}
export const path = (d, x, y, w, h) => shape(new Path2D(d), x, y, w, h);

// ---- colour ----
export function mix(a, b, t) {
  const n = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const x = n(a), y = n(b);
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
}

// ---- one painted paper piece: gouache strokes that follow the shape, edges read by light and shadow ----
const rgbOf = c => { if (c[0] !== '#') return [120, 100, 90]; const h = c.length === 4 ? [...c.slice(1)].map(x => x + x).join('') : c.slice(1); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
const lum = c => { const [r, g, b] = rgbOf(c); return (r * .3 + g * .59 + b * .11) / 255; };
export const PENCIL = '#2b1d2e';
export function cut(g, s, color, { depth = 3, rim = 0.85, wash = 1, grain = 0.55, seed, to } = {}) {
  const [x, y, w, h] = s.box, r = rng(seed ?? hash(color + (x | 0) + ':' + (y | 0) + ':' + (w | 0))), scale = g.getTransform().a, big = Math.min(w, h);
  g.save();
  if (depth) { g.shadowColor = `rgba(${SHADOW},0.34)`; g.shadowBlur = depth * .9 * scale; g.shadowOffsetX = depth * .5 * scale; g.shadowOffsetY = depth * .8 * scale; }
  g.fillStyle = color; g.fill(s.path); g.restore();
  g.save(); g.clip(s.path);
  if (to) { const b = g.createLinearGradient(x, y, x, y + h); b.addColorStop(0, color); b.addColorStop(1, to); g.fillStyle = b; g.fillRect(x - 2, y - 2, w + 4, h + 4); }
  if (wash && big > 5) { // flat brush, one direction per piece, each stroke a slightly different mix of the same paint
    const flip = h > w * 1.25, L = flip ? h : w, B = flip ? w : h, bw = Math.max(1.6, Math.min(9, B * .2)), n = Math.min(70, Math.ceil(B / bw * 2.1)), lean = (r() - .5) * .22;
    const tones = [mix(color, '#ffe9b0', .2), mix(color, '#2d3f74', .17), mix(color, '#c0504a', .13)], groups = [], dry = new Path2D(); let dried = 0;
    for (let i = 0; i < n; i++) { // strokes share 3 tones x 2 widths, so a piece needs at most 7 stroke calls
      const v = ((i + r()) / n) * B, a0 = r() * .55 - .12, len = .3 + r() * .7, k = r(), t = (k < .4 ? 0 : k < .75 ? 1 : 2) * 2 + (r() < .5 ? 0 : 1);
      const p0 = [a0 * L, v], p1 = [(a0 + len) * L, v + lean * len * L * .3], m = [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2 + (r() - .5) * bw], q = ([a, b]) => flip ? [x + b, y + a] : [x + a, y + b];
      const draw = d => { d.moveTo(...q(p0)); d.quadraticCurveTo(...q(m), ...q(p1)); };
      draw(groups[t] ||= new Path2D()); if (big > 14 && r() < .3) { draw(dry); dried = 1; }
    }
    g.lineCap = 'butt';
    groups.forEach((d, t) => { g.strokeStyle = tones[t >> 1]; g.globalAlpha = (t & 1 ? .22 : .34) * Math.min(1, wash); g.lineWidth = bw * (t & 1 ? 1.2 : .7); g.stroke(d); });
    if (dried) { g.setLineDash([7, 2.2, 3, 1.4]); g.globalAlpha = .24; g.lineWidth = .7; g.strokeStyle = mix(color, '#fff6df', .5); g.stroke(dry); g.setLineDash([]); } // dry bristle
    g.globalAlpha = 1;
  }
  if (grain) { g.globalCompositeOperation = 'multiply'; g.globalAlpha = grain * .55; g.fillStyle = g.createPattern(noiseTile(), 'repeat'); g.fillRect(x - 2, y - 2, w + 4, h + 4); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
  g.restore();
  if (rim) { // no drawn outline: a lit paper edge inside the shape and a hairline of the paper's own darker tone
    const base = color.length === 7 ? color : '#776655';
    g.save(); g.clip(s.path); g.lineJoin = 'round';
    if (big > 12 && wash) { // flecks: two tones, one stroke call each
      const n = Math.min(80, w * h / 80), up = h > w * 1.25, tone = [new Path2D(), new Path2D()];
      for (let i = 0; i < n; i++) { const a = x + r() * w, b = y + r() * h, L = 2 + r() * 3.5, t = tone[r() < .55 ? 0 : 1]; t.moveTo(a, b); t.lineTo(a + (up ? .4 : L), b + (up ? L : .4)); }
      g.lineCap = 'round'; g.globalAlpha = .26; g.lineWidth = .62; g.strokeStyle = mix(base, '#fff2d2', .32); g.stroke(tone[0]); g.strokeStyle = mix(base, '#2d2a58', .32); g.stroke(tone[1]);
    }
    g.globalAlpha = big < 7 ? .5 : .7; g.lineWidth = big < 7 ? .7 : 1.5; g.strokeStyle = mix(base, '#fff8ee', .42); g.stroke(s.path); g.restore();
    g.save(); g.lineJoin = 'round'; g.globalAlpha = .55; g.lineWidth = big < 7 ? .45 : .6; g.strokeStyle = mix(base, '#1d1838', .5); g.stroke(s.path); g.restore();
  }
}

export function line(g, d, color, width = 1, alpha = 1) {
  g.save();
  g.globalAlpha = alpha; g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round';
  g.stroke(d instanceof Path2D ? d : new Path2D(d));
  g.restore();
}
export function dot(g, x, y, r, color, alpha = 1, ry = r) {
  g.save(); g.globalAlpha = alpha; g.fillStyle = color;
  g.beginPath(); g.ellipse(x, y, r, ry, 0, 0, 7); g.fill();
  g.restore();
}
export function halo(g, x, y, r, rgb, alpha) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, `rgba(${rgb},${alpha})`);
  gr.addColorStop(0.5, `rgba(${rgb},${alpha * 0.35})`);
  gr.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gr;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

// ---- canvas -> Pixi texture (logical px = canvas px / scale) ----
export function toTexture(c, scale = S) {
  return new Texture({ source: new ImageSource({ resource: c, resolution: scale, autoGenerateMipmaps: true, scaleMode: 'linear' }) });
}
// draw(g) works in logical px inside a w x h box.
export function bakeCanvas(w, h, draw, scale = S) {
  const [c, g] = canvas(w, h, scale);
  draw(g);
  return toTexture(c, scale);
}
