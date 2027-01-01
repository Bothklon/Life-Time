// UI templates for Community Lots, Trip Picker, Pet Shop Counter (with live collar try-on), and Kennel Pet Sheet (v0.9.1).
import { icon } from '../render/icons.js';
import { petConfig } from '../logic/pets.js';
import {
  communityCopy,
  communityLots,
  isSundayContestWindow,
  kennelBarkFor,
  plazaBuskStatus,
  plazaFoodItems,
  plazaLuckyStatus,
  shopItems,
  travelBlockedReason,
  travelCandidates,
  validateTravelParty,
} from '../logic/community.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const baht = n => Math.round(n || 0).toLocaleString('en-US');

export function townTabsHtml(activeTown = 'paper', data = null, actName = 'mapTown') {
  const copy = communityCopy(data);
  const paperLabel = copy.towns?.paper?.short || 'บ้านกระดาษ';
  const pawLabel = copy.towns?.paw?.short || 'เมืองอุ้งเท้า';
  return `<div class="comm-tabs town-tabs" role="tablist" aria-label="เลือกเมือง">
    <button role="tab" data-act="${esc(actName)}" data-k="paper" aria-selected="${activeTown === 'paper'}">${esc(paperLabel)}</button>
    <button role="tab" data-act="${esc(actName)}" data-k="paw" aria-selected="${activeTown === 'paw'}">${esc(pawLabel)}</button>
  </div>`;
}

export function communityLotDetailHtml(lot, homeSim, data, { inCommunity = false, currentLotId = null } = {}) {
  const blocked = !inCommunity ? travelBlockedReason(homeSim) : null;
  const sundayLive = isSundayContestWindow(homeSim);
  const isHere = inCommunity && currentLotId === lot.id;
  const isSoon = !lot.open;
  const liveBadge = lot.id === 'paw_park' && sundayLive && !isHere ? 'เวทีประกวดเปิด!' : null;
  const badge = isHere ? 'อยู่ที่นี่แล้ว' : (liveBadge || lot.badge || (isSoon ? 'เปิดเร็วๆ นี้' : 'เปิดให้บริการ'));
  const sizeLabel = lot.size ? `${lot.size.cols}×${lot.size.rows} ช่อง` : '';
  let btnHtml = '';
  if (isSoon) {
    btnHtml = `<button class="comm-go-btn" disabled>เปิดเร็วๆ นี้</button>`;
  } else if (isHere) {
    btnHtml = `<button class="main comm-go-btn" data-act="commReturnHome">${icon('home', 18)} กลับบ้าน</button>`;
  } else if (inCommunity) {
    btnHtml = `<button class="main comm-go-btn" data-act="commReturnHome">${icon('home', 18)} กลับบ้านก่อนค่อยเปลี่ยนสถานที่</button>`;
  } else {
    btnHtml = `<button class="main comm-go-btn" data-act="commTripOpen" data-id="${esc(lot.id)}" ${blocked ? 'disabled' : ''}>${icon('paw', 18)} ${esc(lot.btn || 'พาน้องไปเที่ยว')}</button>`;
  }
  return `<div class="lot-top"><b>${esc(lot.name)}</b><span class="lot-badge comm${isSoon ? ' lock' : ''}">${esc(badge)}</span></div>
    <div class="lot-meta-row"><span class="lot-size-chip is-comm">ย่านชุมชน${sizeLabel ? ` · ${esc(sizeLabel)}` : ''}</span>${lot.id === 'paw_park' ? '<span class="lot-size-chip">ฝึกทริก +25%</span>' : ''}</div>
    <small>${esc(lot.tagline || '')}</small>
    ${blocked && !isSoon ? `<p class="note bad" style="margin:6px 0 0">${esc(blocked)}</p>` : ''}
    <div class="row" style="margin-top:8px">${btnHtml}</div>`;
}

export function communityTabsHtml(activeTab = 'home') {
  return `<div class="comm-tabs" role="tablist">
    <button role="tab" data-act="mapTab" data-k="home" aria-selected="${activeTab === 'home'}">ย่านบ้านพัก</button>
    <button role="tab" data-act="mapTab" data-k="community" aria-selected="${activeTab === 'community'}">ย่านชุมชน</button>
  </div>`;
}

