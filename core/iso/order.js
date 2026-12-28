// PaperCut Core iso: correct back-to-front order for boxes [x0,y0,z0,x1,y1,z1]. Returns indexes, deepest first.
const E = 1e-6;
const under = (a, b) => a[3] <= b[0] + E || a[4] <= b[1] + E || a[5] <= b[2] + E;
export function isoOrder(boxes) {
  const n = boxes.length, seen = new Uint8Array(n), out = [];
  const start = boxes.map((b, i) => i).sort((i, j) => boxes[i][0] + boxes[i][1] - boxes[j][0] - boxes[j][1]);
  const visit = i => {
    if (seen[i]) return;
    seen[i] = 1;
    for (const j of start) if (!seen[j] && under(boxes[j], boxes[i]) && !under(boxes[i], boxes[j])) visit(j);
    out.push(i);
  };
  start.forEach(visit);
  return out;
}
