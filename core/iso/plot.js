// PaperCut Core iso: looks at one plot of land from any of its four corners. Rules and saves keep their own
// coordinates; only the picture turns. "World" = the game's tiles, "view" = the same tiles as the camera sees them.
import { footprint, iso, turn, turnBox, unIso } from './project.js';

export const quarter = n => ((n % 4) + 4) % 4;
// Standard lot span (11 + 10 = 21) so live play opens at the same world scale across every lot size.
export const BASE_PLOT_SPAN = 21;

export function zoomLimits(w, h, pads, cols, rows) {
  const free = Math.max(120, h - pads.top - pads.bottom);
  const k = Math.max(.88, (cols + rows) / BASE_PLOT_SPAN);
  return [Math.min(.9, Math.min(w / (720 * k), free / (460 * k))), 2.4];
}

export function initialZoom(w, h, pads, cols, rows, { overview = false } = {}) {
  const free = Math.max(120, h - pads.top - pads.bottom);
  const [lo] = zoomLimits(w, h, pads, cols, rows);
  const k = overview ? Math.max(1, (cols + rows) / BASE_PLOT_SPAN) : 1;
  return Math.max(lo, Math.min(1.7, Math.min(w / (566 * k), free / (430 * k))));
}

export function plotView(cols, rows, by = 0) {
  const q = quarter(by), [vc, vr] = footprint(cols, rows, q);
  const to = (x, y) => turn(x, y, cols, rows, q), from = (x, y) => turn(x, y, vc, vr, quarter(-q));
  const cell = (x, y) => to(x + .5, y + .5).map(Math.floor);
  const edge = (dir, x, y) => { // 'h' lies along x, 'v' along y; both start at their smallest corner
    const a = to(x, y), b = dir === 'h' ? to(x + 1, y) : to(x, y + 1);
    return { dir: a[1] === b[1] ? 'h' : 'v', x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]) };
  };
  const cellKey = k => cell(...k.split(',').map(Number)).join(',');
  const edgeKey = k => { const m = /^([hv]):(-?\d+),(-?\d+)$/.exec(k); if (!m) return k; const e = edge(m[1], +m[2], +m[3]); return `${e.dir}:${e.x},${e.y}`; };
  const keys = (o, f) => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [f(k), v]));
  return {
    q, cols: vc, rows: vr, to, from, cell, edge,
    iso: (x, y, z = 0) => iso(...to(x, y), z),
    unIso: (sx, sy) => from(...unIso(sx, sy)),
    box: b => turnBox(b, cols, rows, q),
    rot: r => quarter(r + q), // furniture: 0 faces +y, 1 -x, 2 -y, 3 +x
    dir: d => quarter(d + q), // people: 0 walks +x, 1 +y, 2 -x, 3 -y
    lot: l => (l && q ? {
      ...l,
      floors: keys(l.floors, cellKey),
      pool: (l.pool || []).map(cellKey),
      walls: (l.walls || []).map(edgeKey),
      openings: keys(l.openings, edgeKey),
      wallPaint: keys(l.wallPaint, edgeKey),
      wallExtPaint: keys(l.wallExtPaint, edgeKey),
      ...(l.upper ? {
        upper: {
          ...l.upper,
          floors: keys(l.upper.floors, cellKey),
          walls: (l.upper.walls || []).map(edgeKey),
          openings: keys(l.upper.openings, edgeKey),
          wallPaint: keys(l.upper.wallPaint, edgeKey),
          wallExtPaint: keys(l.upper.wallExtPaint, edgeKey),
          railings: (l.upper.railings || []).map(edgeKey),
        },
      } : {}),
    } : l),
    mask(m) { // one number per tile, row by row
      if (!m || !q) return m;
      const out = m.slice();
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const [a, b] = cell(x, y); out[b * vc + a] = m[y * cols + x]; }
      return out;
    },
  };
}
