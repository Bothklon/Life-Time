// Goal rewards as folded paper. Same model format as M in src/render/furniture.js: turns in 4 directions, baked once per state.
import { cut, dot, halo, line, mix, oval, path, rect, round } from '../../core/paper.js';
const GOLD = '#e3b04b', PALE = '#f6d98a', DEEP = '#a8752a', WALNUT = '#6f4834', INKY = '#3a3350', CREAM = '#f6ead0';
const flat = { depth: 0, rim: .5 }, chip = { depth: 1.2, rim: .85 };
const poly = (g, d, x, y, w, h, c, o = chip) => cut(g, path(d, x, y, w, h), c, o);
const cup = (g, x, y, k, c = GOLD) => { // little trophy, foot at x,y
  line(g, `M${x - 5 * k} ${y - 12 * k}q${-4 * k} ${5 * k} ${3 * k} ${6 * k}M${x + 5 * k} ${y - 12 * k}q${4 * k} ${5 * k} ${-3 * k} ${6 * k}`, c, 1.6 * k);
  poly(g, `M${x - 5.5 * k} ${y - 13.5 * k}h${11 * k}q${-.4 * k} ${8 * k} ${-4 * k} ${9 * k}v${2.5 * k}h${2.5 * k}v${2 * k}h${-8 * k}v${-2 * k}h${2.5 * k}v${-2.5 * k}q${-3.6 * k} ${-1 * k} ${-4 * k} ${-9 * k}z`, x - 6 * k, y - 14 * k, 12 * k, 14 * k, c);
};
const spark = (g, x, y, r, c = '#fff3c4') => poly(g, `M${x} ${y - r}l${r * .28} ${r * .72} ${r * .72} ${r * .28}-${r * .72} ${r * .28}-${r * .28} ${r * .72}-${r * .28}-${r * .72}-${r * .72}-${r * .28} ${r * .72}-${r * .28}z`, x - r, y - r, r * 2, r * 2, c, flat);
const BEAMS = ['255,120,120', '120,200,255', '255,214,110', '170,240,170'];

