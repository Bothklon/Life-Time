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
const EXT_PAPER = {
  brick: (g, W, H, c) => {
    for (let row = 0, y = 4; y < H; row++, y += 8) {
      line(g, `M0 ${y}H${W}`, '#f0e2c8', 1.1, .6);
      const off = (row % 2) * 7;
      for (let x = off; x < W; x += 14) line(g, `M${x} ${y - 8}V${y}`, '#f0e2c8', 1, .55);
    }
  },
  clapboard: (g, W, H, c) => {
    for (let y = 5; y < H; y += 7) {
      line(g, `M0 ${y}H${W}`, mix(c, '#2a2142', .36), 1.3, .65);
      line(g, `M0 ${y + 1.3}H${W}`, '#fff8ee', .8, .4);
    }
  },
  concrete: (g, W, H, c) => {
    for (let y = 14; y < H; y += 18) line(g, `M0 ${y}H${W}`, mix(c, '#2a2142', .28), 1, .45);
    const r = rng(17);
    for (let i = 0; i < 16; i++) dot(g, r() * W, r() * H, 1.1, mix(c, '#fff8ee', .35), .45);
  },
  slats: (g, W, H, c) => {
    for (let x = 4; x < W; x += 6) {
      line(g, `M${x} 0V${H}`, mix(c, '#2a2142', .4), 1.2, .6);
      line(g, `M${x + 1.4} 0V${H}`, '#fff8ee', .7, .3);
    }
  },
  stucco: (g, W, H, c) => {
    const r = rng(23);
    for (let i = 0; i < 18; i++) dot(g, r() * W, r() * H, 1.3, mix(c, '#8c765a', .25), .38);
  },
};
function extFace(g, E, W, H) {
  g.fillStyle = E.wallColor; g.fillRect(0, 0, W, H);
  cut(g, rect(-4, -4, W + 8, H + 8, 3), E.wallColor, { depth: 0, rim: 0 });
  EXT_PAPER[E.pattern]?.(g, W, H, E.wallColor);
  cut(g, rect(-2, H - 5, W + 4, 6, 5), '#d9cbb2', { depth: 1.2 });
}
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

