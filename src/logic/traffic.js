// Pure traffic & curb-vehicle controller. Reads Sim state, never mutates Sim or saves; drives paper-cut vehicles along the front road.

const SERVICE_SPEC = {
  police: { body: 'sedan', color: '#f2ece0', accent: '#2f4970', roof: 'siren', siren: 'police' },
  firefighter: { body: 'fire', color: '#c84a3c', accent: '#f6ead0', roof: 'ladder', siren: 'fire' },
  maid: { body: 'van', color: '#6ea4a8', accent: '#f5ead4', roof: 'none', siren: null },
  gardener: { body: 'pickup', color: '#78a172', accent: '#c9a675', roof: 'none', siren: null },
  repairman: { body: 'van', color: '#d6974c', accent: '#5a463a', roof: 'rack', siren: null },
  repo: { body: 'van', color: '#657082', accent: '#c85042', roof: 'none', siren: null },
  social: { body: 'sedan', color: '#6d84a6', accent: '#f5ead4', roof: 'none', siren: null },
  boarding: { body: 'van', color: '#4c5e78', accent: '#e5c166', roof: 'none', siren: null },
  tutor: { body: 'compact', color: '#86a884', accent: '#f5ead4', roof: 'none', siren: null },
  catcher: { body: 'van', color: '#8b6e94', accent: '#f2c166', roof: 'none', siren: null },
};

const SPECIAL_SPEC = {
  school_bus: { body: 'bus', color: '#e6b745', accent: '#3c3642', roof: 'bus', siren: null },
  pizza: { body: 'compact', color: '#d46648', accent: '#f7ead0', roof: 'pizza', siren: null },
};

const COLOR_HINTS = [
  ['ชมพู', '#e096a8'],
  ['ขาว-แดง', '#f2ece0'],
  ['ขาว', '#f0eadc'],
  ['ดำ', '#454a5c'],
  ['เงิน', '#aeb8c2'],
  ['ทอง', '#d6ae58'],
];

const JOB_COLORS = {
  entertainment: ['#c97b62', '#89a3b0', '#454a5c', '#e096a8'],
  athlete: ['#6996ab', '#5d7c94', '#cf5c4c', '#f0eadc'],
  business: ['#949ba3', '#aeb8c2', '#454a5c', '#3c4050'],
  crime: ['#5a5b68', '#454a5c', '#3b3e4c', '#353846'],
  science: ['#7bb2a6', '#d8e3e0', '#eef0ec', '#aeb8c2'],
  xtreme: ['#cc7a4c', '#6a9685', '#b86144', '#d95848'],
  medicine: ['#82a9b8', '#f2ece0', '#607a94', '#f2ece0'],
  politics: ['#788699', '#5a6b82', '#44546b', '#384152'],
  law: ['#587094', '#f2ece0', '#3d5170', '#4a5564'],
  military: ['#778766', '#677858', '#6e7b5e', '#4c5e44'],
};

/** Pick paper-cut vehicle silhouette, watercolor paint & accent from a job, rank tier (0..3) and Thai car name. */
export function carStyleFor(jobId, tier = 0, carName = '') {
  const name = String(carName || '');
  const t = Math.max(0, Math.min(3, tier | 0));
  let body = ['compact', 'sedan', 'suv', 'limo'][t];
  if (/ลีมูซีน|หรูไร้ป้าย|นายพล/.test(name)) body = 'limo';
  else if (/สปอร์ต|ไฮเทค/.test(name)) body = 'sport';
  else if (/SUV|4×4|4x4|ฮัมวี|หุ้มเกราะ/.test(name)) body = 'suv';
  else if (/กระบะ|จี๊ป|บรรทุก/.test(name)) body = 'pickup';
  else if (/ตู้|แวน|พยาบาล/.test(name)) body = 'van';
  else if (/ซีดาน|เก๋งดำ|สายตรวจ/.test(name)) body = 'sedan';
  else if (/อีโค|เก๋งเล็ก/.test(name)) body = 'compact';

  const jobPal = JOB_COLORS[jobId] || ['#8ea3ad', '#7a8ea3', '#5a6c7d', '#44485a'];
  let color = jobPal[t] || jobPal[0];
  for (const [kw, hex] of COLOR_HINTS) if (name.includes(kw)) { color = hex; break; }

  let accent = '#f6ead0';
  let roof = 'none';
  let siren = null;
  if (/สายตรวจ/.test(name)) { accent = '#2f4970'; roof = 'siren'; siren = 'police'; }
  else if (/พยาบาล|ขาว-แดง/.test(name)) { accent = '#c84a3c'; roof = 'cross'; }
  else if (/ติดธง/.test(name)) { accent = '#d9b254'; roof = 'flag'; }
  else if (/สปอร์ต|ไฮเทค/.test(name)) { accent = '#f7e6c4'; }
  else if (body === 'limo') { accent = '#d9c48c'; }

  return { body, color, accent, roof, siren };
}

