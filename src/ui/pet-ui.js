// UI templates & helpers for Pets Phase 1 (bottom-left rail, 2-tab bottom sheet, collar editor, adoption modal).
import { icon } from '../render/icons.js';
import { drawPetPortrait } from '../render/pet-art.js';
import { lowestPetNeed, petConfig, petContestConfig, petStage, scorePetForContest } from '../logic/pets.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function petRailHtml(sim, data, activePetId) {
  const pets = (sim.s.pets || []).filter(p => !p.kennel && !p.parkPet);
  if (!pets.length) return '';
  const cfg = petConfig(data);
  const has2F = sim.hasUpperFloor();
  const collarColorOf = (cfg, id) => (id === 6 ? (cfg.goldCollar?.color || '#e2b245') : id === 7 ? '#c44b3d' : id === 8 ? '#f2aba6' : (cfg.collars?.[id]?.color || '#c84b3e'));
  return pets.map(pet => {
    const collarCol = collarColorOf(cfg, pet.collar ?? 0);
    const low = lowestPetNeed(data, pet);
    const active = activePetId === pet.id;
    return `<button class="pet-btn" data-act="openPet" data-id="${esc(pet.id)}" aria-pressed="${active}" aria-label="${esc(pet.name)}${low ? ` ต้องการ${esc(low.name)}` : ''}" style="--collar:${collarCol}">
      <span class="pet-disc"><canvas data-pet-ava="${esc(pet.id)}" width="34" height="34"></canvas></span>
      ${low ? '<i class="pet-low-dot" aria-hidden="true"></i>' : ''}
      ${has2F ? `<i class="pet-fl">${pet.fl === 1 ? '2F' : '1F'}</i>` : ''}
    </button>`;
  }).join('');
}

export function paintPetCanvases(root, sim, data, previewPet = null) {
  if (!root) return;
  for (const c of root.querySelectorAll('canvas[data-pet-ava]')) {
    const pet = previewPet && c.dataset.petAva === '__preview__' ? previewPet : sim.pet(c.dataset.petAva);
    if (!pet) continue;
    const full = c.dataset.petFull === '1';
    drawPetPortrait(c, pet, petStage(data, pet), data.pets, { fullBody: full });
  }
}

