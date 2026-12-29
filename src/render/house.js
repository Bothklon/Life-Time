// The plot of land: garden slab, floors and the two tall back walls in one bake; low cutaway walls as separate pieces; backdrop and front frame.
import { bakeCanvas, cut, cutPoly, dot, halo, line, mix, oval, path, rect, rng, round } from '../../core/paper.js';
import { iso } from '../../core/iso/project.js';
import { facePaper, onPlane, U } from './kit.js';

export const WALL = 2.05, LOW = .42, T = .07, DEEP = .75;
const flat = { depth: 0, rim: .5 };
const PAPER = {
  stars: (g, W, H, c) => { const r = rng(4); for (let y = 8; y < H; y += 13) for (let x = 7 + (y % 26 ? 0 : 7); x < W; x += 15) dot(g, x + r() * 2, y + r() * 2, 1.5, mix(c, '#fff8ee', .55), .9); },
  tiles: (g, W, H, c) => { const r = rng(6); for (let y = H * .45; y < H; y += 9) for (let x = 0; x < W; x += 10) cut(g, rect(x + .5, y + .5, 9, 8, x + y, .2), mix(c, r() > .8 ? '#e6bf62' : '#fff8ee', .25 + r() * .2), flat); line(g, `M0 ${H * .45 - 1}H${W}`, '#f3ead8', 2.500); },
  stripes: (g, W, H, c) => { for (let x = 4; x < W; x += 14) line(g, `M${x} 0V${H}`, mix(c, '#fff8ee', .42), 5, .7); },
  leaves: (g, W, H, c) => { for (let y = 10, k = 0; y < H; y += 15, k++) for (let x = 8 + (k % 2) * 9; x < W; x += 18) for (const s of [-1, 1]) { g.save(); g.translate(x, y); g.rotate(s * .7); dot(g, 0, -4, 1.900, mix(c, '#fff8ee', .45), .85, 4.200); g.restore(); } },
};
function room(g, P, W, H) { // wallpaper, rail and skirting
  g.fillStyle = P.wallColor; g.fillRect(0, 0, W, H);
  cut(g, rect(-4, -4, W + 8, H + 8, 3), P.wallColor, { depth: 0, rim: 0 });
  PAPER[P.paper]?.(g, W, H, P.wallColor);
  cut(g, rect(-2, H - 8, W + 4, 9, 5), '#f0e2c6', { depth: 1.500 }); cut(g, rect(-2, -1, W + 4, 5, 8), '#f0e2c6', { depth: 1.500 });
}
function windowCut(g, x) {
  cut(g, rect(x - 21, 13, 42, 40, 5, .5), '#f3e6cb', { depth: 2 });
  cut(g, rect(x - 17, 17, 34, 32, 9, .3), '#a9d2dc', { ...flat, to: '#f6e3b8' });
  cut(g, path(`M${x - 17} 49v-9q8 -8 16 -2t18 -2v13z`, x - 17, 36, 34, 13), '#6f9f83', flat);
  cut(g, oval(x + 8, 25, 4.500), '#fff3d1', flat);
  line(g, `M${x} 17V49M${x - 17} 32H${x + 17}`, '#f3e6cb', 2.600);
  for (const s of [-1, 1]) cut(g, path(`M${x + s * 24} 9H${x + s * 7}Q${x + s * 12} 30 ${x + s * 23} 55Z`, Math.min(x + s * 24, x + s * 7), 9, 17, 46), '#e39a76', { depth: 1.800, rim: .8 });
  line(g, `M${x - 27} 9H${x + 27}`, '#8d5a3b', 2.600);
}
function picture(g, x, y, w, h, kind) {
  line(g, `M${x + w / 2} ${y - 7}L${x + 3} ${y}M${x + w / 2} ${y - 7}L${x + w - 3} ${y}`, '#5c3a30', .9);
  cut(g, rect(x, y, w, h, kind, .4), '#a8714c', { depth: 2 }); cut(g, rect(x + 3, y + 3, w - 6, h - 6, kind + 1, .3), '#f6ecd8', flat);
  const cx = x + w / 2, cy = y + h / 2;
  if (kind === 1) { cut(g, oval(cx, cy, 5), '#d9793d', flat); line(g, `M${cx} ${cy + 5}V${y + h - 4}`, '#4f7a4c', 1.600); } else { cut(g, path(`M${x + 4} ${y + h - 4}l${w * .3} ${-h * .42} ${w * .2} ${h * .2} ${w * .12} ${-h * .12} ${w * .18} ${h * .34}z`, x + 4, y + h * .4, w - 8, h * .5), '#5d8f99', flat); dot(g, x + w - 9, y + 8, 2.400, '#e6bf62'); }
}

