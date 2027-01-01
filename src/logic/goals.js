// Goal System rules: optional goals, first steps, prestige and family tiers. Pure logic: no Pixi, no DOM, no random numbers.
// The game reports what happened through track(); evaluate() compares the counters and the house with data/goals.json.
// Goals only ever add something: nothing here locks a feature or takes anything away.
const COUNTS = ['income', 'freelance', 'hops', 'moveUp', 'moves', 'kids', 'flirts', 'meals', 'party', 'thieves', 'fires', 'clowns', 'spared', 'ghosts', 'billRow', 'billsPaid', 'jobs', 'styled', 'dug', 'petsAdopted', 'straysAdopted', 'petChampWins'];
const HOLDS = ['v20', 'v35', 'lux', 'room', 'pool']; // days in a row; room and pool hold the day the house became ready
const SNACKS = ['snack', 'leftover', 'cook', 'serve_meal', 'grill_bbq', 'heat_meal'];
const LUXURY = ['hottub', 'piano', 'pool_table', 'tv_home'];
const EVERY = 10; // game minutes between two looks at the house
const zeros = keys => Object.fromEntries(keys.map(k => [k, 0]));
const whole = (v, max = 1e9) => (Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0);
const fmt = n => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ','); // toLocaleString is 100 times slower here
const def = (sim, id) => sim.data.goals.goals.find(g => g.id === id);
const path = sim => sim.data.goals.onboarding[sim.s.goals.first.path];

export const newGoals = (kind = 'built') => ({
  n: zeros(COUNTS), hold: zeros(HOLDS), acts: [], talked: [], done: {}, claimed: {}, pin: null, hidden: false,
  first: { path: kind, step: 0, skipped: false }, tier: 1, party: null, meal: null, retro: false,
});

// Repairs the goal part of a save file. idOf maps old furniture ids to the new ones.
export function sanitizeGoals(data, raw, idOf = id => id) {
  const g = newGoals(raw?.first?.path === 'empty' ? 'empty' : 'built');
  if (!raw || typeof raw !== 'object') return { ...g, retro: true, first: { ...g.first, skipped: true } };
  for (const k of COUNTS) g.n[k] = whole(raw.n?.[k]);
  for (const k of HOLDS) g.hold[k] = whole(raw.hold?.[k], 1e6);
  const list = (v, ok) => (Array.isArray(v) ? [...new Set(v.filter(ok))] : []);
  g.acts = list(raw.acts, a => typeof a === 'string' && Object.hasOwn(data.actions, a));
  const folk = new Set((data.people.visitors || []).map(v => v.id));
  g.talked = list(raw.talked, v => folk.has(v));
  for (const d of data.goals.goals) {
    if (raw.done?.[d.id]) g.done[d.id] = Math.max(1, whole(raw.done[d.id], 1e6));
    if (g.done[d.id] && raw.claimed?.[d.id]) g.claimed[d.id] = Math.max(1, whole(raw.claimed[d.id], 1e6));
  }
  g.pin = data.goals.goals.some(d => d.id === raw.pin) && !g.claimed[raw.pin] ? raw.pin : null;
  g.hidden = Boolean(raw.hidden); g.retro = Boolean(raw.retro);
  g.first.step = whole(raw.first?.step, data.goals.onboarding[g.first.path].steps.length); g.first.skipped = Boolean(raw.first?.skipped);
  g.tier = Math.max(1, whole(raw.tier, data.goals.tiers.length));
  if (raw.party && typeof raw.party === 'object') g.party = { left: whole(raw.party.left, data.goals.party.minutes), sum: whole(raw.party.sum), cnt: whole(raw.party.cnt) };
  const table = raw.meal && typeof raw.meal === 'object' ? idOf(raw.meal.id) : null;
  if (table != null) g.meal = { id: table, eaters: list(raw.meal.eaters, i => Number.isInteger(i) && i >= 0 && i < 8) };
  return g;
}

