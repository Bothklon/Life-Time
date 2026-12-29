// บอตปล่อยให้ทุกคนใช้ชีวิตเอง แล้วรายงานสมดุล: npm run sim -- <วัน> <จำนวนบ้าน>
import { load } from './load.mjs';
import { Sim, freshState } from '../src/logic/sim.js';
const data = load(), days = Number(process.argv[2]) || 14, homes = Number(process.argv[3]) || 20, rows = [], used = {};
let low = 0, n = 0;
for (let h = 0; h < homes; h++) {
  const sim = new Sim(data, freshState(data, undefined, 100 + h));
  for (let m = 0; m < days * 1440; m += 5) { sim.advance(5); if (sim.s.bills && sim.s.money >= sim.s.bills.amount) sim.payBills(); for (const p of sim.s.people) { n++; if (Math.min(...Object.values(p.needs)) < 5) low++; } for (const e of sim.drain()) if (e.type === 'begin') used[e.action] = (used[e.action] || 0) + 1; }
  rows.push({ money: sim.s.money, bond: Math.round(sim.s.bond), mood: Math.round(sim.s.people.reduce((a, p) => a + sim.mood(p), 0) / sim.s.people.length), memories: Object.keys(sim.s.memories).length });
}
const avg = k => Math.round(rows.reduce((a, r) => a + r[k], 0) / homes);
console.log(JSON.stringify({ days, homes, money: avg('money'), minMoney: Math.min(...rows.map(r => r.money)), bond: avg('bond'), mood: avg('mood'), memories: avg('memories'), needNearZero: `${(low / n * 100).toFixed(1)}%`, perDay: Object.fromEntries(Object.entries(used).map(([k, v]) => [k, +(v / homes / days).toFixed(2)])) }, null, 1));
