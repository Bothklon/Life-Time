// Pure logic for Life Time Pets (Phase 1: schema, isolated PRNG, autonomous AI, 2F stairs, lifespan).
// No Pixi, no DOM. Never touches sim.s.seed / sim.rand() so households with pets: [] have 100% parity.

const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
const num = (v, d, a = -Infinity, b = Infinity) => (Number.isFinite(v) ? clamp(v, a, b) : d);

export const PET_NEED_KEYS = ['hunger', 'fun', 'hygiene', 'bond'];
export const PET_TRAIT_KEYS = ['affectionate', 'playful', 'smart'];
export const PET_TRICK_KEYS = ['sit', 'spin', 'instinct', 'bond'];

export function petConfig(data) {
  return data?.pets || {
    maxPets: 2,
    lifespan: { min: 24, max: 28, noticeDays: 3, babyMax: 2, seniorAt: 20 },
    balance: {
      decisionMin: 2.5,
      walk: 0.085,
      seniorWalkMul: 0.68,
      babyWalkMul: 0.9,
      decayPerHour: { hunger: 1.1, fun: 1.2, hygiene: 0.75, bond: 0.65 },
      lowThreshold: 30,
      selfCareAt: 22,
      selfCareGain: 26,
    },
    breeds: [
      { id: 'thai_ridgeback', species: 'dog', name: 'ไทยหลังอาน' },
      { id: 'corgi', species: 'dog', name: 'คอร์กี้' },
      { id: 'golden', species: 'dog', name: 'โกลเด้น' },
      { id: 'poodle', species: 'dog', name: 'พุดเดิ้ล' },
      { id: 'orange_tabby', species: 'cat', name: 'ส้มลายสลิด' },
      { id: 'siamese', species: 'cat', name: 'วิเชียรมาศ' },
      { id: 'calico', species: 'cat', name: 'สามสี' },
      { id: 'scottish_fold', species: 'cat', name: 'หูพับ' },
    ],
    coats: Array.from({ length: 8 }, (_, id) => ({ id, name: `${id}` })),
    collars: Array.from({ length: 6 }, (_, id) => ({ id, name: `${id}`, color: '#c84b3e' })),
    needs: [
      { id: 'hunger', name: 'อิ่มท้อง', icon: 'petFood' },
      { id: 'fun', name: 'สนุก', icon: 'petBall' },
      { id: 'hygiene', name: 'สะอาด', icon: 'petBath' },
      { id: 'bond', name: 'ผูกพัน', icon: 'petHeart' },
    ],
    names: ['ข้าวต้ม', 'ถุงทอง', 'มะลิ', 'โกโก้'],
  };
}