// Static lot base: stacked paper slab, grass, wildflowers, front sidewalk & fixed mailbox/trash can. Re-baked only when lot theme changes!
export function bakeLotBase(home, theme = 'suburb') {
  const f = islandFrame(home), { cols: C, rows: R, gate } = home, isFountain = theme === 'fountain';
  return bakeCanvas(f.w, f.h, g => {
    g.translate(-f.x, -f.y);
    const slab = isFountain ? ['#3d516e', '#567085', '#76919a', '#a8b7ad'] : ['#584468', '#7a5668', '#a86f5c', '#c9905f'];
    slab.forEach((c, i) => { const z = -DEEP + i * .16, o = (3 - i) * .05; cut(g, cutPoly([iso(-o, -o, z), iso(C + o, -o, z), iso(C + o, -o, z - .16), iso(C + o, R + o, z - .16), iso(-o, R + o, z - .16), iso(-o, R + o, z)], 9 + i, 1.3, 13), c, { depth: i ? 2 : 9, rim: .9 }); });
    cut(g, cutPoly([iso(0, 0), iso(C, 0), iso(C, R), iso(0, R)], 21, 1.5, 11), isFountain ? '#78a88b' : '#7fa678', { depth: 3, seed: 5 });
    // Non-buildable front sidewalk strip (row R - 1)
    facePaper(g, [iso(0, R - 1), iso(C, R - 1), iso(C, R), iso(0, R)], isFountain ? '#e2d8c5' : '#d9c9ab', 41, { rim: .6 });
    onPlane(g, iso(0, R - 1), iso(C, R - 1), iso(0, R), C, 1, (q, A, B) => {
      for (let i = 1; i < C; i++) line(q, `M${i * (A / C)} 0V${B}`, '#9f8b6c', 1.1, .5);
      line(q, `M0 1.5H${A}`, '#fff8ee', 1.4, .7);
    });
    const r = rng(8);
    for (let i = 0; i < 200; i++) {
      const x = r() * C, y = r() * (R - 1.05);
      const [a, b] = iso(x, y);
      line(g, `M${a - 2} ${b - 3}L${a} ${b}L${a + 2.5} ${b - 4}`, r() > .5 ? '#a8c794' : '#4f7f60', 1.2, .75);
      if (i % 10 === 0) dot(g, a + 4, b, 1.5, (isFountain ? ['#b8e8f0', '#fff3d1', '#f4c7d0'] : ['#f6d98a', '#f3b7a2', '#fff3d1'])[i % 3]);
    }
    if (isFountain) {
      // Paper-cut ornamental fountain on the front sidewalk corner (non-buildable strip)
      const [fx, fy] = iso(1.4, R - .48);
      cut(g, oval(fx, fy, 20, 10), '#e8dec8', { depth: 2.2, rim: .9 });
      cut(g, oval(fx, fy - 1, 15, 7), '#5aa8bd', { depth: 0, rim: .5 });
      cut(g, oval(fx, fy - 8, 7, 3.5), '#efe5d0', { depth: 1.5, rim: .8 });
      line(g, `M${fx} ${fy - 2}v-12`, '#d9ceb8', 3.4);
      line(g, `M${fx} ${fy - 14}q-6 -5 -9 2M${fx} ${fy - 14}q6 -5 9 2`, '#d8f6fc', 1.5, .85);
    }
    // Stepping stones at gate
    const [gx, gy] = iso(gate.x + .5, R - .5);
    cut(g, oval(gx, gy, 15, 8, .08), '#efe2c6', { depth: 1.4, seed: 7 });
    // Fixed Mailbox (left of gate) and Trash Can (right of gate) on the sidewalk
    const [mx, my] = iso(Math.max(1, gate.x - 1.2), R - .38);
    line(g, `M${mx} ${my}v-16`, '#6f4b38', 3);
    cut(g, rect(mx - 7, my - 24, 14, 9, 3, .3), '#5b82a8', { depth: 1.8, rim: .8 });
    line(g, `M${mx + 5} ${my - 19}v-6h3`, '#c84232', 1.8);
    const [tx, ty] = iso(Math.min(C - 1, gate.x + 1.4), R - .38);
    cut(g, rect(tx - 6, ty - 16, 12, 15, 4, .3), '#7b8a8e', { depth: 1.8, rim: .8 });
    cut(g, rect(tx - 7, ty - 19, 14, 4, 5, .3), '#98a6aa', { depth: 1.2, rim: .8 });
  });
}