export const GOAL_MODELS = {
  career_trophy_case: () => ({ w: 1, d: 1, shade: .85, pad: 14, parts: [
    { b: [.06, .1, 0, .94, .84, .2], c: WALNUT, front: (g, W, H) => line(g, `M4 ${H / 2}H${W - 4}`, GOLD, 1.4, .9) },
    { b: [.08, .12, .2, .92, .8, 1.42], c: '#8c5a40', front: (g, W, H) => {
      cut(g, round(2.5, 2.5, W - 5, H - 5, 3), '#2f4a5c', flat); halo(g, W / 2, H * .3, 16, '255,220,150', .45);
      for (const y of [H * .5, H - 5]) cut(g, rect(3, y, W - 6, 2.5, 3), '#c99768', flat);
      cup(g, W / 2, H * .5, 1.25); cup(g, W * .27, H - 5, .8, '#d5dbe0'); cup(g, W * .73, H - 5, .8, '#d09566'); cut(g, oval(W / 2, H - 12, 3.4), '#c4523b', flat); dot(g, W / 2, H - 12, 1.5, PALE);
      line(g, `M7 ${H - 10}L${W - 8} 9`, '#ffffff', 2, .22);
    } },
    { b: [.03, .07, 1.42, .97, .85, 1.52], c: WALNUT, top0: '#9a6a4c' },
    { b: [.36, .36, 1.52, .64, .6, 1.86], free: (g, P) => { const [x, y] = P(.5, .48, 1.52); cup(g, x, y, .95); } },
  ] }),
  golden_flamingo: () => ({ w: 1, d: 1, shade: .5, pad: 14, parts: [
    { b: [.24, .24, 0, .76, .76, .14], c: '#8b8798', top0: '#c9c3cc' }, { b: [.32, .32, .14, .68, .68, .22], c: GOLD },
    { b: [.36, .36, .22, .64, .64, 1.36], free: (g, P) => {
      const [x, y] = P(.5, .5, .22);
      line(g, `M${x - 2} ${y}V${y - 19}`, DEEP, 1.9); line(g, `M${x + 3} ${y - 19}L${x + 6} ${y - 10}L${x + 1} ${y - 9}`, DEEP, 1.7);
      poly(g, `M${x - 14} ${y - 22}Q${x - 7} ${y - 33} ${x + 4} ${y - 31}Q${x + 11} ${y - 28} ${x + 7} ${y - 20}Q${x - 2} ${y - 13} ${x - 14} ${y - 22}z`, x - 14, y - 33, 25, 20, GOLD);
      line(g, `M${x + 6} ${y - 26}C${x + 16} ${y - 34} ${x - 1} ${y - 37} ${x + 5} ${y - 45}`, GOLD, 4.2); cut(g, oval(x + 7, y - 46, 4.4, 3.6), PALE, chip);
      poly(g, `M${x + 10} ${y - 48}q6 1 4 7l-3-3.500z`, x + 10, y - 48, 7, 8, INKY, flat); dot(g, x + 7.5, y - 47, 1, INKY);
      poly(g, `M${x - 10} ${y - 23}Q${x - 3} ${y - 30} ${x + 4} ${y - 25}Q${x - 2} ${y - 19} ${x - 10} ${y - 23}z`, x - 10, y - 30, 14, 11, PALE, flat); spark(g, x - 9, y - 39, 4);
    } },
  ] }),
  paper_disco_ball: ({ on } = {}) => ({ w: 1, d: 1, shade: .25, pad: on ? 34 : 12, parts: [
    { b: [.42, .04, 1.3, .58, .1, 1.72], c: WALNUT }, { b: [.46, .1, 1.62, .54, .52, 1.69], c: WALNUT },
    { b: [.3, .28, .98, .7, .68, 1.62], free: (g, P) => {
      const [x, y] = P(.5, .48, 1.24), [, top] = P(.5, .48, 1.62), R = 13;
      if (on) BEAMS.forEach((c, i) => halo(g, x + [-22, 21, -15, 17][i], y + [-9, -4, 20, 21][i], 19, c, .6));
      line(g, `M${x} ${top}V${y - R}`, INKY, 1.4); cut(g, oval(x, y, R), '#7d8fae', chip);
      g.save(); g.beginPath(); g.arc(x, y, R - .8, 0, 7); g.clip();
      const C = on ? ['#fff3c4', '#f39a8c', '#9fd6ee', '#b9e3a6', '#dfe6f2'] : ['#dfe6f2', '#a9b8d2', '#8fa0c0', '#c7d2e4', '#eef2f8'];
      for (let r = -3; r < 3; r++) for (let q = -3; q < 3; q++) { const f = Math.sqrt(Math.max(.1, 1 - ((r + .5) / 3.4) ** 2)); cut(g, rect(x + q * 4.5 * f + .4, y + r * 4.5 + .4, 4.5 * f - .8, 3.7, r * 7 + q, .15), C[Math.abs(r * 5 + q * 3) % 5], flat); }
      g.restore(); spark(g, x - 5, y - 6, on ? 6 : 4, '#ffffff');
    } },
  ] }),
  firefly_lantern: ({ night } = {}) => ({ w: 1, d: 1, shade: .4, pad: night ? 40 : 14, parts: [
    { b: [.36, .36, 0, .64, .64, .1], c: '#7b8a72' }, { b: [.46, .46, .1, .54, .54, 1.5], c: '#5c4a3a' }, { b: [.46, .46, 1.42, .54, .9, 1.5], c: '#5c4a3a' },
    { b: [.32, .6, .62, .68, .96, 1.42], free: (g, P) => {
      const [x, y] = P(.5, .8, 1.02), [, top] = P(.5, .8, 1.44); if (night) { halo(g, x, y, 46, '214,240,130', .5); halo(g, x, y, 24, '255,236,150', .8); }
      line(g, `M${x} ${top}V${y - 14}`, '#5c4a3a', 1.4);
      poly(g, `M${x - 7} ${y - 12}h14q5 5 4 14t-6 11h-10q-5-2-6-11t4-14z`, x - 12, y - 12, 24, 25, night ? '#fbf0a8' : '#cfe3cf');
      for (const [a, b] of [[-5, 4], [3, -4], [5, 6], [-2, -2], [0, 8]]) { if (night) halo(g, x + a, y + b, 5, '180,220,60', .9); dot(g, x + a, y + b, 1.6, night ? '#7d9a1e' : '#c7a93a'); }
      line(g, `M${x - 7} ${y - 8}Q${x - 10} ${y + 2} ${x - 5} ${y + 9}`, '#ffffff', 1.6, .55); cut(g, round(x - 8.5, y - 15.5, 17, 4.5, 1.5), '#a8714c', chip); poly(g, `M${x} ${y + 13}q7 3 4 9q-7-2-4-9z`, x - 1, y + 13, 8, 10, '#6d9a5b', flat);
    } },
  ] }),
  origami_sage: () => ({ w: 1, d: 1, shade: .65, pad: 14, parts: [
    { b: [.16, .16, 0, .84, .84, .3], c: '#8b8798', front: (g, W, H) => cut(g, round(W / 2 - 7, 3, 14, H - 6, 1.5), GOLD, flat) }, { b: [.22, .22, .3, .78, .78, .37], c: '#c9c3cc' },
    { b: [.26, .26, .37, .74, .74, 1.5], free: (g, P) => {
      const [x, y] = P(.5, .5, .37), F = (pts, c) => { const a = pts.map(([u, v]) => [x + u, y + v]), xs = a.map(p => p[0]), ys = a.map(p => p[1]), l = Math.min(...xs), t = Math.min(...ys); poly(g, `M${a.map(p => p.join(' ')).join('L')}Z`, l, t, Math.max(...xs) - l, Math.max(...ys) - t, c, { depth: .8, rim: .9 }); };
      F([[-17, 1], [0, -8], [0, 5]], '#e9dcc0'); F([[17, 1], [0, -8], [0, 5]], '#cdbb9a');
      F([[-11, -1], [-9, -21], [0, -27], [0, 3]], '#fbf3e0'); F([[11, -1], [9, -21], [0, -27], [0, 3]], '#ddccab');
      F([[-7, -25], [0, -38], [7, -25], [0, -19]], '#f6e3c2'); F([[-5, -25], [5, -25], [0, -9]], '#ffffff');
      F([[-10, -30], [0, -45], [0, -30]], '#8fb0a6'); F([[10, -30], [0, -45], [0, -30]], '#5f8b83');
      F([[-10, -9], [0, -5], [0, 1], [-10, -3]], '#d06a4c'); F([[10, -9], [0, -5], [0, 1], [10, -3]], '#a94c36');
      line(g, `M${x - 4} ${y - 27}h2.500M${x + 1.500} ${y - 27}h2.500`, INKY, 1.3);
    } },
  ] }),
  honor_certificate: () => ({ w: 1, d: 1, shade: .25, parts: [
    { b: [.08, .06, .62, .92, .14, 1.26], c: GOLD, front: (g, W, H) => {
      cut(g, rect(2.5, 2.5, W - 5, H - 5, 2), '#fffaf0', flat); line(g, `M9 8H${W - 9}`, '#b84f36', 2.4); for (const y of [12.5, 16]) line(g, `M8 ${y}H${W - 8}`, '#8d86a0', 1.1, .8);
      poly(g, `M${W - 12} 17l-2 7 3.500-2 3 2-1-7z`, W - 14, 17, 6, 7, '#b84f36', flat); cut(g, oval(W - 10.500, H - 9, 3.6), GOLD, flat); line(g, `M7 ${H - 7}q3-4 5 0t5-1`, INKY, 1.1);
    } },
  ] }),
  secret_plaque: () => ({ w: 1, d: 1, shade: .25, parts: [
    { b: [.08, .06, .62, .92, .14, 1.26], c: '#4a3a63', front: (g, W, H) => {
      cut(g, rect(2.5, 2.5, W - 5, H - 5, 2), '#2c2540', flat);
      cut(g, oval(W / 2, H * .44, 7.5, 7.5), '#c9ebe6', flat);
      dot(g, W / 2 - 2.3, H * .43, 1.2, INKY); dot(g, W / 2 + 2.3, H * .43, 1.2, INKY);
      spark(g, 8, 8, 3.2, PALE); spark(g, W - 8, H - 8, 3.2, PALE);
      line(g, `M7 ${H - 6}H${W - 7}`, GOLD, 1.4, .9);
    } },
  ] }),
  dessert_cart: ({ empty } = {}) => ({ w: 1, d: 1, shade: .7, pad: 14, parts: [
    ...[[.12, .16], [.76, .16], [.12, .7], [.76, .7]].map(([x, y]) => ({ b: [x, y, 0, x + .12, y + .12, .12], c: INKY })),
    { b: [.08, .12, .12, .92, .86, .58], c: '#e59a94', front: (g, W, H) => { for (let i = 0; i < 6; i += 2) cut(g, rect(i * W / 6, 0, W / 6, H, i, .2), '#fdeee0', flat); cut(g, oval(W / 2, H / 2, 6.5), '#fffaf0', chip); poly(g, `M${W / 2} ${H / 2 + 4}c-6-4-4.500-7.500-2-7.500l2 2 2-2c2.500 0 4 3.500-2 7.500z`, W / 2 - 5, H / 2 - 4, 10, 8, '#c4523b', flat); } },
    { b: [.04, .08, .58, .96, .9, .65], c: CREAM },
    ...[.12, .82].map(x => ({ b: [x, .14, .65, x + .06, .2, 1.42], c: PALE })),
    ...(empty ? [] : [
      { b: [.18, .5, .65, .44, .78, .95], free: (g, P) => { const [x, y] = P(.3, .64, .65); cut(g, round(x - 7, y - 7, 14, 7, 2), '#f3c9a2', chip); cut(g, round(x - 7, y - 11, 14, 5, 2.4), '#e0708a', flat); dot(g, x, y - 13, 2.2, '#c02f3a'); } },
      { b: [.56, .5, .65, .82, .78, .95], free: (g, P) => { const [x, y] = P(.7, .64, .65); poly(g, `M${x - 5} ${y - 7}h10l-2 7h-6z`, x - 5, y - 7, 10, 7, '#7fb8a8'); for (const [a, b, r, c] of [[-2.500, -9, 4, '#fdf4e1'], [2.500, -9, 4, '#f6c6cf'], [0, -13, 3.600, '#c99a6b']]) cut(g, oval(x + a, y + b, r), c, flat); } },
    ]),
    { b: [.04, .06, 1.42, .96, .7, 1.56], c: '#e59a94', top: (g, W, H) => { for (let i = 0; i < 6; i += 2) cut(g, rect(i * W / 6, 0, W / 6, H, i, .2), '#fdeee0', flat); }, front: (g, W, H) => { for (let i = 0; i < 6; i += 2) cut(g, rect(i * W / 6, 0, W / 6, H, i, .2), '#fdeee0', flat); } },
  ] }),
  fate_hourglass: () => ({ w: 1, d: 1, shade: .25, pad: 14, parts: [
    { b: [.28, .28, 0, .72, .72, .09], c: '#4a3a63', top0: '#8a78a8' },
    ...[[.3, .3], [.63, .3], [.3, .63]].map(([x, y]) => ({ b: [x, y, .09, x + .07, y + .07, .78], c: GOLD })),
    { b: [.4, .4, .09, .62, .62, .78], free: (g, P) => {
      const [x, y] = P(.5, .5, .43), G = `M${x - 9} ${y - 15}H${x + 9}Q${x + 9} ${y - 5} ${x + 1.5} ${y}Q${x + 9} ${y + 5} ${x + 9} ${y + 14}H${x - 9}Q${x - 9} ${y + 5} ${x - 1.5} ${y}Q${x - 9} ${y - 5} ${x - 9} ${y - 15}z`;
      poly(g, G, x - 9, y - 15, 18, 29, '#d5e6ea'); poly(g, `M${x - 7} ${y - 8}H${x + 7}Q${x + 5} ${y - 3} ${x} ${y}Q${x - 5} ${y - 3} ${x - 7} ${y - 8}z`, x - 7, y - 8, 14, 8, GOLD, flat); poly(g, `M${x - 8} ${y + 13}Q${x} ${y + 1} ${x + 8} ${y + 13}z`, x - 8, y + 4, 16, 9, GOLD, flat); line(g, `M${x} ${y}V${y + 8}`, DEEP, 1.2); line(g, `M${x - 6} ${y - 13}q0 5 3 8`, '#ffffff', 1.4, .8);
    } },
    { b: [.63, .63, .09, .7, .7, .78], c: GOLD }, { b: [.26, .26, .78, .74, .74, .87], c: '#4a3a63', top0: '#8a78a8', top: (g, W, H) => { cut(g, oval(W / 2, H / 2, 5.5), GOLD, flat); cut(g, oval(W / 2 + 2, H / 2 - 1.500, 4.2), '#8a78a8', flat); } },
  ] }),
  toy_box_limited: () => ({ w: 1, d: 1, shade: .7, pad: 14, parts: [
    { b: [.1, .18, 0, .9, .84, .5], c: '#4f8f97', front: (g, W, H) => { cut(g, rect(0, H - 5, W, 5, 2), GOLD, flat); cut(g, oval(W / 2, H * .42, 6), CREAM, chip); spark(g, W / 2, H * .42, 5, '#d9773d'); } },
    { b: [.12, .2, .5, .88, .82, .8], free: (g, P) => { const [x, y] = P(.5, .52, .5); cut(g, oval(x - 10, y - 5, 6.5), '#d9583f', chip); line(g, `M${x - 15} ${y - 7}q5 4 10 0`, CREAM, 1.6); cut(g, rect(x + 5, y - 11, 9, 9, 4), PALE, chip); cut(g, oval(x, y - 9, 6), '#b98052', chip); cut(g, oval(x - 4.500, y - 14, 2.4), '#b98052', chip); cut(g, oval(x + 4.500, y - 14, 2.4), '#b98052', chip); dot(g, x - 2, y - 10, .9, INKY); dot(g, x + 2, y - 10, .9, INKY); } },
  ] }),
};

