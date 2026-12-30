// Family Photo Album UI templates (pure HTML strings matching src/ui/album.css; main.js owns state & actions).
import { icon } from '../render/icons.js';
import { ALBUM_MAX_CAPTION, ALBUM_MAX_PHOTOS } from '../../core/album.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const EMPTY_POLAROID_SVG = `
<svg viewBox="0 0 120 100" width="118" height="98" aria-hidden="true">
  <g transform="translate(14 14) rotate(-6)">
    <rect x="0" y="0" width="76" height="78" rx="4" fill="#fffdf7" stroke="#d9c6a3" stroke-width="1.8"/>
    <rect x="7" y="7" width="62" height="46" rx="2" fill="#dce5d8"/>
    <path d="M12 45 L30 28 L44 40 L54 32 L64 45 Z" fill="#90b08d" opacity="0.7"/>
    <circle cx="53" cy="20" r="5" fill="#f0c25c"/>
    <rect x="24" y="-6" width="28" height="10" rx="1.5" fill="#8bb8a7" opacity="0.85" transform="rotate(-3 38 0)"/>
  </g>
  <g transform="translate(40 16) rotate(7)">
    <rect x="0" y="0" width="68" height="72" rx="4" fill="#fffdf7" stroke="#d9c6a3" stroke-width="1.8"/>
    <rect x="6" y="6" width="56" height="42" rx="2" fill="#efe2c8"/>
    <path d="M25 27a6 6 0 1 0 12 0a6 6 0 1 0-12 0 M20 22h4l2-3h10l2 3h4v14H20z" fill="none" stroke="#b84f36" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="20" y="-5" width="28" height="10" rx="1.5" fill="#f0c25c" opacity="0.88" transform="rotate(3 34 0)"/>
  </g>
</svg>`;

export function albumGalleryHtml({ photos = [], max = ALBUM_MAX_PHOTOS, available = true, inBook = false }) {
  const full = photos.length >= max;
  const header = inBook
    ? `<div class="alb-bar"><div class="row" style="justify-content:space-between;align-items:center"><span class="alb-sub" style="text-align:left">เก็บภาพบ้านกระดาษไว้ดูย้อนหลังได้สูงสุด ${max} รูป</span><span class="alb-count-pill${full ? ' is-full' : ''}">${photos.length} / ${max} รูป</span></div><button type="button" class="main alb-snap-btn" data-act="albumSnap">${icon('camera', 22)}<span>ถ่ายภาพตอนนี้</span></button></div>`
    : `<div class="head alb-head"><h2>อัลบั้มครอบครัว</h2><span class="alb-count-pill${full ? ' is-full' : ''}">${photos.length} / ${max} รูป</span><button type="button" class="sq" data-act="shut" aria-label="ปิด">${icon('close')}</button></div><div class="alb-bar"><button type="button" class="main alb-snap-btn" data-act="albumSnap">${icon('camera', 22)}<span>ถ่ายภาพตอนนี้</span></button></div>`;

  if (!available) {
    return `${inBook ? '' : `<div class="head alb-head"><h2>อัลบั้มครอบครัว</h2><button type="button" class="sq" data-act="shut" aria-label="ปิด">${icon('close')}</button></div>`}<div class="alb-empty"><div class="alb-empty-art">${EMPTY_POLAROID_SVG}</div><h3>เบราว์เซอร์นี้ไม่รองรับที่เก็บภาพ</h3><p>ลองเปิดนอกโหมดส่วนตัวเพื่อเก็บภาพลงอัลบั้มครอบครัวครับ</p></div>`;
  }

  if (!photos.length) {
    return `${inBook ? '' : `<div class="head alb-head"><h2>อัลบั้มครอบครัว</h2><span class="alb-count-pill">0 / ${max} รูป</span><button type="button" class="sq" data-act="shut" aria-label="ปิด">${icon('close')}</button></div>`}<div class="alb-empty"><div class="alb-empty-art">${EMPTY_POLAROID_SVG}</div><h3>ยังไม่มีภาพในอัลบั้ม</h3><p>เก็บช่วงเวลาอบอุ่นของบ้านกระดาษไว้ดูย้อนหลังได้สูงสุด ${max} รูป ลองถ่ายภาพแรกกันเลย</p><button type="button" class="main alb-snap-btn" data-act="albumSnap">${icon('camera', 22)}<span>ถ่ายภาพแรกเลย</span></button></div>`;
  }

  return `${header}<div class="alb-grid">${photos.map((p) => `
    <button type="button" class="alb-card" data-act="albumOpen" data-id="${esc(p.id)}">
      <span class="alb-shot"><img src="${esc(p.dataUrl)}" alt="${esc(p.caption || `ภาพความทรงจำวันที่ ${p.day}`)}" width="320" height="240" loading="lazy"></span>
      <span class="alb-meta">
        <span class="alb-date">วันที่ ${p.day}</span>
        <span class="alb-cap${p.caption ? '' : ' is-empty'}">${esc(p.caption || 'แตะเพื่อเขียนบันทึก...')}</span>
      </span>
    </button>`).join('')}</div>`;
}

export function albumDetailHtml(photo) {
  const cap = photo.caption || '';
  const len = cap.length;
  return `<div class="head alb-head">
      <button type="button" class="sq" data-act="albumBack" aria-label="กลับไปหน้าอัลบั้ม">${icon('prev')}</button>
      <h2>บันทึกความทรงจำ</h2>
      <button type="button" class="sq" data-act="shut" aria-label="ปิด">${icon('close')}</button>
    </div>
    <div class="alb-detail">
      <div class="alb-hero">
        <div class="alb-hero-shot"><img src="${esc(photo.dataUrl)}" alt="${esc(cap || `ภาพวันที่ ${photo.day}`)}" width="320" height="240"></div>
        <div class="alb-stamps">
          <span class="alb-stamp is-day">วันที่ ${photo.day}</span>
          ${photo.lotName ? `<span class="alb-stamp is-lot">${icon('home', 16)}<span>${esc(photo.lotName)}</span></span>` : ''}
        </div>
      </div>
      <div class="alb-editor">
        <div class="alb-label-row">
          <label for="albCaption">แคปชันใต้ภาพ</label>
          <span class="alb-char-count${len >= ALBUM_MAX_CAPTION - 10 ? ' is-near' : ''}" id="albCharCount">${len} / ${ALBUM_MAX_CAPTION}</span>
        </div>
        <textarea id="albCaption" class="alb-input" maxlength="${ALBUM_MAX_CAPTION}" rows="2" placeholder="เขียนเล่าเรื่องราวของภาพนี้...">${esc(cap)}</textarea>
      </div>
      <div class="alb-actions">
        <button type="button" class="main alb-save" data-act="albumSaveCap" data-id="${esc(photo.id)}">${icon('check', 20)}<span>บันทึกแคปชัน</span></button>
        <div class="alb-actions-sub">
          <button type="button" class="alb-dl" data-act="albumDownload" data-id="${esc(photo.id)}">${icon('download', 20)}<span>ดาวน์โหลดรูป</span></button>
          <button type="button" class="danger alb-del" data-act="albumDelete" data-id="${esc(photo.id)}">${icon('trash', 20)}<span>ลบรูป</span></button>
        </div>
      </div>
    </div>`;
}