export function islandFrame(home) { const e = 40, x = -home.rows * 32 - e, y = -WALL * U - e, w = (home.cols + home.rows) * 32 + e * 2, h = (home.cols + home.rows) * 16 + (WALL + DEEP) * U + e * 2; return { x, y, w, h }; }
export function bakeIsland(home) {
  const f = islandFrame(home), { cols: C, rows: R, house: { w: W, h: H }, gate } = home;
  return bakeCanvas(f.w, f.h, g => {
    g.translate(-f.x, -f.y);
    // stacked paper slab
    const slab = ['#584468', '#7a5668', '#a86f5c', '#c9905f'];
    slab.forEach((c, i) => { const z = -DEEP + i * .16, o = (3 - i) * .05; cut(g, cutPoly([iso(-o, -o, z), iso(C + o, -o, z), iso(C + o, -o, z - .16), iso(C + o, R + o, z - .16), iso(-o, R + o, z - .16), iso(-o, R + o, z)], 9 + i, 1.300, 13), c, { depth: i ? 2 : 9, rim: .9 }); });
    cut(g, cutPoly([iso(0, 0), iso(C, 0), iso(C, R), iso(0, R)], 21, 1.500, 11), '#7fa678', { depth: 3, seed: 5 });
    const r = rng(8);
    for (let i = 0; i < 210; i++) { const x = r() * C, y = r() * R; if (x < W && y < H) continue; const [a, b] = iso(x, y); line(g, `M${a - 2} ${b - 3}L${a} ${b}L${a + 2.500} ${b - 4}`, r() > .5 ? '#a8c794' : '#4f7f60', 1.200, .8); if (i % 9 === 0) dot(g, a + 4, b, 1.600, ['#f6d98a', '#f3b7a2', '#fff3d1'][i % 3]); }
    for (let i = 0; i < 5; i++) { const [a, b] = iso(gate.x + .5 + (i % 2 ? .1 : -.08), H + .25 + i * .42); cut(g, oval(a, b, 14, 7.500, .1), '#dcc9a4', { depth: 1.500, seed: i + 3 }); }
    // floors
    for (const P of home.rooms) {
      const { x, y, w, h } = P;
      facePaper(g, [iso(x, y), iso(x + w, y), iso(x + w, y + h), iso(x, y + h)], P.floorColor, x + y * 3 + 2, { rim: 0 });
      onPlane(g, iso(x, y), iso(x + w, y), iso(x, y + h), w, h, (q, A, B) => {
        if (P.floor === 'plank') { const s = rng(x + y + 3); for (let j = 0; j * 10 < B; j++) { for (let i = -s() * 50; i < A; i += 50 + s() * 26) { q.globalAlpha = .1 + s() * .16; q.fillStyle = s() > .5 ? '#fff1d8' : '#4a2b3a'; q.fillRect(i, j * 10, 48, 9.500); q.globalAlpha = 1; line(q, `M${i} ${j * 10}v10`, '#5a3540', 1, .4); } line(q, `M0 ${j * 10}H${A}`, '#5a3540', .9, .4); line(q, `M0 ${j * 10 + 1.200}H${A}`, '#fff8ee', .6, .35); } }
        else for (let j = 0; j * 20 < B; j++) for (let i = 0; i * 20 < A; i++) { q.globalAlpha = .26; q.fillStyle = (i + j) % 2 ? '#fff8ee' : mix(P.floorColor, '#2a2142', .35); q.fillRect(i * 20 + .7, j * 20 + .7, 18.600, 18.600); q.globalAlpha = 1; }
      });
    }
    // contact shade under the tall walls
    onPlane(g, iso(0, 0), iso(W, 0), iso(0, H), W, H, (q, A, B) => { for (const [x1, y1, w, h] of [[0, 14, A, 14], [14, 0, 14, B]]) { const s = q.createLinearGradient(0, 0, w === 14 ? x1 : 0, w === 14 ? 0 : y1); s.addColorStop(0, 'rgba(22,27,51,.36)'); s.addColorStop(1, 'rgba(22,27,51,0)'); q.fillStyle = s; q.fillRect(0, 0, w, h); } });
    // tall walls: thickness first, then every room's paper
    const t = .14, top = '#f6ead0';
    cut(g, cutPoly([iso(-t, -t, WALL), iso(W, -t, WALL), iso(W, 0, WALL), iso(W, 0, 0), iso(0, 0, 0), iso(0, H, 0), iso(0, H, WALL), iso(-t, H, WALL)], 31, .4, 30), '#e7d3ac', { depth: 0, rim: 0 });
    for (const P of home.rooms) {
      if (P.y === 0) onPlane(g, iso(P.x, 0, WALL), iso(P.x + P.w, 0, WALL), iso(P.x, 0, 0), P.w, WALL, (q, A, B) => room(q, P, A, B));
      if (P.x === 0) onPlane(g, iso(0, P.y + P.h, WALL), iso(0, P.y, WALL), iso(0, P.y + P.h, 0), P.h, WALL, (q, A, B) => { room(q, P, A, B); q.fillStyle = 'rgba(28,29,60,.17)'; q.fillRect(0, 0, A, B); });
    }
    onPlane(g, iso(0, 0, WALL), iso(W, 0, WALL), iso(0, 0, 0), W, WALL, q => { for (const w of home.windows) if (w.wall === 'h') windowCut(q, (w.at + .5) * U); picture(q, 3.150 * U, 16, 24, 28, 1); picture(q, 4.650 * U, 10, 22, 22, 2); });
    onPlane(g, iso(0, H, WALL), iso(0, 0, WALL), iso(0, H, 0), H, WALL, q => { for (const w of home.windows) if (w.wall === 'v') windowCut(q, (H - w.at - .5) * U); picture(q, 3.050 * U, 14, 30, 24, 2); picture(q, .3 * U, 18, 22, 26, 1); });
    for (const x of [4, 6]) line(g, `M${iso(x, 0, WALL)}L${iso(x, 0, 0)}`, '#f6ead0', 3.500); { const [a, b] = iso(0, 4, WALL), [c, d] = iso(0, 4, 0); line(g, `M${a} ${b}L${c} ${d}`, '#f6ead0', 3.500); }
    line(g, `M${iso(0, 0, WALL)}L${iso(0, 0, 0)}`, '#3a3155', 2, .35);
    cut(g, cutPoly([iso(-t, -t, WALL), iso(W, -t, WALL), iso(W, 0, WALL), iso(0, 0, WALL), iso(0, H, WALL), iso(-t, H, WALL)], 33, .5, 16), top, { depth: 1.500, rim: 1 });
    cut(g, cutPoly([iso(W, -t, WALL), iso(W, 0, WALL), iso(W, 0, 0), iso(W, -t, 0)], 34, .2), '#cdb48c', flat); cut(g, cutPoly([iso(-t, H, WALL), iso(0, H, WALL), iso(0, H, 0), iso(-t, H, 0)], 35, .2), '#dcc59b', flat);
  });
}