export function communityTabHtml(homeSim, data, { inCommunity = false, currentLotId = null } = {}) {
  const lots = communityLots(data);
  const blocked = !inCommunity ? travelBlockedReason(homeSim) : null;
  const copy = communityCopy(data);

  const sundayLive = isSundayContestWindow(homeSim);
  const cards = lots.map(lot => {
    const isHere = inCommunity && currentLotId === lot.id;
    const isSoon = !lot.open;
    const liveBadge = lot.id === 'paw_park' && sundayLive && !isHere ? 'เวทีประกวดเปิด!' : null;
    const badge = isHere ? 'อยู่ที่นี่แล้ว' : (liveBadge || lot.badge || (isSoon ? 'เร็วๆ นี้' : 'เปิดให้บริการ'));
    let btnHtml = '';
    if (isSoon) {
      btnHtml = `<button class="comm-go-btn" disabled>เปิดเร็วๆ นี้</button>`;
    } else if (isHere) {
      btnHtml = `<button class="main comm-go-btn" data-act="commReturnHome">${icon('home', 18)} กลับบ้าน</button>`;
    } else {
      btnHtml = `<button class="main comm-go-btn" data-act="commTripOpen" data-id="${esc(lot.id)}" ${blocked ? 'disabled' : ''}>${icon('paw', 18)} ${esc(lot.btn || 'พาน้องไปเที่ยว')}</button>`;
    }
    return `<div class="comm-lot-card${isSoon ? ' is-soon' : ''}">
      <div class="comm-lot-head">
        <div class="comm-lot-title">${icon(lot.icon || 'shop', 22)}<b>${esc(lot.name)}</b></div>
        <span class="comm-lot-badge${isSoon ? ' is-soon' : ''}">${esc(badge)}</span>
      </div>
      <p class="comm-lot-desc">${esc(lot.tagline || '')}</p>
      ${btnHtml}
    </div>`;
  }).join('');

  return `${blocked ? `<p class="note bad" style="margin-bottom:8px">${esc(blocked)}</p>` : ''}
    <div class="comm-lot-list">${cards}</div>
    <p class="note">${esc(copy.tabNote || 'ขณะเที่ยวย่านชุมชน เวลาและคนที่อยู่บ้านจะพักรอให้อัตโนมัติ เงินและของฝากติดตัวกลับบ้านจริง')}</p>`;
}

export function tripModalHtml(homeSim, data, { lotId = 'pet_shop', visitLotId = null, visitTitle = '', pickedPeople = [], pickedPets = [] } = {}) {
  const rawVisit = String(visitTitle || 'เพื่อนบ้าน').trim();
  const visitLabel = rawVisit.startsWith('บ้าน') ? rawVisit : `บ้าน${rawVisit}`;
  const lot = visitLotId
    ? { id: `visit_${visitLotId}`, name: visitLabel, btn: 'ไปเที่ยวบ้านนี้' }
    : (communityLots(data).find(l => l.id === lotId) || communityLots(data)[0]);
  const copy = communityCopy(data);
  const cands = travelCandidates(homeSim);
  const check = validateTravelParty(homeSim, pickedPeople, pickedPets);
  const safeNote = copy.tripModal?.safeNote || 'เวลาและคนที่อยู่บ้านจะพักรอ ไม่ต้องห่วงไฟไหม้หรือขโมย';

  const peopleHtml = cands.people.map(p => {
    const on = pickedPeople.includes(p.id);
    const sub = !p.allowed ? p.reason : (p.age === 'child' ? 'เด็ก' : p.age === 'elder' ? 'ผู้สูงวัย' : 'ผู้ใหญ่');
    return `<button class="trip-pick${!p.allowed ? ' is-blocked' : ''}" data-act="tripTogglePerson" data-i="${p.id}" aria-pressed="${on}" ${p.allowed ? '' : 'disabled'}>
      <span class="trip-pick-ava"><canvas data-trip-face="${p.id}" width="34" height="34"></canvas></span>
      <span class="trip-pick-info"><b>${esc(p.name)}</b><small>${esc(sub)}</small></span>
    </button>`;
  }).join('');

  const petsHtml = cands.pets.length
    ? `<div class="trip-grid">${cands.pets.map(pet => {
        const on = pickedPets.includes(pet.id);
        return `<button class="trip-pick" data-act="tripTogglePet" data-id="${esc(pet.id)}" aria-pressed="${on}">
          <span class="trip-pick-ava"><canvas data-pet-ava="${esc(pet.id)}" width="34" height="34"></canvas></span>
          <span class="trip-pick-info"><b>${esc(pet.name)}</b><small>${pet.species === 'cat' ? 'แมว' : 'สุนัข'}</small></span>
        </button>`;
      }).join('')}</div>`
    : `<p class="note">ยังไม่มีสัตว์เลี้ยงในบ้าน — แวะไปดูน้องหมา-น้องแมวที่คอกร้านสี่ขาได้เลย!</p>`;

  return `<div class="head"><h2>${esc(copy.tripModal?.title || 'พาน้องไปเที่ยว')} · ${esc(lot.hudName || lot.name)}</h2><button class="sq" data-act="closeSheet" aria-label="ปิด">${icon('close', 18)}</button></div>
    <div class="trip-safe-note">${icon('shield', 18)}<span>${esc(safeNote)}</span></div>
    <div class="trip-sec-h">เลือกชาว LT ที่จะไปด้วย (ต้องมีผู้ใหญ่อย่างน้อย 1 คน)</div>
    <div class="trip-grid">${peopleHtml}</div>
    ${cands.hasCribBaby ? '<p class="note" style="margin-bottom:6px">น้องทารกในเปลจะพักผ่อนรออยู่ที่บ้านอย่างปลอดภัย</p>' : ''}
    <div class="trip-sec-h">พาสัตว์เลี้ยงไปด้วย (${pickedPets.length}/${cands.pets.length} ตัว)</div>
    ${petsHtml}
    ${!check.ok ? `<p class="note bad">${esc(check.reason)}</p>` : ''}
    <div class="foot">
      <button data-act="openCommunityTab">ย้อนกลับ</button>
      <button class="main" data-act="tripConfirm" ${check.ok ? '' : 'disabled'}>${icon('paw', 18)} ออกเดินทาง</button>
    </div>`;
}

