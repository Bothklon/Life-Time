// Title screen, family slots and picture/sound settings. Returns HTML only: main.js owns the state and the buttons.
import { icon } from '../render/icons.js';
import { mapPinSvg } from './map-art.js';

const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), baht = n => Math.round(n).toLocaleString('en-US');
const gear = '<svg class="ic" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const dots = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><g fill="currentColor"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></g></svg>';
export const CAST = 4; // faces shown for one family
export const QUALITY = [['auto', 'อัตโนมัติ'], ['sharp', 'คมชัด'], ['smooth', 'สมดุล'], ['saver', 'ประหยัดเครื่อง']];

export function playedAt(at, now = Date.now()) {
  if (!at) return 'ย้ายมาจากเซฟเดิม';
  const d = new Date(at), midnight = new Date(now).setHours(0, 0, 0, 0), two = n => String(n).padStart(2, '0');
  if (at >= midnight) return `เล่นล่าสุดวันนี้ ${two(d.getHours())}:${two(d.getMinutes())}`;
  const days = Math.ceil((midnight - at) / 864e5);
  return days === 1 ? 'เล่นล่าสุดเมื่อวาน' : days < 31 ? `เล่นล่าสุด ${days} วันก่อน` : `เล่นล่าสุด ${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear() + 543}`;
}
export const lotOf = (lots, id) => lots.find(l => l.id === (id || 'lot_starter')) || lots[0] || {};

// list = slots.list(), last = slot to continue
export function titleHtml({ list, last, lots, version, cloud = '' }) {
  const used = list.filter(x => x.state !== 'empty').length, s = last >= 0 ? list[last].data : null;
  const families = `<button data-act="families">${icon('folks')}ครอบครัว ${used}/${list.length}</button>`, settings = `<button data-act="settings">${gear}ตั้งค่า</button>`;
  const body = s
    ? `<h2${s.familyName.length > 12 ? ' class="is-long"' : ''}>ครอบครัว${esc(s.familyName)}</h2><p class="sub">วันที่ ${s.day} · ${esc(lotOf(lots, s.lotId).name)}</p><button class="main ttl-go" data-act="resume">เล่นต่อ</button><div class="ttl-two">${families}${settings}</div>`
    : used
      ? `<h2>ครอบครัวของฉัน</h2><p class="sub">มีเซฟที่ยังเปิดไม่ได้ แตะเพื่อดูรายละเอียด</p><button class="main ttl-go" data-act="families">เลือกครอบครัว</button><div class="ttl-two">${families}${settings}</div>`
      : `<h2>เริ่มจากคนแรกของบ้าน</h2><p class="sub">สร้างสมาชิก เลือกที่ดิน แล้วย้ายเข้าได้เลย</p><button class="main ttl-go" data-act="new">สร้างครอบครัว</button><div class="ttl-two"><button data-act="importSave">${icon('book')}นำเข้าเซฟ</button>${settings}</div>`;
  return `<div class="ttl-logo"><h1 aria-label="Life Time"><i style="--c:#c23b2a;--y:-3px;--r:-4deg">L</i><i style="--c:#24406e;--y:2px;--r:3deg">i</i><i style="--c:#f2b632;--y:-1px;--r:-2deg;--t:#2b1d2e">f</i><i style="--c:#1f6f6a;--y:3px;--r:4deg">e</i><i class="sp"></i><i style="--c:#24406e;--y:1px;--r:3deg">T</i><i style="--c:#c23b2a;--y:-3px;--r:-3deg">i</i><i style="--c:#1f6f6a;--y:2px;--r:2deg">m</i><i style="--c:#f2b632;--y:-2px;--r:-5deg;--t:#2b1d2e">e</i></h1><p>ชีวิตเล็กๆ ในบ้านกระดาษ</p></div><div class="ttl-foot"><div class="ttl-cast" aria-hidden="true">${(s?.people || []).slice(0, CAST).map(() => '<canvas></canvas>').join('')}</div>${body}${cloud}<div class="ttl-meta"><span>v${version}</span><button data-act="quickGuide">คู่มือ</button></div></div>`;
}