// ---- what happened in the game ----
export function track(sim, type, d) {
  const g = sim.s.goals; if (!g) return;
  const n = g.n, s = sim.s;
  if (type === 'money') {
    if (d.amount > 0 && d.why !== 'sell' && d.why !== 'goal') {
      n.income += d.amount;
      if (sim.data.balance.freelance?.actions.includes(d.why)) n.freelance += d.amount;
    }
  } else if (type === 'done') {
    const c = s.people[d.pid]?.cur;
    if (!g.acts.includes(d.action)) g.acts.push(d.action);
    const guest = typeof c?.mate === 'string' ? sim.person(c.mate) : null;
    if (guest?.vid && !g.talked.includes(guest.vid)) g.talked.push(guest.vid);
    if (d.action === 'flirt') {
      const bond = guest ? s.neighbors[guest.vid]?.bond ?? 0 : s.bond;
      if (bond >= 70 && !sim.goalCaught) n.flirts++; // caught in the act is not a success
      sim.goalCaught = false;
    }
    if ((d.action === 'grab_plate' || d.action === 'take_plate') && g.meal && c?.obj === g.meal.id) {
      if (!g.meal.eaters.includes(d.pid)) g.meal.eaters.push(d.pid);
      if (s.people.every(p => g.meal.eaters.includes(p.id))) { n.meals++; g.meal = null; }
    }
  } else if (type === 'day') {
    const v = sim.houseValue();
    g.hold.v20 = v >= def(sim, 'hom_value_20k').need ? g.hold.v20 + 1 : 0;
    g.hold.v35 = v >= def(sim, 'hom_villa_king').need ? g.hold.v35 + 1 : 0;
    g.hold.lux = luxury(sim) >= 3 ? g.hold.lux + 1 : 0;
  } else if (type === 'lotMoved') { n.moves++; if (d.up) n.moveUp++; n.dug = 0; g.meal = null; }
  else if (type === 'poolChanged') { if (d.dig) n.dug++; else if (n.dug) n.dug--; }
  else if (type === 'called') { if (!g.talked.includes(d.vid)) g.talked.push(d.vid); }
  else if (type === 'mealServed') g.meal = d.onTable ? { id: d.tableId, eaters: [] } : null;
  else if (type === 'partyThrown') g.party = { left: sim.data.goals.party.minutes, sum: 0, cnt: 0 };
  else if (type === 'billPaid') { n.billRow++; n.billsPaid++; }
  else if (type === 'repo') n.billRow = 0;
  else if (type === 'jealousy') sim.goalCaught = true;
  else if (type === 'jobChanged') { if (d.job) n.jobs++; }
  else if (type === 'roomStyled' || type === 'floorPainted' || type === 'wallPainted') n.styled++;
  else if (type === 'petAdopted') { n.petsAdopted++; if (d?.fromStray) n.straysAdopted++; }
  else if (type === 'petContestResult') { if (d?.won && d?.isChamp) n.petChampWins++; }
  else {
    const k = { careerHop: 'hops', babyGrowUp: 'kids', burglarCaught: 'thieves', fireOut: 'fires', clownCheered: 'clowns', grimSpared: 'spared', ghostArrive: 'ghosts' }[type];
    if (k) n[k]++;
  }
  sim.goalDirty = true;
}

// Called by every simulation step. The house is looked at every ten game minutes, never every step.
export function tick(sim, dt) {
  if ((sim.goalT = (sim.goalT || 0) + dt) < EVERY) return;
  const g = sim.s.goals, home = g.party ? sim.s.people.filter(p => !p.away) : [];
  if (g.party) {
    if (home.length) { g.party.sum += home.reduce((a, p) => a + sim.mood(p), 0) / home.length; g.party.cnt++; }
    if ((g.party.left -= sim.goalT) <= 0) { if (g.party.cnt && g.party.sum / g.party.cnt >= sim.data.goals.party.mood) g.n.party++; g.party = null; }
  }
  sim.goalT = 0; evaluate(sim);
}