// Fireflies: ONE baked dot texture shared by 6 sprites. Position is a loop from the clock, stepped at 12 FPS, no allocations.
export const drawFirefly = g => { halo(g, 0, 0, 6, '200,235,90', .95); dot(g, 0, 0, 1.5, '#fbffd0'); };
export const FIREFLIES = 6;
export function fireflyAt(i, ms, out) {
  const t = Math.floor(ms / 83.3) / 12, a = i * 1.05 + t * (.35 + i % 3 * .12);
  out.x = Math.cos(a) * (22 + i * 5); out.y = -34 + Math.sin(a * 1.7 + i) * 18 + Math.sin(a) * 8; out.alpha = .35 + .65 * Math.abs(Math.sin(t * .9 + i * 1.3)); return out;
}

// Same signature as PAPER in src/render/house.js.
export const GOAL_PAPER = {
  goldStars: (g, W, H, c) => { for (let y = 9, k = 0; y < H; y += 14, k++) for (let x = 7 + (k % 2) * 9; x < W; x += 18) { if ((x + k) % 3) spark(g, x, y, 4.2, PALE); else dot(g, x, y, 1.7, GOLD); } },
  goldFrames: (g, W, H, c) => { for (const [y, h] of [[8, 34], [48, H - 60]]) if (h > 6) { cut(g, rect(4, y, W - 8, h, y, .2), GOLD, flat); cut(g, rect(6, y + 2, W - 12, h - 4, y, .2), mix(c, '#fff8ee', .16), flat); for (const [a, b] of [[7.5, y + 3.500], [W - 7.5, y + 3.5], [7.5, y + h - 3.5], [W - 7.5, y + h - 3.5]]) dot(g, a, b, 1.5, PALE); } },
};

