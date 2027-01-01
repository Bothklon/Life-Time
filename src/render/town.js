// The paper town around the lot: one still picture on the same iso grid, so it pans and zooms with the house.
import { bakeCanvas, cut, cutPoly, dot, line, mix, oval, rng, shape } from '../../core/paper.js';
import { iso } from '../../core/iso/project.js';
import { facePaper, onPlane, softPoly } from './kit.js';

export const LAWN = 0xabc48e; // plain paper beyond the edge of the picture
const GROUND = -.09; // road & town sit one crisp paper-cut curb step below the lot sidewalk
const TOP = -860, HEIGHT = 2100, H = 1.5, RIDGE = 1.15, EAVE = .28;
const WALLS = ['#f6e2b8', '#f3cdb4', '#dbe6cc', '#f8ecd2', '#cfe0e0'], ROOFS = ['#d9805e', '#6fa3a0', '#c9695a', '#e0a552', '#7f9cc0'], LEAVES = ['#8fb878', '#7dab84', '#b3bf72', '#dfb066'];
const PLAZA_WALLS = ['#fbf0d8', '#f6dbc2', '#e4ead9', '#f7e5c8', '#dce8ec'], PLAZA_ROOFS = ['#cf7152', '#528d8c', '#c98e4c', '#6c8ab0', '#b86258'], PLAZA_LEAVES = ['#6e9f88', '#5e8e78', '#8eb388', '#c8a66a'];
const PAW_WALLS = ['#fbf0d4', '#f6d7b8', '#efe6cc', '#f9e3be', '#e5e7cf'], PAW_ROOFS = ['#d47e58', '#c98f4d', '#b9674e', '#749f84', '#d19b66'], PAW_LEAVES = ['#97be72', '#82ab6d', '#c3c86f', '#e5b365'];
// Everything below stands in the game's own tiles; V (core/iso/plot.js) turns it to the corner the camera looks from.
const spots = V => {
  const I = (x, y, z = 0) => V.iso(x, y, z + GROUND);
  return { V, I, quad: (x0, y0, x1, y1) => [I(x0, y0), I(x1, y0), I(x1, y1), I(x0, y1)], depth: (x, y) => { const [a, b] = V.to(x, y); return a + b; } };
};
// The two house walls the camera sees, each as (along from its left end, height). Normals: 0 = +x, 1 = +y, 2 = -x, 3 = -y.
const SIDES = [
  { len: h => h.d, at: h => a => [h.hx + h.w, h.hy + h.d - a], panes: [.95, 2.35] },
  { len: h => h.w, at: h => a => [h.hx + a, h.hy + h.d], panes: [.75, 2.05], door: true },
  { len: h => h.d, at: h => a => [h.hx, h.hy + a], panes: [1.25, 2.65] },
  { len: h => h.w, at: h => a => [h.hx + h.w - a, h.hy], panes: [.9, 2.3, 3.8] },
];
const visible = (V, h) => SIDES.map((s, i) => ({ ...s, i, dir: V.dir(i), at: s.at(h), len: s.len(h) })).filter(s => s.dir < 2).sort((a, b) => b.dir - a.dir);
const matte = { depth: 0, rim: .5, wash: .3 };

export const townHalf = viewW => Math.min(1400, Math.max(700, Math.ceil(300 + viewW / 1.8)));

// Where everything stands. Kept apart from the drawing so the lit windows at night use the same numbers.
function plan(cols, rows, theme = 'suburb') {
  const front = rows, back = -13.6, lots = [];
  const palW = theme === 'fountain' ? PLAZA_WALLS : theme === 'paw_town' ? PAW_WALLS : WALLS;
  const palR = theme === 'fountain' ? PLAZA_ROOFS : theme === 'paw_town' ? PAW_ROOFS : ROOFS;
  let seed = 11;
  for (const [row, y, depth] of [[0, -8.4, 7.4], [1, 0, rows - 1], [2, front + 4.1, rows - .2], [3, -23, 8.6], [4, front + 13.5, 8.6], [5, -32.4, 8.6], [6, -41.8, 8.6], [7, front + 22.9, 8.6]]) for (let k = -4; k <= 4; k++) {
    if (row === 1 && !k) continue; // the player's own lot
    const s = seed++, c = (k * 2 + row * 3 + 40) % 5, x = k * (cols + 1.6);
    lots.push({ x, y, depth, s, wall: palW[c], roof: palR[(c + row) % 5], hx: x + 2.6 + (s % 3) * .5, hy: y + 1.6, w: 5, d: 3.6 });
  }
  return { front, back, lots };
}
const panes = ({ V, I }, h) => visible(V, h).flatMap(s => s.panes.map(u => { // four corners of each window in sight
  const P = (a, z) => I(...s.at(a), z);
  return [P(u - .24, 1.08), P(u + .24, 1.08), P(u + .24, .62), P(u - .24, .62)];
}));
export const litPanes = (V, { cols, rows, theme = 'suburb' }) => plan(cols, rows, theme).lots.filter(h => h.s % 4).flatMap(h => panes(spots(V), h).filter((_, i) => (h.s + i) % 3));