// Dynamic per-tile floors baked into a single transparent overlay texture whenever lot.floors changes.
export function bakeFloors(home, lot) {
  const f = islandFrame(home), floors = lot?.floors || {}, wallSet = new Set(lot?.walls || []);
  const fMap = Object.fromEntries((home.roomStyles?.floors || []).map(st => [st.id, st]));
  return bakeCanvas(f.w, f.h, g => {
    g.translate(-f.x, -f.y);
    for (const [k, fid] of Object.entries(floors)) {
      const m = /^(\d+),(\d+)$/.exec(k); if (!m) continue;
      const x = +m[1], y = +m[2], P = fMap[fid]; if (!P) continue;
      facePaper(g, [iso(x, y), iso(x + 1, y), iso(x + 1, y + 1), iso(x, y + 1)], P.floorColor, x + y * 7 + 2, { rim: 0 });
      onPlane(g, iso(x, y), iso(x + 1, y), iso(x, y + 1), 1, 1, (q, A, B) => {
        if (P.floor === 'plank') {
          const s = rng(x * 13 + y * 7 + 3);
          for (let j = 0; j * 10 < B; j++) {
            q.globalAlpha = .1 + s() * .14; q.fillStyle = s() > .5 ? '#fff1d8' : '#4a2b3a'; q.fillRect(0, j * 10, A, 9.5); q.globalAlpha = 1;
            line(q, `M0 ${j * 10}H${A}`, '#5a3540', .85, .38);
            line(q, `M0 ${j * 10 + 1.1}H${A}`, '#fff8ee', .55, .3);
          }
        } else {
          for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
            q.globalAlpha = .24; q.fillStyle = (i + j) % 2 ? '#fff8ee' : mix(P.floorColor, '#2a2142', .32);
            q.fillRect(i * (A / 2) + .6, j * (B / 2) + .6, A / 2 - 1.2, B / 2 - 1.2); q.globalAlpha = 1;
          }
        }
        // Soft contact shadow under top/left walls
        if (wallSet.has(`h:${x},${y}`)) { const gr = q.createLinearGradient(0, 0, 0, 12); gr.addColorStop(0, 'rgba(22,27,51,.32)'); gr.addColorStop(1, 'rgba(22,27,51,0)'); q.fillStyle = gr; q.fillRect(0, 0, A, 12); }
        if (wallSet.has(`v:${x},${y}`)) { const gr = q.createLinearGradient(0, 0, 12, 0); gr.addColorStop(0, 'rgba(22,27,51,.28)'); gr.addColorStop(1, 'rgba(22,27,51,0)'); q.fillStyle = gr; q.fillRect(0, 0, 12, B); }
      });
    }
    // Swimming pool tiles baked into the same floor texture (0 extra VRAM!)
    const poolSet = new Set(lot?.pool || []);
    for (const pk of poolSet) {
      const m = /^(\d+),(\d+)$/.exec(pk); if (!m) continue;
      const x = +m[1], y = +m[2];
      facePaper(g, [iso(x, y), iso(x + 1, y), iso(x + 1, y + 1), iso(x, y + 1)], '#4fa8bd', x * 11 + y * 7 + 5, { rim: 0 });
      onPlane(g, iso(x, y), iso(x + 1, y), iso(x, y + 1), 1, 1, (q, A, B) => {
        // Gentle turquoise tile grid + water ripples
        for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
          q.globalAlpha = .16; q.fillStyle = (i + j) % 2 ? '#c4f0f5' : '#266d82';
          q.fillRect(i * (A / 2) + 1, j * (B / 2) + 1, A / 2 - 2, B / 2 - 2);
        }
        q.globalAlpha = .55;
        line(q, `M5 ${B * .32}q7 -3 14 0t14 0`, '#e8fbff', 1.4, .75);
        line(q, `M8 ${B * .72}q6 -3 12 0t12 0`, '#e8fbff', 1.2, .65);
        q.globalAlpha = 1;
        // Sunken shadow + crisp paper-cut pool coping along outer edges
        if (!poolSet.has(`${x},${y - 1}`)) { q.fillStyle = '#f3ebd8'; q.fillRect(0, 0, A, 5); q.fillStyle = 'rgba(22,27,51,.28)'; q.fillRect(0, 5, A, 6); }
        if (!poolSet.has(`${x - 1},${y}`)) { q.fillStyle = '#f3ebd8'; q.fillRect(0, 0, 5, B); q.fillStyle = 'rgba(22,27,51,.24)'; q.fillRect(5, 0, 6, B); }
        if (!poolSet.has(`${x},${y + 1}`)) { q.fillStyle = '#ebe0c8'; q.fillRect(0, B - 4.5, A, 4.5); }
        if (!poolSet.has(`${x + 1},${y}`)) { q.fillStyle = '#ebe0c8'; q.fillRect(A - 4.5, 0, 4.5, B); }
      });
    }
  });
}