// Clothes, drawn in the same local space as doll.js: hats from the head centre, tops from the torso origin.
export const drawPaperCrown = g => { poly(g, 'M-12.500 -7L-14 -20 -7 -14.500 0 -24 7 -14.500 14 -20 12.500 -7Q0 -3.500 -12.500 -7Z', -14, -24, 28, 20, GOLD, { depth: 1.6, rim: .9 }); line(g, 'M-11.500 -9Q0 -5.500 11.500 -9', PALE, 1.6); for (const [x, y, c] of [[-13.500, -20, '#c4523b'], [0, -23.500, '#c4523b'], [13.500, -20, '#c4523b'], [0, -11.500, '#5a9aa8']]) dot(g, x, y, 1.9, c); };
export const drawRoyalTop = (g, back) => { const d = 'M-7 -20Q0 -23 7 -20L9.500 0Q0 3 -9.500 0Z'; poly(g, d, -10, -22, 20, 24, '#8c3f4a', { depth: 1.6, rim: .85 }); g.save(); g.clip(new Path2D(d)); if (!back) poly(g, 'M-9 -21L-4 -21 10 -3 8 3Z', -9, -21, 19, 24, GOLD, flat); cut(g, round(-11, -3, 22, 4, .5), CREAM, flat); for (const x of [-6, -2, 3, 7]) dot(g, x, -1, .9, INKY); g.restore(); cut(g, round(-7.5, -23, 15, 4.5, 2), CREAM, { depth: .6, rim: .6 }); };
export const drawPartySwim = g => { const d = 'M-8 -13H8L9.500 0Q0 3 -9.500 0Z'; poly(g, d, -10, -13, 20, 16, '#2f7f8c', { depth: 1, rim: .8 }); g.save(); g.clip(new Path2D(d)); for (const y of [-9, -3]) line(g, `M-10 ${y}q2.500-3 5 0t5 0 5 0 5 0`, '#f6d98a', 1.6); g.restore(); line(g, 'M-5 -20V-12M5 -20V-12', '#2f7f8c', 2.2); };