// ---- reading the house ----
const luxury = sim => LUXURY.filter(t => sim.s.objects.some(o => o.type === t)).length;
export const hasAction = (sim, action) => sim.s.objects.some(o => sim.item(o).actions.includes(action));
export function roomsOf(sim) {
  const g = sim.grid, room = new Int16Array(g.cols * g.rows), list = [];
  for (let y = 0; y < g.rows; y++) for (let x = 0; x < g.cols; x++) {
    if (room[g.k(x, y)] || !sim.indoor(x, y)) continue;
    const id = list.length + 1, q = [[x, y]]; room[g.k(x, y)] = id;
    for (let i = 0; i < q.length; i++) for (const [a, b] of g.around(q[i][0], q[i][1])) {
      if (room[g.k(a, b)] || !sim.indoor(a, b) || sim.doorAtEdge(q[i][0], q[i][1], a, b)?.kind === 'door') continue;
      room[g.k(a, b)] = id; q.push([a, b]);
    }
    list.push({ x, y, own: false, lit: false });
  }
  const at = (x, y) => (g.inside(x, y) ? list[room[g.k(x, y)] - 1] : null);
  for (const o of sim.s.objects) { const r = at(o.x, o.y); if (r) { if (o.own) r.own = true; if (sim.item(o).light && !o.broken) r.lit = true; } }
  for (const [k, kind] of Object.entries(sim.s.lot.openings)) if (kind === 'window') {
    const m = /^([hv]):(\d+),(\d+)$/.exec(k); if (!m) continue;
    for (const r of [at(+m[2], +m[3]), m[1] === 'h' ? at(+m[2], +m[3] - 1) : at(+m[2] - 1, +m[3])]) if (r) r.lit = true;
  }
  return list;
}
export function prestige(sim) {
  const s = sim.s, G = sim.data.goals;
  let sum = Object.keys(s.memories).length * G.memoryPts;
  for (const d of G.goals) sum += d.stages ? d.stages.reduce((a, [day, pts]) => a + (s.day >= day ? pts : 0), 0) : s.goals.done[d.id] ? d.pts : 0;
  return sum;
}
export const netWorth = sim => sim.s.money + sim.houseValue() - (sim.s.bills?.amount || 0);
export const isOpen = sim => { const f = sim.s.goals.first; return f.skipped || f.step >= path(sim).opensAfter; };
export const playable = (sim, d) => !(d.classic && sim.s.cozyMode);
export const waiting = sim => (isOpen(sim) ? sim.data.goals.goals.filter(d => sim.s.goals.done[d.id] && !sim.s.goals.claimed[d.id]) : []);