export function familiesHtml({ list, last, current, lots, note, townCounts = {}, cloud = '' }) {
  const full = list.every(x => x.state !== 'empty');
  const card = x => {
    if (x.state === 'empty') return `<button class="sv-empty" data-act="new" data-slot="${x.slot}">${icon('plus')}สร้างครอบครัวใหม่</button>`;
    const more = name => `<button class="sv-more" data-act="slotMenu" data-slot="${x.slot}" aria-label="จัดการ${esc(name)}">${dots}</button>`;
    if (x.state !== 'ok') return `<div class="sv-card is-bad"><button class="sv-play" data-act="slotMenu" data-slot="${x.slot}"><span class="sv-lot">${icon('close')}</span><span><b>เปิดเซฟนี้ไม่ได้</b><small>${x.state === 'newer' ? 'มาจากเกมรุ่นใหม่กว่า ลองรีเฟรชหน้าเกม' : 'ข้อมูลในเซฟเสียหาย'}</small></span></button>${more('เซฟที่เปิดไม่ได้')}</div>`;
    const s = x.data, lot = lotOf(lots, s.lotId), mark = x.slot === current ? 'กำลังเล่น' : current < 0 && x.slot === last ? 'เล่นล่าสุด' : '', tc = townCounts[x.slot] || 1;
    return `<div class="sv-card ${mark ? 'is-last' : ''}"><button class="sv-play" data-act="playSlot" data-slot="${x.slot}"><span class="sv-lot">${mapPinSvg({ kind: lot.kind, shape: lot.shape, color: lot.color })}</span><span><b>${esc(s.familyName)}${tc > 1 ? ` · ย่าน ${tc} บ้าน` : ''}</b><small>วันที่ ${s.day} · ${baht(s.money)} บ.</small><small>${esc(lot.name)}</small><small>${playedAt(x.at)}</small><span class="sv-heads" data-slot="${x.slot}">${s.people.slice(0, CAST).map(() => '<canvas></canvas>').join('')}</span></span></button>${more(`ครอบครัว${s.familyName}`)}${mark ? `<span class="sv-tag">${mark}</span>` : ''}</div>`;
  };
  return `<p class="note${note?.bad ? ' bad' : ''} sv-note">${note?.text || (full ? 'ครบ 4 ครอบครัวแล้ว ถ้าอยากสร้างใหม่ เลือกลบหนึ่งครอบครัวก่อน' : 'แตะครอบครัวเพื่อเล่นต่อ แต่ละบ้านแยกเซฟกัน')}</p><div class="sv-list">${list.map(card).join('')}</div>${full ? '' : `<button class="sv-import" data-act="importSave">${icon('book')}นำเข้าเซฟลงช่องว่าง</button>`}${cloud}`;
}

export function slotMenuHtml(x) {
  const name = x.data ? `ครอบครัว${esc(x.data.familyName)}` : 'เซฟที่เปิดไม่ได้';
  return { name, body: `<p class="note">${x.data ? `วันที่ ${x.data.day} · สมาชิก ${x.data.people.length} คน · ${baht(x.data.money)} บ.` : x.state === 'newer' ? 'เซฟนี้มาจากเกมรุ่นใหม่กว่า ลองรีเฟรชหน้าเกมก่อน' : 'ข้อมูลเสียหายจนเกมอ่านไม่ได้ ดาวน์โหลดเก็บไว้ก่อนลบได้'}</p><div class="sv-acts"><button class="wide" data-act="exportSave" data-slot="${x.slot}">${icon('download', 20)}ดาวน์โหลดไฟล์สำรอง</button><button class="wide danger" data-act="wipe" data-slot="${x.slot}">${icon('trash')}ลบครอบครัวนี้</button></div><div class="foot"><button data-act="families">กลับ</button></div>` };
}
export function wipeHtml(x) {
  const s = x.data;
  return `<h2>${s ? `ลบครอบครัว${esc(s.familyName)}จริงไหม` : 'ลบเซฟนี้จริงไหม'}</h2><div class="danger-bar">${s ? `บ้านที่เล่นมาแล้ว ${s.day} วัน พร้อมสมาชิก ${s.people.length} คน เงิน และของทั้งหมดจะหายไป` : 'เซฟที่เปิดไม่ได้จะถูกลบออกจากช่องนี้'} กู้คืนไม่ได้</div><p class="note">ครอบครัวอื่นไม่ถูกแตะต้อง</p><div class="foot"><button data-act="slotMenu" data-slot="${x.slot}">เก็บไว้</button><button class="danger-solid" data-act="wipeYes" data-slot="${x.slot}">ลบเลย</button></div>`;
}

export const sw = (act, name, note, on, off) => `<div class="set-row sw"><span><b>${name}</b>${note ? `<small>${note}</small>` : ''}</span><button class="switch" role="switch" data-act="${act}" aria-checked="${on}" aria-label="${name}" ${off ? 'disabled' : ''}><i></i></button></div>`;
const LEVELS = [['off', 'ปิด'], ['soft', 'เบา'], ['normal', 'ปกติ']];
const vol = (k, name, note, now) => `<div class="set-row"><b>${name}</b><small>${note}</small><div class="seg" role="group" aria-label="ความดัง${name}">${LEVELS.map(([v, n]) => `<button data-act="level" data-k="${k}" data-v="${v}" aria-pressed="${now === v}">${n}</button>`).join('')}</div></div>`;
// The same picture & split sound rows on the title and in the game.
export const pictureSoundHtml = ({ quality, calm, systemCalm, sfx = 'normal', music = 'normal' }) => `<div class="set-row"><b>ความคมของภาพ</b><small>อัตโนมัติจะเลือกให้พอดีกับเครื่อง</small><div class="seg seg-4">${QUALITY.map(([k, n]) => `<button data-act="quality" data-k="${k}" aria-pressed="${quality === k}">${n}</button>`).join('')}</div></div>${sw('calm', 'ลดการเคลื่อนไหว', systemCalm ? 'เครื่องนี้ตั้งลดการเคลื่อนไหวไว้แล้ว ปิดจังหวะภาพกระตุกและลดเอฟเฟกต์ให้เอง' : 'ปิดจังหวะภาพกระตุกและลดเอฟเฟกต์ สำหรับคนเวียนหัวง่าย', calm, systemCalm)}${vol('sfx', 'เสียงเอฟเฟกต์', 'เสียงกดปุ่ม ของใช้ และบรรยากาศในบ้าน', sfx)}${vol('music', 'เพลงประกอบ', 'เพลงหน้าแรก แต่งตัว สร้างบ้าน และแผนที่ย่าน', music)}`;
