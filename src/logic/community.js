// Pure logic for Community Lots: Pet Shop (12x12) & Paw Park (14x12 + Live Sunday Contest Stage).
// No Pixi, no DOM. Never touches homeSim.s.seed so 100-day parity is 100% preserved.
// Auto-save always writes homeSim.s (never overwrites home x, y, fl with community coordinates).
import { edgeKey, presetLot, Sim } from './sim.js';
import {
  defaultPetShow,
  isPetShowOpen,
  LIMITED_ITEM_IDS,
  MAX_BOOTH_PER_DAY,
  MAX_BUSK_PER_DAY,
  MAX_PREMIUM_TREATS,
  petConfig,
  PET_TRAIT_KEYS,
  sanitizePetShow,
} from './pets.js';

const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));

function commHash(seed, day, salt = 0) {
  let h = (2166136261 ^ ((seed >>> 0) + (day | 0) * 374761393 + (salt | 0) * 668265263)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 3266489917) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export const DEFAULT_COMMUNITY_LOTS = [
  {
    id: 'pet_shop',
    town: 'paw',
    name: 'ร้านสี่ขาบ้านกระดาษ',
    hudName: 'ร้านสี่ขา',
    tagline: 'คอกลูกหมา-ลูกแมว คุกกี้อุ้งเท้า ปลอกคอแฟชั่น และมุมกาแฟอุ่นๆ',
    open: true,
    badge: 'เปิดให้บริการ',
    icon: 'shop',
    map: { x: 24, y: 53 },
    size: { cols: 12, rows: 12 },
  },
  {
    id: 'paw_park',
    town: 'paw',
    name: 'สวนสาธารณะอุ้งเท้า',
    hudName: 'สวนอุ้งเท้า',
    tagline: 'ลานวิ่งเล่นสี่ขา บ่อน้ำพุ ฝึกทริกไวขึ้น +25% และเวทีประกวดวันอาทิตย์',
    open: true,
    badge: 'เปิดให้บริการ',
    icon: 'paw',
    map: { x: 75, y: 52 },
    size: { cols: 14, rows: 12 },
  },
  {
    id: 'paw_plaza',
    town: 'paw',
    name: 'ลานตลาดนัดอุ้งเท้า',
    hudName: 'ตลาดอุ้งเท้า',
    tagline: 'ลานตลาดนัดวันหยุด โชว์ทริกเปิดหมวก ซุ้มขนมสี่ขา สอยดาวของลิมิเต็ด และซุ้มถ่ายรูป',
    open: true,
    badge: 'เปิดให้บริการ',
    btn: 'พาน้องไปเที่ยว',
    icon: 'shop',
    map: { x: 50, y: 50 },
    size: { cols: 14, rows: 14 },
  },
];

export const DEFAULT_SHOP_ITEMS = [
  {
    id: 'paw_cookie',
    kind: 'treat',
    name: 'คุกกี้อุ้งเท้า',
    price: 40,
    maxQty: MAX_PREMIUM_TREATS,
    hint: 'ผูกพัน ×2 · อิ่มท้องและอารมณ์ดีแรง (ไม่ติดคูลดาวน์ ใช้ได้ทั้งที่ร้านและที่บ้าน)',
  },
  {
    id: 'collar_tartan',
    kind: 'collar',
    collarId: 7,
    style: 'tartan',
    color: '#c44b3d',
    name: 'ผ้าพันคอลายสก๊อต',
    price: 150,
    hint: 'ปลดล็อกถาวร ใช้แต่งตัวน้องได้ทั้งที่ร้านและที่บ้าน',
  },
  {
    id: 'collar_bow',
    kind: 'collar',
    collarId: 8,
    style: 'bow',
    color: '#f2aba6',
    name: 'โบว์กระดาษพาสเทล',
    price: 150,
    hint: 'ปลดล็อกถาวร ใช้แต่งตัวน้องได้ทั้งที่ร้านและที่บ้าน',
  },
];

const DEFAULT_KENNEL_BARKS = {
  affectionate: ['{petName} เกาะรั้วกระดิกหางเหมือนอยากให้พาไปด้วย'],
  playful: ['{petName} กลิ้งโชว์หนึ่งรอบแล้วเงยหน้ามองตาแป๋ว'],
  smart: ['{petName} นั่งเรียบร้อยเอียงคอฟังอย่างตั้งใจ'],
};

const DEFAULT_PARK_GREETINGS = [
  'อากาศที่สวนอุ้งเท้าวันนี้สดชื่นมากเลยนะ!',
  'พาน้องมาวิ่งเล่นบ่อยๆ น้องดูร่าเริงขึ้นเยอะเลย',
  'วันอาทิตย์ 10:00–16:00 มีเวทีประกวดสดกลางลานด้วยนะ',
  'แถวบ่อน้ำพุลมพัดเย็นสบาย มานั่งพักด้วยกันสิ',
];

const DEFAULT_CONTEST_CHEERS = [
  'เก่งมากเลยเจ้าสี่ขา!',
  'ปรบมือให้เลย น่ารักสุดๆ!',
  'ท่านี้เป๊ะมาก แชมป์แน่นอน!',
];

const ITEM_ID_ALIASES = {
  paw_cookie: ['paw_cookie', 'pet_treat_premium'],
  pet_treat_premium: ['pet_treat_premium', 'paw_cookie'],
  collar_tartan: ['collar_tartan', 'collar_plaid'],
  collar_plaid: ['collar_plaid', 'collar_tartan'],
  collar_bow: ['collar_bow'],
};

export function communityCopy(data) {
  return data?.community || data?.pets?.community || {};
}

export function communityLots(data) {
  const fromData = communityCopy(data).lots;
  const defaultsById = Object.fromEntries(DEFAULT_COMMUNITY_LOTS.map(d => [d.id, d]));
  if (Array.isArray(fromData) && fromData.length) {
    const mapped = fromData.map(l => {
      const def = defaultsById[l.id] || {};
      return {
        ...def,
        ...l,
        town: l.town || def.town || 'paw',
        map: l.map || def.map || { x: 50, y: 50 },
        icon: l.icon || def.icon || (l.id === 'paw_park' ? 'paw' : 'shop'),
        badge: l.badge || (l.open ? 'เปิดให้บริการ' : 'เปิดเร็วๆ นี้'),
      };
    });
    if (!mapped.some(l => l.id === 'paw_plaza')) mapped.push({ ...defaultsById.paw_plaza });
    return mapped;
  }
  return DEFAULT_COMMUNITY_LOTS;
}

export function shopItems(data) {
  const copy = communityCopy(data);
  const raw = copy.shop?.items || copy.shopItems;
  if (Array.isArray(raw) && raw.length) {
    return raw.map(it => {
      const def = DEFAULT_SHOP_ITEMS.find(d => d.collarId === it.collarId || d.kind === it.kind) || {};
      return {
        ...def,
        ...it,
        maxQty: it.maxQty ?? it.maxStock ?? def.maxQty ?? MAX_PREMIUM_TREATS,
      };
    });
  }
  return DEFAULT_SHOP_ITEMS;
}

export function shopCollarsConfig(data) {
  return shopItems(data)
    .filter(it => it.kind === 'collar' && Number.isInteger(it.collarId))
    .map(it => ({ id: it.collarId, name: it.name, color: it.color || '#c44b3d', style: it.style || 'shop', price: it.price }));
}

export function kennelBarkFor(data, pet) {
  const copy = communityCopy(data);
  const barks = copy.kennel?.barks || copy.kennelBarks || DEFAULT_KENNEL_BARKS;
  const tr = pet?.traits || {};
  let bestKey = 'affectionate';
  let bestVal = -1;
  for (const k of PET_TRAIT_KEYS) {
    const v = Number(tr[k] ?? 3);
    if (v > bestVal) { bestVal = v; bestKey = k; }
  }
  const pool = barks[bestKey] || DEFAULT_KENNEL_BARKS[bestKey];
  let tpl = '{petName} มองคุณอย่างอยากรู้จัก';
  if (Array.isArray(pool) && pool.length) {
    const idSeed = String(pet?.id || pet?.name || '0').split('').reduce((a, ch) => a + ch.charCodeAt(0), 0);
    const idx = Math.floor(commHash(idSeed, 1, 17) * pool.length);
    tpl = pool[idx] || pool[0];
  } else if (typeof pool === 'string') {
    tpl = pool;
  }
  return tpl.replace(/\{petName\}/g, pet?.name || 'น้อง');
}

export function isSundayContestWindow(sim) {
  if (!sim?.s) return false;
  const st = isPetShowOpen(sim);
  return Boolean(st.isSunday && st.inHours);
}

// ---- Travel Crisis & Party Validation ----
export function travelBlockedReason(homeSim) {
  const s = homeSim?.s;
  if (!s) return 'ยังไม่ได้เปิดบ้าน';
  if ((s.objects || []).some(o => o.fire)) return 'บ้านกำลังไฟไหม้! ดับไฟก่อนค่อยออกเดินทางนะ';
  if ((s.npcs || []).some(n => n.role === 'burglar')) return 'มีขโมยอยู่ในบ้าน! จัดการให้เรียบร้อยก่อนนะ';
  if ((s.npcs || []).some(n => n.role === 'grim' && !n.leaving)) return 'ยมทูตกำลังอยู่ที่บ้าน ออกเดินทางตอนนี้ไม่ได้';
  if ((s.objects || []).some(o => o.baby?.warned) || (s.npcs || []).some(n => n.role === 'social' && !n.leaving)) {
    return 'น้องทารกกำลังต้องการคนดูแลด่วน! ดูแลน้องก่อนออกเดินทางนะ';
  }
  if (homeSim.repoLock) return 'กำลังมีเจ้าหน้าที่มาที่บ้าน ออกเดินทางตอนนี้ไม่ได้';
  return null;
}

export function travelCandidates(homeSim) {
  const s = homeSim?.s || {};
  const people = (s.people || []).map(p => {
    if (p.away) {
      return { id: p.id, name: p.name, age: p.age, away: true, allowed: false, reason: p.age === 'child' ? 'ไปโรงเรียน' : 'ไปทำงาน' };
    }
    if (p.age === 'baby') {
      return { id: p.id, name: p.name, age: p.age, away: false, allowed: false, reason: 'ทารกอยู่ในเปล' };
    }
    return { id: p.id, name: p.name, age: p.age, away: false, allowed: true, reason: '' };
  });
  const pets = (s.pets || []).filter(p => !p.kennel && !p.parkPet).map(p => ({
    id: p.id,
    name: p.name,
    species: p.species,
    breed: p.breed,
    coat: p.coat ?? 0,
    collar: p.collar ?? 0,
    allowed: true,
  }));
  const hasCribBaby = (s.objects || []).some(o => Boolean(o.baby));
  return { people, pets, hasCribBaby };
}

export function validateTravelParty(homeSim, personIds = [], petIds = []) {
  const crisis = travelBlockedReason(homeSim);
  if (crisis) return { ok: false, reason: crisis };

  const cands = travelCandidates(homeSim);
  const byId = new Map(cands.people.map(p => [p.id, p]));
  const pickedPeople = [];
  for (const rawId of personIds || []) {
    const id = Number(rawId);
    const c = byId.get(id);
    if (!c) continue;
    if (!c.allowed) return { ok: false, reason: `${c.name} ออกเดินทางไม่ได้ (${c.reason})` };
    if (!pickedPeople.includes(id)) pickedPeople.push(id);
  }
  if (!pickedPeople.length) return { ok: false, reason: 'กรุณาเลือกสมาชิกอย่างน้อย 1 คน' };
  const hasAdult = pickedPeople.some(id => byId.get(id)?.age !== 'child');
  if (!hasAdult) return { ok: false, reason: 'เด็กออกเที่ยวลำพังไม่ได้ ต้องมีผู้ใหญ่ไปด้วยอย่างน้อย 1 คน' };

  const petMap = new Map(cands.pets.map(p => [p.id, p]));
  const pickedPets = [];
  for (const pid of petIds || []) {
    if (petMap.has(pid) && !pickedPets.includes(pid) && pickedPets.length < 2) pickedPets.push(pid);
  }
  return { ok: true, personIds: pickedPeople, petIds: pickedPets };
}

// ---- 12x12 Pet Shop Preset & Daily Kennel Puppies/Kittens ----
export function buildPetShopPreset(data) {
  const spec = {
    id: 'comm_pet_shop',
    cols: 12,
    rows: 12,
    gate: { x: 6, y: 11 },
    theme: 'paw_town',
    sizeTag: 'M',
    shape: 'std',
    sizeLabel: '12×12',
    def: { id: 'comm_pet_shop', name: 'ร้านสี่ขาบ้านกระดาษ', cols: 12, rows: 12, gate: { x: 6, y: 11 } },
  };

  const walls = new Set();
  const openings = {};
  const floors = {};
  const wallPaint = {};
  const wallExtPaint = {};

  // Main shop building: x = 1..10, y = 0..4 (restroom x = 8..10, y = 0..2 uses valid 'mint_tile')
  for (let y = 0; y <= 4; y++) {
    for (let x = 1; x <= 10; x++) {
      floors[`${x},${y}`] = (x >= 8 && y <= 2) ? 'mint_tile' : 'oak';
    }
  }
  for (let x = 1; x <= 10; x++) {
    walls.add(edgeKey('h', x, 0));
    walls.add(edgeKey('h', x, 5));
  }
  for (let y = 0; y <= 4; y++) {
    walls.add(edgeKey('v', 1, y));
    walls.add(edgeKey('v', 11, y));
  }
  // Public restroom partition: x = 8..10, y = 0..2
  for (let y = 0; y <= 2; y++) walls.add(edgeKey('v', 8, y));
  for (let x = 8; x <= 10; x++) walls.add(edgeKey('h', x, 3));

  for (const k of walls) {
    wallPaint[k] = 'honey_stripes';
    wallExtPaint[k] = 'stucco';
  }
  // Entrances & windows
  openings[edgeKey('h', 5, 5)] = 'archway';
  openings[edgeKey('h', 6, 5)] = 'archway';
  openings[edgeKey('h', 9, 3)] = 'door';
  openings[edgeKey('h', 2, 0)] = 'window';
  openings[edgeKey('h', 6, 0)] = 'window';
  openings[edgeKey('h', 3, 5)] = 'window';
  openings[edgeKey('h', 8, 5)] = 'window';

  const objs = [
    // Shop counter (2x1) in center of shop
    { type: 'pet_shop_counter', x: 4, y: 1, rot: 0 },
    // Coffee corner (left side)
    { type: 'pet_shop_cafe', x: 1, y: 0, rot: 0 },
    { type: 'table', x: 2, y: 2, rot: 0 },
    { type: 'chair', x: 1, y: 2, rot: 3 },
    { type: 'chair', x: 3, y: 2, rot: 1 },
    { type: 'lamp', x: 1, y: 4, rot: 0 },
    // Public restroom (top-right)
    { type: 'toilet', x: 10, y: 0, rot: 0 },
    { type: 'sink', x: 8, y: 0, rot: 0 },
    // Front entrance striped awning: placed at y: 5 (1 tile outside the y=4 doorway wall h,5,5 / h,6,5) so canopy projects cleanly outside
    { type: 'pet_shop_awning', x: 5, y: 5, rot: 0 },
    // Dog Playpen (front-left, fully enclosed around interior x = 1..3, y = 7..8)
    { type: 'pet_shop_fence', x: 1, y: 6, rot: 0 },
    { type: 'pet_shop_fence', x: 2, y: 6, rot: 0 },
    { type: 'pet_shop_fence', x: 3, y: 6, rot: 0 },
    { type: 'pet_shop_fence', x: 1, y: 9, rot: 0 },
    { type: 'pet_shop_fence', x: 2, y: 9, rot: 0 },
    { type: 'pet_shop_fence', x: 3, y: 9, rot: 0 },
    { type: 'pet_shop_fence', x: 0, y: 7, rot: 1 },
    { type: 'pet_shop_fence', x: 0, y: 8, rot: 1 },
    { type: 'pet_shop_fence', x: 4, y: 7, rot: 1 },
    { type: 'pet_shop_fence', x: 4, y: 8, rot: 1 },
    // Cat Playpen (front-right, fully enclosed around interior x = 8..10, y = 7..8)
    { type: 'pet_shop_fence', x: 8, y: 6, rot: 0 },
    { type: 'pet_shop_fence', x: 9, y: 6, rot: 0 },
    { type: 'pet_shop_fence', x: 10, y: 6, rot: 0 },
    { type: 'pet_shop_fence', x: 8, y: 9, rot: 0 },
    { type: 'pet_shop_fence', x: 9, y: 9, rot: 0 },
    { type: 'pet_shop_fence', x: 10, y: 9, rot: 0 },
    { type: 'pet_shop_fence', x: 7, y: 7, rot: 1 },
    { type: 'pet_shop_fence', x: 7, y: 8, rot: 1 },
    { type: 'pet_shop_fence', x: 11, y: 7, rot: 1 },
    { type: 'pet_shop_fence', x: 11, y: 8, rot: 1 },
    // Cozy shop decor
    { type: 'bush', x: 0, y: 5, rot: 0 },
    { type: 'bush', x: 11, y: 5, rot: 0 },
  ].map((o, i) => ({ id: i + 1, ...o, boughtDay: 1 }));

  return {
    spec,
    lot: { walls: [...walls], openings, floors, wallPaint, wallExtPaint, pool: [] },
    objects: objs,
  };
}

// ---- 14x12 Paw Park Preset (with Season-ready plazaZone & Live Sunday Contest Stage) ----
export function buildPawParkPreset(data, { sundayStage = false } = {}) {
  const spec = {
    id: 'comm_paw_park',
    cols: 14,
    rows: 12,
    gate: { x: 7, y: 11 },
    theme: 'paw_town',
    sizeTag: 'L',
    shape: 'estate',
    sizeLabel: '14×12',
    def: { id: 'comm_paw_park', name: 'สวนสาธารณะอุ้งเท้า', cols: 14, rows: 12, gate: { x: 7, y: 11 } },
  };

  // Dedicated central plazaZone layer for v1.0.0 Seasons & Sunday Live Contest Stage
  const plazaZone = { x: 5, y: 4, w: 4, d: 3, center: { x: 6.5, y: 5 }, mode: sundayStage ? 'sunday_contest' : 'default' };

  const walls = new Set();
  const openings = {};
  const floors = {};
  const wallPaint = {};
  const wallExtPaint = {};

  // Park public restroom (top-right x = 10..12, y = 0..2) with tiled floor
  for (let y = 0; y <= 2; y++) {
    for (let x = 10; x <= 12; x++) {
      floors[`${x},${y}`] = 'mint_tile';
    }
  }
  for (let x = 10; x <= 12; x++) {
    walls.add(edgeKey('h', x, 0));
    walls.add(edgeKey('h', x, 3));
  }
  for (let y = 0; y <= 2; y++) {
    walls.add(edgeKey('v', 10, y));
    walls.add(edgeKey('v', 13, y));
  }
  for (const k of walls) {
    wallPaint[k] = 'mint_tiles';
    wallExtPaint[k] = 'stucco';
  }
  openings[edgeKey('h', 11, 3)] = 'door';

  // Paved cream-tile central plaza (plazaZone: x = 5..8, y = 4..6)
  for (let y = plazaZone.y; y < plazaZone.y + plazaZone.d; y++) {
    for (let x = plazaZone.x; x < plazaZone.x + plazaZone.w; x++) {
      floors[`${x},${y}`] = 'cream_tile';
    }
  }

  const plazaProps = sundayStage
    ? [
        { type: 'park_contest_stage', x: 5, y: 4, rot: 0, plazaProp: true },
        { type: 'park_fountain', x: 1, y: 4, rot: 0 },
      ]
    : [
        { type: 'park_fountain', x: 6, y: 4, rot: 0, plazaProp: true },
      ];

  const objs = [
    ...plazaProps,
    // Park restroom fixtures
    { type: 'toilet', x: 12, y: 0, rot: 0 },
    { type: 'sink', x: 10, y: 0, rot: 0 },
    // Vending machine (paid drink 15 บ. anti-Time-Freeze Exploit)
    { type: 'park_vending', x: 2, y: 1, rot: 0 },
    // Public pet water bowl
    { type: 'park_water_bowl', x: 9, y: 7, rot: 0 },
    // Park benches
    { type: 'bench', x: 1, y: 7, rot: 0 },
    { type: 'bench', x: 11, y: 7, rot: 0 },
    // Flower beds & greenery
    { type: 'park_flower_bed', x: 1, y: 2, rot: 0 },
    { type: 'park_flower_bed', x: 11, y: 4, rot: 0 },
    { type: 'tree', x: 0, y: 0, rot: 0 },
    { type: 'tree', x: 13, y: 0, rot: 0 },
    { type: 'tree', x: 0, y: 9, rot: 0 },
    { type: 'tree', x: 13, y: 9, rot: 0 },
    { type: 'bush', x: 3, y: 10, rot: 0 },
    { type: 'bush', x: 10, y: 10, rot: 0 },
    { type: 'garden_lamp', x: 4, y: 8, rot: 0 },
    { type: 'garden_lamp', x: 9, y: 8, rot: 0 },
  ].map((o, i) => ({ id: i + 1, ...o, boughtDay: 1 }));

  return {
    spec,
    plazaZone,
    lot: { walls: [...walls], openings, floors, wallPaint, wallExtPaint, pool: [] },
    objects: objs,
  };
}

export function dailyKennelPets(data, petSeed, day) {
  const cfg = petConfig(data);
  const breeds = cfg.breeds || [];
  const dogs = breeds.filter(b => b.species === 'dog');
  const cats = breeds.filter(b => b.species === 'cat');
  const names = cfg.names || ['ข้าวต้ม', 'ถุงทอง', 'มะลิ', 'โกโก้', 'ปังปอนด์', 'บัวลอย', 'โมจิ', 'ลูกชิ้น'];
  const coatsLen = cfg.coats?.length || 8;
  const usedNames = new Set();

  const make = (slot, species, pool, x, y, bounds) => {
    const saltBase = 100 + slot * 31;
    const bDef = pool[Math.floor(commHash(petSeed, day, saltBase + 1) * pool.length)] || pool[0] || breeds[0];
    const coat = Math.floor(commHash(petSeed, day, saltBase + 2) * coatsLen);
    let nameIdx = Math.floor(commHash(petSeed, day, saltBase + 3) * names.length);
    let name = names[nameIdx] || 'น้องสี่ขา';
    for (let k = 0; k < names.length && usedNames.has(name); k++) {
      name = names[(nameIdx + k + 1) % names.length];
    }
    usedNames.add(name);
    const traits = {};
    PET_TRAIT_KEYS.forEach((k, idx) => {
      traits[k] = 1 + Math.floor(commHash(petSeed, day, saltBase + 10 + idx) * 5);
    });
    return {
      id: `kennel_${day}_${slot}`,
      kennel: species,
      kennelBounds: bounds,
      name,
      species,
      breed: bDef?.id || (species === 'cat' ? 'orange_tabby' : 'thai_ridgeback'),
      coat,
      collar: slot % 6,
      ageDays: 1, // baby 72% scale
      lifespan: 26,
      needs: { hunger: 90, fun: 90, hygiene: 95, bond: 70 },
      traits,
      tricks: { sit: 0, spin: 0, instinct: 0, bond: 0 },
      bonds: {},
      happyMin: 20,
      x,
      y,
      fl: 0,
      dir: slot % 2 === 0 ? 1 : 0,
    };
  };

  const dogBounds = { x0: 1, y0: 7, x1: 3, y1: 8 };
  const catBounds = { x0: 8, y0: 7, x1: 10, y1: 8 };
  return [
    make(0, 'dog', dogs, 1, 7, dogBounds),
    make(1, 'dog', dogs, 3, 8, dogBounds),
    make(2, 'cat', cats, 8, 7, catBounds),
    make(3, 'cat', cats, 10, 8, catBounds),
  ];
}

export function dailyParkCrowd(data, petSeed, day, { sundayStage = false, homePetCount = 0 } = {}) {
  const visitors = (data.people?.visitors || []).filter(v => v && v.id);
  const count = Math.min(visitors.length, 3 + (commHash(petSeed, day, 401) < 0.5 ? 1 : 0));
  const picked = [];
  const usedIdx = new Set();
  for (let i = 0; i < count; i++) {
    let idx = Math.floor(commHash(petSeed, day, 410 + i * 13) * visitors.length);
    for (let k = 0; k < visitors.length && usedIdx.has(idx); k++) idx = (idx + 1) % visitors.length;
    usedIdx.add(idx);
    const v = visitors[idx];
    const spots = sundayStage
      ? [[4, 7], [6, 7], [8, 7], [5, 8]]
      : [[3, 5], [10, 5], [4, 8], [9, 9]];
    const [gx, gy] = spots[i % spots.length];
    picked.push({
      id: `v_park_${v.id}`,
      vid: v.id,
      visitorId: v.id,
      name: v.name,
      gender: v.gender || 'n',
      age: v.age || 'adult',
      trait: v.trait || 'sunny',
      look: structuredClone(v.look || { skin: 0, hair: 0, shirt: 0 }),
      traits: structuredClone(v.traits || {}),
      mode: 'visit',
      parkNeighbor: true,
      x: gx,
      y: gy,
      fl: 0,
      dir: sundayStage ? 3 : (i % 2),
      pose: 'stand',
      cur: null,
      idle: 0,
      on: null,
      away: false,
      leaving: false,
      fade: 1,
      needs: { hunger: 75, energy: 80, fun: 80, clean: 85, social: 75, bladder: 80 },
      score: 0,
      marks: {},
      hurt: 0,
      leaveAt: 999999,
      _wait: 10 + i * 6,
    });
  }

  // 1-2 neighbor pets strolling in the park
  const cfg = petConfig(data);
  const breeds = cfg.breeds || [];
  const names = cfg.names || ['ข้าวต้ม', 'ถุงทอง', 'มะลิ', 'โกโก้', 'ปังปอนด์', 'บัวลอย'];
  const coatsLen = cfg.coats?.length || 8;
  const parkPetCount = commHash(petSeed, day, 450) < 0.55 ? 2 : 1;
  const parkPets = [];
  for (let i = 0; i < parkPetCount; i++) {
    const bDef = breeds[Math.floor(commHash(petSeed, day, 460 + i * 17) * breeds.length)] || breeds[0];
    const coat = Math.floor(commHash(petSeed, day, 465 + i * 17) * coatsLen);
    const name = names[Math.floor(commHash(petSeed, day, 470 + i * 17) * names.length)] || 'เจ้าสี่ขา';
    parkPets.push({
      id: `park_pet_${day}_${i}`,
      parkPet: true,
      ownerName: picked[i % picked.length]?.name || 'เพื่อนบ้าน',
      name,
      species: bDef?.species === 'cat' ? 'cat' : 'dog',
      breed: bDef?.id || 'corgi',
      coat,
      collar: (i + 2) % 6,
      ageDays: 8,
      lifespan: 26,
      needs: { hunger: 90, fun: 90, hygiene: 95, bond: 80 },
      traits: { affectionate: 4, playful: 4, smart: 3 },
      tricks: { sit: 2, spin: 1, instinct: 1, bond: 1 },
      bonds: {},
      happyMin: 30,
      x: i === 0 ? 4 : 9,
      y: 8 + i,
      fl: 0,
      dir: i % 2,
    });
  }

  // 1 adoptable park stray if household has pet slots left
  const maxPets = cfg.maxPets ?? 2;
  let stray = null;
  if (homePetCount < maxPets && breeds.length) {
    const bDef = breeds[Math.floor(commHash(petSeed, day, 501) * breeds.length)] || breeds[0];
    const coat = Math.floor(commHash(petSeed, day, 505) * coatsLen);
    const name = names[Math.floor(commHash(petSeed, day, 511) * names.length)] || 'น้องจร';
    stray = {
      id: `park_stray_${day}`,
      parkStray: true,
      name,
      species: bDef?.species === 'cat' ? 'cat' : 'dog',
      breed: bDef?.id || 'thai_ridgeback',
      coat,
      x: 3,
      y: 9,
      dir: 0,
      bond: 0,
      greeted: false,
      leaveAt: 1440,
      day,
    };
  }

  return { guests: picked, parkPets, stray };
}

// ---- Community Session (Transient Sim + Safe Home Snapshot Sync) ----
export function createCommunitySession(homeSim, lotId, personIds, petIds = [], opts = {}) {
  const lots = communityLots(homeSim.data);
  const lotDef = lots.find(l => l.id === lotId);
  if (!lotDef || !lotDef.open) return { ok: false, reason: 'สถานที่นี้ยังไม่เปิดให้บริการ' };

  const v = validateTravelParty(homeSim, personIds, petIds);
  if (!v.ok) return v;

  const isPark = lotId === 'paw_park';
  const isPlaza = lotId === 'paw_plaza';
  const sundayStage = isPark && (opts.forceSundayStage ?? isSundayContestWindow(homeSim));
  const preset = isPlaza
    ? buildPawPlazaPreset(homeSim.data)
    : isPark
      ? buildPawParkPreset(homeSim.data, { sundayStage })
      : buildPetShopPreset(homeSim.data);

  const homePeopleByIdx = v.personIds; // commIdx -> homePersonId
  const homeIdxToShop = new Map(homePeopleByIdx.map((hid, idx) => [hid, idx]));

  const clonedPeople = homePeopleByIdx.map((hid, shopIdx) => {
    const src = homeSim.s.people[hid];
    const p = structuredClone(src);
    p.id = shopIdx;
    p.away = false;
    p.inPool = false;
    p.fl = 0;
    if (isPlaza) {
      p.x = Math.max(5, Math.min(8, 6 + (shopIdx % 3)));
      p.y = 11 - Math.floor(shopIdx / 3);
    } else if (isPark) {
      p.x = sundayStage ? Math.max(5, Math.min(8, 6 + (shopIdx % 3))) : Math.max(5, Math.min(9, 6 + (shopIdx % 3)));
      p.y = sundayStage ? 7 + Math.floor(shopIdx / 3) : 9 + Math.floor(shopIdx / 3);
    } else {
      p.x = Math.max(4, Math.min(7, 5 + (shopIdx % 3)));
      p.y = 10 - Math.floor(shopIdx / 3);
    }
    p.cur = null;
    p.queue = [];
    p.stair = null;
    return p;
  });

  const broughtPets = v.petIds.map((pid, idx) => {
    const src = (homeSim.s.pets || []).find(p => p.id === pid);
    const pet = structuredClone(src);
    pet.fl = 0;
    pet.x = isPlaza ? 6 + (idx % 2) : isPark ? 6 + (idx % 2) : 5 + (idx % 2);
    pet.y = isPlaza ? 10 : isPark ? (sundayStage ? 6 : 8) : 9;
    pet.cur = null;
    pet.stair = null;
    const shopBonds = {};
    for (const [hid, shopIdx] of homeIdxToShop.entries()) {
      shopBonds[shopIdx] = pet.bonds?.[hid] ?? 30;
    }
    pet.bonds = shopBonds;
    return pet;
  });

  const petSeed = homeSim.s.petSeed ?? homeSim.s.seed ?? 7;
  const day = homeSim.s.day || 1;
  let extraPets = [];
  let parkGuests = [];
  let parkStray = null;
  if (isPlaza) {
    const crowd = dailyPlazaCrowd(homeSim.data, petSeed, day);
    parkGuests = crowd.guests;
    extraPets = crowd.plazaPets;
  } else if (isPark) {
    const crowd = dailyParkCrowd(homeSim.data, petSeed, day, {
      sundayStage,
      homePetCount: (homeSim.s.pets || []).length,
    });
    parkGuests = crowd.guests;
    extraPets = crowd.parkPets;
    parkStray = crowd.stray;
  } else {
    extraPets = dailyKennelPets(homeSim.data, petSeed, day);
  }

  const visitorsById = new Map((homeSim.data?.people?.visitors || []).map(v => [v.id, v]));
  const clonedNeighbors = structuredClone(homeSim.s.neighbors || {});
  parkGuests = parkGuests.map(g => {
    const vid = g.vid || g.visitorId;
    const tpl = visitorsById.get(vid);
    const body = tpl && typeof homeSim.guestBody === 'function' ? homeSim.guestBody(tpl) : {};
    if (vid && !clonedNeighbors[vid]) {
      clonedNeighbors[vid] = { bond: 0, met: false, lastContactDay: day, tags: [] };
    }
    return { ...body, ...g, vid, visitorId: vid, mode: g.mode || 'visit', marks: g.marks || {}, score: g.score || 0, hurt: g.hurt || 0, leaving: false, away: false, fade: 1 };
  });

  const state = {
    seed: (homeSim.s.seed || 7) ^ (isPlaza ? 0x73c9 : isPark ? 0x62b3 : 0x51a7),
    petSeed: homeSim.s.petSeed ?? 7,
    day,
    min: homeSim.s.min || 600,
    money: homeSim.s.money,
    bond: homeSim.s.bond ?? 5,
    leftovers: 0,
    bills: null,
    services: { maid: false, gardener: false },
    npcs: [],
    cozyMode: Boolean(homeSim.s.cozyMode),
    classicJobMarket: Boolean(homeSim.s.classicJobMarket),
    partyDay: 0,
    oldAge: Boolean(homeSim.s.oldAge),
    memorials: [],
    doors: {},
    rooms: {},
    lotId: preset.spec.id,
    lot: preset.lot,
    evictedFamilies: [],
    familyName: homeSim.s.familyName,
    familyBio: homeSim.s.familyBio || '',
    memories: { ...(homeSim.s.memories || {}) },
    stats: { ...(homeSim.s.stats || {}) },
    wardrobe: [...(homeSim.s.wardrobe || [])],
    neighbors: clonedNeighbors,
    visitor: null,
    guests: parkGuests,
    life: structuredClone(homeSim.s.life || { tags: {}, rumor: [] }),
    nextVisitDay: 99999,
    nextId: preset.objects.length + 1,
    goals: structuredClone(homeSim.s.goals),
    people: clonedPeople,
    objects: preset.objects,
    pets: [...broughtPets, ...extraPets],
    petShow: sanitizePetShow(homeSim.s.petShow),
    stray: parkStray,
    strayDay: day,
    _communityLot: lotId,
    _communitySpec: preset.spec,
    _plazaZone: preset.plazaZone || null,
    _sundayStage: sundayStage,
    _communityClock: (day - 1) * 1440 + (homeSim.s.min || 600),
  };

  const sim = new Sim(homeSim.data, state);
  const session = {
    lotId,
    lotDef,
    homeSim,
    sim,
    sundayStage,
    plazaZone: preset.plazaZone || null,
    personMap: homePeopleByIdx, // commIdx -> homePersonId
    petIds: [...v.petIds],
    adoptedFromKennel: [],
  };
  return { ok: true, session };
}

// ---- Visit NPC House Session (Reuses Community Session Time-Freeze & Safe Home Sync) ----
export function createNpcVisitSession(homeSim, npcLotId, personIds, petIds = []) {
  const blocked = travelBlockedReason(homeSim);
  if (blocked) return { ok: false, reason: blocked };

  const lot = (homeSim.data?.home?.neighborhood || []).find(l => l.id === npcLotId);
  if (!lot) return { ok: false, reason: 'ไม่พบแปลงบ้านหลังนี้' };
  const occ = typeof homeSim.lotOccupants === 'function' ? homeSim.lotOccupants(npcLotId) : null;
  if (!occ || !occ.members?.length) return { ok: false, reason: 'บ้านหลังนี้ไม่มีครอบครัวเพื่อนบ้านอาศัยอยู่' };

  const v = validateTravelParty(homeSim, personIds, petIds);
  if (!v.ok) return v;

  const cols = lot.cols || 11;
  const rows = lot.rows || 10;
  const gate = lot.gate || { x: Math.floor(cols / 2), y: rows - 1 };
  const spec = {
    id: lot.id,
    cols,
    rows,
    gate: { x: gate.x, y: gate.y },
    theme: lot.theme || 'suburb',
    town: lot.town || 'paper',
    sizeTag: lot.sizeTag || 'M',
    shape: lot.shape || 'std',
    sizeLabel: lot.sizeLabel || `${cols}×${rows}`,
    def: lot,
  };

  const built = presetLot(homeSim.data, lot.kind || 'starter', spec);
  const homePeopleByIdx = v.personIds;
  const homeIdxToShop = new Map(homePeopleByIdx.map((hid, idx) => [hid, idx]));

  const clonedPeople = homePeopleByIdx.map((hid, shopIdx) => {
    const src = homeSim.s.people[hid];
    const p = structuredClone(src);
    p.id = shopIdx;
    p.away = false;
    p.inPool = false;
    p.fl = 0;
    p.x = clamp(gate.x + (shopIdx % 3) - 1, 1, cols - 2);
    p.y = clamp(gate.y - 1 - Math.floor(shopIdx / 3), 1, rows - 2);
    p.dir = 3;
    p.cur = null;
    p.queue = [];
    p.stair = null;
    return p;
  });

  const broughtPets = v.petIds.map((pid, idx) => {
    const src = (homeSim.s.pets || []).find(p => p.id === pid);
    const pet = structuredClone(src);
    pet.fl = 0;
    pet.x = clamp(gate.x + (idx === 0 ? -1 : 1), 1, cols - 2);
    pet.y = clamp(gate.y - 1, 1, rows - 2);
    pet.cur = null;
    pet.stair = null;
    const shopBonds = {};
    for (const [hid, shopIdx] of homeIdxToShop.entries()) {
      shopBonds[shopIdx] = pet.bonds?.[hid] ?? 30;
    }
    pet.bonds = shopBonds;
    return pet;
  });

  const day = homeSim.s.day || 1;
  const clonedNeighbors = structuredClone(homeSim.s.neighbors || {});
  const hostGuests = occ.members.map((tpl, i) => {
    const body = typeof homeSim.guestBody === 'function' ? homeSim.guestBody(tpl) : { vid: tpl.id, name: tpl.name, look: { ...tpl.look }, age: tpl.age || 'adult', trait: tpl.trait || 'sunny', gender: tpl.gender || 'n' };
    if (!clonedNeighbors[tpl.id]) {
      clonedNeighbors[tpl.id] = { bond: 0, met: false, lastContactDay: day, tags: [] };
    }
    return {
      ...body,
      id: `v_host_${tpl.id}`,
      vid: tpl.id,
      visitorId: tpl.id,
      mode: 'visit',
      hostNpc: true,
      x: clamp(Math.floor(cols / 2) + (i % 3) - 1, 1, cols - 2),
      y: clamp(Math.floor(rows / 2) + Math.floor(i / 3), 1, rows - 3),
      fl: 0,
      dir: 1,
      pose: 'stand',
      cur: null,
      idle: 0,
      on: null,
      away: false,
      leaving: false,
      fade: 1,
      needs: { hunger: 80, energy: 85, fun: 80, clean: 85, social: 75, bladder: 80 },
      score: 0,
      marks: {},
      hurt: 0,
      leaveAt: 999999,
      _wait: 10 + i * 7,
    };
  });

  const state = {
    seed: (homeSim.s.seed || 7) ^ 0x43d5,
    petSeed: homeSim.s.petSeed ?? 7,
    day,
    min: homeSim.s.min || 600,
    money: homeSim.s.money,
    bond: homeSim.s.bond ?? 5,
    leftovers: 0,
    bills: null,
    services: { maid: false, gardener: false },
    npcs: [],
    cozyMode: Boolean(homeSim.s.cozyMode),
    classicJobMarket: Boolean(homeSim.s.classicJobMarket),
    partyDay: 0,
    oldAge: Boolean(homeSim.s.oldAge),
    memorials: [],
    doors: {},
    rooms: {},
    lotId: lot.id,
    townId: lot.town || 'paper',
    lot: built.lot,
    evictedFamilies: [],
    familyName: homeSim.s.familyName,
    familyBio: homeSim.s.familyBio || '',
    memories: { ...(homeSim.s.memories || {}) },
    stats: { ...(homeSim.s.stats || {}) },
    wardrobe: [...(homeSim.s.wardrobe || [])],
    neighbors: clonedNeighbors,
    visitor: null,
    guests: hostGuests,
    life: structuredClone(homeSim.s.life || { tags: {}, rumor: [] }),
    nextVisitDay: 99999,
    nextId: built.objects.length + 1,
    goals: structuredClone(homeSim.s.goals),
    people: clonedPeople,
    objects: built.objects,
    pets: broughtPets,
    petShow: sanitizePetShow(homeSim.s.petShow),
    stray: null,
    strayDay: day,
    _communityLot: `visit_${lot.id}`,
    _communitySpec: spec,
    _visitNpcLot: lot.id,
    _plazaZone: null,
    _sundayStage: false,
    _communityClock: (day - 1) * 1440 + (homeSim.s.min || 600),
  };

  const sim = new Sim(homeSim.data, state);

  // Snap host NPCs onto walkable indoor floor tiles reachable from the gate so nobody spawns inside furniture
  const flood = sim.grid.flood(gate.x, gate.y, 0);
  const floorCells = Object.keys(built.lot.floors || {})
    .map(k => k.split(',').map(Number))
    .filter(([x, y]) => flood.dist[sim.grid.k(x, y, 0)] >= 0 && !sim.grid.solid[sim.grid.k(x, y, 0)]);
  const used = new Set();
  for (let i = 0; i < sim.s.guests.length; i++) {
    const g = sim.s.guests[i];
    const spot = floorCells.find(([x, y]) => !used.has(`${x},${y}`));
    if (spot) {
      g.x = spot[0];
      g.y = spot[1];
      used.add(`${spot[0]},${spot[1]}`);
    }
  }

  const rawName = String(occ.family.name || 'เพื่อนบ้าน').trim();
  const visitName = rawName.startsWith('บ้าน') ? rawName : `บ้าน${rawName}`;
  const lotDef = {
    id: `visit_${lot.id}`,
    name: visitName,
    hudName: visitName,
    icon: 'home',
    isNpcVisit: true,
    npcLotId: lot.id,
    familyName: occ.family.name,
  };

  const session = {
    lotId: lotDef.id,
    lotDef,
    homeSim,
    sim,
    isNpcVisit: true,
    npcLotId: lot.id,
    sundayStage: false,
    plazaZone: null,
    personMap: homePeopleByIdx,
    petIds: [...v.petIds],
    adoptedFromKennel: [],
  };
  return { ok: true, session };
}

export function syncCommunityToHome(session) {
  if (!session?.homeSim || !session?.sim) return false;
  const hs = session.homeSim.s;
  const cs = session.sim.s;

  // 1. Money, Wardrobe & PetShow (shopCollars, premiumTreats, trophies, goldCollar, lastWeek)
  hs.money = cs.money;
  if (Array.isArray(cs.wardrobe) && cs.wardrobe.length) {
    hs.wardrobe = [...new Set([...(hs.wardrobe || []), ...cs.wardrobe])];
  }
  hs.petShow = sanitizePetShow(cs.petShow);

  // 2. Brought people: sync needs & skills ONLY (NEVER overwrite home x, y, fl, cur, queue!)
  session.personMap.forEach((homePid, shopIdx) => {
    const hp = hs.people[homePid];
    const cp = cs.people[shopIdx];
    if (!hp || !cp) return;
    for (const k of Object.keys(hp.needs || {})) {
      if (Number.isFinite(cp.needs?.[k])) hp.needs[k] = cp.needs[k];
    }
    for (const k of Object.keys(hp.skills || {})) {
      if (Number.isFinite(cp.skills?.[k])) hp.skills[k] = Math.max(hp.skills[k], cp.skills[k]);
    }
  });

  // 3. Brought pets: sync needs, tricks, collar, happyMin, bonds ONLY (NEVER overwrite home x, y, fl!)
  for (const pid of session.petIds) {
    const hp = (hs.pets || []).find(p => p.id === pid);
    const cp = (cs.pets || []).find(p => p.id === pid && !p.kennel && !p.parkPet);
    if (!hp || !cp) continue;
    for (const k of Object.keys(hp.needs || {})) {
      if (Number.isFinite(cp.needs?.[k])) hp.needs[k] = cp.needs[k];
    }
    hp.tricks = { ...(hp.tricks || {}), ...(cp.tricks || {}) };
    hp.collar = cp.collar;
    hp.happyMin = Math.max(hp.happyMin || 0, cp.happyMin || 0);
    hp.bonds ??= {};
    session.personMap.forEach((homePid, shopIdx) => {
      if (Number.isFinite(cp.bonds?.[shopIdx])) hp.bonds[homePid] = cp.bonds[shopIdx];
    });
  }

  // 4. Neighbor relationships & social stats (so chatting/friending in community lots or NPC houses persists!)
  if (cs.neighbors && typeof cs.neighbors === 'object') {
    hs.neighbors ??= {};
    for (const [vid, nb] of Object.entries(cs.neighbors)) {
      if (nb && typeof nb === 'object') hs.neighbors[vid] = structuredClone(nb);
    }
  }
  if (cs.stats && typeof cs.stats === 'object') {
    hs.stats ??= {};
    for (const [k, v] of Object.entries(cs.stats)) {
      if (Number.isFinite(v)) hs.stats[k] = Math.max(hs.stats[k] || 0, v);
    }
  }

  return true;
}

// ---- Shop Counter & Kennel Interactions ----
export function buyCommunityItem(session, itemId) {
  if (!session?.sim) return { ok: false, reason: 'ไม่ได้อยู่ในร้านสี่ขา' };
  const items = shopItems(session.homeSim.data);
  const aliases = ITEM_ID_ALIASES[itemId] || [itemId];
  const item = items.find(it => aliases.includes(it.id));
  if (!item) return { ok: false, reason: 'ไม่พบสินค้านี้' };

  const cs = session.sim.s;
  cs.petShow ??= defaultPetShow();

  if (item.kind === 'treat') {
    const cur = cs.petShow.premiumTreats || 0;
    const cap = item.maxQty ?? MAX_PREMIUM_TREATS;
    if (cur >= cap) return { ok: false, reason: `พกคุกกี้อุ้งเท้าเต็ม ${cap} ชิ้นแล้ว` };
    if (cs.money < item.price) return { ok: false, reason: `เงินไม่พอ (ต้องใช้ ${item.price}\u00A0บ.)` };
    cs.money -= item.price;
    cs.petShow.premiumTreats = cur + 1;
    syncCommunityToHome(session);
    return { ok: true, item, qty: cs.petShow.premiumTreats, msg: `ซื้อ${item.name}แล้ว (−${item.price}\u00A0บ. · มี ${cs.petShow.premiumTreats} ชิ้น)` };
  }

  if (item.kind === 'collar') {
    const cid = item.collarId;
    cs.petShow.shopCollars ??= [];
    if (cs.petShow.shopCollars.includes(cid)) return { ok: false, reason: `มี${item.name}อยู่แล้ว` };
    if (cs.money < item.price) return { ok: false, reason: `เงินไม่พอ (ต้องใช้ ${item.price}\u00A0บ.)` };
    cs.money -= item.price;
    cs.petShow.shopCollars.push(cid);
    cs.petShow.shopCollars.sort((a, b) => a - b);
    syncCommunityToHome(session);
    return { ok: true, item, collarId: cid, msg: `ปลดล็อก "${item.name}" แล้ว! (−${item.price}\u00A0บ.)` };
  }

  return { ok: false, reason: 'ไม่รองรับสินค้าประเภทนี้' };
}

const KENNEL_PET_COOLDOWN_MIN = 20;

export function petKennelAnimal(session, kennelPetId, shopPersonIdx = 0, opts = {}) {
  const cs = session?.sim?.s;
  if (!cs) return { ok: false, reason: 'ไม่ได้อยู่ในร้านสี่ขา' };
  if (opts.paused) return { ok: false, reason: 'กดเล่นต่อก่อนค่อยลูบหัวน้องนะ (หยุดเวลาอยู่)' };
  const kpet = (cs.pets || []).find(p => p.id === kennelPetId && p.kennel);
  if (!kpet) return { ok: false, reason: 'ไม่พบน้องในคอกนี้' };
  const now = Number.isFinite(cs._communityClock) ? cs._communityClock : 0;
  const cdUntil = kpet.cd?.pet || 0;
  if (now < cdUntil) {
    return { ok: false, reason: `รออีก ${Math.ceil(cdUntil - now)} นาทีในร้านก่อนค่อยลูบหัว${kpet.name}ใหม่นะ` };
  }
  kpet.cd ??= {};
  kpet.cd.pet = now + KENNEL_PET_COOLDOWN_MIN;
  const person = cs.people[shopPersonIdx] || cs.people[0];
  kpet.happyMin = 48;
  if (person?.needs) {
    person.needs.social = clamp((person.needs.social ?? 50) + 5, 0, 100);
    person.needs.fun = clamp((person.needs.fun ?? 50) + 5, 0, 100);
  }
  syncCommunityToHome(session);
  return { ok: true, pet: kpet, msg: `${person?.name || 'คุณ'} ลูบหัว${kpet.name}อย่างเอ็นดู`, bark: kennelBarkFor(session.homeSim.data, kpet) };
}

export function adoptKennelPet(session, kennelPetId, fee = 300) {
  const cs = session?.sim?.s;
  const hs = session?.homeSim?.s;
  if (!cs || !hs) return { ok: false, reason: 'ไม่ได้อยู่ในร้านสี่ขา' };

  const cfg = petConfig(session.homeSim.data);
  const maxPets = cfg.maxPets ?? 2;
  if ((hs.pets || []).length >= maxPets) {
    return { ok: false, reason: cfg.copy?.adoptFull || `บ้านนี้มีสัตว์เลี้ยงครบ ${maxPets} ตัวแล้ว` };
  }
  const idx = (cs.pets || []).findIndex(p => p.id === kennelPetId && p.kennel);
  if (idx < 0) return { ok: false, reason: 'ไม่พบน้องในคอกนี้แล้ว' };
  if (cs.money < fee) return { ok: false, reason: `เงินไม่พอ (ต้องใช้ ${fee}\u00A0บ.)` };

  const kpet = cs.pets[idx];
  cs.money -= fee;
  hs.money = cs.money;

  // Adopt into homeSim (places safely at home spot, records pet_first memory +100 บ. & goals)
  const r = session.homeSim.adoptPet({
    species: kpet.species,
    breed: kpet.breed,
    coat: kpet.coat,
    collar: kpet.collar,
    name: kpet.name,
    traits: { ...kpet.traits },
    ageDays: 1,
    fee: 0,
    initialBond: 40,
  });
  if (!r.ok) {
    cs.money += fee;
    hs.money = cs.money;
    return r;
  }

  // Preserve any memory bonus (e.g. pet_first +100 บ.) earned on homeSim before syncing back!
  cs.money = hs.money;
  cs.memories = { ...(hs.memories || {}) };

  // Remove from kennel & add as brought pet walking beside the player in the shop
  cs.pets.splice(idx, 1);
  const shopClone = structuredClone(r.pet);
  shopClone.x = 6;
  shopClone.y = 6;
  shopClone.fl = 0;
  shopClone.cur = null;
  shopClone.bonds = {};
  session.personMap.forEach((_, shopIdx) => { shopClone.bonds[shopIdx] = 40; });
  cs.pets.unshift(shopClone);
  session.petIds.push(r.pet.id);
  session.adoptedFromKennel.push(r.pet.id);

  syncCommunityToHome(session);
  return { ok: true, pet: r.pet, msg: `รับ "${r.pet.name}" กลับบ้านเรียบร้อย! (−${fee}\u00A0บ.)` };
}

// ---- Paw Park Social: Neighbor Chat, Park Stray Adoption, Live Sunday Contest ----
const PARK_CHAT_COOLDOWN_MIN = 15;

export function chatParkNeighbor(session, guestId, shopPersonIdx = 0, opts = {}) {
  const cs = session?.sim?.s;
  if (!cs || session.lotId !== 'paw_park') return { ok: false, reason: 'ไม่ได้อยู่ในสวนสาธารณะ' };
  if (opts.paused) return { ok: false, reason: 'กดเล่นต่อก่อนค่อยทักทายเพื่อนบ้านนะ (หยุดเวลาอยู่)' };
  const guest = (cs.guests || []).find(g => g.id === guestId);
  if (!guest) return { ok: false, reason: 'ไม่พบเพื่อนบ้านคนนี้' };
  const now = Number.isFinite(cs._communityClock) ? cs._communityClock : 0;
  if (now < (guest._chatCd || 0)) {
    return { ok: false, reason: `เพิ่งคุยกับ${guest.name}ไปเมื่อกี้ รออีก ${Math.ceil(guest._chatCd - now)} นาทีนะ` };
  }
  guest._chatCd = now + PARK_CHAT_COOLDOWN_MIN;
  const person = cs.people[shopPersonIdx] || cs.people[0];
  if (person?.needs) {
    person.needs.social = clamp((person.needs.social ?? 50) + 8, 0, 100);
    person.needs.fun = clamp((person.needs.fun ?? 50) + 4, 0, 100);
  }
  const copy = communityCopy(session.homeSim.data);
  const greetings = copy.park?.neighborGreetings?.length ? copy.park.neighborGreetings : DEFAULT_PARK_GREETINGS;
  const salt = String(guest.id).split('').reduce((a, c) => a + c.charCodeAt(0), 0) + Math.floor(now);
  const rawLine = greetings[Math.floor(commHash(cs.petSeed || 7, cs.day || 1, salt) * greetings.length)] || greetings[0];
  const petName = cs.pets.find(p => !p.parkPet && !p.kennel)?.name || 'น้องสี่ขา';
  const line = rawLine.replace(/\{name\}/g, person?.name || 'คุณ').replace(/\{petName\}/g, petName);
  syncCommunityToHome(session);
  return { ok: true, guest, line, msg: `${guest.name}: "${line}"` };
}

export function interactParkStray(session, shopPersonIdx = 0, kind = 'greet', opts = {}) {
  const cs = session?.sim?.s;
  const hs = session?.homeSim?.s;
  if (!cs || !hs || !cs.stray) return { ok: false, reason: 'ไม่มีสัตว์จรในสวนแล้ว' };

  if (kind === 'adopt') {
    const st = cs.stray;
    if ((st.bond || 0) < 60) {
      return { ok: false, reason: `ต้องผูกพันอย่างน้อย 60 ก่อนรับเลี้ยงฟรี (ตอนนี้ ${st.bond || 0}/60)` };
    }
    const r = session.homeSim.adoptPet({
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
    // Preserve pet_first (+100 บ.) memory reward earned on homeSim!
    cs.money = hs.money;
    cs.memories = { ...(hs.memories || {}) };
    cs.stray = null;
    const parkClone = structuredClone(r.pet);
    parkClone.x = st.x;
    parkClone.y = st.y;
    parkClone.fl = 0;
    parkClone.cur = null;
    parkClone.bonds = {};
    session.personMap.forEach((_, idx) => { parkClone.bonds[idx] = st.bond; });
    cs.pets.unshift(parkClone);
    session.petIds.push(r.pet.id);
    syncCommunityToHome(session);
    return { ok: true, pet: r.pet, msg: `รับ "${r.pet.name}" จากสวนสาธารณะเข้าบ้านฟรีเรียบร้อย!` };
  }

  const r = session.sim.interactStray(shopPersonIdx, kind, opts);
  if (r.ok) syncCommunityToHome(session);
  return r;
}

export function enterCommunityPetContest(session, petId, tierId = 'rookie') {
  if (!session?.homeSim || !session?.sim) return { ok: false, reason: 'ไม่พบข้อมูลลานประกวด' };
  // Sync latest pet needs/tricks/money to homeSim before scoring & judging
  syncCommunityToHome(session);
  const r = session.homeSim.enterPetContest(petId, tierId);
  if (!r.ok) return r;

  const hs = session.homeSim.s;
  const cs = session.sim.s;
  cs.money = hs.money;
  cs.petShow = sanitizePetShow(hs.petShow);
  cs.memories = { ...(hs.memories || {}) };

  // Turn nearby park neighbors toward the stage to cheer!
  const copy = communityCopy(session.homeSim.data);
  const cheers = copy.park?.contestStage?.cheers?.length ? copy.park.contestStage.cheers : DEFAULT_CONTEST_CHEERS;
  const petInPark = (cs.pets || []).find(p => p.id === petId);
  const petName = petInPark?.name || (hs.pets || []).find(p => p.id === petId)?.name || 'น้องสี่ขา';
  const cheerBubbles = [];
  for (let i = 0; i < (cs.guests || []).length; i++) {
    const g = cs.guests[i];
    g.dir = 3; // face the stage
    g.cur = null;
    g.pose = 'stand';
    const rawCheer = cheers[i % cheers.length] || 'เก่งมากเลยเจ้าสี่ขา!';
    cheerBubbles.push({ id: g.id, name: g.name, text: rawCheer.replace(/\{petName\}/g, petName) });
  }
  if (petInPark) petInPark.happyMin = Math.max(petInPark.happyMin || 0, 70);
  syncCommunityToHome(session);
  return { ...r, livePark: session.lotId === 'paw_park', cheerBubbles };
}

// ============================================================================
// v0.9.2 Phase 2: Paw Market Plaza (14x14) + Living NPC AI + 4 Core Activities
// ============================================================================

export const DEFAULT_PLAZA_FOOD = [
  { id: 'plaza_latte', name: 'ลาเต้นมสดอุ่น', price: 20, hunger: 18, energy: 14, fun: 8, hint: 'อิ่มเบาๆ + สดชื่น (+14 พลังงาน)' },
  { id: 'plaza_waffle', name: 'วาฟเฟิลอุ้งเท้า', price: 25, hunger: 32, energy: 6, fun: 12, hint: 'หอมกรุ่นอิ่มท้อง (+32 อิ่ม)' },
  { id: 'plaza_set', name: 'ชุดปิกนิกเพื่อนรัก', price: 30, hunger: 36, energy: 10, fun: 18, hint: 'อิ่มและอารมณ์ดีทั้งคนและสัตว์เลี้ยง' },
];

export const BUSK_COOLDOWN_MIN = 35;
export const LUCKY_BOOTH_PRICE = 50;

const PLAZA_WAYPOINTS = [
  { state: 'food', x: 3, y: 5, dir: 3 },
  { state: 'picnic', x: 1, y: 7, dir: 0 },
  { state: 'picnic', x: 3, y: 9, dir: 2 },
  { state: 'browse', x: 10, y: 6, dir: 3 },
  { state: 'browse', x: 6, y: 3, dir: 3 },
  { state: 'pet', x: 8, y: 8, dir: 1 },
  { state: 'browse', x: 5, y: 8, dir: 0 },
  { state: 'browse', x: 9, y: 9, dir: 2 },
];

export function buildPawPlazaPreset(data) {
  const spec = {
    id: 'comm_paw_plaza',
    cols: 14,
    rows: 14,
    gate: { x: 7, y: 13 },
    theme: 'paw_town',
    sizeTag: 'L',
    shape: 'estate',
    sizeLabel: '14×14',
    def: { id: 'comm_paw_plaza', name: 'ลานตลาดนัดอุ้งเท้า', cols: 14, rows: 14, gate: { x: 7, y: 13 } },
  };

  const plazaZone = { x: 4, y: 4, w: 6, d: 6, center: { x: 6.5, y: 6.5 }, mode: 'market' };
  const walls = new Set();
  const openings = {};
  const floors = {};
  const wallPaint = {};
  const wallExtPaint = {};

  // Public tiled restroom at top-right (x = 10..12, y = 0..2)
  for (let y = 0; y <= 2; y++) {
    for (let x = 10; x <= 12; x++) floors[`${x},${y}`] = 'mint_tile';
  }
  for (let x = 10; x <= 12; x++) {
    walls.add(edgeKey('h', x, 0));
    walls.add(edgeKey('h', x, 3));
  }
  for (let y = 0; y <= 2; y++) {
    walls.add(edgeKey('v', 10, y));
    walls.add(edgeKey('v', 13, y));
  }
  for (const k of walls) {
    wallPaint[k] = 'mint_tiles';
    wallExtPaint[k] = 'stucco';
  }
  openings[edgeKey('h', 11, 3)] = 'door';

  // Warm terracotta-paved central market square (x = 4..9, y = 4..9) + photo path (x = 5..8, y = 2..3)
  for (let y = 4; y <= 9; y++) {
    for (let x = 4; x <= 9; x++) floors[`${x},${y}`] = 'terracotta';
  }
  for (let y = 2; y <= 3; y++) {
    for (let x = 5; x <= 8; x++) floors[`${x},${y}`] = 'cream_tile';
  }

  const objs = [
    // 4 Core Market Activity Stalls
    { type: 'market_busk_mat', x: 6, y: 6, rot: 0, plazaProp: true },
    { type: 'market_food_stall', x: 2, y: 4, rot: 0, plazaProp: true },
    { type: 'market_lucky_booth', x: 10, y: 5, rot: 0, plazaProp: true },
    { type: 'market_photo_arch', x: 6, y: 2, rot: 0, plazaProp: true },
    // Public restroom fixtures
    { type: 'toilet', x: 12, y: 0, rot: 0 },
    { type: 'sink', x: 10, y: 0, rot: 0 },
    // Picnic tables & seating near food stall
    { type: 'table', x: 2, y: 7, rot: 0 },
    { type: 'chair', x: 1, y: 7, rot: 3 },
    { type: 'chair', x: 3, y: 7, rot: 1 },
    { type: 'table', x: 2, y: 9, rot: 0 },
    { type: 'chair', x: 1, y: 9, rot: 3 },
    { type: 'chair', x: 3, y: 9, rot: 1 },
    // Public water bowl & cozy benches / planters
    { type: 'park_water_bowl', x: 9, y: 8, rot: 0 },
    { type: 'bench', x: 10, y: 9, rot: 0 },
    { type: 'bench', x: 5, y: 11, rot: 0 },
    { type: 'park_flower_bed', x: 1, y: 1, rot: 0 },
    { type: 'park_flower_bed', x: 10, y: 11, rot: 0 },
    { type: 'tree', x: 0, y: 0, rot: 0 },
    { type: 'tree', x: 13, y: 0, rot: 0 },
    { type: 'bush', x: 0, y: 11, rot: 0 },
    { type: 'bush', x: 13, y: 11, rot: 0 },
    { type: 'garden_lamp', x: 4, y: 4, rot: 0 },
    { type: 'garden_lamp', x: 9, y: 4, rot: 0 },
  ].map((o, i) => ({ id: i + 1, ...o, boughtDay: 1 }));

  return {
    spec,
    plazaZone,
    lot: { walls: [...walls], openings, floors, wallPaint, wallExtPaint, pool: [] },
    objects: objs,
  };
}

// Cap at 5 NPC visitors + 1-2 neighbor pets for 30 FPS / <90MB VRAM budget (isolated PRNG, never touches homeSim.s.seed)
export function dailyPlazaCrowd(data, petSeed = 7, day = 1) {
  const visitors = (data?.people?.visitors || []).filter(v => v.age !== 'child');
  const pool = [...visitors];
  const count = Math.min(5, pool.length);
  const picked = [];
  const startSpots = [
    { x: 3, y: 5, state: 'food', dir: 3 },
    { x: 1, y: 7, state: 'picnic', dir: 0 },
    { x: 10, y: 6, state: 'browse', dir: 3 },
    { x: 8, y: 8, state: 'pet', dir: 1 },
    { x: 5, y: 8, state: 'browse', dir: 0 },
  ];

  for (let i = 0; i < count; i++) {
    const idx = Math.floor(commHash(petSeed, day, 501 + i * 29) * pool.length);
    const v = pool.splice(idx, 1)[0];
    if (!v) continue;
    const sp = startSpots[i % startSpots.length];
    picked.push({
      id: `v_plaza_${v.id}`,
      vid: v.id,
      visitorId: v.id,
      name: v.name,
      gender: v.gender || 'f',
      age: v.age || 'adult',
      trait: v.trait || 'sunny',
      look: structuredClone(v.look || {}),
      mode: 'visit',
      plazaNeighbor: true,
      plazaState: sp.state,
      plazaTimer: 12 + Math.floor(commHash(petSeed, day, 540 + i * 17) * 20),
      plazaTarget: { x: sp.x, y: sp.y, dir: sp.dir },
      x: sp.x,
      y: sp.y,
      fl: 0,
      dir: sp.dir,
      pose: sp.state === 'picnic' ? 'sit' : 'stand',
      cur: null,
      queue: [],
      idle: 0,
      on: null,
      away: false,
      leaving: false,
      fade: 1,
      needs: { hunger: 75, energy: 80, fun: 80, clean: 85, social: 75, bladder: 80 },
      score: 0,
      marks: {},
      hurt: 0,
      leaveAt: 999999,
    });
  }

  // 1-2 neighbor pets accompanying the plaza crowd
  const cfg = petConfig(data);
  const breeds = cfg.breeds || [];
  const names = cfg.names || ['ข้าวต้ม', 'ถุงทอง', 'มะลิ', 'โกโก้'];
  const petCount = commHash(petSeed, day, 588) < 0.65 ? 2 : 1;
  const plazaPets = [];
  for (let i = 0; i < petCount; i++) {
    const bIdx = Math.floor(commHash(petSeed, day, 601 + i * 19) * Math.max(1, breeds.length));
    const bDef = breeds[bIdx] || { id: 'corgi', species: 'dog' };
    const coat = Math.floor(commHash(petSeed, day, 613 + i * 23) * Math.max(1, (cfg.coats?.length ?? 8)));
    const collar = Math.floor(commHash(petSeed, day, 625 + i * 13) * Math.max(1, (cfg.collars?.length ?? 6)));
    const name = names[Math.floor(commHash(petSeed, day, 637 + i * 11) * names.length)];
    const owner = picked[i] || picked[0];
    plazaPets.push({
      id: `plaza_pet_${day}_${i}`,
      parkPet: true,
      plazaPet: true,
      ownerName: owner?.name || 'เพื่อนบ้าน',
      name,
      species: bDef.species === 'cat' ? 'cat' : 'dog',
      breed: bDef.id,
      coat,
      collar,
      trait: PET_TRAIT_KEYS[i % PET_TRAIT_KEYS.length],
      ageDays: 6 + i * 3,
      lifespan: 26,
      x: i === 0 ? 8 : 4,
      y: i === 0 ? 9 : 8,
      fl: 0,
      dir: i % 2 === 0 ? 1 : 2,
      needs: { hunger: 85, fun: 85, hygiene: 90, bond: 80 },
      tricks: { sit: 1, spin: 0, instinct: 0, bond: 0 },
      bonds: {},
      cur: null,
      stair: null,
    });
  }

  return { guests: picked, plazaPets };
}

// Lightweight staggered routine state machine for Living NPC Plaza (zero flood-fill per frame)
export function stepPlazaNpcs(session, dtMin = 0) {
  if (!session || session.lotId !== 'paw_plaza' || dtMin <= 0) return;
  const cs = session.sim?.s;
  if (!cs) return;
  const guests = (cs.guests || []).filter(g => g.plazaNeighbor && !g.leaving);
  const clock = cs._communityClock || 0;
  const grid = session.sim.grid;
  const planPath = (g, target) => {
    if (!grid || !target) return null;
    const fl = grid.flood(Math.round(g.x), Math.round(g.y), 0);
    const p = grid.path(fl, Math.round(target.x), Math.round(target.y), 0);
    return p.length ? p : null;
  };
  for (let i = 0; i < guests.length; i++) {
    const g = guests[i];
    if (g.cur && g.cur.mate !== undefined) continue;
    g.plazaTimer = (g.plazaTimer ?? 15) - dtMin;
    if (g.plazaTarget) {
      if (g.plazaPath === undefined) g.plazaPath = planPath(g, g.plazaTarget);
      if (g.plazaPath?.length) {
        let left = dtMin * 0.24;
        while (left > 0 && g.plazaPath.length) {
          const [tx, ty] = g.plazaPath[0];
          const dx = tx - g.x, dy = ty - g.y, d = Math.hypot(dx, dy);
          if (d > 1e-6) g.dir = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 0 : 2) : (dy > 0 ? 1 : 3);
          if (d <= left) { g.x = tx; g.y = ty; left -= d; g.plazaPath.shift(); }
          else { g.x += (dx / d) * left; g.y += (dy / d) * left; left = 0; }
        }
        if (g.plazaPath.length) {
          g.pose = 'walk';
        } else {
          g.x = g.plazaTarget.x;
          g.y = g.plazaTarget.y;
          g.dir = g.plazaTarget.dir ?? 1;
          g.pose = g.plazaState === 'picnic' ? 'sit' : 'stand';
        }
      } else {
        const dx = g.plazaTarget.x - g.x;
        const dy = g.plazaTarget.y - g.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.08) {
          const step = Math.min(dist, dtMin * 0.24);
          g.x += (dx / dist) * step;
          g.y += (dy / dist) * step;
          g.pose = 'walk';
          g.dir = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 0 : 2) : (dy > 0 ? 1 : 3);
        } else {
          g.x = g.plazaTarget.x;
          g.y = g.plazaTarget.y;
          g.dir = g.plazaTarget.dir ?? 1;
          g.pose = g.plazaState === 'picnic' ? 'sit' : 'stand';
        }
      }
    }
    if (g.plazaTimer <= 0) {
      const pickIdx = Math.floor(commHash(cs.petSeed || 7, Math.floor(clock), 810 + i * 37) * PLAZA_WAYPOINTS.length);
      const wp = PLAZA_WAYPOINTS[pickIdx] || PLAZA_WAYPOINTS[0];
      g.plazaState = wp.state;
      g.plazaTarget = { x: wp.x, y: wp.y, dir: wp.dir };
      g.plazaPath = planPath(g, g.plazaTarget);
      g.plazaTimer = 18 + Math.floor(commHash(cs.petSeed || 7, Math.floor(clock), 850 + i * 19) * 20);
    }
  }
}

