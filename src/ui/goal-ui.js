// Goal System screens as HTML strings only: no game rules here. The caller supplies ready numbers and handles data-act.
// goal = { id, title, hint, icon, pts, cash, prize, have, need, state: 'open'|'ready'|'claimed', classic, money, parts:[{text,done}] }
import { icon } from '../render/icons.js';

export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const n = v => Math.round(v).toLocaleString('en-US');
const short = v => (v >= 10000 ? `${Math.floor(v / 1000)}k` : n(v));
export const CATS = [['work', 'การงาน', 'bag'], ['home', 'บ้าน', 'home'], ['folk', 'ผู้คน', 'folks'], ['skill', 'ทักษะ', 'sprout'], ['legend', 'ตำนาน', 'flame']];
let TIERS = []; // names come from data/goals.json
export const useTiers = tiers => { TIERS = tiers.map(t => t.name); };

const pct = g => Math.max(0, Math.min(1, g.need ? g.have / g.need : 0));
const bar = g => `<i class="g-bar" style="--p:${pct(g).toFixed(3)}"></i>`; // scaleX only, so live progress never causes layout
const prize = g => [g.cash ? `<b class="g-baht">+${n(g.cash)}\u00a0บ.</b>` : '', g.prize ? `${icon('gift', 16)}${esc(g.prize)}` : ''].filter(Boolean).join(' ');

// Replaces button.goal inside .time. Pass null when the player hid the bar: the scene gets the space back.
export function pinBar(g) {
  if (!g) return '';
  if (g.state === 'ready') return `<button class="goal g-pin is-ready" data-act="goalPinOpen" aria-label="${esc(g.title)} สำเร็จแล้ว แตะเพื่อรับรางวัล"><b>${esc(g.title)}</b><span>${icon('gift', 18)}แตะรับรางวัล</span></button>`;
  return `<button class="goal g-pin" data-act="goalPinOpen" aria-label="เป้าหมาย ${esc(g.title)} ${n(g.have)} จาก ${n(g.need)} แตะดูรายละเอียด"><b>${esc(g.title)}</b><span>${bar(g)}<em>${short(g.have)}/${short(g.need)}</em></span></button>`;
}
// The dock book button: same size, only a dot is added.
export const bookButton = waiting => `<button class="sq lbl g-book" data-act="book" aria-label="สมุดเป้าหมายและความทรงจำ${waiting ? ` มีรางวัลรอ ${waiting} ข้อ` : ''}">${icon('book')}<span>สมุด</span>${waiting ? '<i class="g-dot"></i>' : ''}</button>`;

export const tabs = (on, waiting) => `<div class="g-tabs" role="tablist">${[['goals', 'เป้าหมาย'], ['memories', 'ความทรงจำ'], ['album', 'อัลบั้ม']].map(([id, t]) => `<button role="tab" data-act="bookTab" data-id="${id}" aria-selected="${id === on}">${t}${id === 'goals' && waiting ? `<i class="g-dot"></i><span class="g-sr">มีรางวัลรอ ${waiting} ข้อ</span>` : ''}</button>`).join('')}</div>`;