// Modular 1-tile edge-based wall pieces supporting 'down' | 'cutaway' | 'up' modes, wallpaper, windows, doors & archways.
export function wallPieces(home, lot, wallMode = 'cutaway', indoorMask = null) {
  const C = home.cols, R = home.rows, walls = lot?.walls || [], openings = lot?.openings || {}, paint = lot?.wallPaint || {}, extPaint = lot?.wallExtPaint || {};
  const wMap = Object.fromEntries((home.roomStyles?.walls || []).map(st => [st.id, st]));
  const eMap = Object.fromEntries((home.roomStyles?.exterior || []).map(st => [st.id, st]));
  const defW = home.roomStyles?.walls?.[3] || { id: 'rose_leaves', wallColor: '#c98476', paper: 'leaves' };
  const defE = home.roomStyles?.exterior?.[1] || { id: 'clapboard', wallColor: '#c99c68', pattern: 'clapboard' };
  const isIn = (x, y) => Boolean(indoorMask && x >= 0 && y >= 0 && x < C && y < R && indoorMask[y * C + x]);
  const out = [];
  for (const k of walls) {
    const m = /^([hv]):(\d+),(\d+)$/.exec(k); if (!m) continue;
    const dir = m[1], x = +m[2], y = +m[3], h = dir === 'h';
    const op = openings[k] || null;
    const st = wMap[paint[k]] || defW;
    const est = eMap[extPaint[k]] || defE;
    const backTall = h ? (isIn(x, y) && !isIn(x, y - 1)) : (isIn(x, y) && !isIn(x - 1, y));
    const tall = wallMode === 'up' ? true : wallMode === 'down' ? false : backTall;
    const ext = !isIn(x, y);
    const H = tall ? WALL : (op === 'archway' ? 0.72 : op === 'door' ? 0.60 : LOW);
    const box = h ? [x, y - T, 0, x + 1, y + T, H] : [x - T, y, 0, x + T, y + 1, H];
    const w = box[3] - box[0], dep = box[4] - box[1];
    const faceKey = h ? 'front' : 'right';
    const c = ext ? est.wallColor : st.wallColor;
    const texKey = `mw|${dir}|${tall ? 'T' : 'L'}|${ext ? est.id : st.id}|${op || 's'}|${ext ? 'e' : 'i'}`;
    const parts = [];
    if (op === 'door') {
      const knob = (g, W, HH) => { cut(g, rect(3, 3, W - 6, HH - 6, 4, .3), '#c99768', flat); dot(g, W - 7, HH * .55, 2.2, '#f0c25c'); };
      const dh = tall ? 1.55 : 0.55;
      if (h) {
        parts.push({ b: [0, 0, 0, 0.12, dep, H], c: tall ? c : '#8d5a3b', top0: '#f6ead0' });
        parts.push({ b: [0.88, 0, 0, 1, dep, H], c: tall ? c : '#8d5a3b', top0: '#f6ead0' });
        parts.push({ b: [0.12, 0.02, 0, 0.88, dep - 0.02, dh], c: '#b87f52', top0: '#e2bd8c', front: knob });
        if (tall) parts.push({ b: [0, 0, dh, 1, dep, H], c, top0: '#f6ead0' });
      } else {
        parts.push({ b: [0, 0, 0, w, 0.12, H], c: tall ? c : '#8d5a3b', top0: '#f6ead0' });
        parts.push({ b: [0, 0.88, 0, w, 1, H], c: tall ? c : '#8d5a3b', top0: '#f6ead0' });
        parts.push({ b: [0.02, 0.12, 0, w - 0.02, 0.88, dh], c: '#b87f52', top0: '#e2bd8c', right: knob });
        if (tall) parts.push({ b: [0, 0, dh, w, 1, H], c, top0: '#f6ead0' });
      }
    } else if (op === 'archway') {
      const lintel = tall ? 1.55 : 0.54;
      if (h) {
        parts.push({ b: [0, 0, 0, 0.16, dep, H], c: tall ? c : '#d8b98a', top0: '#f6ead0' });
        parts.push({ b: [0.84, 0, 0, 1, dep, H], c: tall ? c : '#d8b98a', top0: '#f6ead0' });
        parts.push({ b: [0, 0, lintel, 1, dep, H], c: tall ? c : '#e7cfa6', top0: '#f8eed9' });
      } else {
        parts.push({ b: [0, 0, 0, w, 0.16, H], c: tall ? c : '#d8b98a', top0: '#f6ead0' });
        parts.push({ b: [0, 0.84, 0, w, 1, H], c: tall ? c : '#d8b98a', top0: '#f6ead0' });
        parts.push({ b: [0, 0, lintel, w, 1, H], c: tall ? c : '#e7cfa6', top0: '#f8eed9' });
      }
    } else {
      const paintFace = tall
        ? (g, W, HH) => {
            if (ext) extFace(g, est, W, HH); else room(g, st, W, HH);
            if (op === 'window') windowCut(g, W / 2);
          }
        : (g, W, HH) => {
            if (ext) extFace(g, est, W, HH);
            else cut(g, rect(0, HH - 4, W, 5, 5), '#f0e2c6', flat);
            if (op === 'window') cut(g, rect(5, 1, W - 10, 5, 7, .2), '#a9d2dc', flat);
          };
      parts.push({ b: [0, 0, 0, w, dep, H], c, top0: op === 'window' && !tall ? '#b7dce6' : '#f6ead0', [faceKey]: paintFace });
    }
    out.push({ key: k, texKey, box, model: { w, d: dep, pad: 6, shade: tall ? .45 : .48, parts } });
  }
  return out;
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
