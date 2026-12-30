// PaperCut Core iso: walkable grid with thin walls between cells and optional multi-floor stair portals. Pure logic.
export class IsoGrid {
  /** walls: [{ dir:'h', x, y, len, fl? }] sits on the top edge of row y; dir 'v' on the left edge of column x */
  constructor(cols, rows, walls = [], floors = 1) {
    this.cols = cols; this.rows = rows; this.floors = Math.max(1, floors);
    this.layerSize = cols * rows;
    this.edgeLayerSize = (cols + 1) * (rows + 1);
    this.solid = new Uint8Array(this.layerSize * this.floors);
    this.edgeH = new Uint8Array(this.edgeLayerSize * this.floors);
    this.edgeV = new Uint8Array(this.edgeLayerSize * this.floors);
    this.portals = new Map();
    for (const w of walls) {
      const fl = w.fl || 0;
      if (fl < 0 || fl >= this.floors) continue;
      for (let i = 0; i < w.len; i++) {
        const arr = w.dir === 'h' ? this.edgeH : this.edgeV;
        arr[this.e(w.x + (w.dir === 'h' ? i : 0), w.y + (w.dir === 'v' ? i : 0), fl)] = 1;
      }
    }
  }
  e(x, y, fl = 0) { return fl * this.edgeLayerSize + y * (this.cols + 1) + x; }
  k(x, y, fl = 0) { return fl * this.layerSize + y * this.cols + x; }
  xy(k) { const r = k % this.layerSize; return [r % this.cols, Math.floor(r / this.cols)]; }
  xyf(k) { const fl = Math.floor(k / this.layerSize), r = k % this.layerSize; return [r % this.cols, Math.floor(r / this.cols), fl]; }
  inside(x, y, fl = 0) { return x >= 0 && y >= 0 && x < this.cols && y < this.rows && fl >= 0 && fl < this.floors; }
  addPortal(x1, y1, f1, x2, y2, f2, cost = 3, stairId = 0) {
    if (!this.inside(x1, y1, f1) || !this.inside(x2, y2, f2)) return;
    const k1 = this.k(x1, y1, f1), k2 = this.k(x2, y2, f2);
    if (!this.portals.has(k1)) this.portals.set(k1, []);
    if (!this.portals.has(k2)) this.portals.set(k2, []);
    this.portals.get(k1).push({ k: k2, cost, stairId });
    this.portals.get(k2).push({ k: k1, cost, stairId });
  }
  /** can a hand or a foot cross from one cell to its neighbour on the same floor? */
  open(ax, ay, bx, by, fl = 0) {
    if (!this.inside(bx, by, fl)) return false;
    if (ax !== bx) return !this.edgeV[this.e(Math.max(ax, bx), ay, fl)];
    return !this.edgeH[this.e(ax, Math.max(ay, by), fl)];
  }
  around(x, y, fl = 0) {
    const out = [];
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) if (this.open(x, y, x + dx, y + dy, fl)) out.push([x + dx, y + dy]);
    return out;
  }
  flood(x, y, fl = 0) {
    const total = this.layerSize * this.floors;
    const dist = new Int16Array(total).fill(-1), prev = new Int16Array(total).fill(-1);
    if (!this.inside(x, y, fl)) return { dist, prev };
    const start = this.k(x, y, fl), q = [start];
    dist[start] = 0;
    for (let i = 0; i < q.length; i++) {
      const cur = q[i], d0 = dist[cur], [cx, cy, cfl] = this.xyf(cur);
      for (const [nx, ny] of this.around(cx, cy, cfl)) {
        const nk = this.k(nx, ny, cfl);
        if (!this.solid[nk] && (dist[nk] < 0 || d0 + 1 < dist[nk])) { dist[nk] = d0 + 1; prev[nk] = cur; q.push(nk); }
      }
      const links = this.portals.get(cur);
      if (links) for (const p of links) {
        if (!this.solid[p.k] && (dist[p.k] < 0 || d0 + p.cost < dist[p.k])) { dist[p.k] = d0 + p.cost; prev[p.k] = cur; q.push(p.k); }
      }
    }
    return { dist, prev };
  }
  path(f, x, y, fl = 0) {
    const out = [];
    for (let k = this.k(x, y, fl); k >= 0 && f.dist[k] > 0; k = f.prev[k]) out.push(this.floors > 1 ? this.xyf(k) : this.xy(k));
    return out.reverse();
  }
}