function tree(g, { I }, x, y, s, c, cypress = false) {
  const [a, b] = I(x, y);
  softPoly(g, Array.from({ length: 14 }, (_, i) => [a + 7 * s + Math.cos(i * .449) * (cypress ? 12 : 17) * s, b + 2 * s + Math.sin(i * .449) * 8 * s]), .3, 5);
  line(g, `M${a} ${b}v${-16 * s}`, '#9a7058', 4 * s);
  if (cypress) {
    cut(g, oval(a, b - 24 * s, 10 * s, 16 * s), mix(c, '#244b48', .2), { depth: 2, rim: .55, wash: .5 });
    cut(g, oval(a - 2 * s, b - 35 * s, 7.5 * s, 13 * s), c, { depth: 1.5, rim: .5, wash: .5 });
    cut(g, oval(a - 3 * s, b - 44 * s, 4.5 * s, 7 * s), mix(c, '#fff3d1', .26), { depth: 1, rim: .45, wash: .5 });
    return;
  }
  cut(g, oval(a, b - 27 * s, 17 * s, 16 * s), mix(c, '#2f5a55', .18), { depth: 2, rim: .5, wash: .5 });
  cut(g, oval(a - 3 * s, b - 34 * s, 13 * s, 12 * s), c, { depth: 1.6, rim: .5, wash: .5 });
  cut(g, oval(a - 5 * s, b - 40 * s, 7 * s, 6 * s), mix(c, '#fff3d1', .28), { depth: 1, rim: .4, wash: .5 });
}
function streetPlanter(g, { I }, x, y, theme) {
  const [a, b] = I(x, y);
  const isFountain = theme === 'fountain', isPaw = theme === 'paw_town';
  cut(g, oval(a, b, 11, 5.5), isFountain ? '#e8dec8' : isPaw ? '#cf8868' : '#b8946e', { depth: 1.6, rim: .8 });
  cut(g, oval(a, b - 4, 8.5, 4.5), isFountain ? '#6da488' : isPaw ? '#89b36c' : '#7ea86e', { depth: 1.1, rim: .65 });
  dot(g, a - 3, b - 5, 1.8, isFountain ? '#b8e8f0' : '#f6d98a');
  dot(g, a + 3, b - 4, 1.7, isFountain ? '#f4c7d0' : isPaw ? '#fff3d1' : '#f3b7a2');
}
function house(g, S, h) {
  const { V, I } = S, sides = visible(V, h), { hx: x, hy: y, w, d, wall, roof, s } = h, P = (a, b, z) => I(x + a, y + b, z), top = H + RIDGE, soft = { rim: .5, wash: .3, grain: .4 };
  const [vx, vy, , vX, vY] = V.box([x, y, 0, x + w, y + d, 0]);
  softPoly(g, [iso(vx, vy, GROUND), iso(vX + .5, vy, GROUND), iso(vX + .5, vY + .4, GROUND), iso(vx, vY + .4, GROUND)], .36, 7);
  for (const f of sides) { // the right-hand wall is in shade; the short walls carry the gable
    const Q = (a, z) => I(...f.at(a), z), gable = f.i % 2 ? [] : [Q(f.len / 2, top - .12)];
    facePaper(g, [Q(0, H), ...gable, Q(f.len, H), Q(f.len, 0), Q(0, 0)], f.dir ? wall : mix(wall, '#6a4a72', .22), s + 1 - f.dir, soft);
    if (f.door) onPlane(g, Q(0, H), Q(f.len, H), Q(0, 0), f.len, H, (q, W, HH) => { cut(q, cutPoly([[W * .7, HH - 40], [W * .7 + 22, HH - 40], [W * .7 + 22, HH], [W * .7, HH]], 3, .3), mix(roof, '#5a3540', .3), { depth: 1.5, wash: .3 }); dot(q, W * .7 + 17, HH - 19, 1.8, '#f6d98a'); });
  }
  for (const p of panes(S, h)) {
    const [mx, my] = [0, 1].map(i => (p[0][i] + p[2][i]) / 2), big = p.map(([a, b]) => [mx + (a - mx) * 1.35, my + (b - my) * 1.3]);
    cut(g, cutPoly(big, s, .2), '#fbf0d8', { depth: 1.2, wash: .2 }); cut(g, cutPoly(p, s, .1), '#a9d2dc', { depth: 0, rim: 0, wash: .3, to: '#f6e3b8' });
    line(g, `M${(p[0][0] + p[1][0]) / 2} ${(p[0][1] + p[1][1]) / 2}L${(p[2][0] + p[3][0]) / 2} ${(p[2][1] + p[3][1]) / 2}`, '#fbf0d8', 1.6);
  }
  // gable roof, ridge along x
  const e = EAVE, long = sides.find(f => f.i % 2), near = long.i === 1 ? d + e : -e, far = long.i === 1 ? -e : d + e;
  const A = P(-e, near, H - .1), B = P(w + e, near, H - .1), C = P(w + e, d / 2, top), D = P(-e, d / 2, top);
  cut(g, cutPoly([D, C, P(w + e, far, H - .1), P(-e, far, H - .1)], s, .4, 14), mix(roof, '#4a2b5a', .25), { depth: 1, rim: .5, wash: .4 });
  cut(g, cutPoly([A, B, C, D], s + 1, .5, 14), long.dir ? roof : mix(roof, '#6a4a72', .14), { depth: 4, rim: .85, wash: .45 });
  const at = (p, q, t) => `${p[0] + (q[0] - p[0]) * t} ${p[1] + (q[1] - p[1]) * t}`;
  for (let i = 1; i < 5; i++) line(g, `M${at(A, D, i / 5)}L${at(B, C, i / 5)}`, mix(roof, '#4a2b3a', .5), 1.2, .35);
}

