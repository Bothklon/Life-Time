// Life Time: glue between the rules (Sim), the picture (scene) and the paper buttons.
import { createStorage } from '../../core/storage.js';
import { createFoley } from '../../core/fx/foley.js';
import { footprint } from '../../core/iso/project.js';
import P from '../people-data.js';
import { freshState, sanitize, Sim, toSave, VERSION } from '../logic/sim.js';
import { drawModel, frame } from '../render/kit.js';
import { model } from '../render/furniture.js';
import { portrait } from '../render/doll.js';
import { icon } from '../render/icons.js';

const $ = id => document.getElementById(id), hud = $('hud'), dock = $('dock'), tray = $('tray'), sheet = $('sheet'), boot = $('boot');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), baht = n => Math.round(n).toLocaleString('en-US');
const q = new URLSearchParams(location.search), files = ['home', 'catalog', 'actions', 'balance', 'people', 'memories', 'foley'];
// Rewrites a panel only when its text changed, and keeps keyboard focus and sideways scrolling where they were.
const kept = new WeakMap(), ROWS = '.queue,.tabs,.shelf';
function put(el, html) {
  if (kept.get(el) === html) return false;
  const f = el.contains(document.activeElement) ? { ...document.activeElement.dataset } : null, rows = [...el.querySelectorAll(ROWS)].map(r => [r.className, r.scrollLeft]);
  kept.set(el, html); el.innerHTML = html;
  for (const [c, x] of rows) { const r = el.querySelector(`.${c}`); if (r) r.scrollLeft = x; }
  if (f?.act) [...el.querySelectorAll('[data-act]')].find(b => ['act', 'i', 'v', 'id'].every(k => b.dataset[k] === f[k]))?.focus({ preventScroll: true });
  return true;
}
const DAYS = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัส', 'ศุกร์', 'เสาร์'];
const SHORT = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];

