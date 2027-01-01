// The plot of land: garden slab, floors and the two tall back walls in one bake; low cutaway walls as separate pieces; front frame of the box. The town around it is in town.js.
import { bakeCanvas, cut, cutPoly, dot, halo, line, mix, oval, path, rect, rng, round } from '../../core/paper.js';
import { iso } from '../../core/iso/project.js';
import { facePaper, onPlane, U } from './kit.js';
import { GOAL_PAPER } from './goal-art.js';

export const WALL = 2.05, LOW = .42, T = .07, DEEP = .12, FLOOR2_Z = 2.19;
const flat = { depth: 0, rim: .5 };
const PAPER = {
  stars: (g, W, H, c) => { const r = rng(4); for (let y = 8; y < H; y += 13) for (let x = 7 + (y % 26 ? 0 : 7); x < W; x += 15) dot(g, x + r() * 2, y + r() * 2, 1.5, mix(c, '#fff8ee', .55), .9); },
  tiles: (g, W, H, c) => { const r = rng(6); for (let y = H * .45; y < H; y += 9) for (let x = 0; x < W; x += 10) cut(g, rect(x + .5, y + .5, 9, 8, x + y, .2), mix(c, r() > .8 ? '#e6bf62' : '#fff8ee', .25 + r() * .2), flat); line(g, `M0 ${H * .45 - 1}H${W}`, '#f3ead8', 2.500); },
  stripes: (g, W, H, c) => { for (let x = 4; x < W; x += 14) line(g, `M${x} 0V${H}`, mix(c, '#fff8ee', .42), 5, .7); },
  leaves: (g, W, H, c) => { for (let y = 10, k = 0; y < H; y += 15, k++) for (let x = 8 + (k % 2) * 9; x < W; x += 18) for (const s of [-1, 1]) { g.save(); g.translate(x, y); g.rotate(s * .7); dot(g, 0, -4, 1.900, mix(c, '#fff8ee', .45), .85, 4.200); g.restore(); } },
  ...GOAL_PAPER,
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

// Static lot base: thin grounded paper-cut mat & street curb, grass, wildflowers, front sidewalk & fixed mailbox/trash can. Re-baked only when lot theme changes!
export function bakeLotBase(V, home, theme = 'suburb') { // V: the corner the camera looks from (core/iso/plot.js)
  const f = islandFrame(V), { cols: C, rows: R, gate } = home, W = V.cols, D = V.rows, P = V.iso, isFountain = theme === 'fountain', isPaw = theme === 'paw_town';
  const STEP = -.09;
  return bakeCanvas(f.w, f.h, g => {
    g.translate(-f.x, -f.y);
    // Thin 300gsm cardstock edge on the two camera-facing lot sides (replaces the old floating dirt cliff)
    const rimCol = isFountain ? '#5d8177' : isPaw ? '#7c8f58' : '#6b875d';
    const curbCol = isFountain ? '#ccc2ae' : isPaw ? '#d49b7c' : '#c6b496';
    const curbShade = isFountain ? '#b4aa97' : isPaw ? '#bc8467' : '#b29f81';
    cut(g, cutPoly([iso(0, D, 0), iso(W, D, 0), iso(W, D, STEP), iso(0, D, STEP)], 11, .4, 14), rimCol, { depth: 1.5, rim: .5 });
    cut(g, cutPoly([iso(W, 0, 0), iso(W, D, 0), iso(W, D, STEP), iso(W, 0, STEP)], 12, .4, 14), mix(rimCol, '#2a2142', .18), { depth: 1.5, rim: .4 });
    // Road-facing stone curb riser whenever the front sidewalk faces the camera (q = 0 or 3)
    if (V.q === 0 || V.q === 3) {
      cut(g, cutPoly([P(0, R, 0), P(C, R, 0), P(C, R, STEP), P(0, R, STEP)], 14, .3, 14), V.q === 0 ? curbCol : curbShade, { depth: 1.6, rim: .6 });
      for (let i = 1; i < C; i++) line(g, `M${P(i, R, 0)}L${P(i, R, STEP)}`, '#8f7e63', 1, .45);
    }
    // Visible 1-tile sidewalk side-end joins cleanly with neighboring sidewalks
    const sideX = (V.q === 0 || V.q === 1) ? C : 0;
    cut(g, cutPoly([P(sideX, R - 1, 0), P(sideX, R, 0), P(sideX, R, STEP), P(sideX, R - 1, STEP)], 15, .25, 10), curbShade, { depth: 1, rim: .4 });
    // Playable lot grass surface with crisp paper-cut rim
    cut(g, cutPoly([P(0, 0), P(C, 0), P(C, R), P(0, R)], 21, 1.1, 11), isFountain ? '#78a88b' : isPaw ? '#8fb272' : '#7fa678', { depth: 1.6, rim: .85, seed: 5 });
    // Non-buildable front sidewalk strip (row R - 1) flush with the front street
    facePaper(g, [P(0, R - 1), P(C, R - 1), P(C, R), P(0, R)], isFountain ? '#e4dac7' : isPaw ? '#e5b89a' : '#ddd0b6', 41, { rim: .7 });
    onPlane(g, P(0, R - 1), P(C, R - 1), P(0, R), C, 1, (q, A, B) => {
      const joint = isPaw ? '#a86f53' : '#9f8b6c';
      for (let i = 1; i < C; i++) line(q, `M${i * (A / C)} 0V${B}`, joint, 1.1, .5);
      if (isPaw) {
        line(q, `M0 ${B * .5}H${A}`, joint, .95, .36);
        for (let i = 0; i < C; i++) line(q, `M${(i + .5) * (A / C)} ${B * .5}V${B}`, joint, .95, .34);
      }
      line(q, `M0 1.5H${A}`, '#fff8ee', 1.5, .75);
      // Crisp curbstone highlight strip along the road edge
      line(q, `M0 ${B - 4}H${A}`, isPaw ? '#be8668' : '#b6a384', 1.1, .55);
      line(q, `M0 ${B - 1.5}H${A}`, '#fff8ee', 1.6, .85);
    });
    const r = rng(8);
    for (let i = 0; i < 200; i++) {
      const x = r() * C, y = r() * (R - 1.05);
      const [a, b] = P(x, y);
      line(g, `M${a - 2} ${b - 3}L${a} ${b}L${a + 2.5} ${b - 4}`, r() > .5 ? (isPaw ? '#b8d18e' : '#a8c794') : (isPaw ? '#678c52' : '#4f7f60'), 1.2, .75);
      if (i % 10 === 0) dot(g, a + 4, b, 1.5, (isFountain ? ['#b8e8f0', '#fff3d1', '#f4c7d0'] : isPaw ? ['#f6d47a', '#f2a988', '#fff5dc'] : ['#f6d98a', '#f3b7a2', '#fff3d1'])[i % 3]);
    }
    if (isPaw) {
      // Warm cream paper picket fence trim along non-buildable front lawn edge (leaving gate open)
      const fy = R - 1.04;
      for (const [s0, s1] of [[.25, Math.max(.25, gate.x - .2)], [Math.min(C - .25, gate.x + 1.2), C - .25]]) {
        if (s1 - s0 < .6) continue;
        line(g, `M${P(s0, fy, .30)}L${P(s1, fy, .30)}`, '#fff7e6', 2.4, .94);
        line(g, `M${P(s0, fy, .13)}L${P(s1, fy, .13)}`, '#e2cfa8', 1.6, .82);
        for (let fx = s0; fx <= s1 + .01; fx += .55) {
          line(g, `M${P(fx, fy, 0)}L${P(fx, fy, .38)}`, '#fff8ee', 2.3, .95);
        }
      }
      // Warm wooden paw-signpost & terracotta planter on the front sidewalk corner
      const [px, py] = P(1.25, R - .52);
      cut(g, oval(px, py + 1.5, 9, 4.5), '#c99374', { depth: 1.2, rim: .7 });
      line(g, `M${px} ${py}v-15`, '#8c5e3c', 3.2);
      cut(g, oval(px, py - 16, 7.5, 6.2), '#f6e2be', { depth: 1.4, rim: .85 });
      dot(g, px, py - 15.2, 2.2, '#b86c4d');
      dot(g, px - 2.6, py - 18, 1.15, '#b86c4d');
      dot(g, px, py - 18.9, 1.15, '#b86c4d');
      dot(g, px + 2.6, py - 18, 1.15, '#b86c4d');
    }
    if (isFountain) {
      // Paper-cut ornamental fountain on the front sidewalk corner (non-buildable strip)
      const [fx, fy] = P(1.4, R - .48);
      cut(g, oval(fx, fy, 20, 10), '#e8dec8', { depth: 2.2, rim: .9 });
      cut(g, oval(fx, fy - 1, 15, 7), '#5aa8bd', { depth: 0, rim: .5 });
      cut(g, oval(fx, fy - 8, 7, 3.5), '#efe5d0', { depth: 1.5, rim: .8 });
      line(g, `M${fx} ${fy - 2}v-12`, '#d9ceb8', 3.4);
      line(g, `M${fx} ${fy - 14}q-6 -5 -9 2M${fx} ${fy - 14}q6 -5 9 2`, '#d8f6fc', 1.5, .85);
    }
    // Stepping stones from gate out to the street curb drop-off
    for (const [ox, oy, rx, ry] of [[.5, -.86, 11, 5.5], [.5, -.48, 15, 7.5], [.5, -.18, 12, 5.5]]) {
      const [gx, gy] = P(gate.x + ox, R + oy);
      cut(g, oval(gx, gy, rx, ry, .06), '#f0e4ca', { depth: 1.2, seed: 7 });
    }
    // Interactive mailbox & 4-angle curbside trash bin live in scene.js sorted layer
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
      const across = home.turned && P.floor === 'plank'; // planks keep their direction in the house when the camera turns
      onPlane(g, iso(x, y), across ? iso(x, y + 1) : iso(x + 1, y), across ? iso(x + 1, y) : iso(x, y + 1), 1, 1, (q, A, B) => {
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
      });
      // Soft contact shadow under top/left walls
      onPlane(g, iso(x, y), iso(x + 1, y), iso(x, y + 1), 1, 1, (q, A, B) => {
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

// Upper-floor cardstock slab baked into a single transparent overlay texture at z = FLOOR2_Z.
export function bakeUpperFloors(home, upperLot) {
  const f = islandFrame(home), floors = upperLot?.floors || {}, wallSet = new Set(upperLot?.walls || []);
  const fMap = Object.fromEntries((home.roomStyles?.floors || []).map(st => [st.id, st]));
  const SLAB = 0.14;
  return bakeCanvas(f.w, f.h, g => {
    g.translate(-f.x, -f.y);
    // Soft cast shadow band below the 2F cardstock slab + crisp 0.14-unit side thickness on camera-facing edges
    for (const k of Object.keys(floors)) {
      const m = /^(\d+),(\d+)$/.exec(k); if (!m) continue;
      const x = +m[1], y = +m[2];
      if (!floors[`${x},${y + 1}`]) {
        cut(g, cutPoly([iso(x, y + 1, 0), iso(x + 1, y + 1, 0), iso(x + 1, y + 1, -SLAB), iso(x, y + 1, -SLAB)], x + y * 5 + 3, .25, 10), '#c6b496', { depth: 1.8, rim: .5 });
      }
      if (!floors[`${x + 1},${y}`]) {
        cut(g, cutPoly([iso(x + 1, y, 0), iso(x + 1, y + 1, 0), iso(x + 1, y + 1, -SLAB), iso(x + 1, y, -SLAB)], x * 3 + y + 7, .25, 10), '#b29f81', { depth: 1.8, rim: .4 });
      }
    }
    for (const [k, fid] of Object.entries(floors)) {
      const m = /^(\d+),(\d+)$/.exec(k); if (!m) continue;
      const x = +m[1], y = +m[2], P = fMap[fid]; if (!P) continue;
      facePaper(g, [iso(x, y), iso(x + 1, y), iso(x + 1, y + 1), iso(x, y + 1)], P.floorColor, x + y * 7 + 2, { rim: 0 });
      const across = home.turned && P.floor === 'plank';
      onPlane(g, iso(x, y), across ? iso(x, y + 1) : iso(x + 1, y), across ? iso(x + 1, y) : iso(x, y + 1), 1, 1, (q, A, B) => {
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
      });
      onPlane(g, iso(x, y), iso(x + 1, y), iso(x, y + 1), 1, 1, (q, A, B) => {
        if (wallSet.has(`h:${x},${y}`)) { const gr = q.createLinearGradient(0, 0, 0, 12); gr.addColorStop(0, 'rgba(22,27,51,.32)'); gr.addColorStop(1, 'rgba(22,27,51,0)'); q.fillStyle = gr; q.fillRect(0, 0, A, 12); }
        if (wallSet.has(`v:${x},${y}`)) { const gr = q.createLinearGradient(0, 0, 12, 0); gr.addColorStop(0, 'rgba(22,27,51,.28)'); gr.addColorStop(1, 'rgba(22,27,51,0)'); q.fillStyle = gr; q.fillRect(0, 0, 12, B); }
        // Crisp warm cream paper-cut rim on exposed slab edges
        if (!floors[`${x},${y + 1}`]) line(q, `M0 ${B - 1.2}H${A}`, '#fff8ee', 1.5, .85);
        if (!floors[`${x + 1},${y}`]) line(q, `M${A - 1.2} 0V${B}`, '#fff8ee', 1.5, .85);
      });
    }
  });
}

// Modular 2F balcony railings (height 0.58)
export function railingPieces(upperLot) {
  const rails = upperLot?.railings || [], out = [];
  for (const k of rails) {
    const m = /^([hv]):(\d+),(\d+)$/.exec(k); if (!m) continue;
    const dir = m[1], x = +m[2], y = +m[3], h = dir === 'h', H = 0.58;
    const box = h ? [x, y - .05, 0, x + 1, y + .05, H] : [x - .05, y, 0, x + .05, y + 1, H];
    const w = box[3] - box[0], dep = box[4] - box[1];
    const parts = h ? [
      { b: [0, 0, 0, .09, dep, H], c: '#8d5a3b', top0: '#f6ead0' },
      { b: [.91, 0, 0, 1, dep, H], c: '#8d5a3b', top0: '#f6ead0' },
      { b: [.33, .02, 0, .39, dep - .02, H - .06], c: '#c49264' },
      { b: [.61, .02, 0, .67, dep - .02, H - .06], c: '#c49264' },
      { b: [0, 0, H - .08, 1, dep, H], c: '#a8714c', top0: '#f6ead0' },
    ] : [
      { b: [0, 0, 0, w, .09, H], c: '#8d5a3b', top0: '#f6ead0' },
      { b: [0, .91, 0, w, 1, H], c: '#8d5a3b', top0: '#f6ead0' },
      { b: [.02, .33, 0, w - .02, .39, H - .06], c: '#c49264' },
      { b: [.02, .61, 0, w - .02, .67, H - .06], c: '#c49264' },
      { b: [0, 0, H - .08, w, 1, H], c: '#a8714c', top0: '#f6ead0' },
    ];
    out.push({ key: k, texKey: `rail|${dir}`, box, model: { w, d: dep, pad: 6, shade: .32, parts } });
  }
  return out;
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
export const bakeFront = (w, h) => bakeCanvas(w, h, g => { // cut-out opening of the shadow box
  const e = 9, r = rng(5), p = []; const push = (x, y) => p.push([x + (r() - .5) * 7, y + (r() - .5) * 7]);
  for (let x = e; x < w - e; x += 24) push(x, e); for (let y = e; y < h - e; y += 24) push(w - e, y); for (let x = w - e; x > e; x -= 24) push(x, h - e); for (let y = h - e; y > e; y -= 24) push(e, y);
  const d = new Path2D(); d.rect(-20, -20, w + 40, h + 40); p.reverse(); for (let i = 0; i <= p.length; i++) { const a = p[i % p.length], b = p[(i + 1) % p.length], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (!i) d.moveTo(...m); else d.quadraticCurveTo(...a, ...m); } d.closePath();
  cut(g, { path: d, box: [0, 0, w, h] }, '#31456a', { depth: 6, rim: 1 });
}, 1);
export const bakeHalo = rgb => bakeCanvas(128, 128, g => halo(g, 64, 64, 64, rgb, 1), 1);