// Low cutaway walls. The outer ones wear garden clapboard, inner ones the paper of the room in front.
export function lowWalls(home) {
  const at = (x, y) => home.rooms.find(r => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h);
  return home.walls.map((w, i) => {
    const h = w.dir === 'h', P = at(w.x + .1, w.y + .1), c = P ? P.wallColor : '#d8b98a';
    const [L, D] = h ? [w.len, T * 2] : [T * 2, w.len], box = h ? [w.x + T, w.y - T, 0, w.x + w.len - T, w.y + T, LOW] : [w.x - T, w.y + T, 0, w.x + T, w.y + w.len - T, LOW];
    if (h) { if (w.x === 0) box[0] = 0; if (w.x + w.len < home.house.w && !home.walls.some(q => q.dir === 'v' && q.x === w.x + w.len)) box[3] = w.x + w.len; if (w.x && !home.walls.some(q => q.dir === 'v' && q.x === w.x)) box[0] = w.x; else if (w.y === home.house.h && w.x) box[0] = w.x; } else if (w.y === 0) box[1] = 0;
    const strip = (g, W, H) => { cut(g, rect(0, H - 4, W, 5, 5), '#f0e2c6', flat); if (!P) for (let y = 4; y < H; y += 5) line(g, `M0 ${y}H${W}`, '#8a6547', .9, .5); };
    return { key: `wall${i}`, box, model: { w: box[3] - box[0], d: box[4] - box[1], pad: 6, shade: .5, parts: [{ b: [0, 0, 0, box[3] - box[0], box[4] - box[1], LOW], c, top0: '#f6ead0', [h ? 'front' : 'right']: strip }] }, L, D };
  });
}