export function plazaFoodItems(data) {
  const fromData = communityCopy(data).plaza?.food?.items;
  return Array.isArray(fromData) && fromData.length ? fromData : DEFAULT_PLAZA_FOOD;
}

export function plazaBuskStatus(session) {
  const cs = session?.sim?.s;
  const hs = session?.homeSim?.s;
  const day = hs?.day || 1;
  const ps = cs?.petShow || {};
  const used = ps.buskDay === day ? (ps.buskCount || 0) : 0;
  const left = Math.max(0, MAX_BUSK_PER_DAY - used);
  const now = cs?._communityClock || 0;
  const last = session?._lastBuskClock ?? -9999;
  const cooldownLeft = Math.max(0, Math.ceil(BUSK_COOLDOWN_MIN - (now - last)));
  const eligiblePets = (cs?.pets || []).filter(p => {
    if (p.kennel || p.parkPet || p.plazaPet) return false;
    const total = Object.values(p.tricks || {}).reduce((a, n) => a + (Number(n) || 0), 0);
    return total >= 1;
  });
  return { used, max: MAX_BUSK_PER_DAY, left, cooldownLeft, eligiblePets };
}

export function performPlazaBusking(session, shopPersonIdx = 0, petId = null, opts = {}) {
  if (!session || session.lotId !== 'paw_plaza') return { ok: false, reason: 'เปิดหมวกโชว์ทริกได้เฉพาะที่ลานตลาดนัดอุ้งเท้านะ' };
  if (opts.paused) return { ok: false, reason: 'กดเดินเวลาก่อนเปิดหมวกโชว์ทริกนะ' };
  const cs = session.sim.s;
  const hs = session.homeSim.s;
  const copy = communityCopy(session.homeSim.data).plaza?.busk || {};
  const st = plazaBuskStatus(session);
  if (st.left <= 0) return { ok: false, reason: copy.capReached || 'วันนี้เปิดหมวกครบ 3 รอบแล้ว พรุ่งนี้ค่อยมาโชว์ใหม่นะ' };
  if (st.cooldownLeft > 0) return { ok: false, reason: copy.cooldown || `พักสักครู่ (${st.cooldownLeft} นาที) ค่อยเปิดหมวกรอบถัดไปนะ` };

  const pet = (petId ? st.eligiblePets.find(p => p.id === petId) : st.eligiblePets[0]) || null;
  if (!pet) return { ok: false, reason: copy.needPet || 'พาสัตว์เลี้ยงที่ฝึกทริกอย่างน้อย Lv.1 มาด้วยนะ' };

  const totalLv = Object.values(pet.tricks || {}).reduce((a, n) => a + (Number(n) || 0), 0);
  // Balanced daily cap (~200-300 baht total across 3 rounds max)
  const tip = Math.min(100, 60 + Math.min(8, totalLv) * 5);
  const day = hs.day || 1;
  cs.money += tip;
  cs.petShow = sanitizePetShow({
    ...cs.petShow,
    buskDay: day,
    buskCount: st.used + 1,
  });
  session._lastBuskClock = cs._communityClock || 0;

  // Move performer & pet to the busking mat (x: 6..7, y: 6)
  const actor = cs.people?.[shopPersonIdx] || cs.people?.[0];
  if (actor) {
    actor.x = 6; actor.y = 6; actor.dir = 1; actor.cur = null;
    actor.needs.fun = clamp((actor.needs.fun ?? 50) + 14);
    actor.needs.social = clamp((actor.needs.social ?? 50) + 12);
  }
  pet.x = 7; pet.y = 6; pet.dir = 1; pet.cur = null;
  pet.needs.fun = clamp((pet.needs.fun ?? 60) + 16);
  pet.needs.bond = clamp((pet.needs.bond ?? 60) + 10);
  pet.happyMin = Math.max(pet.happyMin || 0, 55);

  // Gather plaza NPCs around the busking mat to watch & cheer
  const cheers = totalLv >= 4
    ? (copy.cheersHigh?.length ? copy.cheersHigh : ['โอ้โห {petName} โชว์เป๊ะระดับแชมป์เลย!', 'ทั้งลานต้องหยุดดู {petName} เก่งจริงๆ!'])
    : (copy.cheersLow?.length ? copy.cheersLow : ['น่ารักจังเลย {petName}! เอาค่าขนมไปเลย!', 'เก่งมากเจ้าสี่ขา ปรบมือให้เลย!']);
  const watchSpots = [
    { x: 5, y: 7 }, { x: 6, y: 7 }, { x: 7, y: 7 }, { x: 8, y: 7 }, { x: 6, y: 8 },
  ];
  const cheerBubbles = [];
  const npcs = (cs.guests || []).filter(g => g.plazaNeighbor);
  for (let i = 0; i < npcs.length; i++) {
    const g = npcs[i];
    const ws = watchSpots[i % watchSpots.length];
    g.plazaState = 'busk';
    g.plazaTarget = { x: ws.x, y: ws.y, dir: 3 };
    g.x = ws.x;
    g.y = ws.y;
    g.dir = 3;
    g.pose = 'stand';
    g.plazaTimer = 25;
    cheerBubbles.push({
      id: g.id,
      name: g.name,
      text: (cheers[i % cheers.length] || 'เก่งมาก!').replace(/\{petName\}/g, pet.name),
    });
  }

  syncCommunityToHome(session);
  return {
    ok: true,
    tip,
    pet,
    used: st.used + 1,
    left: Math.max(0, MAX_BUSK_PER_DAY - (st.used + 1)),
    cheerBubbles,
    msg: `${pet.name} โชว์ทริกเปิดหมวก! เพื่อนบ้านมุงปรบมือและให้ทิป +${tip}\u00A0บ. (${st.used + 1}/${MAX_BUSK_PER_DAY} รอบวันนี้)`,
  };
}