// How far one goal is: { have, need, ok, parts: [{ text, done }] }. memo keeps work that several goals share.
export function progress(sim, d, memo = {}) {
  const s = sim.s, g = s.goals, n = g.n, need = d.need, full = sim.householdCount() >= (sim.data.balance.householdMax ?? 4), hold = sim.data.goals.holdDays;
  const plain = (have, unit = '') => ({ have: Math.min(have, need), need, ok: have >= need, parts: [{ text: `ตอนนี้ ${fmt(Math.min(have, need))} จาก ${fmt(need)}${unit}`, done: have >= need }] });
  const every = parts => ({ have: parts.filter(p => p.done).length, need: parts.length, ok: parts.every(p => p.done), parts });
  const held = (have, days, text) => (have >= need
    ? { have: Math.min(days, hold), need: hold, ok: days >= hold, parts: [{ text, done: true }, { text: `ถือไว้ให้ครบ ${hold} วัน (${Math.min(days, hold)}/${hold})`, done: days >= hold }] }
    : { have: Math.max(0, have), need, ok: false, parts: [{ text, done: false }, { text: `ถือไว้ให้ครบ ${hold} วัน`, done: false }] });
  // buying and selling on the same day must not win: the finished room has to stay for one night
  const night = p => { const slept = p.ok && g.hold[d.metric] > 0 && s.day > g.hold[d.metric]; return { ...p, base: p.ok, ok: slept, ...(p.ok ? { have: slept ? 1 : 0, need: 1 } : {}), parts: [...p.parts, { text: 'อยู่แบบนี้ข้ามคืน 1 คืน', done: slept }] }; };
  const byBond = () => ({ have: Math.min(80, Math.floor(s.bond)), need: 80, ok: s.bond >= 80, parts: [{ text: 'บ้านเต็ม 4 คนแล้ว จึงใช้ความสัมพันธ์ในบ้านแทน', done: true }, { text: `ความสัมพันธ์ในบ้าน ${Math.floor(s.bond)} จาก 80`, done: s.bond >= 80 }] });
  const top = Math.floor(Math.max(0, ...s.people.flatMap(p => Object.values(p.skills))));
  const friends = () => Object.entries(s.neighbors).filter(([id, b]) => !b.married && b.bond >= (sim.data.balance.work.friendBond ?? 50) && g.talked.includes(id)).length;
  switch (d.metric) {
    case 'count': return plain(n[d.key] || 0, d.key === 'income' || d.key === 'freelance' ? ' บ.' : '');
    case 'promoted': return plain(s.stats.promoted || 0, ' ครั้ง');
    case 'rank': return plain(Math.max(0, ...s.people.map(p => p.job?.level || 0)), ' ขั้น');
    case 'room': {
      const list = (memo.rooms ??= roomsOf(sim)).map(r => ({ ...r, score: r.score ??= sim.roomScoreAt(r.x, r.y, true) })), fit = r => [r.score >= need, r.lit, r.own];
      const best = list.sort((a, b) => fit(b).filter(Boolean).length - fit(a).filter(Boolean).length || b.score - a.score)[0], f = best ? fit(best) : [false, false, false];
      return night({ have: Math.min(need, best?.score || 0), need, ok: f.every(Boolean), parts: [{ text: `ความสวยห้อง ${best?.score || 0} จาก ${need}`, done: f[0] }, { text: 'มีโคมไฟหรือหน้าต่าง', done: f[1] }, { text: 'มีของที่ซื้อเองอย่างน้อย 1 ชิ้น', done: f[2] }] });
    }
    case 'pool': {
      const cells = s.lot.pool.length, ladder = s.objects.filter(o => sim.item(o).poolLadder), board = s.objects.filter(o => sim.item(o).poolBoard);
      const selfBuilt = n.dug > 0 || [...ladder, ...board].some(o => o.own);
      const core = [{ text: `สระ 6 ช่อง (มี ${cells})`, done: cells >= 6 }, { text: 'บันไดสระ', done: ladder.length > 0 }, { text: 'สปริงบอร์ด', done: board.length > 0 }];
      const have = core.filter(p => p.done).length;
      return night({ have, need: 3, ok: have === 3 && selfBuilt, parts: [...core, { text: 'ขุดหรือวางเองอย่างน้อย 1 อย่าง', done: selfBuilt }] });
    }
    case 'value': { const v = memo.value ??= sim.houseValue(); return held(v, g.hold[d.key], `มูลค่าบ้าน ${fmt(v)} จาก ${fmt(need)} บ.`); }
    case 'luxury': { const v = luxury(sim); return held(v, g.hold.lux, `ของหรู ${v} จาก ${need} อย่าง`); }
    case 'villa': {
      const lots = sim.data.home.neighborhood || [], price = lots.find(l => l.id === s.lotId)?.price || 0, target = lots.find(l => l.id === 'lot_villa'), villa = target?.price ?? 24500;
      if (n.moves && price >= villa) return { have: 1, need: 1, ok: true, parts: [{ text: 'ย้ายเข้าวิลล่าแล้ว', done: true }] };
      const v = memo.value ??= sim.houseValue(), r = held(v, g.hold.v35, `หรือบ้านมีมูลค่า ${fmt(v)} จาก ${fmt(need)} บ.`);
      return { ...r, parts: [{ text: `ย้ายเข้า${target?.name || 'วิลล่า'}`, done: false }, ...r.parts] };
    }
    case 'friends': return plain(friends(), ' คน');
    case 'party': return g.party && !n.party ? { ...plain(0), parts: [{ text: 'จัดปาร์ตี้แล้ว', done: true }, { text: `งานจบใน ${Math.ceil(g.party.left / 60)} ชั่วโมง อารมณ์เฉลี่ยตอนนี้ ${g.party.cnt ? Math.round(g.party.sum / g.party.cnt) : 0} จาก ${sim.data.goals.party.mood}`, done: false }] } : { ...plain(n.party), parts: [{ text: 'จัดปาร์ตี้จากสมุดเพื่อนบ้าน', done: n.party > 0 }, { text: `ทุกคนอารมณ์ดีเฉลี่ย ${sim.data.goals.party.mood} จนงานจบ`, done: n.party > 0 }] };
    case 'love': {
      const near = n.flirts > 0 || s.bond >= 70 || Object.values(s.neighbors).some(b => b.bond >= 70);
      return every([{ text: 'มีคนที่สนิทกัน 70 ขึ้นไป', done: near }, { text: 'จีบสำเร็จโดยไม่โดนจับได้', done: n.flirts > 0 }]);
    }
    case 'married': return Object.values(s.neighbors).some(b => b.married) ? plain(1) : full ? byBond() : plain(0);
    case 'child': {
      if (n.kids) return plain(need, ' วัน');
      const babies = s.objects.filter(o => o.baby);
      return full && !babies.length ? byBond() : plain(Math.min(need - 1, Math.max(0, ...babies.map(o => o.baby.days || 0))), ' วัน');
    }
    case 'honor': {
      if (s.stats.honors || !full || s.people.some(p => p.age === 'child')) return plain(s.stats.honors || 0);
      const wit = Math.floor(Math.max(...s.people.map(p => p.skills.wit || 0)));
      return { have: Math.min(wit, 8), need: 8, ok: wit >= 8, parts: [{ text: 'บ้านเต็มและไม่มีเด็ก จึงใช้ทักษะความรู้แทน', done: true }, { text: `ความรู้สูงสุดในบ้าน ${wit} จาก 8`, done: wit >= 8 }] };
    }
    case 'skill': return plain(top, ' ระดับ');
    case 'allSkills': return every(Object.entries(sim.data.balance.skills).map(([k, name]) => { const best = Math.floor(Math.max(0, ...s.people.map(p => p.skills[k] || 0))); return { text: `${name} ${best} จาก 10`, done: best >= 10 }; }));
    case 'clothes': return plain(s.wardrobe.length, ' ชิ้น');
    case 'acts': return plain(g.acts.length, ' อย่าง');
    case 'petBond': {
      const best = Math.floor(Math.max(0, ...(s.pets || []).flatMap(p => [p.needs?.bond || 0, ...Object.values(p.bonds || {})])));
      return plain(best);
    }
    case 'day': return { ...plain(s.day, ' วัน'), parts: d.stages.map(([day, pts]) => ({ text: `วันที่ ${day} ได้ ${pts} แต้ม`, done: s.day >= day })) };
    default: return { have: 0, need, ok: false, parts: [] };
  }
}