// Paper-cut cutaway doorway: 'door' (wood leaf + knob), 'archway' (open pillars + lintel), 'open' (low threshold).
export function doorPiece(d, kind = 'door') {
  const h = d.dir === 'h', H = kind === 'open' ? 0.05 : kind === 'archway' ? 0.72 : 0.60;
  const box = h ? [d.x, d.y - T, 0, d.x + 1, d.y + T, H] : [d.x - T, d.y, 0, d.x + T, d.y + 1, H];
  const w = box[3] - box[0], dep = box[4] - box[1];
  const parts = [];
  if (kind === 'open') {
    parts.push({ b: [0.06, 0, 0, w - 0.06, dep, 0.04], c: '#e5d1ac', top0: '#f4e6c8' });
  } else if (kind === 'archway') {
    if (h) {
      parts.push({ b: [0, 0, 0, 0.16, dep, 0.66], c: '#d8b98a', top0: '#f6ead0' });
      parts.push({ b: [0.84, 0, 0, 1, dep, 0.66], c: '#d8b98a', top0: '#f6ead0' });
      parts.push({ b: [0, 0, 0.54, 1, dep, 0.72], c: '#e7cfa6', top0: '#f8eed9' });
    } else {
      parts.push({ b: [0, 0, 0, w, 0.16, 0.66], c: '#d8b98a', top0: '#f6ead0' });
      parts.push({ b: [0, 0.84, 0, w, 1, 0.66], c: '#d8b98a', top0: '#f6ead0' });
      parts.push({ b: [0, 0, 0.54, w, 1, 0.72], c: '#e7cfa6', top0: '#f8eed9' });
    }
  } else {
    const knob = (g, W, HH) => { cut(g, rect(3, 3, W - 6, HH - 6, 4, .3), '#c99768', flat); dot(g, W - 7, HH * .55, 2.2, '#f0c25c'); };
    if (h) {
      parts.push({ b: [0, 0, 0, 0.11, dep, 0.60], c: '#8d5a3b', top0: '#d8b98a' });
      parts.push({ b: [0.89, 0, 0, 1, dep, 0.60], c: '#8d5a3b', top0: '#d8b98a' });
      parts.push({ b: [0.11, 0.02, 0, 0.89, dep - 0.02, 0.55], c: '#b87f52', top0: '#e2bd8c', front: knob });
    } else {
      parts.push({ b: [0, 0, 0, w, 0.11, 0.60], c: '#8d5a3b', top0: '#d8b98a' });
      parts.push({ b: [0, 0.89, 0, w, 1, 0.60], c: '#8d5a3b', top0: '#d8b98a' });
      parts.push({ b: [0.02, 0.11, 0, w - 0.02, 0.89, 0.55], c: '#b87f52', top0: '#e2bd8c', right: knob });
    }
  }
  return { key: `door|${d.id}|${kind}`, box, model: { w, d: dep, pad: 6, shade: kind === 'open' ? .2 : .45, parts } };
}

