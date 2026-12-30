// Works out what one building action would do, without doing it: the real rule runs on a copy of the save, so the
// price, the refund and the reason shown before "confirm" are always the ones the player gets after it.
export const PLAN_ACTIONS = ['buildWall', 'removeWall', 'buildRoom', 'setOpening', 'paintFloor', 'paintWall', 'paintExterior', 'paintExteriorAll', 'digPool', 'fillPool', 'buildRailing', 'removeRailing'];
const REMOVES = new Set(['removeWall', 'fillPool', 'removeRailing']);
const parseEdge = k => { const m = /^([hv]):(-?\d+),(-?\d+)$/.exec(k); return m && [m[1], +m[2], +m[3]]; };
const changed = (a = {}, b = {}) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => a[k] !== b[k]);
const swapped = (a = [], b = []) => { const p = new Set(a), q = new Set(b); return [...b.filter(k => !p.has(k)), ...a.filter(k => !q.has(k))]; };

function dryRun(sim) {
  const dry = Object.create(sim);
  dry.s = structuredClone(sim.s); dry.events = [];
  dry.emit = dry.stat = dry.checkGoals = () => {};
  dry.rebuild();
  return dry;
}
function floorOfPlan(m, a) {
  if (m === 'buildRailing' || m === 'removeRailing') return 1;
  if (m === 'digPool' || m === 'fillPool') return 0;
  if (m === 'buildWall') return a[4] === 1 ? 1 : 0;
  if (m === 'removeWall') return a[3] === 1 ? 1 : 0;
  if (m === 'buildRoom') return a[5] === 1 ? 1 : 0;
  if (m === 'setOpening') return a[4] === 1 ? 1 : 0;
  if (m === 'paintFloor') return a[4] === 1 ? 1 : 0;
  if (m === 'paintWall') return a[5] === 1 ? 1 : 0;
  if (m === 'paintExterior') return a[4] === 1 ? 1 : 0;
  if (m === 'paintExteriorAll') return a[1] === 1 ? 1 : 0;
  return 0;
}
// What the player pointed at, for a red mark when nothing would change.
function pointed(m, a) {
  if (m === 'buildRoom') {
    const [x1, y1, x2, y2] = a, cells = [];
    for (let y = Math.min(y1, y2); y <= Math.max(y1, y2); y++) for (let x = Math.min(x1, x2); x <= Math.max(x1, x2); x++) cells.push([x, y]);
    return { edges: [], cells };
  }
  if (m === 'paintExteriorAll') return { edges: [], cells: [] };
  return typeof a[0] === 'string' ? { edges: [[a[0], a[1], a[2]]], cells: [] } : { edges: [], cells: [[a[0], a[1]]] };
}
export function planBuild(sim, m, args) {
  const fl = floorOfPlan(m, args);
  if (!PLAN_ACTIONS.includes(m)) return { ok: false, m, args, fl, reason: 'คำสั่งก่อสร้างไม่ถูกต้อง', cost: 0, refund: 0, count: 0, kind: 'add', edges: [], cells: [] };
  const kind = REMOVES.has(m) || (m === 'setOpening' && !args[3]) || (m === 'paintFloor' && !args[2]) ? 'remove' : 'add', none = { ok: false, m, args, fl, kind, cost: 0, refund: 0, count: 0, items: 0 };
  const wSet = sim.wallSetOf ? sim.wallSetOf(fl) : sim.wallSet;
  const ops = fl === 1 ? sim.s.lot?.upper?.openings : sim.s.lot?.openings;
  if (m === 'setOpening' && !args[3] && wSet.has(`${args[0]}:${args[1]},${args[2]}`) && !ops?.[`${args[0]}:${args[1]},${args[2]}`]) return { ...none, reason: 'ผนังแผ่นนี้ยังไม่มีประตูหรือหน้าต่างให้ลบ', ...pointed(m, args) };
  const dry = dryRun(sim), r = dry[m](...args);
  if (!r.ok) return { ...none, reason: r.reason, ...pointed(m, args) };
  const was = fl === 1 ? (sim.s.lot?.upper || {}) : sim.s.lot, now = fl === 1 ? (dry.s.lot?.upper || {}) : dry.s.lot;
  const edges = [...new Set([...swapped(was.walls, now.walls), ...swapped(was.railings, now.railings), ...changed(was.openings, now.openings), ...(/^paint/.test(m) ? [...changed(was.wallPaint, now.wallPaint), ...changed(was.wallExtPaint, now.wallExtPaint)] : [])])].map(parseEdge).filter(Boolean);
  const cells = [...new Set([...(fl === 0 ? swapped(was.pool, now.pool) : []), ...(m === 'paintFloor' || (m === 'buildRoom' && fl === 1) ? changed(was.floors, now.floors) : [])])].map(k => k.split(',').map(Number));
  const items = sim.s.objects.length - dry.s.objects.length;
  const seen = edges.length || cells.length ? { edges, cells } : pointed(m, args);
  if (m === 'buildRoom') seen.cells = pointed(m, args).cells;
  return { ok: true, m, args, fl, kind, cost: r.cost || 0, refund: r.refund || 0, count: r.built ?? r.count ?? 1, items, ...seen };
}