export function buyPlazaFood(session, shopPersonIdx = 0, itemId = 'plaza_latte') {
  if (!session || session.lotId !== 'paw_plaza') return { ok: false, reason: 'ซื้อขนมซุ้มตลาดนัดได้เฉพาะที่ลานตลาดนัดอุ้งเท้านะ' };
  const cs = session.sim.s;
  const items = plazaFoodItems(session.homeSim.data);
  const item = items.find(x => x.id === itemId) || items[0];
  if (!item) return { ok: false, reason: 'ไม่พบเมนูนี้' };
  if (cs.money < item.price) return { ok: false, reason: `เงินไม่พอ (${item.price}\u00A0บ.)` };

  cs.money -= item.price;
  const actor = cs.people?.[shopPersonIdx] || cs.people?.[0];
  if (actor) {
    actor.x = 3; actor.y = 7; actor.dir = 2; actor.cur = null;
    actor.needs.hunger = clamp((actor.needs.hunger ?? 50) + (item.hunger || 20));
    actor.needs.energy = clamp((actor.needs.energy ?? 50) + (item.energy || 8));
    actor.needs.fun = clamp((actor.needs.fun ?? 50) + (item.fun || 10));
    actor.needs.social = clamp((actor.needs.social ?? 50) + 10);
  }
  if (item.id === 'plaza_set') {
    for (const p of cs.pets || []) {
      if (p.kennel || p.parkPet || p.plazaPet) continue;
      p.needs.hunger = clamp((p.needs.hunger ?? 60) + 25);
      p.needs.fun = clamp((p.needs.fun ?? 60) + 14);
      p.happyMin = Math.max(p.happyMin || 0, 45);
    }
  }
  syncCommunityToHome(session);
  return {
    ok: true,
    item,
    msg: `ซื้อ "${item.name}" (-${item.price}\u00A0บ.) นั่งกินคุยกับเพื่อนบ้านที่โต๊ะปิกนิกอย่างอร่อย!`,
  };
}

