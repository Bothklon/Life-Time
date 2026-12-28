// PaperCut Core iso: walkable grid with thin walls between cells. Pure logic.
export class IsoGrid {
  /** walls: [{ dir:'h', x, y, len }] sits on the top edge of row y; dir 'v' on the left edge of column x */
  constructor(cols, rows, walls = []) {
    this.cols = cols; this.rows = rows;
    this.solid = new Uint8Array(cols * rows);
    this.edgeH = new Uint8Array((cols + 1) * (rows + 1)); this.edgeV = new Uint8Array((cols + 1) * (rows + 1));
    for (const w of walls) for (let i = 0; i < w.len; i++) (w.dir === 'h' ? this.edgeH : this.edgeV)[this.e(w.x + (w.dir === 'h' ? i : 0), w.y + (w.dir === 'v' ? i : 0))] = 1;
  }
  e(x, y) { return y * (this.cols + 1) + x; }
  k(x, y) { return y * this.cols + x; }
  xy(k) { return [k % this.cols, Math.floor(k / this.cols)]; }
  inside(x, y) { return x >= 0 && y >= 0 && x < this.cols && y < this.rows; }
  /** can a hand or a foot cross from one cell to its neighbour? */
  open(ax, ay, bx, by) {
    if (!this.inside(bx, by)) return false;
    if (ax !== bx) return !this.edgeV[this.e(Math.max(ax, bx), ay)];
    return !this.edgeH[this.e(ax, Math.max(ay, by))];
  }
  around(x, y) {
    const out = [];
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) if (this.open(x, y, x + dx, y + dy)) out.push([x + dx, y + dy]);
    return out;
  }
  flood(x, y) {
    const dist = new Int16Array(this.cols * this.rows).fill(-1), prev = new Int16Array(dist.length).fill(-1), q = [this.k(x, y)];
    dist[q[0]] = 0;
    for (let i = 0; i < q.length; i++) for (const [nx, ny] of this.around(...this.xy(q[i]))) {
      const k = this.k(nx, ny);
      if (dist[k] < 0 && !this.solid[k]) { dist[k] = dist[q[i]] + 1; prev[k] = q[i]; q.push(k); }
    }
    return { dist, prev };
  }
  path(f, x, y) {
    const out = [];
    for (let k = this.k(x, y); k >= 0 && f.dist[k] > 0; k = f.prev[k]) out.push(this.xy(k));
    return out.reverse();
  }
}