export function shopPreviewTarget(session, previewPetId = null, tryCollarId = null) {
  const cs = session?.sim?.s;
  const hs = session?.homeSim?.s;
  const brought = (cs?.pets || []).filter(p => !p.kennel);
  const homePets = (hs?.pets || []).filter(p => !p.kennel);
  const kennel = (cs?.pets || []).filter(p => p.kennel);
  const candidates = brought.length ? brought : (homePets.length ? homePets : kennel.slice(0, 2));
  const base = candidates.find(p => p.id === previewPetId) || candidates[0] || {
    id: '__sample__',
    name: 'น้องตัวอย่าง',
    species: 'dog',
    breed: 'corgi',
    coat: 0,
    collar: 0,
    ageDays: 5,
  };
  const previewPet = { ...base, collar: tryCollarId !== null ? tryCollarId : (base.collar ?? 0) };
  return { candidates, base, previewPet };
}

export function shopCounterModalHtml(session, data, { previewPetId = null, tryCollarId = null } = {}) {
  const cs = session.sim.s;
  const items = shopItems(data);
  const ps = cs.petShow || {};
  const ownedCollars = ps.shopCollars || [];
  const premQty = ps.premiumTreats || 0;
  const { candidates, base, previewPet } = shopPreviewTarget(session, previewPetId, tryCollarId);

  const tryingItem = tryCollarId !== null ? items.find(it => it.collarId === tryCollarId) : null;
  const petNameSpan = `<span class="shop-pet-name">${esc(base.name)}</span>`;
  const previewCapHtml = tryingItem
    ? `ลองสวม "${esc(tryingItem.name)}" ให้ ${petNameSpan}`
    : `${petNameSpan} · แตะ "ลองสวม" เพื่อดูปลอกคอสดๆ`;

  const swHtml = candidates.length > 1
    ? `<div class="shop-pet-sw">${candidates.map(p => `<button data-act="shopPreviewPet" data-id="${esc(p.id)}" aria-pressed="${p.id === base.id}">${esc(p.name)}</button>`).join('')}</div>`
    : '';

  const cardsHtml = items.map(it => {
    const poor = cs.money < it.price;
    if (it.kind === 'treat') {
      const full = premQty >= (it.maxQty || 20);
      return `<div class="shop-item">
        <div class="shop-item-top">
          <div><b>${esc(it.name)}</b><small>${esc(it.hint)}</small></div>
          <span class="shop-stock-pill">มี ${premQty}/${it.maxQty || 20}</span>
        </div>
        <div class="shop-item-acts">
          <button class="main" data-act="shopBuy" data-id="${esc(it.id)}" ${poor || full ? 'disabled' : ''}>${full ? 'พกเต็ม 20 ชิ้นแล้ว' : poor ? `เงินไม่พอ (${baht(it.price)}\u00A0บ.)` : `ซื้อ ${baht(it.price)}\u00A0บ.`}</button>
        </div>
      </div>`;
    }
    const owned = ownedCollars.includes(it.collarId);
    const trying = tryCollarId === it.collarId;
    const canEquip = owned && !base.kennel && base.id !== '__sample__';
    return `<div class="shop-item${trying ? ' is-trying' : ''}">
      <div class="shop-item-top">
        <div><b>${esc(it.name)}</b><small>${esc(it.hint)}</small></div>
        <span class="shop-stock-pill">${owned ? 'มีแล้ว ✓' : `${baht(it.price)}\u00A0บ.`}</span>
      </div>
      <div class="shop-item-acts">
        <button data-act="shopTryCollar" data-i="${it.collarId}" aria-pressed="${trying}">${trying ? 'กำลังลองสวม' : 'ลองสวม'}</button>
        ${owned
          ? `<button class="main" data-act="shopEquipCollar" data-id="${esc(base.id)}" data-i="${it.collarId}" ${canEquip ? '' : 'disabled'}>${canEquip ? `สวมให้ ${esc(base.name)}` : 'ปลดล็อกแล้ว'}</button>`
          : `<button class="main" data-act="shopBuy" data-id="${esc(it.id)}" ${poor ? 'disabled' : ''}>${poor ? `เงินไม่พอ (${baht(it.price)}\u00A0บ.)` : `ซื้อ ${baht(it.price)}\u00A0บ.`}</button>`}
      </div>
    </div>`;
  }).join('');

  return `<div class="head"><h2>${icon('shop', 20)} เคาน์เตอร์ร้านสี่ขา</h2><button class="sq" data-act="closeSheet" aria-label="ปิด">${icon('close', 18)}</button></div>
    <p class="note" style="margin-bottom:8px">ยินดีต้อนรับสู่ร้านสี่ขาบ้านกระดาษ · เงินสดตอนนี้ <b>${baht(cs.money)}\u00A0บ.</b></p>
    <div class="shop-preview">
      <canvas data-pet-ava="__preview__" data-pet-full="1" width="128" height="98"></canvas>
      <div class="shop-preview-cap">${previewCapHtml}</div>
      ${swHtml}
    </div>
    <div class="shop-items">${cardsHtml}</div>
    <div class="foot"><button data-act="closeSheet">ปิด</button></div>`;
}