export function plazaLuckyStatus(session) {
  const cs = session?.sim?.s;
  const hs = session?.homeSim?.s;
  const day = hs?.day || 1;
  const ps = cs?.petShow || {};
  const used = ps.boothDay === day ? (ps.boothCount || 0) : 0;
  const left = Math.max(0, MAX_BOOTH_PER_DAY - used);
  const owned = Array.isArray(ps.limitedItems) ? ps.limitedItems.filter(id => LIMITED_ITEM_IDS.includes(id)) : [];
  const remaining = LIMITED_ITEM_IDS.filter(id => !owned.includes(id));
  return { used, max: MAX_BOOTH_PER_DAY, left, price: LUCKY_BOOTH_PRICE, owned, remaining };
}

export function playLuckyBooth(session, shopPersonIdx = 0) {
  if (!session || session.lotId !== 'paw_plaza') return { ok: false, reason: 'สอยดาวได้เฉพาะที่ลานตลาดนัดอุ้งเท้านะ' };
  const cs = session.sim.s;
  const hs = session.homeSim.s;
  const copy = communityCopy(session.homeSim.data).plaza?.lucky || {};
  const st = plazaLuckyStatus(session);
  if (st.left <= 0) return { ok: false, reason: copy.capReached || 'วันนี้สอยดาวครบ 2 ครั้งแล้ว พรุ่งนี้ค่อยมาลุ้นใหม่นะ' };
  if (cs.money < st.price) return { ok: false, reason: copy.noMoney || `เงินไม่พอ (ค่าสอยดาว ${st.price}\u00A0บ.)` };

  const day = hs.day || 1;
  const nextCount = st.used + 1;
  cs.money -= st.price;

  const actor = cs.people?.[shopPersonIdx] || cs.people?.[0];
  if (actor) {
    actor.needs.fun = clamp((actor.needs.fun ?? 50) + 12);
  }

  // Deterministic isolated PRNG using petSeed + day + count (never touches homeSim.s.seed)
  const petSeed = hs.petSeed ?? 7;
  let reward;
  if (st.remaining.length > 0) {
    const pickIdx = Math.floor(commHash(petSeed, day, 710 + nextCount * 31) * st.remaining.length);
    const itemId = st.remaining[pickIdx];
    const itemName = session.homeSim.data?.catalog?.items?.[itemId]?.name || itemId;
    const nextOwned = [...st.owned, itemId];
    cs.petShow = sanitizePetShow({
      ...cs.petShow,
      boothDay: day,
      boothCount: nextCount,
      limitedItems: nextOwned,
    });
    reward = {
      kind: 'limited',
      itemId,
      itemName,
      collected: nextOwned.length,
      total: LIMITED_ITEM_IDS.length,
      msg: (copy.wonLimited || `เย้! สอยดาวได้ของลิมิเต็ด "{itemName}" ปลดล็อกในโหมดแต่งบ้านแล้ว!`).replace(/\{itemName\}/g, itemName),
    };
  } else {
    const curTreats = cs.petShow?.premiumTreats || 0;
    const nextTreats = Math.min(MAX_PREMIUM_TREATS, curTreats + 2);
    cs.petShow = sanitizePetShow({
      ...cs.petShow,
      boothDay: day,
      boothCount: nextCount,
      premiumTreats: nextTreats,
    });
    reward = {
      kind: 'cookie',
      qty: 2,
      totalTreats: nextTreats,
      collected: LIMITED_ITEM_IDS.length,
      total: LIMITED_ITEM_IDS.length,
      msg: copy.wonCookie || 'เก็บของลิมิเต็ดครบทั้ง 4 ชิ้นแล้ว! รับคุกกี้อุ้งเท้า +2 ชิ้นแทน',
    };
  }

  syncCommunityToHome(session);
  return {
    ok: true,
    reward,
    used: nextCount,
    left: Math.max(0, MAX_BOOTH_PER_DAY - nextCount),
    msg: reward.msg,
  };
}

