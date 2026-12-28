// PaperCut Core iso: pure projection maths. x runs down-right, y runs down-left, z is up. No Pixi, no DOM.
export const TX = 32, TY = 16, TZ = 40;
export const iso = (x, y, z = 0) => [(x - y) * TX, (x + y) * TY - z * TZ];
export const unIso = (sx, sy) => [(sx / TX + sy / TY) / 2, (sy / TY - sx / TX) / 2];
// Quarter turns of a w x d footprint. The front is y = d: rot 0 faces +y, 1 faces -x, 2 faces -y, 3 faces +x.
export function turn(x, y, w, d, rot) {
  if (rot === 1) return [d - y, x];
  if (rot === 2) return [w - x, d - y];
  if (rot === 3) return [y, w - x];
  return [x, y];
}
export const footprint = (w, d, rot) => (rot % 2 ? [d, w] : [w, d]);
export function turnBox([x0, y0, z0, x1, y1, z1], w, d, rot) {
  const a = turn(x0, y0, w, d, rot), b = turn(x1, y1, w, d, rot);
  return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), z0, Math.max(a[0], b[0]), Math.max(a[1], b[1]), z1];
}
// Is a screen point inside the outline of a box?
export function inBox(px, py, [x0, y0, z0, x1, y1, z1]) {
  const pts = [iso(x0, y0, z1), iso(x1, y0, z1), iso(x1, y0, z0), iso(x1, y1, z0), iso(x0, y1, z0), iso(x0, y1, z1)];
  let inside = false;
  for (let i = 0, j = 5; i < 6; j = i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[j];
    if ((ay > py) !== (by > py) && px < ((bx - ax) * (py - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}
