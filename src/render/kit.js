// Isometric paper kit: folds small paper boxes in any of the four directions and bakes them to one texture.
import { bakeCanvas, cut, cutPoly, mix, RIM, SHADOW } from '../../core/paper.js';
import { footprint, iso, turn, turnBox } from '../../core/iso/project.js';
import { isoOrder } from '../../core/iso/order.js';

export const U = 40; // drawing units per tile on every face
const DARK = '#1c1d3c';
const poly = (g, pts, fill) => { g.fillStyle = fill; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
// Blurred shape without ctx.filter (Safari lacks it): the shape is drawn off the canvas, only its shadow lands here.
export function softPoly(g, pts, alpha, blur = 5, s = g.getTransform().a) {
  const far = 6000; g.save(); g.shadowColor = `rgba(${SHADOW},${alpha})`; g.shadowBlur = blur * s; g.shadowOffsetX = far * s;
  poly(g, pts.map(([x, y]) => [x - far, y]), '#000'); g.restore();
}
export const facePaper = (g, pts, color, seed, opt = {}) => cut(g, cutPoly(pts, seed, .75, 17), color, { depth: 0, rim: .6, grain: .5, wash: 1, seed, ...opt });

// Draw on a face with plain x/y in U-units: O = its top-left corner, A = top-right, B = bottom-left.
export function onPlane(g, O, A, B, lenA, lenB, draw) {
  g.save();
  g.transform((A[0] - O[0]) / (lenA * U), (A[1] - O[1]) / (lenA * U), (B[0] - O[0]) / (lenB * U), (B[1] - O[1]) / (lenB * U), O[0], O[1]);
  g.beginPath(); g.rect(0, 0, lenA * U, lenB * U); g.clip();
  draw(g, lenA * U, lenB * U);
  g.restore();
}
const FACES = { // corners in local space: top-left, top-right, bottom-left (seen from outside) + rotations that show it
  front: { on: [0, 3], c: ([x0, y0, z0, x1, y1, z1]) => [[x0, y1, z1], [x1, y1, z1], [x0, y1, z0]], n: b => [b[3] - b[0], b[5] - b[2]] },
  right: { on: [0, 1], c: ([x0, y0, z0, x1, y1, z1]) => [[x1, y1, z1], [x1, y0, z1], [x1, y1, z0]], n: b => [b[4] - b[1], b[5] - b[2]] },
  back: { on: [1, 2], c: ([x0, y0, z0, x1, y1, z1]) => [[x1, y0, z1], [x0, y0, z1], [x1, y0, z0]], n: b => [b[3] - b[0], b[5] - b[2]] },
  left: { on: [2, 3], c: ([x0, y0, z0, x1, y1, z1]) => [[x0, y0, z1], [x0, y1, z1], [x0, y0, z0]], n: b => [b[4] - b[1], b[5] - b[2]] },
  top: { on: [0, 1, 2, 3], c: ([x0, y0, z0, x1, y1, z1]) => [[x0, y0, z1], [x1, y0, z1], [x0, y1, z1]], n: b => [b[3] - b[0], b[4] - b[1]] },
};

// model = { w, d, parts: [{ b:[x0,y0,z0,x1,y1,z1], c:'#hex', front/right/back/left/top:(g,W,H)=>{}, free:(g,P)=>{} }], pad }
export function frame(model, rot) {
  if (model.forRot) model = model.forRot(rot);
  const [w, d] = footprint(model.w, model.d, rot), h = Math.max(...model.parts.map(p => p.b[5])), pad = model.pad ?? 10;
  const x = -d * 32 - pad, y = -h * U - pad, W = (w + d) * 32 + pad * 2, H = (w + d) * 16 + h * U + pad * 2;
  return { x, y, w: W, h: H, ax: -x / W, ay: -y / H };
}
export function bakeModel(model, rot, seed = 5) {
  const f = frame(model, rot);
  return bakeCanvas(f.w, f.h, g => { g.translate(-f.x, -f.y); drawModel(g, model, rot, seed); });
}
export function drawModel(g, model, rot, seed = 5) {
  if (model.forRot) model = model.forRot(rot);
  const P = (x, y, z = 0) => iso(...turn(x, y, model.w, model.d, rot), z);
  if (!model.flat) { // soft contact shadow on the floor
    const [w, d] = footprint(model.w, model.d, rot), i = .08, s = g.getTransform().a, m = model.shade ?? 1;
    softPoly(g, [iso(i, i), iso(w - i + .12 * m, i), iso(w - i + .12 * m, d - i + .12 * m), iso(i, d - i + .12 * m)], Math.min(.5, .4 * m), 5, s);
  }
  const boxes = model.parts.map(p => turnBox(p.b, model.w, model.d, rot));
  isoOrder(boxes).forEach((i, n) => {
    const p = model.parts[i], [x0, y0, z0, x1, y1, z1] = boxes[i], sd = seed * 31 + i * 7;
    if (p.c) {
      const L = [iso(x0, y1, z1), iso(x1, y1, z1), iso(x1, y1, z0), iso(x0, y1, z0)], R = [iso(x1, y1, z1), iso(x1, y0, z1), iso(x1, y0, z0), iso(x1, y1, z0)], T = [iso(x0, y0, z1), iso(x1, y0, z1), iso(x1, y1, z1), iso(x0, y1, z1)];
      poly(g, [T[0], T[1], R[2], R[3], L[3], T[3]], mix(p.c, DARK, .2));
      if (z1 - z0 > .02) { facePaper(g, L, mix(p.c, DARK, .06), sd + 1); facePaper(g, R, mix(p.c, DARK, .26), sd + 2); }
      facePaper(g, T, mix(p.top0 ?? p.c, RIM, .2), sd + 3, { rim: .85 });
      for (const [name, F] of Object.entries(FACES)) if (p[name] && F.on.includes(rot)) { const [O, A, B] = F.c(p.b).map(c => P(...c)), [la, lb] = F.n(p.b); onPlane(g, O, A, B, la, lb, p[name]); }
    }
    p.free?.(g, P, n);
  });
}