async function main() {
  const data = Object.fromEntries(await Promise.all(files.map(async f => { const r = await fetch(`data/${f}.json`); if (!r.ok) throw new Error(f); return [f, await r.json()]; })));
  Object.assign(P, data.people);
  await Promise.all(['400 15px "IBM Plex Sans Thai Looped"', '600 15px "IBM Plex Sans Thai Looped"', '700 20px Trirong'].map(f => document.fonts.load(f, 'กA').catch(() => 0)));
  let backend = null; try { backend = window.localStorage; } catch { /* private mode: play without saving */ }
  const store = createStorage({ backend, gameId: 'life-time', version: VERSION, sanitize: raw => sanitize(data, raw) });
  const opts = (() => { try { return JSON.parse(backend.getItem('papercut:life-time:options')) || {}; } catch { return {}; } })();
  const saveOpts = () => { try { backend.setItem('papercut:life-time:options', JSON.stringify(opts)); } catch { /* not saved */ } };
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), reduced = () => Boolean(opts.calm) || calm.matches;
  const foley = createFoley({ map: data.foley, play: sound => window.dispatchEvent(new CustomEvent('papercut:sfx', { detail: { sound } })) });

  let saved = store.load(), sim = new Sim(data, saved || freshState(data)), playing = false, speed = 1, sel = 0, target = null, build = null, wiped = false, warned = {}, held = false;
  const { createScene } = await import('../render/scene.js');
  const scene = await createScene($('scene'), { sim, prefer: q.get('renderer') === 'webgl' ? 'webgl' : 'webgpu', reduced, isCovered: () => sheet.open, onPick, onGhost: (x, y) => moveGhost(x, y), onLost: () => { save(); boot.hidden = false; boot.innerHTML = '<div>ภาพหลุดจากการ์ดจอ<br><button onclick="location.reload()">กางฉากใหม่</button></div>'; } });
  await scene.ready(); boot.hidden = true;

  const save = () => { if (playing && !wiped) store.save(toSave(sim.s)); };
  function toast(text, bad) { const d = document.createElement('div'); d.textContent = text; if (bad) d.className = 'bad'; $('toast').append(d); while ($('toast').children.length > 3) $('toast').firstChild.remove(); setTimeout(() => d.remove(), 2600); }
  const pads = () => scene.pads(hud.hidden ? 40 : hud.offsetHeight + 8, Math.min(innerHeight * .5, tray.hidden ? (dock.hidden ? 40 : dock.offsetHeight) : tray.offsetHeight));

  // ---- HUD ----
  const clockText = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.floor(m % 60 / 10) * 10).padStart(2, '0')}`;
  const flower = p => `<svg viewBox="-24 -24 48 48" width="44" height="44" role="img" aria-label="${data.balance.needs.map(n => `${n.name} ${Math.round(p.needs[n.id] / 10) * 10}`).join(' ')}">${data.balance.needs.map((n, i) => { const v = Math.round(p.needs[n.id] / 5) / 20, k = .3 + .7 * v; return `<g transform="rotate(${i * 72})"><path d="M0-4C-10-9-9-22 0-22S10-9 0-4Z" fill="#33274a1c"/><path transform="scale(${k.toFixed(2)})" d="M0-4C-10-9-9-22 0-22S10-9 0-4Z" fill="${v < .25 ? '#a42c22' : n.color}" stroke="#fff8ee" stroke-width="1.4"/></g>`; }).join('')}<circle r="4.6" fill="#f0c25c" stroke="#fff8ee" stroke-width="1.4"/></svg>`;
  const doing = p => p.away ? 'ไปทำงาน' : p.cur ? (p.cur.phase === 'walk' ? 'กำลังเดิน' : p.cur.phase === 'wait' ? 'รอเพื่อน' : data.actions[p.cur.action].name) : sim.moodName(p);
  function refresh() {
    if (!playing || held) return; // never swap a button out from under a finger
    const s = sim.s, next = data.memories.find(m => !s.memories[m.id]);
    put(hud, `<div class="bar"><div class="tag"><span>วันที่ ${s.day} ${SHORT[s.day % 7]}</span><b>${clockText(s.min)}</b></div><div class="tag cash"><span>${icon('coin', 20)}</span><b class="${s.money < 0 ? 'neg' : ''}">${baht(s.money)}</b></div><button class="sq" data-act="settings" aria-label="ตั้งค่า">${icon('gear')}</button></div>
      <div class="time"><div class="speed" role="group" aria-label="ความเร็วเวลา">${data.balance.speeds.map(v => `<button data-act="speed" data-v="${v}" aria-pressed="${speed === v}" aria-label="${v ? `เร็ว ${v} เท่า` : 'หยุดเวลา'}">${v ? `${v}x` : '❚❚'}</button>`).join('')}</div><button class="goal" data-act="book" aria-label="หน้าถัดไปในสมุด${next ? ` ${esc(next.hint)}` : ''}">${next ? `${icon('book', 18)}<span>${esc(next.hint)}</span>` : 'สมุดเต็มแล้ว'}</button></div>`);
    const p = sim.person(sel), a = p.cur && data.actions[p.cur.action];
    const line = `<div class="queue">${p.cur ? `<button class="now ${p.cur.auto ? 'auto' : ''}" data-act="cancel" data-i="-1" aria-label="ยกเลิก ${a.name}">${icon(a.icon, 18)}${p.cur.auto ? 'คิดเอง: ' : ''}${a.name}<span class="x">${icon('close', 14)}</span></button>` : ''}${p.queue.map((c, i) => `<button data-act="cancel" data-i="${i}" aria-label="ยกเลิก ${data.actions[c.action].name}">${icon(data.actions[c.action].icon, 18)}${data.actions[c.action].name}<span class="x">${icon('close', 14)}</span></button>`).join('')}</div>`;
    const chips = s.people.map(r => `<button class="chip" data-act="who" data-i="${r.id}" aria-pressed="${r.id === sel}"><canvas data-face="${r.id}"></canvas><span><b>${esc(r.name)}</b><small>${doing(r)}</small></span>${flower(r)}</button>`).join('');
    if (put(dock, `${line}<div class="folk">${chips}<div class="stack"><button class="sq" data-act="build" aria-label="แต่งบ้าน">${icon('hammer')}</button><button class="sq" data-act="book" aria-label="สมุดความทรงจำ">${icon('book')}</button></div></div>`)) for (const c of dock.querySelectorAll('canvas')) portrait(c, sim.person(+c.dataset.face).look);
  }

  // ---- giving orders ----
  function onPick(hit, cell) {
    if (!playing) return;
    if (build) return buildTap(hit, cell);
    foley.emit('ui.tap');
    if (!hit) return closeTray();
    if (hit.person !== undefined) { if (hit.person === sel) return profile(); target = hit; return actions(); }
    if (hit.obj !== undefined) { const o = sim.obj(hit.obj); if (sim.item(o).actions.length) { target = hit; return actions(); } if (!sim.item(o).flat) return toast(sim.item(o).name); [hit.x, hit.y] = cell; }
    closeTray();
    if (sim.grid.solid[sim.grid.k(hit.x, hit.y)]) return;
    give('walk', { x: hit.x, y: hit.y });
  }
  function give(id, t) { const r = sim.order(sel, id, t); if (!r.ok) toast(r.reason, true); else if (speed === 0) toast('รับคำสั่งแล้ว กดเดินเวลาได้เลย'); refresh(); }
  const showTray = html => { put(tray, html); tray.hidden = false; dock.hidden = true; pads(); };
  function closeTray() { if (tray.hidden) return; tray.hidden = true; kept.delete(tray); target = null; dock.hidden = false; pads(); }
  const gainText = a => { const g = Object.entries(a.gain).filter(e => e[1] > 0).sort((x, y) => y[1] - x[1])[0]; return [a.cost ? `ใช้ ${a.cost}` : '', a.earn ? 'ได้เงิน' : '', g ? data.balance.needs.find(n => n.id === g[0]).name : a.then ? 'อิ่มท้อง' : a.skill ? data.balance.skills[a.skill] : ''].filter(Boolean).join(' · '); };
  function actions() {
    const p = sim.person(sel), other = target.person !== undefined ? sim.person(target.person) : null;
    showTray(`<div class="head"><h2>${other ? `${esc(p.name)} กับ ${esc(other.name)}` : sim.item(sim.obj(target.obj)).name}</h2>${other ? `<button data-act="who" data-i="${other.id}">เลือก ${esc(other.name)}</button>` : ''}<button class="sq" data-act="close" aria-label="ปิด">${icon('close')}</button></div>
      <div class="acts">${sim.options(p, target).map(o => `<button data-act="do" data-id="${o.id}" ${o.blocked ? 'disabled' : ''}>${icon(o.icon, 24)}<span>${o.name}<small>${o.blocked || gainText(o)}</small></span></button>`).join('')}</div>`);
  }
  function profile() {
    const p = sim.person(sel), J = data.people.jobs[p.job.id];
    target = { me: true };
    showTray(`<div class="head"><h2>${esc(p.name)} · ${sim.moodName(p)}</h2><button class="sq" data-act="close" aria-label="ปิด">${icon('close')}</button></div>
      ${data.balance.needs.map(n => `<div class="need"><span>${n.name}</span><i><u style="width:${Math.round(p.needs[n.id])}%;background:${n.color}"></u></i><span>${Math.round(p.needs[n.id])}</span></div>`).join('')}
      <div class="facts"><div><span>งาน</span><b>${J.name}</b></div><div><span>ขั้นงาน</span><b>${p.job.level}</b></div><div><span>นิสัย</span><b>${data.people.traits[p.trait].name}</b></div><div><span>${sim.bondName()}</span><b>${Math.round(sim.s.bond)}</b></div>${Object.entries(data.balance.skills).map(([k, n]) => `<div><span>${n}</span><b>${Math.floor(p.skills[k])}</b></div>`).join('')}</div>`);
  }

  // ---- decorating ----
  const T = id => data.catalog.items[id];
  function startBuild() { closeTray(); build = { group: 'rest', g: null, was: speed }; speed = 0; scene.build(true); buildTray(); scene.home(); refresh(); }
  function endBuild() { speed = build.was; build = null; scene.build(false); closeTray(); scene.home(); save(); refresh(); }
  function buildTray() {
    const b = build, g = b.g, t = g && T(g.type);
    const html = g
      ? `<div class="head"><h2>${t.name}</h2><b>${g.id ? `ขายได้ ${baht(sim.sellPrice(sim.obj(g.id)))}` : `ราคา ${baht(t.price)}`}</b></div><p class="note ${g.ok ? '' : 'bad'}">${g.ok ? 'ลากชิ้นงานหรือแตะพื้นเพื่อย้าย' : g.reason}</p><div class="row"><button class="sq" data-act="rotate" aria-label="หมุน">${icon('turn')}</button>${g.id ? '<button data-act="sell">ขาย</button>' : ''}<button data-act="drop">ยกเลิก</button><button class="main" data-act="place" ${g.ok ? '' : 'disabled'}>${g.id ? 'วางตรงนี้' : 'ซื้อและวาง'}</button></div>`
      : `<div class="head"><h2>แต่งบ้าน</h2><b>มี ${baht(sim.s.money)}</b><button class="main" data-act="endBuild">เสร็จแล้ว</button></div><div class="tabs">${data.catalog.groups.map(x => `<button data-act="group" data-id="${x.id}" aria-pressed="${x.id === b.group}">${x.name}</button>`).join('')}</div><div class="shelf">${Object.entries(data.catalog.items).filter(([, i]) => i.group === b.group).map(([id, i]) => `<button data-act="item" data-id="${id}" class="${i.price > sim.s.money ? 'poor' : ''}"><canvas data-item="${id}"></canvas>${i.name}<small>${baht(i.price)}</small></button>`).join('')}</div><p class="note">แตะของในบ้านเพื่อย้าย หมุน หรือขาย</p>`;
    showTray(html);
    for (const c of tray.querySelectorAll('canvas:not([data-done])')) { c.dataset.done = 1; thumb(c, c.dataset.item); }
  }
  function thumb(c, id) { const m = model(id, id === 'plot' ? { stage: 3 } : {}), f = frame(m, 0), k = Math.min(100 / f.w, 74 / f.h), r = 2.5, g = (c.width = 100 * r, c.height = 74 * r, c.getContext('2d')); g.scale(r * k, r * k); g.translate(-f.x + (100 / k - f.w) / 2, -f.y + (74 / k - f.h) / 2); drawModel(g, m, 0); }
  function setGhost(g) { if (g) { const f = sim.canPlace(g.type, g.x, g.y, g.rot, g.id || 0); g.ok = f.ok; g.reason = f.reason; if (f.ok && !g.id && sim.s.money < T(g.type).price) { g.ok = false; g.reason = 'เงินไม่พอ'; } } build.g = g; scene.ghost(g); buildTray(); }
  function moveGhost(x, y) { const g = build?.g; if (!g) return; const [w, d] = footprint(T(g.type).w, T(g.type).d, g.rot); x = Math.max(0, Math.min(data.home.cols - w, x)); y = Math.max(0, Math.min(data.home.rows - d, y)); if (x !== g.x || y !== g.y) setGhost({ ...g, x, y }); }
  function freeSpot(type) { const [cx, cy] = scene.center(); let best = null; for (let rot = 0; rot < 4; rot += 3) for (let y = 0; y < data.home.rows; y++) for (let x = 0; x < data.home.cols; x++) { const d = Math.abs(x - cx) + Math.abs(y - cy) + rot * .1; if ((!best || d < best.d) && sim.canPlace(type, x, y, rot).ok) best = { x, y, rot, d }; } return best || { x: 4, y: 6, rot: 0 }; }
  function buildTap(hit, cell) { if (build.g) return moveGhost(...cell); if (hit?.obj) { const o = sim.obj(hit.obj); setGhost({ id: o.id, type: o.type, x: o.x, y: o.y, rot: o.rot }); } }
  function place() { const g = build.g, r = g.id ? sim.move(g.id, g.x, g.y, g.rot) : sim.buy(g.type, g.x, g.y, g.rot); if (!r.ok) return toast(r.reason, true); const id = g.id || r.id; setGhost(null); scene.unfold(id); const o = sim.obj(id); scene.burst(o.x + .5, o.y + .5, 10); events(); save(); buildTray(); }

  // ---- pages ----
  const open = html => { sheet.innerHTML = `<div class="page">${html}</div>`; if (!sheet.open) sheet.showModal(); };
  const head = t => `<div class="head"><h2>${t}</h2><button class="sq" data-act="shut" aria-label="ปิด">${icon('close')}</button></div>`;
  function title() {
    open(`<div class="title"><div class="pair"><canvas></canvas><canvas></canvas></div><h1>Life Time</h1><p>สองคน หนึ่งบ้านกระดาษ<br>กับเรื่องเล็กๆ ที่ต้องทำทุกวัน</p>${saved ? `<button class="main" data-act="resume">เล่นต่อ วันที่ ${sim.s.day}</button><button data-act="new">เริ่มบ้านใหม่</button>` : '<button class="main" data-act="new">เลือกคนเข้าบ้าน</button>'}</div>`);
    [...sheet.querySelectorAll('canvas')].forEach((c, i) => portrait(c, sim.person(i).look, true));
  }
  let draft = null;
  const pickRow = (k, label, list, dots) => `<fieldset><legend>${label}</legend><div class="pick">${list.map((v, i) => `<button data-act="look" data-k="${k}" data-i="${i}" aria-pressed="${draft.list[draft.i].look[k] === i}" aria-label="${label} ${dots ? i + 1 : v}" ${dots ? `class="dot" style="background-color:${v}"` : ''}>${dots ? '' : v}</button>`).join('')}</div></fieldset>`;
  function creator() {
    const p = draft.list[draft.i], L = data.people.looks, top = sheet.querySelector('.page')?.scrollTop || 0;
    open(`<h2>ใครจะย้ายเข้ามา</h2><div class="who">${draft.list.map((r, i) => `<button data-act="edit" data-i="${i}" aria-pressed="${i === draft.i}">${esc(r.name) || `คนที่ ${i + 1}`}</button>`).join('')}</div>
      <div class="make"><canvas></canvas><div><label for="nm"><b>ชื่อ</b></label><input id="nm" maxlength="14" value="${esc(p.name)}" autocomplete="off"><button data-act="dice" style="margin-top:10px;width:100%">สุ่มหน้าตา</button></div></div>
      ${pickRow('hair', 'ทรงผม', ['สั้น', 'บ๊อบ', 'มวย', 'หยิก', 'หางม้า'])}${pickRow('hairColor', 'สีผม', L.hairColor, true)}${pickRow('skin', 'สีผิว', L.skin, true)}${pickRow('outfit', 'ชุด', ['เสื้อดาว', 'เอี๊ยม', 'ลายขวาง'])}${pickRow('outfitColor', 'สีชุด', L.outfitColor, true)}
      <fieldset><legend>นิสัย</legend><div class="pick">${Object.entries(data.people.traits).map(([k, t]) => `<button class="wide" data-act="trait" data-k="${k}" aria-pressed="${p.trait === k}">${t.name}<small>${t.note}</small></button>`).join('')}</div></fieldset>
      <fieldset><legend>งาน</legend><div class="pick">${Object.entries(data.people.jobs).map(([k, t]) => `<button class="wide" data-act="job" data-k="${k}" aria-pressed="${p.job === k}">${t.name}<small>ใช้${data.balance.skills[t.skill]} · วันละ ${t.pay}</small></button>`).join('')}</div></fieldset>
      <div class="foot">${draft.i ? '<button data-act="edit" data-i="0">ย้อนกลับ</button><button class="main" data-act="movein">ย้ายเข้าบ้าน</button>' : `<button class="main" data-act="edit" data-i="1">ต่อไป: คนที่ 2</button>`}</div>`);
    portrait(sheet.querySelector('.make canvas'), p.look, true); sheet.querySelector('.page').scrollTop = top;
  }
  function book() { const s = sim.s, got = data.memories.filter(m => s.memories[m.id]).length; open(`${head(`สมุดความทรงจำ ${got}/${data.memories.length}`)}<div class="mem">${data.memories.map(m => { const d = s.memories[m.id]; return `<div class="${d ? 'got' : ''}">${icon(m.icon, 26)}<span><b>${m.title}</b><small>${d ? `เกิดขึ้นวันที่ ${d}` : m.hint}</small></span><small>${d ? icon('check') : `${Math.floor(Math.min(m.goal, sim.progress(m)))}/${m.goal}`}</small></div>`; }).join('')}</div>`); }
  function settings() { open(`${head('ตั้งค่า')}<fieldset><legend>ความคมของภาพ</legend><div class="pick">${[['auto', 'อัตโนมัติ'], ['sharp', 'คมสุด'], ['smooth', 'ลื่นสุด']].map(([k, n]) => `<button data-act="quality" data-k="${k}" aria-pressed="${scene.quality.mode === k}">${n}</button>`).join('')}</div></fieldset><fieldset><legend>การเคลื่อนไหว</legend><div class="pick"><button data-act="calm" aria-pressed="${Boolean(opts.calm)}">ลดการเคลื่อนไหว</button><button data-act="center">จัดกล้องกลางบ้าน</button></div></fieldset><fieldset><legend>เซฟเกม</legend><p class="note">บันทึกในเครื่องนี้อัตโนมัติ</p><button data-act="wipe">ลบบ้านนี้แล้วเริ่มใหม่</button></fieldset>`); }
  function enter() { playing = true; sheet.close(); hud.hidden = dock.hidden = false; refresh(); pads(); scene.home(); scene.select(sel); save(); }

  const act = {
    speed: d => { speed = +d.v; }, settings, book, shut: () => sheet.close(), close: closeTray,
    who: d => { const i = +d.i; if (i === sel && tray.hidden) profile(); else { sel = i; scene.select(i); scene.focus(i); closeTray(); } },
    cancel: d => sim.cancel(sel, +d.i), do: d => { const t = target; closeTray(); give(d.id, t); },
    build: startBuild, endBuild, group: d => { build.group = d.id; buildTray(); tray.querySelector('.shelf').scrollLeft = 0; }, item: d => setGhost({ type: d.id, ...freeSpot(d.id) }), drop: () => setGhost(null), place,
    rotate: () => { const g = build.g; setGhost({ ...g, rot: (g.rot + 1) % 4 }); const n = build.g, [w, h] = footprint(T(n.type).w, T(n.type).d, n.rot); moveGhost(Math.min(n.x, data.home.cols - w), Math.min(n.y, data.home.rows - h)); },
    sell: () => { const id = build.g.id, v = sim.sell(id); setGhost(null); toast(`ขายแล้ว ได้ ${baht(v)}`); events(); save(); },
    resume: enter, new: () => { draft = { i: 0, list: structuredClone(data.people.start) }; creator(); },
    edit: d => { draft.i = +d.i; sheet.querySelector('.page').scrollTop = 0; creator(); }, look: d => { draft.list[draft.i].look[d.k] = +d.i; creator(); }, trait: d => { draft.list[draft.i].trait = d.k; creator(); }, job: d => { draft.list[draft.i].job = d.k; creator(); },
    dice: () => { const l = draft.list[draft.i].look; for (const k in l) l[k] = Math.floor(Math.random() * data.people.looks[k].length); creator(); },
    movein: () => { draft.list.forEach((p, i) => { p.name = p.name.trim() || data.people.start[i].name; }); sim = new Sim(data, freshState(data, draft.list, (Date.now() % 1e6) + 1)); sel = 0; speed = 1; warned = {}; scene.reload(sim); enter(); toast('ย้ายเข้าบ้านแล้ว แตะของในบ้านเพื่อสั่งงาน'); },
    quality: d => { scene.quality.setMode(d.k, performance.now()); settings(); }, calm: () => { opts.calm = !opts.calm; saveOpts(); settings(); }, center: () => { scene.home(); sheet.close(); },
    wipe: () => open(`<h2>ลบบ้านนี้จริงไหม</h2><p>ลบวันที่ ${sim.s.day} เงิน ของในบ้าน และสมุดทั้งหมด กู้คืนไม่ได้</p><div class="foot"><button data-act="settings">เก็บไว้</button><button class="main" data-act="wipeYes">ลบเลย</button></div>`),
    wipeYes: () => { wiped = true; store.clear(); location.reload(); },
  };
  addEventListener('pointerdown', () => { held = true; }, true); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => setTimeout(() => { held = false; }, 80), true);
  document.addEventListener('click', e => { held = false; const b = e.target.closest('[data-act]'); if (!b || b.disabled) return; foley.emit('ui.tap'); act[b.dataset.act]?.(b.dataset); refresh(); });
  sheet.addEventListener('input', e => { if (e.target.id === 'nm') { draft.list[draft.i].name = e.target.value; sheet.querySelector('.who [aria-pressed=true]').textContent = e.target.value || `คนที่ ${draft.i + 1}`; } });
  sheet.addEventListener('cancel', e => { if (!playing) e.preventDefault(); });
  document.addEventListener('keydown', e => { if (!playing || sheet.open || e.target.closest('input')) return; if (e.key === 'Escape') { if (build) { if (build.g) setGhost(null); else endBuild(); } else closeTray(); } else if (e.key.toLowerCase() === 'r' && build?.g) act.rotate(); else if (/^[0-3]$/.test(e.key) && !build) { speed = data.balance.speeds[+e.key]; refresh(); } });

  // ---- what happened ----
  function events() {
    for (const e of sim.drain()) {
      const p = e.pid !== undefined ? sim.person(e.pid) : null;
      if (e.type === 'money') { foley.emit('money.in'); if (e.why === 'work') { toast(`ค่าจ้างเข้า ${baht(e.amount)}`); scene.pop(`+${baht(e.amount)}`, data.home.gate.x + .5, data.home.gate.y + .5, '#1f6a45'); } else if (e.why !== 'sell') { const w = sim.s.people.find(x => !x.away); if (w) scene.say(w.id, `+${baht(e.amount)}`, '#1f6a45'); } }
      else if (e.type === 'placed') { foley.emit('object.placed'); scene.sway(.4); } else if (e.type === 'sold') foley.emit('object.sold');
      else if (e.type === 'fail') toast(`${p.name}: ${e.why}`, true); else if (e.type === 'talk') foley.emit('talk'); else if (e.type === 'done') foley.emit('action.done');
      else if (e.type === 'day') { foley.emit('day'); toast(`วันที่ ${e.day} ${DAYS[e.day % 7]}`); save(); } else if (e.type === 'bill') toast(`จ่ายค่าน้ำค่าไฟ ${baht(e.amount)}`);
      else if (e.type === 'skill') scene.say(e.pid, `${data.balance.skills[e.skill]} ${e.level}`, '#7a3f8a'); else if (e.type === 'promoted') toast(`${p.name} เลื่อนเป็นขั้น ${e.level}`);
      else if (e.type === 'memory') { foley.emit('memory'); const m = data.memories.find(x => x.id === e.id); toast(`เก็บเข้าสมุด: ${m.title} +${m.money}`); const w = sim.s.people.find(x => !x.away); if (w) scene.burst(w.x + .5, w.y + .5, 24); }
    }
    for (const p of sim.s.people) for (const n of data.balance.needs) { const k = p.id + n.id, low = p.needs[n.id] < 15; if (low && !warned[k] && !p.away) toast(`${p.name} ${{ hunger: 'หิวมาก', energy: 'ง่วงมาก', clean: 'อยากอาบน้ำมาก', fun: 'เบื่อมาก', social: 'เหงามาก' }[n.id]}`, true); if (low) warned[k] = 1; else if (p.needs[n.id] > 35) warned[k] = 0; }
  }
  let last = performance.now(), ui = 0, auto = 0, lateTip = false;
  const loop = now => {
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    if (playing && !sheet.open && !build && speed) { sim.advance(dt * data.balance.minutesPerSecond * speed); events(); if (!lateTip && speed === 1 && sim.s.people.every(p => p.cur?.action === 'sleep' && p.cur.phase === 'do')) { lateTip = true; toast('หลับกันหมดแล้ว กด 8x ข้ามคืนได้'); } }
    if ((ui += dt) > .2) { ui = 0; refresh(); if (target?.me && !tray.hidden && !held) profile(); }
    if ((auto += dt) > 10) { auto = 0; save(); }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); }); addEventListener('pagehide', save); addEventListener('resize', pads);
  scene.quality.setMode(q.get('quality') || 'auto', performance.now());
  title();
  if (q.has('debug')) window.life = { get sim() { return sim; }, scene, get speed() { return speed; }, get build() { return build; }, save };
  window.ready = true;
}
main().catch(err => { console.error(err); boot.hidden = false; boot.innerHTML = '<div>กางฉากไม่สำเร็จ<br><button onclick="location.reload()">ลองใหม่</button></div>'; });