export function petSheetHtml(sim, data, pet, { tab = 'status', collarDraft = null, personId = 0, paused = false } = {}) {
  const cfg = petConfig(data);
  const copy = cfg.copy || {};
  const stage = petStage(data, pet);
  const spDef = cfg.species?.[pet.species] || { name: pet.species === 'cat' ? 'แมว' : 'สุนัข', baby: 'ลูกสัตว์', adult: 'โตเต็มวัย', senior: 'สูงวัย' };
  const breedDef = (cfg.breeds || []).find(b => b.id === pet.breed) || { name: pet.breed };
  const shownCollar = collarDraft !== null ? collarDraft : (pet.collar ?? 0);
  const collarCol = shownCollar === 6 ? (cfg.goldCollar?.color || '#e2b245') : shownCollar === 7 ? '#c44b3d' : shownCollar === 8 ? '#f2aba6' : (cfg.collars?.[shownCollar]?.color || '#c84b3e');
  const stageLabel = spDef[stage] || stage;
  const ageText = `อายุ ${pet.ageDays ?? 0} วัน`;

  const head = `<div class="pet-head">
    <span class="pet-head-ava" style="--collar:${collarCol}"><canvas data-pet-ava="${collarDraft !== null ? '__preview__' : esc(pet.id)}" width="40" height="40"></canvas></span>
    <div class="pet-head-info">
      <h2>${esc(pet.name)}</h2>
      <small>${esc(breedDef.name)} · ${esc(stageLabel)} · ${ageText}</small>
    </div>
    <button class="sq" data-act="closeTray" aria-label="ปิด">${icon('close', 18)}</button>
  </div>`;

  const tabs = `<div class="pet-tabs" role="tablist">
    <button role="tab" data-act="petTab" data-k="status" aria-selected="${tab === 'status'}">${esc(copy.tabs?.status || 'สถานะ')}</button>
    <button role="tab" data-act="petTab" data-k="tricks" aria-selected="${tab === 'tricks'}">${esc(copy.tabs?.tricks || 'ทริก & รางวัล')}</button>
  </div>`;

  let body = '';
  if (tab === 'status') {
    const needsHtml = (cfg.needs || []).map(n => {
      const val = Math.round(pet.needs?.[n.id] ?? 0);
      const low = val < (cfg.balance?.lowThreshold ?? 30);
      return `<div class="pet-need${low ? ' is-low' : ''}">
        <div class="pet-need-top"><span>${icon(n.icon, 16)} ${esc(n.name)}</span><b>${val}</b></div>
        <div class="pet-need-bar"><i style="width:${val}%;--bar:${low ? '#c84232' : (n.color || '#589275')}"></i></div>
      </div>`;
    }).join('');

    const traitsHtml = (cfg.traits || []).map(tr => {
      const v = pet.traits?.[tr.id] ?? 3;
      const pips = Array.from({ length: 5 }, (_, i) => `<i class="${i < v ? 'on' : ''}"></i>`).join('');
      return `<div class="pet-trait"><span>${esc(tr.name)}</span><div class="pet-pips" aria-label="${v} จาก 5">${pips}</div></div>`;
    }).join('');

    const bondsHtml = (sim.s.people || []).map(p => {
      const v = Math.round(pet.bonds?.[p.id] ?? 25);
      return `<span class="pet-bond-chip">${esc(p.name)} <b>♥ ${v}</b></span>`;
    }).join('');

    const shopCollarsUnlocked = sim.s.petShow?.shopCollars || [];
    const shopCollarDefs = [
      ...(shopCollarsUnlocked.includes(7) ? [{ id: 7, name: 'ผ้าพันคอลายสก๊อต', color: '#c44b3d', cls: 'is-tartan' }] : []),
      ...(shopCollarsUnlocked.includes(8) ? [{ id: 8, name: 'โบว์กระดาษพาสเทล', color: '#f2aba6', cls: 'is-bow' }] : []),
    ];
    const allCollars = [
      ...(cfg.collars || []),
      ...(sim.s.petShow?.goldCollar && cfg.goldCollar ? [{ ...cfg.goldCollar, cls: 'is-gold' }] : []),
      ...shopCollarDefs,
    ];
    const collarEditor = collarDraft !== null ? `<div class="pet-collar-box">
      <div class="pet-sec-h" style="margin-top:0">เลือกสีปลอกคอ</div>
      <div class="pet-swatches">${allCollars.map(c => `<button class="pet-swatch${c.cls ? ` ${c.cls}` : (c.id === 6 ? ' is-gold' : '')}" data-act="petCollarPick" data-i="${c.id}" aria-pressed="${collarDraft === c.id}" aria-label="${esc(c.name)}" style="--sw:${c.color}"><i></i></button>`).join('')}</div>
      <div class="pet-actions" style="padding-bottom:0">
        <button data-act="petCollarCancel">ยกเลิก</button>
        <button class="main" data-act="petCollarSave">${esc(copy.collarSave || 'ใส่ปลอกคอนี้')}</button>
      </div>
    </div>` : '';

    const careActs = sim.petActionsFor(pet.id, personId, { paused });
    const careHtml = `<div class="pet-care-grid">${careActs.map(act => `<button class="pet-care-btn${act.available && act.priority >= 88 ? ' main' : ''}" data-act="petAct" data-id="${esc(pet.id)}" data-k="${esc(act.id)}" ${act.available ? '' : 'disabled'} title="${esc(act.reason || act.sub)}">${icon(act.icon, 18)}<span><b>${esc(act.name)}</b><small>${esc(act.available ? act.sub : (act.reason || act.sub))}</small></span></button>`).join('')}</div>`;

    body = `${careHtml}
      <div class="pet-needs">${needsHtml}</div>
      ${collarEditor}
      <div class="pet-sec-h">นิสัย</div>
      <div class="pet-traits">${traitsHtml}</div>
      <div class="pet-sec-h">ความผูกพันรายคน</div>
      <div class="pet-bonds">${bondsHtml}</div>
      <div class="pet-actions">
        ${collarDraft === null ? `<button data-act="petCollarOpen">${esc(copy.collarBtn || 'แต่งปลอกคอ')}</button>` : ''}
        <button class="danger" data-act="petRehomeAsk" data-id="${esc(pet.id)}">${esc(copy.rehomeBtn || 'ยกให้เพื่อนบ้านเลี้ยงต่อ')}</button>
      </div>`;
  } else {
    const maxBond = Math.max(0, ...Object.values(pet.bonds || {}));
    const nowMin = ((sim.s.day || 1) - 1) * 1440 + (sim.s.min || 0);
    const trainCd = Math.max(0, Math.ceil((pet.cd?.train || 0) - nowMin));
    const tricksHtml = (cfg.tricks || []).map(tr => {
      const label = pet.species === 'cat' ? (tr.cat || tr.dog) : tr.dog;
      const lv = pet.tricks?.[tr.id] ?? 0;
      const maxLv = tr.maxLevel || 5;
      const locked = Boolean(tr.bondReq && maxBond < tr.bondReq);
      const pips = Array.from({ length: maxLv }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('');
      const reqNote = locked ? `<small>ต้องผูกพัน ${tr.bondReq}+</small>` : lv >= maxLv ? '<small>ฝึกเต็มเลเวลแล้ว ✓</small>' : trainCd > 0 ? `<small>พักอีก ${trainCd} นาที</small>` : paused ? '<small>กดเล่นต่อก่อน</small>' : '';
      const dis = locked || lv >= maxLv || paused || trainCd > 0;
      return `<div class="pet-trick">
        <div><b>${esc(label)}</b>${reqNote}<div class="pet-pips">${pips}</div></div>
        <button class="pet-train-btn${!dis ? ' main' : ''}" data-act="petTrain" data-id="${esc(pet.id)}" data-k="${esc(tr.id)}" ${dis ? 'disabled' : ''}>${lv >= maxLv ? 'เต็มแล้ว' : `ฝึก Lv.${lv + 1}`}</button>
      </div>`;
    }).join('');

    const trophies = sim.s.petShow?.trophies || [];
    const trophyClass = name => (name.includes('ทองแดง') ? 'is-bronze' : name.includes('เงิน') ? 'is-silver' : name.includes('ทอง') || name.includes('แชมป์') ? 'is-gold' : 'is-won');
    const trophySlots = trophies.length
      ? trophies.map(t => `<div class="pet-trophy-slot ${trophyClass(t)}">${icon('trophy', 18)}<span>${esc(t)}</span></div>`).join('')
      : [0, 1, 2].map(() => `<div class="pet-trophy-slot">${icon('trophy', 18)}</div>`).join('');

    const ps = sim.isPetShowOpen();
    const contestBtn = ps.open
      ? `<div class="pet-actions"><button class="reward" data-act="petShowOpen" data-id="${esc(pet.id)}">${icon('trophy', 18)} ส่งประกวดวันอาทิตย์ (100\u00A0บ.)</button></div>`
      : '';

    body = `<p class="note">${esc(copy.tricksPhaseNote || 'ฝึกทริกได้จากเมนูแตะตัวน้อง และส่งประกวดทุกวันอาทิตย์ 10:00–16:00')}</p>
      ${contestBtn}
      <div class="pet-tricks">${tricksHtml}</div>
      <div class="pet-sec-h">ถ้วยรางวัลประกวดสัตว์เลี้ยง${sim.s.petShow?.goldCollar ? ' · ปลดล็อกปลอกคอทองคำแล้ว' : ''}</div>
      <div class="pet-trophies">${trophySlots}</div>
      ${!trophies.length ? `<p class="note">${esc(copy.emptyTrophies || 'ยังไม่มีถ้วยรางวัล ลองส่งน้องประกวดวันอาทิตย์ดูนะ')}</p>` : ''}`;
  }

  return `${head}${tabs}${body}`;
}

export function petShowModalHtml(sim, data, { petId = null, tierId = 'rookie', result = null } = {}) {
  const cfg = petConfig(data);
  const showCfg = petContestConfig(data);
  const copy = cfg.copy?.petShow || {};
  const fillT = (s, vars = {}) => String(s || '').replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');

  if (result) {
    const { won, isChamp, pet, tier, passScore, score, prize, trophyName } = result;
    const title = won
      ? fillT(copy.winTitle || '{petName} คว้าชัย{tierName}!', { petName: pet.name, tierName: tier.name })
      : fillT(copy.loseTitle || '{petName} ทำเต็มที่แล้ว!', { petName: pet.name, tierName: tier.name });
    const body = won
      ? fillT(copy.winBody || 'กรรมการปรบมือลั่นเวที รับเงินรางวัล {prize}\u00A0บ. และ{trophyName}', { prize: prize.toLocaleString('en-US'), trophyName })
      : fillT(copy.loseBody || 'ได้ {score} คะแนน (เกณฑ์ผ่าน {passScore}) ฝึกเพิ่มอีกนิดแล้วกลับมาแก้มือวันอาทิตย์หน้านะ', { score: score.total, passScore });

    const closingNote = (won && isChamp)
      ? (copy.winChampClosing || 'ครองบัลลังก์แชมป์เมืองกระดาษแล้ว!')
      : score.tip;

    return `<div class="head"><h2>${esc(title)}</h2><button class="sq" data-act="closeSheet" aria-label="ปิด">${icon('close', 18)}</button></div>
      <div class="adopt-stage" style="gap:12px;justify-content:flex-start;padding:10px 12px">
        <canvas data-pet-ava="${esc(pet.id)}" width="64" height="64" style="width:64px;height:64px"></canvas>
        <div><b>${esc(pet.name)} · ${esc(tier.name)}</b><p class="note" style="margin:4px 0 0">${esc(body)}</p></div>
      </div>
      <div class="pet-show-scorecard">
        <div class="pet-show-total"><span>คะแนนรวม (เกณฑ์ผ่าน ${passScore})</span><b>${score.total}/100</b></div>
        <div class="pet-show-rows">${score.parts.map(pt => `<div class="pet-show-row"><span>${esc(pt.label)}</span><b>${pt.pts}/${pt.max}</b><div class="pet-show-bar"><i style="width:${pt.pct}%"></i></div></div>`).join('')}</div>
        ${won ? `<div class="pet-show-reward">${icon('trophy', 20)}<span>+${prize.toLocaleString('en-US')}\u00A0บ. · ${esc(trophyName)}${isChamp ? ` · ${esc(copy.winChampBonus || 'ปลดล็อกปลอกคอทองคำและถ้วยแชมป์ประกวดแล้ว!')}` : ' · ปลดล็อกถ้วยแชมป์ประกวดในหมวดของรางวัลแล้ว!'}</span></div>` : ''}
      </div>
      <p class="note">${esc(closingNote)}</p>
      <div class="foot"><button class="main" data-act="closeSheet">ตกลง</button></div>`;
  }

  const status = sim.isPetShowOpen();
  const eligible = status.eligiblePets;
  const pet = eligible.find(p => p.id === petId) || eligible[0];
  const score = pet ? scorePetForContest(data, pet) : null;
  const fee = showCfg.entryFee ?? 100;
  const poor = sim.s.money < fee;

  if (!pet) {
    return `<div class="head"><h2>${esc(copy.modalTitle || 'งานประกวดสัตว์เลี้ยงวันอาทิตย์')}</h2><button class="sq" data-act="closeSheet" aria-label="ปิด">${icon('close', 18)}</button></div>
      <p class="note">${esc(copy.needTrick || 'ต้องมีทริกอย่างน้อย 1 ท่า (Lv.1+) ถึงส่งประกวดได้')}</p>
      <div class="foot"><button class="main" data-act="closeSheet">ตกลง</button></div>`;
  }

  const petPick = eligible.length > 1 ? `<div class="adopt-seg">${eligible.map(p => `<button data-act="petShowPet" data-id="${esc(p.id)}" aria-pressed="${p.id === pet.id}">${esc(p.name)}</button>`).join('')}</div>` : '';
  const tiersHtml = showCfg.tiers.map(t => `<button class="pet-show-tier" data-act="petShowTier" data-k="${esc(t.id)}" aria-pressed="${t.id === tierId}">
    <div><b>${esc(t.name)}</b><small>เกณฑ์ ${t.passScore} คะแนน · รางวัล ${t.prizeCash.toLocaleString('en-US')}\u00A0บ. + ${esc(t.trophyName)}${t.id === 'champ' ? ' + ปลอกคอทองคำ' : ''}</small></div>
    <span>${icon('trophy', 18)}</span>
  </button>`).join('');

  return `<div class="head"><h2>${esc(copy.modalTitle || 'งานประกวดสัตว์เลี้ยงวันอาทิตย์')}</h2><button class="sq" data-act="closeSheet" aria-label="ปิด">${icon('close', 18)}</button></div>
    ${petPick}
    <div class="adopt-stage" style="gap:12px;justify-content:flex-start;padding:10px 12px">
      <canvas data-pet-ava="${esc(pet.id)}" width="64" height="64" style="width:64px;height:64px"></canvas>
      <div><b>${esc(pet.name)}</b><small>สูตรคะแนน: ทริก 40% + สะอาด 25% + ผูกพัน 25% + ฉลาด 10% (ตอนนี้ ~${score.total} คะแนน)</small></div>
    </div>
    <div class="pet-sec-h">เลือกรุ่นประกวด (${esc(copy.feeLabel || `ค่าสมัคร ${fee}\u00A0บ.`)})</div>
    <div class="pet-show-tiers">${tiersHtml}</div>
    ${poor ? `<p class="note bad">${esc(copy.noMoney || `เงินไม่พอ (ค่าสมัคร ${fee}\u00A0บ.)`)}</p>` : ''}
    <div class="foot">
      <button data-act="closeSheet">ยกเลิก</button>
      <button class="reward" data-act="petShowEnter" ${poor ? 'disabled' : ''}>${esc(fillT(copy.enterBtn || `ส่ง {petName} ประกวด (${fee}\u00A0บ.)`, { petName: pet.name }))}</button>
    </div>`;
}

export function adoptModalHtml(data, draft, { money = Infinity } = {}) {
  const cfg = petConfig(data);
  const breeds = (cfg.breeds || []).filter(b => b.species === draft.species);
  const breedDef = breeds.find(b => b.id === draft.breed) || breeds[0];
  const isCreator = draft.mode === 'creator';
  const fee = isCreator ? 0 : (draft.fee ?? 300);
  const poor = fee > 0 && money < fee;
  const title = isCreator ? 'เพิ่มสัตว์เลี้ยงในครอบครัว' : `ศูนย์รับเลี้ยงสี่ขา · ${fee}\u00A0บ.`;
  const confirmTxt = isCreator ? 'เพิ่มเข้าครอบครัว (ฟรี)' : `รับเลี้ยง (${fee}\u00A0บ.)`;

  return `<div class="head"><h2>${esc(title)}</h2><button class="sq" data-act="${isCreator ? 'adoptBackCreator' : 'closeSheet'}" aria-label="ปิด">${icon('close', 18)}</button></div>
    <div class="adopt-stage"><canvas data-pet-ava="__preview__" data-pet-full="1" width="120" height="92"></canvas></div>
    <div class="adopt-seg">
      <button data-act="adoptSpecies" data-k="dog" aria-pressed="${draft.species === 'dog'}">สุนัข</button>
      <button data-act="adoptSpecies" data-k="cat" aria-pressed="${draft.species === 'cat'}">แมว</button>
    </div>
    <div class="pet-sec-h">สายพันธุ์</div>
    <div class="adopt-breeds">${breeds.map(b => `<button data-act="adoptBreed" data-k="${esc(b.id)}" aria-pressed="${draft.breed === b.id}">${esc(b.name)}</button>`).join('')}</div>
    <div class="pet-sec-h">โทนสีขน (8 โทน)</div>
    <div class="pet-swatches">${(cfg.coats || []).map((c, i) => `<button class="pet-swatch" data-act="adoptCoat" data-i="${i}" aria-pressed="${draft.coat === i}" aria-label="${esc(c.name)}" style="--sw:${breedDef?.tones?.[i] || '#c87f4b'}"><i></i></button>`).join('')}</div>
    <div class="pet-sec-h">สีปลอกคอ (6 สี)</div>
    <div class="pet-swatches">${(cfg.collars || []).map(c => `<button class="pet-swatch" data-act="adoptCollar" data-i="${c.id}" aria-pressed="${draft.collar === c.id}" aria-label="${esc(c.name)}" style="--sw:${c.color}"><i></i></button>`).join('')}</div>
    <div class="pet-sec-h">ตั้งชื่อน้อง</div>
    <div class="adopt-name-row">
      <input id="adoptPetName" type="text" maxlength="14" value="${esc(draft.name)}" aria-label="ชื่อสัตว์เลี้ยง" placeholder="เช่น ข้าวต้ม">
      <button data-act="adoptRandName" aria-label="สุ่มชื่อ">${icon('dice', 20)}</button>
    </div>
    ${poor ? `<p class="note bad">เงินไม่พอ (ต้องใช้ ${fee}\u00A0บ.)</p>` : ''}
    <div class="foot">
      <button data-act="${isCreator ? 'adoptBackCreator' : 'closeSheet'}">ยกเลิก</button>
      <button class="main" data-act="adoptConfirm" ${poor ? 'disabled' : ''}>${esc(confirmTxt)}</button>
    </div>`;
}