// Isolated PRNG for pets so sim.s.seed is never consumed by pet AI or adoption.
export function petRand(s) {
  s.petSeed = (((s.petSeed ?? 0x9e3779b9) >>> 0) + 0x6d2b79f5) >>> 0;
  let t = Math.imul(s.petSeed ^ (s.petSeed >>> 15), 1 | s.petSeed);
  t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function petLifespan(data, key = 'pet') {
  const L = petConfig(data).lifespan || { min: 24, max: 28 };
  let h = 2166136261;
  for (const ch of String(key)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const span = Math.max(1, (L.max ?? 28) - (L.min ?? 24) + 1);
  return (L.min ?? 24) + ((h >>> 0) % span);
}

export function petStage(data, pet) {
  const L = petConfig(data).lifespan || { babyMax: 2, seniorAt: 20 };
  const days = Number.isFinite(pet?.ageDays) ? pet.ageDays : 0;
  if (days <= (L.babyMax ?? 2)) return 'baby';
  if (days >= (L.seniorAt ?? 20)) return 'senior';
  return 'adult';
}

export function defaultPetShow() {
  return { lastWeek: 0, trophies: [] };
}

export const SHOP_COLLAR_IDS = [7, 8];
export const MAX_PREMIUM_TREATS = 20;
export const LIMITED_ITEM_IDS = ['paw_rug', 'paw_statue', 'paw_lamp', 'paw_cushion'];
export const MAX_BUSK_PER_DAY = 3;
export const MAX_BOOTH_PER_DAY = 2;

export function sanitizePetShow(raw) {
  if (!raw || typeof raw !== 'object') return defaultPetShow();
  const trophies = Array.isArray(raw.trophies)
    ? raw.trophies.filter(t => typeof t === 'string' && t.trim()).map(t => t.trim().slice(0, 32)).slice(0, 30)
    : [];
  const goldCollar = Boolean(raw.goldCollar) || trophies.some(t => t.includes('ถ้วยทอง') || t.includes('แชมป์'));
  const shopCollars = Array.isArray(raw.shopCollars)
    ? [...new Set(raw.shopCollars.map(Number).filter(id => SHOP_COLLAR_IDS.includes(id)))].sort((a, b) => a - b)
    : [];
  const premiumTreats = Math.floor(num(raw.premiumTreats, 0, 0, MAX_PREMIUM_TREATS));
  const buskDay = Math.floor(num(raw.buskDay, 0, 0, 1e6));
  const buskCount = Math.floor(num(raw.buskCount, 0, 0, MAX_BUSK_PER_DAY));
  const boothDay = Math.floor(num(raw.boothDay, 0, 0, 1e6));
  const boothCount = Math.floor(num(raw.boothCount, 0, 0, MAX_BOOTH_PER_DAY));
  const limitedItems = Array.isArray(raw.limitedItems)
    ? [...new Set(raw.limitedItems.filter(id => LIMITED_ITEM_IDS.includes(id)))]
    : [];
  return {
    lastWeek: Math.floor(num(raw.lastWeek, 0, 0, 1e6)),
    trophies,
    ...(goldCollar ? { goldCollar: true } : {}),
    ...(shopCollars.length ? { shopCollars } : {}),
    ...(premiumTreats > 0 ? { premiumTreats } : {}),
    ...(buskDay > 0 && buskCount > 0 ? { buskDay, buskCount } : {}),
    ...(boothDay > 0 && boothCount > 0 ? { boothDay, boothCount } : {}),
    ...(limitedItems.length ? { limitedItems } : {}),
  };
}

export function serializePetShow(ps) {
  const trophies = Array.isArray(ps?.trophies) ? ps.trophies.slice(0, 30) : [];
  const goldCollar = Boolean(ps?.goldCollar);
  const shopCollars = Array.isArray(ps?.shopCollars)
    ? [...new Set(ps.shopCollars.map(Number).filter(id => SHOP_COLLAR_IDS.includes(id)))].sort((a, b) => a - b)
    : [];
  const premiumTreats = Math.floor(num(ps?.premiumTreats, 0, 0, MAX_PREMIUM_TREATS));
  const buskDay = Math.floor(num(ps?.buskDay, 0, 0, 1e6));
  const buskCount = Math.floor(num(ps?.buskCount, 0, 0, MAX_BUSK_PER_DAY));
  const boothDay = Math.floor(num(ps?.boothDay, 0, 0, 1e6));
  const boothCount = Math.floor(num(ps?.boothCount, 0, 0, MAX_BOOTH_PER_DAY));
  const limitedItems = Array.isArray(ps?.limitedItems)
    ? [...new Set(ps.limitedItems.filter(id => LIMITED_ITEM_IDS.includes(id)))]
    : [];
  return {
    lastWeek: Math.floor(num(ps?.lastWeek, 0, 0, 1e6)),
    trophies,
    ...(goldCollar ? { goldCollar: true } : {}),
    ...(shopCollars.length ? { shopCollars } : {}),
    ...(premiumTreats > 0 ? { premiumTreats } : {}),
    ...(buskDay > 0 && buskCount > 0 ? { buskDay, buskCount } : {}),
    ...(boothDay > 0 && boothCount > 0 ? { boothDay, boothCount } : {}),
    ...(limitedItems.length ? { limitedItems } : {}),
  };
}

export function isCollarUnlocked(collarId, baseMax = 5, petShow = null) {
  const id = Math.floor(Number(collarId));
  if (!Number.isFinite(id) || id < 0) return false;
  if (id <= baseMax) return true;
  if (id === 6) return Boolean(petShow?.goldCollar);
  if (SHOP_COLLAR_IDS.includes(id)) return Array.isArray(petShow?.shopCollars) && petShow.shopCollars.includes(id);
  return false;
}

export function sanitizePets(data, rawPets, peopleCount, spec, baseSeed = 7, allowCollars = false) {
  if (!Array.isArray(rawPets) || !rawPets.length) return [];
  const cfg = petConfig(data);
  const maxPets = cfg.maxPets ?? 2;
  const breeds = cfg.breeds || [];
  const breedMap = new Map(breeds.map(b => [b.id, b]));
  const maxCoat = Math.max(0, (cfg.coats?.length ?? 8) - 1);
  const baseMaxCollar = Math.max(0, (cfg.collars?.length ?? 6) - 1);
  const collarPolicy = typeof allowCollars === 'object' && allowCollars
    ? allowCollars
    : { goldCollar: Boolean(allowCollars), shopCollars: [] };
  const cols = spec?.cols ?? 11, rows = spec?.rows ?? 10;
  const gx = spec?.gate?.x ?? Math.floor(cols / 2), gy = spec?.gate?.y ?? (rows - 2);
  const L = cfg.lifespan || { min: 24, max: 28 };
  const seenIds = new Set();
  const out = [];

  for (let i = 0; i < rawPets.length && out.length < maxPets; i++) {
    const r = rawPets[i];
    if (!r || typeof r !== 'object') continue;
    let id = typeof r.id === 'string' && r.id.trim() ? r.id.trim().slice(0, 20) : `pet_${i + 1}`;
    while (seenIds.has(id)) id = `pet_${out.length + 1}_${seenIds.size}`;
    seenIds.add(id);

    const bDef = breedMap.get(r.breed) || breeds.find(b => b.species === r.species) || breeds[0];
    const species = bDef?.species === 'cat' ? 'cat' : 'dog';
    const breed = bDef?.id || (species === 'cat' ? 'orange_tabby' : 'thai_ridgeback');
    const name = typeof r.name === 'string' && r.name.trim()
      ? r.name.trim().slice(0, 14)
      : (cfg.names?.[out.length % (cfg.names?.length || 1)] || 'ข้าวต้ม');
    const coat = Math.floor(num(r.coat, 0, 0, maxCoat));
    const rawCollar = Math.floor(Number(r.collar));
    const collar = isCollarUnlocked(rawCollar, baseMaxCollar, collarPolicy) ? rawCollar : 0;
    const ageDays = Math.floor(num(r.ageDays, 0, 0, 9999));
    const lifespan = Number.isInteger(r.lifespan) ? clamp(r.lifespan, L.min ?? 24, L.max ?? 28) : petLifespan(data, `${baseSeed}:${id}`);
    const farewellDay = Number.isInteger(r.farewellDay) && r.farewellDay > 0 ? r.farewellDay : null;
    const farewellStep = Number.isInteger(r.farewellStep) && [1, 3].includes(r.farewellStep) ? r.farewellStep : 0;

    const needs = {};
    for (const k of PET_NEED_KEYS) needs[k] = Math.round(num(r.needs?.[k], 76, 0, 100) * 10) / 10;

    const traits = {};
    for (let ti = 0; ti < PET_TRAIT_KEYS.length; ti++) {
      const k = PET_TRAIT_KEYS[ti];
      traits[k] = Math.floor(num(r.traits?.[k], 3, 1, 5));
    }

    const tricks = {};
    for (const k of PET_TRICK_KEYS) tricks[k] = Math.floor(num(r.tricks?.[k], 0, 0, 5));

    const bonds = {};
    if (r.bonds && typeof r.bonds === 'object') {
      for (const [pidKey, val] of Object.entries(r.bonds)) {
        const pid = Number(pidKey);
        if (Number.isInteger(pid) && pid >= 0 && pid < peopleCount && Number.isFinite(val)) {
          bonds[pid] = Math.round(clamp(val, 0, 100));
        }
      }
    }
    for (let pid = 0; pid < peopleCount; pid++) {
      if (bonds[pid] === undefined) bonds[pid] = 25;
    }

    const fl = r.fl === 1 ? 1 : 0;
    const x = num(r.x, gx, 0, cols - 1);
    const y = num(r.y, Math.max(0, gy - 1), 0, rows - 1);
    const dir = Math.floor(num(r.dir, 1, 0, 3));

    out.push({
      id,
      name,
      species,
      breed,
      coat,
      collar,
      ageDays,
      lifespan,
      farewellDay,
      farewellStep,
      needs,
      traits,
      tricks,
      bonds,
      prefersIndoorsOnRain: r.prefersIndoorsOnRain !== undefined ? Boolean(r.prefersIndoorsOnRain) : true,
      coldSensitivity: Math.round(num(r.coldSensitivity, 0.5, 0, 1) * 100) / 100,
      x,
      y,
      fl,
      dir,
    });
  }
  return out;
}

export function serializePets(pets) {
  if (!Array.isArray(pets) || !pets.length) return [];
  return pets.slice(0, 2).map(p => ({
    id: p.id,
    name: p.name,
    species: p.species,
    breed: p.breed,
    coat: p.coat ?? 0,
    collar: p.collar ?? 0,
    ageDays: p.ageDays ?? 0,
    lifespan: p.lifespan,
    ...(p.farewellDay ? { farewellDay: p.farewellDay } : {}),
    ...(p.farewellStep ? { farewellStep: p.farewellStep } : {}),
    needs: { ...p.needs },
    traits: { ...p.traits },
    tricks: { ...p.tricks },
    bonds: { ...(p.bonds || {}) },
    prefersIndoorsOnRain: p.prefersIndoorsOnRain !== false,
    coldSensitivity: p.coldSensitivity ?? 0.5,
    x: Math.round((p.x ?? 0) * 100) / 100,
    y: Math.round((p.y ?? 0) * 100) / 100,
    ...(p.fl === 1 ? { fl: 1 } : {}),
    dir: p.dir ?? 1,
  }));
}

export function reindexPetBonds(pets, removedIdx) {
  if (!Array.isArray(pets) || !pets.length) return;
  for (const pet of pets) {
    const next = {};
    for (const [k, v] of Object.entries(pet.bonds || {})) {
      const id = Number(k);
      if (!Number.isInteger(id) || id === removedIdx) continue;
      next[id > removedIdx ? id - 1 : id] = clamp(Number.isFinite(v) ? v : 25, 0, 100);
    }
    pet.bonds = next;
  }
}

export function lowestPetNeed(data, pet) {
  const cfg = petConfig(data);
  const thr = cfg.balance?.lowThreshold ?? 30;
  let worst = null;
  for (const n of cfg.needs || []) {
    const v = pet?.needs?.[n.id];
    if (Number.isFinite(v) && v < thr && (!worst || v < worst.value)) {
      worst = { id: n.id, icon: n.icon, name: n.name, value: v };
    }
  }
  return worst;
}

// ---- Door, stair & traffic-avoidance helpers ----
export function isDoorOrStairCell(sim, x, y, fl = 0) {
  const ix = Math.round(x), iy = Math.round(y), f = fl === 1 ? 1 : 0;
  const spec = sim.lotSpec();
  if (f === 0 && ix === spec.gate.x && iy === spec.gate.y) return true;
  // Check stair entry (1F) and landing (2F)
  for (const st of sim.stairsList()) {
    const sg = sim.stairGeoOf ? sim.stairGeoOf(st) : null;
    if (sg) {
      if (f === 0 && sg.entry[0] === ix && sg.entry[1] === iy) return true;
      if (f === 1 && sg.landing[0] === ix && sg.landing[1] === iy) return true;
    }
  }
  // Check adjacent door / archway openings
  const openings = f === 1 ? (sim.s.lot?.upper?.openings || {}) : (sim.s.lot?.openings || {});
  for (const [k, kind] of Object.entries(openings)) {
    if (kind !== 'door' && kind !== 'archway') continue;
    const m = /^([hv]):(\d+),(\d+)$/.exec(k);
    if (!m) continue;
    const dir = m[1], ex = +m[2], ey = +m[3];
    if (dir === 'h' && ix === ex && (iy === ey || iy === ey - 1)) return true;
    if (dir === 'v' && iy === ey && (ix === ex || ix === ex - 1)) return true;
  }
  return false;
}

function isOccupiedByPersonOrPet(sim, x, y, fl, ignorePetId = null) {
  const ix = Math.round(x), iy = Math.round(y), f = fl === 1 ? 1 : 0;
  for (const p of sim.s.people || []) {
    if (p.away || (p.fl || 0) !== f) continue;
    if (Math.round(p.x) === ix && Math.round(p.y) === iy) return true;
    if (p.cur?.phase === 'walk' && Array.isArray(p.cur.path)) {
      for (let i = 0; i < Math.min(2, p.cur.path.length); i++) {
        const step = p.cur.path[i];
        if ((step[2] || 0) === f && step[0] === ix && step[1] === iy) return true;
      }
    }
  }
  for (const g of sim.s.guests || []) {
    if ((g.fl || 0) === f && Math.round(g.x) === ix && Math.round(g.y) === iy) return true;
  }
  for (const o of sim.s.pets || []) {
    if (o.id === ignorePetId || (o.fl || 0) !== f) continue;
    if (Math.round(o.x) === ix && Math.round(o.y) === iy) return true;
  }
  return false;
}

export function findSafePetSpot(sim, nearX, nearY, fl = 0, ignorePetId = null) {
  const g = sim.grid;
  const f = fl === 1 ? 1 : 0;
  let best = null;
  for (let y = 0; y < g.rows - 1; y++) {
    for (let x = 0; x < g.cols; x++) {
      if (g.solid[g.k(x, y, f)]) continue;
      if (isDoorOrStairCell(sim, x, y, f)) continue;
      if (isOccupiedByPersonOrPet(sim, x, y, f, ignorePetId)) continue;
      const d = Math.abs(x - nearX) + Math.abs(y - nearY);
      if (!best || d < best.d) best = { x, y, fl: f, d };
    }
  }
  if (best) return best;
  // Fallback: any non-solid cell on floor 0
  for (let y = 0; y < g.rows; y++) {
    for (let x = 0; x < g.cols; x++) {
      if (!g.solid[g.k(x, y, 0)]) return { x, y, fl: 0, d: 0 };
    }
  }
  const gate = sim.lotSpec().gate;
  return { x: gate.x, y: Math.max(0, gate.y - 1), fl: 0, d: 0 };
}

export function unstickPets(sim) {
  for (const pet of sim.s.pets || []) {
    pet.x = Math.round(pet.x); pet.y = Math.round(pet.y); pet.fl = pet.fl === 1 ? 1 : 0; pet.stair = null;
    if (sim.grid.inside(pet.x, pet.y, pet.fl) && !sim.grid.solid[sim.grid.k(pet.x, pet.y, pet.fl)] && !isDoorOrStairCell(sim, pet.x, pet.y, pet.fl)) continue;
    const spot = findSafePetSpot(sim, pet.x, pet.y, pet.fl, pet.id);
    pet.x = spot.x; pet.y = spot.y; pet.fl = spot.fl; pet.cur = null;
  }
}

export function adoptPet(sim, opts = {}) {
  const cfg = petConfig(sim.data);
  const maxPets = cfg.maxPets ?? 2;
  sim.s.pets ??= [];
  if (sim.s.pets.length >= maxPets) return { ok: false, reason: cfg.copy?.adoptFull || 'บ้านนี้มีสัตว์เลี้ยงครบ 2 ตัวแล้ว' };
  const fee = Math.max(0, Math.floor(num(opts.fee, 0, 0, 1e6)));
  if (fee > 0 && sim.s.money < fee) return { ok: false, reason: `เงินไม่พอ (ต้องใช้ ${fee}\u00A0บ.)` };
  if (fee > 0) sim.s.money -= fee;

  const breeds = cfg.breeds || [];
  const chosenBreed = breeds.find(b => b.id === opts.breed)
    || breeds.find(b => b.species === opts.species)
    || breeds[0];
  const species = chosenBreed?.species === 'cat' ? 'cat' : 'dog';
  const breed = chosenBreed?.id || 'thai_ridgeback';
  const coat = Math.floor(num(opts.coat, 0, 0, Math.max(0, (cfg.coats?.length ?? 8) - 1)));
  const collar = Math.floor(num(opts.collar, 0, 0, Math.max(0, (cfg.collars?.length ?? 6) - 1)));
  const defaultNames = cfg.names || ['ข้าวต้ม', 'ถุงทอง', 'มะลิ', 'โกโก้'];
  const usedNames = new Set(sim.s.pets.map(p => p.name));
  const fallbackName = defaultNames.find(n => !usedNames.has(n)) || defaultNames[0];
  const name = typeof opts.name === 'string' && opts.name.trim() ? opts.name.trim().slice(0, 14) : fallbackName;

  let seq = 1;
  while (sim.s.pets.some(p => p.id === `pet_${seq}`)) seq++;
  const id = `pet_${seq}`;

  const anchor = sim.s.people[0] || { x: sim.lotSpec().gate.x, y: sim.lotSpec().gate.y - 2, fl: 0 };
  const spot = findSafePetSpot(sim, Math.round(anchor.x), Math.round(anchor.y), anchor.fl || 0, id);

  const traits = {};
  for (const k of PET_TRAIT_KEYS) {
    traits[k] = Number.isInteger(opts.traits?.[k]) ? clamp(opts.traits[k], 1, 5) : (1 + Math.floor(petRand(sim.s) * 5));
  }
  const bonds = {};
  const initBond = Math.floor(num(opts.initialBond, 30, 0, 100));
  for (const p of sim.s.people) bonds[p.id] = initBond;

  const pet = {
    id,
    name,
    species,
    breed,
    coat,
    collar,
    ageDays: Math.floor(num(opts.ageDays, 0, 0, 999)),
    lifespan: petLifespan(sim.data, `${sim.s.petSeed ?? sim.s.seed}:${id}:${sim.s.day}`),
    farewellDay: null,
    farewellStep: 0,
    starveDays: 0,
    happyMin: 30,
    needs: { hunger: 82, fun: 82, hygiene: 85, bond: 78 },
    traits,
    tricks: { sit: 0, spin: 0, instinct: 0, bond: 0 },
    bonds,
    prefersIndoorsOnRain: true,
    coldSensitivity: 0.5,
    x: spot.x,
    y: spot.y,
    fl: spot.fl,
    dir: 1,
    cur: null,
    stair: null,
    decisionT: 0,
  };

  sim.s.pets.push(pet);
  sim.stat?.('petsAdopted');
  sim.remember?.();
  sim.emit('petAdopted', { petId: pet.id, name: pet.name, species: pet.species, breed: pet.breed, fromStray: Boolean(opts.fromStray) });
  return { ok: true, pet };
}

export function setPetCollar(sim, petId, collar) {
  const pet = (sim.s.pets || []).find(p => p.id === petId);
  if (!pet) return { ok: false, reason: 'ไม่พบสัตว์เลี้ยง' };
  const baseMax = Math.max(0, (petConfig(sim.data).collars?.length ?? 6) - 1);
  const want = Math.floor(Number(collar));
  if (!isCollarUnlocked(want, baseMax, sim.s.petShow)) {
    return { ok: false, reason: 'ยังไม่ได้ปลดล็อกปลอกคอนี้' };
  }
  pet.collar = want;
  sim.emit('petCollar', { petId: pet.id, collar: pet.collar });
  return { ok: true, pet };
}

export function rehomePet(sim, petId, neighborName = '') {
  const list = sim.s.pets || [];
  const idx = list.findIndex(p => p.id === petId);
  if (idx < 0) return { ok: false, reason: 'ไม่พบสัตว์เลี้ยง' };
  const [pet] = list.splice(idx, 1);
  let neighbor = String(neighborName || '').trim();
  if (!neighbor) {
    const visitors = sim.data?.people?.visitors || [];
    const nb = visitors[Math.floor(petRand(sim.s) * Math.max(1, visitors.length))];
    neighbor = nb?.name || 'เพื่อนบ้าน';
  }
  sim.emit('petRehomed', { petId: pet.id, name: pet.name, neighbor });
  return { ok: true, name: pet.name, neighbor };
}

// ---- Autonomous AI Step ----
function pickPetTarget(sim, pet, urgentStepAside = false) {
  const g = sim.grid;
  const px = Math.round(pet.x), py = Math.round(pet.y), pfl = pet.fl === 1 ? 1 : 0;
  const flood = g.flood(px, py, pfl);
  const candidates = [];
  const kb = pet.kennelBounds;
  const floorsToScan = kb ? [0] : (sim.hasUpperFloor() && sim.stairsList().length ? [0, 1] : [0]);

  for (const fl of floorsToScan) {
    const yStart = kb ? kb.y0 : 0;
    const yEnd = kb ? kb.y1 + 1 : g.rows - (fl === 0 ? 1 : 0);
    const xStart = kb ? kb.x0 : 0;
    const xEnd = kb ? kb.x1 + 1 : g.cols;
    for (let y = yStart; y < yEnd; y++) {
      for (let x = xStart; x < xEnd; x++) {
        if (x === px && y === py && fl === pfl) continue;
        const d = flood.dist[g.k(x, y, fl)];
        if (d <= 0) continue;
        if (urgentStepAside && fl !== pfl) continue;
        if (isDoorOrStairCell(sim, x, y, fl)) continue;
        if (isOccupiedByPersonOrPet(sim, x, y, fl, pet.id)) continue;
        candidates.push({ x, y, fl, d });
      }
    }
  }
  if (!candidates.length) return null;

  if (urgentStepAside) {
    candidates.sort((a, b) => a.d - b.d);
    const pick = candidates[0];
    return { ...pick, path: g.path(flood, pick.x, pick.y, pick.fl) };
  }

  // Prefer staying within a cozy walk distance, or occasionally visiting near a resident / another floor
  const homePeople = (sim.s.people || []).filter(p => !p.away);
  let pick = null;
  if (homePeople.length && petRand(sim.s) < 0.35) {
    const owner = homePeople[Math.floor(petRand(sim.s) * homePeople.length)];
    const nearOwner = candidates.filter(c => c.fl === (owner.fl || 0) && Math.abs(c.x - owner.x) + Math.abs(c.y - owner.y) <= 2);
    if (nearOwner.length) pick = nearOwner[Math.floor(petRand(sim.s) * nearOwner.length)];
  }
  if (!pick) {
    const nearby = candidates.filter(c => c.d <= 8);
    const pool = nearby.length && petRand(sim.s) < 0.75 ? nearby : candidates;
    pick = pool[Math.floor(petRand(sim.s) * pool.length)];
  }
  const path = g.path(flood, pick.x, pick.y, pick.fl);
  return path.length ? { ...pick, path } : null;
}

export function stepPets(sim, dt) {
  const pets = sim.s.pets;
  if (!Array.isArray(pets) || !pets.length) return; // strict zero-overhead & RNG parity when pets: []

  const cfg = petConfig(sim.data);
  const bal = cfg.balance || {};
  const decay = bal.decayPerHour || { hunger: 1.1, fun: 1.2, hygiene: 0.75, bond: 0.65 };
  const decisionMin = bal.decisionMin ?? 2.5;
  const selfCareAt = bal.selfCareAt ?? 22;
  const selfCareGain = bal.selfCareGain ?? 26;

  for (const pet of pets) {
    // 1. Gentle need decay (never touches human needs or money; kennel shop pets stay fresh)
    const hr = dt / 60;
    if (pet.happyMin > 0) pet.happyMin = Math.max(0, pet.happyMin - dt);
    if (!pet.kennel) {
      for (const k of PET_NEED_KEYS) {
        pet.needs[k] = clamp((pet.needs[k] ?? 75) - (decay[k] ?? 0.9) * hr, 0, 100);
      }
    }

    // 2. Movement along path (including 1F <-> 2F stairs)
    if (pet.cur?.phase === 'walk' && Array.isArray(pet.cur.path)) {
      const stage = petStage(sim.data, pet);
      const speedMul = stage === 'senior' ? (bal.seniorWalkMul ?? 0.68) : stage === 'baby' ? (bal.babyWalkMul ?? 0.9) : 1;
      let left = (bal.walk ?? 0.085) * speedMul * dt;

      while (left > 0 && pet.cur.path.length) {
        const [x, y, nfl = 0] = pet.cur.path[0];
        const curFl = pet.fl || 0;

        if (nfl !== curFl) {
          if (!pet.stair) {
            const st = sim.stairsList().find(s => {
              const sg = sim.stairGeoOf ? sim.stairGeoOf(s) : null;
              if (!sg) return false;
              return (curFl === 0 && sg.entry[0] === Math.round(pet.x) && sg.entry[1] === Math.round(pet.y) && sg.landing[0] === x && sg.landing[1] === y)
                || (curFl === 1 && sg.landing[0] === Math.round(pet.x) && sg.landing[1] === Math.round(pet.y) && sg.entry[0] === x && sg.entry[1] === y);
            });
            const sg = st && sim.stairGeoOf ? sim.stairGeoOf(st) : null;
            pet.stair = { id: st?.id || 0, up: nfl > curFl, dist: 0, total: 3, from: [pet.x, pet.y], to: [x, y], foot: sg?.foot || [pet.x, pet.y], head: sg?.head || [x, y] };
            pet.dir = sg ? (nfl > curFl ? sg.climbDir : sg.downDir) : pet.dir;
          }
          const need = pet.stair.total - pet.stair.dist;
          if (need <= left) {
            pet.x = x; pet.y = y; pet.fl = nfl; pet.stair = null;
            left -= need; pet.cur.path.shift();
          } else {
            pet.stair.dist += left;
            const prog = pet.stair.dist / pet.stair.total;
            pet.x = pet.stair.from[0] + (pet.stair.to[0] - pet.stair.from[0]) * prog;
            pet.y = pet.stair.from[1] + (pet.stair.to[1] - pet.stair.from[1]) * prog;
            left = 0;
          }
          continue;
        }

        const dx = x - pet.x, dy = y - pet.y, d = Math.abs(dx) + Math.abs(dy);
        if (d > 1e-6) pet.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : (dy > 0 ? 1 : 3);
        if (d <= left) {
          pet.x = x; pet.y = y; left -= d; pet.cur.path.shift();
        } else {
          pet.x += Math.sign(dx) * Math.min(Math.abs(dx), left);
          pet.y += Math.sign(dy) * Math.min(Math.abs(dy), left);
          left = 0;
        }
        if (pet.kennelBounds) {
          const kb = pet.kennelBounds;
          pet.x = clamp(pet.x, kb.x0, kb.x1);
          pet.y = clamp(pet.y, kb.y0, kb.y1);
        }
      }

      if (!pet.cur.path.length) {
        pet.cur = null;
        pet.decisionT = 0;
      }
      continue;
    }
    if (pet.kennelBounds) {
      const kb = pet.kennelBounds;
      pet.x = clamp(pet.x, kb.x0, kb.x1);
      pet.y = clamp(pet.y, kb.y0, kb.y1);
    }

    // 3. Yield immediately if standing on a door/stair cell or in a person's path
    const onBadCell = isDoorOrStairCell(sim, pet.x, pet.y, pet.fl || 0) || isOccupiedByPersonOrPet(sim, pet.x, pet.y, pet.fl || 0, pet.id);
    if (onBadCell) {
      const aside = pickPetTarget(sim, pet, true);
      if (aside) {
        pet.cur = { phase: 'walk', path: aside.path, mode: 'yield' };
        pet.decisionT = 0;
        continue;
      }
    }

    // 4. Periodic lightweight AI decision (every ~1.5-2.5 sim min)
    pet.decisionT = (pet.decisionT || 0) + dt;
    if (pet.decisionT < decisionMin) continue;
    pet.decisionT = 0;

    // 4z. In Paw Park, pets greet & sniff each other when nearby
    if (sim.s._communityLot === 'paw_park' && !pet.kennel) {
      const peer = pets.find(o => o.id !== pet.id && Math.abs(o.x - pet.x) + Math.abs(o.y - pet.y) <= 2.2);
      if (peer && petRand(sim.s) < 0.35) {
        pet.happyMin = Math.max(pet.happyMin || 0, 26);
        pet.needs.fun = clamp((pet.needs.fun ?? 50) + 4, 0, 100);
        pet.needs.bond = clamp((pet.needs.bond ?? 50) + 2, 0, 100);
        peer.happyMin = Math.max(peer.happyMin || 0, 26);
      }
    }

    // 4a. Use pet furniture when available (food bowls, litter box, scratcher, toys, beds)
    const objs = sim.s.objects || [];
    const items = sim.data?.catalog?.items || {};
    if ((pet.needs.hunger ?? 100) < 55) {
      const bowl = objs.find(o => {
        const it = items[o.type];
        return (it?.petRole === 'food' || it?.parkWater) && (it.petAuto || (o.petFood ?? 100) > 10);
      });
      if (bowl) {
        const it = items[bowl.type];
        pet.needs.hunger = clamp(pet.needs.hunger + Math.round(34 * (it?.petMult || 1)), 0, 100);
        pet.happyMin = Math.max(pet.happyMin || 0, 28);
        if (!it?.petAuto) bowl.petFood = Math.max(0, (bowl.petFood ?? 100) - 25);
        sim.emit('petEat', { petId: pet.id, name: pet.name, species: pet.species });
        continue;
      }
    }
    if (pet.species === 'cat' && (pet.needs.hygiene ?? 100) < 62) {
      const litter = objs.find(o => items[o.type]?.petRole === 'litter' && !o.dirty);
      if (litter) {
        const it = items[litter.type];
        pet.needs.hygiene = clamp(pet.needs.hygiene + Math.round(28 * (it?.petMult || 1)), 0, 100);
        litter.litterUse = (litter.litterUse || 0) + 1;
        if (litter.litterUse >= (litter.type === 'pet_litter_dome' ? 5 : 3)) litter.dirty = true;
        continue;
      }
    }
    if ((pet.needs.fun ?? 100) < 48) {
      const scratch = pet.species === 'cat' && objs.find(o => items[o.type]?.petRole === 'scratch');
      const toy = objs.find(o => items[o.type]?.petRole === 'toy');
      const targetObj = scratch || toy;
      if (targetObj) {
        const it = items[targetObj.type];
        pet.needs.fun = clamp(pet.needs.fun + Math.round(24 * (it?.petMult || 1)), 0, 100);
        pet.happyMin = Math.max(pet.happyMin || 0, 25);
        sim.emit('petPlay', { petId: pet.id, name: pet.name, species: pet.species });
        continue;
      }
      // Mischief if severely bored without toys/scratcher
      if (pet.species === 'cat' && (pet.needs.fun ?? 100) < 25 && petRand(sim.s) < 0.25) {
        const sofa = objs.find(o => (o.type === 'sofa' || o.type === 'sofa_3' || o.type === 'sofa_deluxe') && !o.dirty);
        if (sofa) {
          sofa.dirty = true;
          pet.needs.fun = clamp(pet.needs.fun + 16, 0, 100);
          sim.emit('petMischief', { petId: pet.id, name: pet.name, species: 'cat', kind: 'scratch_sofa' });
          continue;
        }
      }
      if (pet.species === 'dog' && (pet.needs.fun ?? 100) < 20 && petRand(sim.s) < 0.25) {
        const plotOrChair = objs.find(o => (o.type === 'plot' || o.type === 'chair' || o.type === 'chair_dining') && !o.dirty);
        if (plotOrChair) {
          plotOrChair.dirty = true;
          pet.needs.fun = clamp(pet.needs.fun + 16, 0, 100);
          sim.emit('petMischief', { petId: pet.id, name: pet.name, species: 'dog', kind: plotOrChair.type === 'plot' ? 'dig_garden' : 'chew_chair' });
          continue;
        }
      }
    }
    // Cat naps next to a resting person on bed/sofa -> boosts person's mood ("ใจฟู")
    if (pet.species === 'cat' && petRand(sim.s) < 0.14) {
      const resting = (sim.s.people || []).find(p => !p.away && (p.fl || 0) === (pet.fl || 0) && (p.pose === 'lie' || p.pose === 'sit' || p.pose === 'doze'));
      if (resting) {
        resting.needs.fun = clamp((resting.needs.fun ?? 50) + 4, 0, 100);
        pet.needs.bond = clamp((pet.needs.bond ?? 50) + 6, 0, 100);
        pet.happyMin = Math.max(pet.happyMin || 0, 22);
        sim.emit('petPurr', { petId: pet.id, name: pet.name, personId: resting.id });
        continue;
      }
    }

    // Gentle self-care fallback in Cozy mode (or non-hunger in Classic so Classic neglect rescue can trigger)
    const lowKey = PET_NEED_KEYS.find(k => (pet.needs[k] ?? 100) <= selfCareAt && (sim.s.cozyMode || k !== 'hunger'));
    if (lowKey && petRand(sim.s) < 0.35) {
      pet.needs[lowKey] = clamp(pet.needs[lowKey] + selfCareGain, 0, 100);
      continue;
    }

    if (petRand(sim.s) < 0.55) {
      const dest = pickPetTarget(sim, pet, false);
      if (dest) pet.cur = { phase: 'walk', path: dest.path, mode: 'wander' };
    }
  }
}

// ---- Daily aging & peaceful lifespan ----
export function clearPetFarewells(sim) {
  for (const pet of sim.s.pets || []) {
    pet.farewellDay = null;
    pet.farewellStep = 0;
  }
}

export function newDayPets(sim) {
  const pets = sim.s.pets;
  if (!Array.isArray(pets) || !pets.length) return; // strict zero-overhead when pets: []

  const cfg = petConfig(sim.data);
  const noticeDays = cfg.lifespan?.noticeDays ?? 3;
  const allowPassing = !sim.s.cozyMode && sim.s.oldAge !== false;

  for (let i = pets.length - 1; i >= 0; i--) {
    const pet = pets[i];
    pet.ageDays = (pet.ageDays || 0) + 1;

    // Classic mode neglect rescue (NO Grim Reaper: Animal Rescue Center takes pet safely)
    if (!sim.s.cozyMode) {
      if ((pet.needs?.hunger ?? 100) <= 5) pet.starveDays = (pet.starveDays || 0) + 1;
      else pet.starveDays = 0;
      if (pet.starveDays >= 2) {
        pets.splice(i, 1);
        sim.emit('petRescued', { petId: pet.id, name: pet.name, species: pet.species, day: sim.s.day });
        continue;
      }
    } else {
      pet.starveDays = 0;
    }

    // Species daily perks (dog newspaper / cat mouse-hunt gift)
    if (pet.species === 'dog' && (pet.needs?.hunger ?? 50) > 25) {
      for (const p of sim.s.people || []) if (!p.away) p.needs.fun = clamp((p.needs.fun ?? 50) + 3, 0, 100);
      sim.emit('petNewspaper', { petId: pet.id, name: pet.name });
    } else if (pet.species === 'cat' && (pet.needs?.hunger ?? 50) > 25) {
      const huntChance = 0.35 + (pet.tricks?.instinct || 0) * 0.1;
      if (petRand(sim.s) < huntChance) {
        const cash = 15 + Math.floor(petRand(sim.s) * 31);
        const giftKind = petRand(sim.s) < 0.65 ? 'coins' : 'seeds';
        if (giftKind === 'coins') sim.s.money += cash;
        sim.stat?.('petHero');
        sim.remember?.();
        sim.emit('petCatGift', { petId: pet.id, name: pet.name, giftKind, cash: giftKind === 'coins' ? cash : 0 });
      }
    }

    if (!allowPassing) {
      pet.farewellDay = null;
      pet.farewellStep = 0;
      continue;
    }

    const life = pet.lifespan ?? petLifespan(sim.data, `${sim.s.petSeed ?? sim.s.seed}:${pet.id}`);
    pet.lifespan = life;

    if (!pet.farewellDay && pet.ageDays >= life - noticeDays) {
      const remain = Math.max(1, life - pet.ageDays);
      pet.farewellDay = sim.s.day + remain;
    }

    if (!pet.farewellDay) continue;
    const daysLeft = Math.min(pet.farewellDay - sim.s.day, Math.max(0, life - pet.ageDays));

    if (daysLeft <= 0) {
      pets.splice(i, 1);
      sim.s.memorials ??= [];
      if (sim.s.memorials.length < 20) {
        sim.s.memorials.push({ name: pet.name.slice(0, 14), day: sim.s.day, cause: 'age' });
      }
      const farewellId = sim.data?.pets?.copy?.farewellMemory?.id || 'pet_farewell';
      sim.s.memories ??= {};
      if (!sim.s.memories[farewellId]) sim.s.memories[farewellId] = sim.s.day;
      sim.emit('petPassedAway', { petId: pet.id, name: pet.name, species: pet.species, ageDays: pet.ageDays, day: sim.s.day });
    } else if (daysLeft <= 1 && pet.farewellStep !== 1) {
      pet.farewellStep = 1;
      sim.emit('petFarewellSoon', { petId: pet.id, name: pet.name, daysLeft: 1 });
    } else if (daysLeft <= 3 && !pet.farewellStep) {
      pet.farewellStep = 3;
      sim.emit('petFarewellSoon', { petId: pet.id, name: pet.name, daysLeft: 3 });
    }
  }
}


// ---- Phase 2 & 3: Direct Pet Interactions, Cooldowns, Pause Guard & Ordered Action Menu ----
const PET_COOLDOWN_MIN = { pet: 20, play: 25, train: 30 };
const STRAY_GREET_COOLDOWN_MIN = 25;
const absMin = s => (Number.isFinite(s?._communityClock) ? s._communityClock : (((s?.day || 1) - 1) * 1440 + (s?.min || 0)));

export function petActionsFor(sim, pet, person, opts = {}) {
  if (!pet) return [];
  const cfg = petConfig(sim.data);
  const items = sim.data?.catalog?.items || {};
  const hasTub = (sim.s.objects || []).some(o => items[o.type]?.petRole === 'tub' || ['bathtub', 'bathtub_deluxe', 'shower', 'shower_deluxe', 'sink'].includes(o.type));
  const dirty = (pet.needs?.hygiene ?? 100) < 65;
  const maxBond = Math.max(0, ...Object.values(pet.bonds || {}));
  const trainable = (cfg.tricks || []).filter(tr => (pet.tricks?.[tr.id] ?? 0) < (tr.maxLevel || 5) && (!tr.bondReq || maxBond >= tr.bondReq));
  const treatCost = 10;
  const canTreat = sim.s.money >= treatCost;
  const away = Boolean(person?.away);
  const paused = Boolean(opts.paused);
  const now = absMin(sim.s);
  const cdLeft = k => Math.max(0, Math.ceil((pet.cd?.[k] || 0) - now));
  const cdPet = cdLeft('pet');
  const cdPlay = cdLeft('play');
  const cdTrain = cdLeft('train');

  const list = [
    { id: 'pet', name: 'ลูบหัว', icon: 'petHeart', sub: '+ผูกพัน +สนุก', available: !away && !paused && cdPet === 0, reason: away ? 'คนไม่อยู่บ้าน' : paused ? 'กดเล่นต่อก่อน' : `พักอีก ${cdPet} นาที`, priority: (pet.needs?.bond ?? 100) < 40 ? 90 : 50 },
    { id: 'treat', name: `ให้ขนม (${treatCost}\u00A0บ.)`, icon: 'petFood', sub: '+อิ่มท้อง +ผูกพัน', available: !away && canTreat, reason: away ? 'คนไม่อยู่บ้าน' : `เงินไม่พอ (${treatCost}\u00A0บ.)`, priority: (pet.needs?.hunger ?? 100) < 45 ? 95 : 45 },
    { id: 'play', name: 'เล่นด้วย', icon: 'petBall', sub: '+สนุก +ผูกพัน', available: !away && !paused && cdPlay === 0, reason: away ? 'คนไม่อยู่บ้าน' : paused ? 'กดเล่นต่อก่อน' : `พักอีก ${cdPlay} นาที`, priority: (pet.needs?.fun ?? 100) < 45 ? 88 : 40 },
    { id: 'bathe', name: 'อุ้มอาบน้ำ', icon: 'petBath', sub: dirty ? 'ตัวเริ่มเลอะแล้ว' : 'ให้หอมสดชื่น', available: !away && hasTub, reason: away ? 'คนไม่อยู่บ้าน' : 'ต้องมีอ่างอาบน้ำหรืออ่างล้างมือ', priority: dirty ? 96 : 20 },
    { id: 'train', name: 'ฝึกทริก', icon: 'star', sub: cdTrain > 0 ? `พักอีก ${cdTrain} นาที` : trainable.length ? `ฝึกต่อได้ ${trainable.length} ท่า` : 'ฝึกครบทุกท่าแล้ว', available: !away && trainable.length > 0, reason: away ? 'คนไม่อยู่บ้าน' : 'ฝึกครบทุกท่าแล้ว', priority: 30 },
  ];
  const prem = Math.floor(num(sim.s.petShow?.premiumTreats, 0, 0, MAX_PREMIUM_TREATS));
  if (prem > 0) {
    list.push({
      id: 'premium_treat',
      name: `คุกกี้อุ้งเท้า (${prem})`,
      icon: 'petFood',
      sub: 'ผูกพัน ×2 · อิ่มแรง',
      available: !away,
      reason: 'คนไม่อยู่บ้าน',
      priority: 97,
    });
  }
  // Sort available actions first, then by urgency priority descending (matches guest menu UX)
  list.sort((a, b) => (Number(b.available) - Number(a.available)) || (b.priority - a.priority));
  return list;
}

export function interactPet(sim, personId, petId, kind, opt = {}) {
  const pet = (sim.s.pets || []).find(p => p.id === petId);
  const person = (sim.s.people || []).find(p => p.id === personId) || sim.s.people?.[0];
  if (!pet) return { ok: false, reason: 'ไม่พบสัตว์เลี้ยง' };
  if (!person || person.away) return { ok: false, reason: 'สมาชิกคนนี้ไม่อยู่บ้าน' };

  const cdDur = PET_COOLDOWN_MIN[kind] || 0;
  if (cdDur > 0) {
    if (opt.paused) return { ok: false, reason: 'กดเล่นต่อก่อนค่อยดูแลน้องนะ (หยุดเวลาอยู่)' };
    const now = absMin(sim.s);
    const until = pet.cd?.[kind] || 0;
    if (now < until) return { ok: false, reason: `รออีก ${Math.ceil(until - now)} นาทีในเกมก่อนนะ` };
  }

  const cfg = petConfig(sim.data);
  const items = sim.data?.catalog?.items || {};
  pet.bonds ??= {};
  const pid = person.id;

  if (kind === 'pet') {
    pet.cd ??= {}; pet.cd.pet = absMin(sim.s) + PET_COOLDOWN_MIN.pet;
    pet.needs.bond = clamp((pet.needs.bond ?? 50) + 14, 0, 100);
    pet.needs.fun = clamp((pet.needs.fun ?? 50) + 8, 0, 100);
    pet.bonds[pid] = clamp((pet.bonds[pid] ?? 30) + 6, 0, 100);
    person.needs.social = clamp((person.needs.social ?? 50) + 6, 0, 100);
    person.needs.fun = clamp((person.needs.fun ?? 50) + 4, 0, 100);
    pet.happyMin = 40;
    sim.emit(pet.species === 'cat' ? 'petPurr' : 'petBark', { petId: pet.id, name: pet.name, personId: pid });
    return { ok: true, pet, msg: `${person.name} ลูบหัว${pet.name}อย่างเอ็นดู` };
  }

  if (kind === 'premium_treat') {
    sim.s.petShow ??= defaultPetShow();
    const prem = Math.floor(num(sim.s.petShow.premiumTreats, 0, 0, MAX_PREMIUM_TREATS));
    if (prem <= 0) return { ok: false, reason: 'ไม่มีคุกกี้อุ้งเท้าแล้ว ซื้อเพิ่มได้ที่ร้านสี่ขาบ้านกระดาษ' };
    sim.s.petShow.premiumTreats = prem - 1;
    pet.needs.hunger = clamp((pet.needs.hunger ?? 50) + 45, 0, 100);
    pet.needs.fun = clamp((pet.needs.fun ?? 50) + 18, 0, 100);
    pet.needs.bond = clamp((pet.needs.bond ?? 50) + 16, 0, 100);
    pet.bonds[pid] = clamp((pet.bonds[pid] ?? 30) + 10, 0, 100);
    pet.happyMin = 60;
    sim.emit('petEat', { petId: pet.id, name: pet.name, species: pet.species, personId: pid, premium: true });
    return { ok: true, pet, remaining: sim.s.petShow.premiumTreats, msg: `${person.name} ให้คุกกี้อุ้งเท้า${pet.name}! ผูกพันพุ่ง ×2 (เหลือ ${sim.s.petShow.premiumTreats} ชิ้น)` };
  }

  if (kind === 'treat') {
    const cost = 10;
    if (sim.s.money < cost) return { ok: false, reason: `เงินไม่พอ (ต้องใช้ ${cost}\u00A0บ.)` };
    sim.s.money -= cost;
    pet.needs.hunger = clamp((pet.needs.hunger ?? 50) + 30, 0, 100);
    pet.needs.bond = clamp((pet.needs.bond ?? 50) + 8, 0, 100);
    pet.bonds[pid] = clamp((pet.bonds[pid] ?? 30) + 5, 0, 100);
    pet.happyMin = 42;
    sim.emit('petEat', { petId: pet.id, name: pet.name, species: pet.species, personId: pid });
    return { ok: true, pet, msg: `${person.name} ให้ขนม${pet.name} (−${cost}\u00A0บ.)` };
  }

  if (kind === 'play') {
    pet.cd ??= {}; pet.cd.play = absMin(sim.s) + PET_COOLDOWN_MIN.play;
    const hasToy = (sim.s.objects || []).some(o => items[o.type]?.petRole === 'toy');
    pet.needs.fun = clamp((pet.needs.fun ?? 50) + (hasToy ? 36 : 26), 0, 100);
    pet.needs.bond = clamp((pet.needs.bond ?? 50) + 10, 0, 100);
    pet.bonds[pid] = clamp((pet.bonds[pid] ?? 30) + 7, 0, 100);
    person.needs.fun = clamp((person.needs.fun ?? 50) + 10, 0, 100);
    person.needs.social = clamp((person.needs.social ?? 50) + 5, 0, 100);
    pet.happyMin = 45;
    sim.emit('petPlay', { petId: pet.id, name: pet.name, species: pet.species, personId: pid });
    return { ok: true, pet, msg: `${person.name} เล่นกับ${pet.name}อย่างสนุกสนาน` };
  }

  if (kind === 'bathe') {
    const hasPetTub = (sim.s.objects || []).some(o => items[o.type]?.petRole === 'tub');
    const hasAnyTub = hasPetTub || (sim.s.objects || []).some(o => ['bathtub', 'bathtub_deluxe', 'shower', 'shower_deluxe', 'sink'].includes(o.type));
    if (!hasAnyTub) return { ok: false, reason: 'ต้องมีอ่างอาบน้ำสี่ขาหรืออ่างล้างมือในบ้านก่อน' };
    pet.needs.hygiene = 100;
    pet.needs.bond = clamp((pet.needs.bond ?? 50) + (hasPetTub ? 8 : 5), 0, 100);
    pet.bonds[pid] = clamp((pet.bonds[pid] ?? 30) + (hasPetTub ? 6 : 4), 0, 100);
    pet.happyMin = 36;
    sim.emit('petBathe', { petId: pet.id, name: pet.name, species: pet.species, personId: pid });
    return { ok: true, pet, msg: `${person.name} อุ้ม${pet.name}อาบน้ำจนหอมสะอาด` };
  }

  if (kind === 'train') {
    const tricks = cfg.tricks || [];
    const maxBond = Math.max(0, ...Object.values(pet.bonds || {}));
    const tr = tricks.find(t => t.id === opt.trickId)
      || tricks.find(t => (pet.tricks?.[t.id] ?? 0) < (t.maxLevel || 5) && (!t.bondReq || maxBond >= t.bondReq));
    if (!tr) return { ok: false, reason: 'ฝึกครบทุกท่าที่ปลดล็อกแล้ว' };
    if (tr.bondReq && maxBond < tr.bondReq) return { ok: false, reason: `ต้องผูกพัน ${tr.bondReq}+ ก่อนฝึกท่านี้` };
    const lv = pet.tricks?.[tr.id] ?? 0;
    if (lv >= (tr.maxLevel || 5)) return { ok: false, reason: 'ฝึกท่านี้เต็มเลเวลแล้ว' };
    const inPark = sim.s._communityLot === 'paw_park';
    const maxLv = tr.maxLevel || 5;
    const bonusLv = inPark && lv + 1 < maxLv && petRand(sim.s) < 0.25 ? 1 : 0;
    const nextLv = Math.min(maxLv, lv + 1 + bonusLv);
    pet.cd ??= {}; pet.cd.train = absMin(sim.s) + (inPark ? Math.round(PET_COOLDOWN_MIN.train * 0.75) : PET_COOLDOWN_MIN.train);
    pet.tricks ??= { sit: 0, spin: 0, instinct: 0, bond: 0 };
    pet.tricks[tr.id] = nextLv;
    pet.needs.fun = clamp((pet.needs.fun ?? 50) + (inPark ? 13 : 10), 0, 100);
    pet.needs.bond = clamp((pet.needs.bond ?? 50) + (inPark ? 10 : 8), 0, 100);
    pet.bonds[pid] = clamp((pet.bonds[pid] ?? 30) + (inPark ? 8 : 6), 0, 100);
    pet.happyMin = inPark ? 50 : 40;
    const label = pet.species === 'cat' ? (tr.cat || tr.dog) : tr.dog;
    sim.emit('petTrain', { petId: pet.id, name: pet.name, species: pet.species, trickId: tr.id, level: nextLv, label, parkBonus: inPark });
    return { ok: true, pet, trickId: tr.id, level: nextLv, parkBonus: inPark, msg: `${pet.name} ฝึกท่า "${label}" ขึ้น Lv.${nextLv}!${inPark ? ' (โบนัสสวนอุ้งเท้า +25%)' : ''}` };
  }

  return { ok: false, reason: 'ไม่พบคำสั่ง' };
}

// ---- Phase 2: Dog Guard vs Burglar ----
export function checkDogGuard(sim) {
  const dogs = (sim.s.pets || []).filter(p => p.species === 'dog');
  if (!dogs.length) return { chased: false };
  const best = dogs.reduce((a, b) => ((b.tricks?.instinct || 0) > (a.tricks?.instinct || 0) ? b : a), dogs[0]);
  // Bark wakes sleeping people in the house
  for (const p of sim.s.people || []) {
    if (!p.away && p.cur?.action === 'sleep') { p.cur = null; p.pose = 'stand'; }
  }
  sim.emit('petBarkWarn', { petId: best.id, name: best.name });
  const hasGuardSign = (sim.s.objects || []).some(o => sim.data?.catalog?.items?.[o.type]?.petRole === 'guard');
  const chance = Math.min(0.95, 0.35 + (best.tricks?.instinct || 0) * 0.12 + (hasGuardSign ? 0.15 : 0));
  if (petRand(sim.s) < chance) {
    sim.stat?.('petHero');
    sim.remember?.();
    sim.emit('burglarChasedByDog', { petId: best.id, name: best.name, level: best.tricks?.instinct || 0 });
    return { chased: true, dog: best };
  }
  return { chased: false, dog: best };
}

// ---- Phase 2: Stray Walk-by (Channel 2 Adoption — pure hash spawn so pets: [] keeps 100% seed/petSeed parity) ----
function strayHash(seed, day, salt = 0) {
  let h = (2166136261 ^ ((seed >>> 0) + day * 374761393 + salt * 668265263)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 3266489917) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function sanitizeStray(data, raw, spec) {
  if (!raw || typeof raw !== 'object') return null;
  const cfg = petConfig(data);
  const breeds = cfg.breeds || [];
  const bDef = breeds.find(b => b.id === raw.breed) || breeds[0];
  const cols = spec?.cols ?? 11, rows = spec?.rows ?? 10;
  return {
    id: String(raw.id || 'stray_1').slice(0, 20),
    name: String(raw.name || 'น้องจร').slice(0, 14),
    species: bDef?.species === 'cat' ? 'cat' : 'dog',
    breed: bDef?.id || 'thai_ridgeback',
    coat: Math.floor(num(raw.coat, 0, 0, Math.max(0, (cfg.coats?.length ?? 8) - 1))),
    x: num(raw.x, Math.floor(cols / 2), 0, cols - 1),
    y: num(raw.y, rows - 1, 0, rows - 1),
    dir: Math.floor(num(raw.dir, 0, 0, 3)),
    bond: Math.floor(num(raw.bond, 0, 0, 100)),
    greeted: Boolean(raw.greeted),
    leaveAt: Math.floor(num(raw.leaveAt, 1080, 0, 1440)),
    day: Math.floor(num(raw.day, 1, 1, 1e6)),
  };
}

export function serializeStray(stray) {
  if (!stray) return null;
  return {
    id: stray.id,
    name: stray.name,
    species: stray.species,
    breed: stray.breed,
    coat: stray.coat,
    x: +Number(stray.x || 0).toFixed(2),
    y: +Number(stray.y || 0).toFixed(2),
    dir: stray.dir ?? 0,
    bond: Math.round(stray.bond ?? 0),
    greeted: Boolean(stray.greeted),
    leaveAt: Math.round(stray.leaveAt ?? 1080),
    day: stray.day ?? 1,
  };
}

export function spawnStray(sim, opts = {}) {
  const cfg = petConfig(sim.data);
  const maxPets = cfg.maxPets ?? 2;
  if ((sim.s.pets || []).length >= maxPets) return null;
  const breeds = cfg.breeds || [];
  const h1 = strayHash(sim.s.seed || 7, sim.s.day || 1, 11);
  const h2 = strayHash(sim.s.seed || 7, sim.s.day || 1, 23);
  const h3 = strayHash(sim.s.seed || 7, sim.s.day || 1, 37);
  const bDef = breeds.find(b => b.id === opts.breed) || breeds[Math.floor(h1 * breeds.length)] || breeds[0];
  const names = cfg.names || ['ข้าวต้ม', 'ถุงทอง', 'มะลิ', 'โกโก้'];
  const used = new Set((sim.s.pets || []).map(p => p.name));
  const pickName = opts.name || names[Math.floor(h3 * names.length)] || 'เจ้าตูบ';
  const name = used.has(pickName) ? (names.find(n => !used.has(n)) || 'น้องจร') : pickName;
  const spec = sim.lotSpec();
  const stray = {
    id: `stray_${sim.s.day}`,
    name,
    species: bDef?.species === 'cat' ? 'cat' : 'dog',
    breed: bDef?.id || 'thai_ridgeback',
    coat: Number.isInteger(opts.coat) ? opts.coat : Math.floor(h2 * (cfg.coats?.length ?? 8)),
    x: 1,
    y: spec.rows - 1,
    dir: 0,
    bond: Math.floor(num(opts.bond, 0, 0, 100)),
    greeted: false,
    leaveAt: Math.min(1320, (sim.s.min || 600) + 210),
    day: sim.s.day,
  };
  sim.s.stray = stray;
  sim.emit('strayArrive', { name: stray.name, species: stray.species, breed: stray.breed });
  return stray;
}

export function stepStray(sim, dt) {
  const s = sim.s;
  const cfg = petConfig(sim.data);
  const maxPets = cfg.maxPets ?? 2;
  if (s.stray) {
    const st = s.stray;
    if (!s._communityLot && ((s.pets || []).length >= maxPets || s.day !== st.day || s.min >= st.leaveAt)) {
      s.stray = null;
      return;
    }
    // Gentle stroll along front sidewalk (or park lawn)
    const cols = sim.lotSpec().cols;
    const speed = 0.045 * dt;
    if (st.dir === 0) {
      st.x += speed;
      if (st.x >= cols - 2) { st.x = cols - 2; st.dir = 2; }
    } else {
      st.x -= speed;
      if (st.x <= 1) { st.x = 1; st.dir = 0; }
    }
    return;
  }
  // Auto-spawn a stray walk-by every ~2-3 days during daytime (pure hash: never touches sim.s.seed or sim.s.petSeed!)
  if ((s.pets || []).length >= maxPets) return;
  if (s.strayDay === s.day) return;
  if (s.min < 540 || s.min > 1020) return;
  if (strayHash(s.seed || 7, s.day || 1, 5) < 0.42) {
    s.strayDay = s.day;
    spawnStray(sim);
  } else {
    s.strayDay = s.day;
  }
}

export function interactStray(sim, personId, kind, opt = {}) {
  const st = sim.s.stray;
  if (!st) return { ok: false, reason: 'ไม่มีสัตว์จรอยู่หน้าบ้านแล้ว' };
  const person = (sim.s.people || []).find(p => p.id === personId) || sim.s.people?.[0];
  if (!person || person.away) return { ok: false, reason: 'สมาชิกคนนี้ไม่อยู่บ้าน' };

  if (kind === 'greet') {
    if (opt.paused) return { ok: false, reason: 'กดเล่นต่อก่อนค่อยทักทายน้องจรนะ (หยุดเวลาอยู่)' };
    const now = absMin(sim.s);
    if (now < (st.greetCd || 0)) {
      return { ok: false, reason: `รออีก ${Math.ceil(st.greetCd - now)} นาทีในเกม หรือให้ขนม 15\u00A0บ. ได้เลย` };
    }
    st.greetCd = now + STRAY_GREET_COOLDOWN_MIN;
    st.bond = clamp(st.bond + 20, 0, 100);
    st.greeted = true;
    st.leaveAt = Math.min(1380, Math.max(st.leaveAt, sim.s.min + 120));
    person.needs.social = clamp((person.needs.social ?? 50) + 4, 0, 100);
    sim.emit(st.species === 'cat' ? 'petMeow' : 'petBark', { name: st.name, stray: true });
    sim.emit('strayBond', { name: st.name, bond: st.bond, kind: 'greet' });
    return { ok: true, stray: st, bond: st.bond, msg: `${person.name} ทักทาย${st.name} (ผูกพัน ${st.bond}/60)` };
  }

  if (kind === 'premium_treat') {
    sim.s.petShow ??= defaultPetShow();
    const prem = Math.floor(num(sim.s.petShow.premiumTreats, 0, 0, MAX_PREMIUM_TREATS));
    if (prem <= 0) return { ok: false, reason: 'ไม่มีคุกกี้อุ้งเท้าแล้ว ซื้อเพิ่มได้ที่ร้านสี่ขาบ้านกระดาษ' };
    sim.s.petShow.premiumTreats = prem - 1;
    st.bond = clamp(st.bond + 40, 0, 100);
    st.greeted = true;
    st.leaveAt = Math.min(1380, Math.max(st.leaveAt, sim.s.min + 180));
    sim.emit('petEat', { name: st.name, species: st.species, stray: true, premium: true });
    sim.emit('strayBond', { name: st.name, bond: st.bond, kind: 'premium_treat' });
    return { ok: true, stray: st, bond: st.bond, remaining: sim.s.petShow.premiumTreats, msg: `${person.name} ให้คุกกี้อุ้งเท้า${st.name}! (ผูกพัน ${st.bond}/60 · เหลือ ${sim.s.petShow.premiumTreats} ชิ้น)` };
  }

  if (kind === 'treat') {
    const cost = 15;
    if (sim.s.money < cost) return { ok: false, reason: `เงินไม่พอ (ต้องใช้ ${cost}\u00A0บ.)` };
    sim.s.money -= cost;
    st.bond = clamp(st.bond + 30, 0, 100);
    st.greeted = true;
    st.leaveAt = Math.min(1380, Math.max(st.leaveAt, sim.s.min + 150));
    sim.emit('petEat', { name: st.name, species: st.species, stray: true });
    sim.emit('strayBond', { name: st.name, bond: st.bond, kind: 'treat' });
    return { ok: true, stray: st, bond: st.bond, msg: `${person.name} ให้ขนม${st.name} (−${cost}\u00A0บ. · ผูกพัน ${st.bond}/60)` };
  }

  if (kind === 'adopt') {
    if (st.bond < 60) return { ok: false, reason: `ต้องผูกพันอย่างน้อย 60 ก่อน (ตอนนี้ ${st.bond}/60)` };
    const r = adoptPet(sim, {
      species: st.species,
      breed: st.breed,
      coat: st.coat,
      collar: 0,
      name: st.name,
      fee: 0,
      initialBond: st.bond,
      fromStray: true,
    });
    if (!r.ok) return r;
    sim.s.stray = null;
    return { ok: true, pet: r.pet, msg: `รับ ${r.pet.name} เข้าบ้านฟรีเรียบร้อยแล้ว!` };
  }

  return { ok: false, reason: 'ไม่พบคำสั่ง' };
}

// ---- Phase 3: Sunday Pet Contest (Every Sunday 10:00–16:00) ----
export function petContestConfig(data) {
  const raw = petConfig(data).petShow || petConfig(data).contest || {};
  const tiers = raw.tiers || raw.divisions || [
    { id: 'rookie', name: 'รุ่นมือใหม่', passScore: 45, prizeCash: 300, trophyId: 'bronze', trophyName: 'ถ้วยทองแดง', hint: 'เหมาะกับน้องที่เพิ่งเริ่มฝึกทริก' },
    { id: 'local', name: 'รุ่นขวัญใจย่าน', passScore: 65, prizeCash: 600, trophyId: 'silver', trophyName: 'ถ้วยเงิน', hint: 'น้องสะอาด ผูกพันดี และมีทริกติดตัว' },
    { id: 'champ', name: 'รุ่นแชมป์เมืองกระดาษ', passScore: 82, prizeCash: 1200, trophyId: 'gold', trophyName: 'ถ้วยทอง', unlocks: ['gold_collar', 'pet_trophy'], hint: 'ชิงถ้วยทอง + ปลอกคอทองคำ' },
  ];
  return {
    entryFee: raw.entryFee ?? 100,
    dayOfWeek: raw.dayOfWeek ?? 0,
    startMin: raw.startMin ?? 600,
    endMin: raw.endMin ?? 960,
    tiers,
  };
}

export function isPetShowOpen(sim) {
  const c = petContestConfig(sim.data);
  const day = sim.s.day || 1;
  const min = sim.s.min || 0;
  const isSunday = (day % 7) === (c.dayOfWeek ?? 0);
  const inHours = min >= (c.startMin ?? 600) && min <= (c.endMin ?? 960);
  const week = Math.floor(day / 7);
  const alreadyEntered = (sim.s.petShow?.lastWeek || 0) === week;
  const eligiblePets = (sim.s.pets || []).filter(p => Object.values(p.tricks || {}).some(v => (Number(v) || 0) >= 1));
  return {
    open: isSunday && inHours && !alreadyEntered && eligiblePets.length > 0,
    isSunday,
    inHours,
    alreadyEntered,
    eligiblePets,
    week,
    entryFee: c.entryFee ?? 100,
  };
}

export function scorePetForContest(data, pet) {
  const totalTricks = Object.values(pet?.tricks || {}).reduce((a, b) => a + (Number(b) || 0), 0);
  const trickRaw = Math.min(100, Math.round((totalTricks / 12) * 100));
  const hygieneRaw = Math.round(clamp(pet?.needs?.hygiene ?? 0, 0, 100));
  const maxBond = Math.max(pet?.needs?.bond ?? 0, ...Object.values(pet?.bonds || {}));
  const bondRaw = Math.round(clamp(maxBond, 0, 100));
  const smartRaw = Math.round(clamp(((pet?.traits?.smart ?? 3) / 5) * 100, 0, 100));

  const trickPts = Math.round(trickRaw * 0.40);
  const hygienePts = Math.round(hygieneRaw * 0.25);
  const bondPts = Math.round(bondRaw * 0.25);
  const smartPts = Math.round(smartRaw * 0.10);
  const total = trickPts + hygienePts + bondPts + smartPts;

  const labels = petConfig(data).copy?.petShow?.breakdown || {};
  const parts = [
    { id: 'tricks', label: labels.tricks || 'ทริก (40%)', pts: trickPts, max: 40, pct: trickRaw },
    { id: 'hygiene', label: labels.hygiene || 'ความสะอาด (25%)', pts: hygienePts, max: 25, pct: hygieneRaw },
    { id: 'bond', label: labels.bond || 'ความผูกพัน (25%)', pts: bondPts, max: 25, pct: bondRaw },
    { id: 'smart', label: labels.smart || 'นิสัยฉลาด (10%)', pts: smartPts, max: 10, pct: smartRaw },
  ];

  const tips = petConfig(data).copy?.petShow?.tipsByWeakest || {};
  const weakest = trickRaw <= hygieneRaw && trickRaw <= bondRaw ? 'tricks' : hygieneRaw <= bondRaw ? 'hygiene' : 'bond';
  const tip = total >= 95
    ? 'ฟอร์มสุดยอด! พร้อมล่ารางวัลรุ่นสูงสุดได้เลย'
    : (tips[weakest] || 'ฝึกทริก อาบน้ำ และเล่นกับน้องเพิ่มก่อนวันอาทิตย์หน้า');
  return { total, parts, weakest, tip };
}

export function enterPetContest(sim, petId, tierId = 'rookie') {
  const status = isPetShowOpen(sim);
  if (!status.isSunday || !status.inHours) {
    return { ok: false, reason: 'งานประกวดสัตว์เลี้ยงเปิดเฉพาะวันอาทิตย์ 10:00–16:00' };
  }
  if (status.alreadyEntered) {
    return { ok: false, reason: petConfig(sim.data).copy?.petShow?.alreadyEntered || 'สัปดาห์นี้ส่งประกวดไปแล้ว รอวันอาทิตย์หน้านะ' };
  }
  const pet = (sim.s.pets || []).find(p => p.id === petId);
  if (!pet) return { ok: false, reason: 'ไม่พบสัตว์เลี้ยงที่เลือก' };
  const hasTrick = Object.values(pet.tricks || {}).some(v => (Number(v) || 0) >= 1);
  if (!hasTrick) return { ok: false, reason: `${pet.name} ต้องฝึกทริกอย่างน้อย 1 ท่า (Lv.1+) ก่อนลงประกวด` };

  const cfg = petContestConfig(sim.data);
  const alias = { novice: 'rookie', neighborhood: 'local', champion: 'champ' }[tierId] || tierId;
  const tier = cfg.tiers.find(t => t.id === alias) || cfg.tiers[0];
  if (!tier) return { ok: false, reason: 'ไม่พบรุ่นประกวดที่เลือก' };
  const fee = cfg.entryFee ?? 100;
  if (sim.s.money < fee) return { ok: false, reason: `เงินไม่พอ (ค่าสมัคร ${fee}\u00A0บ.)` };

  sim.s.money -= fee;
  sim.s.petShow ??= defaultPetShow();
  sim.s.petShow.lastWeek = status.week;

  const score = scorePetForContest(sim.data, pet);
  const passScore = tier.passScore ?? tier.pass ?? 45;
  const won = score.total >= passScore;
  const isChamp = tier.id === 'champ' || Boolean(tier.goldCollar || tier.unlocks?.includes('gold_collar'));
  let prize = 0;
  let trophyName = '';
  let goldCollar = false;

  if (won) {
    prize = tier.prizeCash ?? tier.prize ?? 0;
    trophyName = tier.trophyName || tier.name;
    if (prize > 0) sim.earn(prize, 'petShow');
    if (!sim.s.petShow.trophies.includes(trophyName)) {
      sim.s.petShow.trophies.push(trophyName);
    }
    if (isChamp) {
      sim.s.petShow.goldCollar = true;
      goldCollar = true;
    }
    pet.happyMin = Math.max(pet.happyMin || 0, 60);
    sim.stat?.('petShowWins');
    sim.remember?.();
  }

  sim.emit('petContestResult', {
    petId: pet.id,
    petName: pet.name,
    tierId: tier.id,
    tierName: tier.name,
    won,
    isChamp,
    prize,
    trophyName,
    trophyId: tier.trophyId || 'bronze',
    goldCollar,
    passScore,
    score,
  });

  return { ok: true, won, isChamp, pet, tier, passScore, score, prize, trophyName, goldCollar, fee };
}