// One first step: { have, need, ok }.
function firstStep(sim, check, memo) {
  const s = sim.s, g = s.goals, all = list => ({ have: list.filter(Boolean).length, need: list.length, ok: list.every(Boolean) });
  if (check === 'room') return all([(memo.rooms ??= roomsOf(sim)).length > 0, Object.values(s.lot.openings).some(k => k === 'door' || k === 'archway')]);
  if (check === 'basics') return all(['sleep', 'snack', 'use_toilet'].map(a => hasAction(sim, a)));
  if (check === 'light') return all([(memo.rooms ??= roomsOf(sim)).some(r => r.lit)]);
  if (check === 'income') return all([g.n.jobs > 0 || s.stats.worked > 0 || g.n.freelance > 0]);
  if (check === 'talk') return all([s.stats.visits > 0]);
  if (check === 'meal') return all([g.acts.some(a => SNACKS.includes(a))]);
  if (check === 'decor') return all([s.stats.bought > 0 || g.n.styled > 0]);
  return all([g.n.billsPaid > 0]);
}

function pay(sim, cash) { sim.s.money += cash; sim.goalPaid = (sim.goalPaid || 0) + cash; sim.emit('money', { amount: cash, why: 'goal' }); }

export function evaluate(sim) {
  const s = sim.s, g = s.goals, G = sim.data.goals, memo = {}, before = isOpen(sim);
  if (g.retro) lookBack(sim);
  const { steps } = path(sim);
  while (!g.first.skipped && g.first.step < steps.length && firstStep(sim, steps[g.first.step].check, memo).ok) {
    const st = steps[g.first.step++]; pay(sim, st.cash);
    sim.emit('goalStep', { title: st.title, cash: st.cash, next: steps[g.first.step]?.title || '' });
  }
  const found = [];
  for (const d of G.goals) if (!g.done[d.id] && playable(sim, d)) {
    const p = progress(sim, d, memo);
    if ('base' in p) g.hold[d.metric] = p.base ? g.hold[d.metric] || s.day : 0;
    if (p.ok) { g.done[d.id] = s.day; found.push(d); }
  }
  if (g.retro) { g.retro = false; if (found.length) sim.emit('goalsRetro', { n: found.length }); }
  else if (isOpen(sim) && !before) sim.emit('goalsOpen', { n: waiting(sim).length });
  else if (before) for (const d of found) sim.emit('goalDone', { id: d.id, title: d.title });
  const pts = prestige(sim), worth = netWorth(sim), done = Object.keys(g.done).length, was = g.tier;
  while (g.tier < G.tiers.length) {
    const t = G.tiers[g.tier];
    if (!((pts >= t.pts && worth >= (t.worth || 0)) || (t.orDay && s.day >= t.orDay && done >= t.orGoals))) break;
    g.tier++;
  }
  if (g.tier > was) sim.emit('tierUp', { tier: g.tier, name: G.tiers[g.tier - 1].name });
  if (!g.pin || g.claimed[g.pin]) g.pin = suggest(sim, memo);
  sim.goalDirty = false;
}