export function kennelPetSheetHtml(session, data, kpet) {
  const cfg = petConfig(data);
  const breedDef = (cfg.breeds || []).find(b => b.id === kpet.breed) || { name: kpet.breed };
  const speciesLabel = kpet.species === 'cat' ? 'ลูกแมว' : 'ลูกสุนัข';
  const bark = kennelBarkFor(data, kpet);
  const maxPets = cfg.maxPets ?? 2;
  const full = (session.homeSim.s.pets || []).length >= maxPets;
  const fee = 300;
  const poor = session.sim.s.money < fee;

  const traitsHtml = (cfg.traits || []).map(tr => {
    const v = kpet.traits?.[tr.id] ?? 3;
    const pips = Array.from({ length: 5 }, (_, i) => `<i class="${i < v ? 'on' : ''}"></i>`).join('');
    return `<div class="pet-trait"><span>${esc(tr.name)}</span><div class="pet-pips" aria-label="${v} จาก 5">${pips}</div></div>`;
  }).join('');

  return `<div class="pet-head">
      <span class="pet-head-ava" style="--collar:#d06a4c"><canvas data-pet-ava="${esc(kpet.id)}" width="40" height="40"></canvas></span>
      <div class="pet-head-info">
        <h2>${esc(kpet.name)}</h2>
        <small>${esc(breedDef.name)} · ${speciesLabel}ในคอกร้านสี่ขา</small>
      </div>
      <button class="sq" data-act="closeTray" aria-label="ปิด">${icon('close', 18)}</button>
    </div>
    <div class="kennel-bark">${esc(bark)}</div>
    <div class="pet-sec-h" style="margin-top:0">นิสัยเด่น</div>
    <div class="pet-traits">${traitsHtml}</div>
    <div class="pet-actions">
      <button data-act="kennelPet" data-id="${esc(kpet.id)}">${icon('petHeart', 18)} ลูบหัว</button>
      <button class="main" data-act="kennelAdopt" data-id="${esc(kpet.id)}" ${full || poor ? 'disabled' : ''}>${full ? `บ้านมีครบ ${maxPets} ตัวแล้ว` : poor ? `เงินไม่พอ (${fee}\u00A0บ.)` : `รับกลับบ้าน (${fee}\u00A0บ.)`}</button>
    </div>`;
}

