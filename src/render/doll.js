// The residents: small jointed paper dolls. Drawn from the look chosen in the creator.
import { bakeCanvas, cut, dot, line, mix, oval, path, round } from '../../core/paper.js';
import P from '../people-data.js';

const C = (l, L = P.looks) => ({ skin: L.skin[l.skin], hair: L.hairColor[l.hairColor], cloth: L.outfitColor[l.outfitColor], style: L.hair[l.hair], outfit: L.outfit[l.outfit] });
export const lookKey = l => Object.keys(P.looks).map(k => l[k]).join('');
const o = { depth: 1.6, rim: .85 }, f = { depth: 0, rim: .5 };

// Head centred on 0,0, about 28 px tall. Looks slightly to the right.
export function drawHead(g, look, { back = false, asleep = false } = {}) {
  const { skin, hair, style } = C(look), H = (d, x, y, w, h, op = o) => cut(g, path(d, x, y, w, h), hair, op);
  if (style === 'bob') H('M-15 -2C-16 -18 16 -18 15 -2L15.500 10Q0 15 -15.500 10Z', -16, -15, 32, 28);
  if (style === 'tail') { H('M-9 -8C-24 -10 -23 8 -17 15C-15 8 -13 4 -8 2Z', -23, -10, 15, 25); }
  if (style === 'bun') { cut(g, oval(-3, -16, 7, 6.500), hair, o); }
  if (style === 'curly') for (const [x, y, r] of [[-12, 0, 6], [12, 0, 6], [-11, -8, 7], [10, -9, 7], [0, -13, 8]]) cut(g, oval(x, y, r), hair, o);
  if (!back) { cut(g, oval(-12, 2, 2.800, 3.400), skin, f); cut(g, oval(12, 2, 2.800, 3.400), skin, f); }
  cut(g, oval(0, 1, 12.500, 12), back ? hair : skin, o);
  if (back) { if (style === 'bun') cut(g, oval(0, -13, 7, 6), mix(hair, '#ffffff', .1), o); line(g, 'M-7 -4Q-5 5 -7 10M0 -7V11M7 -4Q5 5 7 10', '#fff8ee', 1, .2); return; }
  H(style === 'curly' ? 'M-13 -1C-13 -17 13 -17 13 -1Q10 -8 5 -6Q1 -4 -2 -6Q-8 -7 -13 -1Z' : style === 'short' ? 'M-13 0C-15 -18 15 -18 13 0Q12 -6 9 -7Q0 -3 -6 -8Q-11 -6 -13 0Z' : style === 'bob' ? 'M-14 4C-16 -18 16 -18 14 4Q12 -5 10 -5H-9Q-12 -3 -14 4Z' : 'M-13 1C-15 -17 15 -17 13 1Q11 -7 3 -9Q-5 -4 -10 -5Q-12 -3 -13 1Z', -15, -15, 30, 19, { depth: .8, rim: .8 });
  if (asleep) line(g, 'M-5 3q2 2 4 0M4 3q2 2 4 0', '#2f2738', 1.300); else { dot(g, -3, 3, 1.500, '#2f2738', 1, 1.900); dot(g, 6, 3, 1.500, '#2f2738', 1, 1.900); dot(g, -2.500, 2.300, .5, '#ffffff'); dot(g, 6.500, 2.300, .5, '#ffffff'); }
  dot(g, -6.500, 6.500, 2.600, '#dd6f63', .38); dot(g, 9, 6.500, 2.200, '#dd6f63', .38);
  line(g, 'M.2 7.200q1.700 1.700 3.400 0', '#7c3f3a', 1.200);
}
const torso = (g, l, back) => {
  const { cloth, outfit } = C(l), d = 'M-7 -20Q0 -23 7 -20L9.500 0Q0 3 -9.500 0Z';
  cut(g, path(d, -10, -22, 20, 24), outfit === 'apron' ? '#f0dfc0' : cloth, o);
  g.save(); g.clip(new Path2D(d));
  if (outfit === 'stripe') for (let y = -17; y < 2; y += 6) cut(g, round(-11, y, 22, 2.600, .5), '#f6e8cc', f);
  if (outfit === 'apron') { cut(g, path('M-6 -13H6L9 2H-9Z', -9, -13, 18, 15), cloth, f); if (back) line(g, 'M-8 -10H8M-6 -21L5 -12M6 -21L-5 -12', cloth, 2); else line(g, 'M-6 -21V-12M6 -21V-12', cloth, 2); }
  if (outfit === 'tee' && !back) { cut(g, path('M0 -14l1.600 3.400 3.600.4-2.700 2.500.8 3.700-3.300-1.900-3.300 1.900.8-3.700-2.700-2.500 3.600-.4z', -5, -14, 10, 10), '#f6e0a0', f); }
  g.restore();
};
const limb = (g, l, kind) => {
  const { skin, cloth, outfit } = C(l);
  if (kind === 'leg') { cut(g, round(-3.300, -1, 6.600, 15, 2.500), mix(cloth, '#2a2142', .62), o); cut(g, round(-3.500, 12, 9, 4.600, 2.200), '#5a3a35', o); return; }
  cut(g, round(-2.400, 0, 4.800, 15, 2.400), skin, { depth: 1.200, rim: .7 }); cut(g, round(-2.900, -1.500, 5.800, 8.500, 2.700), outfit === 'apron' ? '#f0dfc0' : cloth, { depth: 0, rim: .8 });
};
export const PARTS = {
  head: { w: 52, h: 48, x: 27, y: 28, draw: (g, l) => drawHead(g, l) }, headBack: { w: 52, h: 48, x: 27, y: 28, draw: (g, l) => drawHead(g, l, { back: true }) }, headSleep: { w: 52, h: 48, x: 27, y: 28, draw: (g, l) => drawHead(g, l, { asleep: true }) },
  body: { w: 28, h: 32, x: 14, y: 26, draw: (g, l) => torso(g, l, false) }, bodyBack: { w: 28, h: 32, x: 14, y: 26, draw: (g, l) => torso(g, l, true) },
  leg: { w: 18, h: 24, x: 8, y: 4, draw: (g, l) => limb(g, l, 'leg') }, arm: { w: 14, h: 24, x: 7, y: 5, draw: (g, l) => limb(g, l, 'arm') },
};
export const bakePart = (part, look) => { const p = PARTS[part]; return bakeCanvas(p.w, p.h, g => { g.translate(p.x, p.y); p.draw(g, look); }, 3); };
// Whole doll on a plain canvas (creator, portraits). Feet at 0,0.
export function drawDoll(g, look) {
  const put = (x, y, fn, r = 0) => { g.save(); g.translate(x, y); g.rotate(r); fn(); g.restore(); };
  put(-4, -16, () => limb(g, look, 'leg')); put(4, -16, () => limb(g, look, 'leg'));
  put(-8.500, -33, () => limb(g, look, 'arm'), .16); put(0, -15, () => torso(g, look, false)); put(8.500, -33, () => limb(g, look, 'arm'), -.16); put(0, -47, () => drawHead(g, look));
}
export function portrait(canvas, look, full = false) {
  const r = 3, w = canvas.clientWidth || 48, h = canvas.clientHeight || 48; canvas.width = w * r; canvas.height = h * r;
  const g = canvas.getContext('2d'), k = full ? h / 80 : w / 38;
  g.scale(r * k, r * k); g.translate(w / k / 2, full ? h / k - 5 : h / k / 2 + 2);
  if (full) drawDoll(g, look); else drawHead(g, look);
}