// An old save has no counters. Only facts that the save still shows are counted, nothing is guessed.
function lookBack(sim) {
  const s = sim.s, g = s.goals, n = g.n, lots = sim.data.home.neighborhood || [];
  for (const [id, b] of Object.entries(s.neighbors)) if (b.visited > 0 && !g.talked.includes(id)) g.talked.push(id);
  for (const o of s.objects) if (o.boughtDay > 1) o.own = true;
  if (s.day > 1) g.hold.room = g.hold.pool = 1;
  if (s.stats.babies && s.people.some(p => p.age === 'child')) n.kids = Math.max(n.kids, 1);
  if (s.day > 1 && (lots.find(l => l.id === s.lotId)?.price || 0) > (sim.data.balance.build?.startingFund ?? 20000)) n.moves = n.moveUp = 1; // too dear for a first home
  n.income = Math.max(n.income, netWorth(sim) - (sim.data.balance.build?.startingFund ?? 20000), 0);
  if ((s.pets || []).length > 0) n.petsAdopted = Math.max(n.petsAdopted, s.pets.length);
  if (s.petShow?.goldCollar) n.petChampWins = Math.max(n.petChampWins, 1);
}

// The closest goal that a player can work on; a waiting reward comes first.
function suggest(sim, memo = {}) {
  const g = sim.s.goals, open = sim.data.goals.goals.filter(d => !g.claimed[d.id] && playable(sim, d) && !d.stages);
  const ready = open.find(d => g.done[d.id]); if (ready) return ready.id;
  let best = null, top = -1;
  for (const d of open) { const p = progress(sim, d, memo), r = p.need ? p.have / p.need : 0; if (r > top) { top = r; best = d.id; } }
  return best ?? 'chs_day_100';
}

// ---- what the player can do ----
export function claim(sim, id) {
  const g = sim.s.goals, d = def(sim, id);
  if (!d || !g.done[id]) return { ok: false, reason: 'ยังทำไม่ครบ' };
  if (g.claimed[id]) return { ok: false, reason: 'รับไปแล้ว' };
  g.claimed[id] = sim.s.day;
  if (d.cash) pay(sim, d.cash);
  if (g.pin === id) g.pin = suggest(sim);
  return { ok: true, id, title: d.title, cash: d.cash || 0, prize: d.prize?.name || null };
}
export function pin(sim, id) {
  const g = sim.s.goals;
  if (g.pin === id && !g.hidden) { g.hidden = true; return { ok: true, pinned: false }; }
  if (!def(sim, id) || g.claimed[id]) return { ok: false };
  g.pin = id; g.hidden = false; return { ok: true, pinned: true };
}
export const hide = (sim, on = true) => { sim.s.goals.hidden = on; };
export function skipFirst(sim) { const was = isOpen(sim); sim.s.goals.first.skipped = true; evaluate(sim); return { ok: true, opened: !was, n: waiting(sim).length }; }