// ---- v0.9.2 Phase 2: Paw Market Plaza 4 Activity Modals ----
export function plazaBuskModalHtml(session, data) {
  const copy = communityCopy(data).plaza?.busk || {};
  const st = plazaBuskStatus(session);
  const canGo = st.left > 0 && st.cooldownLeft === 0 && st.eligiblePets.length > 0;
  const petsHtml = st.eligiblePets.length
    ? st.eligiblePets.map(p => {
        const totalLv = Object.values(p.tricks || {}).reduce((a, n) => a + (Number(n) || 0), 0);
        const estTip = Math.min(100, 60 + Math.min(8, totalLv) * 5);
        return `<div class="shop-item">
          <div class="shop-item-top">
            <div><b>${esc(p.name)}</b><small>ทริกรวม Lv.${totalLv} · ทิปโดยประมาณ ~${estTip}\u00A0บ.</small></div>
            <span class="shop-stock-pill">พร้อมโชว์</span>
          </div>
          <div class="shop-item-acts">
            <button class="main" data-act="plazaBuskGo" data-id="${esc(p.id)}" ${canGo ? '' : 'disabled'}>${icon('star', 18)} เปิดหมวกโชว์ทริก!</button>
          </div>
        </div>`;
      }).join('')
    : `<p class="note bad">${esc(copy.needPet || 'พาสัตว์เลี้ยงที่ฝึกทริกอย่างน้อย Lv.1 มาด้วยนะ')}</p>`;

  const warn = st.left <= 0
    ? `<p class="note bad">${esc(copy.capReached || 'วันนี้เปิดหมวกครบ 3 รอบแล้ว พรุ่งนี้ค่อยมาโชว์ใหม่นะ')}</p>`
    : st.cooldownLeft > 0
      ? `<p class="note">${esc(copy.cooldown || 'น้องเพิ่งโชว์เสร็จ พักสักครู่')} (อีก ${st.cooldownLeft} นาที)</p>`
      : '';

  return `<div class="head"><h2>${esc(copy.title || 'เสื่อเปิดหมวกโชว์ทริก')}</h2><button class="sq" data-act="closeSheet" aria-label="ปิด">${icon('close', 18)}</button></div>
    <p class="note">${esc(copy.desc || 'พาสัตว์เลี้ยงที่ฝึกทริก Lv.1+ มาโชว์กลางลาน เพื่อนบ้านจะเดินมามุงปรบมือและให้ทิปตามเลเวลทริก')}</p>
    <div class="plaza-quota-bar"><span>โควตาวันนี้: <b>${st.used}/${st.max} รอบ</b></span><span>เหลือ ${st.left} รอบ</span></div>
    ${warn}
    <div class="shop-items">${petsHtml}</div>`;
}

export function plazaFoodModalHtml(session, data) {
  const copy = communityCopy(data).plaza?.food || {};
  const cs = session.sim.s;
  const items = plazaFoodItems(data);
  const cards = items.map(it => {
    const poor = cs.money < it.price;
    return `<div class="shop-item">
      <div class="shop-item-top">
        <div><b>${esc(it.name)}</b><small>${esc(it.hint)}</small></div>
        <span class="shop-stock-pill">${baht(it.price)}\u00A0บ.</span>
      </div>
      <div class="shop-item-acts">
        <button class="main" data-act="plazaFoodBuy" data-id="${esc(it.id)}" ${poor ? 'disabled' : ''}>${poor ? `เงินไม่พอ (${baht(it.price)}\u00A0บ.)` : `ซื้อและนั่งปิกนิก (${baht(it.price)}\u00A0บ.)`}</button>
      </div>
    </div>`;
  }).join('');

  return `<div class="head"><h2>${esc(copy.title || 'ซุ้มคาเฟ่ & ขนมสี่ขา')}</h2><button class="sq" data-act="closeSheet" aria-label="ปิด">${icon('close', 18)}</button></div>
    <p class="note">${esc(copy.desc || 'ซื้อเครื่องดื่มหรือขนมอุ่นๆ แล้วเดินไปนั่งกินคุยกับเพื่อนบ้านที่โต๊ะปิกนิกได้เลย')} · เงินสด <b>${baht(cs.money)}\u00A0บ.</b></p>
    <div class="shop-items">${cards}</div>`;
}