export function bakeTown(V, { cols, rows, theme = 'suburb' }, half) {
  const isFountain = theme === 'fountain', isPaw = theme === 'paw_town';
  const S = spots(V), { I, quad } = S, T = plan(cols, rows, theme), W = half * 2;
  const leafPal = isFountain ? PLAZA_LEAVES : isPaw ? PAW_LEAVES : LEAVES;
  const baseLawn = isFountain ? '#9abaa7' : isPaw ? '#b8c88c' : '#abc48e';
  const walkCol = isFountain ? '#ece2cf' : isPaw ? '#ebd4b6' : '#e5d7bb';
  const roadCol = isFountain ? '#b9b4b0' : isPaw ? '#d9a082' : '#b7aea6';
  // skip what falls outside the picture
  const near = (x, y, m = 420) => { const [a, b] = I(x, y); return a > -half - m && a < half + m && b > TOP - m && b < TOP + HEIGHT + m; };
  const tex = bakeCanvas(W, HEIGHT, g => {
    g.translate(half, -TOP);
    const all = new Path2D(); all.rect(-half - 9, TOP - 9, W + 18, HEIGHT + 18);
    g.fillStyle = baseLawn; g.fill(all);
    cut(g, shape(all, -half, TOP, W, HEIGHT), baseLawn, { depth: 0, rim: 0, wash: .4 });
    const x0 = -46, x1 = 58;
    // Front street sits flush against the player's sidewalk (y = rows - 1 .. rows), with asphalt at rows .. rows + 3.2
    {
      const y = T.front;
      cut(g, cutPoly(quad(x0, y - 1, x1, y + 4), 5, .5, 16), walkCol, { depth: 1.4, rim: .55, wash: .3 });
      cut(g, cutPoly(quad(x0, y, x1, y + 3.2), 7, .45, 16), roadCol, matte);
      // Subtle gutter shading along both curbs so the paper-cut step down from the sidewalk reads cleanly
      softPoly(g, quad(x0, y, x1, y + .16), .2, 3);
      line(g, `M${I(x0, y + .14)}L${I(x1, y + .14)}`, isPaw ? '#b0775a' : '#8f847c', 1, .35);
      line(g, `M${I(x0, y + 3.06)}L${I(x1, y + 3.06)}`, isPaw ? '#b0775a' : '#8f847c', 1, .32);
      if (isPaw) {
        line(g, `M${I(x0, y + .84)}L${I(x1, y + .84)}`, '#b87c60', .9, .26);
        line(g, `M${I(x0, y + 2.36)}L${I(x1, y + 2.36)}`, '#b87c60', .9, .26);
      }
      for (let x = x0; x < x1; x++) if (near(x, y, 60)) {
        line(g, `M${I(x, y - 1)}L${I(x, y)}`, isPaw ? '#b88d6e' : '#a8967a', 1, .4);
        line(g, `M${I(x, y + 3.2)}L${I(x, y + 4)}`, isPaw ? '#b88d6e' : '#a8967a', 1, .4);
        if (isPaw) line(g, `M${I(x, y + .16)}L${I(x, y + 3.04)}`, '#b87c60', .85, .2);
        if (!(x % 2)) cut(g, cutPoly(quad(x, y + 1.54, x + 1, y + 1.66), x + 60, .25, 9), isPaw ? '#fff4de' : '#fbf2dc', { ...matte, rim: 0 });
      }
    }
    // Back street beyond the rear neighbor row
    {
      const y = T.back;
      cut(g, cutPoly(quad(x0, y, x1, y + 4.6), 5, .6, 16), walkCol, { depth: 2, rim: .6, wash: .3 });
      cut(g, cutPoly(quad(x0, y + .8, x1, y + 3.8), 7, .5, 16), roadCol, matte);
      for (let x = x0; x < x1; x++) if (near(x, y, 60)) {
        for (const o of [y, y + 3.8]) line(g, `M${I(x, o)}L${I(x, o + .8)}`, '#a8967a', 1, .4);
        if (!(x % 2)) cut(g, cutPoly(quad(x, y + 2.22, x + 1, y + 2.38), x + 60, .3, 9), '#fbf2dc', { ...matte, rim: 0 });
      }
    }
    const things = [];
    // Curbside ornamental planters along the opposite sidewalk matching lot theme
    for (let px = -24; px <= 36; px += (isFountain ? 5 : 7)) {
      if (near(px, T.front + 3.6, 120)) {
        things.push([S.depth(px, T.front + 3.6), () => streetPlanter(g, S, px, T.front + 3.6, theme)]);
      }
    }
    for (const h of T.lots) {
      if (!near(h.x + cols / 2, h.y + h.depth / 2)) continue;
      const { x, y, depth, s } = h, r = rng(s);
      const lotCol = isFountain ? (s % 2 ? '#8db69f' : '#96bfa8') : isPaw ? (s % 2 ? '#a9c180' : '#b3c989') : (s % 2 ? '#9cc084' : '#a6c68c');
      cut(g, cutPoly(quad(x, y, x + cols, y + depth), s, 1.2, 14), lotCol, { depth: 2, rim: .45, wash: .45 });
      if (isFountain) {
        // Stone plaza border strip along the front edge of neighbor yards
        cut(g, cutPoly(quad(x + .3, y + depth - .9, x + cols - .3, y + depth - .1), s + 3, .4, 12), '#ebe1cc', matte);
      } else if (isPaw) {
        // Warm low cream paper picket fence along neighbor front yards
        const fy = y + depth - .22;
        line(g, `M${I(x + .35, fy, .28)}L${I(x + cols - .35, fy, .28)}`, '#fff5e2', 2.1, .88);
        line(g, `M${I(x + .35, fy, .12)}L${I(x + cols - .35, fy, .12)}`, '#e5d4b7', 1.4, .75);
        for (let px = x + .5; px < x + cols - .3; px += .85) {
          line(g, `M${I(px, fy, 0)}L${I(px, fy, .35)}`, '#fff8ee', 2.0, .9);
        }
      }
      for (let i = 0; i < 60; i++) { const [a, b] = I(x + r() * cols, y + r() * depth); line(g, `M${a - 2} ${b - 3}L${a} ${b}L${a + 2.5} ${b - 4}`, r() > .5 ? (isFountain ? '#b9d8c6' : isPaw ? '#d4e2a8' : '#cbdcac') : (isFountain ? '#6a9680' : isPaw ? '#7c9f62' : '#7fa27a'), 1.1, .55); }
      const door = h.hx + h.w * .77; cut(g, cutPoly(quad(door, h.hy + h.d, door + .8, y + depth), s, .6), isPaw ? '#e5bfa3' : '#eee0c2', matte);
      things.push([S.depth(h.hx + h.w / 2, h.hy + h.d / 2), () => house(g, S, h)]);
      for (const [tx, ty] of [[.9, .9], [cols - 1, 1.3], [1.1, depth - 1.1], [cols - 1.1, depth - 1.4]]) { const k = .85 + r() * .4, c = leafPal[Math.floor(r() * 4)], a = x + tx, b = y + ty; things.push([S.depth(a, b), () => tree(g, S, a, b, k, c, isFountain && (s + Math.floor(tx)) % 2 === 0)]); }
    }
    things.sort((a, b) => a[0] - b[0]).forEach(t => t[1]());
    // Tight grounded contact shadow keeps the cardstock lot distinct while sitting flush with the street
    softPoly(g, [iso(0, 0, GROUND), iso(V.cols, 0, GROUND), iso(V.cols, V.rows, GROUND), iso(0, V.rows, GROUND)].map(([x, y]) => [x + 2, y + 4]), .3, 5);
  }, 1);
  return { tex, x: -half, y: TOP };
}