export function stagePlazaPhoto(session) {
  if (!session || session.lotId !== 'paw_plaza') return { ok: false, reason: 'ถ่ายรูปซุ้มป้ายได้เฉพาะที่ลานตลาดนัดอุ้งเท้านะ' };
  const cs = session.sim.s;
  const hs = session.homeSim.s;
  const people = cs.people || [];
  const pets = (cs.pets || []).filter(p => !p.kennel && !p.parkPet && !p.plazaPet);

  // Arrange family members and pets neatly in front of market_photo_arch (x: 6..7, y: 2)
  const pSpots = [
    { x: 6, y: 3 }, { x: 7, y: 3 }, { x: 5, y: 3 }, { x: 8, y: 3 },
  ];
  people.forEach((p, idx) => {
    const sp = pSpots[idx % pSpots.length];
    p.x = sp.x; p.y = sp.y; p.dir = 1; p.cur = null; p.queue = [];
  });
  const petSpots = [{ x: 6.3, y: 3.6 }, { x: 7.4, y: 3.6 }];
  pets.forEach((pet, idx) => {
    const sp = petSpots[idx % petSpots.length];
    pet.x = sp.x; pet.y = sp.y; pet.dir = 1; pet.cur = null;
    pet.happyMin = Math.max(pet.happyMin || 0, 45);
  });

  const caps = communityCopy(session.homeSim.data).plaza?.photo?.captions || [
    'เช็กอินวันหยุดที่ลานตลาดนัดอุ้งเท้า!',
    'พาสี่ขาตัวโปรดมาเดินเที่ยวเมืองอุ้งเท้า',
    'ความทรงจำอบอุ่นหน้าป้ายเมืองอุ้งเท้า',
  ];
  const idx = Math.floor(commHash(hs.petSeed ?? 7, hs.day || 1, 910 + Math.floor(cs._communityClock || 0)) * caps.length);
  return {
    ok: true,
    caption: caps[idx] || caps[0],
    lotName: 'ลานตลาดนัดอุ้งเท้า',
  };
}