// Six paper badges: the same little house grows one layer per tier, so rank reads by shape and not by colour alone.
export function tierBadge(t, size = 56) {
  const p = (d, c, extra = '') => `<path d="${d}" fill="#161b33" opacity=".28" transform="translate(1 2)"/><path d="${d}" fill="${c}" stroke="#fff8ee" stroke-width="1.300" stroke-linejoin="round" ${extra}/>`;
  const disc = ['#cbb48c', '#8fb59a', '#e0a184', '#7fa3bf', '#5d5a92', '#8c3f3a'][t - 1], wall = t === 1 ? '#c99a63' : '#fbeed2', roof = ['', '#5d8f72', '#b84f36', '#31456a', '#6b4a86', '#d9a441'][t - 1];
  const s = [];
  if (t >= 5) s.push(p('M32 1l5 6 7-3 2 8 8 0-1 8 8 3-4 7 4 7-8 3 1 8-8 0-2 8-7-3-5 6-5-6-7 3-2-8-8 0 1-8-8-3 4-7-4-7 8-3-1-8 8 0 2-8 7 3z', t === 6 ? '#f0c25c' : '#e9d9ae'));
  s.push(p('M32 6C48 5 58 17 57 31 58 46 47 57 32 57 17 58 6 46 7 31 6 17 17 6 32 6z', disc));
  if (t === 1) s.push(p('M17 28 32 22 47 28V44L32 50 17 44z', wall), p('M17 28 9 22 25 17 32 22z', '#e0b987'), p('M47 28 55 22 39 17 32 22z', '#d3a873'), '<path d="M32 22V50M17 28 32 34 47 28" fill="none" stroke="#8a5f38" stroke-width="1.300"/>');
  else {
    s.push(p('M19 30H45V47H19z', wall), p('M14 31 32 16 50 31 46 34H18z', roof), '<path d="M29 47V38H35V47z" fill="#8a5a3b"/><path d="M22 36h5v5h-5zM37 36h5v5h-5z" fill="#f6cf6a"/>');
    if (t === 3) s.push(p('M32 30C26 26 26 21 29.500 21 31 21 32 23 32 23S33 21 34.500 21C38 21 38 26 32 30z', '#f6b9a3'));
    if (t === 4) s.push(p('M10 41 54 41 50 49 46 42 41 50 36 42 32 51 28 42 23 50 18 42 14 49z', '#f0c25c'));
    if (t === 5) s.push(...[[20, 49], [44, 49], [32, 50]].map(([x, y]) => p(`M${x - 6} ${y}a6 5 0 1 0 12 0a6 5 0 1 0-12 0z`, '#f0c25c')));
    if (t === 6) s.push(p('M21 17 26 21 32 11 38 21 43 17 41 27H23z', '#f8d983'), '<circle cx="32" cy="22.500" r="2" fill="#b84f36"/>', p('M13 38C10 47 16 53 26 53 23 48 18 47 17 39zM51 38C54 47 48 53 38 53 41 48 46 47 47 39z', '#6d9a6b'));
  }
  return `<svg class="g-badge" viewBox="0 0 64 64" width="${size}" height="${size}" role="img" aria-label="ระดับ ${t} ${TIERS[t - 1]}">${s.join('')}</svg>`;
}
// fam = { tier, prestige, worth, next: { pts, worth, alt } | null }
export function familyCard(f) {
  const N = f.next, lines = !N ? '<small>ถึงระดับสูงสุดแล้ว</small>'
    : `<small>ระดับถัดไป: ${TIERS[f.tier]}</small><div class="g-needs"><span class="${f.prestige >= N.pts ? 'ok' : ''}">${icon(f.prestige >= N.pts ? 'tick' : 'star', 16)}${n(f.prestige)}/${n(N.pts)} แต้ม</span>${N.worth ? `<span class="${f.worth >= N.worth ? 'ok' : ''}"><u>และ</u>${icon(f.worth >= N.worth ? 'tick' : 'coin', 16)}${short(f.worth)}/${short(N.worth)} บ.</span>` : ''}</div>${N.alt ? `<small>${esc(N.alt)}</small>` : ''}`;
  return `<section class="g-family">${tierBadge(f.tier, 64)}<div><b>${TIERS[f.tier - 1]}</b>${lines}</div></section>`;
}
// steps = [{ title, hint, cash, done }]; now = index of the current step
export function onboarding(steps, now, opensAfter = steps.length) {
  const s = steps[now];
  return `<section class="g-first"><div class="g-first-top"><b>ตั้งต้นวันแรก</b><button class="g-link" data-act="goalSkip">ข้ามทั้งหมด</button></div>
    <ol>${steps.map((x, i) => `<li class="${i < now ? 'done' : i === now ? 'now' : ''}" ${i === now ? 'aria-current="step"' : ''}><i>${i < now ? icon('tick', 16) : i + 1}</i><span class="g-sr">${esc(x.title)}</span></li>`).join('')}</ol>
    <div class="g-first-now"><div><b>${esc(s.title)}</b><small>${esc(s.hint)}</small></div><span class="g-cash">+${n(s.cash)}\u00a0บ.</span></div>
    ${now === opensAfter - 1 ? '<small class="g-unlock">จบขั้นนี้แล้วหน้าเป้าหมายชีวิตจะเปิด</small>' : ''}</section>`;
}
export const catChips = (on, waiting = {}) => `<div class="g-cats" role="group" aria-label="หมวดเป้าหมาย">${CATS.map(([id, t, ic]) => `<button data-act="goalCat" data-id="${id}" aria-pressed="${id === on}">${icon(ic, 22)}<span>${t}</span>${waiting[id] ? '<i class="g-dot"></i>' : ''}</button>`).join('')}</div>`;