// ---- the box the house sits in ----
const wave = (w, h, y, a, n, seed) => { const r = rng(seed); let d = `M-10 ${h + 10}V${y}`; const s = (w + 20) / n; for (let i = 0; i < n; i++) d += `q${s / 2} ${-(a * (.7 + r() * .8)) * (i % 2 ? -1 : 1)} ${s} 0`; return path(`${d}V${h + 10}Z`, -10, y - a, w + 20, h - y + a + 10); };
export const bakeSky = (w, h) => bakeCanvas(w, h, g => {
  const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#5a86a6'); s.addColorStop(.55, '#a9c6bd'); s.addColorStop(1, '#e9cf9f'); g.fillStyle = s; g.fillRect(0, 0, w, h);
  cut(g, rect(-6, -6, w + 12, h * .16, 4, 2), '#4c7799', { depth: 6 });
  halo(g, w * .5, h * .42, w * .7, '255,236,196', .4);
}, 1);
export const bakeHills = (w, h, i) => bakeCanvas(w, h, g => { const [y, c, n, a] = [[.3, '#8fb3ad', 5, 30], [.5, '#6f9a94', 4, 26], [.7, '#527e80', 5, 24], [.86, '#3c5f6c', 4, 20]][i]; cut(g, wave(w, h, h * y, a, n, i + 3), c, { depth: 7, rim: .9, seed: i + 2 }); const r = rng(i + 20); if (i < 3) for (let k = 0; k < 9; k++) { const x = r() * w, yy = h * y + 24 + r() * h * .1, s = 9 + i * 4; line(g, `M${x} ${yy}v${s * 1.400}`, '#6b4a48', 2.500); cut(g, oval(x, yy - s * .6, s * .62, s), mix(c, i % 2 ? '#e6bf62' : '#2f5a55', .28), { depth: 2.500 }); } }, 1);
export const bakeCloud = i => bakeCanvas(120, 60, g => cut(g, path(['M12 46q-10 -14 8 -20q2 -18 24 -14q14 -14 30 2q22 -4 22 14q18 4 8 18z', 'M14 44q-8 -16 12 -18q8 -14 26 -6q20 -8 26 8q22 0 18 16z'][i % 2], 8, 6, 100, 42), i % 2 ? '#fdf1dc' : '#f6e6cf', { depth: 5, rim: 1 }));
export const bakeSun = () => bakeCanvas(90, 90, g => { const pts = []; for (let i = 0; i < 28; i++) { const a = i / 28 * 6.283, r = i % 2 ? 27 : 37; pts.push([45 + Math.cos(a) * r, 43 + Math.sin(a) * r]); } cut(g, cutPoly(pts, 3, .4, 30), '#e59a4c', { depth: 4 }); cut(g, oval(45, 43, 22), '#f4c869', { depth: 3 }); });
export const bakeMoon = () => bakeCanvas(90, 90, g => cut(g, path('M56 12A34 34 0 1 0 76 60A28 28 0 0 1 56 12Z', 14, 10, 62, 68), '#fbeec6', { depth: 4 }));
export const bakeFront = (w, h) => bakeCanvas(w, h, g => { // cut-out opening of the shadow box
  const e = 9, r = rng(5), p = []; const push = (x, y) => p.push([x + (r() - .5) * 7, y + (r() - .5) * 7]);
  for (let x = e; x < w - e; x += 24) push(x, e); for (let y = e; y < h - e; y += 24) push(w - e, y); for (let x = w - e; x > e; x -= 24) push(x, h - e); for (let y = h - e; y > e; y -= 24) push(e, y);
  const d = new Path2D(); d.rect(-20, -20, w + 40, h + 40); p.reverse(); for (let i = 0; i <= p.length; i++) { const a = p[i % p.length], b = p[(i + 1) % p.length], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (!i) d.moveTo(...m); else d.quadraticCurveTo(...a, ...m); } d.closePath();
  cut(g, { path: d, box: [0, 0, w, h] }, '#31456a', { depth: 6, rim: 1 });
}, 1);
export const bakeHalo = rgb => bakeCanvas(128, 128, g => halo(g, 64, 64, 64, rgb, 1), 1);