export function chatPlazaNeighbor(session, guestId, shopPersonIdx = 0, opts = {}) {
  if (!session || session.lotId !== 'paw_plaza') return { ok: false, reason: 'ไม่ได้อยู่ที่ลานตลาดนัดอุ้งเท้า' };
  if (opts.paused) return { ok: false, reason: 'กดเดินเวลาก่อนคุยกับเพื่อนบ้านนะ' };
  const cs = session.sim.s;
  const g = (cs.guests || []).find(x => x.id === guestId && x.plazaNeighbor);
  if (!g) return { ok: false, reason: 'ไม่พบเพื่อนบ้านคนนี้ในลาน' };
  const now = cs._communityClock || 0;
  const last = g._lastChatClock ?? -9999;
  if (now - last < 15) return { ok: false, reason: `เพิ่งคุยกับ${g.name} ไปเมื่อสักครู่` };
  g._lastChatClock = now;

  const actor = cs.people?.[shopPersonIdx] || cs.people?.[0];
  if (actor) {
    actor.needs.social = clamp((actor.needs.social ?? 50) + 14);
    actor.needs.fun = clamp((actor.needs.fun ?? 50) + 8);
  }
  const greetMap = communityCopy(session.homeSim.data).plaza?.npcGreetings || {};
  const bucket = g.plazaState === 'picnic' ? 'food' : (g.plazaState || 'browse');
  const pool = greetMap[bucket]?.length ? greetMap[bucket] : (greetMap.browse || DEFAULT_PARK_GREETINGS);
  const line = pool[Math.floor(commHash(cs.petSeed || 7, cs.day || 1, Math.floor(now) + g.name.length * 13) * pool.length)] || pool[0];
  syncCommunityToHome(session);
  return { ok: true, guest: g, line, msg: `คุยกับ ${g.name} ในลานตลาดนัดอย่างสนุกสนาน (+สังคม)` };
}