export const VEHICLE_DIMS = {
  compact: { w: 2.05, d: 1.08, h: .92 },
  pickup: { w: 2.35, d: 1.12, h: .94 },
  sedan: { w: 2.45, d: 1.12, h: .92 },
  van: { w: 2.55, d: 1.16, h: 1.08 },
  suv: { w: 2.55, d: 1.18, h: 1.06 },
  sport: { w: 2.45, d: 1.14, h: .80 },
  limo: { w: 3.15, d: 1.16, h: .94 },
  bus: { w: 3.25, d: 1.20, h: 1.22 },
  fire: { w: 3.10, d: 1.20, h: 1.20 },
};

const SLOT_OFFSETS_WIDE = [2.6, 6.2, -1.0, 9.6];
const SLOT_OFFSETS_NARROW = [2.6, -1.1, 6.2, -4.7];

export function createTraffic(home) {
  let cols = home?.cols ?? 11, rows = home?.rows ?? 10, gateX = home?.gate?.x ?? 5;
  let laneY = rows + 0.84;
  let enterX = -5.5, exitX = cols + 9;
  const list = new Map();
  const prevAway = new Map();
  const holdTimers = new Map(); // id -> { spec, ttl }
  let clock = 0, lastSimMin = null;

  function slotOffsets() { return cols <= 10 ? SLOT_OFFSETS_NARROW : SLOT_OFFSETS_WIDE; }

  function allocateSlot(excludeId) {
    const used = new Set(), offsets = slotOffsets();
    for (const v of list.values()) if (v.id !== excludeId && v.phase !== 'out') used.add(v.slot);
    for (let i = 0; i < offsets.length; i++) if (!used.has(i)) return i;
    return 0;
  }

  function parkXFor(slot) {
    const offsets = slotOffsets();
    return gateX + (offsets[slot] ?? offsets[0]);
  }

  function pulse(id, spec, durationSec = 3.2) {
    if (!spec) return;
    holdTimers.set(id, { spec, ttl: durationSec });
  }

  function desiredFrom(sim) {
    const want = new Map();
    const s = sim?.s;
    if (!s) return want;

    // Detect work/school departure & return transitions for brief pickup/drop-off curb stays
    for (const p of s.people || []) {
      const was = prevAway.get(p.id);
      if (was !== undefined && was !== Boolean(p.away)) {
        if (p.age === 'child') {
          pulse('school_bus', SPECIAL_SPEC.school_bus, p.away ? 1.4 : 2.6);
        } else if (p.job) {
          const spec = carStyleFor(p.job.id, sim.carTier(p.job.level), sim.carpoolName(p));
          pulse(`carpool_${p.id}`, spec, p.away ? 1.4 : 2.6);
        }
      }
      prevAway.set(p.id, Boolean(p.away));
    }

    // Active school bus waiting at the curb
    if ((s.people || []).some(p => sim.schoolBusActive?.(p))) {
      want.set('school_bus', SPECIAL_SPEC.school_bus);
    }

    // Active carpools waiting at the curb
    for (const p of s.people || []) {
      if (sim.carpoolActive?.(p) && p.job) {
        want.set(`carpool_${p.id}`, carStyleFor(p.job.id, sim.carTier(p.job.level), sim.carpoolName(p)));
      }
    }

    // Active service & emergency NPCs currently on the lot
    for (const n of s.npcs || []) {
      const spec = SERVICE_SPEC[n.role];
      if (spec) want.set(`npc_${n.id}`, { ...spec, _alreadyInside: (n.y ?? rows) < rows - 2 });
    }

    // Active short-lived pulses (pizza delivery, drop-offs, departing carpool hold)
    for (const [id, h] of holdTimers) {
      if (!want.has(id)) want.set(id, h.spec);
    }

    return want;
  }

  function step(sim, dt = 0, { instant = false, reduced = false } = {}) {
    clock += dt;
    // Detect time skips (e.g. jump to carpool time in debug/tests) so vehicles snap cleanly into place
    const curMin = sim?.s?.min;
    const jumped = lastSimMin !== null && curMin !== undefined && Math.abs(curMin - lastSimMin) > 20;
    lastSimMin = curMin ?? lastSimMin;
    const snap = instant || jumped;

    for (const [id, h] of holdTimers) {
      h.ttl -= dt;
      if (h.ttl <= 0) holdTimers.delete(id);
    }

    const want = desiredFrom(sim);

    // Spawn or refresh wanted vehicles
    for (const [id, spec] of want) {
      let v = list.get(id);
      const snapThis = snap || Boolean(spec._alreadyInside);
      if (!v) {
        const slot = allocateSlot(id);
        const tx = parkXFor(slot);
        const dims = VEHICLE_DIMS[spec.body] || VEHICLE_DIMS.sedan;
        v = {
          id, ...spec, ...dims,
          slot, targetX: tx,
          x: snapThis ? tx : enterX,
          y: laneY,
          vx: 0,
          phase: snapThis ? 'park' : 'in',
          pitch: 0,
          bob: 0,
          sirenPhase: 0,
        };
        list.set(id, v);
      } else {
        Object.assign(v, spec, VEHICLE_DIMS[spec.body] || VEHICLE_DIMS.sedan);
        if (v.phase === 'out') {
          v.phase = snapThis ? 'park' : 'in';
          v.slot = allocateSlot(id);
          v.targetX = parkXFor(v.slot);
          if (snapThis) v.x = v.targetX;
        } else if (snap) {
          v.x = v.targetX; v.vx = 0; v.phase = 'park';
        }
      }
    }

    // Release vehicles no longer needed
    for (const v of list.values()) {
      if (!want.has(v.id) && v.phase !== 'out') v.phase = 'out';
    }

    // Advance motion
    for (const [id, v] of list) {
      if (v.phase === 'in') {
        const dist = v.targetX - v.x;
        if (dist <= 0.04 || snap) {
          v.x = v.targetX; v.vx = 0; v.phase = 'park'; v.pitch = 0;
        } else {
          const desiredSpd = Math.min(10.5, Math.max(1.2, dist * 2.8));
          v.vx += (desiredSpd - v.vx) * Math.min(1, dt * 10);
          v.x = Math.min(v.targetX, v.x + v.vx * dt);
          v.pitch = dist < 2.2 ? Math.min(0.035, (2.2 - dist) * 0.015) : 0;
        }
      } else if (v.phase === 'park') {
        v.vx = 0;
        v.pitch *= Math.max(0, 1 - dt * 10);
      } else if (v.phase === 'out') {
        v.vx = Math.min(9.2, v.vx + dt * 6.5);
        v.x += v.vx * dt;
        v.pitch = -Math.min(0.03, v.vx * 0.004);
        if (v.x > exitX || snap) { list.delete(id); continue; }
      }
      v.bob = reduced ? 0 : Math.sin(clock * (v.phase === 'park' ? 18 : 26) + v.slot * 1.7) * (v.phase === 'park' ? 0.55 : 0.9);
      v.sirenPhase = v.siren ? (Math.floor(clock * 6) % 2) : 0;
    }

    return [...list.values()];
  }

  function reset() {
    list.clear();
    prevAway.clear();
    holdTimers.clear();
    lastSimMin = null;
  }

  function setLot(spec) {
    cols = spec?.cols ?? 11;
    rows = spec?.rows ?? 10;
    gateX = spec?.gate?.x ?? Math.floor(cols / 2);
    laneY = rows + 0.84;
    enterX = -5.5;
    exitX = cols + 9;
    reset();
  }

  return {
    get laneY() { return laneY; },
    setLot,
    step,
    pulse(kind, durationSec = 3.5) {
      if (kind === 'pizza') pulse('pizza', SPECIAL_SPEC.pizza, durationSec);
      else if (kind === 'school_bus') pulse('school_bus', SPECIAL_SPEC.school_bus, durationSec);
    },
    reset,
    vehicles: () => [...list.values()],
  };
}