// ---- ready numbers for the screen ----
export function view(sim, d, memo = {}) {
  const g = sim.s.goals, p = progress(sim, d, memo), done = Boolean(g.done[d.id]);
  return { id: d.id, cat: d.cat, title: d.title, hint: d.hint, pts: d.pts, cash: d.cash || 0, prize: d.prize?.name || '', classic: Boolean(d.classic), off: !playable(sim, d) && !done,
    have: done ? p.need : p.have, need: p.need, parts: done ? p.parts.map(x => ({ ...x, done: true })) : p.parts, state: g.claimed[d.id] ? 'claimed' : done ? 'ready' : 'open' };
}
export const views = (sim, cat) => { const memo = {}; return sim.data.goals.goals.filter(d => !cat || d.cat === cat).map(d => view(sim, d, memo)); };
export function first(sim) {
  const g = sim.s.goals, { steps, opensAfter } = path(sim), now = g.first.step;
  if (g.first.skipped || now >= steps.length) return null;
  const p = firstStep(sim, steps[now].check, {});
  return { steps, now, opensAfter, have: p.have, need: p.need };
}
// What the bar on top shows: the first step, then the pinned goal, or null when the player hid it.
export function bar(sim) {
  const g = sim.s.goals; if (g.hidden) return null;
  const f = isOpen(sim) ? null : first(sim);
  if (f) return { id: 'first', title: f.steps[f.now].title, have: f.have, need: f.need, state: 'open' };
  const d = def(sim, g.pin); return d && !g.claimed[d.id] ? view(sim, d) : null;
}
export function family(sim) {
  const g = sim.s.goals, t = sim.data.goals.tiers[g.tier];
  return { tier: g.tier, prestige: prestige(sim), worth: netWorth(sim), next: t ? { pts: t.pts, worth: t.worth || 0, alt: t.orDay ? `หรืออยู่ครบ ${t.orDay} วันและพิชิต ${t.orGoals} เป้าหมาย (${Object.keys(g.done).length}/${t.orGoals})` : '' } : null };
}
export function hasReward(sim, goalIds) {
  const claimed = sim.s.goals?.claimed || {};
  return Array.isArray(goalIds) ? goalIds.some(id => Boolean(claimed[id])) : Boolean(claimed[goalIds]);
}
export function legacyStats(sim, over = false) {
  const s = sim.s, g = s.goals || newGoals(), jobs = sim.data.people.jobs || {}, visitors = sim.data.people.visitors || [];
  let topJob = 'ยังไม่มีงานประจำ', topRank = 0;
  for (const p of s.people) {
    if (p.job?.level > topRank && jobs[p.job.id]) {
      topRank = p.job.level;
      const r = jobs[p.job.id].ranks[Math.min(jobs[p.job.id].ranks.length - 1, topRank - 1)];
      topJob = `${r?.title || jobs[p.job.id].name} ขั้น ${topRank}`;
    }
  }
  let topFriend = 'ยังไม่มีเพื่อนสนิท', topBond = -101;
  for (const [vid, nb] of Object.entries(s.neighbors || {})) {
    if ((nb?.bond ?? -101) > topBond) {
      topBond = nb.bond;
      const v = visitors.find(x => x.id === vid);
      if (v) topFriend = `${v.name} (${Math.round(topBond)})`;
    }
  }
  if (topBond < 15) topFriend = 'ยังไม่มีเพื่อนสนิท';
  const doneCount = Object.keys(g.done || {}).length;
  const E = sim.data.goals.epithets;
  const epithet = g.n.income >= 50000 ? E.rich
    : (g.n.fires + g.n.thieves + g.n.spared) >= 3 ? E.survivor
    : g.n.party >= 1 || topBond >= 80 ? E.loved
    : Math.max(0, ...s.people.flatMap(p => Object.values(p.skills || {}))) >= 8 ? E.skilled
    : E.warm;
  return {
    family: s.familyName || sim.data.people.defaultFamilyName,
    tier: g.tier || 1,
    title: epithet,
    days: s.day || 1,
    earned: g.n?.income || 0,
    worth: netWorth(sim),
    job: topJob,
    friend: topFriend,
    goals: doneCount,
    total: sim.data.goals.goals.length,
    over: Boolean(over),
  };
}