export function goalRow(g, pinned) {
  const side = g.state === 'claimed' ? `<span class="g-stamp">${icon('tick', 18)}ได้แล้ว</span>`
    : g.state === 'ready' ? `<button class="reward" data-act="goalClaim" data-id="${g.id}">รับ<span class="g-sr">รางวัล ${esc(g.title)}</span></button>`
    : `<button class="sq g-pinbtn" data-act="goalPin" data-id="${g.id}" aria-pressed="${pinned}" aria-label="${pinned ? 'เลิกปักหมุด' : 'ปักหมุด'} ${esc(g.title)}">${icon('pin', 20)}</button>`;
  return `<li class="g-row is-${g.state}"><div class="g-main"><b>${esc(g.title)}</b>${g.classic ? '<span class="g-classic">โหมดคลาสสิก</span>' : ''}<small>${g.state === 'claimed' && g.prize ? `ปลดล็อก ${esc(g.prize)} แล้ว` : esc(g.hint)}</small>${g.state === 'open' && g.need > 1 ? `<span class="g-prog">${bar(g)}<em>${short(g.have)}/${short(g.need)}</em></span>` : ''}<span class="g-prize"><span>${icon('star', 16)}${g.pts} แต้ม</span><span>${prize(g)}</span></span></div>${side}</li>`;
}
export const goalList = (goals, pinnedId) => `<ul class="g-list">${[...goals].sort((a, b) => ['ready', 'open', 'claimed'].indexOf(a.state) - ['ready', 'open', 'claimed'].indexOf(b.state)).map(g => goalRow(g, g.id === pinnedId)).join('')}</ul>`;

// Opened from the bar on top.
export const pinWindow = g => `<div class="g-win"><p>${esc(g.hint)}</p><div class="g-big">${bar(g)}<em>${n(g.have)}/${n(g.need)}</em></div>
  <ul class="g-parts">${g.parts.map(p => `<li class="${p.done ? 'ok' : ''}"><i>${p.done ? icon('tick', 16) : ''}</i>${esc(p.text)}</li>`).join('')}</ul>
  <div class="g-prize"><span>${icon('star', 16)}${g.pts} แต้ม</span><span>${prize(g)}</span></div>
  <div class="g-two"><button class="main" data-act="goalChange">${icon('pin', 18)}เปลี่ยนเป้าหมาย</button><button data-act="goalHide">${icon('hide', 18)}ซ่อนแถบ</button></div>
  <small class="g-tip">ซ่อนแล้วเปิดคืนได้ในสมุด โดยปักหมุดข้อไหนก็ได้</small></div>`;

// stats = { family, tier, title, days, earned, worth, job, friend, goals, total, over }.
export const legacy = s => `<div class="g-legacy${s.over ? ' is-over' : ''}"><div class="g-hero">${tierBadge(s.tier, 104)}</div>
  <h2>${s.over ? 'เรื่องเล่าของบ้านนี้' : 'ครบ 100 วันแล้ว'}</h2><p>${String(s.family || '').startsWith('บ้าน') ? esc(s.family) : `บ้าน${esc(s.family)}`} · ${TIERS[s.tier - 1]}</p>${s.title ? `<span class="g-epithet">${esc(s.title)}</span>` : ''}
  <dl><div><dt>${icon('clock', 18)}อยู่ด้วยกันมา</dt><dd>${n(s.days)} วัน</dd></div><div><dt>${icon('coin', 18)}เงินที่หาได้ทั้งหมด</dt><dd>${n(s.earned)} บ.</dd></div><div><dt>${icon('home', 18)}มูลค่าสุทธิครอบครัว</dt><dd>${n(s.worth ?? 0)} บ.</dd></div><div><dt>${icon('bag', 18)}อาชีพสูงสุด</dt><dd>${esc(s.job)}</dd></div><div><dt>${icon('heart', 18)}เพื่อนบ้านที่สนิทสุด</dt><dd>${esc(s.friend)}</dd></div><div><dt>${icon('star', 18)}เป้าหมายที่พิชิต</dt><dd>${s.goals}/${s.total} ข้อ</dd></div></dl>
  ${s.over ? '' : '<button class="main" data-act="shut">เล่นบ้านนี้ต่อ</button>'}<button class="${s.over ? 'main' : ''}" data-act="legacyNew">เริ่มครอบครัวใหม่ในย่านเดิม</button></div>`;

// Extra line for a reward card on the buy shelf (.shelf button).
export const rewardTag = free => `<span class="g-free">${free ? 'ชิ้นแรกฟรี' : 'รางวัล'}</span>`;

