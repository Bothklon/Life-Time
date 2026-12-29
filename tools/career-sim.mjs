// จำลองระบบงาน 30 วัน: npm run sim:career -- <วัน> <จำนวนบ้าน>
// "ผู้เล่นใส่ใจ" = ฝึกทักษะ โทรหาเพื่อน และดูแลความต้องการในเวลาว่าง
import { load } from './load.mjs';
import { Sim, freshState } from '../src/logic/sim.js';
const data = load(), days = Number(process.argv[2]) || 30, homes = Number(process.argv[3]) || 4, only = process.argv[4]; // only = ลำดับฉาก 0-2 ใช้แยกรันพร้อมกัน
const [A, B] = data.people.start, kid = i => ({ ...A, name: `เด็ก${i}`, age: 'child', job: undefined });
const TRAIN = { body: ['workout', 'exercise'], craft: ['paint'], cook: ['cook'], garden: ['tend', 'water', 'harvest', 'sow'], charisma: ['practice_speech', 'mirror'], wit: ['read', 'study'] };
for (const [k] of Object.entries(TRAIN)) TRAIN[k] = Object.entries(data.actions).filter(([, a]) => a.skill === k && !a.hidden).map(([id]) => id);
const scenes = {
  'Classic: ผู้ใหญ่ 1 (military) + เด็ก 3': { preset: 'classic', people: [{ ...A, age: 'adult' }, kid(1), kid(2), kid(3)], jobs: ['military'] },
  'Cozy: ผู้ใหญ่ 2 politics/military': { preset: 'cozy', people: [{ ...A, age: 'adult' }, { ...B, age: 'adult' }], jobs: ['politics', 'military'] },
  'Classic: ผู้ใหญ่ 2 กะดึก medicine/crime': { preset: 'classic', people: [{ ...A, age: 'adult' }, { ...B, age: 'adult' }], jobs: ['medicine', 'crime'] },
};
// วางของฝึกทักษะเฉพาะจุดที่ทุกคนยังเดินถึงของเดิมได้ครบ (เหมือนผู้เล่นที่จัดบ้านเป็น)
const reach = s => { const p = s.person(0), f = s.grid.flood(Math.round(p.x), Math.round(p.y)); return s.s.objects.filter(o => s.item(o).actions.length && s.route(p, f, o, false)).length; };
const furnish = (s, t) => {
  const before = reach(s), all = s.s.money;
  for (let y = 0; y < data.home.rows; y++) for (let x = 0; x < data.home.cols; x++) for (let q = 0; q < 4; q++) {
    s.s.money += 5000; const r = s.buy(t, x, y, q);
    if (r.ok && reach(s) > before) { s.s.money = all; return; }
    if (r.ok) s.sell(r.id); s.s.money = all;
  }
};
const care = (s, p) => {
  if (p.away || p.cur && !p.cur.auto || p.queue.length || s.carpoolActive(p) || s.schoolBusActive(p)) return;
  const low = Object.entries(p.needs).sort((a, b) => a[1] - b[1])[0]; if (low[1] < 45) return; // needs first: the game's own AI handles them
  const can = ids => { for (const id of ids) for (const o of s.s.objects) if (s.item(o).actions.includes(id) && !s.blocked(p, id, o) && s.order(p.id, id, { obj: o.id }).ok) return true; return false; };
  if (p.age === 'child') { if (!p.school.homeworkDone) can(['homework']); return; }
  if (!p.job) return;
  const req = s.promoReq(p); if (!req) return;
  if (req.friendsNow < req.friends || Object.values(s.s.neighbors).some(n => n.bond >= 50 && s.s.day - n.lastContactDay >= 2)) if (can(['call_friend'])) return;
  const need = req.skills.filter(x => x.now < x.need); for (const x of need) if (can(TRAIN[x.id])) return;
};
for (const [name, sc] of Object.entries(scenes).filter((_, i) => only === undefined || i === Number(only))) for (const careful of [true, false]) {
  const r = { mood: [], minMood: [], lvl: [], money: [], military: 0, fired: 0, missed: 0, demoted: 0, promoted: 0, crisis: {}, stuck: 0 };
  for (let h = 0; h < homes; h++) {
    const s = new Sim(data, freshState(data, sc.people, 100 + h, sc.preset));
    sc.jobs.forEach((id, i) => { s.person(i).job = { id, level: 1, xp: 0, from: 2, streak: 0, top: 0, hopAt: 0 }; });
    if (careful) for (const t of ['gym_bench', 'mirror', 'bookshelf', 'computer', 'easel', 'chess']) if (data.catalog.items[t]) furnish(s, t);
    let daily = [], run = 0;
    for (let m = 0; m < days * 1440; m += 5) {
      s.advance(5); if (careful && m % 10 === 0) for (const p of s.s.people) care(s, p);
      if (s.s.bills && s.s.money >= s.s.bills.amount) s.payBills();
      for (const o of s.s.objects) if (o.broken && s.s.money > 150 && !s.s.npcs.length) { s.callRepairman?.(); break; }
      for (const e of s.drain()) {
        if (e.type === 'militarySchool' && e.taken) r.military++;
        if (e.type === 'workMissed') r[e.penalty === 'fired' ? 'fired' : 'missed']++;
        if (e.type === 'demoted') r.demoted++; if (e.type === 'promoted') r.promoted++;
        if (['rescue', 'grimArrive', 'shocked', 'fireStarted', 'routeFail'].includes(e.type)) r.crisis[e.type] = (r.crisis[e.type] || 0) + 1;
      }
      daily.push(Math.min(...s.s.people.map(p => s.mood(p))));
      if (daily.length === 288) { const best = Math.max(...daily), avg = daily.reduce((a, b) => a + b) / 288; r.mood.push(avg); r.minMood.push(Math.min(...daily)); run = best < 35 ? run + 1 : 0; r.stuck = Math.max(r.stuck, run); daily = []; }
    }
    r.lvl.push(sc.jobs.map((_, i) => s.person(i)?.job?.level ?? 0).join('/')); r.money.push(s.s.money);
  }
  const avg = a => Math.round(a.reduce((x, y) => x + y, 0) / a.length);
  console.log(JSON.stringify({ scene: name, careful, days, homes, avgWorstMood: avg(r.mood), avgDailyLow: avg(r.minMood), longestGloomyDays: r.stuck, ranks: r.lvl.join(' '), money: avg(r.money), minMoney: Math.min(...r.money), missed: r.missed, fired: r.fired, demoted: r.demoted, promoted: r.promoted, sentToMilitarySchool: r.military, crisis: r.crisis }));
}
