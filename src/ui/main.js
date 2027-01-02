// Life Time: glue between the rules (Sim), the picture (scene) and the paper buttons.
import { createSlots } from '../../core/slots.js';
import { createTownStore } from '../../core/town.js';
import { createFoley } from '../../core/fx/foley.js';
import { createPaperAudio } from '../../core/fx/audio.js';
import { createPaperMusic } from '../../core/fx/music.js';
import { createPhotoAlbum } from '../../core/album.js';
import { attachHostBridge, createSafeBackend, reportLoading, shouldCheckVersion, storageAtRisk } from '../../core/host.js';
import { shouldStep } from '../../core/fx/puppet.js';
import { footprint } from '../../core/iso/project.js';
import P from '../people-data.js';
import { ageOf, AGES, calcZodiac, exportSaveData, freshState, greyHair, MAX_IMPORT_BYTES, MIGRATIONS, normalizePersonality, OUTFIT_KEYS, parseImportSave, PERSONALITY_AXES, sanitize, Sim, startYears, toSave, VERSION } from '../logic/sim.js';
import { drawModel, frame } from '../render/kit.js';
import { model, MODELS } from '../render/furniture.js';
import { lookKey, lookOf as dollLook, portrait } from '../render/doll.js';
import { LOW, bloomOf } from '../../core/fx/bloom.js';
import { mix } from '../../core/paper.js';
import { icon } from '../render/icons.js';
import { planBuild } from '../logic/buildplan.js';
import { canInvite, hasTag, isGuestId } from '../logic/guests.js';
import { answerCall, sendApology } from '../logic/street.js';
import { goodFriend, isNpcId, pleadOdds, staffBond } from '../logic/callers.js';
import { captionFor, freelanceEvent, needLines } from '../logic/story.js';
import * as Goals from '../logic/goals.js';
import { bookButton, catChips, familyCard, goalList, legacy, onboarding, pinBar, pinWindow, rewardTag, tabs, tierBadge, useTiers } from './goal-ui.js';
import { communityPinSvg, mapPinSvg, townBgSvg } from './map-art.js';
import { CAST, familiesHtml, lotOf, pictureSoundHtml, slotMenuHtml, sw, titleHtml, wipeHtml } from './title.js';
import { createCoach } from './coach-ui.js';
import { missingBasics } from '../logic/coach.js';
import { freeCrib, onLeave, waitText } from '../logic/family.js';
import { createCloudSync } from '../../core/cloud.js';
import { CLOUD_CONFIG } from '../cloud-config.js';
import { applyFamilies, createFamilyCodec, familiesMeta, readFamilies } from '../logic/cloud-save.js';
import { cloudButton, createCloudPanel } from './cloud-ui.js';
import { albumDetailHtml, albumGalleryHtml } from './album-ui.js';
import { adoptModalHtml, paintPetCanvases, petRailHtml, petSheetHtml, petShowModalHtml } from './pet-ui.js';
import { adoptKennelPet, buyCommunityItem, buyPlazaFood, chatParkNeighbor, chatPlazaNeighbor, communityLots, createCommunitySession, createNpcVisitSession, enterCommunityPetContest, interactParkStray, isSundayContestWindow, performPlazaBusking, petKennelAnimal, playLuckyBooth, stagePlazaPhoto, stepPlazaNpcs, syncCommunityToHome, travelCandidates } from '../logic/community.js';
import { communityLotDetailHtml, kennelPetSheetHtml, plazaBuskModalHtml, plazaFoodModalHtml, plazaLuckyModalHtml, plazaPhotoModalHtml, shopCounterModalHtml, shopPreviewTarget, townTabsHtml, tripModalHtml } from './community-ui.js';

const APP_VERSION = '0.9.5';

const $ = id => document.getElementById(id), hud = $('hud'), dock = $('dock'), tray = $('tray'), sheet = $('sheet'), boot = $('boot'), titleEl = $('title'), saveFile = $('saveFile'), milestoneEl = $('milestone');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), baht = n => Math.round(n).toLocaleString('en-US');
const q = new URLSearchParams(location.search), files = ['home', 'catalog', 'actions', 'balance', 'people', 'memories', 'foley', 'narrative', 'sfx-cues', 'music', 'goals', 'coach', 'pets', 'community'];
// Rewrites a panel only when its text changed, and keeps keyboard focus and sideways scrolling where they were.
const nb = s => String(s).replace(/(\d\)?|\)) บ\./g, '$1\u00a0บ.'); // the number and its บ. never break apart
const kept = new WeakMap(), ROWS = '.queue,.tabs,.shelf';
function put(el, html) {
  html = nb(html);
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
  useTiers(data.goals.tiers);
  Object.assign(P, data.people);
  await Promise.all(['400 15px "IBM Plex Sans Thai Looped"', '600 15px "IBM Plex Sans Thai Looped"', '700 20px Trirong'].map(f => document.fonts.load(f, 'กA').catch(() => 0)));
  const { backend, persistent } = createSafeBackend((() => { try { return window.localStorage; } catch { return null; } })());
  let town = null;
  const slots = createSlots({ backend, count: 4, gameId: 'life-time', version: VERSION, migrations: MIGRATIONS, sanitize: raw => sanitize(data, raw), extraBytes: () => (town ? town.totalBytes(4) : 0) });
  town = createTownStore({ backend, gameId: 'life-time', version: VERSION, migrations: MIGRATIONS, sanitize: raw => sanitize(data, raw) });
  const opts = (() => { try { return JSON.parse(backend.getItem('papercut:life-time:options')) || {}; } catch { return {}; } })();
  const saveOpts = () => { try { backend.setItem('papercut:life-time:options', JSON.stringify(opts)); } catch { /* not saved */ } };
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), reduced = () => Boolean(opts.calm) || calm.matches;
  const syncStillClass = () => document.body.classList.toggle('is-still', reduced());
  syncStillClass();
  calm.addEventListener?.('change', syncStillClass);
  const foley = createFoley({ map: data.foley, play: sound => window.dispatchEvent(new CustomEvent('papercut:sfx', { detail: { sound } })) });
  const audio = createPaperAudio({ config: data['sfx-cues'], storage: backend });
  audio.attachWindow();
  const music = createPaperMusic({ config: data.music, audio });
  const album = createPhotoAlbum();
  const albumKey = (slot = cur) => `slot${slot >= 0 ? slot : 0}`;
  let albumCache = [], mapOpen = false;
  const syncMusic = () => {
    if (mapOpen) music.play('map');
    else if (playing && build) music.play('build');
    else if (!playing || (closet && sheet.open)) music.play('home');
    else music.stop();
  };
  const syncAudioTime = () => window.dispatchEvent(new CustomEvent('papercut:time', { detail: { min: sim.s.min, speed: pace() } }));
  // Auto-Super Speed: an empty or sleeping house runs fast by itself. The player's own speed is never changed or saved.
  const rushing = () => Boolean(playing && speed && opts.autoSpeed !== false && !build && !sheet.open && tray.hidden && !held && performance.now() > rushHold && speed < data.balance.autoSpeed.speed && sim.quietHouse());
  const pace = () => (rushing() ? data.balance.autoSpeed.speed : speed);
  const stopMotion = () => shouldStep({ reduced: reduced(), speed: pace() });
  const CALLS = new Set(['bill', 'billWarn', 'burglar', 'alarmTriggered', 'fireStarted', 'workMissed', 'demoted', 'hopOffer', 'grimArrive', 'rescue', 'babyCry', 'prankCall', 'carpool', 'home', 'ring', 'dropKnock', 'row', 'repoDue', 'babyWarn', 'schoolOfficer', 'burglarGone', 'grimWaits']);
  const pickOne = arr => (Array.isArray(arr) && arr.length ? arr[Math.floor(Math.random() * arr.length)] : '');
  const fill = (s, vars = {}) => String(s || '').replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
  const bark = (node, trait, vars) => fill(pickOne(node?.[trait] || node?.default || (Array.isArray(node) ? node : [])), vars);

  const preview = () => slots.load(slots.last()) || { ...freshState(data), people: [] }; // the house behind the title: the family to continue, or an empty one
  let sim = new Sim(data, preview()), cur = -1, token = null, saveBad = false, leaveTo = null, playing = false, speed = 1, sel = 0, target = null, build = null, warned = {}, held = false, cancelAt = -1e9, activeEvent = null, lastEventDay = 0, rushHold = 0, alertsOpen = false, lastCash = null, hostPaused = false, hostMuted = false, milestoneTimer = 0, cashEl = null, cashSum = 0, cashAt = 0, cashTimer = 0;
  const BOOT_TIPS = [
    'แตะตู้จดหมายหน้าบ้านเพื่อดูประกาศหางานและจ่ายบิลได้ทันที',
    'กดปุ่มหมุนที่ขอบขวาเพื่อชมบ้านกระดาษได้ครบทั้ง 4 ทิศ',
    'ใช้ปุ่มกล้องที่ขอบขวาเพื่อเก็บความทรงจำลงอัลบั้มครอบครัว',
    'มีหลายเรื่องพร้อมกัน แตะป้าย +เลข ที่มุมขวาเพื่อกางดูทุกเรื่อง',
  ];
  let bootTipIdx = 0;
  function setBootCard(titleText, tipText, actionHtml = '') {
    const titleNode = boot.querySelector('.boot-title'), tipNode = boot.querySelector('.boot-tip');
    if (titleNode && tipNode && !actionHtml) {
      titleNode.textContent = titleText;
      tipNode.textContent = tipText;
    } else {
      boot.innerHTML = `<div class="boot-card"><span class="boot-tape" aria-hidden="true"></span><b class="boot-title">${esc(titleText)}</b><small class="boot-tip">${esc(tipText)}</small>${actionHtml}</div>`;
    }
  }
  function reloadSceneWithCurtain(nextSim, label = 'กำลังจัดบ้านกระดาษ...') {
    let shown = false;
    const timer = setTimeout(() => {
      shown = true;
      setBootCard(label, BOOT_TIPS[(bootTipIdx++) % BOOT_TIPS.length]);
      boot.hidden = false;
    }, 90);
    const done = scene.reload(nextSim);
    Promise.resolve(done).finally(() => {
      clearTimeout(timer);
      if (shown) boot.hidden = true;
    });
    return done;
  }
  // real loading steps, not a timer: code, picture engine, then every picture of the first view
  const bootStep = (pct, text) => { const el = boot.querySelector('.boot-step'); if (el) el.textContent = `${text} · ${pct}%`; boot.style.setProperty('--boot', `${pct}%`); };
  bootStep(45, 'กำลังตัดกระดาษ');
  const { createScene } = await import('../render/scene.js');
  bootStep(60, 'กำลังตั้งฉาก');
  const scene = await createScene($('scene'), {
    sim,
    prefer: q.get('renderer') === 'webgl' ? 'webgl' : 'webgpu',
    reduced,
    stopMotion,
    isCovered: () => sheet.open,
    onPick,
    onGhost: (x, y) => moveGhost(x, y),
    onLost: () => {
      save();
      setBootCard('ภาพหลุดจากการ์ดจอ', 'กำลังลองกู้คืนฉากให้ หรือกดกางฉากใหม่ได้เลย', '<button onclick="location.reload()">กางฉากใหม่</button>');
      boot.hidden = false;
    },
    onRestored: () => {
      boot.hidden = true;
      toast('กู้คืนภาพฉากกลับมาแล้ว');
    },
  });
  bootStep(85, 'กำลังจัดของเข้าบ้าน');
  await scene.ready(); bootStep(100, 'พร้อมแล้ว'); boot.hidden = true; boot.querySelector('.boot-step')?.remove();
  if (!persistent) toast('โหมดนี้เก็บเซฟถาวรไม่ได้ แนะนำดาวน์โหลดไฟล์ .json เก็บไว้', true);

  // true = saved. A house that another tab opened or deleted stops here, so two tabs never write over each other.
  function save() {
    if (!playing) return true;
    if (communitySession) syncCommunityToHome(communitySession);
    const saveTarget = communitySession ? communitySession.homeSim.s : sim.s;
    const r = slots.save(cur, toSave(saveTarget), token);
    if (r === 'taken') { playing = false; setTimeout(() => { leave(); open(`<h2>บ้านนี้เปิดอยู่ในอีกหน้าต่าง</h2><p>ครอบครัวนี้ถูกเปิดหรือลบจากอีกหน้าต่าง เกมเลยหยุดตรงนี้ให้ เซฟจะได้ไม่ทับกัน</p><div class="foot"><button class="main" data-act="shut">กลับหน้าแรก</button></div>`); }); return false; }
    if (r) { town.ensure(cur, saveTarget); cloud.touch(); }
    saveBad = !r;
    return r;
  }
  // Online save, only when the player signs in. The device save always comes first.
  const codec = createFamilyCodec(data);
  const cloud = createCloudSync({ getLocal: () => readFamilies(slots, town), codec, saveMeta: familiesMeta, config: CLOUD_CONFIG, storage: backend, onChange: () => cloudChanged() });
  let cloudPanel = null, cloudPhase = '';
  // Some browsers (iPhone above all) can wipe a good save by themselves. Say so once a day, in a quiet moment, until the player signs in.
  const risky = persistent && storageAtRisk();
  let riskDue = false, riskTime = 0;
  const cloudBtn = () => cloudButton(cloud.get(), { risky, empty: slots.list().every(x => x.state === 'empty') });
  function warnRisk() {
    if (!risky || (!riskDue && riskTime < 300) || cloud.get().phase !== 'signed_out' || Date.now() - (opts.riskAt || 0) < 864e5) return;
    if (!playing || build || crisis || held || sheet.open || !tray.hidden || !milestoneEl.hidden || cardLine.length || coach.holds()) return;
    riskDue = false; riskTime = 0; opts.riskAt = Date.now(); saveOpts(); save();
    open(`${head('กันเซฟหาย')}<p>เบราว์เซอร์นี้อาจล้างเซฟในเครื่องเองหลังปิดแอป โดยเฉพาะบน iPhone ครอบครัวที่เล่นไว้จะหายทั้งหมด</p><p style="margin-top:8px">เก็บเซฟออนไลน์ไว้ ถ้าเซฟในเครื่องหายก็เข้าสู่ระบบแล้วดึงกลับได้</p><button class="wide" data-act="exportSave">${icon('download', 20)}<span>ดาวน์โหลดไฟล์สำรอง</span></button><div class="foot"><button data-act="shut">ไว้ก่อน</button><button class="main" data-act="cloud">เก็บเซฟออนไลน์</button></div>`);
  }
  function cloudChanged() {
    if (!cloud) return;
    const { phase } = cloud.get(), news = phase !== cloudPhase; cloudPhase = phase;
    if (cloudPanel?.el.isConnected) return cloudPanel.update();
    if (!news) return;
    if (!titleEl.hidden && !playing) { const b = titleEl.querySelector('[data-act=cloud]'); if (b) b.outerHTML = cloudBtn(); }
    if (phase === 'conflict') toast(playing ? 'เซฟออนไลน์ไม่ตรงกับเครื่องนี้ เลือกได้ในตั้งค่า แท็บเซฟ' : 'เจอเซฟออนไลน์ของคุณแล้ว');
  }
  function cloudSheet() {
    save();
    open(`${head('เซฟออนไลน์')}<div id="cloudBox"></div><div class="foot"><button data-act="${playing ? 'cloudBack' : 'shut'}">${playing ? 'กลับหน้าตั้งค่า' : 'กลับหน้าแรก'}</button></div>`);
    cloudPanel = createCloudPanel({ cloud, local: () => { const x = readFamilies(slots, town); return x.hasSave ? familiesMeta(x.state) : null; }, onTake: takeFamilies, risky });
    sheet.querySelector('#cloudBox').replaceWith(cloudPanel.el);
  }
  // The online families move in. The house on screen is left without saving, since it was just replaced.
  function takeFamilies(state) {
    const r = applyFamilies({ backend, slots, town, state });
    if (!r.ok) return false;
    for (const i of r.replaced) album.clearSlot(albumKey(i));
    playing = false;
    setTimeout(() => { leave(); families({ text: 'ใช้เซฟออนไลน์แล้ว แตะครอบครัวเพื่อเล่นต่อ' }); });
    return true;
  }
  // Leaving a house that cannot be saved needs a yes first.
  const safely = go => {
    if (save()) return go();
    if (!playing) return;
    leaveTo = go;
    open(`<h2>ยังบันทึกบ้านนี้ไม่ได้</h2><div class="danger-bar">ถ้าออกตอนนี้ สิ่งที่เล่นหลังบันทึกครั้งล่าสุดจะหายไป</div><button class="wide" data-act="exportSave">${icon('download', 20)}<span>ดาวน์โหลดไฟล์สำรอง</span></button><div class="foot"><button data-act="leaveYes">ออกเลย</button><button class="main" data-act="shut">เล่นต่อ</button></div>`);
  };
  let updateVer = null, lastVerCheck = 0, pendingImport = null;
  async function checkUpdate() {
    if (!shouldCheckVersion()) return;
    const now = Date.now(); if (now - lastVerCheck < 300000) return;
    lastVerCheck = now;
    try {
      const r = await fetch(`version.json?t=${now}`, { cache: 'no-store' });
      if (!r.ok) return;
      const v = String((await r.json())?.version || '').trim();
      if (v && v !== APP_VERSION) { updateVer = v; refresh(); }
    } catch { /* offline or local without version endpoint */ }
  }
  setTimeout(checkUpdate, 4000);
  // One voice at a time. lv: 1 crisis, 2 big moments, 3 visitors, 4 small talk; no lv = the answer to the player's own tap, always shown.
  let crisis = false, heldCard = null, answerUntil = 0; // an answer keeps the slot for 1.5 s; only a crisis cuts in
  function toast(text, bad, lv = 0) { if (lv && (crisis ? lv > 1 : lv > 2 && milestoneEl && !milestoneEl.hidden)) return; const now = performance.now(); if (lv > 1 && now < answerUntil) return void setTimeout(() => toast(text, bad, lv), answerUntil - now); answerUntil = lv ? 0 : now + 1500; const box = $('toast'); const d = document.createElement('div'); d.textContent = nb(text); d.lv = lv; d.at = now; if (bad) d.className = 'bad'; box.append(d); while (box.children.length > 1) box.firstChild.remove(); setTimeout(() => d.remove(), 2600); }
  // Danger begins: what was on screen steps aside, only news of the danger itself stays.
  function hushToasts() { const now = performance.now(); for (const d of [...$('toast').children]) if (d.lv !== 1 || now - d.at > 600) d.remove(); answerUntil = 0; }
  // Life news may fall on the same morning (a birthday and a goodbye): those cards wait for each other.
  let cardLine = [];
  const nextMilestone = () => { hideMilestone(); const c = cardLine.shift(); if (c) showMilestone(c); };
  function hideMilestone() {
    clearTimeout(milestoneTimer);
    if (milestoneEl) { milestoneEl.hidden = true; milestoneEl.innerHTML = ''; }
    placeNews();
  }
  function placeNews() { // news never covers the alert buttons, and a toast waits under the paper card
    const top = hud.offsetHeight + 8, card = milestoneEl && !milestoneEl.hidden ? milestoneEl.offsetHeight + 8 : 0;
    if (milestoneEl) milestoneEl.style.top = `${top}px`;
    $('toast').style.top = `${top + card}px`;
  }
  function showMilestone({ iconId = 'sparkle', title: heading, body = '', tag = '', wait = false } = {}) {
    if (!milestoneEl || !playing || build || sheet.open) return;
    if (crisis) { heldCard = { iconId, title: heading, body, tag }; return; } // good news waits until the danger is over
    if (wait && !milestoneEl.hidden) { cardLine.push({ iconId, title: heading, body, tag }); return; }
    clearTimeout(milestoneTimer);
    milestoneEl.innerHTML = `<button class="milestone-card" type="button" data-act="dismissMilestone" aria-label="ปิดป้ายฉลอง"><span class="milestone-tape" aria-hidden="true"></span><span class="milestone-ic">${icon(iconId, 22)}</span><span class="milestone-body"><b>${esc(heading)}</b>${body ? `<small>${esc(body)}</small>` : ''}${tag ? `<span class="milestone-tag">${esc(tag)}</span>` : ''}</span></button>`;
    milestoneEl.hidden = false;
    $('toast').replaceChildren(); // the card tells the same news
    placeNews();
    milestoneTimer = setTimeout(nextMilestone, 4200);
  }
  function clearCashDelta() { clearTimeout(cashTimer); cashEl?.remove(); cashEl = null; $('app').classList.remove('has-cash'); }
  function popCashDelta(delta) {
    if (!delta) return;
    const cashTag = hud.querySelector('.tag.cash');
    if (!cashTag) return;
    // lives outside #hud: the clock redraws the hud several times a second
    const now = performance.now();
    if (cashEl && now - cashAt < 500 && (delta > 0) === (cashSum > 0)) cashSum += delta; else cashSum = delta;
    cashAt = now;
    clearCashDelta();
    const el = cashEl = document.createElement('span'), box = cashTag.getBoundingClientRect(), app = $('app').getBoundingClientRect();
    el.className = `cash-delta ${cashSum > 0 ? 'is-pos' : 'is-neg'}`;
    el.setAttribute('aria-hidden', 'true');
    el.textContent = `${cashSum > 0 ? '+' : '-'}${baht(Math.abs(cashSum))} บ.`;
    // bare outlined digits, never a box: they must not hide the goal or the speed buttons
    const w = box.width, inside = !build && box.height >= 48; // on the play screen it sits inside the money box, under the balance
    el.style.left = `${box.left - app.left + (box.width - w) / 2}px`; el.style.width = `${w}px`; el.style.top = `${box.bottom - app.top + (inside ? -22 : 3)}px`;
    $('app').classList.toggle('has-cash', inside);
    $('app').append(el);
    cashTimer = setTimeout(clearCashDelta, 1500);
  }
  const footH = () => (tray.hidden ? (dock.hidden ? 40 : dock.offsetHeight) : tray.offsetHeight);
  const pads = () => { if (!titleEl.hidden) return scene.pads(titleEl.querySelector('.ttl-logo').getBoundingClientRect().bottom + 8, Math.min(innerHeight * .55, titleEl.querySelector('.ttl-foot').offsetHeight + titleEl.querySelector('.ttl-cast').offsetHeight)); const top = hud.hidden ? 40 : hud.offsetHeight + 8, foot = footH(); $('app').style.setProperty('--foot', `${foot}px`); scene.pads(top, Math.min(innerHeight * .5, foot)); };

  // ---- HUD ----
  const clockText = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.floor(m % 60 / 10) * 10).padStart(2, '0')}`;
  // Flower behind a face button: one petal per need. Same looks as the flower in the scene (core/fx/bloom.js).
  const PETAL = 'M0-8C-10-13-9.5-33 0-33S10-13 0-8Z';
  const lookOf = p => bloomOf(p.inCrisis ? 0 : sim.mood(p), data.balance.moods.map(m => m.min));
  const flower = (p, b) => `<svg viewBox="-36 -36 72 72" aria-hidden="true">${data.balance.needs.map((n, i, all) => {
    const v = Math.round(p.needs[n.id] / 5) / 20, k = b.ring * (.9 + .1 * v), turn = i / all.length * 360; // always six directions, so each need keeps its place
    const low = v < LOW, d = `d="${PETAL}"`;
    return `<g transform="rotate(${turn}) scale(${(k * b.shut).toFixed(2)} ${k.toFixed(2)})"><path ${d} fill="#fff8ee" stroke="#161b33" stroke-opacity=".28" stroke-width="5"/><path ${d} fill="#fff8ee" stroke="#fff8ee" stroke-width="3"/><path ${d} ${low ? 'class="low" ' : ''}fill="${b.grey ? mix(n.color, '#8f8791', b.grey) : n.color}"/></g>`;
  }).join('')}</svg>`;
  const needWords = p => data.balance.needs.map(n => `${n.name} ${Math.round(p.needs[n.id] / 10) * 10}`).join(' ');
  const doing = p => p.inCrisis ? 'กำลังวิกฤต!' : p.away ? (p.age === 'child' ? 'ไปโรงเรียน' : 'ไปทำงาน') : p.cur ? (p.cur.phase === 'walk' ? 'กำลังเดิน' : p.cur.phase === 'wait' ? 'รอเพื่อน' : data.actions[p.cur.action].name) : sim.moodName(p);
  function refresh() {
    if (!playing || held) return; // never swap a button out from under a finger
    camBar();
    if (sel >= sim.s.people.length) sel = 0;
    const s = sim.s;
    // each line: how urgent (1 crisis, 2 important, 3 visitors, 4 small talk), then the bar. Only the most urgent one shows.
    const news = [], alerts = { push: html => news.push([lv, html]) };
    let lv = 1;
    const bar = (kind, ic, text, go = '', attrs = '', cls = '') => `<div class="alert-pill ${kind}">${icon(ic, 20)}<span>${text}</span>${go ? `<button class="nt-go ${cls}" ${attrs}>${go}</button>` : ''}</div>`;
    if (saveBad) alerts.push(bar('is-bill-red', 'book', 'บันทึกเกมไม่ได้', `${icon('download', 16)}สำรองไฟล์`, 'data-act="saveHelp"', 'is-red'));
    if (sim.repoLock) alerts.push(`<div class="alert-pill is-bill-red">${icon('bill', 18)}<span>กำลังยึดของใช้หนี้ ${baht(s.npcs.find(n => n.role === 'repo')?.debt || s.bills?.amount || 0)} บ.</span></div>`);
    else if (s.bills && s.bills.amount > 0) {
      const stage = sim.billStage();
      lv = s.bills.late ? 1.5 : stage === 'white' ? 4 : 2;
      alerts.push(bar(`is-bill-${stage}`, 'bill', `บิล ${baht(s.bills.amount)} บ. ${s.bills.late ? 'เลยกำหนด' : `เหลือ ${s.bills.daysLeft} วัน`}`, 'จ่าย', 'data-act="payBill"', 'main'));
    }
    lv = 1;
    if (s.objects.some(o => o.fire)) {
      const ff = s.npcs?.some(n => n.role === 'firefighter');
      alerts.push(ff ? bar('is-burglar', 'fire', 'พี่ดับเพลิงกำลังดับไฟ!') : bar('is-burglar', 'fire', 'ไฟไหม้!', 'เรียกดับเพลิง', 'data-act="callFire"', 'is-call'));
    }
    const cop = s.npcs?.find(n => n.role === 'police' && !n.leaving), thief = s.npcs?.some(n => n.role === 'burglar'), carer = s.npcs?.find(n => n.role === 'social' && !n.leaving);
    if (thief && !cop) alerts.push(bar('is-burglar', 'burglar', 'ขโมยเข้าบ้าน!', 'เรียกตำรวจ', 'data-act="callPolice"', 'is-call'));
    if (cop) alerts.push(`<div class="alert-pill is-police">${icon('shield', 18)}<span>${thief ? 'ตำรวจกำลังจับขโมย' : 'ตำรวจมาถึงแล้ว'}</span></div>`);
    if (carer && !carer.carry) alerts.push(`<div class="alert-pill is-baby">${icon('baby', 18)}<span>เจ้าหน้าที่กำลังมาดูน้อง · รีบป้อนนม!</span></div>`);
    lv = .5; // twenty seconds on the clock: always first
    const grimNpc = s.npcs?.find(n => n.role === 'grim' && !n.leaving);
    if (grimNpc) alerts.push(bar('is-spooky', 'reaper', grimNpc.cur?.phase === 'do' ? `⏳ ยมทูตรอ ${Math.max(0, Math.ceil(grimNpc.left ?? 0))} วิ` : 'ยมทูตมาแล้ว!', `ขอร้อง (${Math.round(pleadOdds(sim) * 100)}%)`, 'data-act="pleadGrim"', 'reward is-pulse').replace(/<\/div>$/, grimNpc.cur?.phase === 'do' ? `<i class="nt-time" style="transform:scaleX(${Math.min(1, Math.max(0, (grimNpc.left ?? 0) / (data.balance.crisis?.pleadSeconds ?? 20))).toFixed(3)})"></i></div>` : '</div>'));
    lv = 2;
    if (s.npcs?.some(n => n.role === 'ghost')) alerts.push(`<div class="alert-pill is-spooky">${icon('ghost', 18)}<span>ผีเที่ยงคืนกำลังหลอกในบ้าน!</span></div>`);
    const clownNpc = s.npcs?.find(n => n.role === 'clown' && !n.leaving);
    if (clownNpc && s.npcs.some(n => n.role === 'catcher')) alerts.push(`<div class="alert-pill is-spooky">${icon('clown', 18)}<span>คนจับตัวตลกกำลังมา</span></div>`);
    else if (clownNpc) alerts.push(bar('is-spooky', 'clown', 'ตัวตลกเศร้ามาป่วน!', `เรียกคนจับ ${data.balance.quirks?.clownDismissCost ?? 250} บ.`, 'data-act="dismissClown"', 'reward'));
    lv = 3;
    const door = s.guests.filter(g => g.mode === 'wagon' && !g.leaving), bell = door.find(g => g.ready), going = id => s.people.some(r => r.cur?.mate === id || r.queue.some(q => q.person === id));
    if (bell) alerts.push(door.some(g => going(g.id)) ? bar('is-visitor', 'basket', 'กำลังไปรับเพื่อนบ้านที่ประตู') : bar('is-visitor', 'basket', `เพื่อนบ้าน ${door.length} คนมาต้อนรับ`, 'เชิญเข้าบ้าน', `data-act="greetGuest" data-id="${bell.id}" data-k="welcome_in"`, 'main'));
    if (sim.ring && sim.ring !== ringOff) alerts.push(bar('is-visitor', 'phone', `${esc(sim.ring.name)} โทรมา`, 'รับสาย', 'data-act="answerCall"', 'main').replace('</div>', `<button class="nt-go nt-x" data-act="ringHide" aria-label="ไม่รับสาย">${icon('close', 18)}</button></div>`));
    const caller = s.guests.find(g => g.mode === 'drop' && g.ready && !g.leaving), row = s.guests.find(g => g.row), foe = row && s.guests.find(g => g.id === row.row.with);
    if (caller) alerts.push(`<div class="alert-pill is-visitor">${icon('door', 20)}<span>${esc(caller.name)} แวะมาหา</span><button class="nt-go main" data-act="greetGuest" data-id="${caller.id}" data-k="invite_in">เชิญเข้าบ้าน</button><button class="nt-go nt-x" data-act="greetGuest" data-id="${caller.id}" data-k="ask_leave" aria-label="ไม่สะดวก">${icon('close', 18)}</button></div>`);
    if (foe) alerts.push(going(row.id) || going(foe.id) ? bar('is-row', 'chat', 'กำลังไปห้ามทัพ') : bar('is-row', 'fire', `${esc(row.name)} ทะเลาะกับ ${esc(foe.name)}`, 'ไปห้าม', `data-act="greetGuest" data-id="${row.id}" data-k="calm"`, 'main'));
    lv = 4;
    for (const g of s.guests) if (g.mode === 'walk' && !g.leaving && !going(g.id)) alerts.push(bar('is-visitor', g.met ? 'door' : 'chat', `${esc(g.name)}${g.met ? 'คุยอยู่หน้าบ้าน' : 'เดินผ่าน'}`, g.met ? 'ชวนเข้าบ้าน' : 'ทักทาย', `data-act="greetGuest" data-id="${g.id}" data-k="${g.met ? 'invite_in' : 'greet'}"`, 'main'));
    if (s.stray) {
      const st = s.stray, homePets = communitySession ? (communitySession.homeSim.s.pets || []) : (s.pets || []);
      const canAdopt = st.bond >= 60 && homePets.length < (data.pets?.maxPets ?? 2);
      const strayPlace = communitySession?.lotId === 'paw_park' ? 'ในสวน' : 'หน้าบ้าน';
      alerts.push(`<div class="alert-pill is-visitor is-stray">${icon('paw', 20)}<span>น้องจร ${esc(st.name)} ${strayPlace} · ♥${st.bond}/60</span>${canAdopt ? '<button class="nt-go main" data-act="strayAct" data-k="adopt">รับเข้าบ้าน (ฟรี)</button>' : '<button class="nt-go" data-act="strayAct" data-k="greet">ทักทาย</button><button class="nt-go main" data-act="strayAct" data-k="treat">ขนม 15\u00A0บ.</button>'}</div>`);
    }
    lv = 3.5;
    if (!communitySession && sim.isPetShowOpen().open) {
      alerts.push(`<div class="alert-bar is-petshow">${icon('trophy', 18)}<span>ประกวดสัตว์เลี้ยงวันอาทิตย์ (100\u00A0บ.)</span><button class="main" data-act="goParkContest">ไปลานประกวด</button><button class="reward" data-act="petShowOpen">ส่งประกวด</button></div>`);
    } else if (communitySession?.lotId === 'paw_park' && communitySession.homeSim.isPetShowOpen().open) {
      alerts.push(bar('is-petshow', 'trophy', 'เวทีประกวดวันอาทิตย์เปิดแล้ว!', 'ส่งประกวดหน้าเวที', 'data-act="petShowOpen"', 'reward'));
    }
    lv = 4;
    if (rushing()) alerts.push(`<div class="alert-pill is-rush">⚡ <span>เร่งข้าม${s.people.every(r => r.away) ? 'บ้านว่าง' : 'เวลาหลับ'}</span></div>`);
    for (const o of s.objects) {
      lv = o.baby?.warned ? 1 : 2;
      if (o.baby?.crying) alerts.push(`<div class="alert-pill is-baby">${icon('baby', 18)}<span>น้อง${esc(o.baby.name)} ${o.baby.warned ? 'ถูกปล่อยนานเกินไป รีบดูแลด่วน!' : 'ร้องไห้!'}</span></div>`);
    }
    lv = 2;
    const due = s.people.find(r => onLeave(r));
    if (due && !freeCrib(sim)) alerts.push(bar('is-baby', 'baby', `${esc(due.name)}ใกล้คลอด ต้องมีเปลว่างก่อน`, 'ซื้อเปล', 'data-act="shopFor" data-k="crib"', 'main'));
    for (const r of s.people) {
      if (sim.carpoolActive(r) && r.cur?.action !== 'work') {
        alerts.push(bar('is-carpool', 'bag', `${esc(sim.carpoolName(r))}รอ ${esc(r.name)} (${sim.carpoolLeftMin(r)} นาที)`, 'ขึ้นรถ', `data-act="goWork" data-i="${r.id}"`, 'main'));
      }
      if (sim.schoolBusActive(r) && r.cur?.action !== 'school') {
        alerts.push(bar('is-carpool', 'school', `รถโรงเรียนรอ ${esc(r.name)} (${sim.schoolBusLeftMin()} นาที)`, 'ขึ้นรถ', `data-act="goSchool" data-i="${r.id}"`, 'main'));
      }
    }
    news.sort((a, b) => a[0] - b[0]); // stable: same urgency keeps its order
    const calmBefore = !crisis;
    crisis = news.some(([l, html]) => l <= 1 && !html.includes('saveHelp')); // a late bill or a full disk can stay on the bar for days: they must not mute the rest
    if (crisis && calmBefore) hushToasts();
    if (news.length < 2) alertsOpen = false;
    const more = news.length > 1 ? `<button class="nt-more" data-act="toggleAlerts" aria-expanded="${alertsOpen}" aria-label="${alertsOpen ? 'ย่อรายการแจ้งเตือน' : `ดูอีก ${news.length - 1} เรื่อง`}">${alertsOpen ? icon('close', 18) : `+${news.length - 1}`}</button>` : '';
    const visibleAlerts = (alertsOpen ? news : news.slice(0, 1)).map(([, html], i) => (i ? html : `<div class="nt-top">${html}${more}</div>`));
    if (!crisis && heldCard) { const card = heldCard; heldCard = null; setTimeout(() => showMilestone(card), 300); }
    const upd = updateVer ? `<div class="update-bar" role="status"><span>มีเวอร์ชันใหม่ (v${esc(updateVer)}) กดรีเฟรชได้เลย (เซฟไม่หาย)</span><button class="main" data-act="reloadApp">รีเฟรช</button></div>` : '';
    const redrawn = put(hud, build ? `${upd}<div class="bar is-build"><div class="tag cash"><span>เงิน</span><b class="${s.money < 0 ? 'neg' : ''}">${baht(s.money)} บ.</b></div><div class="tag"><span>มูลค่าบ้าน</span><b>${baht(sim.houseValue())} บ.</b></div></div>${crisis ? `<div class="alert-strip">${visibleAlerts.join('')}</div>` : ''}` : `${upd}<div class="bar"><div class="tag"><span>วันที่ ${s.day} ${SHORT[s.day % 7]}</span><b>${clockText(s.min)}</b></div><div class="tag cash"><b class="${s.money < 0 ? 'neg' : ''}">${baht(s.money)} บ.</b></div><button class="sq lbl" data-act="neighbors" aria-label="เพื่อนบ้าน">${icon('visitor', 18)}<span>เพื่อนบ้าน</span></button><button class="sq lbl" data-act="settings" aria-label="ตั้งค่า">${icon('gear', 18)}<span>ตั้งค่า</span></button></div>
      <div class="time"><div class="speed" role="group" aria-label="ความเร็วเวลา">${data.balance.speeds.map(v => `<button data-act="speed" data-v="${v}" aria-pressed="${speed === v}" aria-label="${v ? `เร็ว ${v} เท่า` : 'หยุดเวลา'}">${v ? `${v}x` : '❚❚'}</button>`).join('')}</div>${communitySession ? `<span class="comm-hud-pill">${icon(communitySession.lotDef.icon || (communitySession.lotId === 'paw_park' ? 'paw' : 'shop'), 16)}<span>${esc(communitySession.lotDef.hudName || (communitySession.lotId === 'paw_park' ? 'สวนอุ้งเท้า' : 'ร้านสี่ขา'))}</span></span>` : pinBar(Goals.bar(sim))}</div>
      ${visibleAlerts.length ? `<div class="alert-strip${alertsOpen ? ' is-open' : ''}">${visibleAlerts.join('')}</div>` : ''}`);
    if (redrawn) { placeNews(); for (const a of hud.getAnimations({ subtree: true })) a.startTime = 0; }
    const curCash = Math.round(s.money);
    if (lastCash !== null && curCash !== lastCash) popCashDelta(curCash - lastCash);
    lastCash = curCash;
    const p = sim.person(sel) || sim.person(0), a = p.cur && data.actions[p.cur.action];
    const progPct = p.cur ? Math.round(sim.actionProgress(p) * 100) : 0;
    const line = p.away && p.age !== 'child' && p.job
      ? `<div class="queue tones4">${toneButtons(p)}</div>`
      : `<div class="queue">${p.cur ? `<button class="now ${p.cur.auto ? 'auto is-auto' : 'is-user'}" style="--prog:${progPct}%" data-act="cancel" data-id="${sim.taskId(p.cur)}" aria-label="ยกเลิก ${a.name}">${icon(a.icon, 18)}<span>${p.cur.auto ? 'เอง: ' : ''}${a.name}</span><span class="x">${icon('close', 14)}</span></button>` : ''}${p.queue.slice(0, 5).map(c => `<button class="q-ic ${c.auto ? 'auto is-auto' : 'is-user'}" data-act="cancel" data-id="${sim.taskId(c)}" title="${esc(data.actions[c.action].name)}" aria-label="ยกเลิก ${esc(data.actions[c.action].name)}">${icon(data.actions[c.action].icon, 20)}<span class="x">${icon('close', 12)}</span></button>`).join('')}</div>`;
    const has2F = sim.hasUpperFloor();
    const chips = s.people.map(r => { const b = lookOf(r); return `<button class="chip is-${b.id}${r.away ? ' is-away' : ''}" data-act="who" data-i="${r.id}" aria-pressed="${r.id === sel}" aria-label="${esc(r.name)} ${doing(r)} ${needWords(r)}${r.id === sel ? ' แตะอีกครั้งเพื่อดูละเอียด' : ''}"><span class="bloom">${flower(r, b)}<canvas data-face="${r.id}" data-lk="${lookKey(dollLook(r))}"></canvas></span>${has2F && !r.away ? `<i class="fl-tag">${r.fl === 1 ? '2F' : '1F'}</i>` : ''}${r.away ? `<i class="out">${icon(r.age === 'child' ? 'school' : 'bag', 16)}</i>` : ''}</button>`; }).join('');
    dock.classList.toggle('is-still', reduced());
    if (!dock.firstElementChild) dock.innerHTML = '<div></div><div class="folk"></div>'; // two parts: job progress redraws often, faces rarely
    put(dock.firstElementChild, line);
    const rightPrimaryBtn = communitySession
      ? `<button class="comm-home-btn" data-act="commReturnHome" aria-label="กลับบ้าน">${icon('home', 20)}<span>กลับบ้าน</span></button>`
      : `<button class="sq lbl" data-act="build" aria-label="แต่งบ้าน">${icon('hammer')}<span>แต่งบ้าน</span></button>`;
    if (put(dock.lastElementChild, `<div class="folk-chips">${chips}</div><div class="stack">${rightPrimaryBtn}${bookButton(Goals.waiting(communitySession ? communitySession.homeSim : sim).length)}</div>`)) {
      for (const c of dock.querySelectorAll('canvas')) portrait(c, dollLook(sim.person(+c.dataset.face)));
      for (const a of dock.lastElementChild.getAnimations({ subtree: true })) a.startTime = 0; // a redraw keeps the turn and blink where they were
    }
  }

  // ---- giving orders ----
  function onPick(hit, cell, edge, at) {
    if (!playing) return;
    if (build) return buildTap(hit, cell, edge);
    hit = coach.claims(at) || hit;
    foley.emit('ui.tap');
    if (!hit) return closeTray();
    if (hit.person !== undefined) {
      if (hit.person === sel) { profTab = 'now'; return profile(); }
      moreActs = false; target = hit; return actions();
    }
    if (hit.pet !== undefined) {
      const petObj = sim.pet(hit.pet);
      if (petObj?.kennel && communitySession) return openKennelSheet(hit.pet);
      if (petObj?.parkPet && communitySession) {
        foley.emit(petObj.species === 'cat' ? 'pet.purr' : 'pet.bark');
        petObj.happyMin = Math.max(petObj.happyMin || 0, 36);
        return toast(`${petObj.name} (สัตว์เลี้ยงของ${petObj.ownerName || 'เพื่อนบ้าน'}) กำลังวิ่งเล่นในสวนอย่างร่าเริง`);
      }
      return openPetSheet(hit.pet);
    }
    if (hit.stray && sim.s.stray) {
      const r = communitySession
        ? interactParkStray(communitySession, sel, sim.s.stray.bond >= 60 ? 'adopt' : 'greet', { paused: speed === 0 })
        : sim.interactStray(sel, sim.s.stray.bond >= 60 ? 'adopt' : 'greet', { paused: speed === 0 });
      toast(r.ok ? r.msg : r.reason, !r.ok);
      events(); save(); refresh();
      return;
    }
    if (hit.mailbox) { if (communitySession) return toast('ตู้จดหมายอยู่ที่บ้านนะ'); target = { mailbox: true }; foley.emit('mailbox.open'); return mailboxTray(); }
    if (hit.obj !== undefined) {
      const o = sim.obj(hit.obj);
      if (communitySession && sim.item(o)?.shopCounter) { shopDraft = { previewPetId: null, tryCollarId: null }; return renderShopCounterModal(); }
      if (communitySession?.lotId === 'paw_plaza' && sim.item(o)?.plazaRole) {
        const role = sim.item(o).plazaRole;
        if (role === 'busk') return open(plazaBuskModalHtml(communitySession, data));
        if (role === 'food') return open(plazaFoodModalHtml(communitySession, data));
        if (role === 'lucky') return renderLuckyModal(null);
        if (role === 'photo') return open(plazaPhotoModalHtml(communitySession, data));
      }
      if (communitySession && sim.item(o)?.contestStage) {
        const showSim = communitySession.homeSim;
        if (!isSundayContestWindow(showSim)) return toast('เวทีประกวดเปิดทุกวันอาทิตย์ 10:00–16:00 นะ');
        const st = showSim.isPetShowOpen();
        const firstId = st.eligiblePets[0]?.id || null;
        petShowDraft = { petId: firstId, tierId: 'rookie', result: null };
        return renderPetShowModal();
      }
      if (sim.item(o).actions.length) { target = hit; return actions(); }
      if (!sim.item(o).flat && !sim.item(o).walkable) return toast(sim.item(o).name);
      [hit.x, hit.y] = cell;
    }
    closeTray();
    const r = sim.floorTap(sel, hit.x, hit.y, hit.fl ?? scene.floor());
    if (!r.ok) { toast(r.reason, true); events(); }
    else { coach.ordered('walk'); if (speed === 0) toast('รับคำสั่งแล้ว กดเดินเวลาได้เลย'); }
    refresh();
  }
  function give(id, t) { const r = sim.order(sel, id, t); if (r.ok) coach.ordered(id); if (!r.ok) toast(r.reason, true); else if (r.note !== undefined) { if (r.note) toast(r.note); events(); save(); } else if (speed === 0) toast('รับคำสั่งแล้ว กดเดินเวลาได้เลย'); refresh(); }
  const showTray = html => { tray.classList.toggle('is-profile', Boolean(target?.me)); tray.classList.toggle('is-build', Boolean(build)); tray.classList.toggle('is-pet', Boolean(target?.pet)); put(tray, html); tray.hidden = false; dock.hidden = true; pads(); if (playing) camBar(); };
  function closeTray() { if (tray.hidden) return; tray.hidden = true; tray.classList.remove('is-pet'); petCollarDraft = null; kept.delete(tray); target = null; dock.hidden = false; pads(); if (playing) camBar(); }
  const gainText = a => {
    const needName = id => data.balance.needs.find(n => n.id === id)?.name || id;
    const entries = Object.entries(a.gain || {});
    const pos = entries.filter(e => e[1] > 0).sort((x, y) => y[1] - x[1]).slice(0, 2).map(([k]) => `+${needName(k)}`);
    const neg = entries.filter(e => e[1] < 0).sort((x, y) => x[1] - y[1]).slice(0, 1).map(([k]) => `-${needName(k)}`);
    const parts = [
      a.cost ? `-${baht(a.cost)} บ.` : '',
      a.earn ? '+เงิน' : '',
      ...pos,
      ...(a.then && !pos.some(x => x.includes('อิ่ม')) ? ['+อิ่มท้อง'] : []),
      a.skill ? `+${data.balance.skills[a.skill]}` : '',
      ...neg,
    ].filter(Boolean);
    return parts.slice(0, 3).join(' ');
  };
  function actions() {
    const p = sim.person(sel), other = target.person !== undefined ? sim.person(target.person) : null, o = target.obj !== undefined ? sim.obj(target.obj) : null;
    const isGuest = isGuestId(target.person), guestWord = other?.hostNpc ? 'เจ้าบ้าน' : other?.parkNeighbor ? 'เพื่อนบ้านในสวน' : other?.plazaNeighbor ? 'เพื่อนบ้านในลาน' : other?.mode === 'walk' ? 'เดินผ่านหน้าบ้าน' : other?.mode === 'wagon' ? 'มาต้อนรับ' : other?.mode === 'drop' ? 'แวะมาหา' : other?.age === 'child' ? 'เพื่อนบ้านวัยเด็ก' : 'แขก';
    const cribInfo = o?.baby ? ` · น้อง${esc(o.baby.name)} (วันที่ ${o.baby.days + 1}/${data.balance.baby?.daysToChild ?? 3})` : '';
    const srvInfo = o?.serving ? (o.serving.spoiled ? ' · อาหารบูด!' : ` · ${o.serving.kind === 'pizza' ? 'กล่องพิซซ่า' : 'มื้อใหญ่'} (${o.serving.portions} ที่)`) : '';
    const title = other ? `${esc(p.name)} กับ ${esc(other.name)}${isGuest ? ` (${guestWord})` : ''}` : `${sim.item(o).name}${cribInfo}${srvInfo}${o.fire ? ' · ไฟไหม้!' : o.broken ? ' · พังอยู่' : o.dirty ? ' · สกปรก' : ''}`;
    const warn = o?.broken ? '<p class="note bad">ของชิ้นนี้พังอยู่ — กดซ่อมเองหรือเรียกช่างมาซ่อมได้เลย</p>' : o?.fire ? '<p class="note bad">ไฟกำลังไหม้! รีบดับไฟหรือโทรเรียกดับเพลิง</p>' : '';
    // what can be done now comes first; with people, only the next two locked steps show until asked for
    const all = sim.options(p, target), can = all.filter(x => !x.blocked), locked = all.filter(x => x.blocked), hide = other && !moreActs ? Math.max(0, locked.length - 2) : 0, shown = [...can, ...(hide ? locked.slice(0, 2) : locked)];
    showTray(`<div class="head"><h2>${title}</h2>${other && !isGuest && !isNpcId(target.person) ? `<button class="fit" data-act="who" data-i="${other.id}">${icon('swap', 16)}<span>สลับมาคุม</span></button>` : ''}<button class="sq" data-act="close" aria-label="ปิด">${icon('close')}</button></div>${warn}
      <div class="acts">${shown.map(act => `<button data-act="do" data-id="${act.id}" class="${act.blocked ? 'is-locked' : ''}" ${act.blocked ? 'disabled' : ''}>${icon(act.icon, 24)}<span>${act.name}<small class="${act.blocked ? 'lock-why' : 'fx-tag'}">${act.blocked || gainText(act)}</small></span></button>`).join('')}</div>${hide ? `<button class="wide acts-more" data-act="moreActs">${icon('plus', 18)}<span>ดูคำสั่งระดับสูงทั้งหมด (${hide})</span></button>` : ''}`);
  }
  const TONE = { normal: ['ปกติ', 'bag'], hard: ['ทุ่มเท', 'flame'], easy: ['ชิลล์', 'leaf'], chat: ['อู้', 'chat'] };
  const toneButtons = p => Object.entries(data.balance.work.tones || {}).map(([k, t]) => `<button data-act="tone" data-k="${k}" aria-pressed="${(p.workTone || 'normal') === k}" aria-label="${esc(t.name)}">${icon(TONE[k]?.[1] || 'bag', 18)}<span>${TONE[k]?.[0] || t.name}</span></button>`).join('');
  function hopCard(p) {
    const hop = p.hopOffer, hopJob = hop && data.people.jobs[hop.id];
    return hop ? `<div class="hop"><b>มีคนทาบทามไปสาย${esc(hopJob.name)}</b><p class="note">${esc(hopJob.ranks[hop.level - 1].title)} ขั้น ${hop.level} · รับเงินต้อนรับ ${baht(data.balance.work.hop.bonus)} บ. (ตอนนี้ขั้น ${p.job.level} จะเริ่มไต่ใหม่ในสายนั้น)</p><div class="row"><button class="main" data-act="hopYes" ${p.away ? 'disabled' : ''}>รับข้อเสนอ</button><button data-act="hopNo">อยู่สายเดิมต่อ</button></div></div>` : '';
  }
  function mailboxTray() {
    const p = sim.person(sel) || sim.person(0), isChild = p?.age === 'child', bill = sim.s.bills?.amount > 0 ? sim.s.bills : null;
    const classic = Boolean(sim.s.classicJobMarket);
    const jobDisabled = Boolean(isChild || p?.away);
    const jobSub = isChild
      ? 'สำหรับผู้ใหญ่เท่านั้น (วัยเด็กไปโรงเรียนทุกวันธรรมดา)'
      : p?.away
        ? 'ออกไปทำงานอยู่ ค่อยดูหลังกลับบ้านนะ'
        : classic
          ? (sim.hasComputer() ? 'เปิดรับวันนี้ 1 งาน (แตะคอมพ์ในบ้านดูเพิ่มเป็น 3 งาน)' : 'เปิดรับวันนี้ 1 งาน (ซื้อคอมพ์ดูเพิ่มเป็น 3 งาน)')
          : 'เลือกสมัครได้ครบทั้ง 10 สายอาชีพ';
    const note = bill
      ? `<p class="note${bill.late ? ' bad' : ''}">มีซองบิลค้างจ่าย ${baht(bill.amount)} บ. และหนังสือพิมพ์ประกาศหางานวันนี้</p>`
      : '<p class="note">หนังสือพิมพ์วันนี้มาส่งแล้ว · ยังไม่มีบิลค้างจ่าย</p>';
    let billBtn = '';
    if (bill) {
      const poor = sim.s.money < bill.amount, locked = Boolean(sim.repoLock || poor);
      const billSub = sim.repoLock
        ? sim.repoLock
        : poor
          ? `เงินไม่พอ (ขาดอีก ${baht(bill.amount - sim.s.money)} บ.)`
          : bill.late
            ? 'เลยกำหนดแล้ว รีบจ่ายก่อนโดนยึดของ!'
            : `เหลือเวลาอีก ${bill.daysLeft} วัน`;
      billBtn = `<button data-act="mailboxPayBill" class="${locked ? 'is-locked' : ''}" ${locked ? 'disabled' : ''}>${icon('bill', 24)}<span>จ่ายบิล (${baht(bill.amount)} บ.)<small class="${locked || bill.late ? 'lock-why' : 'fx-tag'}">${esc(billSub)}</small></span></button>`;
    }
    showTray(`<div class="head"><h2 class="head-ic">${icon('mailbox', 22)}<span>ตู้จดหมายหน้าบ้าน</span></h2><button class="sq" data-act="close" aria-label="ปิด">${icon('close')}</button></div>${note}
      <div class="acts acts-stack"><button data-act="mailboxJobs" class="${jobDisabled ? 'is-locked' : ''}" ${jobDisabled ? 'disabled' : ''}>${icon('newspaper', 24)}<span>ดูประกาศหางาน (หนังสือพิมพ์)<small class="${jobDisabled ? 'lock-why' : 'fx-tag'}">${esc(jobSub)}</small></span></button>${billBtn}</div>${bill ? '' : '<p class="note" style="margin-top:8px">ยังไม่มีบิลค้างจ่าย (บิลมาทุก 3 วัน)</p>'}`);
  }
  function careerCard(p) {
    const J = data.people.jobs[p.job.id], req = sim.promoReq(p), lv = p.job.level, max = data.balance.work.maxLevel, xp = Math.round(p.job.xp), sick = sim.sickLeave(p);
    const chip = (name, now, need) => `<span class="req ${now >= need ? 'ok' : ''}">${now >= need ? '✓ ' : ''}${name} ${now}/${need}</span>`;
    return `<section class="career"><div class="career-top"><b>${esc(sim.jobTitle(p))}</b><span>ขั้น ${lv}/${max}</span></div>
      <p class="note">${esc(J.name)} · ${baht(sim.jobPay(p.job.id, lv))} บ./วัน · กะ ${clockText(J.start)}–${clockText(J.end)}${p.job.from > sim.s.day ? ' · เริ่มงานพรุ่งนี้' : !sim.worksToday(p) ? ' · วันนี้หยุด' : ''}</p>
      <div class="perf" role="img" aria-label="ผลงาน ${xp} จากลบ 100 ถึงบวก 100"><span>ผลงาน</span><i><u class="${xp < 0 ? 'neg' : 'pos'}" style="width:${Math.abs(xp) / 2}%"></u></i><b>${xp > 0 ? '+' : ''}${xp}</b></div>
      ${req ? `<p class="note">ขั้นต่อไป: <b>${esc(req.title)}</b> · ${baht(req.pay)} บ./วัน · โบนัส ${baht(req.bonus)} บ.</p><div class="reqs">${req.skills.map(x => chip(data.balance.skills[x.id], x.now, x.need)).join('')}${chip('เพื่อนสนิท', req.friendsNow, req.friends)}${chip('อารมณ์', req.moodNow, req.moodMin)}</div>` : '<p class="note">ถึงตำแหน่งสูงสุดแล้ว ★ อาจมีสายงานอื่นมาทาบทาม</p>'}
      <div class="tones" role="group" aria-label="จังหวะทำงาน">${toneButtons(p)}</div><p class="note">${esc(data.balance.work.tones[p.workTone || 'normal'].hint)}</p>
      <button class="sick" data-act="sick" ${sick.ok ? '' : 'disabled'}>${icon('phone', 18)}<span>โทรลาป่วย<small>${esc(sick.ok ? 'วันนี้ไม่นับขาดงาน แต่ไม่ได้ค่าจ้าง' : sick.reason)}</small></span></button>
      <button class="sick danger" data-act="quitJobAsk" ${p.away ? 'disabled' : ''}>${icon('close', 18)}<span>ลาออกจากงาน<small>${esc(p.away ? 'กลับจากทำงานก่อนค่อยลาออกนะ' : 'กลับมาเป็นอิสระ สมัครงานใหม่ได้ตลอด')}</small></span></button></section>`;
  }
  function profile() {
    coach.did('mood');
    const p = sim.person(sel), isChild = p.age === 'child', J = p.job ? data.people.jobs[p.job.id] : null;
    target = { me: true };
    const grade = isChild ? sim.schoolGrade(p) : '';
    const gradeCls = grade === 'A' ? 'g-a' : grade === 'F' ? 'g-f' : 'g-c';
    const lifeNote = isChild ? `โรงเรียน: เกรด ${grade} · การบ้านวันนี้${p.school?.homeworkDone ? 'เสร็จแล้ว ✓' : 'ยังไม่ทำ (แตะโต๊ะกินข้าว)'}` : 'ยังไม่มีงานประจำ แตะตู้จดหมายหน้าบ้าน (หนังสือพิมพ์) หรือคอมพ์เพื่อสมัครงาน';
    const spouseName = p.spouse !== null && p.spouse !== undefined ? sim.person(p.spouse)?.name : '';
    const zInfo = data.people.zodiacs?.[p.zodiac], toNext = sim.daysToNextAge(p);
    const room = sim.roomScoreAt(p.x, p.y), low = [...data.balance.needs].sort((a, b) => p.needs[a.id] - p.needs[b.id])[0], TIP = { hunger: 'แตะตู้เย็นหรือเตาเพื่อกินข้าว', energy: 'แตะเตียงให้นอนพัก', clean: 'แตะฝักบัวหรืออ่างให้อาบน้ำ', bladder: 'แตะชักโครกด่วน', fun: 'แตะทีวีหรือของเล่นสนุก', social: 'แตะคนในบ้านหรือเพื่อนบ้านเพื่อคุย' };
    const TABS = [['now', 'สถานะ', 'heart'], ['work', isChild ? 'เรียน & ทักษะ' : 'งาน & ทักษะ', isChild ? 'school' : 'bag'], ['me', 'ตัวตน', 'star']];
    const body = {
      now: () => `<div class="need-list">${data.balance.needs.map(n => `<div class="need"><span>${n.name}</span><i><u style="width:${Math.round(p.needs[n.id])}%;background:${n.color}"></u></i><span>${Math.round(p.needs[n.id])}</span></div>`).join('')}</div>
        ${p.needs[low.id] < 35 ? `<p class="tip-line">${icon('sparkle', 18)}<span>${low.name}ใกล้หมด · ${TIP[low.id] || 'รีบดูแลหน่อยนะ'}</span></p>` : ''}
        <div class="facts"><div><span>อารมณ์</span><b>${sim.moodName(p)}</b></div><div><span>ความสวยห้อง</span><b>${room}% (+${Math.round((room / 100) * (data.balance.roomScore?.moodBonus ?? 12))})</b></div></div>`,
      work: () => `${J ? hopCard(p) : ''}${J ? careerCard(p) : `<p class="note">${esc(lifeNote)}</p>`}
        <h3 class="sub-h">ทักษะ</h3><div class="facts">${Object.entries(data.balance.skills).map(([k, n]) => `<div><span>${n}</span><b>${Math.floor(p.skills[k])}</b></div>`).join('')}</div>`,
      me: () => `<div class="facts"><div><span>อายุ</span><b>${p.years} ปี · ${data.people.ages[p.age].name}</b></div>${toNext === null ? '' : `<div><span>${p.age === 'child' ? 'โตเป็นผู้ใหญ่ใน' : 'เข้าวัยชราใน'}</span><b>${toNext} วัน</b></div>`}<div><span>ราศี</span><b>${esc(zInfo?.name || 'เมษ')}</b></div><div><span>ครอบครัว</span><b>${data.goals.tiers[sim.s.goals.tier - 1].name}</b></div><div><span>เพื่อนสนิท</span><b>${sim.familyFriends()} คน</b></div>${p.expecting ? `<div><span>ตั้งครรภ์</span><b>${waitText(p)}</b></div>` : ''}${p.parents?.length ? `<div><span>ลูกของ</span><b>${esc(p.parents.join(' และ '))}</b></div>` : ''}${spouseName ? `<div><span>คู่สมรส</span><b>${esc(spouseName)} ♥</b></div>` : ''}<div><span>${sim.bondName()}</span><b>${Math.round(sim.s.bond)}</b></div></div>
        <h3 class="sub-h">นิสัย</h3><div class="trait-list">${(data.people.personalityAxes || []).map(ax => { const v = p.personality?.[ax.id] ?? 5; return `<div class="trait"><span>${esc(ax.name)}</span><i role="img" aria-label="${v} จาก 10">${Array.from({ length: 10 }, (_, i) => `<u${i < v ? ' class="on"' : ''}></u>`).join('')}</i></div>`; }).join('')}</div>`,
    };
    showTray(`<div class="head"><h2>${esc(p.name)} · ${sim.moodName(p)}</h2>${isChild ? `<span class="grade-badge ${gradeCls}">เกรด ${grade}</span>` : ''}<button class="fit" data-act="wardrobe">${icon('hanger', 18)}<span>แต่งตัว</span></button><button class="sq" data-act="close" aria-label="ปิด">${icon('close')}</button></div>
      <div class="p-tabs" role="tablist">${TABS.map(([id, t, ic]) => `<button role="tab" data-act="profTab" data-id="${id}" aria-selected="${profTab === id}">${icon(ic, 18)}<span>${t}</span>${id === 'work' && p.hopOffer && profTab !== 'work' ? '<i class="g-dot"></i>' : ''}</button>`).join('')}</div>
      <div class="p-body">${body[profTab]()}</div>`);
  }

  // ---- camera buttons: always in sight, so nobody has to guess that the house can be turned ----
  let camTip = false, zoomOpen = false, ringOff = null, profTab = 'now', moreActs = false;
  let petTab = 'status', petCollarDraft = null, adoptDraft = null;
  function petRail() {
    const el = $('petRail'); if (!el) return;
    const list = (sim.s.pets || []).filter(p => !p.kennel && !p.parkPet);
    el.hidden = hud.hidden || Boolean(build) || !tray.hidden || !list.length;
    if (el.hidden) return;
    if (put(el, petRailHtml(sim, data, target?.pet))) paintPetCanvases(el, sim, data);
  }
  function openPetSheet(petId, { focus = true } = {}) {
    const pet = sim.pet(petId);
    if (!pet) return closeTray();
    target = { pet: pet.id };
    const previewPet = petCollarDraft !== null ? { ...pet, collar: petCollarDraft } : null;
    showTray(petSheetHtml(sim, data, pet, { tab: petTab, collarDraft: petCollarDraft, personId: sel, paused: speed === 0 }));
    paintPetCanvases(tray, sim, data, previewPet);
    if (focus) scene.focusPet(pet.id, true);
  }
  let petShowDraft = null;
  function renderPetShowModal() {
    if (!petShowDraft) return;
    const showSim = communitySession ? communitySession.homeSim : sim;
    open(petShowModalHtml(showSim, data, petShowDraft));
    paintPetCanvases(sheet, showSim, data);
  }
  function renderAdoptModal() {
    if (!adoptDraft) return;
    open(adoptModalHtml(data, adoptDraft, { money: adoptDraft.mode === 'creator' ? Infinity : sim.s.money }));
    paintPetCanvases(sheet, sim, data, { ...adoptDraft, ageDays: 0 });
  }
  const seenCam = () => { if (!camTip) return; camTip = false; opts.camSeen = true; saveOpts(); };
  function camBar() {
    petRail();
    const z = scene.view.tz, [lo, hi] = scene.limits(), mouse = matchMedia('(pointer: fine)').matches, b = (act, ic, label, off) => `<button class="sq" data-act="${act}" aria-label="${label}" title="${label}" ${off ? 'disabled' : ''}>${icon(ic, 20)}</button>`;
    const tip = camTip && !build ? `<div class="tip" role="note"><p>มองมุมไหนไม่ชัด <b>หมุนบ้านได้ 4 ด้าน</b></p><p>${mouse ? 'ลากเมาส์เพื่อเลื่อน หมุนล้อเมาส์เพื่อซูม หรือกด Q กับ E เพื่อหมุน' : 'ลากนิ้วเพื่อเลื่อน ถ่างสองนิ้วเพื่อซูม'}</p><button data-act="camOk">เข้าใจแล้ว</button></div>` : '';
    const fl = scene.floor();
    const flBtn = (build || sim.hasUpperFloor()) ? `<button class="fl-pill${fl ? ' is-up' : ''}" data-act="floorToggle" aria-label="สลับชั้น (ตอนนี้ชั้น ${fl + 1})" title="สลับชั้น 1 / ชั้น 2">${fl ? 'ชั้น 2' : 'ชั้น 1'}</button>` : '';
    const el = $('cam'); el.hidden = hud.hidden || (!build && !tray.hidden); el.classList.toggle('new', camTip);
    if (build) return put(el, `${camTip ? '<div class="spot" data-act="camOk"></div><div class="tip is-spot" role="note"><p>มองมุมไหนไม่ชัด กดปุ่มนี้เพื่อ<b>หมุนบ้านได้ 4 ด้าน</b></p><button data-act="camOk">เข้าใจแล้ว</button></div>' : ''}${flBtn}${b('camR', 'turnRight', 'หมุนบ้าน')}`);
    put(el, `${tip}${zoomOpen ? `${b('zoomIn', 'plus', 'ซูมเข้า', z >= hi * .99)}${b('zoomOut', 'minus', 'ซูมออก', z <= lo * 1.01)}` : ''}<button class="sq" data-act="zoomMenu" aria-expanded="${zoomOpen}" aria-label="ซูม" title="ซูม">${icon('zoom', 20)}</button>${flBtn}${b('camR', 'turnRight', 'หมุนบ้าน')}<button class="sq alb-hud-btn" data-act="snapPhoto" aria-label="ถ่ายภาพครอบครัว" title="ถ่ายภาพครอบครัว">${icon('camera', 20)}</button>${b('map', 'map', 'แผนที่ย่าน')}`);
  }

  // ---- decorating & sandbox build mode ----
  const T = id => data.catalog.items[id];
  const DOOR_LABELS = { door: 'ประตูบานเปิด', archway: 'ซุ้มประตู', open: 'เปิดโล่ง' };
  const WALL_MODES = { cutaway: 'ตัด', up: 'ขึ้น', down: 'พับ' };
  const WALL_ORDER = ['cutaway', 'up', 'down'];
  function pushUndo() {
    if (!build) return;
    build.undo.push({ lot: structuredClone(sim.s.lot), objects: structuredClone(sim.s.objects), money: sim.s.money, nextId: sim.s.nextId, paid: sim.goalPaid || 0, dug: sim.s.goals.n.dug });
    if (build.undo.length > 20) build.undo.shift();
  }
  function startBuild(initialMode = 'buy', initialTool = 'wall') {
    if (sim.repoLock) return toast(sim.repoLock, true);
    closeTray();
    build = { mode: initialMode, group: data.catalog.groups[0]?.id || 'seating', tab: 'wall', tool: initialTool, floorId: 'oak', wallId: 'rose_leaves', extId: 'brick', wallSide: 'in', fill: true, sticky: false, roomA: null, plan: null, undo: [], g: null, door: null, was: speed };
    speed = 0; if (!opts.camSeen) camTip = true; scene.build(true); buildTray(); scene.home(); syncMusic(); refresh();
  }
  // Before the clock runs: a house without a bed, a fridge or a toilet says so once.
  const BASIC_WORDS = { sleep: 'เตียง', snack: 'ตู้เย็น', use_toilet: 'ชักโครก' };
  let basicsTold = '';
  function leaveBuild() {
    const gone = missingBasics(sim), key = `${cur}|${sim.s.familyName}|${gone.join()}`;
    if (!gone.length || basicsTold === key) return endBuild();
    basicsTold = key;
    open(`${head('บ้านยังขาดของจำเป็น')}<p>ยังไม่มี<b>${gone.map(a => BASIC_WORDS[a]).join(' ')}</b> ถ้าเริ่มเลย คนในบ้านจะหิว ง่วง หรืออั้นไม่ไหว กลับมาแต่งเพิ่มทีหลังได้เสมอ</p><div class="foot"><button data-act="basicsGo">เริ่มเลย</button><button class="main" data-act="shut">แต่งต่อ</button></div>`);
  }
  function endBuild() { coach.did('finish'); keepHints(); seenCam(); speed = build.was; build = null; scene.build(false); closeTray(); scene.home(); save(); syncMusic(); refresh(); nudgeDay1Job(false); }
  // Teaching lines show only until the player has built once; after that the house gets the room.
  const hintSeen = new Set();
  const hint = (k, text) => { if (opts.hints?.[k]) return ''; hintSeen.add(k); return `<p class="note">${text}</p>`; };
  const keepHints = () => { if (!hintSeen.size) return; opts.hints = { ...opts.hints, ...Object.fromEntries([...hintSeen].map(k => [k, 1])) }; hintSeen.clear(); saveOpts(); };
  function buildTray() {
    const b = build, g = b.g, t = g && T(g.type), note = g && data.narrative?.catalogNotes?.[g.type];
    const wm = scene.wallMode();
    const cfg = data.balance.build || {};
    const floors = data.home.roomStyles?.floors || [], walls = data.home.roomStyles?.walls || [], exts = data.home.roomStyles?.exterior || [];
    const doorDef = b.door ? (data.home.doors || []).find(d => d.id === b.door) : null;
    let html = '';
    if (doorDef) {
      html = `<div class="head"><h2>${esc(doorDef.name)}</h2><button data-act="dropDoor">กลับ</button></div><p class="note">สลับได้อิสระฟรี: <b>ซุ้มประตู/เปิดโล่ง</b> เดินทะลุทันทีและแชร์ค่าความสวยห้องข้ามโซน · <b>ประตูบานเปิด</b> แยกโซนห้อง</p><div class="slots">${Object.entries(DOOR_LABELS).map(([k, label]) => `<button data-act="setDoor" data-id="${doorDef.id}" data-k="${k}" aria-pressed="${sim.doorKind(doorDef.id) === k}">${label}</button>`).join('')}</div>`;
    } else if (g) {
      const orig = g.id ? sim.obj(g.id) : null;
      const stacked = g.id ? sim.s.objects.filter(q => q.hostId === g.id) : [];
      const sellSum = orig ? [orig, ...stacked].reduce((sum, q) => sum + sim.sellPrice(q), 0) : 0;
      const isFreeR = !g.id && sim.isFreeReward(g.type);
      const canClone = Boolean(g.id && !t.hidden && !t.memorial);
      const surfaceHint = g.hostId ? 'วางซ้อนบนพื้นผิวนี้ได้เลย!' : (t.bonus ? `โบนัส: ${t.bonus}` : (t.onSurface ? 'วางบนเคาน์เตอร์/โต๊ะ หรือวางบนพื้นได้อิสระ' : ''));
      html = `<div class="head"><h2>${t.name}</h2><b>${g.id ? (orig?.freeReward && !stacked.length ? 'เก็บคืน (วางฟรีใหม่ได้)' : `ขายได้ ${baht(sellSum)} บ.${stacked.length ? ` (รวมของบนโต๊ะ)` : ''}`) : (isFreeR ? 'ชิ้นแรกฟรี!' : `ราคา ${baht(t.price)} บ.`)}</b></div><p class="note ${g.ok ? '' : 'bad'}">${g.ok ? (surfaceHint || note || 'ลากชิ้นงานหรือแตะพื้นเพื่อย้าย') : g.reason}</p>${surfaceHint && note ? `<p class="note cat-note">${note}</p>` : ''}<div class="row build-row"><button class="turn-big" data-act="rotate" aria-label="หมุนของ">${icon('turnRight', 24)}<span>หมุนของ</span></button>${canClone ? `<button data-act="eyedrop" title="ดูดของซื้อเพิ่ม">${icon('eyedropper', 16)} ซื้อเพิ่ม</button>` : (!g.id && !g.fix ? `<button class="sticky-pill" data-act="bSticky" aria-pressed="${b.sticky}" title="วางชิ้นเดิมต่อเนื่อง">วางต่อเนื่อง</button>` : '')}${g.id ? `<button data-act="sell">${orig?.freeReward ? 'เก็บคืน' : 'ขาย'}</button>` : ''}<button data-act="drop">ยกเลิก</button>${g.fix === 'door' ? '<button class="main" data-act="fixDoor">ใส่ประตู</button>' : g.fix === 'stairs' ? '<button class="main" data-act="fixStairs">วางบันได</button>' : `<button class="${g.id ? 'main' : 'reward'}" data-act="place" ${g.ok ? '' : 'disabled'}>${g.id ? 'วางตรงนี้' : (isFreeR ? 'วางฟรี' : 'ซื้อและวาง')}</button>`}</div>`;
    } else {
      const topBar = `<div class="head build-head">
        <div class="mode-sw"><button data-act="bMode" data-k="buy" aria-pressed="${b.mode === 'buy'}">ซื้อของ</button><button data-act="bMode" data-k="build" aria-pressed="${b.mode === 'build'}">ก่อสร้าง</button></div>
        <button data-act="map" aria-label="แผนที่ย่าน">ย่าน</button>
        <button class="wall-pill" data-act="wallVis" aria-label="โหมดผนัง ${WALL_MODES[wm]}">${icon('eye', 15)} ${WALL_MODES[wm]}</button>
        <button class="sq" data-act="bUndo" ${b.undo.length ? '' : 'disabled'} aria-label="ย้อนกลับ">${icon('undo', 18)}</button>
        <button class="main" data-act="endBuild">เสร็จ</button>
      </div>`;
      if (b.mode === 'buy') {
        const list = Object.entries(data.catalog.items).filter(([, i]) => i.group === b.group && !i.hidden && (!i.limitedId || sim.isRewardUnlocked(i)));
        if (b.group === 'rewards') list.sort(([, a], [, c]) => Number(sim.isRewardUnlocked(c)) - Number(sim.isRewardUnlocked(a)));
        html = `${topBar}<div class="tabs">${data.catalog.groups.map(x => `<button data-act="group" data-id="${x.id}" aria-pressed="${x.id === b.group}">${x.name}</button>`).join('')}</div><div class="shelf">${list.map(([id, i]) => {
          const isPetTrophy = Boolean(i.petShowReward);
          const isReward = Boolean(i.rewardGoal || i.rewardGoals || isPetTrophy || i.limitedId), openR = sim.isRewardUnlocked(i), freeR = openR && sim.isFreeReward(id);
          const cost = freeR ? 0 : i.price, poor = openR && cost > sim.s.money;
          return `<button data-act="${openR ? 'item' : isPetTrophy ? 'petTrophyLock' : 'seeGoal'}" data-id="${openR ? id : esc(i.rewardGoal || i.rewardGoals?.[0] || '')}" class="${!openR ? 'g-lock' : poor ? 'poor' : ''}">${openR && isReward ? rewardTag(freeR) : ''}<canvas data-item="${id}"></canvas><span class="it-n">${i.name}</span><small>${!openR ? (isPetTrophy ? 'ประกวดวันอาทิตย์' : '<u>ดูเป้าหมาย</u>') : freeR ? `ฟรี · ★${i.decor}` : `${baht(cost)}\u00A0บ.${i.decor ? ` · ★${i.decor}` : ''}`}</small></button>`;
        }).join('')}</div>${b.group === 'rewards' ? hint('rewards', 'ของรางวัลจากสมุดเป้าหมาย ชิ้นแรกวางฟรีและมีโบนัสพิเศษ') : hint('buy', 'แตะพื้นเพื่อวาง · แตะของเดิมเพื่อย้าย/ขาย')}`;
      } else {
        const curFl = scene.floor();
        const bTabs = `<div class="tabs">
          <button data-act="bTab" data-k="wall" aria-pressed="${b.tab === 'wall'}">${icon('wall', 16)} ผนัง</button>
          <button data-act="bTab" data-k="stairs" aria-pressed="${b.tab === 'stairs'}">${icon('room', 16)} บันได</button>
          <button data-act="bTab" data-k="open" aria-pressed="${b.tab === 'open'}">${icon('door', 16)} ประตู/หน้าต่าง</button>
          <button data-act="bTab" data-k="floor" aria-pressed="${b.tab === 'floor'}">${icon('floor', 16)} พื้น${curFl ? 'ชั้น 2' : ''}</button>
          <button data-act="bTab" data-k="paint" aria-pressed="${b.tab === 'paint'}">${icon('paint', 16)} ทาสีผนัง</button>
          <button data-act="bTab" data-k="pool" aria-pressed="${b.tab === 'pool'}">${icon('drop', 16)} สระน้ำ</button>
        </div>`;
        let body = '';
        if (b.tab === 'stairs') {
          const stairIds = ['stairs_wood', 'stairs_modern', 'stairs_runner'];
          body = `<div class="shelf">${stairIds.map(id => {
            const it = T(id), poor = it.price > sim.s.money;
            return `<button data-act="item" data-id="${id}" class="${poor ? 'poor' : ''}"><canvas data-item="${id}"></canvas><span class="it-n">${it.name}</span><small>${baht(it.price)} บ. · ★${it.decor}</small></button>`;
          }).join('')}</div>${hint('stairs', 'วางบันไดจากชั้น 1 แล้วกดปุ่ม "ชั้น 2" เพื่อเริ่มปูพื้นและสร้างห้องชั้นบน')}`;
        } else if (b.tab === 'wall') {
          body = `<div class="btools">
            <button data-act="bTool" data-k="wall" aria-pressed="${b.tool === 'wall'}">${icon('wall', 18)}<span>ก่อผนัง<small>${cfg.wall ?? 35} บ.</small></span></button>
            <button data-act="bTool" data-k="room" aria-pressed="${b.tool === 'room'}">${icon('room', 18)}<span>สร้างห้อง<small>แตะ 2 มุม</small></span></button>
            <button data-act="bTool" data-k="demolish" aria-pressed="${b.tool === 'demolish'}">${icon('trash', 18)}<span>ทุบผนัง<small>+${cfg.wallRefund ?? 25} บ.</small></span></button>
            ${curFl === 1
              ? `<button data-act="bTool" data-k="railing" aria-pressed="${b.tool === 'railing'}">${icon('wall', 18)}<span>ราวกันตก<small>${cfg.railing ?? 25} บ.</small></span></button>
                 <button data-act="bTool" data-k="rm_railing" aria-pressed="${b.tool === 'rm_railing'}">${icon('trash', 18)}<span>ลบราว<small>+${cfg.railingRefund ?? 15} บ.</small></span></button>`
              : `<button data-act="bBulldoze">${icon('bulldoze', 18)}<span>ทุบบ้าน<small>เริ่มใหม่</small></span></button>`}
          </div>
          ${b.plan ? '' : b.roomA ? `<p class="note">เลือกมุมแรก (${b.roomA[0]},${b.roomA[1]}) แล้ว แตะมุมตรงข้ามเพื่อดูห้องก่อนยืนยัน</p>` : hint(`wall-${b.tool}`, b.tool === 'room' ? 'แตะ 2 มุมบนพื้นเพื่อดูห้องก่อน แล้วกดยืนยัน' : b.tool === 'demolish' ? 'แตะเส้นผนังที่ต้องการทุบทิ้ง แล้วกดยืนยัน' : b.tool === 'railing' ? 'แตะขอบพื้นชั้น 2 เพื่อวางราวกันตกระเบียง แล้วกดยืนยัน' : 'แตะเส้นกริดบนพื้นที่สร้างได้เพื่อดูผนังก่อน แล้วกดยืนยัน')}`;
        } else if (b.tab === 'open') {
          body = `<div class="btools">
            <button data-act="bTool" data-k="door" aria-pressed="${b.tool === 'door'}">${icon('door', 18)}<span>ประตู<small>${cfg.door ?? 90} บ.</small></span></button>
            <button data-act="bTool" data-k="archway" aria-pressed="${b.tool === 'archway'}">${icon('room', 18)}<span>ซุ้มประตู<small>${cfg.archway ?? 70} บ.</small></span></button>
            <button data-act="bTool" data-k="window" aria-pressed="${b.tool === 'window'}">${icon('window', 18)}<span>หน้าต่าง<small>${cfg.window ?? 65} บ.</small></span></button>
            <button data-act="bTool" data-k="clear_open" aria-pressed="${b.tool === 'clear_open'}">${icon('trash', 18)}<span>ลบช่อง<small>คืนเงิน</small></span></button>
          </div>
          ${b.back ? (b.plan ? '' : `<p class="note">แตะผนังด้านที่อยากให้เป็นทางเข้า แล้วจะกลับไปวาง${T(b.back.type).name}ต่อ</p>`) : hint('open', 'แตะเส้นผนังที่มีอยู่เพื่อลองวางประตูหรือหน้าต่าง แล้วกดยืนยัน')}`;
        } else if (b.tab === 'floor') {
          body = `<div class="row toggle-row" style="margin-bottom:6px"><button data-act="bFill" data-v="1" aria-pressed="${b.fill}" style="flex:1">เททั้งห้อง</button><button data-act="bFill" data-v="0" aria-pressed="${!b.fill}" style="flex:1">ปูทีละช่อง</button></div>
          <div class="shelf swatch-shelf"><button data-act="bFloor" data-id="" aria-pressed="${b.floorId === ''}"><span class="sw" style="background:${curFl ? '#9aa4b2' : '#7fa678'}"></span>${curFl ? 'ลบพื้นชั้น 2' : 'สนามหญ้า'}<small>ฟรี</small></button>${floors.map(st => `<button data-act="bFloor" data-id="${st.id}" aria-pressed="${b.floorId === st.id}"><span class="sw" style="background:${st.floorColor}"></span>${esc(st.name)}<small>${cfg.floor ?? 15} บ./ช่อง</small></button>`).join('')}</div>
          ${hint('floor', curFl ? 'แตะพื้นเหนือห้องชั้น 1 เพื่อปูพื้นชั้น 2 (ยื่นเป็นระเบียงได้ 1 ช่อง)' : 'แตะพื้นเพื่อดูลายก่อน แล้วกดยืนยัน')}`;
        } else if (b.tab === 'pool') {
          body = `<div class="btools">
            <button data-act="bTool" data-k="dig_pool" aria-pressed="${b.tool === 'dig_pool'}">${icon('drop', 18)}<span>ขุดสระ<small>${cfg.pool ?? 80} บ./ช่อง</small></span></button>
            <button data-act="bTool" data-k="fill_pool" aria-pressed="${b.tool === 'fill_pool'}">${icon('trash', 18)}<span>ถมสระ<small>+${cfg.poolRefund ?? 50} บ.</small></span></button>
            <button data-act="item" data-id="pool_ladder">${icon('room', 18)}<span>บันไดสระ<small>${T('pool_ladder').price} บ.</small></span></button>
            <button data-act="item" data-id="diving_board">${icon('star', 18)}<span>สปริงบอร์ด<small>${T('diving_board').price} บ.</small></span></button>
          </div>
          ${hint('pool', 'แตะพื้นกลางแจ้งชั้น 1 เพื่อดูสระก่อน แล้วกดยืนยัน')}`;
        } else {
          const allCost = sim.exteriorAllCost(b.extId, curFl);
          const side = `<button data-act="bWallSide" data-k="in" aria-pressed="${b.wallSide === 'in'}" aria-label="ในบ้าน (วอลเปเปอร์)">ในบ้าน</button><button data-act="bWallSide" data-k="ext" aria-pressed="${b.wallSide === 'ext'}" aria-label="นอกบ้าน (5 ลาย)">นอกบ้าน</button><i class="split"></i>`;
          body = (b.wallSide === 'in'
            ? `<div class="row toggle-row one-line">${side}<button data-act="bFill" data-v="1" aria-pressed="${b.fill}" aria-label="ทาทั้งห้อง">ทั้งห้อง</button><button data-act="bFill" data-v="0" aria-pressed="${!b.fill}" aria-label="ทาผนังทีละแผ่น">แผ่นเดียว</button></div>
              <div class="shelf swatch-shelf">${walls.map(st => { const openW = sim.isRewardUnlocked(st), isRW = Boolean(st.rewardGoal || st.rewardGoals); return `<button data-act="bPaint" data-id="${st.id}" class="${openW ? '' : 'g-lock'}" aria-pressed="${b.wallId === st.id}" ${openW ? '' : 'disabled'}><span class="sw" style="background:${st.wallColor}"></span>${esc(st.name)}<small>${!openW ? 'รางวัลเป้าหมาย' : isRW ? 'ฟรี (รางวัล)' : `${cfg.wallPaint ?? 15} บ./แผ่น`}</small></button>`; }).join('')}</div>
              ${hint('paint', 'แตะเส้นผนังเพื่อดูลายก่อน แล้วกดยืนยัน')}`
            : `<div class="row toggle-row one-line">${side}<button class="reward" data-act="bExtAll" ${allCost <= 0 || allCost > sim.s.money ? 'disabled' : ''}>ทาทั้งหลัง (${allCost > 0 ? `${baht(allCost)} บ.` : 'ครบแล้ว'})</button></div>
              <div class="shelf swatch-shelf">${exts.map(st => `<button data-act="bExt" data-id="${st.id}" aria-pressed="${b.extId === st.id}"><span class="sw" style="background:${st.wallColor}"></span>${esc(st.name)}<small>${st.price ?? 15} บ./แผ่น</small></button>`).join('')}</div>
              ${hint('ext', 'แตะผนังรอบนอกหรือกด "ทาทั้งหลัง" แล้วกดยืนยัน')}`);
        }
        html = `${topBar}${bTabs}${body}${b.plan ? planBar(b.plan) : ''}`;
      }
    }
    showTray(html);
    for (const c of tray.querySelectorAll('canvas:not([data-done])')) { c.dataset.done = 1; thumb(c, c.dataset.item); }
  }
  let surfRoom = 'living';
  function surfacesSheet(roomId = surfRoom) {
    surfRoom = roomId;
    const rooms = data.home.rooms || [], cur = sim.s.rooms?.[surfRoom] || {};
    const floors = data.home.roomStyles?.floors || [], walls = data.home.roomStyles?.walls || [];
    const btn = (kind, st) => {
      const on = cur[kind] === st.id, poor = !on && (st.price || 0) > sim.s.money;
      const swatch = kind === 'floor' ? st.floorColor : st.wallColor;
      return `<button class="wide${poor ? ' poor' : ''}" data-act="buyStyle" data-r="${surfRoom}" data-k="${kind}" data-id="${st.id}" aria-pressed="${on}" ${on || poor ? 'disabled' : ''}><span style="display:inline-block;width:12px;height:12px;border-radius:50%;background:${swatch};border:1px solid #3a335044;margin-right:6px;vertical-align:middle"></span>${esc(st.name)}<small>${on ? 'ใช้อยู่' : `${st.price ? `${baht(st.price)} บ.` : 'ฟรี'}${st.decor ? ` · ★${st.decor}` : ''}`}</small></button>`;
    };
    open(`${head(`ลายพื้น & ผนัง · มี ${baht(sim.s.money)} บ.`)}<div class="slots">${rooms.map(r => `<button data-act="surfRoom" data-id="${r.id}" aria-pressed="${r.id === surfRoom}">${esc(r.name)}</button>`).join('')}</div><p class="note">เลือกเปลี่ยนลายกระดาษพื้นและวอลเปเปอร์แยกแต่ละห้อง (ลายพรีเมียมช่วยเพิ่ม Room Score ด้วย)</p><fieldset><legend>พื้นห้อง</legend><div class="pick">${floors.map(st => btn('floor', st)).join('')}</div></fieldset><fieldset><legend>วอลเปเปอร์ผนัง</legend><div class="pick">${walls.map(st => btn('wall', st)).join('')}</div></fieldset>`);
  }
  const shortK = n => n >= 1000 ? `${+(n / 1000).toFixed(1)}k` : `${n}`;
  const lotSizeChip = l => {
    const tag = l.sizeTag || 'M', cols = l.cols || 11, rows = l.rows || 10;
    const cls = tag.startsWith('S') ? 'size-s' : tag.startsWith('L') ? 'size-l' : 'size-m';
    const label = l.sizeLabel || `${cols}×${rows}`;
    return `<div class="lot-meta-row"><span class="lot-size-chip ${cls}">${esc(tag)} · ${esc(label)} ช่อง</span>${l.outdoorBonus ? `<span class="lot-size-chip">สวน +${l.outdoorBonus}</span>` : ''}</div>`;
  };
  const syncMapScroll = prevLeft => {
    const wrap = sheet.querySelector('.nmap-wrap');
    if (!wrap) return;
    if (prevLeft !== null && prevLeft !== undefined) { wrap.scrollLeft = prevLeft; return; }
    const active = wrap.querySelector('.map-pin[aria-pressed=true]');
    if (active) wrap.scrollLeft = Math.max(0, active.offsetLeft - wrap.clientWidth / 2);
  };
  const freshNpcOccupants = l => {
    if (!l?.npcFamily) return null;
    const fam = (data.people.npcFamilies || []).find(f => f.id === l.npcFamily);
    if (!fam) return null;
    const members = (fam.members || []).map(vid => (data.people.visitors || []).find(v => v.id === vid)).filter(Boolean);
    return members.length ? { family: fam, members } : null;
  };
  function npcMembersHtml(occ, live) {
    const zods = data.people.zodiacs || {};
    const chips = occ.members.map(m => {
      const zName = zods[m.zodiac]?.name || 'เมษ';
      const nb = live ? (sim.s.neighbors?.[m.id] || { bond: 10 }) : null;
      const tier = live ? sim.relTier(nb.bond) : null;
      return `<span class="npc-chip"><b>${esc(m.name)}</b>${m.age && m.age !== 'adult' ? ` (${data.people.ages[m.age].name})` : ''} · ราศี${esc(zName)}${live ? ` · ${tier.badge ? `${tier.badge} ` : ''}${esc(tier.name)} (${Math.round(nb.bond)})` : ''}</span>`;
    });
    return `<div class="npc-roster">${chips.slice(0, 3).join('')}</div>${chips.length > 3 ? `<details class="npc-more"><summary>ดูสมาชิกบ้านนี้ (${chips.length} คน)</summary><div class="npc-roster">${chips.slice(3).join('')}</div></details>` : ''}`;
  }
  function neighborhoodMapHtml({ townId = 'paper', lots, commLots = [], selectedId, currentId, currentCommId = null, actName, commActName = 'mPickComm', canAfford, getOccupants }) {
    const pins = lots.map((l, idx) => {
      const mx = l.map?.x ?? (18 + (idx % 3) * 32), my = l.map?.y ?? (17 + Math.floor(idx / 3) * 33);
      const sel = l.id === selectedId, here = l.id === currentId, occ = here ? null : getOccupants(l);
      const ok = !occ && canAfford(l);
      const tag = here ? 'บ้านเรา' : occ ? esc(occ.family.short || occ.family.name) : shortK(l.price || 0);
      const shape = `shape-${l.shape || 'std'}`;
      const cls = `map-pin ${shape}${l.kind === 'empty' ? ' is-empty' : ''}${here ? ' is-here' : ''}${occ?.playerFamily ? ' is-player' : occ ? ' is-npc' : ''}${!here && !occ && !ok ? ' is-lock' : ''}`;
      return `<button class="${cls}" style="left:${mx}%;top:${my}%" data-act="${actName}" data-id="${l.id}" aria-pressed="${sel}" aria-label="${esc(occ ? occ.family.name : l.name)} ${esc(l.sizeLabel || '')}">
        ${mapPinSvg(l, occ)}
        <span class="pin-pill">${tag}</span>
      </button>`;
    }).join('');
    const commPins = commLots.map(c => {
      const mx = c.map?.x ?? 50, my = c.map?.y ?? 50;
      const sel = c.id === selectedId, here = c.id === currentCommId, soon = !c.open;
      const tag = here ? 'อยู่ที่นี่' : soon ? `${esc(c.hudName || c.name)} · เร็วๆ นี้` : esc(c.hudName || c.name);
      const cls = `map-pin is-comm${here ? ' is-here' : ''}${soon ? ' is-soon' : ''}`;
      return `<button class="${cls}" style="left:${mx}%;top:${my}%" data-act="${commActName}" data-id="${esc(c.id)}" aria-pressed="${sel}" aria-label="${esc(c.name)}${soon ? ' เปิดเร็วๆ นี้' : ''}">
        ${communityPinSvg(c)}
        <span class="pin-pill">${tag}</span>
      </button>`;
    }).join('');
    const zones = townId === 'paw' ? (data.community?.towns?.paw?.zones || []) : (data.home.zones || []);
    const hint = townId === 'paw'
      ? `ปัดดูได้ทั้งเมืองอุ้งเท้า (${lots.length} บ้านพัก${commLots.length ? ` · ${commLots.length} ย่านชุมชน` : ''})`
      : `ปัดดูได้ทั้งย่าน ${lots.length} แปลง`;
    return `<div class="nmap-wrap"><div class="nmap">${townBgSvg(townId, zones)}${pins}${commPins}</div></div><p class="nmap-hint">${hint}</p>`;
  }
  let mapSel = null, mapTown = 'paper', communitySession = null, tripDraft = null, shopDraft = null;
  function openKennelSheet(kennelPetId) {
    if (!communitySession) return;
    const kpet = sim.pet(kennelPetId);
    if (!kpet?.kennel) return;
    target = { pet: kennelPetId, kennel: true };
    showTray(kennelPetSheetHtml(communitySession, data, kpet));
    paintPetCanvases(tray, sim, data);
  }
  function renderTripModal() {
    if (!tripDraft) return;
    const hSim = communitySession ? communitySession.homeSim : sim;
    open(tripModalHtml(hSim, data, tripDraft));
    for (const c of sheet.querySelectorAll('canvas[data-trip-face]')) {
      const p = hSim.person(+c.dataset.tripFace);
      if (p) portrait(c, dollLook(p));
    }
    paintPetCanvases(sheet, hSim, data);
  }
  function renderLuckyModal(lastReward = null) {
    if (!communitySession) return;
    open(plazaLuckyModalHtml(communitySession, data, { lastReward }));
    const cv = sheet.querySelector('canvas[data-lucky-item]');
    if (cv) thumb(cv, cv.dataset.luckyItem);
  }
  function renderShopCounterModal() {
    if (!communitySession) return;
    shopDraft ??= { previewPetId: null, tryCollarId: null };
    open(shopCounterModalHtml(communitySession, data, shopDraft));
    const { previewPet } = shopPreviewTarget(communitySession, shopDraft.previewPetId, shopDraft.tryCollarId);
    paintPetCanvases(sheet, sim, data, previewPet);
  }
  function returnFromCommunity() {
    if (!communitySession) return;
    closeTray();
    if (sheet.open) sheet.close();
    syncCommunityToHome(communitySession);
    sim = communitySession.homeSim;
    communitySession = null;
    tripDraft = null;
    shopDraft = null;
    sel = 0; speed = 1; alertsOpen = false; lastCash = Math.round(sim.s.money); clearCashDelta();
    reloadSceneWithCurtain(sim, 'กำลังกลับบ้าน...'); scene.home(); scene.select(0);
    save(); syncAudioTime(); syncMusic(); refresh();
    toast('กลับมาถึงบ้านแล้ว!');
  }
  function lotOccupantInfo(l) {
    if (!l) return null;
    const pf = cur >= 0 ? town.familyAtLot(cur, l.id, sim.s) : null;
    if (pf) {
      return {
        playerFamily: pf,
        family: { name: `ครอบครัว${pf.familyName}`, short: pf.familyName, bio: pf.familyBio || 'ครอบครัวของเราอีกบ้านหนึ่งในย่านเดียวกัน (แช่แข็งความต้องการไว้ตอนไม่ได้เล่น)' },
        members: pf.people || [],
      };
    }
    return sim.lotOccupants(l.id);
  }
  function neighborhoodSheet(keepScroll = false) {
    const hSim = communitySession ? communitySession.homeSim : sim;
    const prevLeft = keepScroll ? sheet.querySelector('.nmap-wrap')?.scrollLeft ?? null : null;
    const allHomeLots = data.home.neighborhood || [];
    const townHomeLots = allHomeLots.filter(l => (l.town || 'paper') === mapTown);
    const townCommLots = communityLots(data).filter(c => (c.town || 'paw') === mapTown);
    const curId = hSim.s.lotId || 'lot_starter', eq = hSim.houseValue(), billsDue = hSim.s.bills?.amount || 0, netEq = eq - billsDue;
    const townList = cur >= 0 ? town.list(cur, hSim.s) : [];
    const fund = data.balance.build?.startingFund ?? 20000;
    const pickedComm = townCommLots.find(c => c.id === mapSel) || null;
    const pickedHome = pickedComm ? null : (townHomeLots.find(l => l.id === mapSel) || townHomeLots.find(l => l.id === curId) || townHomeLots[0] || null);
    const selectedId = pickedComm ? pickedComm.id : (pickedHome?.id || townCommLots[0]?.id || curId);
    mapSel = selectedId;

    let detailHtml = '';
    let borderColor = '#d99b26';
    let hereHome = false;

    if (pickedComm) {
      detailHtml = communityLotDetailHtml(pickedComm, hSim, data, { inCommunity: Boolean(communitySession), currentLotId: communitySession?.lotId || null });
    } else if (pickedHome) {
      borderColor = pickedHome.color || '#c98476';
      hereHome = pickedHome.id === curId;
      const occ = hereHome ? null : lotOccupantInfo(pickedHome);
      const pf = occ?.playerFamily || null;
      const net = Math.max(0, (pickedHome.price || 0) - netEq);
      const poor = !hereHome && !occ && net > hSim.s.money;
      const canNewHere = !hereHome && !occ && townList.length < town.maxFamilies && (pickedHome.price || 0) <= fund;
      const badge = hereHome ? 'บ้านเรา' : pf ? `ครอบครัวของเรา (${occ.members.length} คน)` : occ ? `บ้านเพื่อนบ้าน (${occ.members.length} คน)` : poor ? 'เงินยังไม่พอ' : pickedHome.kind === 'empty' ? 'ที่ดินเปล่า' : 'บ้านว่างพร้อมขาย';
      if (communitySession) {
        detailHtml = `<div class="lot-top"><b>${esc(pickedHome.name)}</b><span class="lot-badge${hereHome ? ' home' : ''}">${badge}</span></div>
          ${lotSizeChip(pickedHome)}
          <small>${esc(pickedHome.tag)}</small>
          <p class="note" style="margin:6px 0">กำลังเที่ยวอยู่ที่ <b>${esc(communitySession.lotDef.name)}</b> — กลับบ้านก่อนเพื่อจัดการแปลงบ้านพักหรือย้ายบ้าน</p>
          <div class="row" style="margin-top:8px"><button class="main" style="flex:1" data-act="commReturnHome">${icon('home', 18)} กลับบ้าน</button></div>`;
      } else {
        detailHtml = pf
          ? `<div class="lot-top"><b>${esc(occ.family.name)}</b><span class="lot-badge player">${badge}</span></div>
             ${lotSizeChip(pickedHome)}
             <small>${esc(pickedHome.name)} · วันที่ ${pf.day} · เงินสด ${baht(pf.money)} บ.</small>
             <small>${esc(occ.family.bio)}</small>
             ${npcMembersHtml(occ, true)}
             <div class="row two-eq" style="margin-top:8px">
               <button class="main" data-act="switchTownFam" data-id="${esc(pf.id)}">สลับไปเล่นบ้านนี้</button>
               <button data-act="inviteTownFam" data-id="${esc(pf.id)}">ชวนมาเยี่ยมบ้าน</button>
             </div>
             <div class="row" style="margin-top:6px">
               <button class="danger" style="flex:1" data-act="dropTownFamConfirm" data-id="${esc(pf.id)}">ย้ายครอบครัวนี้ออกจากย่าน</button>
             </div>`
          : occ
          ? `<div class="lot-top"><b>${esc(occ.family.name)}</b><span class="lot-badge npc">${badge}</span></div>
             ${lotSizeChip(pickedHome)}
             <small>${esc(pickedHome.name)} · ${esc(pickedHome.tag)}</small>
             <small>${esc(occ.family.bio)}</small>
             ${npcMembersHtml(occ, true)}
             <div class="row two-eq" style="margin-top:8px">
               <button class="main" data-act="npcVisitOpen" data-id="${pickedHome.id}">ไปเที่ยวบ้านนี้</button>
               <button data-act="mapInvite" data-id="${pickedHome.id}">ชวนมาเยี่ยมบ้าน</button>
             </div>
             <div class="row" style="margin-top:6px">
               <button style="flex:1" data-act="evictNpc" data-id="${pickedHome.id}">ย้ายไปกล่องครอบครัว</button>
             </div>`
          : `<div class="lot-top"><b>${esc(pickedHome.name)}</b><span class="lot-badge${pickedHome.kind === 'empty' && !poor ? ' empty' : ''}${poor ? ' lock' : ''}${hereHome ? ' home' : ''}">${badge}</span></div>
             ${lotSizeChip(pickedHome)}
             <small>${esc(pickedHome.tag)}</small>
             <small>${esc(pickedHome.desc)}</small>
             <div class="lot-price">${hereHome ? 'กำลังอาศัยอยู่ที่แปลงนี้' : poor ? `ราคา ${baht(pickedHome.price || 0)} บ. · ขาดอีก ${baht(net - hSim.s.money)} บ.` : `ราคา ${baht(pickedHome.price || 0)} บ. · <b>ย้ายแล้วเหลือเงิน ${baht(Math.max(0, hSim.s.money + netEq - (pickedHome.price || 0)))} บ.</b>`}</div>
             <div class="row" style="margin-top:8px">${hereHome ? '<button disabled style="flex:1">อยู่ที่แปลงนี้แล้ว</button>' : `<button class="main" style="flex:1" data-act="moveLot" data-id="${pickedHome.id}" ${poor ? 'disabled' : ''}>${poor ? `ขาดอีก ${baht(net - hSim.s.money)} บ.` : (pickedHome.kind === 'empty' ? 'ย้ายมาแปลงนี้ & สร้างบ้าน' : 'ย้ายเข้าบ้านนี้')}</button>`}</div>
             ${!hereHome ? `<div class="row" style="margin-top:6px"><button style="flex:1" data-act="newTownFam" data-id="${pickedHome.id}" ${canNewHere ? '' : 'disabled'}>${townList.length >= town.maxFamilies ? `ย่านนี้ครบ ${town.maxFamilies} ครอบครัวแล้ว` : (pickedHome.price || 0) > fund ? `เกินงบตั้งตัวครอบครัวใหม่ (${baht(fund)} บ.)` : `${icon('plus', 16)} สร้างครอบครัวใหม่ในย่านนี้ (${townList.length}/${town.maxFamilies})`}</button></div>` : ''}`;
      }
    }

    const townTitle = mapTown === 'paw' ? (data.community?.towns?.paw?.name || 'เมืองอุ้งเท้า') : (data.community?.towns?.paper?.name || 'ย่านบ้านกระดาษ');
    open(`${head(townTitle)}${townTabsHtml(mapTown, data, 'mapTown')}
      <div class="g-lot">${tierBadge(hSim.s.goals.tier, 52)}<p class="note">ครอบครัว <b>${esc(hSim.s.familyName)}</b> · <b>${data.goals.tiers[hSim.s.goals.tier - 1].name}</b>${townList.length > 1 ? ` · ย่านร่วม ${townList.length}/${town.maxFamilies} บ้าน` : ''}<br>เงินสด ${baht(hSim.s.money)} บ. · ทุนสุทธิบ้านเดิม ${baht(netEq)} บ.${billsDue ? ` (หักบิล ${baht(billsDue)} บ.)` : ''}</p></div>
      ${neighborhoodMapHtml({ townId: mapTown, lots: townHomeLots, commLots: townCommLots, selectedId, currentId: curId, currentCommId: communitySession?.lotId || null, actName: 'mPickLot', commActName: 'mPickComm', canAfford: l => Math.max(0, (l.price || 0) - netEq) <= hSim.s.money, getOccupants: lotOccupantInfo })}
      <div class="lot-detail" style="border-left-color:${borderColor}">${detailHtml}</div>
      ${hereHome && !communitySession ? '<div class="foot"><button class="danger" data-act="evictConfirm">ย้ายออก / ขายบ้านทั้งหมด</button><button class="danger" data-act="bBulldoze">ทุบบ้านแปลงนี้</button></div>' : ''}`, true);
    syncMapScroll(prevLeft);
  }
  function doorsSheet() {
    open(`${head('ประตู & ซุ้มประตู (ปรับได้อิสระ)')}<p class="note"><b>ซุ้มประตู / เปิดโล่ง</b>: เดินทะลุทันทีไม่เสียเวลาเปิดประตู และกระจายค่าความสวยงามห้อง (Room Score) เชื่อมถึงกัน · <b>ประตูบานเปิด</b>: แยกโซนห้องเป็นส่วนตัว</p><div class="mem">${(data.home.doors || []).map(d => {
      const cur = sim.doorKind(d.id);
      return `<div><span><b>${esc(d.name)}</b><small>ปัจจุบัน: ${DOOR_LABELS[cur]}</small></span><div class="slots">${Object.entries(DOOR_LABELS).map(([k, label]) => `<button data-act="setDoor" data-id="${d.id}" data-k="${k}" aria-pressed="${cur === k}">${label}</button>`).join('')}</div></div>`;
    }).join('')}</div>`);
  }
  function thumb(c, id) { const m = model(MODELS.includes(id) ? id : 'lamp', id === 'plot' ? { stage: 3 } : {}), f = frame(m, 0), k = Math.min(100 / f.w, 74 / f.h), r = 2.5, g = (c.width = 100 * r, c.height = 74 * r, c.getContext('2d')); g.scale(r * k, r * k); g.translate(-f.x + (100 / k - f.w) / 2, -f.y + (74 / k - f.h) / 2); drawModel(g, m, 0); }
  function setGhost(g) { if (g) { const gfl = g.fl ?? (T(g.type).groundOnly ? 0 : scene.floor()); g.fl = gfl; const f = sim.canPlace(g.type, g.x, g.y, g.rot, g.id || 0, gfl); g.ok = f.ok; g.reason = f.reason; g.fix = f.fix || null; g.hostId = f.hostId || null; const cost = !g.id && sim.isFreeReward(g.type) ? 0 : T(g.type).price; if (f.ok && !g.id && sim.s.money < cost) { g.ok = false; g.reason = 'เงินไม่พอ'; } } build.g = g; scene.ghost(g); buildTray(); }
  function moveGhost(x, y) { const g = build?.g; if (!g) return; const sp = sim.lotSpec(), [w, d] = footprint(T(g.type).w, T(g.type).d, g.rot); x = Math.max(0, Math.min(sp.cols - w, x)); y = Math.max(0, Math.min(sp.rows - d, y)); if (x !== g.x || y !== g.y) setGhost({ ...g, x, y }); }
  function freeSpot(type) { const fl = T(type).groundOnly ? 0 : scene.floor(), sp = sim.lotSpec(), [cx, cy] = scene.center(); let best = null, shut = null; for (let rot = 0; rot < 4; rot += 3) for (let y = 0; y < sp.rows; y++) for (let x = 0; x < sp.cols; x++) { const d = Math.abs(x - cx) + Math.abs(y - cy) + rot * .1; if (best && d >= best.d) continue; const f = sim.canPlace(type, x, y, rot, 0, fl); if (f.ok) best = { x, y, rot, fl, d }; else if (f.fix && (!shut || d < shut.d)) shut = { x, y, rot, fl, d }; } return best || shut || { x: Math.min(4, sp.cols - 1), y: Math.min(6, sp.rows - 2), rot: 0, fl }; }
  // Building is always two steps: a tap shows the piece in place with its price, "confirm" builds it.
  const planColor = m => { const st = data.home.roomStyles || {}, of = (l, id, k) => { const c = (l || []).find(x => x.id === id)?.[k]; return c ? parseInt(c.slice(1), 16) : undefined; }; return m === 'paintFloor' ? of(st.floors, build.floorId, 'floorColor') ?? 0x7fa678 : m === 'paintWall' ? of(st.walls, build.wallId, 'wallColor') : /^paintExt/.test(m) ? of(st.exterior, build.extId, 'wallColor') : m === 'digPool' ? 0x7cc4dc : undefined; };
  function dropPlan() { if (!build) return; build.plan = null; build.roomA = null; scene.mark(null); }
  function planAt(at) {
    const b = build, [cx, cy] = at.cell || [], e = at.edge, fl = at.fl ?? scene.floor();
    const [m, args] = at.all ? ['paintExteriorAll', [b.extId, fl]]
      : b.tab === 'wall' ? (b.tool === 'room' ? ['buildRoom', [...b.roomA, cx, cy, b.wallId, fl]] : b.tool === 'railing' ? ['buildRailing', [e.dir, e.x, e.y]] : b.tool === 'rm_railing' ? ['removeRailing', [e.dir, e.x, e.y]] : [b.tool === 'demolish' ? 'removeWall' : 'buildWall', b.tool === 'demolish' ? [e.dir, e.x, e.y, fl] : [e.dir, e.x, e.y, b.wallId, fl]])
      : b.tab === 'open' ? ['setOpening', [e.dir, e.x, e.y, b.tool === 'clear_open' ? null : b.tool, fl]]
      : b.tab === 'floor' ? ['paintFloor', [cx, cy, b.floorId, b.fill, fl]]
      : b.tab === 'paint' ? (b.wallSide === 'ext' ? ['paintExterior', [e.dir, e.x, e.y, b.extId, fl]] : ['paintWall', [e.dir, e.x, e.y, b.wallId, b.fill, fl]])
      : [b.tool === 'fill_pool' ? 'fillPool' : 'digPool', [cx, cy]];
    b.plan = { ...planBuild(sim, m, args), at };
    scene.mark({ plan: { ...b.plan, color: planColor(m), opening: m === 'setOpening' ? args[3] : null } }); buildTray();
  }
  const replan = () => (build.plan ? planAt(build.plan.at) : buildTray());
  const PLAN_NAME = { buildWall: () => 'ก่อผนัง 1 ช่อง', removeWall: () => 'ทุบผนัง 1 ช่อง', buildRailing: () => 'วางราวกันตก 1 ช่อง', removeRailing: () => 'ลบราวกันตก 1 ช่อง', buildRoom: p => `สร้างห้อง ${Math.abs(p.args[2] - p.args[0]) + 1}×${Math.abs(p.args[3] - p.args[1]) + 1} ช่อง`, setOpening: p => ({ door: 'ติดประตู', archway: 'ติดซุ้มประตู', window: 'ติดหน้าต่าง' })[p.args[3]] || 'ลบช่องประตู/หน้าต่าง', paintFloor: p => `${p.args[2] ? 'ปูพื้น' : 'ลบพื้น'} ${p.count || ''} ช่อง`, paintWall: p => `ทาวอลเปเปอร์ ${p.count || ''} แผ่น`, paintExterior: () => 'ทาผนังนอกบ้าน 1 แผ่น', paintExteriorAll: p => `ทานอกบ้านทั้งหลัง ${p.count || ''} แผ่น`, digPool: () => 'ขุดสระ 1 ช่อง', fillPool: () => 'ถมสระ 1 ช่อง' };
  const planBar = p => `<div class="plan-bar ${p.ok ? '' : 'bad'}"><p role="status"><b>${p.ok ? PLAN_NAME[p.m](p).replace(/ +/g, ' ') : 'ตรงนี้ทำไม่ได้'}</b><small>${p.ok ? `${p.cost ? `จ่าย ${baht(p.cost)} บ.` : p.refund ? `ได้คืน ${baht(p.refund)} บ.` : 'ฟรี'}${p.items > 0 ? ` · ของติดผนัง ${p.items} ชิ้นถูกขาย` : ''}` : esc(p.reason)}</small></p><button data-act="planDrop">ยกเลิก</button><button class="main" data-act="planOk" ${p.ok ? '' : 'disabled'}>ยืนยัน</button></div>`;
  function planOk() {
    const b = build, p = b?.plan; if (!p) return;
    pushUndo();
    const r = sim[p.m](...p.args), [x, y] = p.at.edge ? [p.at.edge.x, p.at.edge.y] : p.at.cell || [];
    if (!r.ok) { b.undo.pop(); foley.emit('build.blocked'); toast(r.reason, true); return replan(); }
    dropPlan(); scene.syncNow(); foley.emit(p.kind === 'remove' ? 'object.sold' : (p.fl === 1 && (p.m === 'paintFloor' || p.m === 'buildRailing') ? 'floor2.placed' : 'object.placed'));
    if (/^(buildWall|removeWall|digPool|fillPool|buildRailing|removeRailing)$/.test(p.m)) scene.pop(p.kind === 'remove' ? `+${r.refund}` : `-${r.cost}`, x + .5, y + .5, p.kind === 'remove' ? '#1f6a45' : '#b84f36');
    else toast(`${PLAN_NAME[p.m](p).replace(/ +/g, ' ')}เรียบร้อย${r.cost ? ` (-${baht(r.cost)} บ.)` : r.refund ? ` (+${baht(r.refund)} บ.)` : ''}`);
    save();
    const back = b.back; // a door made for a piece that could not be placed: go straight back to that piece
    if (back && p.m === 'setOpening' && /^(door|archway)$/.test(p.args[3])) { b.back = null; b.mode = 'buy'; if (!back.id || sim.obj(back.id)) return setGhost(back); }
    buildTray();
  }
  // The room has no way in: show a door on the best wall right away; the player confirms it or taps another wall.
  function fixDoor() {
    const g = build?.g; if (!g) return;
    const fl = g.fl || 0, e = sim.doorSpot(g.x, g.y, fl);
    setGhost(null);
    Object.assign(build, { back: { id: g.id, type: g.type, x: g.x, y: g.y, rot: g.rot, fl }, mode: 'build', tab: 'open', tool: 'door' });
    if (e) planAt({ edge: e, fl }); else buildTray();
  }
  function fixStairs() {
    setGhost(null);
    scene.floor(0); audio.setViewFloor?.(0); camBar();
    Object.assign(build, { mode: 'build', tab: 'stairs' });
    setGhost({ type: 'stairs_wood', ...freeSpot('stairs_wood') });
  }
  function buildTap(hit, cell, edge) {
    if (build.mode === 'build') {
      const b = build, [cx, cy] = cell, sp = sim.lotSpec(), fl = scene.floor();
      if (b.tab === 'stairs') return;
      if (b.tab === 'wall' && b.tool === 'room') {
        if (cx < 0 || cy < 0 || cx >= sp.cols || cy >= sp.rows - 1) return toast('แตะในเขตสร้างบ้าน (เว้นทางเท้า)', true);
        if (!b.roomA) { b.roomA = [cx, cy]; scene.mark({ room: [cx, cy, cx, cy], fl }); return buildTray(); }
        return planAt({ cell, fl });
      }
      if (b.tab === 'floor' || b.tab === 'pool') return planAt({ cell, fl });
      if (edge) planAt({ cell, edge, fl });
      return;
    }
    if (build.g) return moveGhost(...cell);
    if (hit?.door) { build.door = hit.door; return buildTray(); }
    if (hit?.obj) { build.door = null; const o = sim.obj(hit.obj); setGhost({ id: o.id, type: o.type, x: o.x, y: o.y, rot: o.rot, fl: o.fl || 0 }); }
  }
  function place() {
    const g = build.g, isNew = !g.id;
    pushUndo();
    const r = g.id ? sim.move(g.id, g.x, g.y, g.rot, g.fl || 0) : sim.buy(g.type, g.x, g.y, g.rot, g.fl || 0);
    if (!r.ok) { build.undo.pop(); foley.emit('build.blocked'); return toast(r.reason, true); }
    const id = g.id || r.id, o = sim.obj(id);
    scene.unfold(id); scene.burst(o.x + .5, o.y + .5, 10); events(); save();
    if (isNew && build.sticky && !T(g.type).stairs && sim.s.money >= T(g.type).price && sim.s.objects.length < 120) {
      setGhost({ type: g.type, ...freeSpot(g.type) });
    } else {
      setGhost(null);
      buildTray();
    }
  }

  // ---- pages ----
  const open = (html, map = false) => { cardLine = []; hideMilestone(); mapOpen = map; sheet.innerHTML = `<div class="page">${nb(html)}</div>`; if (!sheet.open) sheet.showModal(); syncMusic(); };
  sheet.addEventListener('close', () => { if (sheet.open) return; /* closed and opened again at once */ mapOpen = false; if (closet && !opts.hints?.closet) { opts.hints = { ...opts.hints, closet: 1 }; saveOpts(); } closet = null; syncMusic(); });
  const head = t => `<div class="head"><h2>${t}</h2><button class="sq" data-act="shut" aria-label="ปิด">${icon('close')}</button></div>`;
  const faces = (box, people, full) => [...box.querySelectorAll('canvas')].forEach((c, i) => portrait(c, dollLook(people[i]), full));
  function title(reload = true) {
    $('toast').replaceChildren(); // news of the last family stays with that family
    if (sheet.open) sheet.close();
    mapOpen = false; syncMusic();
    if (reload) { sim = new Sim(data, preview()); sel = 0; scene.reload(sim); }
    const list = slots.list(), last = slots.last(list);
    titleEl.innerHTML = titleHtml({ list, last, lots: data.home.neighborhood || [], version: APP_VERSION, cloud: cloudBtn() });
    titleEl.hidden = false; hud.hidden = dock.hidden = tray.hidden = $('cam').hidden = true;
    faces(titleEl, sim.s.people.slice(0, CAST), true);
    pads(); scene.home();
  }
  function leave() { // back to the title. Save first: see safely()
    if (build) { build = null; scene.build(false); }
    if (communitySession) { syncCommunityToHome(communitySession); sim = communitySession.homeSim; communitySession = null; }
    tripDraft = null; shopDraft = null; mapTown = 'paper';
    closeTray(); cardLine = []; hideMilestone(); clearCashDelta(); playing = false; cur = -1; token = null; saveBad = false; activeEvent = null; closet = null; alertsOpen = false; lastCash = null;
    title();
  }
  function start(slot, state) { // every way into a house goes through here
    if (build) { build = null; scene.build(false); }
    communitySession = null; tripDraft = null; shopDraft = null; mapTown = 'paper';
    closeTray(); hideMilestone();
    sim = new Sim(data, state); cur = slot; token = slots.claim(slot);
    town.ensure(slot, sim.s);
    sel = 0; speed = 1; warned = {}; activeEvent = null; closet = null; lastEventDay = 0; saveBad = false; draft = null; leaveTo = null; alertsOpen = false; lastCash = Math.round(sim.s.money); clearCashDelta();
    reloadSceneWithCurtain(sim, `กำลังกางบ้านครอบครัว${sim.s.familyName || ''}...`); enter();
  }
  const FULL = { bad: true, text: 'ครบ 4 ครอบครัวแล้ว เลือกลบหนึ่งครอบครัวก่อน แล้วค่อยเพิ่มใหม่' };
  function families(note) {
    save();
    const list = slots.list();
    const townCounts = Object.fromEntries(list.map(x => [x.slot, x.state === 'ok' ? Math.max(1, town.list(x.slot).length) : 1]));
    open(`${head('ครอบครัวของฉัน')}${familiesHtml({ list, last: slots.last(list), current: playing ? cur : -1, lots: data.home.neighborhood || [], note, townCounts, cloud: cloudBtn() })}`);
    for (const box of sheet.querySelectorAll('.sv-heads')) faces(box, list[+box.dataset.slot].data.people, false);
  }
  let draft = null, closet = null;
  const labelsOf = k => data.people.wardrobe?.labels?.[k] || data.people.looks[k] || [];
  const freeIdx = k => (data.people.looks[k] || []).map((_, i) => i).filter(i => sim.clothPrice(k, i) === 0 && !sim.clothRewardLock(k, i));
  const catsOf = k => data.people.wardrobe?.categories?.[k] || null;
  const filterIdx = (k, catId, indices) => {
    const cats = catsOf(k), cat = cats?.find(c => c.id === catId);
    if (!cat || !cat.items) return indices;
    const allow = new Set(cat.items), ids = data.people.looks[k] || [];
    return indices.filter(i => allow.has(ids[i]));
  };
  const stepIdx = (list, cur, delta) => {
    if (!list.length) return cur;
    const pos = list.indexOf(cur);
    if (pos < 0) return delta > 0 ? list[0] : list[list.length - 1];
    return list[(pos + delta + list.length) % list.length];
  };
  const itemMeta = (k, i, freeMode = false) => {
    const label = labelsOf(k)[i] || '';
    if (freeMode) return { label, owned: true, lock: null, price: 0, poor: false, cls: '', note: '' };
    const lock = sim.clothRewardLock(k, i), owned = sim.ownsCloth(k, i), price = sim.clothPrice(k, i), poor = !owned && price > sim.s.money;
    if (lock && !owned) return { label, owned, lock, price, poor: false, cls: 'is-lock', note: 'รางวัล (ลองดูได้)' };
    if (!owned) return { label, owned, lock, price, poor, cls: poor ? 'is-poor' : 'is-shop', note: poor ? `ลองสวม · ${price} บ. (เงินไม่พอ)` : `ลองสวม · ซื้อ ${price} บ.` };
    return { label, owned, lock, price, poor: false, cls: '', note: lock ? 'รางวัล' : 'มีแล้ว' };
  };
  const pickerNowData = (k, visIdx, curVal, freeMode = false) => {
    const pos = visIdx.indexOf(curVal), posText = pos >= 0 ? `${pos + 1}/${visIdx.length}` : `–/${visIdx.length}`;
    const meta = itemMeta(k, curVal, freeMode);
    return { label: meta.label, cls: meta.cls, sub: freeMode ? `แบบที่ ${posText}` : `${meta.note} · ${posText}` };
  };
  const fashionPickerHtml = ({ key, title, visIdx, allCount, curVal, expanded, stepAct, pickAct, toggleAct, freeMode = false }) => {
    const now = pickerNowData(key, visIdx, curVal, freeMode);
    const chips = visIdx.map(i => {
      const m = itemMeta(key, i, freeMode);
      const attr = pickAct === 'wSwimStyle' ? `data-v="${i}"` : `data-k="${key}" data-i="${i}"`;
      if (freeMode) return `<button class="fashion-chip" data-act="${pickAct}" ${attr} aria-pressed="${curVal === i}">${esc(m.label)}</button>`;
      const sub = m.owned ? (m.lock ? '<small>รางวัล</small>' : '') : (m.lock ? '<small>รางวัล</small>' : `<small>${m.price} บ.</small>`);
      const cls = `fashion-chip${m.lock && !m.owned ? ' g-lock' : !m.owned ? ` shop${m.poor ? ' poor' : ''}` : ''}`;
      return `<button data-act="${pickAct}" ${attr} aria-pressed="${curVal === i}" class="${cls}">${esc(m.label)}${sub}</button>`;
    }).join('');
    return `<div class="fashion-box" data-picker-k="${key}">
      <div class="fashion-head fashion-wheel" data-step-act="${stepAct}" data-k="${key}"><div class="fashion-now ${now.cls}" data-role="now"><b>${esc(now.label)}</b><small>${esc(now.sub)}</small></div><span class="vh" data-role="head">${esc(title)} (${visIdx.length}/${allCount})</span><button class="fashion-toggle" data-act="${toggleAct}" aria-pressed="${expanded}">${expanded ? 'ย่อเป็นแถบ' : 'ดูทั้งหมด'}</button></div>
      <div class="${expanded ? 'fashion-grid' : 'tabs fashion-strip'}" data-role="list">${chips}</div>
    </div>`;
  };
  const swatchRow = (k, legend, cur, actName, compact = true) => {
    const arr = data.people.looks[k] || [];
    return `<fieldset><legend>${legend} (${arr.length})</legend><div class="${compact ? 'tabs swatch-strip' : 'swatch-grid'}" data-swatch-k="${k}">${arr.map((v, i) => `<button data-act="${actName}" data-k="${k}" data-i="${i}" aria-pressed="${cur === i}" aria-label="${legend} ${i + 1}" class="swatch-dot" style="background-color:${v}"></button>`).join('')}</div></fieldset>`;
  };
  const centerInStrip = (el, smooth = false) => {
    const box = el?.closest('.tabs');
    if (!box) return;
    const er = el.getBoundingClientRect(), br = box.getBoundingClientRect();
    const left = Math.max(0, box.scrollLeft + (er.left - br.left) - (box.clientWidth - er.width) / 2);
    box.scrollTo({ left, behavior: smooth && !opts.calm ? 'smooth' : 'auto' });
  };
  const centerActiveIn = (root, sel, smooth = false) => {
    const el = root?.querySelector(sel);
    if (el) centerInStrip(el, smooth);
  };
  const presetMatch = (look, presets, keys) => {
    const idx = (presets || []).findIndex(pr => keys.every(k => look[k] === pr[k]));
    return idx >= 0 ? idx : 0;
  };
  // Face parts are picked from small portraits of this very person, so each choice shows what it does.
  const FACE_PARTS = [['face', 'โครงหน้า'], ['eyes', 'ดวงตา'], ['mouth', 'ปาก']];
  const facePanel = (look, act) => FACE_PARTS.map(([k, name]) => `<fieldset class="face-set"><legend>${name}</legend><div class="tabs face-strip" data-swatch-k="${k}">${labelsOf(k).map((label, i) => `<button data-act="${act}" data-k="${k}" data-i="${i}" aria-pressed="${(look[k] ?? 0) === i}"><canvas data-ft="${k}:${i}"></canvas><span>${esc(label)}</span></button>`).join('')}</div></fieldset>`).join('') + swatchRow('eyeColor', 'สีตา', look.eyeColor ?? 0, act) + swatchRow('skin', 'สีผิว', look.skin ?? 0, act);
  function paintFaces(look) { for (const c of sheet.querySelectorAll('canvas[data-ft]')) { const [k, i] = c.dataset.ft.split(':'); portrait(c, { ...look, hat: 0, [k]: +i }, false, { zoom: 1.12 }); } }
  function paintAges(p) { for (const c of sheet.querySelectorAll('canvas[data-age]')) portrait(c, dollLook({ look: agedLook(p, c.dataset.age), age: c.dataset.age }), true); }
  // Going grey keeps the old hair colour in the draft, so a tap back to adult brings it back.
  const agedLook = (p, age) => (age === 'elder' ? { ...p.look, hairColor: greyHair(data, p.look.hairColor) } : p.age === 'elder' && p.youngHair !== undefined ? { ...p.look, hairColor: p.youngHair } : p.look);
  // The zodiac belongs to the person: worked out once for someone new, then only the player changes it. Points never do.
  const zodiacOf = r => (data.people.zodiacs?.[r.zodiac] ? r.zodiac : (r.zodiac = calcZodiac(data, r.personality)));
  const LIFE = data.balance.life, AGE = data.people.ages, ageName = r => AGE[r.age]?.name || AGE.adult.name;
  const CTABS = [
    { id: 'face', name: 'ใบหน้า' },
    { id: 'hair', name: 'ทรงผม', color: 'hairColor', colorName: 'สีผม' },
    { id: 'top', name: 'เสื้อ/ชุด', color: 'topColor', colorName: 'สีเสื้อ' },
    { id: 'bottom', name: 'ท่อนล่าง', color: 'bottomColor', colorName: 'สีท่อนล่าง' },
    { id: 'hat', name: 'หมวก/แว่น' },
    { id: 'shoes', name: 'รองเท้า', color: 'shoeColor', colorName: 'สีรองเท้า' },
  ];
  function creator() {
    const top = sheet.querySelector('.page')?.scrollTop || 0;
    const maxPts = data.people.personalityPoints ?? 25, maxPeople = data.balance.householdMax ?? 4;
    const zods = data.people.zodiacs || {}, axes = data.people.personalityAxes || [];
    if (draft.step === 0) {
      draft.pets ??= [];
      const hasAdult = draft.list.some(r => r.age !== 'child'), maxPets = data.pets?.maxPets ?? 2;
      open(`${head('สร้างครอบครัวใหม่')}
        <fieldset><legend>นามสกุลครอบครัว</legend><input id="famName" class="fam-input" maxlength="18" value="${esc(draft.familyName)}" placeholder="เช่น ${esc(data.people.defaultFamilyName)}" autocomplete="off"></fieldset>
        <fieldset><legend>เรื่องราวของบ้าน (ไม่บังคับ)</legend><input id="famBio" class="fam-input" maxlength="80" value="${esc(draft.familyBio)}" placeholder="บันทึกสั้นๆ ของบ้านนี้..." autocomplete="off"></fieldset>
        <fieldset><legend>โหมดการเล่น</legend>${modeCards('cPreset', draft.preset === 'classic' ? 'classic' : 'cozy')}</fieldset>
        <fieldset><legend>สมาชิกในบ้าน (${draft.list.length}/${maxPeople} คน)</legend>
          <div class="fam-list">${draft.list.map((r, i) => {
            const zId = zodiacOf(r), zName = zods[zId]?.name || 'เมษ';
            return `<div class="fam-card"><canvas data-fam="${i}" width="48" height="48"></canvas><div><b>${esc(r.name) || `สมาชิก ${i + 1}`}</b><small>${ageName(r)} · ราศี${esc(zName)}</small></div><div class="fam-acts"><button data-act="cEdit" data-i="${i}">แก้ไข</button><button class="sq" data-act="cDel" data-i="${i}" aria-label="ลบสมาชิก">${icon('trash', 18)}</button></div></div>`;
          }).join('')}</div>
          ${draft.list.length ? '' : '<p class="note fam-empty">ยังไม่มีใครในบ้าน สร้างคนแรกได้เลย ตั้งชื่อ แต่งตัว และเลือกนิสัยเอง</p>'}
          ${draft.list.length < maxPeople ? `<button class="${draft.list.length ? '' : 'main'}" style="width:100%;margin-top:8px" data-act="cAdd">${icon('plus', 18)} ${draft.list.length ? 'เพิ่มสมาชิก' : 'สร้างสมาชิกคนแรก'}</button>` : ''}
        </fieldset>
        <fieldset><legend>สัตว์เลี้ยง (${draft.pets.length}/${maxPets} ตัว)</legend>
          <div class="fam-list">${draft.pets.map((rp, i) => {
            const bDef = (data.pets?.breeds || []).find(x => x.id === rp.breed);
            return `<div class="fam-card"><canvas data-pet-draft="${i}" data-pet-ava="__preview__" width="44" height="44"></canvas><div><b>${esc(rp.name)}</b><small>${esc(bDef?.name || rp.breed)}</small></div><div class="fam-acts"><button class="sq" data-act="cDelPet" data-i="${i}" aria-label="ลบสัตว์เลี้ยง">${icon('trash', 18)}</button></div></div>`;
          }).join('')}</div>
          ${draft.pets.length < maxPets ? `<button style="width:100%;margin-top:8px" data-act="cAddPet">${icon('paw', 18)} + เพิ่มสัตว์เลี้ยง (${draft.pets.length}/${maxPets})</button>` : ''}
        </fieldset>
        ${hasAdult || !draft.list.length ? '' : '<p class="note bad" style="margin-top:8px">ต้องมีผู้ใหญ่อย่างน้อย 1 คนนะ ถึงจะเลือกที่ดินได้</p>'}
        <div class="foot">${draft.townLotId ? `<button data-act="map">ยกเลิก</button><button class="main" data-act="moveinTown" ${hasAdult ? '' : 'disabled'}>ย้ายเข้า "${esc(lotOf(data.home.neighborhood || [], draft.townLotId).name)}" เลย</button>` : `<button class="main" data-act="cNextLot" ${hasAdult ? '' : 'disabled'}>ต่อไป: เลือกที่ดินในย่าน →</button>`}</div>`);
      for (const c of sheet.querySelectorAll('canvas[data-fam]')) { const r = draft.list[+c.dataset.fam]; if (r) portrait(c, dollLook(r)); }
      for (const c of sheet.querySelectorAll('canvas[data-pet-draft]')) { const rp = draft.pets[+c.dataset.petDraft]; if (rp) paintPetCanvases(c.parentElement, sim, data, { ...rp, ageDays: 0 }); }
      sheet.querySelector('.page').scrollTop = top;
      return;
    }
    if (draft.step === 2) {
      const prevLeft = sheet.querySelector('.nmap-wrap')?.scrollLeft ?? null;
      const allLots = data.home.neighborhood || [];
      const curPicked = allLots.find(l => l.id === draft.lotId) || allLots[0];
      const cTown = draft.townId || (curPicked?.town || 'paper');
      draft.townId = cTown;
      const lots = allLots.filter(l => (l.town || 'paper') === cTown);
      const fund = data.balance.build?.startingFund ?? 20000;
      const picked = lots.find(l => l.id === draft.lotId) || lots[0];
      draft.lotId = picked?.id || draft.lotId;
      const occ = freshNpcOccupants(picked);
      const price = picked?.price || 0, canBuy = !occ && price <= fund, left = Math.max(0, fund - price);
      const badge = occ ? `บ้านเพื่อนบ้าน (${occ.members.length} คน)` : !canBuy ? 'เกินงบตั้งตัว' : picked.kind === 'empty' ? 'ที่ดินเปล่า' : picked.featured ? 'บ้านพร้อมอยู่ · แนะนำ' : 'บ้านว่างพร้อมขาย';
      const detail = occ
        ? `<div class="lot-top"><b>${esc(occ.family.name)}</b><span class="lot-badge npc">${badge}</span></div>
           ${lotSizeChip(picked)}
           <small>${esc(picked.name)} · ${esc(picked.tag)}</small>
           <small>${esc(occ.family.bio)}</small>
           ${npcMembersHtml(occ, false)}`
        : `<div class="lot-top"><b>${esc(picked.name)}</b><span class="lot-badge${picked.kind === 'empty' && canBuy ? ' empty' : ''}${!canBuy ? ' lock' : ''}">${badge}</span></div>
           ${lotSizeChip(picked)}
           <small>${esc(picked.tag)}</small>
           <small>${esc(picked.desc)}</small>
           <div class="lot-price">${canBuy ? `ราคา ${baht(price)} บ. · <b>เหลืองบสร้าง/แต่งบ้าน ${baht(left)} บ.</b>` : `ราคา ${baht(price)} บ. · ขาดอีก ${baht(price - fund)} บ. (เก็บเงินค่อยย้ายเข้า)`}</div>`;
      open(`<div class="head"><h2>เลือกที่ดินในย่าน</h2><button data-act="cBack">หน้าครอบครัว</button></div>
        ${townTabsHtml(cTown, data, 'cMapTown')}
        <p class="note">ครอบครัว <b>${esc(draft.familyName || data.people.defaultFamilyName)}</b> (${draft.list.length} คน) · งบตั้งตัว <b>${baht(fund)} บ.</b> · แตะแปลงหรือบ้านเพื่อนบ้านบนแผนที่ได้เลย</p>
        ${neighborhoodMapHtml({ townId: cTown, lots, selectedId: picked.id, currentId: null, actName: 'cPickLot', canAfford: l => (l.price || 0) <= fund, getOccupants: freshNpcOccupants })}
        <div class="lot-detail" style="border-left-color:${picked.color}">${detail}</div>
        <div class="foot"><button data-act="cBack">ย้อนกลับ</button><button class="main" data-act="movein" ${canBuy ? '' : 'disabled'}>${occ ? 'มีคนอยู่แล้ว (เลือกแปลงว่าง)' : !canBuy ? 'เกินงบตั้งตัว' : picked.kind === 'empty' ? `ลงแปลง & สร้างบ้าน (${baht(left)} บ.)` : `ซื้อบ้าน & ย้ายเข้า (${baht(left)} บ.)`}</button></div>`, true);
      sheet.querySelector('.page').scrollTop = top;
      syncMapScroll(prevLeft);
      return;
    }
    const p = draft.list[draft.i], L = data.people.looks;
    p.personality = normalizePersonality(data, p.personality, p.trait);
    const usedPts = PERSONALITY_AXES.reduce((a, k) => a + (p.personality[k] ?? 0), 0), leftPts = Math.max(0, maxPts - usedPts);
    const zId = zodiacOf(p), zInfo = zods[zId] || { name: 'เมษ', note: '' };
    const heads = data.people.headPresets || [], bodies = data.people.bodyPresets || [];
    const hi = p.headIdx ?? presetMatch(p.look, heads, ['hair', 'hairColor', 'hat']);
    const bi = p.bodyIdx ?? presetMatch(p.look, bodies, ['top', 'topColor', 'bottom', 'bottomColor']);
    const ct = CTABS.find(x => x.id === draft.lookTab) || CTABS[0];
    draft.lookTab = ct.id;
    const cCats = catsOf(ct.id);
    if (!cCats || !cCats.some(c => c.id === draft.lookCat)) draft.lookCat = 'all';
    const cAll = freeIdx(ct.id);
    const cIdx = filterIdx(ct.id, draft.lookCat, cAll);
    const cCatHtml = cCats ? `<div class="tabs fashion-cats">${cCats.map(c => `<button data-act="cLookCat" data-id="${c.id}" aria-pressed="${draft.lookCat === c.id}">${esc(c.name)}</button>`).join('')}</div>` : '';
    const cPickerHtml = ct.id === 'face' ? '' : fashionPickerHtml({ key: ct.id, title: ct.name, visIdx: cIdx, allCount: cAll.length, curVal: p.look[ct.id], expanded: Boolean(draft.expand), stepAct: 'cStep', pickAct: 'look', toggleAct: 'cExpand', freeMode: true });
    const tabHtml = draft.tab === 'traits'
      ? `<div class="zodiac-stamp">${icon(zId, 28)}<div><b>ราศี${esc(zInfo.name)}</b><small>${esc(zInfo.note)}</small></div><span class="pts-tag ${leftPts ? '' : 'is-full'}">${leftPts ? `เหลือ ${leftPts}/${maxPts} แต้ม` : `ครบ ${maxPts} แต้ม ✓`}</span></div>
         <div class="tabs zodiac-strip" role="group" aria-label="เลือกราศี">${Object.entries(zods).map(([id, z]) => `<button data-act="cZodiac" data-k="${id}" aria-pressed="${zId === id}">${icon(id, 18)}<span>${esc(z.name)}</span></button>`).join('')}</div>
         <p class="note">เลือกราศีแล้วแจกแต้มเริ่มต้นให้ ปรับแต้มเองต่อได้ ราศีไม่เปลี่ยนตาม</p>
         <div class="pts-bar">${axes.map(ax => {
           const v = p.personality[ax.id] ?? 5;
           return `<div class="axis-row"><div class="axis-top"><b>${esc(ax.name)} (${v}/10)</b><small>${esc(ax.low)} ↔ ${esc(ax.high)}</small></div><div class="axis-ctrl"><button class="sq" data-act="cAxis" data-k="${ax.id}" data-d="-1" ${v <= 0 ? 'disabled' : ''} aria-label="ลด${ax.name}">${icon('minus', 18)}</button><div class="pips">${Array.from({ length: 10 }, (_, j) => `<i class="${j < v ? (v >= 7 ? 'on hi' : 'on') : ''}"></i>`).join('')}</div><button class="sq" data-act="cAxis" data-k="${ax.id}" data-d="1" ${v >= 10 || leftPts <= 0 ? 'disabled' : ''} aria-label="เพิ่ม${ax.name}">${icon('plus', 18)}</button></div></div>`;
         }).join('')}</div>
         ${p.age === 'child'
           ? '<p class="note" style="margin-top:10px">วัยเด็ก: ไปโรงเรียนและทำการบ้านทุกวันธรรมดา</p>'
           : draft.preset === 'classic'
             ? '<p class="note" style="margin-top:10px">เริ่มแบบยังไม่สังกัดงาน · แตะตู้จดหมายหน้าบ้าน (1 งาน/วัน) หรือคอมพ์ (3 งาน/วัน) เพื่อสมัครงาน</p>'
             : '<p class="note" style="margin-top:10px">เริ่มแบบยังไม่สังกัดงาน · แตะตู้จดหมายหน้าบ้านหรือคอมพ์เลือกสมัครได้ครบทั้ง 10 สายอาชีพ</p>'}`
      : `<fieldset><legend>วัย</legend><div class="slots age-pick">${AGES.map(k => `<button data-act="cAge" data-k="${k}" aria-pressed="${ageOf(p.age) === k}"><canvas data-age="${k}"></canvas><span>${AGE[k].name}<small>${startYears(data, k, ageOf(p.age) === k ? p.years : undefined)} ปี<br>${AGE[k].note}</small></span></button>`).join('')}</div></fieldset>
         <fieldset><legend>เพศ</legend><div class="slots"><button data-act="cGender" data-k="f" aria-pressed="${p.gender === 'f'}">หญิง</button><button data-act="cGender" data-k="m" aria-pressed="${p.gender === 'm'}">ชาย</button><button data-act="cGender" data-k="n" aria-pressed="${p.gender !== 'f' && p.gender !== 'm'}">ไม่ระบุ</button></div></fieldset>
         <fieldset><legend>ชุดด่วน (หัว / ชุด)</legend>
           <div class="tabs preset-strip" data-presets="cHead">${heads.map((h, j) => `<button data-act="cHead" data-d="${j - hi}" aria-pressed="${j === hi}">${esc(h.name)}</button>`).join('')}</div>
           <div class="tabs preset-strip" data-presets="cBody">${bodies.map((h, j) => `<button data-act="cBody" data-d="${j - bi}" aria-pressed="${j === bi}">${esc(h.name)}</button>`).join('')}</div>
         </fieldset>
         <fieldset><legend>ปรับแต่งแยกชิ้น</legend>
           <div class="tabs">${CTABS.map(x => `<button data-act="cLookTab" data-id="${x.id}" aria-pressed="${x.id === draft.lookTab}">${x.name}</button>`).join('')}</div>
           ${cCatHtml}
           ${cPickerHtml}
         </fieldset>
         ${ct.id === 'face' ? facePanel(p.look, 'look') : ''}
         ${ct.color ? swatchRow(ct.color, ct.colorName, p.look[ct.color], 'look', !draft.expand) : ''}
         ${ct.extra ? swatchRow(ct.extra, ct.extraName, p.look[ct.extra], 'look', !draft.expand) : ''}
         <p class="note" style="margin-top:8px">ยังมีชุดแฟชั่นและหมวกให้ช้อปเพิ่มอีกเพียบในตู้เสื้อผ้าในบ้าน</p>`;
    open(`<div class="head"><h2>${draft.adding ? 'สร้างสมาชิกใหม่' : `แต่งตัวละคร (${draft.i + 1}/${draft.list.length})`}</h2>${draft.adding ? '<button data-act="cCancel">ยกเลิก</button>' : '<button data-act="cBack">หน้าครอบครัว</button>'}</div>
      <div class="wardrobe-stage is-creator"><div class="stage-pic"><canvas></canvas><button class="pic-btn is-l" data-act="dice" aria-label="สุ่มลุค" title="สุ่มลุค">${icon('dice', 20)}</button><button class="pic-btn is-r" data-act="cFlip" aria-label="${draft.back ? 'ดูด้านหน้า' : 'ดูด้านหลัง'}" title="พลิกหน้าหลัง">${icon('swap', 20)}</button></div><div class="wardrobe-stage-actions"><label for="nm"><b>ชื่อ</b></label><input id="nm" maxlength="14" value="${esc(p.name)}" placeholder="ตั้งชื่อ" autocomplete="off"></div></div>
      <div class="slots" style="margin-top:6px"><button data-act="cTab" data-k="look" aria-pressed="${draft.tab !== 'traits'}">หน้าตา & ชุด</button><button data-act="cTab" data-k="traits" aria-pressed="${draft.tab === 'traits'}">นิสัย 25 แต้ม & ราศี</button></div>
      ${tabHtml}
      <div class="foot"><button class="main" data-act="cBack">บันทึกและกลับหน้าครอบครัว</button></div>`);
    portrait(sheet.querySelector('.wardrobe-stage canvas'), dollLook(p), ct.id !== 'face' || draft.back || draft.tab === 'traits', { back: draft.back, zoom: .82 }); paintAges(p); paintFaces(dollLook(p)); sheet.querySelector('.page').scrollTop = top;
    for (const activeTab of sheet.querySelectorAll('.tabs [aria-pressed=true]')) centerInStrip(activeTab, false);
  }
  function syncCreatorInPlace(centerStrip = false) {
    if (!draft || draft.step !== 1 || draft.tab === 'traits') return creator();
    const p = draft.list[draft.i], cv = sheet.querySelector('.wardrobe-stage canvas');
    if (!cv) return creator();
    portrait(cv, dollLook(p), draft.lookTab !== 'face' || draft.back, { back: draft.back, zoom: .82 }); paintAges(p); paintFaces(dollLook(p));
    const flipBtn = sheet.querySelector('[data-act=cFlip]');
    if (flipBtn) { const t = draft.back ? 'ดูด้านหน้า' : 'ดูด้านหลัง'; flipBtn.setAttribute('aria-label', t); flipBtn.title = t; }
    const heads = data.people.headPresets || [], bodies = data.people.bodyPresets || [];
    const hi = p.headIdx ?? presetMatch(p.look, heads, ['hair', 'hairColor', 'hat']);
    const bi = p.bodyIdx ?? presetMatch(p.look, bodies, ['top', 'topColor', 'bottom', 'bottomColor']);
    for (const [act, now] of [['cHead', hi], ['cBody', bi]]) sheet.querySelectorAll(`[data-presets=${act}] button`).forEach((b, j) => { b.dataset.d = j - now; b.setAttribute('aria-pressed', String(j === now)); });
    const ct = CTABS.find(x => x.id === draft.lookTab) || CTABS[0];
    const cIdx = filterIdx(ct.id, draft.lookCat, freeIdx(ct.id));
    const nowEl = sheet.querySelector('.fashion-box [data-role=now]');
    if (nowEl) {
      const now = pickerNowData(ct.id, cIdx, p.look[ct.id], true);
      nowEl.className = `fashion-now ${now.cls}`;
      nowEl.querySelector('b').textContent = now.label;
      nowEl.querySelector('small').textContent = now.sub;
    }
    for (const b of sheet.querySelectorAll('.fashion-box [data-role=list] button')) b.setAttribute('aria-pressed', String(+b.dataset.i === p.look[ct.id]));
    for (const sw of sheet.querySelectorAll('[data-swatch-k]')) {
      const sk = sw.dataset.swatchK;
      for (const b of sw.querySelectorAll('button')) b.setAttribute('aria-pressed', String(+b.dataset.i === (p.look[sk] ?? 0)));
    }
    if (centerStrip) {
      centerActiveIn(sheet, '.fashion-strip [aria-pressed=true]', true);
      for (const sw of sheet.querySelectorAll('.swatch-strip')) centerActiveIn(sw, '[aria-pressed=true]', true);
    }
  }
  const closetLook = look => dollLook({ look, age: sim.person(closet.pid)?.age }), comboOn = cb => Object.entries(cb?.look || {}).every(([k, i]) => (closet.look[k] ?? 0) === i);
  const WTABS = [
    { id: 'top', name: 'เสื้อ & ชุด', color: 'topColor', colorName: 'สีเสื้อ' },
    { id: 'bottom', name: 'ท่อนล่าง', color: 'bottomColor', colorName: 'สีท่อนล่าง' },
    { id: 'hat', name: 'หมวก/แว่น' },
    { id: 'shoes', name: 'รองเท้า', color: 'shoeColor', colorName: 'สีรองเท้า' },
    { id: 'hair', name: 'ทรงผม', color: 'hairColor', colorName: 'สีผม' },
    { id: 'face', name: 'ใบหน้า' },
    { id: 'combos', name: 'ลุคแนะนำ' },
  ];
  function openWardrobe(pid = sel) {
    if (communitySession) return toast('เปลี่ยนหรือซื้อชุดใหม่ได้ที่ตู้เสื้อผ้าที่บ้านนะ', true);
    const p = sim.person(pid);
    if (!p || p.away) return toast('ออกไปทำงานอยู่ ยังเปลี่ยนชุดไม่ได้', true);
    closeTray();
    const slot = p.outfitSlot === 'work' ? 'party' : (p.outfitSlot || 'everyday');
    const outfits = structuredClone(p.outfits);
    const look = { ...p.look };
    if (slot === 'swim') {
      const sw = Number.isInteger(outfits.swim?.swimStyle) ? outfits.swim.swimStyle : (outfits.swim?.partySwim || look.partySwim ? 1 : 0);
      look.swimStyle = sw; look.partySwim = sw === 1;
    }
    closet = { pid, mode: 'wardrobe', slot, tab: 'top', cat: 'all', expand: false, back: false, look, outfits };
    renderWardrobe();
  }
  function openMirror(pid = sel) {
    if (communitySession) return toast('ส่องกระจกเปลี่ยนทรงผมได้ที่บ้านนะ', true);
    const p = sim.person(pid);
    if (!p || p.away) return toast('ออกไปทำงานอยู่ ยังส่องกระจกไม่ได้', true);
    closeTray();
    closet = { pid, mode: 'mirror', slot: p.outfitSlot || 'everyday', tab: 'hair', cat: 'all', expand: false, back: false, look: { ...p.look }, outfits: structuredClone(p.outfits) };
    renderWardrobe();
  }
  function comboCost(combo) {
    let cost = 0, locked = false;
    for (const [k, i] of Object.entries(combo.look || {})) {
      if (sim.clothRewardLock(k, i) && !sim.ownsCloth(k, i)) { locked = true; continue; }
      if (!sim.ownsCloth(k, i)) cost += sim.clothPrice(k, i);
    }
    return { cost, locked };
  }
  function closetStatusMeta(c) {
    const isMirror = c.mode === 'mirror', isSwim = !isMirror && c.slot === 'swim';
    const bill = sim.planWardrobePurchase(c.look, c.outfits, c.slot, isMirror);
    let note = opts.hints?.closet ? '' : isMirror ? 'ปัดซ้ายขวาที่รูปเพื่อเทียบทรงผม' : 'ปัดซ้ายขวาที่รูปเพื่อลองชุดฟรี';
    let noteCls = 'note';
    let saveText = isMirror ? 'บันทึกลุคนี้ (ฟรี)' : 'ใส่ชุดนี้ (ฟรี)';
    let saveDisabled = false;
    if (bill.locked.length) {
      note = `ติดชิ้นรางวัล: ${bill.locked[0].name} (ลองดูได้)`;
      noteCls = 'note is-warn';
      saveText = 'มีชิ้นติดรางวัล';
      saveDisabled = true;
    } else if (bill.cost > 0) {
      note = bill.canAfford ? `ลองชิ้นใหม่ ${bill.items.length} ชิ้น · รวม ${baht(bill.cost)} บ.` : `ลองชิ้นใหม่รวม ${baht(bill.cost)} บ. (เงินไม่พอ)`;
      noteCls = bill.canAfford ? 'note is-bill' : 'note is-warn';
      saveText = bill.canAfford ? `${isMirror ? 'ซื้อและบันทึก' : 'ซื้อและใส่'} (+${baht(bill.cost)} บ.)` : `เงินไม่พอ (${baht(bill.cost)} บ.)`;
      saveDisabled = !bill.canAfford;
    }
    return { bill, note, noteCls, saveText: nb(saveText), saveDisabled, saveCls: bill.cost > 0 && !saveDisabled ? 'reward' : 'main' };
  }
  function renderWardrobe() {
    const c = closet, p = sim.person(c.pid), W = data.people.wardrobe;
    const isMirror = c.mode === 'mirror', isSwim = !isMirror && c.slot === 'swim';
    const tabsList = isMirror ? WTABS.filter(x => x.id === 'hair' || x.id === 'hat' || x.id === 'face') : WTABS;
    const t = tabsList.find(x => x.id === c.tab) || tabsList[0];
    c.tab = t.id;
    const top = sheet.querySelector('.page')?.scrollTop || 0;
    const cats = catsOf(t.id);
    const subCats = t.id === 'hair' ? cats : null; // only 24 hair styles need a second row of filters
    if (!subCats || !subCats.some(x => x.id === c.cat)) c.cat = 'all';
    const swCur = Number.isInteger(c.look.swimStyle) ? c.look.swimStyle : (c.look.partySwim ? 1 : 0);
    const swIdx = labelsOf('swimStyle').map((_, i) => i);
    const swimBody = `${fashionPickerHtml({ key: 'swimStyle', title: 'แบบชุดว่ายน้ำ', visIdx: swIdx, allCount: swIdx.length, curVal: swCur, expanded: Boolean(c.expand), stepAct: 'wSwimStep', pickAct: 'wSwimStyle', toggleAct: 'wExpand' })}${swatchRow('topColor', 'สีชุดว่ายน้ำ', c.look.topColor, 'wColor', !c.expand)}${swatchRow('bottomColor', 'สีท่อนล่าง', c.look.bottomColor, 'wColor', !c.expand)}`;
    let bodyHtml = swimBody;
    if (!isSwim) {
      let panel = '';
      if (t.id === 'combos') {
        const list = W.showcaseCombos || [];
        panel = `<fieldset><legend>ลุคแนะนำจับคู่พร้อมใส่ (${list.length} ลุค · แตะลองฟรีก่อนจ่าย)</legend><div class="combo-grid">${list.map((cb, idx) => {
          const { cost, locked } = comboCost(cb), poor = cost > sim.s.money;
          const note = locked ? 'ติดรางวัล (ลองดูได้)' : cost === 0 ? 'ฟรี / มีครบ' : `ลองสวม · +${cost} บ.`;
          return `<button class="combo-card${poor ? ' poor' : ''}" data-act="wCombo" data-i="${idx}" aria-pressed="${comboOn(cb)}"><canvas data-cb="${idx}" width="58" height="68"></canvas><b>${esc(cb.name)}</b><small>${esc(cb.tag)} · ${note}</small></button>`;
        }).join('')}</div></fieldset>`;
      } else if (t.id === 'face') panel = facePanel(c.look, 'wColor');
      else {
        const allIdx = labelsOf(t.id).map((_, i) => i);
        const visIdx = filterIdx(t.id, c.cat, allIdx);
        const catHtml = subCats ? `<div class="tabs fashion-cats">${subCats.map(x => `<button data-act="wCat" data-id="${x.id}" aria-pressed="${c.cat === x.id}">${esc(x.name)}</button>`).join('')}</div>` : '';
        panel = `${catHtml}${fashionPickerHtml({ key: t.id, title: t.name, visIdx, allCount: allIdx.length, curVal: c.look[t.id], expanded: Boolean(c.expand), stepAct: 'wStep', pickAct: 'wPick', toggleAct: 'wExpand' })}${t.color ? swatchRow(t.color, t.colorName, c.look[t.color], 'wColor', !c.expand) : ''}${t.extra ? swatchRow(t.extra, t.extraName, c.look[t.extra], 'wColor', !c.expand) : ''}`;
      }
      bodyHtml = `<div class="tabs">${tabsList.map(x => `<button data-act="wTab" data-id="${x.id}" aria-pressed="${x.id === c.tab}">${x.name}</button>`).join('')}</div>${panel}`;
    }
    const st = closetStatusMeta(c);
    open(`<div class="head"><h2>${isMirror ? 'กระจกเปลี่ยนลุค' : 'ตู้เสื้อผ้า'} · ${esc(p.name)}</h2><span class="cash-pill">${icon('coin', 18)}<b>${baht(sim.s.money)}</b></span><button class="sq" data-act="shut" aria-label="ปิด">${icon('close')}</button></div>
      ${isMirror ? '' : `<div class="wardrobe-slots" role="group" aria-label="ชุดตามโอกาส">${W.slots.map(s => `<button data-act="wSlot" data-id="${s.id}" aria-pressed="${c.slot === s.id}">${s.name}</button>`).join('')}</div>`}
      <div class="wardrobe-stage is-closet"><div class="stage-pic"><canvas></canvas>${isMirror ? '' : `<button class="pic-btn is-l" data-act="wDice" aria-label="สุ่มชุด" title="สุ่มชุด">${icon('dice', 20)}</button>`}<button class="pic-btn is-r" data-act="wFlip" aria-label="${c.back ? 'ดูด้านหน้า' : 'ดูด้านหลัง'}" title="พลิกหน้าหลัง">${icon('swap', 20)}</button></div><p class="${st.noteCls}" data-role="wNote">${esc(st.note)}</p></div>
      ${bodyHtml}
      <div class="foot"><button data-act="shut">ยกเลิก</button><button class="${st.saveCls}" data-act="wSave" ${st.saveDisabled ? 'disabled' : ''}>${esc(st.saveText)}</button></div>`);
    const previewLook = isSwim ? { ...c.look, swim: true, swimStyle: swCur, partySwim: swCur === 1 } : { ...c.look, swim: false, partySwim: false };
    portrait(sheet.querySelector('.wardrobe-stage canvas'), closetLook(previewLook), isSwim || t.id !== 'face' || c.back, { back: c.back, zoom: .82 }); paintFaces(closetLook(previewLook));
    if (!isSwim && t.id === 'combos') {
      const list = W.showcaseCombos || [];
      for (const cv of sheet.querySelectorAll('canvas[data-cb]')) {
        const cb = list[+cv.dataset.cb];
        if (cb) portrait(cv, closetLook({ ...c.look, ...cb.look, swim: false, partySwim: false }), true);
      }
    }
    sheet.querySelector('.page').scrollTop = top;
    for (const activeTab of sheet.querySelectorAll('.tabs [aria-pressed=true]')) centerInStrip(activeTab, false);
  }
  function syncWardrobeInPlace(centerStrip = false) {
    const c = closet;
    if (!c) return;
    const cv = sheet.querySelector('.wardrobe-stage canvas');
    if (!cv) return renderWardrobe();
    const isMirror = c.mode === 'mirror', isSwim = !isMirror && c.slot === 'swim';
    const swCur = Number.isInteger(c.look.swimStyle) ? c.look.swimStyle : (c.look.partySwim ? 1 : 0);
    const previewLook = isSwim ? { ...c.look, swim: true, swimStyle: swCur, partySwim: swCur === 1 } : { ...c.look, swim: false, partySwim: false };
    portrait(cv, closetLook(previewLook), isSwim || c.tab !== 'face' || c.back, { back: c.back, zoom: .82 }); paintFaces(closetLook(previewLook));
    for (const b of sheet.querySelectorAll('.combo-card')) b.setAttribute('aria-pressed', String(comboOn(data.people.wardrobe.showcaseCombos[+b.dataset.i])));
    const flipBtn = sheet.querySelector('[data-act=wFlip]');
    if (flipBtn) { const t = c.back ? 'ดูด้านหน้า' : 'ดูด้านหลัง'; flipBtn.setAttribute('aria-label', t); flipBtn.title = t; }
    const st = closetStatusMeta(c);
    const noteEl = sheet.querySelector('[data-role=wNote]');
    if (noteEl) { noteEl.textContent = st.note; noteEl.className = st.noteCls; }
    const saveBtn = sheet.querySelector('[data-act=wSave]');
    if (saveBtn) { saveBtn.textContent = st.saveText; saveBtn.disabled = st.saveDisabled; saveBtn.className = st.saveCls; }
    const pickerEl = sheet.querySelector('.fashion-box[data-picker-k]');
    if (pickerEl) {
      const pk = pickerEl.dataset.pickerK;
      const allIdx = labelsOf(pk).map((_, i) => i);
      const visIdx = pk === 'swimStyle' ? allIdx : filterIdx(pk, c.cat, allIdx);
      const curVal = pk === 'swimStyle' ? swCur : c.look[pk];
      const nowEl = pickerEl.querySelector('[data-role=now]');
      if (nowEl) {
        const now = pickerNowData(pk, visIdx, curVal, false);
        nowEl.className = `fashion-now ${now.cls}`;
        nowEl.querySelector('b').textContent = now.label;
        nowEl.querySelector('small').textContent = now.sub;
      }
      for (const b of pickerEl.querySelectorAll('[data-role=list] button')) {
        const val = pk === 'swimStyle' ? +b.dataset.v : +b.dataset.i;
        b.setAttribute('aria-pressed', String(val === curVal));
      }
    }
    for (const sw of sheet.querySelectorAll('[data-swatch-k]')) {
      const sk = sw.dataset.swatchK;
      for (const b of sw.querySelectorAll('button')) b.setAttribute('aria-pressed', String(+b.dataset.i === (c.look[sk] ?? 0)));
    }
    if (centerStrip) {
      centerActiveIn(sheet, '.fashion-strip [aria-pressed=true]', true);
      for (const sw of sheet.querySelectorAll('.swatch-strip')) centerActiveIn(sw, '[aria-pressed=true]', true);
    }
  }
  let page = 'goals', cat = 'work', news = '';
  // One book, three tabs: goals, memories, and family photo album.
  async function refreshAlbumView() {
    albumCache = await album.list(albumKey());
    const host = sheet.querySelector('#albHost');
    if (sheet.open && page === 'album' && host) {
      host.innerHTML = albumGalleryHtml({ photos: albumCache, max: album.maxPhotos, available: album.available(), inBook: true });
    }
  }
  async function capturePhoto(openAfter = false, override = null) {
    if (!playing) return;
    if (!album.available()) return toast('เบราว์เซอร์นี้ไม่รองรับที่เก็บภาพอัลบั้ม', true);
    foley.emit('photo.capture');
    const btn = $('cam')?.querySelector('.alb-hud-btn');
    if (btn) { btn.classList.add('is-flash'); setTimeout(() => btn.classList.remove('is-flash'), 220); }
    const dataUrl = scene.snapshot({ width: 320, height: 240, quality: 0.78 });
    if (!dataUrl) return toast('จับภาพฉากไม่สำเร็จ ลองอีกครั้งนะ', true);
    const hSim = communitySession ? communitySession.homeSim : sim;
    const lot = lotOf(data.home.neighborhood || [], hSim.s.lotId);
    const lotName = override?.lotName || (communitySession ? communitySession.lotDef.name : (lot.name || ''));
    const caption = override?.caption || captionFor(sim, data.narrative?.albumCaptions);
    const home = sim, r = await album.add(albumKey(), { dataUrl, caption, day: hSim.s.day, lotName, familyName: hSim.s.familyName || '' });
    if (!r.ok) return toast('บันทึกภาพลงอัลบั้มไม่สำเร็จ', true);
    if (home === sim) { hSim.stat('photos'); hSim.remember(); save(); }
    albumCache = await album.list(albumKey());
    toast(r.evicted ? `เก็บภาพลงอัลบั้มแล้ว (${r.count}/${album.maxPhotos} · แทนที่รูปเก่าสุด)` : `เก็บภาพลงอัลบั้มแล้ว (${r.count}/${album.maxPhotos})`);
    if (openAfter) { page = 'album'; book(); }
  }
  function book() {
    const waits = Goals.waiting(sim), top = sheet.open ? sheet.querySelector('.page')?.scrollTop || 0 : 0;
    if (page === 'album') {
      open(`${head('สมุดบ้านเรา')}${tabs(page, waits.length)}<div class="alb-page" id="albHost">${albumGalleryHtml({ photos: albumCache, max: album.maxPhotos, available: album.available(), inBook: true })}</div>`);
      refreshAlbumView();
    } else if (page === 'memories') open(`${head('สมุดบ้านเรา')}${tabs(page, waits.length)}${memories()}<div class="foot"><button class="main" data-act="openLegacy">ดูเรื่องเล่าของบ้านนี้</button></div>`);
    else {
      const f = Goals.first(sim), unlocked = Goals.isOpen(sim), dots = Object.fromEntries(waits.map(d => [d.cat, 1]));
      open(`${head('สมุดบ้านเรา')}${tabs(page, waits.length)}${news ? `<p class="g-got" role="status">${esc(news)}</p>` : ''}${f ? onboarding(f.steps, f.now, f.opensAfter) : ''}${familyCard(Goals.family(sim))}
        ${unlocked ? `${catChips(cat, dots)}${goalList(Goals.views(sim, cat), sim.s.goals.hidden ? null : sim.s.goals.pin)}<p class="g-note">ทำข้อไหนก่อนก็ได้ หรือไม่ทำเลยก็ได้ ของรางวัลที่รับแล้ววางได้ทันทีในโหมดแต่งบ้าน (หมวดของรางวัล)</p>` : '<p class="g-note">อยากเล่นอิสระเลยก็กดข้ามได้ ข้ามแล้วหน้าเป้าหมายเปิดทันที</p>'}`);
    }
    news = ''; sheet.querySelector('.page').scrollTop = top;
  }
  function takeReward(id) {
    const r = Goals.claim(sim, id); if (!r.ok) return null;
    foley.emit('memory'); save();
    return `${r.title}: ${[r.cash ? `ได้ +${baht(r.cash)} บ.` : '', r.prize ? `ปลดล็อก ${r.prize} แล้ว!` : ''].filter(Boolean).join(' ')}`;
  }
  function memories() { const s = sim.s, pm = data.pets?.copy?.farewellMemory, all = [...data.memories.filter(m => !m.secret || s.memories[m.id]), ...(pm && s.memories[pm.id] ? [{ id: pm.id, icon: 'paw', title: pm.title, hint: pm.hint, goal: 1 }] : [])], got = all.filter(m => s.memories[m.id]).length; return `<p class="note">เก็บได้ ${got} จาก ${all.length} เรื่อง</p><div class="mem">${all.map(m => { const d = s.memories[m.id]; return `<div class="${d ? 'got' : ''}">${icon(m.icon, 26)}<span><b>${m.title}</b><small>${d ? `เกิดขึ้นวันที่ ${d}` : m.hint}</small></span><small>${d ? icon('check') : `${Math.floor(Math.min(m.goal, sim.progress(m)))}/${m.goal}`}</small></div>`; }).join('')}</div>`; }
  const relBar = (b, name) => `<span class="rel ${b < 0 ? 'is-bad' : b >= 90 ? 'is-love' : b >= (data.balance.work.friendBond ?? 50) ? 'is-friend' : 'is-know'}" role="img" aria-label="${esc(name)} ${b}"><i><u style="width:${Math.min(100, Math.abs(b))}%"></u></i><em>${esc(name)} ${b}</em></span>`;
  function neighborsSheet() {
    const list = data.people.visitors || [], th = data.balance.work.friendBond ?? 50;
    const pcfg = data.balance.party || { cost: 120, minHour: 480, maxHour: 1260 };
    const partyDone = sim.s.partyDay === sim.s.day;
    const partyHour = sim.s.min >= (pcfg.minHour ?? 480) && sim.s.min <= (pcfg.maxHour ?? 1260);
    const canParty = !partyDone && partyHour && sim.s.money >= (pcfg.cost ?? 120) && sim.s.people.some(p => !p.away && p.age !== 'child');
    const townOthers = cur >= 0 ? town.otherFamilies(cur, sim.s) : [];
    const townMembersHtml = townOthers.length
      ? `<p class="note" style="margin:6px 0 4px"><b>ครอบครัวของเราในย่านเดียวกัน</b> (ชวนมาเยี่ยมบ้านได้)</p><div class="mem" style="margin-bottom:10px">${townOthers.flatMap(f => (f.people || []).map(m => {
        const b = Math.round(sim.neighborBond(m.id)), tier = sim.relTier(b), guest = sim.s.guests.find(g => g.vid === m.id && !g.leaving), here = guest && guest.mode !== 'walk', why = canInvite(sim, m);
        return `<div class="${b >= th ? 'got' : ''}"><canvas data-pf="${esc(m.id)}" width="44" height="44" style="width:44px;height:44px"></canvas><span><b>${esc(m.name)} (${esc(f.familyName)})</b>${relBar(b, tier.name)}<small>${esc(lotOf(data.home.neighborhood || [], f.lotId).name)}${why && !here ? `<br>${esc(why)}` : ''}</small></span><button data-act="inviteTownMember" data-fid="${esc(f.id)}" data-id="${esc(m.id)}" ${why ? 'disabled' : ''}>${here ? 'อยู่ที่บ้าน' : 'ชวนมาบ้าน'}</button></div>`;
      })).join('')}</div>`
      : '';
    open(`${head(`เพื่อนบ้าน · สนิท ${sim.familyFriends()}/${list.length}`)}<div class="slots"><button data-act="neighbors" aria-pressed="true">เพื่อนบ้าน</button><button data-act="services" aria-pressed="false">โทรเรียกบริการ</button><button data-act="openCommunityTab" aria-pressed="false">ย่านชุมชน</button></div>
      <div class="svc-card ${partyDone ? 'is-hired' : ''}" style="margin:8px 0">${icon('star', 24)}<span><b>จัดปาร์ตี้บ้านกระดาษ · ${pcfg.cost ?? 120} บ.</b><small>${partyDone ? 'วันนี้จัดปาร์ตี้ไปแล้ว ชวนใหม่พรุ่งนี้นะ' : 'ชวนเพื่อนบ้านทุกคนสนิทขึ้นพร้อมกัน (+10 ทุกคน + แขกมาเยี่ยม)'}</small></span><button class="svc-act" data-act="throwParty" ${canParty ? '' : 'disabled'}>${partyDone ? 'จัดแล้ว' : 'จัดปาร์ตี้'}</button></div>
      ${townMembersHtml}
      <details class="info-i"><summary><i>i</i>แถบความสัมพันธ์คืออะไร</summary><p class="note">มีค่า -100 ถึง +100 · ${th} ขึ้นไปนับเป็นเพื่อน · 90 ขึ้นไปขอแต่งงานได้</p></details><div class="mem">${list.map(v => {
      const b = Math.round(sim.neighborBond(v.id)), tier = sim.relTier(b), guest = sim.s.guests.find(g => g.vid === v.id && !g.leaving), here = guest && guest.mode !== 'walk', why = canInvite(sim, v), memory = Object.entries(data.narrative?.barks?.guest?.tags || {}).find(([t]) => hasTag(sim, v.id, t))?.[1], angry = hasTag(sim, v.id, 'slapped_or_fought') && !guest, close = b >= th, married = Boolean(sim.s.neighbors?.[v.id]?.married), isChild = v.age === 'child';
      return `<div class="${close ? 'got' : ''}"><canvas data-nb="${v.id}" width="44" height="44" style="width:44px;height:44px"></canvas><span><b>${esc(v.name)}${isChild ? ' (วัยเด็ก)' : ''}${tier.badge ? ` ${tier.badge}` : ''}</b>${relBar(b, tier.name)}<small>${esc(memory || v.note || '')}${why && !married && !here && !angry ? `<br>${esc(why)}` : ''}</small></span>${angry && !married ? `<button data-act="sorry" data-id="${v.id}" ${sim.s.money < data.balance.street.sorryCost ? 'disabled' : ''}>ส่งขนมขอโทษ ${data.balance.street.sorryCost} บ.</button>` : `<button data-act="invite" data-id="${v.id}" ${married || why ? 'disabled' : ''}>${married ? 'อยู่บ้านเดียวกัน' : here ? 'อยู่ที่บ้าน' : 'ชวนมาบ้าน'}</button>`}</div>`;
    }).join('')}</div>`);
    for (const c of sheet.querySelectorAll('canvas[data-nb]')) { const v = list.find(x => x.id === c.dataset.nb); if (v) portrait(c, dollLook(v)); }
    for (const c of sheet.querySelectorAll('canvas[data-pf]')) { const m = townOthers.flatMap(f => f.people || []).find(x => x.id === c.dataset.pf); if (m?.look) portrait(c, dollLook(m)); }
  }
  function emergency(kind) { const r = sim.callEmergency(kind); if (!r.ok) return toast(r.reason, true); sheet.close(); foley.emit('alarm.ring'); events(); save(); refresh(); }
  function servicesSheet() {
    const srv = data.balance.services || {}, hasBroken = sim.s.objects.some(o => o.broken), techHere = sim.s.npcs.some(n => n.role === 'repairman'), alarmOn = sim.hasAlarm(), fireAlarmOn = sim.hasFireAlarm();
    const pz = data.balance.pizza || { price: 65, meals: 4 };
    const canPizza = sim.s.money >= (pz.price ?? 65) && sim.s.people.some(p => !p.away);
    const pal = r => { const b = Math.round(staffBond(sim, r)), need = srv.friendBond ?? 60, good = goodFriend(sim, r); return `<span class="rel svc-pal ${good ? 'is-friend is-good' : 'is-know'}"><i><u style="width:${Math.min(100, b / need * 100)}%"></u></i><em>${good ? `สนิท ลด ${Math.round((srv.friendOff ?? .15) * 100)}%` : `สนิท ${b}/${need}`}</em></span>`; };
    const price = flag => Object.values(data.catalog.items).find(it => it[flag])?.price ?? 0, shop = flag => `<button class="svc-act reward" data-act="shopFor" data-k="${flag}">ไปซื้อ<br>(${price(flag)} บ.)</button>`;
    const em = data.balance.emergency || {}, fineNote = `โทรเล่นถูกปรับ ${em.fineMin ?? 100}–${em.fineMax ?? 150} บ.`, on = r => sim.s.npcs.some(n => n.role === r);
    open(`${head('บริการ & ความปลอดภัย')}<div class="slots"><button data-act="neighbors" aria-pressed="false">เพื่อนบ้าน</button><button data-act="services" aria-pressed="true">${icon('phone', 16)} โทรเรียกบริการ</button></div>
      <h3 class="sub-h">ส่งอาหาร & งานบ้าน</h3><div class="svc-grid">
        <div class="svc-card">${icon('bowl', 26)}<span><b>โทรสั่งพิซซ่า · ${pz.price ?? 65} บ.</b><small>วางบนโต๊ะกินข้าว กินได้ ${pz.meals ?? 4} ที่</small></span><button class="svc-act" data-act="orderPizza" ${canPizza ? '' : 'disabled'}>สั่งพิซซ่า</button></div>
        <div class="svc-card ${sim.s.services.maid ? 'is-hired' : ''}">${icon('broom', 26)}<span><b>${esc(srv.maid?.name || 'แม่บ้าน')} · ${srv.maid?.rate || 40} บ.</b><small>${esc(srv.maid?.note || '')}</small>${pal('maid')}</span><button class="svc-act" data-act="toggleSrv" data-k="maid">${sim.s.services.maid ? 'จ้างอยู่' : 'จ้างประจำ'}</button></div>
        <div class="svc-card ${sim.s.services.gardener ? 'is-hired' : ''}">${icon('wateringCan', 26)}<span><b>${esc(srv.gardener?.name || 'คนสวน')} · ${srv.gardener?.rate || 40} บ.</b><small>${esc(srv.gardener?.note || '')}</small>${pal('gardener')}</span><button class="svc-act" data-act="toggleSrv" data-k="gardener">${sim.s.services.gardener ? 'จ้างอยู่' : 'จ้างประจำ'}</button></div>
        <div class="svc-card ${techHere ? 'is-hired' : ''}">${icon('wrench', 26)}<span><b>${esc(srv.repairman?.name || 'ช่างซ่อม')} · ${srv.repairman?.rate || 80} บ.</b><small>${esc(srv.repairman?.note || '')}</small>${pal('repairman')}</span><button class="svc-act" data-act="callTech" ${!hasBroken || techHere ? 'disabled' : ''}>${techHere ? 'กำลังมา' : 'เรียกช่าง'}</button></div>
        </div><h3 class="sub-h">สัตว์เลี้ยง</h3><div class="svc-grid">
        <div class="svc-card">${icon('paw', 26)}<span><b>ศูนย์รับเลี้ยงสี่ขา · 300\u00A0บ.</b><small>เลือกน้องหมา/น้องแมว 8 พันธุ์ · ในบ้าน ${(sim.s.pets || []).length}/${data.pets?.maxPets ?? 2} ตัว</small></span><button class="svc-act main" data-act="adoptShelter" ${(sim.s.pets || []).length >= (data.pets?.maxPets ?? 2) || sim.s.money < 300 ? 'disabled' : ''}>${(sim.s.pets || []).length >= (data.pets?.maxPets ?? 2) ? 'ครบ 2 ตัว' : 'รับเลี้ยง'}</button></div>
        </div><h3 class="sub-h">เหตุฉุกเฉิน</h3><div class="svc-grid"><div class="svc-card">${icon('shield', 26)}<span><b>เรียกตำรวจ</b><small>มีขโมยหรือเพิ่งโดนขโมย · ${fineNote}</small></span><button class="svc-act" data-act="callPolice" ${on('police') ? 'disabled' : ''}>${on('police') ? 'กำลังมา' : 'โทร'}</button></div>
        <div class="svc-card">${icon('fire', 26)}<span><b>เรียกดับเพลิง</b><small>มีไฟไหม้ในบ้าน · ${fineNote}</small></span><button class="svc-act" data-act="callFire" ${on('firefighter') ? 'disabled' : ''}>${on('firefighter') ? 'กำลังมา' : 'โทร'}</button></div>
        </div><h3 class="sub-h">อุปกรณ์ป้องกันในบ้าน</h3><div class="svc-grid"><div class="svc-card ${alarmOn ? 'is-hired' : ''}">${icon('alarm', 26)}<span><b>สัญญาณกันขโมย</b><small>${alarmOn ? 'ติดตั้งแล้ว ✓ ตำรวจจะมาจับขโมยให้อัตโนมัติ' : 'ยังไม่ได้ติด ขโมยเข้ามาแล้วต้องโทรเอง'}</small></span>${alarmOn ? '<span class="npc-badge is-police">เปิดใช้</span>' : shop('alarm')}</div>
        <div class="svc-card ${fireAlarmOn ? 'is-hired' : ''}">${icon('fire', 26)}<span><b>สัญญาณกันไฟ</b><small>${fireAlarmOn ? 'ติดตั้งแล้ว ✓ เรียกดับเพลิงอัตโนมัติเมื่อเตาไฟไหม้' : 'ยังไม่ได้ติด ไฟไหม้แล้วต้องโทรเอง'}</small></span>${fireAlarmOn ? '<span class="npc-badge is-police">เปิดใช้</span>' : shop('fireAlarm')}</div>
      </div>`);
  }
  let jobSource = 'mailbox', day1Hinted = false;
  function nudgeDay1Job(delay = true) {
    if (day1Hinted || !playing || sim.s.day !== 1) return;
    if (coach.mine()) { day1Hinted = true; return; } // the teaching ring says it
    const first = sim.s.goals.first; if (first.path === 'empty' && first.step < 2 && !first.skipped) return; // the house comes before the job
    const adult = sim.s.people.find(p => p.age !== 'child' && !p.job && !p.away);
    if (!adult) return;
    day1Hinted = true;
    const show = () => {
      if (crisis || $('toast').childElementCount) return void setTimeout(show, 1000); // waits for its turn
      if (!playing || build || sheet.open || sim.s.day !== 1) return;
      const who = sim.s.people.find(p => p.age !== 'child' && !p.job && !p.away);
      if (!who) return;
      const line = bark(data.narrative?.barks?.life?.firstDayJob);
      scene.cue(who.id, { kind: 'speech', icon: 'mailbox', duration: 3.2 });
      if (line) toast(line, false, 3);
    };
    if (delay) setTimeout(show, 3000); else show();
  }
  const JOB_IC = { entertainment: 'star', athlete: 'sport', business: 'bag', crime: 'burglar', science: 'pot', xtreme: 'flame', medicine: 'heart', politics: 'chat', law: 'shield', military: 'home' };
  function jobsSheet(source = jobSource) {
    jobSource = source || 'mailbox'; coach.did('job');
    const p = sim.person(sel), classic = Boolean(sim.s.classicJobMarket), fromPc = jobSource === 'computer' && sim.hasComputer();
    const daily = sim.dailyJobs(p, fromPc ? 'computer' : 'newspaper');
    const srcNote = fromPc
      ? 'คอมพิวเตอร์ (เปิดรับวันละ 3 งาน)'
      : sim.hasComputer()
        ? 'หนังสือพิมพ์ที่ตู้จดหมาย (เปิดรับวันละ 1 งาน · แตะคอมพ์ในบ้านดูเพิ่มเป็น 3)'
        : 'หนังสือพิมพ์ที่ตู้จดหมาย (เปิดรับวันละ 1 งาน · ซื้อคอมพ์เพิ่มเป็น 3)';
    open(`${head(`${p.job ? 'เปลี่ยนสายงาน' : 'สมัครงาน'} · ${esc(p.name)}`)}${sw('classicJobs', 'ตลาดงานสุ่มรายวัน', classic ? 'เปิดรับวันละ 1–3 งาน' : 'ปิดอยู่ เลือกได้ครบ 10 สาย', classic)}<p class="note">${classic ? `เปิดรับวันนี้ผ่าน${srcNote}` : '★ คืองานเด่นวันนี้'}</p><div class="job-list">${Object.entries(data.people.jobs).map(([k, j]) => {
      const p0 = j.ranks[0].pay, top = j.ranks[j.ranks.length - 1];
      const offered = daily.includes(k), locked = classic && !offered && p.job?.id !== k;
      const mine = p.job?.id === k;
      return `<button class="job" data-act="pickJob" data-k="${k}" aria-pressed="${mine}" ${mine || locked ? 'disabled' : ''}>${icon(JOB_IC[k] || 'bag', 24)}<span class="job-b"><b>${esc(j.name)}${offered ? ' <i class="job-star">★</i>' : ''}</b><small>${locked ? 'วันนี้ไม่เปิดรับในตลาดงาน' : `<i>${icon('clock', 15)}${clockText(j.start ?? 540)}–${clockText(j.end ?? 960)}</i><i>${icon('coin', 15)}${baht(p0)}–${baht(top.pay)} บ.</i><i>${icon('folks', 15)}เพื่อน ${top.friends}</i>`}</small></span><span class="job-go">${mine ? 'ทำอยู่' : locked ? 'ปิดรับ' : 'สมัคร'}</span></button>`;
    }).join('')}</div>`);
  }
  function quickGuide() {
    const axes = data.people.personalityAxes || [];
    open(`${head('คู่มือฉบับย่อ')}
      <details class="guide-sec" name="guide" open><summary>${icon('home', 20)}เริ่มเล่นยังไง</summary>
        <ul>${data.coach.guide.map(t => `<li>${t}</li>`).join('')}</ul>${playing ? `<button class="wide" data-act="coachAgain">${icon('eye', 18)}<span>ดูสอนเล่นอีกครั้ง</span></button>` : ''}
      </details>
      <details class="guide-sec" name="guide"><summary>${icon('heart', 20)}ดอกไม้ 6 กลีบ (ความต้องการ)</summary>
        <p>ดอกไม้บนหัวและหลังรูปหน้าบอกความต้องการทั้ง 6 อย่าง กลีบที่ซีดและกระพริบแปลว่าต่ำกว่า 25%:</p>
        <div class="petal-grid">${data.balance.needs.map(n => `<span class="petal-chip"><i style="background:${n.color}"></i>${esc(n.name)}</span>`).join('')}</div>
        <ul><li><b>หมุนช้าๆ:</b> อารมณ์ดีมาก (ทำงานและฝึกทักษะไว)</li><li><b>บานนิ่ง:</b> ปกติ · <b>หุบหม่น:</b> อารมณ์ต่ำ · <b>คอตกสั่น:</b> วิกฤต</li></ul>
      </details>
      <details class="guide-sec" name="guide"><summary>${icon('folks', 20)}นิสัย 5 แกน (25 แต้ม)</summary>
        <ul>${axes.map(ax => `<li><b>${esc(ax.name)}:</b> ${esc(ax.low)} ↔ ${esc(ax.high)}</li>`).join('')}</ul>
      </details>
      <details class="guide-sec" name="guide"><summary>${icon('star', 20)}ราศีที่เข้ากัน</summary>
        <p>แต่ละคนมี 1 ใน 12 ราศี เลือกเองได้ตอนสร้างตัวละคร และปรับแต้มนิสัยแล้วราศีไม่เปลี่ยน คนที่ราศีเข้ากันจะคุยกันสนิทไวขึ้นและจีบติดง่ายกว่า (ดูราศีของแต่ละคนได้ตอนแตะหน้าสมาชิกหรือในสมุดเพื่อนบ้าน)</p>
      </details>
      <details class="guide-sec" name="guide"><summary>${icon('clock', 20)}วัยและเวลา</summary>
        <ul><li><b>เล่นได้ไม่จำกัดวัน:</b> ไม่มีวันจบ ดูเรื่องเล่าของบ้านได้ทุกเมื่อในสมุด</li><li><b>เวลา:</b> ที่ความเร็ว 1x เวลาจริง 1 วินาทีเท่ากับ 1 นาทีในบ้าน หนึ่งวันจึงยาว 24 นาที เร่งเป็น 3x หรือ 8x ได้</li><li><b>อายุ:</b> 1 วันในเกมเท่ากับ 1 ปี เด็กโตเป็นผู้ใหญ่ตอน ${LIFE.adultAt} ปี เข้าวัยชราตอน ${LIFE.elderAt} ปี</li><li><b>วัยชรา:</b> ผมสีเงิน เดินช้าลง เหนื่อยไวขึ้นนิด แต่คุยแล้วใจฟูไว ยังทำงานและมีความรักได้เหมือนเดิม</li><li><b>จากไปตามวัย:</b> ราว ${LIFE.lifespan[0]} ถึง ${LIFE.lifespan[1]} ปี เกมบอกล่วงหน้า ${LIFE.noticeDays} วัน ผู้ใหญ่คนสุดท้ายของบ้านจะอยู่ต่อจนมีคนอื่นดูแลบ้านแทน ปิดได้ในตั้งค่า</li></ul>
      </details>
      <details class="guide-sec" name="guide"><summary>${icon('home', 20)}โหมดอบอุ่นกับโหมดคลาสสิก</summary>
        <ul><li><b>โหมดอบอุ่น:</b> เริ่มแบบยังไม่สังกัดงาน หางานผ่านตู้จดหมายหน้าบ้านหรือคอมพ์ได้ครบทั้ง 10 สาย, กู้ภัยช่วยเมื่อวิกฤต, หยุดเสาร์-อาทิตย์, เกรด F มีครูมาติว</li>
        <li><b>โหมดคลาสสิก:</b> เริ่มแบบยังไม่สังกัดงาน ตลาดงานสุ่มรายวัน (ตู้จดหมาย 1 งาน / คอมพ์ 3 งาน), มียมทูตขอร้องได้ใน 20 วิ, หยุดเสาร์-อาทิตย์, เกรด F ติดกันส่งโรงเรียนประจำ</li></ul>
      </details>
      <div class="foot">${playing ? '<button data-act="settings">กลับหน้าตั้งค่า</button>' : '<button data-act="shut">กลับหน้าแรก</button>'}</div>`);
  }
  // Two ways to play, three short lines each. Same cards in the settings and on the new-family page.
  const MODES = [['cozy', 'โหมดอบอุ่น', 'heart', ['✓ กู้ชีพอัตโนมัติ', '✓ เลือกงานครบ 10 สาย', '✓ หยุดเสาร์-อาทิตย์']], ['classic', 'โหมดคลาสสิก', 'reaper', ['• มีความเสี่ยงและยมทูต', '• ตลาดงานสุ่มรายวัน', '• เกรด F ส่งโรงเรียนประจำ']]];
  const modeCards = (act, on) => `<div class="mode-cards">${MODES.map(([k, t, ic, lines]) => `<button data-act="${act}" data-k="${k}" aria-pressed="${on === k}"><i class="mode-tick">${on === k ? '✓ เลือกอยู่' : 'แตะเพื่อเลือก'}</i><b>${icon(ic, 20)}${t}</b>${lines.map(l => `<small>${l}</small>`).join('')}</button>`).join('')}</div>`;
  let setTab = 'look';
  function settings() {
    const top = sheet.querySelector('[data-page=settings]')?.scrollTop || 0, stay = () => { const page = sheet.querySelector('.page'); page.dataset.page = 'settings'; page.scrollTop = top; };
    const common = pictureSoundHtml({ quality: scene.quality.mode, calm: reduced(), systemCalm: calm.matches, sfx: audio.getLevel('sfx'), music: audio.getLevel('music') });
    if (!playing) { open(`${head('ตั้งค่า')}${common}`); return stay(); }
    const pm = sim.presetMode(), classic = Boolean(sim.s.classicJobMarket);
    const TABS = [['look', 'ภาพ & เสียง'], ['rules', 'กติกาเกม'], ['save', 'เซฟเกม']];
    const body = {
      look: () => `${common}${sw('autoSpeed', 'เร่งเวลา 16x อัตโนมัติ', 'ข้ามช่วงที่ทุกคนออกจากบ้านหรือหลับอยู่ หยุดเองเมื่อมีเรื่อง', opts.autoSpeed !== false)}<button class="wide" data-act="center">จัดกล้องกลางบ้าน</button>`,
      rules: () => `<h3 class="sub-h">โหมดการเล่น</h3>${modeCards('preset', pm)}<h3 class="sub-h">ปรับแต่งย่อย</h3>${sw('cozyMode', 'กู้ชีพอัตโนมัติ', sim.s.cozyMode ? 'หิวจัดมีหน่วยกู้ภัยพาไปดูแล ไม่ตายถาวร' : 'ปิดอยู่ หิวจัดยมทูตจะมา แต่ขอร้องได้', sim.s.cozyMode)}${sw('classicJobs', 'ตลาดงานสุ่มรายวัน', classic ? 'ตู้จดหมาย 1 งาน หรือคอมพ์ 3 งานต่อวัน' : 'ปิดอยู่ สมัครได้ครบ 10 สายทุกวัน', classic)}${sw('oldAge', 'จากไปตามวัย', sim.s.oldAge ? `อายุราว ${LIFE.lifespan[0]} ถึง ${LIFE.lifespan[1]} ปี บอกล่วงหน้า ${LIFE.noticeDays} วัน` : 'ปิดอยู่ ผู้สูงวัยอยู่กับบ้านได้ตลอด', sim.s.oldAge)}`,
      save: () => `<p class="note">${risky ? 'บันทึกในเครื่องนี้อัตโนมัติ แต่เบราว์เซอร์นี้อาจล้างเซฟเอง เก็บเซฟออนไลน์หรือดาวน์โหลดไฟล์ไว้ด้วย (รูปในอัลบั้มดาวน์โหลดแยกจากหน้าอัลบั้ม)' : persistent ? 'บันทึกในเครื่องนี้อัตโนมัติ ก่อนย้ายเครื่องหรือล้างแคชให้ดาวน์โหลดไฟล์เก็บไว้ (มีบ้านและย่านครบ ส่วนรูปในอัลบั้มดาวน์โหลดแยกจากหน้าอัลบั้ม)' : 'เบราว์เซอร์โหมดนี้เก็บเซฟถาวรไม่ได้ ดาวน์โหลดไฟล์เก็บไว้ก่อนปิดหน้านี้'}</p><div class="stack-list">${cloudBtn()}<button class="wide" data-act="exportSave">${icon('download', 20)}<span>ดาวน์โหลดไฟล์สำรอง</span></button><button class="wide" data-act="importSave">${icon('plus', 20)}<span>นำเข้าเซฟลงช่องว่าง</span></button><button class="wide" data-act="families">${icon('folks', 20)}<span>จัดการครอบครัว</span></button><button class="wide danger" data-act="wipe" data-slot="${cur}">${icon('trash', 20)}<span>ลบครอบครัวนี้</span></button></div>`,
    };
    open(`${head('ตั้งค่า')}<div class="ver-row"><span><b>Life Time</b> เวอร์ชัน v${APP_VERSION}</span><button data-act="quickGuide" aria-label="คู่มือฉบับย่อ">? คู่มือย่อ</button></div><div class="p-tabs" role="tablist">${TABS.map(([id, t]) => `<button role="tab" data-act="setTab" data-id="${id}" aria-selected="${setTab === id}">${t}</button>`).join('')}</div>${body[setTab]()}<div class="foot"><button data-act="goHome">กลับหน้าแรก</button><button class="main" data-act="shut">เล่นต่อ</button></div>`); stay();
  }
  const effectTags = (fx = {}) => { const sign = (v, n) => [`${v > 0 ? '+' : '-'}${n}`, v > 0 ? 'up' : 'down']; return [
    ...(fx.money ? [sign(fx.money, `${baht(Math.abs(fx.money))} บ.`)] : []),
    ...Object.entries(fx.needs || {}).map(([k, v]) => sign(v, data.balance.needs.find(x => x.id === k)?.name || k)),
    ...Object.entries(fx.skill || {}).map(([k, v]) => sign(v, data.balance.skills[k] || k)),
    ...(fx.bond ? [sign(fx.bond, 'ใจฟูทั้งบ้าน')] : []), ...(fx.petBond ? [sign(fx.petBond, 'ผูกพันน้อง')] : []), ...(fx.leftovers ? [sign(fx.leftovers, `อาหาร ${Math.abs(fx.leftovers)} ที่`)] : []), ...(fx.repairOne ? [['ซ่อมของ 1 ชิ้น', 'up']] : [])]; };
  function openEvent(ev, pid = sel, pet = null) {
    const p = sim.person(pid) || sim.person(0);
    const petObj = pet || sim.s.pets?.[0] || null;
    activeEvent = { ev, pid: p.id, petId: petObj?.id || null, petName: petObj?.name || 'น้อง' };
    if (ev.juice?.sfx) foley.emit(ev.juice.sfx);
    $('toast').replaceChildren(); // the card is the only thing to read now
    open(`<h2>${esc(fill(ev.title, { name: p.name, petName: activeEvent.petName }))}</h2><p class="note">${esc(fill(ev.body, { name: p.name, petName: activeEvent.petName }))}</p><div class="choice-list">${ev.choices.map((c, i) => {
      const poor = Number.isFinite(c.effects?.money) && c.effects.money < 0 && sim.s.money < -c.effects.money;
      const tags = effectTags(c.effects);
      return `<button class="wide" data-act="choose" data-i="${i}" ${poor ? 'disabled' : ''}><b>${esc(c.label)}</b>${poor ? '<small>เงินไม่พอ</small>' : tags.length ? `<span class="fx-row">${tags.map(([t, k]) => `<i class="${k}">${esc(t)}</i>`).join('')}</span>` : c.hint ? `<small>${esc(c.hint)}</small>` : ''}</button>`;
    }).join('')}</div>`);
  }
  function maybeEvent(match, pid = sel, chance = 0.5) {
    if (!playing || sheet.open || build || activeEvent || (coach.mine() && coach.step) || lastEventDay === sim.s.day) return;
    const list = (data.narrative?.events || []).filter(match);
    if (!list.length || Math.random() > chance) return;
    lastEventDay = sim.s.day;
    openEvent(pickOne(list), pid);
  }
  function maybePetEvent(pid = sel, chance = 0.38) {
    const pets = sim.s.pets || [];
    if (!pets.length || !playing || sheet.open || build || activeEvent || (coach.mine() && coach.step) || lastEventDay === sim.s.day) return;
    const list = (data.narrative?.events || []).filter(ev => ev.trigger?.phase === 'pet');
    if (!list.length || sim.petRand() > chance) return;
    const pet = pets[Math.floor(sim.petRand() * pets.length)];
    const ev = list[Math.floor(sim.petRand() * list.length)];
    lastEventDay = sim.s.day;
    openEvent(ev, pid, pet);
  }
  function enter() { playing = true; sheet.close(); titleEl.hidden = true; titleEl.innerHTML = ''; hud.hidden = dock.hidden = false; refresh(); pads(); scene.home(); scene.select(sel); syncAudioTime(); syncMusic(); save(); }

  const act = {
    speed: d => { speed = +d.v; if (speed) { coach.did('go'); coach.did('speed'); } syncAudioTime(); }, settings, book,
    toggleAlerts: () => { alertsOpen = !alertsOpen; refresh(); },
    dismissMilestone: nextMilestone,
    bookTab: d => { page = d.id; sheet.querySelector('.page').scrollTop = 0; book(); }, goalCat: d => { cat = d.id; book(); },
    goalClaim: d => { news = takeReward(d.id) || ''; book(); if (news) sheet.querySelector('.page').scrollTop = 0; },
    goalPin: d => { Goals.pin(sim, d.id); save(); book(); },
    goalPinOpen: () => {
      const g = Goals.bar(sim); if (!g) return;
      if (g.id === 'first') { page = 'goals'; return book(); }
      if (g.state === 'ready') { const got = takeReward(g.id); if (!got) return; if (g.prize) toast(`ปลดล็อก ${g.prize} แล้ว!`); const w = sim.s.people.find(x => !x.away); if (w) scene.burst(w.x + .5, w.y + .5, 18); return refresh(); } // the cash floats out of the money tag by itself
      open(`${head(esc(g.title))}${pinWindow(g)}`);
    },
    goalChange: () => { page = 'goals'; cat = data.goals.goals.find(g => g.id === sim.s.goals.pin)?.cat || cat; book(); sheet.querySelector('.page').scrollTop = 0; },
    goalHide: () => { Goals.hide(sim); save(); sheet.close(); toast('ซ่อนแถบเป้าหมายแล้ว เปิดคืนได้ในสมุดโดยปักหมุดข้อไหนก็ได้'); },
    goalSkip: () => { Goals.skipFirst(sim); save(); book(); },
    neighbors: neighborsSheet, services: servicesSheet, jobs: () => jobsSheet('mailbox'), shut: () => { activeEvent = null; closet = null; adoptDraft = null; petShowDraft = null; sheet.close(); }, close: closeTray, closeTray, closeSheet: () => { activeEvent = null; closet = null; adoptDraft = null; petShowDraft = null; sheet.close(); },
    openPet: d => { petTab = 'status'; petCollarDraft = null; openPetSheet(d.id, { focus: true }); },
    petTab: d => { petTab = d.k === 'tricks' ? 'tricks' : 'status'; petCollarDraft = null; if (target?.pet) openPetSheet(target.pet, { focus: false }); },
    petCollarOpen: () => { const pet = sim.pet(target?.pet); if (!pet) return; petCollarDraft = pet.collar ?? 0; openPetSheet(pet.id, { focus: false }); },
    petCollarPick: d => { petCollarDraft = +d.i; if (target?.pet) openPetSheet(target.pet, { focus: false }); },
    petCollarCancel: () => { petCollarDraft = null; if (target?.pet) openPetSheet(target.pet, { focus: false }); },
    petCollarSave: () => { const pet = sim.pet(target?.pet); if (!pet || petCollarDraft === null) return; sim.setPetCollar(pet.id, petCollarDraft); petCollarDraft = null; foley.emit('pet.collar_equip'); save(); toast(`เปลี่ยนปลอกคอให้${pet.name}แล้ว`); openPetSheet(pet.id, { focus: false }); refresh(); },
    petRehomeAsk: d => {
      const pet = sim.pet(d.id); if (!pet) return;
      const rc = data.pets?.copy?.rehomeConfirm || {};
      const visitors = data.people?.visitors || [];
      const nb = visitors.length ? visitors[Math.floor(Math.random() * visitors.length)]?.name || 'เพื่อนบ้าน' : 'เพื่อนบ้าน';
      const body = (rc.body || '{petName} จะย้ายไปอยู่บ้าน{neighbor} และจะไม่กลับมาอีก').replace('{petName}', pet.name).replace('{neighbor}', nb);
      open(`<h2>${esc(rc.title || 'ยกน้องให้เพื่อนบ้านเลี้ยงต่อ?')}</h2><div class="danger-bar">${esc(body)}</div><div class="foot"><button data-act="closeSheet">${esc(rc.cancel || 'ยังก่อน')}</button><button class="danger" data-act="petRehomeDo" data-id="${esc(pet.id)}" data-nb="${esc(nb)}">${esc(rc.confirm || 'ยกให้เลย')}</button></div>`);
    },
    petRehomeDo: d => {
      const r = sim.rehomePet(d.id, d.nb); if (!r.ok) return toast(r.reason, true);
      sheet.close(); closeTray(); save(); toast(`ยก ${r.name} ให้บ้าน${r.neighbor}เลี้ยงต่อแล้ว`); refresh();
    },
    adoptShelter: () => {
      const maxPets = data.pets?.maxPets ?? 2;
      if ((sim.s.pets || []).length >= maxPets) return toast(data.pets?.copy?.adoptFull || 'บ้านนี้มีสัตว์เลี้ยงครบ 2 ตัวแล้ว', true);
      if (sim.s.money < 300) return toast('เงินไม่พอ (ค่าธรรมเนียมศูนย์รับเลี้ยง 300\u00A0บ.)', true);
      const names = data.pets?.names || ['ข้าวต้ม', 'ถุงทอง', 'มะลิ'];
      const used = new Set((sim.s.pets || []).map(p => p.name));
      const pick = names.find(n => !used.has(n)) || names[0];
      adoptDraft = { mode: 'shelter', fee: 300, species: 'dog', breed: 'thai_ridgeback', coat: 0, collar: 0, name: pick };
      renderAdoptModal();
    },
    cAddPet: () => {
      draft.pets ??= [];
      const maxPets = data.pets?.maxPets ?? 2;
      if (draft.pets.length >= maxPets) return toast('เพิ่มสัตว์เลี้ยงได้สูงสุด 2 ตัว', true);
      const names = data.pets?.names || ['ข้าวต้ม', 'ถุงทอง', 'มะลิ'];
      const used = new Set(draft.pets.map(p => p.name));
      const pick = names.find(n => !used.has(n)) || names[0];
      adoptDraft = { mode: 'creator', fee: 0, species: 'dog', breed: 'thai_ridgeback', coat: 0, collar: 0, name: pick };
      renderAdoptModal();
    },
    cDelPet: d => { if (!draft?.pets) return; draft.pets.splice(+d.i, 1); creator(); },
    adoptBackCreator: () => { adoptDraft = null; creator(); },
    petTrophyLock: () => toast('ปลดล็อกเมื่อคว้าถ้วยงานประกวดสัตว์เลี้ยงวันอาทิตย์'),
    petAct: d => {
      if (d.k === 'train') { petTab = 'tricks'; openPetSheet(d.id, { focus: false }); return; }
      const r = sim.interactPet(sel, d.id, d.k, { paused: speed === 0 });
      if (!r.ok) return toast(r.reason, true);
      events(); save(); toast(r.msg); openPetSheet(d.id, { focus: false }); refresh();
    },
    petTrain: d => {
      const r = sim.interactPet(sel, d.id, 'train', { trickId: d.k, paused: speed === 0 });
      if (!r.ok) return toast(r.reason, true);
      events(); save(); toast(r.msg); openPetSheet(d.id, { focus: false }); refresh();
    },
    strayAct: d => {
      const r = sim.interactStray(sel, d.k, { paused: speed === 0 });
      if (!r.ok) return toast(r.reason, true);
      events(); save(); toast(r.msg); refresh();
    },
    petShowOpen: d => {
      const showSim = communitySession ? communitySession.homeSim : sim;
      const st = showSim.isPetShowOpen();
      const firstId = d?.id && st.eligiblePets.some(p => p.id === d.id) ? d.id : st.eligiblePets[0]?.id || null;
      petShowDraft = { petId: firstId, tierId: 'rookie', result: null };
      renderPetShowModal();
    },
    goParkContest: () => {
      if (communitySession) return;
      const cands = travelCandidates(sim);
      const firstAdult = cands.people.find(p => p.allowed && p.age !== 'child');
      if (!firstAdult) return toast('ต้องมีผู้ใหญ่ที่อยู่บ้านอย่างน้อย 1 คนเพื่อพาไปลานประกวดนะ', true);
      const petIds = cands.pets.slice(0, 2).map(p => p.id);
      if (build) { build = null; scene.build(false); }
      closeTray();
      const r = createCommunitySession(sim, 'paw_park', [firstAdult.id], petIds, { forceSundayStage: true });
      if (!r.ok) return toast(r.reason, true);
      sheet.close();
      communitySession = r.session;
      sim = communitySession.sim;
      sel = 0; speed = 1; alertsOpen = false; lastCash = Math.round(sim.s.money); clearCashDelta();
      reloadSceneWithCurtain(sim, 'กำลังเดินทางไปลานประกวดสวนสาธารณะอุ้งเท้า...'); scene.home(); scene.select(0);
      foley.emit('community.park_enter');
      save(); syncAudioTime(); syncMusic(); refresh();
      toast('มาถึงลานประกวดวันอาทิตย์แล้ว! แตะเวทีหรือปุ่มด้านบนเพื่อส่งน้องขึ้นประกวดได้เลย');
    },
    petShowPet: d => { if (!petShowDraft) return; petShowDraft.petId = d.id; renderPetShowModal(); },
    petShowTier: d => { if (!petShowDraft) return; petShowDraft.tierId = d.k; renderPetShowModal(); },
    petShowEnter: () => {
      if (!petShowDraft) return;
      const r = communitySession
        ? enterCommunityPetContest(communitySession, petShowDraft.petId, petShowDraft.tierId)
        : sim.enterPetContest(petShowDraft.petId, petShowDraft.tierId);
      if (!r.ok) return toast(r.reason, true);
      petShowDraft = { ...petShowDraft, result: r };
      if (communitySession?.lotId === 'paw_park') {
        foley.emit(r.won ? 'pet.show_win' : 'pet.show_applause');
        scene.burst(6.5, 5, 38);
        setTimeout(() => scene.burst(5.4, 5.2, 24), 160);
        setTimeout(() => scene.burst(7.6, 5.2, 24), 320);
        for (const ch of r.cheerBubbles || []) scene.say(ch.id, ch.text, '#b56c24');
      }
      events(); save(); renderPetShowModal();
      if (target?.pet) openPetSheet(target.pet, { focus: false });
      refresh();
    },
    adoptOpen: () => {
      const maxPets = data.pets?.maxPets ?? 2;
      if ((sim.s.pets || []).length >= maxPets) return toast(data.pets?.copy?.adoptFull || 'บ้านนี้มีสัตว์เลี้ยงครบ 2 ตัวแล้ว', true);
      const names = data.pets?.names || ['ข้าวต้ม', 'ถุงทอง', 'มะลิ'];
      const used = new Set((sim.s.pets || []).map(p => p.name));
      const pick = names.find(n => !used.has(n)) || names[0];
      adoptDraft = { mode: 'shelter', fee: 300, species: 'dog', breed: 'thai_ridgeback', coat: 0, collar: 0, name: pick };
      renderAdoptModal();
    },
    adoptSpecies: d => {
      if (!adoptDraft) return;
      adoptDraft.species = d.k === 'cat' ? 'cat' : 'dog';
      const first = (data.pets?.breeds || []).find(b => b.species === adoptDraft.species);
      if (first) adoptDraft.breed = first.id;
      const inp = sheet.querySelector('#adoptPetName'); if (inp) adoptDraft.name = inp.value;
      renderAdoptModal();
    },
    adoptBreed: d => { if (!adoptDraft) return; adoptDraft.breed = d.k; const inp = sheet.querySelector('#adoptPetName'); if (inp) adoptDraft.name = inp.value; renderAdoptModal(); },
    adoptCoat: d => { if (!adoptDraft) return; adoptDraft.coat = +d.i; const inp = sheet.querySelector('#adoptPetName'); if (inp) adoptDraft.name = inp.value; renderAdoptModal(); },
    adoptCollar: d => { if (!adoptDraft) return; adoptDraft.collar = +d.i; const inp = sheet.querySelector('#adoptPetName'); if (inp) adoptDraft.name = inp.value; renderAdoptModal(); },
    adoptRandName: () => {
      if (!adoptDraft) return;
      const names = data.pets?.names || ['ข้าวต้ม', 'ถุงทอง', 'มะลิ'];
      adoptDraft.name = names[Math.floor(Math.random() * names.length)];
      renderAdoptModal();
    },
    adoptConfirm: () => {
      if (!adoptDraft) return;
      const inp = sheet.querySelector('#adoptPetName');
      const name = (inp ? inp.value : adoptDraft.name).trim();
      if (adoptDraft.mode === 'creator') {
        draft.pets ??= [];
        draft.pets.push({ species: adoptDraft.species, breed: adoptDraft.breed, coat: adoptDraft.coat, collar: adoptDraft.collar, name: name || adoptDraft.name });
        adoptDraft = null;
        return creator();
      }
      const r = sim.adoptPet({ ...adoptDraft, name, fee: adoptDraft.fee ?? 300 });
      if (!r.ok) return toast(r.reason, true);
      adoptDraft = null; sheet.close(); events(); save(); toast(`รับเลี้ยง ${r.pet.name} เข้าบ้านแล้ว!`);
      if (build) buildTray();
      refresh();
    },
    coachAgain: () => { sheet.close(); if (build) endBuild(); closeTray(); coach.replay(); }, basicsGo: () => { sheet.close(); endBuild(); },
    mailboxJobs: () => {
      const p = sim.person(sel);
      if (!p || p.age === 'child') return toast('สำหรับผู้ใหญ่เท่านั้น (วัยเด็กไปโรงเรียนทุกวันธรรมดา)', true);
      if (p.away) return toast('ออกไปทำงานอยู่ ค่อยดูหลังกลับบ้านนะ', true);
      foley.emit('job.newspaper'); closeTray(); jobsSheet('mailbox');
    },
    mailboxPayBill: () => {
      const r = sim.payBills(); if (!r.ok) return toast(r.reason, true);
      events(); save(); scene.syncNow(); closeTray(); refresh();
    },
    quitJobAsk: () => {
      const p = sim.person(sel);
      if (!p?.job) return toast('ยังไม่มีงานให้ลาออก', true);
      if (p.away) return toast('ออกไปทำงานอยู่ กลับบ้านก่อนค่อยลาออกนะ', true);
      open(`<h2>ลาออกจากงานจริงไหม?</h2><p>${esc(p.name)} จะออกจากตำแหน่ง <b>${esc(sim.jobTitle(p))}</b> (ขั้น ${p.job.level}) ระดับงานและผลงานในสายนี้จะเริ่มใหม่ที่ขั้น 1 หากกลับมาสมัครอีกครั้ง</p><div class="foot"><button data-act="shut">ทำต่อก่อน</button><button class="danger-solid" data-act="quitJobYes">ยืนยันลาออก</button></div>`);
    },
    quitJobYes: () => {
      const r = sim.quitJob(sel); if (!r.ok) return toast(r.reason, true);
      sheet.close(); events(); save(); scene.syncNow(); if (!tray.hidden && target?.me) profile(); refresh();
    },
    toggleSrv: d => { const r = sim.toggleService(d.k); if (!r.ok) return toast(r.reason, true); events(); save(); servicesSheet(); },
    callTech: () => { const r = sim.callRepairman(); if (!r.ok) return toast(r.reason, true); sheet.close(); events(); save(); },
    callFire: () => emergency('fire'), callPolice: () => emergency('police'),
    orderPizza: () => { const r = sim.orderPizza(); if (!r.ok) return toast(r.reason, true); sheet.close(); events(); save(); },
    throwParty: () => { const r = sim.throwParty(); if (!r.ok) return toast(r.reason, true); sheet.close(); events(); save(); },
    classicJobs: () => { sim.setClassicJobMarket(!sim.s.classicJobMarket); save(); if (sheet.querySelector('[data-act="pickJob"]')) jobsSheet(); else settings(); },
    mute: () => { audio.setMuted(!audio.isMuted()); settings(); },
    level: d => { audio.setLevel(d.k, d.v); settings(); },
    snapPhoto: () => { capturePhoto(false); },
    album: () => { page = 'album'; book(); },
    albumSnap: () => {
      sheet.close();
      requestAnimationFrame(() => requestAnimationFrame(() => capturePhoto(true)));
    },
    albumOpen: async d => {
      const list = albumCache.length ? albumCache : await album.list(albumKey());
      albumCache = list;
      const photo = list.find(x => x.id === d.id);
      if (!photo) return book();
      open(`<div class="alb-page">${albumDetailHtml(photo)}</div>`);
    },
    albumBack: () => { page = 'album'; book(); },
    albumSaveCap: async d => {
      const val = sheet.querySelector('#albCaption')?.value ?? '';
      const r = await album.setCaption(albumKey(), d.id, val);
      if (!r.ok) return toast('บันทึกแคปชันไม่สำเร็จ', true);
      albumCache = await album.list(albumKey());
      toast('บันทึกแคปชันแล้ว');
      page = 'album'; book();
    },
    albumDownload: d => {
      const photo = albumCache.find(x => x.id === d.id);
      if (!photo?.dataUrl) return;
      const a = document.createElement('a');
      a.href = photo.dataUrl;
      a.download = `life-time-day${photo.day}.jpg`;
      document.body.appendChild(a); a.click(); a.remove();
      toast('ดาวน์โหลดรูปภาพแล้ว');
    },
    albumDelete: async d => {
      await album.remove(d.id);
      albumCache = await album.list(albumKey());
      toast('ลบรูปออกจากอัลบั้มแล้ว');
      page = 'album'; book();
    },
    tone: d => { const r = sim.setWorkTone(sel, d.k); if (r.ok) { const t = data.balance.work.tones[d.k]; toast(`${t.name}: ${t.hint}`); save(); if (!tray.hidden && target?.me) profile(); } },
    sick: () => { const r = sim.callSick(sel); if (!r.ok) return toast(r.reason, true); events(); save(); profile(); },
    hopYes: () => { const r = sim.answerHop(sel, true); if (!r.ok) return toast(r.reason, true); events(); save(); profile(); },
    hopNo: () => { const r = sim.answerHop(sel, false); if (!r.ok) return toast(r.reason, true); toast('ตอบไปแล้วว่าขออยู่สายเดิม'); save(); profile(); },
    pickJob: d => { const r = sim.changeJob(sel, d.k, jobSource === 'computer' ? 'computer' : 'newspaper'); if (!r.ok) return toast(r.reason, true); sheet.close(); events(); save(); scene.syncNow(); if (!tray.hidden && target?.me) profile(); refresh(); },
    invite: d => { const r = sim.inviteVisitor(d.id); if (!r.ok) return toast(r.reason, true); sheet.close(); events(); save(); },
    answerCall: () => { const r = answerCall(sim, sel); if (!r.ok) toast(r.reason, true); events(); save(); refresh(); },
    sorry: d => { const r = sendApology(sim, d.id); if (!r.ok) return toast(r.reason, true); events(); save(); neighborsSheet(); },
    greetGuest: d => {
      const near = [sim.person(sel), ...sim.s.people].find(x => x && !x.away && !x.inCrisis && x.age !== 'child'); if (!near) return toast('ไม่มีผู้ใหญ่อยู่บ้านออกไปรับ', true);
      const r = sim.order(near.id, d.k, { person: d.id }); if (!r.ok) return toast(r.reason, true);
      if (r.note) toast(r.note); events(); save(); refresh();
    },
    payBill: () => { const r = sim.payBills(); if (!r.ok) return toast(r.reason, true); events(); save(); scene.syncNow(); if (!tray.hidden && target?.mailbox) mailboxTray(); },
    goWork: d => { const r = sim.order(+d.i, 'work'); if (!r.ok) return toast(r.reason, true); events(); },
    goSchool: d => { const r = sim.order(+d.i, 'school'); if (!r.ok) return toast(r.reason, true); events(); },
    oldAge: () => { sim.setOldAge(!sim.s.oldAge); save(); settings(); },
    cozyMode: () => { sim.setCozyMode(!sim.s.cozyMode); save(); settings(); },
    preset: d => { sim.applyPreset(d.k); save(); settings(); },
    dismissClown: () => { const r = sim.dismissClown(); if (!r.ok) return toast(r.reason, true); events(); save(); },
    pleadGrim: () => {
      const grim = sim.s.npcs.find(n => n.role === 'grim' && !n.leaving);
      const helper = sim.s.people.find(x => !x.away && !x.inCrisis && x.id === sel) || sim.s.people.find(x => !x.away && !x.inCrisis && x.id !== grim?.targetPid);
      if (!helper) return toast('ไม่มีสมาชิกที่อยู่บ้านช่วยขอร้องได้', true);
      const r = sim.pleadGrim(helper.id);
      if (!r.ok) return toast(r.reason, true);
      events(); save();
    },
    choose: d => {
      if (!activeEvent) return;
      const { ev, pid, petId, petName } = activeEvent, c = ev.choices[+d.i];
      if (!c) return;
      const eff = petId ? { ...c.effects, petId } : c.effects;
      const r = sim.applyEffect(eff, pid);
      if (!r.ok) return toast(r.reason, true);
      activeEvent = null; sheet.close();
      if (c.juice?.sfx) foley.emit(c.juice.sfx);
      toast(fill(r.failed ? (c.failResult || 'ไม่เป็นอย่างที่หวังแฮะ') : c.result, { name: sim.person(pid)?.name || '', petName: petName || 'น้อง' }));
      events(); save();
    },
    who: d => { const i = +d.i, p = sim.person(i); if (i === sel && tray.hidden) { profTab = 'now'; profile(); } else { sel = i; if (p && !p.away && (p.fl || 0) !== scene.floor()) { scene.floor(p.fl || 0); audio.setViewFloor?.(p.fl || 0); camBar(); } scene.select(i); scene.focus(i); closeTray(); } },
    cancel: d => {
      const now = performance.now(); if (now - cancelAt < 300) return; // a double tap must not hit the task that slides in
      cancelAt = now; if (!sim.cancelTask(sel, +d.id)) toast('งานนี้จบไปแล้ว');
    }, do: d => { const t = target; closeTray(); if (data.actions[d.id]?.wardrobe) return openWardrobe(sel); if (data.actions[d.id]?.mirror) return openMirror(sel); if (data.actions[d.id]?.jobBoard) return jobsSheet('computer'); if (data.actions[d.id]?.groupJoin && t?.obj !== undefined) { const r = sim.inviteToObject(sel, t.obj); if (!r.ok) return toast(r.reason, true); toast(`ชวน ${r.guestName} มาร่วมวงแล้ว!`); events(); save(); return; } give(d.id, t); },
    wardrobe: () => openWardrobe(sel),
    wSlot: d => {
      for (const k of OUTFIT_KEYS) closet.outfits[closet.slot][k] = closet.look[k];
      if (closet.slot === 'swim') {
        const sw = Number.isInteger(closet.look.swimStyle) ? closet.look.swimStyle : (closet.look.partySwim ? 1 : 0);
        closet.outfits.swim.swimStyle = sw;
        closet.outfits.swim.partySwim = sw === 1;
      }
      closet.slot = d.id;
      Object.assign(closet.look, closet.outfits[d.id]);
      if (d.id === 'swim') {
        const sw = Number.isInteger(closet.outfits.swim?.swimStyle) ? closet.outfits.swim.swimStyle : (closet.outfits.swim?.partySwim ? 1 : 0);
        closet.look.swimStyle = sw;
        closet.look.partySwim = sw === 1;
      } else {
        closet.look.partySwim = false;
      }
      if (sheet.querySelector('.page')) sheet.querySelector('.page').scrollTop = 0;
      renderWardrobe();
    },
    wSwimStyle: d => {
      const i = +d.v;
      closet.look.swimStyle = i;
      closet.look.partySwim = i === 1;
      closet.outfits.swim.swimStyle = i;
      closet.outfits.swim.partySwim = i === 1;
      syncWardrobeInPlace(false);
    },
    wSwimStep: d => {
      const list = labelsOf('swimStyle').map((_, i) => i);
      const cur = Number.isInteger(closet.look.swimStyle) ? closet.look.swimStyle : (closet.look.partySwim ? 1 : 0);
      const next = stepIdx(list, cur, +d.d);
      closet.look.swimStyle = next;
      closet.look.partySwim = next === 1;
      closet.outfits.swim.swimStyle = next;
      closet.outfits.swim.partySwim = next === 1;
      syncWardrobeInPlace(true);
    },
    wTab: d => { closet.tab = d.id; closet.cat = 'all'; if (sheet.querySelector('.page')) sheet.querySelector('.page').scrollTop = 0; renderWardrobe(); },
    wCat: d => { closet.cat = d.id; if (sheet.querySelector('.page')) sheet.querySelector('.page').scrollTop = 0; renderWardrobe(); },
    wExpand: () => { closet.expand = !closet.expand; if (!closet.expand && sheet.querySelector('.page')) sheet.querySelector('.page').scrollTop = 0; renderWardrobe(); },
    wFlip: () => { closet.back = !closet.back; syncWardrobeInPlace(false); },
    wColor: d => { closet.look[d.k] = +d.i; syncWardrobeInPlace(false); },
    wPick: d => {
      closet.look[d.k] = +d.i;
      syncWardrobeInPlace(false);
    },
    wStep: d => {
      const k = d.k, allIdx = labelsOf(k).map((_, i) => i), visIdx = filterIdx(k, closet.cat, allIdx);
      closet.look[k] = stepIdx(visIdx, closet.look[k], +d.d);
      syncWardrobeInPlace(true);
    },
    wCombo: d => {
      const cb = (data.people.wardrobe?.showcaseCombos || [])[+d.i];
      if (!cb) return;
      for (const [k, i] of Object.entries(cb.look || {})) closet.look[k] = i;
      const st = closetStatusMeta(closet);
      toast(st.bill.locked.length ? `ลองลุค "${cb.name}" แล้ว (มีชิ้นรางวัลที่ยังไม่ปลดล็อก)` : st.bill.cost > 0 ? `ลองลุค "${cb.name}" แล้ว (กดบันทึกเพื่อซื้อเพิ่ม ${baht(st.bill.cost)} บ.)` : `ลองลุค "${cb.name}" แล้ว`);
      syncWardrobeInPlace(false);
    },
    wDice: () => {
      if (closet.slot === 'swim') {
        const swOwned = data.people.looks.swimStyle.map((_, i) => i).filter(i => sim.ownsCloth('swimStyle', i));
        const sw = swOwned[Math.floor(Math.random() * swOwned.length)] ?? 0;
        closet.look.swimStyle = sw; closet.look.partySwim = sw === 1;
        closet.outfits.swim.swimStyle = sw; closet.outfits.swim.partySwim = sw === 1;
        for (const k of ['topColor', 'bottomColor']) closet.look[k] = Math.floor(Math.random() * data.people.looks[k].length);
        return syncWardrobeInPlace(true);
      }
      for (const k of OUTFIT_KEYS) {
        const owned = data.people.looks[k].map((_, i) => i).filter(i => sim.ownsCloth(k, i));
        closet.look[k] = owned[Math.floor(Math.random() * owned.length)];
      }
      syncWardrobeInPlace(true);
    },
    wSave: () => {
      const p = sim.person(closet.pid), isMirror = closet.mode === 'mirror';
      const r = sim.commitWardrobe(closet.pid, closet.look, closet.outfits, closet.slot, isMirror);
      if (!r.ok) return toast(r.reason, true);
      sheet.close(); closet = null;
      if (r.cost > 0) foley.emit('money.in');
      foley.emit('wardrobe.change');
      scene.burst(p.x + .5, p.y + .5, 14);
      events(); save();
      toast(r.cost > 0
        ? `ซื้อชุดเพิ่ม -${baht(r.cost)} บ. และ${isMirror ? `เปลี่ยนลุคให้${p.name}` : `เปลี่ยนชุดให้${p.name}`}แล้ว`
        : (isMirror ? `เปลี่ยนลุคให้${p.name}แล้ว` : `เปลี่ยนชุดให้${p.name}แล้ว`));
    },
    openLegacy: () => open(legacy(Goals.legacyStats(sim, sim.s.people.length === 0))),
    legacyNew: () => { sheet.close(); act.new(); },
    quickGuide,
    reloadApp: () => { save(); location.reload(); },
    exportSave: d => {
      try {
        const slot = d.slot === undefined ? cur : +d.slot, x = playing && slot === cur ? { data: sim.s } : slots.peek(slot);
        const bundle = x.data ? town.exportBundle(slot, x.data) : null;
        const blob = new Blob([x.data ? exportSaveData(x.data, APP_VERSION, bundle) : slots.raw(slot)], { type: 'application/json' });
        const url = URL.createObjectURL(blob), a = document.createElement('a');
        a.href = url; a.download = x.data ? `life-time-${String(x.data.familyName).replace(/[^\p{L}\p{M}\p{N}-]+/gu, '-')}-day${x.data.day}.json` : `life-time-slot${slot + 1}.json`;
        document.body.append(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        toast(x.data ? `ดาวน์โหลดไฟล์เซฟ (วันที่ ${x.data.day}) แล้ว` : 'ดาวน์โหลดไฟล์เซฟแล้ว');
      } catch { toast('ไม่สามารถดาวน์โหลดไฟล์เซฟได้', true); }
    },
    importSave: () => { if (slots.free() < 0) return families(FULL); saveFile.value = ''; saveFile.click(); },
    importYes: () => { // always into an empty slot, never over a house
      const imp = pendingImport, state = imp?.state, slot = slots.free(); pendingImport = null;
      if (!state) return families();
      if (slot < 0) return families(FULL);
      const cleanState = new Sim(data, state).s;
      if (slots.save(slot, toSave(cleanState)) !== true) return families({ bad: true, text: 'เครื่องนี้ไม่มีที่ว่างพอเก็บเซฟ ยังไม่ได้นำเข้า' });
      if (imp?.town) town.importBundle(slot, cleanState, imp.town, toSave);
      cloud.touch(); cloud.onChange();
      if (!playing) title();
      families({ text: `นำเข้าครอบครัว${esc(state.familyName)}${imp?.town?.families?.length > 1 ? ` (ย่าน ${imp.town.families.length} บ้าน)` : ''}แล้ว แตะการ์ดเพื่อเริ่มเล่น` });
    },
    families: () => families(),
    cloud: cloudSheet, cloudBack: () => { setTab = 'save'; settings(); },
    playSlot: d => {
      const slot = +d.slot; if (playing && slot === cur) return sheet.close();
      safely(() => { const state = slots.load(slot); if (state) start(slot, state); else families({ bad: true, text: 'เปิดเซฟนี้ไม่ได้ ข้อมูลอาจถูกลบหรือเสียหาย' }); });
    },
    slotMenu: d => { const x = slots.peek(+d.slot); if (x.state === 'empty') return families(); const m = slotMenuHtml(x); open(`${head(m.name)}${m.body}`); },
    goHome: () => safely(leave),
    leaveYes: () => { const go = leaveTo; leaveTo = null; go?.(); },
    saveHelp: () => open(`${head('บันทึกเกมไม่ได้')}<p>พื้นที่เก็บข้อมูลของเบราว์เซอร์อาจเต็ม หรือเปิดเกมในโหมดส่วนตัว ดาวน์โหลดไฟล์สำรองไว้ก่อน แล้วนำเข้ากลับทีหลังได้</p><div class="sv-acts"><button data-act="exportSave">ดาวน์โหลดไฟล์สำรอง</button><button data-act="saveAgain">ลองบันทึกอีกครั้ง</button></div>`),
    saveAgain: () => { if (save()) { sheet.close(); toast('บันทึกได้แล้ว'); } else if (playing) toast('ยังบันทึกไม่ได้', true); },
    build: () => { if (communitySession) return toast('แต่งบ้านได้เฉพาะตอนอยู่บ้านนะ', true); startBuild(); }, endBuild: leaveBuild, surfaces: () => surfacesSheet(), surfRoom: d => surfacesSheet(d.id), buyStyle: d => { const r = sim.buyRoomStyle(d.r, d.k, d.id); if (!r.ok) return toast(r.reason, true); events(); save(); surfacesSheet(d.r); if (build) buildTray(); }, doors: doorsSheet, dropDoor: () => { build.door = null; buildTray(); },
    mapTown: d => {
      mapTown = d.k === 'paw' ? 'paw' : 'paper';
      const hSim = communitySession ? communitySession.homeSim : sim;
      const townLots = (data.home.neighborhood || []).filter(l => (l.town || 'paper') === mapTown);
      const curId = hSim.s.lotId || 'lot_starter';
      const visitTown = communitySession?.isNpcVisit ? ((data.home.neighborhood || []).find(l => l.id === communitySession.npcLotId)?.town || 'paper') : null;
      if (communitySession?.isNpcVisit && visitTown === mapTown) mapSel = communitySession.npcLotId;
      else if (communitySession && !communitySession.isNpcVisit && mapTown === 'paw') mapSel = communitySession.lotId;
      else mapSel = townLots.some(l => l.id === curId) ? curId : (townLots[0]?.id || 'pet_shop');
      neighborhoodSheet(false);
    },
    mPickComm: d => { mapSel = d.id; neighborhoodSheet(true); },
    openCommunityTab: () => {
      const visitLotId = tripDraft?.visitLotId || (communitySession?.isNpcVisit ? communitySession.npcLotId : null);
      if (visitLotId) {
        mapTown = (data.home.neighborhood || []).find(l => l.id === visitLotId)?.town || 'paper';
        mapSel = visitLotId;
      } else {
        mapTown = 'paw';
        mapSel = tripDraft?.lotId || communitySession?.lotId || 'pet_shop';
      }
      neighborhoodSheet(false);
    },
    commTripOpen: d => {
      const hSim = communitySession ? communitySession.homeSim : sim;
      const cands = travelCandidates(hSim);
      const firstAdult = cands.people.find(p => p.allowed && p.age !== 'child');
      tripDraft = {
        lotId: d.id || 'pet_shop',
        visitLotId: null,
        visitTitle: '',
        pickedPeople: firstAdult ? [firstAdult.id] : [],
        pickedPets: cands.pets.map(p => p.id),
      };
      renderTripModal();
    },
    npcVisitOpen: d => {
      const hSim = communitySession ? communitySession.homeSim : sim;
      const occ = hSim.lotOccupants(d.id);
      if (!occ) return toast('บ้านหลังนี้ไม่มีครอบครัวเพื่อนบ้านอาศัยอยู่', true);
      const cands = travelCandidates(hSim);
      const firstAdult = cands.people.find(p => p.allowed && p.age !== 'child');
      tripDraft = {
        lotId: null,
        visitLotId: d.id,
        visitTitle: occ.family.name,
        pickedPeople: firstAdult ? [firstAdult.id] : [],
        pickedPets: [],
      };
      renderTripModal();
    },
    tripTogglePerson: d => {
      if (!tripDraft) return;
      const id = +d.i;
      const idx = tripDraft.pickedPeople.indexOf(id);
      if (idx >= 0) tripDraft.pickedPeople.splice(idx, 1);
      else tripDraft.pickedPeople.push(id);
      renderTripModal();
    },
    tripTogglePet: d => {
      if (!tripDraft) return;
      const idx = tripDraft.pickedPets.indexOf(d.id);
      if (idx >= 0) tripDraft.pickedPets.splice(idx, 1);
      else if (tripDraft.pickedPets.length < 2) tripDraft.pickedPets.push(d.id);
      renderTripModal();
    },
    tripConfirm: () => {
      if (!tripDraft || communitySession) return;
      if (build) { build = null; scene.build(false); }
      closeTray();
      const r = tripDraft.visitLotId
        ? createNpcVisitSession(sim, tripDraft.visitLotId, tripDraft.pickedPeople, tripDraft.pickedPets)
        : createCommunitySession(sim, tripDraft.lotId, tripDraft.pickedPeople, tripDraft.pickedPets);
      if (!r.ok) return toast(r.reason, true);
      sheet.close();
      communitySession = r.session;
      sim = communitySession.sim;
      tripDraft = null;
      sel = 0; speed = 1; alertsOpen = false; lastCash = Math.round(sim.s.money); clearCashDelta();
      reloadSceneWithCurtain(sim, `กำลังเดินทางไป${communitySession.lotDef.name}...`); scene.home(); scene.select(0);
      foley.emit(communitySession.isNpcVisit ? 'community.shop_enter' : communitySession.lotId === 'paw_plaza' ? 'community.plaza_enter' : communitySession.lotId === 'paw_park' ? 'community.park_enter' : 'community.shop_enter');
      save(); syncAudioTime(); syncMusic(); refresh();
      toast(communitySession.isNpcVisit
        ? `มาเที่ยว${communitySession.lotDef.name}แล้ว! แตะเจ้าบ้านเพื่อพูดคุยได้เลย`
        : communitySession.lotId === 'paw_plaza'
          ? (data.community?.toasts?.arrivedPlaza?.text || 'มาถึงลานตลาดนัดอุ้งเท้าแล้ว!')
          : communitySession.lotId === 'paw_park'
            ? (data.community?.toasts?.arrivedPark?.text || 'มาถึงสวนสาธารณะอุ้งเท้าแล้ว! ฝึกทริกที่นี่ไวขึ้น +25%')
            : (data.community?.toasts?.arrived?.text || `มาถึง${communitySession.lotDef.name}แล้ว!`));
    },
    commReturnHome: () => returnFromCommunity(),
    plazaBuskGo: d => {
      if (!communitySession) return;
      const r = performPlazaBusking(communitySession, sel, d.id, { paused: speed === 0 });
      if (!r.ok) return toast(r.reason, true);
      sheet.close();
      scene.syncNow();
      scene.burst(6.5, 6.2, 16);
      const cheers = r.cheerBubbles || [];
      const firstWave = cheers.length >= 4 ? [cheers[0], cheers[3]] : cheers.slice(0, 2);
      const secondWave = cheers.length >= 5 ? [cheers[4]] : cheers.slice(2, 3);
      for (const cb of firstWave) scene.say(cb.id, cb.text, '#d97c4a');
      if (secondWave.length) {
        const snapLot = communitySession?.lotId;
        setTimeout(() => {
          if (communitySession?.lotId !== snapLot) return;
          for (const cb of secondWave) scene.say(cb.id, cb.text, '#d97c4a');
        }, 1100);
      }
      foley.emit('community.busk_tip');
      save(); refresh();
      toast(r.msg);
    },
    plazaFoodBuy: d => {
      if (!communitySession) return;
      const r = buyPlazaFood(communitySession, sel, d.id);
      if (!r.ok) return toast(r.reason, true);
      sheet.close();
      scene.syncNow();
      foley.emit('done.snack');
      save(); refresh();
      toast(r.msg);
    },
    plazaLuckyDraw: () => {
      if (!communitySession) return;
      const r = playLuckyBooth(communitySession, sel);
      if (!r.ok) return toast(r.reason, true);
      foley.emit('community.lucky_draw');
      save(); refresh();
      renderLuckyModal(r.reward);
      toast(r.msg);
    },
    plazaPhotoSnap: () => {
      if (!communitySession) return;
      const r = stagePlazaPhoto(communitySession);
      if (!r.ok) return toast(r.reason, true);
      sheet.close();
      scene.syncNow();
      requestAnimationFrame(() => requestAnimationFrame(() => capturePhoto(true, { caption: r.caption, lotName: r.lotName })));
    },
    openShopCounter: () => { if (!communitySession) return; shopDraft = { previewPetId: null, tryCollarId: null }; renderShopCounterModal(); },
    shopPreviewPet: d => { if (!shopDraft) return; shopDraft.previewPetId = d.id; renderShopCounterModal(); },
    shopTryCollar: d => { if (!shopDraft) return; const cid = +d.i; shopDraft.tryCollarId = shopDraft.tryCollarId === cid ? null : cid; renderShopCounterModal(); },
    shopBuy: d => {
      if (!communitySession) return;
      const r = buyCommunityItem(communitySession, d.id);
      if (!r.ok) return toast(r.reason, true);
      foley.emit('money.in');
      save(); renderShopCounterModal(); refresh();
      toast(r.msg);
    },
    shopEquipCollar: d => {
      if (!communitySession) return;
      const cid = +d.i;
      const r = sim.setPetCollar(d.id, cid);
      if (!r.ok) {
        const rh = communitySession.homeSim.setPetCollar(d.id, cid);
        if (!rh.ok) return toast(rh.reason, true);
      }
      foley.emit('pet.collar_equip');
      save(); renderShopCounterModal(); refresh();
      toast('เปลี่ยนปลอกคอให้น้องเรียบร้อย!');
    },
    kennelPet: d => {
      if (!communitySession) return;
      const r = petKennelAnimal(communitySession, d.id, sel, { paused: speed === 0 });
      if (!r.ok) return toast(r.reason, true);
      foley.emit(r.pet.species === 'cat' ? 'pet.purr' : 'pet.bark');
      save(); openKennelSheet(d.id); refresh();
      toast(r.msg);
    },
    kennelAdopt: d => {
      if (!communitySession) return;
      const r = adoptKennelPet(communitySession, d.id, 300);
      if (!r.ok) return toast(r.reason, true);
      foley.emit('pet.adopt');
      closeTray();
      save(); refresh();
      toast(r.msg);
    },
    setDoor: d => { const r = sim.setDoorKind(d.id, d.k); if (!r.ok) return toast(r.reason, true); toast(`เปลี่ยนเป็น${DOOR_LABELS[d.k]}แล้ว`); save(); if (sheet.open) doorsSheet(); else if (build) buildTray(); },
    fixDoor, bMode: d => { build.back = null; build.mode = d.k; dropPlan(); setGhost(null); buildTray(); },
    bTab: d => { build.back = null; build.tab = d.k; dropPlan(); if (d.k === 'wall' && !['wall', 'room', 'demolish', 'railing', 'rm_railing'].includes(build.tool)) build.tool = 'wall'; if (d.k === 'open' && !['door', 'archway', 'window', 'clear_open'].includes(build.tool)) build.tool = 'door'; if (d.k === 'pool' && !['dig_pool', 'fill_pool'].includes(build.tool)) build.tool = 'dig_pool'; buildTray(); },
    map: () => {
      const hSim = communitySession ? communitySession.homeSim : sim;
      if (communitySession?.isNpcVisit) {
        mapTown = (data.home.neighborhood || []).find(l => l.id === communitySession.npcLotId)?.town || 'paper';
        mapSel = communitySession.npcLotId;
      } else if (communitySession) {
        mapTown = 'paw';
        mapSel = communitySession.lotId;
      } else {
        mapTown = hSim.lotSpec().town || 'paper';
        mapSel = hSim.s.lotId || 'lot_starter';
      }
      neighborhoodSheet(false);
    },
    mPickLot: d => { mapSel = d.id; neighborhoodSheet(true); },
    mapInvite: d => {
      const occ = sim.lotOccupants(d.id);
      if (!occ?.members?.length) return toast('ไม่มีสมาชิกอยู่ในบ้านนี้แล้ว', true);
      const guest = occ.members[0];
      const r = sim.inviteVisitor(guest.id);
      if (!r.ok) return toast(r.reason, true);
      sheet.close();
      if (build) endBuild();
      if (speed === 0) speed = 1;
      events(); save(); refresh();
      toast(`ชวน ${guest.name} (${occ.family.name}) มาเยี่ยมบ้านแล้ว!`);
    },
    evictNpc: d => {
      const r = sim.evictNpcLot(d.id);
      if (!r.ok) return toast(r.reason, true);
      foley.emit('object.sold');
      save(); neighborhoodSheet();
      toast(`ย้าย ${r.familyName} ไปกล่องครอบครัวแล้ว! บ้านหลังนี้เปิดขายแล้ว`);
    },
    moveLot: d => {
      const target = (data.home.neighborhood || []).find(l => l.id === d.id);
      const occupiedByPlayers = new Set(town.otherFamilies(cur, sim.s).map(f => f.lotId));
      const r = sim.moveToLot(d.id, occupiedByPlayers);
      if (!r.ok) return toast(r.reason, true);
      sheet.close();
      if (build) { build.undo = []; dropPlan(); }
      lastCash = Math.round(sim.s.money); clearCashDelta();
      reloadSceneWithCurtain(sim, `กำลังย้ายไป "${r.name}"...`); scene.home();
      foley.emit('object.placed');
      save();
      if (target?.kind === 'empty' && !build) {
        startBuild('build', 'room');
        toast(`ย้ายมา "${r.name}" แล้ว! เหลืองบ ${baht(r.money)} บ. แตะ 2 มุมเพื่อสร้างห้องได้เลย`);
      } else {
        toast(`ย้ายเข้า "${r.name}" แล้ว!${r.billsPaid ? ` (หักบิลค้าง ${baht(r.billsPaid)} บ.)` : ''} เหลือเงิน ${baht(r.money)} บ.`);
        refresh(); if (build) buildTray();
      }
    },
    switchTownFam: d => {
      if (!playing || cur < 0) return;
      if (build) { build = null; scene.build(false); }
      closeTray();
      const r = town.switchFamily(cur, sim.s, d.id, toSave);
      if (!r.ok) return toast(r.reason, true);
      sheet.close();
      sim = new Sim(data, r.state);
      sel = 0; speed = 1; warned = {}; activeEvent = null; closet = null; lastEventDay = 0; alertsOpen = false; lastCash = Math.round(sim.s.money); clearCashDelta();
      reloadSceneWithCurtain(sim, `กำลังสลับไปครอบครัว${sim.s.familyName || ''}...`); scene.home(); scene.select(0);
      save(); syncAudioTime(); syncMusic(); refresh();
      toast(`สลับมาเล่นครอบครัว${sim.s.familyName} (วันที่ ${sim.s.day}) แล้ว!`);
    },
    inviteTownFam: d => {
      const pf = town.otherFamilies(cur, sim.s).find(f => f.id === d.id);
      const member = pf?.people?.[0];
      if (!member) return toast('ไม่พบสมาชิกในบ้านนี้', true);
      const r = sim.inviteCustomVisitor(member);
      if (!r.ok) return toast(r.reason, true);
      sheet.close();
      if (build) endBuild();
      if (speed === 0) speed = 1;
      events(); save(); refresh();
      toast(`ชวน ${member.name} (${pf.familyName}) มาเยี่ยมบ้านแล้ว!`);
    },
    inviteTownMember: d => {
      const pf = town.otherFamilies(cur, sim.s).find(f => f.id === d.fid);
      const member = pf?.people?.find(m => m.id === d.id);
      if (!member) return toast('ไม่พบสมาชิกในบ้านนี้', true);
      const r = sim.inviteCustomVisitor(member);
      if (!r.ok) return toast(r.reason, true);
      sheet.close();
      if (speed === 0) speed = 1;
      events(); save(); refresh();
      toast(`ชวน ${member.name} (${pf.familyName}) มาเยี่ยมบ้านแล้ว!`);
    },
    newTownFam: d => {
      const lots = data.home.neighborhood || [], chosen = lots.find(l => l.id === d.id);
      if (!chosen) return;
      draft = { step: 0, tab: 'look', lookTab: 'face', lookCat: 'all', i: 0, back: false, preset: sim.s.cozyMode ? 'cozy' : 'classic', lotId: chosen.id, townLotId: chosen.id, familyName: '', familyBio: '', list: [], slot: cur, adding: false };
      creator();
    },
    moveinTown: () => {
      if (!draft?.townLotId || !playing || cur < 0) return;
      if (!draft.list.some(r => r.age !== 'child')) return toast('ต้องมีผู้ใหญ่อย่างน้อย 1 คนนะ', true);
      const lots = data.home.neighborhood || [], chosen = lots.find(l => l.id === draft.townLotId);
      if (!chosen) return toast('ไม่พบแปลงที่ดินที่เลือก', true);
      draft.list.forEach((p, i) => { p.name = (p.name || '').trim() || `สมาชิก ${i + 1}`; });
      const famName = (draft.familyName || '').trim() || `บ้านใหม่ ${town.list(cur, sim.s).length + 1}`;
      const newState = freshState(data, draft.list, (Date.now() % 1e6) + 1, draft.preset, { familyName: famName, familyBio: draft.familyBio, lotId: chosen.id });
      const draftPets = [...(draft.pets || [])];
      const r = town.addFamily(cur, sim.s, newState, toSave);
      if (!r.ok) return toast(r.reason, true);
      draft = null;
      if (build) { build = null; scene.build(false); }
      closeTray();
      sheet.close();
      sim = new Sim(data, r.state);
      for (const dp of draftPets) sim.adoptPet({ ...dp, fee: 0 });
      sel = 0; speed = 1; warned = {}; activeEvent = null; closet = null; lastEventDay = 0; day1Hinted = false; alertsOpen = false; lastCash = Math.round(sim.s.money); clearCashDelta();
      reloadSceneWithCurtain(sim, `กำลังจัดบ้านใหม่ใน "${chosen.name}"...`); scene.home(); scene.select(0);
      save(); syncAudioTime(); syncMusic(); refresh();
      if (chosen.kind === 'empty') {
        startBuild('build', 'room');
        toast(`สร้างครอบครัว${sim.s.familyName}ลง "${chosen.name}" แล้ว! แตะ 2 มุมแล้วกดยืนยันเพื่อสร้างห้อง`);
      } else {
        toast(`สร้างครอบครัว${sim.s.familyName}ลง "${chosen.name}" ในย่านเดียวกันแล้ว!`);
        nudgeDay1Job(true);
      }
    },
    dropTownFamConfirm: d => {
      const pf = town.otherFamilies(cur, sim.s).find(f => f.id === d.id);
      if (!pf) return neighborhoodSheet();
      open(`<h2>ย้ายครอบครัว${esc(pf.familyName)}ออกจากย่านไหม?</h2><div class="danger-bar">บ้านที่เล่นมา ${pf.day} วันพร้อมสมาชิก ${pf.people.length} คนจะถูกลบออกจากย่านนี้ กู้คืนไม่ได้</div><p class="note">บ้านที่คุณกำลังเล่นอยู่จะไม่ถูกแตะต้อง</p><div class="foot"><button data-act="map">เก็บไว้</button><button class="danger-solid" data-act="dropTownFamYes" data-id="${esc(pf.id)}">ย้ายออกเลย</button></div>`);
    },
    dropTownFamYes: d => {
      town.removeInactive(cur, d.id);
      foley.emit('object.sold');
      toast('ย้ายครอบครัวนี้ออกจากย่านแล้ว แปลงนี้กลับมาว่างแล้ว');
      neighborhoodSheet();
    },
    evictConfirm: () => open(`<h2>ย้ายออก / ขายบ้านทั้งหมดจริงไหม?</h2><div class="danger-bar">คำเตือน: เฟอร์นิเจอร์ทั้งหมดในบ้านจะถูกขายเป็นเงินสดเพื่อเตรียมย้ายไปแปลงอื่น</div><p class="note">สมาชิก เงินสด เป้าหมาย และของรางวัลที่ปลดล็อกแล้วยังอยู่ครบ</p><div class="foot"><button data-act="map">ยกเลิก</button><button class="danger-solid" data-act="evict">ยืนยันขายของทั้งหมด</button></div>`),
    evict: () => {
      const r = sim.evictHousehold();
      if (!r.ok) return toast(r.reason, true);
      scene.syncNow(); foley.emit('object.sold');
      toast(`ขายเฟอร์นิเจอร์ทั้งหมดคืนเป็นเงินสด +${baht(r.refund)} บ. เลือกแปลงใหม่ได้เลย!`);
      save(); neighborhoodSheet(); if (build) buildTray();
    },
    bTool: d => { build.tool = d.k; dropPlan(); buildTray(); },
    bFill: d => { build.fill = d.v === '1'; replan(); },
    bFloor: d => { build.floorId = d.id; replan(); },
    bPaint: d => { build.wallId = d.id; replan(); },
    bWallSide: d => { build.wallSide = d.k; dropPlan(); buildTray(); },
    bExt: d => { build.extId = d.id; replan(); },
    bExtAll: () => planAt({ all: true }), planOk, planDrop: () => { dropPlan(); buildTray(); },
    bSticky: () => { build.sticky = !build.sticky; buildTray(); },
    eyedrop: () => {
      const g = build?.g; if (!g) return;
      const t = T(g.type);
      if (!t || t.hidden || t.memorial) return toast('ชิ้นนี้ซื้อเพิ่มไม่ได้', true);
      setGhost({ type: g.type, ...freeSpot(g.type) });
      toast(`ดูดแบบ "${t.name}" พร้อมวางเพิ่มแล้ว`);
    },
    wallVis: () => { const cur = scene.wallMode(), nxt = WALL_ORDER[(WALL_ORDER.indexOf(cur) + 1) % WALL_ORDER.length]; scene.wallMode(nxt); toast(`โหมดผนัง: ${WALL_MODES[nxt]}`); if (build) buildTray(); },
    bUndo: () => {
      if (!build?.undo?.length) return;
      const prev = build.undo.pop();
      sim.s.lot = prev.lot;
      if (prev.objects) sim.s.objects = prev.objects;
      if (prev.nextId) sim.s.nextId = prev.nextId;
      sim.s.money = prev.money + (sim.goalPaid || 0) - prev.paid; sim.s.goals.n.dug = prev.dug; sim.goalDirty = true; // goal cash stays, only the building is undone
      dropPlan(); sim.settle(); scene.syncNow();
      toast('ย้อนกลับ 1 ขั้นแล้ว'); save(); buildTray();
    },
    bBulldoze: () => open(`<h2>ทุบบ้านทิ้งทั้งแปลงจริงไหม?</h2><div class="danger-bar">คำเตือน: จะรื้อผนัง พื้น สระน้ำ ประตู และขายเฟอร์นิเจอร์ทั้งหมดคืนเป็นเงินสดประมาณ +${baht(sim.houseValue())} บ.</div><p class="note">สมาชิก ทักษะ อาชีพ และความสัมพันธ์ยังอยู่ครบเหมือนเดิม</p><div class="foot"><button data-act="shut">ยกเลิก</button><button class="danger-solid" data-act="bBulldozeYes">ยืนยันทุบบ้าน</button></div>`),
    bBulldozeYes: () => {
      sheet.close();
      const r = sim.bulldoze();
      if (!r.ok) return toast(r.reason, true);
      build.undo = []; dropPlan(); scene.syncNow();
      foley.emit('object.sold'); toast(`ทุบบ้านเรียบร้อย! คืนเงิน +${baht(r.refund)} บ. เริ่มสร้างบ้านใหม่ได้เลย`); save(); buildTray();
    },
    group: d => { build.group = d.id; buildTray(); tray.querySelector('.shelf').scrollLeft = 0; }, item: d => { dropPlan(); if (T(d.id)?.groundOnly && scene.floor() === 1) { scene.floor(0); audio.setViewFloor?.(0); camBar(); } setGhost({ type: d.id, ...freeSpot(d.id) }); }, drop: () => setGhost(null), place, fixStairs,
    floorToggle: () => { const next = scene.floor() ? 0 : 1; scene.floor(next); audio.setViewFloor?.(next); foley.emit(next ? 'floor.up' : 'floor.down'); if (build) { dropPlan(); if (build.g && !T(build.g.type).groundOnly) setGhost({ ...build.g, fl: next }); else { if (build.g) setGhost(null); buildTray(); } } camBar(); },
    camL: () => { seenCam(); scene.rotate(-1); }, camR: () => { seenCam(); scene.rotate(1); }, zoomIn: () => { seenCam(); scene.zoom(1.35); }, zoomOut: () => { seenCam(); scene.zoom(1 / 1.35); }, camOk: seenCam, zoomMenu: () => { zoomOpen = !zoomOpen; }, setTab: d => { setTab = d.id; const pg = sheet.querySelector('[data-page=settings]'); if (pg) pg.scrollTop = 0; settings(); }, shopFor: d => { const it = Object.entries(data.catalog.items).find(([, x]) => x[d.k]); sheet.close(); startBuild(); if (build && it) { build.group = it[1].group || build.group; buildTray(); tray.querySelector(`[data-id="${it[0]}"]`)?.scrollIntoView({ inline: 'center', block: 'nearest' }); } }, seeGoal: d => { const g = data.goals.goals.find(x => x.id === d.id); page = 'goals'; if (g) cat = g.cat; book(); setTimeout(() => sheet.querySelector(`[data-goal="${d.id}"], [data-act=goalPin][data-id="${d.id}"]`)?.scrollIntoView({ block: 'center' }), 60); }, ringHide: () => { ringOff = sim.ring; }, profTab: d => { profTab = d.id; tray.scrollTop = 0; profile(); }, moreActs: () => { moreActs = true; actions(); },
    rotate: () => { const g = build.g, sp = sim.lotSpec(); setGhost({ ...g, rot: (g.rot + 1) % 4 }); const n = build.g, [w, h] = footprint(T(n.type).w, T(n.type).d, n.rot); moveGhost(Math.min(n.x, sp.cols - w), Math.min(n.y, sp.rows - h)); },
    sell: () => { pushUndo(); const id = build.g.id, v = sim.sell(id); if (!v) { build.undo.pop(); return; } setGhost(null); toast(`ขายแล้ว ได้ +${baht(v)} บ.`); events(); save(); },
    resume: () => act.playSlot({ slot: slots.last() }),
    new: d => { // people made earlier stay in the draft when the sheet was closed by mistake
      const slot = d?.slot === undefined ? slots.free() : +d.slot;
      if (slot < 0) return families(FULL);
      if (!draft?.list.length) draft = { step: 0, tab: 'look', lookTab: 'face', lookCat: 'all', i: 0, back: false, preset: 'cozy', lotId: 'lot_starter', familyName: data.people.defaultFamilyName, familyBio: '', list: [] };
      delete draft.townLotId;
      Object.assign(draft, { slot, step: 0, i: 0, adding: false });
      creator();
    },
    cPreset: d => { draft.preset = d.k; creator(); },
    cNextLot: () => {
      if (!draft.list.some(r => r.age !== 'child')) return toast('ต้องมีผู้ใหญ่อย่างน้อย 1 คนนะ', true);
      draft.step = 2; creator(); sheet.querySelector('.page').scrollTop = 0;
    },
    cPickLot: d => { draft.lotId = d.id; creator(); },
    cMapTown: d => {
      draft.townId = d.k === 'paw' ? 'paw' : 'paper';
      const first = (data.home.neighborhood || []).find(l => (l.town || 'paper') === draft.townId);
      if (first) draft.lotId = first.id;
      creator();
    },
    cEdit: d => { draft.adding = false; draft.i = +d.i; draft.step = 1; draft.tab = 'look'; draft.lookTab = 'face'; draft.lookCat = 'all'; draft.expand = false; draft.back = false; creator(); },
    cBack: () => { draft.adding = false; draft.step = 0; creator(); },
    cTab: d => { draft.tab = d.k; creator(); },
    cLookTab: d => { draft.lookTab = d.id; draft.lookCat = 'all'; creator(); },
    cLookCat: d => { draft.lookCat = d.id; creator(); },
    cExpand: () => { draft.expand = !draft.expand; creator(); },
    cStep: d => {
      const p = draft.list[draft.i], k = d.k, visIdx = filterIdx(k, draft.lookCat, freeIdx(k));
      p.look[k] = stepIdx(visIdx, p.look[k], +d.d);
      delete p.headIdx; delete p.bodyIdx;
      syncCreatorInPlace(true);
    },
    cAdd: () => {
      if (draft.list.length >= (data.balance.householdMax ?? 4)) return;
      draft.list.push(structuredClone(data.people.newMember)); draft.i = draft.list.length - 1; draft.step = 1; draft.adding = true;
      draft.tab = 'look'; draft.lookTab = 'face'; draft.lookCat = 'all'; draft.expand = false; draft.back = false; creator(); sheet.querySelector('.page').scrollTop = 0;
    },
    cCancel: () => { if (draft.adding) draft.list.splice(draft.i, 1); draft.adding = false; draft.i = 0; draft.step = 0; creator(); },
    cDel: d => { draft.list.splice(+d.i, 1); if (draft.i >= draft.list.length) draft.i = 0; creator(); },
    cAge: d => { const p = draft.list[draft.i]; const was = p.look.hairColor; if (d.k === p.age) return; p.look = { ...agedLook(p, d.k) }; if (d.k === 'elder') p.youngHair = was; else delete p.youngHair; p.age = ageOf(d.k); delete p.years; if (p.age === 'child') p.job = null; creator(); },
    cGender: d => { draft.list[draft.i].gender = d.k; creator(); },
    cHead: d => {
      const p = draft.list[draft.i], heads = data.people.headPresets || [];
      if (!heads.length) return;
      const cur = p.headIdx ?? presetMatch(p.look, heads, ['hair', 'hairColor', 'hat']);
      const nxt = (cur + +d.d + heads.length) % heads.length;
      p.headIdx = nxt; Object.assign(p.look, { hair: heads[nxt].hair, hairColor: p.age === 'elder' ? p.look.hairColor : heads[nxt].hairColor, hat: heads[nxt].hat }); syncCreatorInPlace(true);
    },
    cBody: d => {
      const p = draft.list[draft.i], bodies = data.people.bodyPresets || [];
      if (!bodies.length) return;
      const cur = p.bodyIdx ?? presetMatch(p.look, bodies, ['top', 'topColor', 'bottom', 'bottomColor']);
      const nxt = (cur + +d.d + bodies.length) % bodies.length;
      p.bodyIdx = nxt; const b = bodies[nxt];
      Object.assign(p.look, { top: b.top, topColor: b.topColor, bottom: b.bottom, bottomColor: b.bottomColor, shoes: b.shoes, shoeColor: b.shoeColor }); syncCreatorInPlace(true);
    },
    cAxis: d => {
      const p = draft.list[draft.i], maxPts = data.people.personalityPoints ?? 25;
      p.personality = normalizePersonality(data, p.personality, p.trait);
      const used = PERSONALITY_AXES.reduce((a, k) => a + p.personality[k], 0), delta = +d.d, next = p.personality[d.k] + delta;
      if (next < 0 || next > 10 || (delta > 0 && used >= maxPts)) return;
      p.personality[d.k] = next; creator();
    },
    cZodiac: d => {
      const z = data.people.zodiacs?.[d.k]; if (!z?.base) return;
      Object.assign(draft.list[draft.i], { zodiac: d.k, personality: { ...z.base } }); creator();
    },
    edit: d => { draft.i = +d.i; sheet.querySelector('.page').scrollTop = 0; creator(); }, cFlip: () => { draft.back = !draft.back; syncCreatorInPlace(false); }, look: d => { draft.list[draft.i].look[d.k] = +d.i; delete draft.list[draft.i].headIdx; delete draft.list[draft.i].bodyIdx; syncCreatorInPlace(false); }, trait: d => { draft.list[draft.i].trait = d.k; creator(); },
    dice: () => { const l = draft.list[draft.i].look; for (const k of ['face', 'eyes', 'eyeColor', 'mouth', 'skin', 'hairColor', 'hair', 'hat', 'top', 'topColor', 'bottom', 'bottomColor', 'shoes', 'shoeColor']) { const opts = freeIdx(k); if (opts.length) l[k] = opts[Math.floor(Math.random() * opts.length)]; } if (draft.list[draft.i].age === 'elder') l.hairColor = greyHair(data, l.hairColor); delete draft.list[draft.i].headIdx; delete draft.list[draft.i].bodyIdx; syncCreatorInPlace(true); },
    movein: () => {
      if (!draft.list.some(r => r.age !== 'child')) return toast('ต้องมีผู้ใหญ่อย่างน้อย 1 คนนะ', true);
      const lots = data.home.neighborhood || [], fund = data.balance.build?.startingFund ?? 20000;
      const chosen = lots.find(l => l.id === draft.lotId) || lots[0];
      if ((chosen?.price || 0) > fund) return toast('แปลงนี้เกินงบตั้งตัว เลือกแปลงอื่นก่อนนะ', true);
      draft.list.forEach((p, i) => { p.name = (p.name || '').trim() || `สมาชิก ${i + 1}`; });
      const slot = slots.raw(draft.slot) ? slots.free() : draft.slot;
      if (slot < 0) return families(FULL);
      const state = freshState(data, draft.list, (Date.now() % 1e6) + 1, draft.preset, { familyName: draft.familyName, familyBio: draft.familyBio, lotId: chosen?.id || 'lot_empty' });
      const draftPets = [...(draft.pets || [])];
      safely(() => {
        const others = slots.list().some(x => x.slot !== slot && x.state !== 'empty');
        day1Hinted = false;
        start(slot, state);
        for (const dp of draftPets) sim.adoptPet({ ...dp, fee: 0 });
        if (draftPets.length) { save(); refresh(); }
        if (q.get('coach') !== '0') coach.welcome(chosen?.kind === 'empty' ? 'empty' : 'built', others);
        if (chosen?.kind === 'empty') {
          startBuild('build', 'room');
          toast(`ลงแปลง "${chosen.name}" แล้ว! เหลืองบ ${baht(sim.s.money)} บ. แตะ 2 มุมเพื่อสร้างห้องได้เลย`);
        } else {
          toast(`ครอบครัว${sim.s.familyName}ย้ายเข้า "${chosen?.name || 'บ้านใหม่'}" แล้ว! เหลือเงิน ${baht(sim.s.money)} บ.`);
          nudgeDay1Job(true);
        }
      });
    },
    quality: d => { scene.quality.setMode(d.k, performance.now()); opts.quality = d.k; saveOpts(); settings(); }, autoSpeed: () => { opts.autoSpeed = opts.autoSpeed === false; saveOpts(); settings(); }, calm: () => { opts.calm = !opts.calm; saveOpts(); syncStillClass(); settings(); }, center: () => { scene.home(); sheet.close(); },
    wipe: d => { save(); const x = slots.peek(+d.slot); if (x.state === 'empty') return families(); open(wipeHtml(x)); },
    wipeYes: d => {
      const slot = +d.slot, mine = playing && slot === cur;
      if (mine) playing = false;
      slots.clear(slot);
      town.clearSlot(slot);
      album.clearSlot(albumKey(slot));
      cloud.touch(); cloud.onChange();
      if (mine) leave(); else if (!playing) title();
      if (playing || slots.list().some(x => x.state !== 'empty')) families();
    },
  };
  addEventListener('pointerdown', () => { held = true; }, true); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => setTimeout(() => { held = false; if (!e.target.closest?.('[data-act]')) refresh(); }, 80), true); // an order given on the floor shows at once
  let downInTray = false; document.addEventListener('pointerdown', e => { downInTray = tray.contains(e.target); }, true);
  document.addEventListener('click', e => { held = false; const b = e.target.closest('[data-act]'); if (!b || b.disabled || (e.detail && tray.contains(b) && !downInTray)) return; /* the tap that opened the menu must not press it */ foley.emit('ui.tap'); act[b.dataset.act]?.(b.dataset); refresh(); });
  sheet.addEventListener('input', e => {
    if (e.target.id === 'albCaption') {
      const n = e.target.value.length, c = sheet.querySelector('#albCharCount');
      if (c) { c.textContent = `${n} / 80`; c.classList.toggle('is-near', n >= 70); }
      return;
    }
    if (!draft) return;
    if (e.target.id === 'nm') draft.list[draft.i].name = e.target.value;
    else if (e.target.id === 'famName') draft.familyName = e.target.value;
    else if (e.target.id === 'famBio') draft.familyBio = e.target.value;
  });
  saveFile.addEventListener('change', () => {
    const f = saveFile.files?.[0], fail = why => open(`${head('นำเข้าเซฟไม่ได้')}<p>${esc(why)}</p><div class="foot"><button class="main" data-act="importSave">เลือกไฟล์ใหม่</button></div>`); if (!f) return;
    if (f.size > MAX_IMPORT_BYTES) {
      return fail(`ไฟล์เซฟใหญ่เกินกำหนด (${(f.size / 1024).toFixed(1)} KB / สูงสุด ${Math.round(MAX_IMPORT_BYTES / 1024)} KB)`);
    }
    f.text().then(txt => {
      const r = parseImportSave(data, txt, MAX_IMPORT_BYTES);
      if (!r.ok) return fail(r.reason);
      pendingImport = r;
      open(`<h2>นำเข้าครอบครัวนี้ไหม</h2><p>จะเก็บลงช่องว่าง ครอบครัวอื่นไม่ถูกแตะต้อง</p><p class="note">บ้าน<b>${esc(r.summary.familyName)}</b> · วันที่ ${r.summary.day} · สมาชิก ${r.summary.peopleCount} คน · เงิน ${baht(r.summary.money)} บ.</p><div class="foot"><button data-act="shut">ยกเลิก</button><button class="main" data-act="importYes">นำเข้าเซฟ</button></div>`);
    }).catch(() => fail('อ่านไฟล์ไม่สำเร็จ'));
  });
  let wheelSwipe = null;
  sheet.addEventListener('touchstart', e => {
    const el = e.target.closest('.stage-pic, .fashion-wheel') && sheet.querySelector('.fashion-wheel'); // swipe the picture itself
    if (!el || e.touches.length !== 1) return;
    wheelSwipe = { el, x: e.touches[0].clientX, y: e.touches[0].clientY };
  }, { passive: true });
  // a sideways swipe is ours: left to the browser it becomes a page fling that eats the next tap
  sheet.addEventListener('touchmove', e => {
    if (!wheelSwipe || !e.cancelable || e.touches.length !== 1) return;
    const dx = Math.abs(e.touches[0].clientX - wheelSwipe.x), dy = Math.abs(e.touches[0].clientY - wheelSwipe.y);
    if (dx > dy) e.preventDefault();
  }, { passive: false });
  sheet.addEventListener('touchend', e => {
    if (!wheelSwipe || !e.changedTouches.length) return;
    const sw = wheelSwipe; wheelSwipe = null;
    const t = e.changedTouches[0], dx = t.clientX - sw.x, dy = t.clientY - sw.y;
    if (Math.abs(dx) >= 34 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      foley.emit('ui.tap');
      act[sw.el.dataset.stepAct]?.({ k: sw.el.dataset.k, d: dx < 0 ? '1' : '-1' });
    }
  }, { passive: true });
  sheet.addEventListener('cancel', () => { activeEvent = null; closet = null; });
  const CAM_KEYS = { q: 'camL', e: 'camR', '+': 'zoomIn', '=': 'zoomIn', '-': 'zoomOut' };
  document.addEventListener('keydown', e => {
    if (sheet.open && !e.target.closest('input') && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      const wheel = sheet.querySelector('.fashion-wheel');
      if (wheel) { e.preventDefault(); foley.emit('ui.tap'); act[wheel.dataset.stepAct]?.({ k: wheel.dataset.k, d: e.key === 'ArrowRight' ? '1' : '-1' }); }
      return;
    }
    if (!playing || sheet.open || e.target.closest('input')) return; if (e.key === 'Escape') { if (build) { if (build.g) setGhost(null); else leaveBuild(); } else closeTray(); } else if (e.key.toLowerCase() === 'r' && build?.g) act.rotate(); else if (CAM_KEYS[e.key.toLowerCase()] && !e.ctrlKey && !e.metaKey && !e.altKey) { act[CAM_KEYS[e.key.toLowerCase()]](); refresh(); } else if (/^[0-3]$/.test(e.key) && !build) act.speed({ v: data.balance.speeds[+e.key] }), refresh();
  });

  // ---- what happened ----
  // Already on the alert bar, or on a paper card: one place is enough, so these make no toast.
  const ON_BAR = new Set('fireStarted ring row burglar alarmTriggered grimArrive grimWaits repoDue bill billWarn clownArrive ghostArrive babyCry babyWarn carpool tierUp married babyBorn babyGrowUp expecting cribNeeded grewAdult becameElder farewellSoon passedAway schoolHonor promoted'.split(' '));
  // The outcome of an emergency still speaks during one; small talk steps aside first.
  const URGENT = new Set('fireOut fireBurned fireReport shocked poolTrapped poolDrown poolRescue rescue grimSpared grimPleadFailed grimTook burglarStole burglarGone burglarCaught babySafe babyTaken repo serviceShort falseAlarm fail'.split(' '));
  const CHAT = new Set('visitor guestMet guestHint callMissed cheer guestComfort goodNews gossip studyPal rideHome ghostFridge newspaper friendDecay neighborFriend day guestStay visitorGift dropGone'.split(' '));
  const say = toast;
  function events() {
    const news = sim.drain(), crowd = news.filter(e => e.type === 'visitor' && e.kind === 'arrive').length > 1, G = data.narrative?.barks?.guest || {};
    for (const e of news) {
      const toast = (text, bad) => { if (!ON_BAR.has(e.type)) say(text, bad, e.type === 'callDone' || e.type === 'dropDeclined' ? 0 : URGENT.has(e.type) ? 1 : CHAT.has(e.type) ? 4 : 2); };
      const p = e.pid !== undefined ? sim.person(e.pid) : null, life = k => bark(data.narrative?.barks?.life?.[k], null, { name: p?.name || '', friend: e.name || '', amount: e.amount ?? '' });
      if (CALLS.has(e.type)) rushHold = performance.now() + data.balance.autoSpeed.holdSec * 1000;
      if (e.type === 'money') { if (e.amount > 0) foley.emit('money.in'); if (e.why === 'work') { const g = sim.lotSpec().gate; toast(`ค่าจ้างเข้า +${baht(e.amount)} บ.`); scene.pop(`+${baht(e.amount)} บ.`, g.x + .5, g.y + .5, '#1f6a45'); } else if (e.why !== 'sell') { const w = sim.s.people.find(x => !x.away); if (w) scene.say(w.id, `${e.amount > 0 ? '+' : ''}${baht(e.amount)} บ.`, e.amount > 0 ? '#1f6a45' : '#a42c22'); } }
      else if (e.type === 'goalStep') { foley.emit('memory'); toast(`${e.title} เรียบร้อย +${baht(e.cash)} บ.${e.next ? ` ต่อไป: ${e.next}` : ''}`); save(); }
      else if (e.type === 'goalsOpen') toast(`เปิดหน้าเป้าหมายในสมุดแล้ว${e.n ? ` มีรางวัลรอ ${e.n} ข้อ` : ' อยากทำข้อไหนก็เลือกได้เลย'}`);
      else if (e.type === 'goalDone') { foley.emit('memory'); if (Goals.bar(sim)?.title !== e.title) toast(`สำเร็จ: ${e.title} แตะสมุดเพื่อรับรางวัล`); save(); }
      else if (e.type === 'goalsRetro') { toast(`ปลดล็อกเป้าหมายย้อนหลัง ${e.n} ข้อ! แตะสมุดเพื่อรับรางวัล`); save(); }
      else if (e.type === 'tierUp') { foley.emit('promoted'); toast(`ครอบครัวเลื่อนเป็น "${e.name}" แล้ว!`); showMilestone({ iconId: 'tierStar', title: `เลื่อนระดับครอบครัว!`, body: `ครอบครัว${sim.s.familyName} ก้าวสู่ "${e.name}"`, tag: 'เกียรติยศใหม่' }); const w = sim.s.people.find(x => !x.away); if (w) scene.burst(w.x + .5, w.y + .5, 24); save(); }
      else if (e.type === 'discoToggled') { foley.emit('disco.toggle'); scene.syncNow(); }
      else if (e.type === 'poolTrapped') { foley.emit('need.warn'); toast(`${e.name} ติดอยู่ในสระ! วางบันไดสระเพื่อให้ขึ้นฝั่งนะ`, true); if (p) scene.say(p.id, 'เฮ้ย! บันไดสระหายไปไหน?!', '#c84232'); }
      else if (e.type === 'poolEscaped') { foley.emit('pool.splash'); toast(`${e.name} ปีนบันไดขึ้นจากสระอย่างปลอดภัยแล้ว!`); }
      else if (e.type === 'poolRescue') { foley.emit('grim.saved'); toast(`กู้ภัยโยนห่วงยางช่วย ${e.name} ขึ้นจากสระแล้ว! (โหมดอบอุ่นช่วยกันไว้)`, true); save(); }
      else if (e.type === 'poolDrown') { foley.emit('grim.arrive'); toast(`${e.name} หมดแรงในสระว่ายน้ำเพราะไม่มีบันได!`, true); }
      else if (e.type === 'placed') { foley.emit(e.stairs ? 'stairs.placed' : 'object.placed'); scene.sway(.4); } else if (e.type === 'sold') foley.emit('object.sold');
      else if (e.type === 'stairStep') { foley.emit(e.up ? 'stairs.up' : 'stairs.down'); }
      else if (e.type === 'fireStarted') { foley.emit('fire.start'); foley.emit(e.hasAlarm ? 'alarm.ring' : 'need.warn'); const o = sim.obj(e.id); toast(`ไฟไหม้${e.item}! ${e.hasAlarm ? 'สัญญาณกันไฟดังแล้ว กำลังเรียกดับเพลิง!' : 'รีบกดดับไฟหรือเรียกดับเพลิงด่วน!'}`, true); if (o) scene.pop('ไฟไหม้!', o.x + .5, o.y + .5, '#c84232'); }
      else if (e.type === 'fireOut') { foley.emit('action.done'); const o = sim.obj(e.id); toast(`${e.by} ดับไฟเรียบร้อยแล้ว!`); if (o) scene.burst(o.x + .5, o.y + .5, 16); }
      else if (e.type === 'fireBurned') { foley.emit('object.broken'); toast(`${e.item} โดนไฟเผาจนพังแล้ว! ต้องซ่อมและทำความสะอาด`, true); }
      else if (e.type === 'shocked') { foley.emit('object.broken'); toast(`${e.name} โดนไฟช็อตตอนซ่อม${e.item}! พลังลดฮวบ (เรียกช่างจะปลอดภัยกว่านะ)`, true); if (p) scene.say(p.id, 'ไฟช็อต!', '#c84232'); }
      else if (e.type === 'cleaned') { foley.emit('maid.clean'); const o = sim.obj(e.id); toast(e.guest ? `${e.guest} ช่วยเก็บกวาดให้ น่ารักมาก` : 'เช็ดทำความสะอาดเรียบร้อย ห้องสดชื่นขึ้นแล้ว'); if (o) scene.burst(o.x + .5, o.y + .5, 10); }
      else if (e.type === 'bladderAccident') { foley.emit('need.warn'); toast(`${e.name} อั้นไม่ไหวจนฉี่ราด! ความสะอาดและอารมณ์ลดฮวบ`, true); if (p) scene.say(p.id, 'อ๊าก อั้นไม่ไหว!', '#5ea6c8'); }
      else if (e.type === 'petFarewellSoon') {
        const lines = data.pets?.copy?.farewellNotice || [];
        const tpl = lines.find(x => x.daysLeft === e.daysLeft)?.text || `${e.name} นอนนานขึ้นกว่าเดิม อยู่ใกล้ๆ น้องบ่อยหน่อยนะ`;
        toast(tpl.replace('{petName}', e.name));
      }
      else if (e.type === 'petPassedAway') {
        const lines = data.pets?.copy?.farewellNotice || [];
        const tpl = lines.find(x => x.daysLeft === 0)?.text || `${e.name} จากไปอย่างสงบ ท่ามกลางคนที่รัก`;
        foley.emit('memory');
        if (target?.pet === e.petId) closeTray();
        showMilestone({ iconId: 'paw', title: `อำลา ${e.name}`, body: tpl.replace('{petName}', e.name), tag: 'ความทรงจำอบอุ่น' });
        save();
      }
      else if (e.type === 'petRescued') {
        foley.emit('need.warn');
        if (target?.pet === e.petId) closeTray();
        showMilestone({ iconId: 'paw', title: `ศูนย์ดูแลสัตว์รับ ${e.name} ไปดูแล`, body: `เจ้าหน้าที่ศูนย์ดูแลสัตว์แวะมารับ ${e.name} ไปดูแลให้อิ่มและปลอดภัยแล้ว ไว้พร้อมเมื่อไหร่ค่อยรับน้องใหม่นะ`, tag: 'ศูนย์ดูแลสัตว์' });
        save();
      }
      else if (e.type === 'petBark') foley.emit('pet.bark');
      else if (e.type === 'petBarkWarn') { foley.emit('pet.bark_warn'); toast(`${e.name} เห่าเตือนเสียงดัง ปลุกทุกคนในบ้าน!`, false, 2); }
      else if (e.type === 'burglarChasedByDog') { foley.emit('pet.bark_warn'); toast(`${e.name} เห่าไล่ขโมยหนีกระเจิงไปเลย!`, false, 2); }
      else if (e.type === 'petMeow') foley.emit('pet.meow');
      else if (e.type === 'petPurr') foley.emit('pet.purr');
      else if (e.type === 'petEat') foley.emit('pet.eat');
      else if (e.type === 'petPlay') { foley.emit('pet.play'); maybePetEvent(sel, 0.28); }
      else if (e.type === 'petBathe') foley.emit('pet.bath');
      else if (e.type === 'petTrain') foley.emit('pet.trick');
      else if (e.type === 'petAdopted') foley.emit('pet.adopt');
      else if (e.type === 'petContestResult') {
        foley.emit(e.won ? 'pet.show_win' : 'pet.show_applause');
        if (e.won) {
          const w = sim.s.people.find(x => !x.away);
          if (w) scene.burst(w.x + .5, w.y + .5, 28);
        }
      }
      else if (e.type === 'petNewspaper') toast(`${e.name} คาบหนังสือพิมพ์เช้ามาวางให้หน้าบ้าน (+ใจฟู)`, false, 3);
      else if (e.type === 'petCatGift') toast(e.giftKind === 'coins' ? `${e.name} จับหนูแล้วคาบเหรียญมาฝาก +${e.cash}\u00A0บ.` : `${e.name} จับแมลงแล้วคาบเมล็ดผักมาฝาก!`, false, 3);
      else if (e.type === 'petMischief') {
        foley.emit('pet.scratch');
        const what = e.kind === 'scratch_sofa' ? 'ข่วนโซฟา (ลองวางเสาลับเล็บนะ)' : e.kind === 'dig_garden' ? 'ขุดแปลงผักเล่น' : 'แทะเก้าอี้เพราะเบื่อจัด';
        toast(`${e.name} ${what}`, true, 3);
      }
      else if (e.type === 'strayArrive') { foley.emit('pet.stray'); toast(`น้องจร ${e.name} เดินผ่านมาหน้าบ้าน แตะแถบด้านบนเพื่อทักทายได้นะ`, false, 3); }
      else if (e.type === 'militarySchool') { foley.emit('need.warn'); if (e.taken) { sel = 0; scene.select(0); toast(`${e.name} เกรด F ติดกัน 2 วัน ครูโรงเรียนประจำมารับตัวไปแล้ว`, true); } else toast(`ครูสอนพิเศษติวให้ ${e.name} เสร็จแล้ว เกรดดีขึ้น (ค่าสอน ${baht(e.amount)} บ.)`); save(); }
      else if (e.type === 'schoolOfficer') { foley.emit('need.warn'); toast(e.kind === 'boarding' ? `${e.name} เกรด F ติดกัน 2 วัน ครูโรงเรียนประจำกำลังมารับ` : `${e.name} เกรด F ติดกัน 2 วัน ครูสอนพิเศษกำลังมาช่วยติว`, true); }
      else if (e.type === 'ghostArrive') { foley.emit('ghost.arrive'); toast(`บรื๋อ... วิญญาณของ ${e.name} ลอยออกมาจากป้ายหลุมศพตอนเที่ยงคืน!`, true); }
      else if (e.type === 'ghostScare') { foley.emit('ghost.scare'); toast(`${e.name} โดนผี ${e.ghostName} หลอกจนสะดุ้งตื่น!`, true); if (p) scene.say(p.id, 'ผีหลอก!', '#7cbcb5'); }
      else if (e.type === 'clownArrive') { foley.emit('clown.arrive'); toast(bark(data.narrative?.barks?.npc?.clown?.arrive) || 'ตัวตลกเศร้าโผล่มาป่วนเพราะคนในบ้านอารมณ์ตกต่ำ!', true); }
      else if (e.type === 'clownAnnoy') { foley.emit('clown.annoy'); toast(`${e.name} นั่งดูตัวตลกเศร้าโยนลูกบอลตกพื้นจนเหงาหนักกว่าเดิม...`, true); if (p) scene.say(p.id, 'ไม่ขำเลย...', '#5c72b8'); }
      else if (e.type === 'clownDismissed') { foley.emit('action.done'); toast(`เรียกคนจับตัวตลกแล้ว (-${baht(e.cost)} บ.) เดี๋ยวมาถึง`); }
      else if (e.type === 'prankCall') { foley.emit('alarm.ring'); toast(`☎ ${e.caller}: "${e.text}"`, true); if (p) scene.say(p.id, 'ใครโทรมาดึกๆ เนี่ย!', '#8c629b'); }
      else if (e.type === 'windfall') { foley.emit('memory'); toast(`✦ ${e.title}: ${e.text}`); const w = sim.s.people.find(x => !x.away); if (w) scene.burst(w.x + .5, w.y + .5, 22); }
      else if (e.type === 'pizzaOrdered') { foley.emit('action.done'); scene.vehicle?.('pizza'); toast(e.onTable ? `พิซซ่าร้อนๆ วางบนโต๊ะแล้ว! (${e.meals} ที่ แตะโต๊ะหยิบกินพร้อมกันได้เลย)` : `พิซซ่าร้อนๆ มาส่งแล้ว! (+${e.meals} มื้อในตู้เย็น)`); const o = e.tableId ? sim.obj(e.tableId) : null; const w = sim.s.people.find(x => !x.away); if (o) scene.burst(o.x + .5, o.y + .5, 16); else if (w) scene.burst(w.x + .5, w.y + .5, 16); }
      else if (e.type === 'mealServed') { foley.emit('action.done'); toast(e.onTable ? `${e.name} ทำมื้อใหญ่ ${e.portions} ที่วางบนโต๊ะแล้ว! ทุกคนมาหยิบกินได้เลย` : `${e.name} ทำมื้อใหญ่เก็บเข้าตู้เย็นแล้ว (+${e.portions} มื้อ)`); const o = e.tableId ? sim.obj(e.tableId) : null; if (o) scene.burst(o.x + .5, o.y + .5, 16); }
      else if (e.type === 'foodSpoiled') { foley.emit('need.warn'); toast(`อาหารที่วางทิ้งไว้บนโต๊ะบูดแล้ว! แตะโต๊ะเพื่อเก็บทิ้งนะ`, true); }
      else if (e.type === 'roomStyled') { foley.emit('object.placed'); toast(`เปลี่ยน${e.kind === 'floor' ? 'พื้น' : 'ผนัง'}${e.roomName}เป็น${e.styleName}แล้ว!`); }
      else if (e.type === 'partyThrown') { foley.emit('party'); toast(`ปาร์ตี้บ้านกระดาษเริ่มแล้ว! สนิทขึ้น ${e.count} คน${e.coming ? ` กำลังเดินมา ${e.coming} คน` : ''}`); const w = sim.s.people.find(x => !x.away); if (w) scene.burst(w.x + .5, w.y + .5, 28); }
      else if (e.type === 'jealousy') { foley.emit('object.broken'); toast(`${e.witnessName} เห็น ${e.name} จีบ ${e.targetName} คาหนังคาเขา! ตบฉาดจนความสัมพันธ์ดิ่งเหว!`, true); scene.say(e.witnessId, 'กล้าจีบคนอื่นต่อหน้าเหรอ!', '#c84232'); }
      else if (e.type === 'broken') {
        foley.emit('object.broken'); const o = sim.obj(e.id), homeOne = sim.s.people.find(x => !x.away);
        const line = bark(data.narrative?.barks?.broken, homeOne?.trait, { item: sim.item(o).name });
        toast(line || `${sim.item(o).name}พังแล้ว! แตะเพื่อซ่อมหรือเรียกช่าง`, true); scene.pop('พัง!', o.x + .5, o.y + .5, '#a42c22');
        maybeEvent(ev => ev.trigger?.when === 'anyBroken', homeOne?.id ?? sel, 0.45);
      }
      else if (e.type === 'repaired') {
        foley.emit('object.repaired'); const o = sim.obj(e.id);
        const line = bark(data.narrative?.barks?.repaired?.[e.paid ? 'pro' : 'self']);
        toast(line || `ซ่อม${sim.item(o).name}เรียบร้อย`); scene.burst(o.x + .5, o.y + .5, 12);
      }
      else if (e.type === 'visitor') {
        const vb = data.narrative?.barks?.visitor?.[e.vid];
        if (e.kind === 'arrive' && !crowd) {
          foley.emit('visitor.arrive');
          toast(`${e.name}: ${e.again ? bark(G.again) : bark(vb?.arrive)}`);
          maybeEvent(ev => ev.trigger?.visitor === e.vid, sel, 0.6);
        }
      }
      else if (e.type === 'guestBye') {
        const bad = e.kind === 'bad' || e.kind === 'storm', line = e.kind === 'great' ? bark(G.great) : e.kind === 'storm' ? bark(G.storm) : e.reason ? bark(G[bad ? 'bad' : 'soft']?.[e.reason] || G.bad?.[e.reason]) : bark(data.narrative?.barks?.visitor?.[e.vid]?.leave);
        foley.emit(e.kind === 'great' ? 'memory' : bad ? 'need.warn' : 'talk'); toast(`${e.name}: ${line}`, bad);
        scene.cue(e.id, { kind: 'speech', icon: e.kind === 'great' ? 'visitor' : bad ? 'frown' : 'home', duration: 2.4 }); scene.say(e.id, e.kind === 'great' ? 'สนุกมาก!' : bad ? 'ไม่ไหวแล้ว' : 'กลับก่อนนะ', bad ? '#a42c22' : '#1f6a45');
        save();
      }
      else if (e.type === 'guestKnock') { foley.emit('visitor.arrive'); scene.say(e.id, 'ก๊อกๆ', '#2f6b66'); }
      else if (e.type === 'wagon') {
        if (e.kind === 'in') { foley.emit('memory'); toast(`${e.names.join(' ')} เข้าบ้านพร้อมตะกร้าขนม${e.onTable ? ' วางไว้บนโต๊ะแล้ว' : ' เก็บเข้าตู้เย็นแล้ว'}`); }
        else { foley.emit('talk'); toast(`เพื่อนบ้านวางขนมไว้หน้าประตูแล้วกลับไป (+${e.meals} มื้อในตู้เย็น)`); }
        save();
      }
      else if (e.type === 'guestMet') { scene.cue(e.id, { kind: 'speech', icon: 'chat', duration: 1.8 }); toast(`${e.name}: ${bark(hasTag(sim, e.vid, 'heard_promotion') ? G.cheerUp : hasTag(sim, e.vid, 'heard_scandal') ? G.scandal : G.met)}`); }
      else if (e.type === 'guestHint') { scene.cue(e.id, { kind: 'thought', icon: { hunger: 'bowl', bladder: 'toilet', energy: 'moon' }[e.need], duration: 2.6 }); toast(`${e.name}: ${bark(G.hint?.[e.need])}`); }
      else if (e.type === 'ring') { foley.emit('visitor.arrive'); toast(`☎ ${e.name} โทรมา แตะแถบด้านบนเพื่อรับสาย`); }
      else if (e.type === 'callDone') { foley.emit('talk'); scene.cue(e.pid, { kind: 'speech', icon: 'phone', duration: 2.4 }); toast(`☎ ${e.name}: ${bark(G.call?.[e.kind])}${e.cash ? ` (ได้ของขวัญ +${baht(e.cash)} บ.)` : e.food ? ` (ส่งของกินมา +${e.food} มื้อ)` : ''}`); }
      else if (e.type === 'callMissed') toast(`ไม่ได้รับสาย ${e.name} ไว้โทรกลับก็ได้`);
      else if (e.type === 'dropKnock') { foley.emit('visitor.arrive'); scene.say(e.id, 'ก๊อกๆ', '#2f6b66'); }
      else if (e.type === 'dropDeclined') { foley.emit('talk'); scene.say(e.id, 'ไว้วันหลังนะ', '#5c72b8'); toast(`บอก ${e.name} ว่าไม่สะดวกแล้ว (−${e.bond})`); }
      else if (e.type === 'dropGone') toast(`${e.name} รอไม่ไหว กลับไปก่อน`);
      else if (e.type === 'rideHome') { foley.emit('visitor.arrive'); toast(e.kid ? `${e.name} นั่งรถโรงเรียนมาเล่นด้วย` : `${e.name} ติดรถกลับมาเที่ยวบ้านด้วย`); }
      else if (e.type === 'studyPal') toast(`ทำการบ้านกับ ${e.name} เสร็จแล้ว สนุกขึ้นเยอะ`);
      else if (e.type === 'duo') { const o = data.actions[e.action]; scene.cue(e.id, { kind: 'speech', icon: o?.icon || 'chat', duration: 2 }); if (e.best) scene.cue(e.mateId, { kind: 'speech', icon: 'star', duration: 2 }); }
      else if (e.type === 'cheer') { foley.emit('memory'); scene.say(e.id, '555', '#1f6a45'); scene.say(e.mateId, '555', '#1f6a45'); toast(`${e.name} กับ ${e.mate} หัวเราะลั่น บ้านครึกครื้นขึ้น`); }
      else if (e.type === 'row') { foley.emit('need.warn'); for (const id of [e.id, e.mateId]) scene.cue(id, { kind: 'alert', icon: 'fire', duration: 3 }); toast(`${e.name} กับ ${e.mate} ทะเลาะกันกลางบ้าน!`, true); }
      else if (e.type === 'rowEnd') { foley.emit(e.calm ? 'memory' : 'need.warn'); toast(e.calm ? `ห้ามทัพสำเร็จ ${e.name}${e.mate ? ` กับ ${e.mate}` : ''} ใจเย็นลงแล้ว` : `${e.name} กับ ${e.mate} เลิกเถียงกันแบบหน้าบึ้ง`, !e.calm); }
      else if (e.type === 'guestComfort') { scene.cue(e.id, { kind: 'speech', icon: 'heart', duration: 2.4 }); toast(`${e.name} เห็นหน้าเศร้า เลยเข้ามากอดปลอบ`); }
      else if (e.type === 'guestDishes') { scene.say(e.id, bark(G.dishes), '#1f6a45'); }
      else if (e.type === 'guestYuck') { foley.emit('need.warn'); scene.cue(e.id, { kind: 'thought', icon: 'frown', duration: 2.6 }); scene.say(e.id, bark(G.yuck), '#a42c22'); }
      else if (e.type === 'guestKick') { scene.cue(e.id, { kind: 'alert', icon: 'frown', duration: 2.6 }); toast(`${e.name} อารมณ์เสีย เดินไปเตะฟลามิงโก้`, true); }
      else if (e.type === 'guestGlare') { scene.cue(e.id, { kind: 'alert', icon: 'frown', duration: 3 }); scene.say(e.id, 'ฮึ!', '#a42c22'); }
      else if (e.type === 'guestRefuse') toast(`${e.name}: ${bark(G.refuse)}`, true);
      else if (e.type === 'jokeFlop') scene.say(e.id, bark(G.flop), '#a42c22');
      else if (e.type === 'giftGiven') { foley.emit('memory'); scene.cue(e.id, { kind: 'speech', icon: 'gift', duration: 2.4 }); toast(`${e.name} ปลื้มของฝากมาก`); }
      else if (e.type === 'forgiven') { foley.emit('talk'); toast(`${e.name} หายโกรธแล้ว ชวนมาบ้านได้`); }
      else if (e.type === 'partnerJealous') { foley.emit('object.broken'); scene.cue(e.id, { kind: 'alert', icon: 'frown', duration: 3 }); toast(`${e.name} เห็นเราจีบ ${e.target} เลยหึงแล้วเดินออกไป!`, true); }
      else if (e.type === 'goodNews') toast(`${e.name} เล่าเรื่องปาร์ตี้ให้ ${e.to} ฟัง สนิทกับเราขึ้นนิดหน่อย`);
      else if (e.type === 'gossip') { foley.emit('need.warn'); toast(`${e.name} เอาเรื่องเมื่อวานไปเล่าที่บ้าน ความสัมพันธ์ลดลง ${e.bond}`, true); }
      else if (e.type === 'guestStay') { foley.emit('talk'); toast(`${e.name} ค้างคืนนี้ พรุ่งนี้เช้าค่อยกลับ`); }
      else if (e.type === 'guestMess') { const o = sim.obj(e.obj); if (o) scene.pop('เลอะ', o.x + .5, o.y + .5, '#a42c22'); }
      else if (e.type === 'mealCall') foley.emit('visitor.arrive');
      else if (e.type === 'home') { maybeEvent(ev => ev.trigger?.phase === 'work' && ev.trigger?.job === e.job && (p?.job?.level ?? 0) >= (ev.trigger?.minRank ?? 1), e.pid, e.eventChance ?? 0.45); }
      else if (e.type === 'jobChanged') { foley.emit('job.hired'); toast(bark(data.narrative?.barks?.life?.hired, null, { name: p.name, title: e.title }) || `${p.name} ได้งานใหม่: ${e.title} · เริ่มกะแรกพรุ่งนี้`); }
      else if (e.type === 'jobQuit') { foley.emit('job.quit'); toast(bark(data.narrative?.barks?.life?.quitJob, null, { name: p.name, title: e.title }) || `${p.name} ลาออกจากตำแหน่ง ${e.title} แล้ว`); }
      else if (e.type === 'promoBlocked') {
        const parts = e.missing.map(m => m.kind === 'skill' ? `${data.balance.skills[m.id]} ขั้น ${m.need}` : m.kind === 'friends' ? `เพื่อนสนิท ${m.need} คน` : `อารมณ์ ${m.need}+`);
        toast(`${p.name} ผลงานถึงแล้ว แต่ยังขาด ${parts.join(' และ ')}`, true);
      }
      else if (e.type === 'careerHop') { foley.emit('career.hop'); toast(`${p.name} ย้ายจาก${e.from}ไปสาย${e.to}! เป็น ${e.title} ขั้น ${e.level} · เงินต้อนรับ +${baht(e.bonus)} บ.`); save(); }
      else if (e.type === 'hopOffer') { foley.emit('career.hop'); toast(`มีคนทาบทาม ${p.name} ไปสาย${data.people.jobs[e.job].name} แตะตัวเขาเพื่อตอบรับหรือปฏิเสธ`); save(); }
      else if (e.type === 'workMissed') {
        const fired = e.penalty === 'fired'; foley.emit(fired ? 'career.fired' : 'career.boss_warn');
        toast(!fired ? life('missedWork1') : e.why === 'missed' ? life('fired') : `${p.name} ผลงานตกจนต้องออกจากตำแหน่ง ${e.title}`, true); save();
      }
      else if (e.type === 'demoted') { foley.emit('career.demoted'); toast(`${p.name} ถูกลดขั้นเป็น ${e.title} (ขั้น ${e.level})`, true); save(); }
      else if (e.type === 'caught') { foley.emit('career.boss_warn'); toast(life('caught'), true); }
      else if (e.type === 'sickLeave') { foley.emit('career.sick_call'); toast(life('sickLeave')); }
      else if (e.type === 'paidDayOff') toast(`วันนี้ ${p.name} ได้หยุดพิเศษ ไม่นับขาดงาน`);
      else if (e.type === 'carpool') { foley.emit(e.kind === 'warn' ? 'carpool.warn' : 'carpool.arrive'); toast(e.kind === 'warn' ? `${e.car}จะออกแล้ว! ${p.name} รีบขึ้นรถเร็ว` : `${e.car}มารับ ${p.name} แล้ว`, e.kind === 'warn'); }
      else if (e.type === 'newspaper') { foley.emit('job.newspaper'); toast('หนังสือพิมพ์มาส่งที่ตู้จดหมายหน้าบ้านแล้ว มีงานเปิดรับวันนี้'); }
      else if (e.type === 'friendDecay') toast(life('friendDecay') + (e.count > 1 ? ` (และอีก ${e.count - 1} คน)` : ''), true);
      else if (e.type === 'called') { foley.emit('talk'); scene.say(e.pid, `คุยกับ ${e.name}`, '#2f6b66'); }
      else if (e.type === 'freelanceCap') toast(`วันนี้ ${p.name} รับงานอิสระครบ ${baht(e.cap)} บ. แล้ว พรุ่งนี้ค่อยขายใหม่นะ`);
      else if (e.type === 'neighborFriend') { foley.emit('skill.up'); toast(`${e.name} กลายเป็นเพื่อนสนิทของบ้านแล้ว ☺`); }
      else if (e.type === 'neighborEnemy') { foley.emit('need.warn'); toast(`${e.name} กลายเป็นศัตรูกันแล้ว ⚡`, true); }
      else if (e.type === 'zodiacCompat') { const line = bark(data.narrative?.barks?.zodiac?.[e.compat > 0 ? 'good' : 'bad']); if (line) scene.say(e.pid, e.compat > 0 ? 'ถูกชะตา ★' : 'คลื่นไม่ตรง', e.compat > 0 ? '#2f6b66' : '#a42c22'); }
      else if (e.type === 'fightResult') { foley.emit('object.broken'); toast(`${p.name} ตบตีกับ ${e.name}: ${e.won ? 'ชนะ!' : 'แพ้จนหมดแรง'}`, !e.won); }
      else if (e.type === 'married') { foley.emit('wedding'); const msg = bark(data.narrative?.barks?.life?.proposeYes, null, { name: p.name, partner: e.name }) || `${p.name} แต่งงานกับ ${e.name} แล้ว! ย้ายเข้ามาอยู่ด้วยกัน ♥`; toast(msg); showMilestone({ iconId: 'heart', title: 'ยินดีด้วย! เข้าพิธีวิวาห์แล้ว', body: `${p.name} และ ${e.name} ย้ายมาสร้างครอบครัวด้วยกัน`, tag: 'ความทรงจำพิเศษ' }); scene.burst(p.x + .5, p.y + .5, 28); save(); }
      else if (e.type === 'proposeRejected') { foley.emit('need.warn'); toast(`${bark(data.narrative?.barks?.life?.proposeNo, null, { name: e.name }) || `${e.name} ปฏิเสธคำขอแต่งงาน`} (${e.reason})`, true); }
      else if (e.type === 'visitorGift') { toast(`${e.name} หิ้วของกินมาฝาก (+1 มื้อในตู้เย็น)`); }
      else if (e.type === 'routeFail') { scene.cue(e.pid, { kind: 'alert', icon: 'routeBlocked', duration: 2.2 }); if (e.x !== undefined && e.y !== undefined) scene.flashTile(e.x, e.y); }
      else if (e.type === 'autoHint') { scene.cue(e.pid, { kind: 'thought', icon: e.icon, duration: 1.3 }); }
      else if (e.type === 'socialFeedback') {
        const col = e.delta >= 0 ? '#1f8a4c' : '#c84232';
        scene.say(e.pid, e.symbol, col);
        if (e.mateId !== undefined) scene.say(e.mateId, e.symbol, col);
      }
      else if (e.type === 'fail') toast(`${p.name}: ${e.why}`, true); else if (e.type === 'talk') { foley.emit('talk'); if (e.topic) scene.cue(e.pid, { kind: 'speech', icon: e.topic, duration: 1.8 }); } else if (e.type === 'done') foley.emit(`done.${e.action}`, 'action.done');
      else if (e.type === 'day') { foley.emit('day'); toast(`วันที่ ${e.day} ${DAYS[e.day % 7]}`); if (save() === true) cloud.onDay(); riskDue = true; maybePetEvent(sel, 0.42); }
      else if (e.type === 'bill') { foley.emit('bill.due'); toast(`${bark(data.narrative?.barks?.life?.billDue) || 'บิลค่าน้ำค่าไฟมาแล้ว'} ${baht(e.amount)} บ. (ซองขาว · จ่ายใน ${e.daysLeft} วัน)`); }
      else if (e.type === 'billWarn') { foley.emit('need.warn'); toast(`บิลค้างจ่าย ${baht(e.amount)} บ. (ซอง${e.stage === 'yellow' ? 'เหลือง' : 'แดง'} · เหลือ ${e.daysLeft} วัน!)`, true); }
      else if (e.type === 'billPaid') { foley.emit('bill.paid'); toast(`จ่ายบิลเรียบร้อย (${baht(e.amount)} บ.)`); }
      else if (e.type === 'repo') { foley.emit('object.broken'); toast(e.count ? `ยึด${e.items.slice(0, 2).join(', ')}${e.count > 2 ? ` และอีก ${e.count - 2} ชิ้น` : ''} ใช้หนี้ ${baht(e.debt)} บ. ครบแล้ว` : `ไม่มีของให้ยึด หักเงินสดใช้หนี้ ${baht(e.debt)} บ.`, true); save(); }
      else if (e.type === 'serviceToggle') { const nm = data.balance.services?.[e.role]?.name || e.role; toast(e.active ? `จ้าง${nm}ประจำเรียบร้อย` : `ยกเลิกจ้าง${nm}แล้ว`); }
      else if (e.type === 'npcArrive') {
        const nb = data.narrative?.barks?.npc?.[e.role];
        if (e.role === 'police') { foley.emit('police.arrive'); toast(bark(nb?.arrive) || `${e.name} มาถึงหน้าบ้านแล้ว!`); }
        else if (!['burglar', 'ghost', 'clown', 'grim'].includes(e.role)) { foley.emit('service.arrive'); toast(bark(nb?.arrive) || `${e.name} มาถึงหน้าบ้านแล้ว`); }
      }
      else if (e.type === 'npcWork') {
        if (e.role === 'maid') foley.emit('maid.clean');
        else if (e.role === 'gardener') foley.emit('gardener.water');
      }
      else if (e.type === 'npcLeave') {
        const nb = data.narrative?.barks?.npc?.[e.role];
        if (e.role === 'maid' || e.role === 'gardener' || e.role === 'repairman') {
          const line = bark(nb?.leave); if (line) toast(line);
          if (e.role === 'maid') maybeEvent(ev => ev.trigger?.npc === 'maid', sel, 0.45);
        }
      }
      else if (e.type === 'servicePaid') { foley.emit('action.done'); toast(`จ่ายค่าจ้าง${e.name} ${baht(e.amount)} บ.${e.off ? ' (ลดให้คนกันเอง)' : ''}${e.skipped ? ` · เข้าไม่ถึง ${e.skipped} จุด ช่วยเปิดทางให้หน่อย` : ''}`, Boolean(e.skipped)); }
      else if (e.type === 'serviceIdle') toast(e.skipped ? `${e.name} เข้าไม่ถึง ${e.skipped} จุด เลยกลับไปก่อน ไม่คิดเงิน` : `${e.name} มาดูแล้วไม่มีงานค้าง ไม่คิดเงิน`, Boolean(e.skipped));
      else if (e.type === 'serviceShort') { foley.emit('need.warn'); toast(`เงินไม่พอจ่าย${e.name} (${baht(e.amount)} บ.) ${e.item ? `ขอ${e.item}ไปแทน` : e.paid ? `รับไปแค่ ${baht(e.paid)} บ.` : 'วันนี้ไม่ได้ค่าแรง'}${e.ended ? ' และขอเลิกสัญญา' : ''}`, true); save(); }
      else if (e.type === 'npcBlocked') { foley.emit('need.warn'); scene.say(e.id, 'ทางตัน', '#a42c22'); scene.flashTile(e.x, e.y); }
      else if (e.type === 'staffChat') { foley.emit('talk'); scene.say(e.id, `สนิท ${Math.round(e.bond)}`, '#1f6a45'); }
      else if (e.type === 'staffFriend') { foley.emit('memory'); toast(`สนิทกับ${e.name}แล้ว! ต่อไปทำงานไวขึ้นและลดราคาให้`); save(); }
      else if (e.type === 'mopped') foley.emit('maid.clean');
      else if (e.type === 'repoDue') { foley.emit('bill.due'); toast(`บิล ${baht(e.amount)} บ. เลยกำหนดแล้ว ถ้ายังไม่จ่าย เจ้าหน้าที่จะมายึดของ`, true); save(); }
      else if (e.type === 'repoTake') { foley.emit('object.sold'); scene.suck(e); }
      else if (e.type === 'babyWarn') { foley.emit('need.warn'); toast(`เตือนครั้งเดียว: น้อง${e.name} ถูกปล่อยนานเกินไป รีบป้อนนมหรืออุ้มก่อนเจ้าหน้าที่มารับ`, true); }
      else if (e.type === 'babySafe') { foley.emit('baby.care'); toast(`น้อง${e.name} ได้รับการดูแลแล้ว เจ้าหน้าที่กลับไปอย่างสบายใจ`); save(); }
      else if (e.type === 'falseAlarm') { foley.emit('bill.due'); toast(`โทรเรียกเล่นโดยไม่มีเหตุ ถูกปรับ ${baht(e.amount)} บ.`, true); save(); }
      else if (e.type === 'freelancePaid') maybeEvent(freelanceEvent(e.kind), e.pid, 0.45);
      else if (e.type === 'policeReport') toast('ตำรวจรับแจ้งความแล้ว ติดสัญญาณกันขโมยไว้จะจับได้คาหนังคาเขา');
      else if (e.type === 'policeFight') { foley.emit('object.broken'); scene.cloud(e.x, e.y, 10 / data.balance.minutesPerSecond / Math.max(1, speed) + .4); }
      else if (e.type === 'burglarGone') { foley.emit('burglar.steal'); toast(e.item ? `ขโมยหนีไปพร้อม${e.item} โทรแจ้งตำรวจได้ที่หน้าบริการ` : 'ขโมยหนีไปมือเปล่า', true); save(); }
      else if (e.type === 'fireReport') { toast(e.loss ? `สรุปไฟไหม้: เสียหาย ${baht(e.loss)} บ. ประกันช่วยคืน ${baht(e.back)} บ.` : 'ดับไฟทัน ไม่มีของเสียหาย', Boolean(e.loss)); save(); }
      else if (e.type === 'grimWaits') { foley.emit('need.warn'); toast(`ยังช่วย ${e.name} ได้! กดแถบยมทูตด้านบน`, true); }
      else if (e.type === 'ghostFridge') toast(`ผี ${e.ghostName} เปิดตู้เย็นหาของกิน`);
      else if (e.type === 'clownSob') { foley.emit('clown.sob'); toast(`${e.name} ตื่นเพราะตัวตลกร้องไห้โฮ`, true); }
      else if (e.type === 'clownCheered') toast('บ้านกลับมาอารมณ์ดี ตัวตลกยิ้มออกแล้วเดินกลับไปเอง');
      else if (e.type === 'clownCaught') { foley.emit('action.done'); toast('คนจับตัวตลกพาตัวตลกเศร้ากลับไปแล้ว'); save(); }
      else if (e.type === 'paintingBurned') { foley.emit('action.done'); toast('เผาภาพตัวตลกทิ้งแล้ว ตัวตลกไม่กลับมาอีก'); save(); }
      else if (e.type === 'alarmTriggered') { foley.emit('alarm.ring'); toast(bark(data.narrative?.barks?.life?.alarmTriggered) || 'สัญญาณกันขโมยดังลั่น! กำลังเรียกตำรวจ!', true); }
      else if (e.type === 'burglar') { foley.emit('burglar.arrive'); if (!e.hasAlarm) toast(bark(data.narrative?.barks?.npc?.burglar?.enter) || 'ขโมยแอบย่องเข้าบ้านตอนทุกคนหลับ!', true); }
      else if (e.type === 'burglarStole') { foley.emit('burglar.steal'); toast(bark(data.narrative?.barks?.npc?.burglar?.steal, null, { item: e.item }) || `ขโมยฉก ${e.item} (${baht(e.price)} บ.) หนีไปแล้ว!`, true); }
      else if (e.type === 'burglarCaught') { scene.calmDust(); foley.emit('burglar.caught'); toast(`${bark(data.narrative?.barks?.npc?.police?.catch) || 'ตำรวจจับขโมยได้แล้ว!'} ${e.returned ? `คืน ${e.returned} + ` : ''}รางวัลนำจับ +${baht(e.reward)} บ.`); maybeEvent(ev => ev.trigger?.npc === 'police', sel, 0.6); }
      else if (e.type === 'babyPlan') toast(`${e.name} กับ ${e.mate} จูงมือกันไปนั่งคุยที่เตียง`);
      else if (e.type === 'babyPlanOff') toast('อีกคนติดธุระ ไว้ชวนกันใหม่ได้');
      else if (e.type === 'expecting') { const m = sim.person(e.pid), h = data.balance.baby.termDays; foley.emit('memory'); showMilestone({ iconId: 'baby', title: `${e.name} ตั้งครรภ์แล้ว!`, body: `อีก ${h} วันเจ้าตัวน้อยจะมา ${freeCrib(sim) ? 'เปลพร้อมแล้ว' : 'เตรียมเปลไว้หนึ่งหลังนะ'}`, tag: 'ข่าวดี' }); if (m) scene.burst(m.x + .5, m.y + .5, 20); save(); }
      else if (e.type === 'bellyGrow') { toast(`ท้องของ${e.name}โตขึ้นแล้ว วันสุดท้ายหยุดงานพักอยู่บ้านได้`); save(); }
      else if (e.type === 'babyBorn') { foley.emit('baby.born'); const kid = `น้อง${e.name}`; showMilestone({ iconId: 'baby', title: `ต้อนรับ${kid}!`, body: `${e.born ? `ลูก${e.gender === 'f' ? 'สาว' : 'ชาย'}ของ ${e.parents.join(' และ ')}` : `${e.parents.join(' และ ')} รับเป็นลูกแล้ว`} ดูแล ${data.balance.baby.daysToChild} วันน้องจะโตเป็นวัยเด็ก`, tag: e.born ? 'คลอดแล้ว' : 'ลูกบุญธรรม', wait: true }); const o = sim.obj(e.id); if (o) scene.burst(o.x + .5, o.y + .5, 24); save(); }
      else if (e.type === 'babyCry') { foley.emit('baby.cry'); toast(bark(data.narrative?.barks?.family?.babyCry, null, { name: e.name }) || `น้อง${e.name} กำลังร้องไห้! แตะเปลเพื่อป้อนนมหรืออุ้มกล่อม`, true); }
      else if (e.type === 'babyCared') { foley.emit('baby.care'); toast(bark(data.narrative?.barks?.family?.[e.kind === 'feed' ? 'babyFeed' : 'babyRock'], null, { name: e.name }) || `ดูแลน้อง${e.name} เรียบร้อย (${e.kind === 'feed' ? 'ป้อนนมแล้ว' : 'กล่อมหลับแล้ว'})`); }
      else if (e.type === 'babyTaken') { foley.emit('need.warn'); toast(bark(data.narrative?.barks?.family?.babyTaken, null, { name: e.name }) || `นักสังคมสงเคราะห์มารับน้อง${e.name} ไปดูแลชั่วคราวเพราะไม่ได้รับการดูแล`, true); save(); }
      else if (e.type === 'babyGrowUp') { foley.emit('child.grow'); toast(bark(data.narrative?.barks?.family?.childGrow, null, { name: e.name }) || `น้อง${e.name} โตเป็นวัยเด็กแล้ว! เตรียมไปโรงเรียนได้เลย`); showMilestone({ iconId: 'school', title: `น้อง${e.name} โตเป็นวัยเด็กแล้ว!`, body: 'พร้อมขึ้นรถโรงเรียนและออกไปวิ่งเล่นในบ้านกระดาษ', tag: 'เติบโตอีกก้าว' }); const ch = sim.person(e.pid); if (ch) scene.burst(ch.x + .5, ch.y + .5, 28); save(); }
      else if (e.type === 'becameElder') { foley.emit('child.grow'); const msg = bark(data.narrative?.barks?.family?.becameElder, null, { name: e.name }) || `${e.name} เข้าสู่วัยชราแล้ว`; toast(msg); showMilestone({ iconId: 'heart', title: `${e.name} เข้าสู่วัยชรา`, body: msg, tag: 'ช่วงชีวิตใหม่', wait: true }); if (p && !p.away) scene.burst(p.x + .5, p.y + .5, 24); save(); }
      else if (e.type === 'grewAdult') { foley.emit('child.grow'); showMilestone({ iconId: 'folks', title: `${e.name} โตเป็นผู้ใหญ่แล้ว!`, body: bark(data.narrative?.barks?.family?.grewAdult, null, { name: e.name }) || 'เลือกงานเองได้แล้ว', tag: `อายุ ${LIFE.adultAt} ปี`, wait: true }); if (p && !p.away) scene.burst(p.x + .5, p.y + .5, 28); save(); }
      else if (e.type === 'farewellSoon') { foley.emit('memory'); showMilestone({ iconId: 'heart', title: `อยู่กับ ${e.name} ให้เต็มที่นะ`, body: bark(data.narrative?.barks?.family?.farewellSoon, null, { name: e.name }) || '', tag: `อีก ${e.days} วัน`, wait: true }); save(); }
      else if (e.type === 'passedAway') { foley.emit('grim.depart'); sel = 0; scene.select(0); if (!tray.hidden) closeTray(); showMilestone({ iconId: 'heart', title: `ลาก่อน ${e.name}`, body: bark(data.narrative?.barks?.family?.passedAway, null, { name: e.name, years: e.years }) || `${e.name} จากไปอย่างสงบในวัย ${e.years} ปี`, tag: 'อยู่ในความทรงจำ', wait: true }); save(); }
      else if (e.type === 'homeworkDone') { foley.emit('homework.done'); toast(bark(data.narrative?.barks?.family?.homeworkDone, null, { name: p?.name || '' }) || `${p?.name || 'เด็กน้อย'} ทำการบ้านเสร็จแล้ว! (เกรดปัจจุบัน ${e.grade})`); }
      else if (e.type === 'schoolReturn') { foley.emit('school.bus'); toast(`${e.name} กลับจากโรงเรียนแล้ว · เกรด ${e.grade}`); maybeEvent(ev => ev.trigger?.phase === 'school', e.pid, 0.55); }
      else if (e.type === 'schoolHonor') { foley.emit('school.bus'); toast(`${bark(data.narrative?.barks?.family?.gradeA, null, { name: e.name }) || `${e.name} สอบได้เกรด A!`} (+${baht(e.reward)} บ.)`); showMilestone({ iconId: 'tierStar', title: `${e.name} สอบได้เกรด A!`, body: 'ได้รับรางวัลนักเรียนดีเด่นจากโรงเรียน', tag: `+${baht(e.reward)} บ.` }); }
      else if (e.type === 'schoolWarn') { foley.emit('need.warn'); toast(bark(data.narrative?.barks?.family?.militarySchool, null, { name: e.name }) || `ครูโทรมาเตือนเรื่องเรียนของ ${e.name} (เกรด ${e.grade}) อย่าลืมทำการบ้านนะ`, true); }
      else if (e.type === 'rescue') { foley.emit('grim.saved'); toast(`หน่วยกู้ภัยช่วยดูแล ${e.name} ที่หิวจนหมดแรง${e.fee > 0 ? ` (ค่ารักษา ${baht(e.fee)} บ.)` : ' (ช่วยฟรีพร้อมเสบียงฉุกเฉิน)'}`, true); save(); }
      else if (e.type === 'grimArrive') { foley.emit('grim.arrive'); toast(bark(data.narrative?.barks?.npc?.grim?.arrive, null, { name: e.name }) || `ยมทูตกระดาษมาหา ${e.name} แล้ว! กดขอร้องยมทูตบนแถบด้านบนทันที!`, true); }
      else if (e.type === 'grimSpared') { foley.emit('grim.saved'); toast(bark(data.narrative?.barks?.npc?.grim?.mercy, null, { name: e.name, by: e.by }) || `${e.by} ขอร้องยมทูตสำเร็จ! ${e.name} ได้โอกาสกลับมาใช้ชีวิตต่อ`); save(); }
      else if (e.type === 'grimPleadFailed') { foley.emit('need.warn'); toast(`ยมทูตส่ายหน้า ไม่รับคำขอร้องของ ${e.by}...`, true); }
      else if (e.type === 'grimTook') { foley.emit('grim.depart'); sel = 0; scene.select(0); toast(bark(data.narrative?.barks?.npc?.grim?.reap, null, { name: e.name }) || `${e.name} จากไปอย่างสงบในวันที่ ${e.day} (บันทึกในความทรงจำบ้าน)`, true); save(); }
      else if (e.type === 'skill') { foley.emit('skill.up'); scene.say(e.pid, `${data.balance.skills[e.skill]} ${e.level}`, '#7a3f8a'); }
      else if (e.type === 'promoted') { foley.emit(e.max ? 'promoted.max' : 'promoted'); toast(`${p.name} ขึ้นเป็น ${e.title}${e.max ? ' ตำแหน่งสูงสุดของสายแล้ว ★' : ''}! โบนัส +${baht(e.bonus)} บ.${e.car ? ` · พรุ่งนี้มี${e.car}มารับ` : ''}`); showMilestone({ iconId: e.max ? 'tierStar' : 'bag', title: `${p.name} เลื่อนขั้นแล้ว!`, body: `${e.title}${e.max ? ' (ตำแหน่งสูงสุด ★)' : ''}${e.car ? ` · พรุ่งนี้มี${e.car}มารับ` : ''}`, tag: `โบนัส +${baht(e.bonus)} บ.` }); if (!p.away) scene.burst(p.x + .5, p.y + .5, e.max ? 30 : 18); save(); }
      else if (e.type === 'memory') { foley.emit('memory'); const m = data.memories.find(x => x.id === e.id); toast(`เก็บเข้าสมุด: ${m.title} +${baht(m.money)} บ.`); const w = sim.s.people.find(x => !x.away); if (w) scene.burst(w.x + .5, w.y + .5, 24); }
    }
    for (const p of sim.s.people) for (const n of data.balance.needs) { const k = p.id + n.id, low = p.needs[n.id] < 15; if (low && !warned[k] && !p.away) { foley.emit('need.warn'); const line = bark(needLines(data.narrative?.barks?.needLow?.[n.id], p)); toast(`${p.name}: ${line || { hunger: 'หิวมาก', energy: 'ง่วงมาก', clean: 'อยากอาบน้ำมาก', bladder: 'ปวดเข้าห้องน้ำมาก!', fun: 'เบื่อมาก', social: 'เหงามาก' }[n.id]}`, true, 4); } if (low) warned[k] = 1; else if (p.needs[n.id] > 35) warned[k] = 0; }
  }
  const coach = createCoach({ data, host: $('app'), hud, dock, tray, sheet, scene, opts, saveOpts, toast, still: reduced, sim: () => sim, build: () => build, sel: () => sel, target: () => target, slot: () => cur, crisis: () => crisis, playing: () => playing, footH });
  let last = performance.now(), ui = 0, auto = 0;
  const loop = now => {
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    if (playing && !hostPaused && !sheet.open && !build && speed && !coach.holds()) { const dtMin = dt * data.balance.minutesPerSecond * pace(); sim.realTick(dt); sim.advance(dtMin); if (communitySession?.lotId === 'paw_plaza') stepPlazaNpcs(communitySession, dtMin); events(); riskTime += dt; }
    if ((ui += dt) > .2) { ui = 0; if (playing && !hostPaused && !sheet.open) { if (build) sim.goalDirty = true; sim.checkGoals(); if (build || !speed) events(); } refresh(); syncAudioTime(); if (target?.me && !tray.hidden && !held) profile(); else if (target?.mailbox && !tray.hidden && !held) mailboxTray(); warnRisk(); }
    coach.frame(now);
    if ((auto += dt) > 10) { auto = 0; save(); }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  attachHostBridge({
    onPause: () => { hostPaused = true; save(); scene.pause(); audio.handleVisibility(true); },
    onResume: () => { hostPaused = false; scene.resume(); audio.handleVisibility(hostMuted); syncMusic(); checkUpdate(); },
    onMute: (muted) => { hostMuted = Boolean(muted); audio.handleVisibility(hostMuted || hostPaused); },
  });
  addEventListener('pagehide', () => { save(); cloud.onHide(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); cloud.onHide(); } else cloud.onShow(); });
  addEventListener('resize', pads);
  addEventListener('error', () => { try { save(); } catch {} });
  addEventListener('unhandledrejection', () => { try { save(); } catch {} });
  scene.quality.setMode(q.get('quality') || opts.quality || 'auto', performance.now());
  title(false);
  cloud.start();
  if (q.has('debug')) window.life = { coach, cloud, get sim() { return sim; }, scene, slots, town, audio, music, album, get slot() { return cur; }, get speed() { return speed; }, get pace() { return pace(); }, get build() { return build; }, save, showMilestone, ghost: type => setGhost({ type, ...freeSpot(type) }) };
  reportLoading(100);
  window.ready = true;
}
reportLoading(1);
main().catch(err => { console.error(err); boot.hidden = false; boot.innerHTML = '<div class="boot-card"><span class="boot-tape" aria-hidden="true"></span><b class="boot-title">กางฉากไม่สำเร็จ</b><small class="boot-tip">ลองเปิดใหม่อีกครั้ง (เซฟเดิมไม่หาย)</small><button onclick="location.reload()">ลองใหม่</button></div>'; });