export function plazaLuckyModalHtml(session, data, { lastReward = null } = {}) {
  const copy = communityCopy(data).plaza?.lucky || {};
  const cs = session.sim.s;
  const st = plazaLuckyStatus(session);
  const poor = cs.money < st.price;
  const disabled = st.left <= 0 || poor;

  const revealHtml = lastReward
    ? `<div class="lucky-reveal-card">
        <div class="lucky-reveal-badge">${lastReward.kind === 'limited' ? 'ของแต่งบ้านลิมิเต็ด!' : 'คุกกี้อุ้งเท้า +2'}</div>
        ${lastReward.kind === 'limited' ? `<div class="lucky-preview"><canvas data-lucky-item="${esc(lastReward.itemId)}" width="100" height="74"></canvas></div>` : ''}
        <b>${esc(lastReward.kind === 'limited' ? lastReward.itemName : 'คุกกี้อุ้งเท้า +2 ชิ้น')}</b>
        <small>${esc(lastReward.msg)}</small>
      </div>`
    : '';

  const ownedChips = st.owned.length
    ? `<div class="lucky-owned">${st.owned.map(id => `<span class="lot-size-chip is-comm">✓ ${esc(data.catalog?.items?.[id]?.name || id)}</span>`).join('')}</div>`
    : '<p class="note">ยังไม่มีของแต่งบ้านลิมิเต็ด — สอยดาวลุ้นปลดล็อกได้ 4 ชิ้นไม่ซ้ำ!</p>';

  return `<div class="head"><h2>${esc(copy.title || 'ซุ้มสอยดาวอุ้งเท้า')}</h2><button class="sq" data-act="closeSheet" aria-label="ปิด">${icon('close', 18)}</button></div>
    <p class="note">${esc(copy.desc || 'สอยดาวกระดาษ 50\u00A0บ. (จำกัด 2 ครั้ง/วัน) ลุ้นของแต่งบ้านลิมิเต็ด 4 ชิ้นไม่ซ้ำ เก็บครบแล้วรับคุกกี้อุ้งเท้าแทน')}</p>
    <div class="plaza-quota-bar"><span>ลิมิเต็ด: <b>${st.owned.length}/4 ชิ้น</b></span><span>วันนี้: <b>${st.used}/${st.max} ครั้ง</b></span></div>
    ${revealHtml}
    ${ownedChips}
    <div class="foot" style="margin-top:10px">
      <button data-act="closeSheet">ปิด</button>
      <button class="main" data-act="plazaLuckyDraw" ${disabled ? 'disabled' : ''}>${icon('star', 18)} ${st.left <= 0 ? 'ครบ 2 ครั้งวันนี้แล้ว' : poor ? `เงินไม่พอ (${st.price}\u00A0บ.)` : `สอยดาวลุ้นรางวัล (${st.price}\u00A0บ.)`}</button>
    </div>`;
}

export function plazaPhotoModalHtml(session, data) {
  const copy = communityCopy(data).plaza?.photo || {};
  const people = session?.sim?.s?.people || [];
  const pets = (session?.sim?.s?.pets || []).filter(p => !p.kennel && !p.parkPet && !p.plazaPet);
  const cast = [...people.map(p => p.name), ...pets.map(p => p.name)].join(', ');
  return `<div class="head"><h2>${esc(copy.title || 'ซุ้มถ่ายรูปเมืองอุ้งเท้า')}</h2><button class="sq" data-act="closeSheet" aria-label="ปิด">${icon('close', 18)}</button></div>
    <p class="note">${esc(copy.desc || 'จัดสมาชิกและสัตว์เลี้ยงยืนโพสหน้าป้ายเมืองอุ้งเท้า แล้วบันทึกลงอัลบั้มครอบครัว')}</p>
    <div class="trip-safe-note">${icon('camera', 18)}<span>ผู้ร่วมเฟรม: <b>${esc(cast || 'ชาวบ้านของเรา')}</b> · บันทึกลงอัลบั้มครอบครัวอัตโนมัติ</span></div>
    <div class="foot" style="margin-top:10px">
      <button data-act="closeSheet">ไว้ก่อน</button>
      <button class="main" data-act="plazaPhotoSnap">${icon('camera', 18)} โพสถ่ายรูปลงอัลบั้ม</button>
    </div>`;
}
