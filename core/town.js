// PaperCut Core: Shared-neighborhood rotational play store (per-household keys on top of core/slots.js).
// Keeps each household well under the 500 KB per-slot cap while letting up to `maxFamilies` playable families
// share the same neighborhood map, occupy distinct lots, visit each other, and switch cleanly with frozen inactive needs.
import { byteLength, createStorage, DEFAULT_MAX_SAVE_BYTES } from './storage.js';

export const TOWN_MAX_FAMILIES = 4;

export function makeRoster(state, householdId) {
  return {
    id: householdId,
    familyName: state.familyName || '',
    familyBio: state.familyBio || '',
    lotId: state.lotId || 'lot_starter',
    day: state.day || 1,
    money: Math.round(state.money || 0),
    people: (state.people || []).map((p) => ({
      id: `pf_${householdId}_${p.id}`,
      localId: p.id,
      name: p.name,
      age: p.age || 'adult',
      gender: p.gender || 'n',
      trait: p.trait || 'sunny',
      zodiac: p.zodiac || 'leo',
      personality: p.personality ? { ...p.personality } : undefined,
      look: p.look ? { ...p.look } : undefined,
    })),
  };
}

export function createTownStore({
  backend,
  gameId = 'life-time',
  version,
  migrations = {},
  sanitize,
  maxBytes = DEFAULT_MAX_SAVE_BYTES,
  maxFamilies = TOWN_MAX_FAMILIES,
} = {}) {
  const base = `papercut:${gameId}`;
  const townKey = (slot) => `${base}:slot${slot + 1}:town`;
  const houseKey = (slot, hid) => `${base}:slot${slot + 1}:h:${hid}`;

  const read = (k) => { try { return backend?.getItem(k) ?? null; } catch { return null; } };
  const write = (k, v) => { try { backend?.setItem(k, v); return true; } catch { return false; } };
  const drop = (k) => { try { backend?.removeItem(k); } catch { /* ignore */ } };

  const storeOf = (slot, hid) => createStorage({
    backend,
    gameId,
    version,
    migrations,
    sanitize,
    maxBytes,
    key: houseKey(slot, hid),
  });

  function readManifest(slot) {
    try {
      const raw = read(townKey(slot));
      if (!raw) return null;
      const box = JSON.parse(raw);
      if (!box || typeof box !== 'object' || !Array.isArray(box.families)) return null;
      return {
        activeId: String(box.activeId || box.families[0]?.id || 'h1'),
        nextSeq: Math.max(2, Number(box.nextSeq) || (box.families.length + 1)),
        evictedFamilies: Array.isArray(box.evictedFamilies) ? [...new Set(box.evictedFamilies)] : [],
        families: box.families.filter((f) => f && f.id && f.lotId),
      };
    } catch {
      return null;
    }
  }

  function writeManifest(slot, manifest) {
    return write(townKey(slot), JSON.stringify(manifest));
  }

  // Ensures a slot has a valid neighborhood manifest seeded from its active save state.
  function ensure(slot, activeState) {
    if (slot < 0 || !activeState) return null;
    let m = readManifest(slot);
    if (!m || !m.families.length) {
      const hid = 'h1';
      m = {
        activeId: hid,
        nextSeq: 2,
        evictedFamilies: [...(activeState.evictedFamilies || [])],
        families: [makeRoster(activeState, hid)],
      };
      writeManifest(slot, m);
      return m;
    }
    // Sync active household summary & union of evicted NPC families
    const idx = m.families.findIndex((f) => f.id === m.activeId);
    const roster = makeRoster(activeState, m.activeId);
    if (idx >= 0) m.families[idx] = roster;
    else m.families.unshift(roster);
    const evicted = new Set([...(m.evictedFamilies || []), ...(activeState.evictedFamilies || [])]);
    m.evictedFamilies = [...evicted];
    writeManifest(slot, m);
    return m;
  }

  function list(slot, activeState = null) {
    const m = activeState ? ensure(slot, activeState) : readManifest(slot);
    return m ? m.families : [];
  }

  function activeId(slot) {
    return readManifest(slot)?.activeId || 'h1';
  }

  function otherFamilies(slot, activeState = null) {
    const m = activeState ? ensure(slot, activeState) : readManifest(slot);
    if (!m) return [];
    return m.families.filter((f) => f.id !== m.activeId);
  }

  function familyAtLot(slot, lotId, activeState = null) {
    return otherFamilies(slot, activeState).find((f) => f.lotId === lotId) || null;
  }

  function sharedEvicted(slot) {
    return readManifest(slot)?.evictedFamilies || [];
  }

  // Parks the current active family into its own per-lot key and activates a newly created family on another lot.
  function addFamily(slot, currentState, newState, toSaveFn) {
    const m = ensure(slot, currentState);
    if (!m) return { ok: false, reason: 'ไม่พบข้อมูลย่านปัจจุบัน' };
    if (m.families.length >= maxFamilies) {
      return { ok: false, reason: `ย่านนี้มีครอบครัวผู้เล่นครบ ${maxFamilies} บ้านแล้ว` };
    }
    if (m.families.some((f) => f.lotId === newState.lotId)) {
      return { ok: false, reason: 'แปลงนี้มีครอบครัวอื่นอาศัยอยู่แล้ว' };
    }
    // Park current active household safely before switching
    const prevId = m.activeId;
    if (!storeOf(slot, prevId).save(toSaveFn(currentState))) {
      return { ok: false, reason: 'พื้นที่เก็บข้อมูลไม่พอสำหรับพักบ้านเดิม' };
    }
    const newId = `h${m.nextSeq}`;
    m.nextSeq += 1;
    const evicted = new Set([...(m.evictedFamilies || []), ...(currentState.evictedFamilies || []), ...(newState.evictedFamilies || [])]);
    m.evictedFamilies = [...evicted];
    newState.evictedFamilies = [...evicted];

    const prevIdx = m.families.findIndex((f) => f.id === prevId);
    if (prevIdx >= 0) m.families[prevIdx] = makeRoster(currentState, prevId);
    m.families.push(makeRoster(newState, newId));
    m.activeId = newId;
    if (!writeManifest(slot, m)) return { ok: false, reason: 'บันทึกสารบัญย่านไม่สำเร็จ' };
    return { ok: true, id: newId, state: newState, manifest: m };
  }

  // Switches active household inside the same neighborhood slot (freezes old household in its key, restores target household).
  function switchFamily(slot, currentState, targetId, toSaveFn) {
    const m = ensure(slot, currentState);
    if (!m) return { ok: false, reason: 'ไม่พบข้อมูลย่านปัจจุบัน' };
    if (targetId === m.activeId) return { ok: false, reason: 'กำลังเล่นครอบครัวนี้อยู่แล้ว' };
    const targetMeta = m.families.find((f) => f.id === targetId);
    if (!targetMeta) return { ok: false, reason: 'ไม่พบครอบครัวที่เลือกในย่านนี้' };

    const loaded = storeOf(slot, targetId).load();
    if (!loaded) return { ok: false, reason: 'โหลดข้อมูลบ้านนี้ไม่สำเร็จ' };

    // Park current household cleanly before switching
    const prevId = m.activeId;
    if (!storeOf(slot, prevId).save(toSaveFn(currentState))) {
      return { ok: false, reason: 'พื้นที่เก็บข้อมูลไม่พอสำหรับบันทึกบ้านเดิมก่อนสลับ' };
    }
    const prevIdx = m.families.findIndex((f) => f.id === prevId);
    if (prevIdx >= 0) m.families[prevIdx] = makeRoster(currentState, prevId);

    // Sync shared evicted NPCs so lot occupancy is consistent
    const evicted = new Set([...(m.evictedFamilies || []), ...(currentState.evictedFamilies || []), ...(loaded.evictedFamilies || [])]);
    m.evictedFamilies = [...evicted];
    loaded.evictedFamilies = [...evicted];
    m.activeId = targetId;
    // Remove target's parked copy? Keep it updated on next switch; leaving it avoids data loss on crash.
    writeManifest(slot, m);
    return { ok: true, id: targetId, state: loaded, manifest: m };
  }

  // Removes an inactive player family from the neighborhood (frees its lot).
  function removeInactive(slot, targetId) {
    const m = readManifest(slot);
    if (!m || targetId === m.activeId) return false;
    m.families = m.families.filter((f) => f.id !== targetId);
    drop(houseKey(slot, targetId));
    writeManifest(slot, m);
    return true;
  }

  // Exports all parked (inactive) families + manifest so Export Save (.json) preserves the whole shared neighborhood.
  function exportBundle(slot, currentState) {
    const m = ensure(slot, currentState);
    if (!m || m.families.length <= 1) return null;
    const parked = {};
    for (const f of m.families) {
      if (f.id === m.activeId) continue;
      const st = storeOf(slot, f.id).load();
      if (st) parked[f.id] = st;
    }
    return { activeId: m.activeId, nextSeq: m.nextSeq, evictedFamilies: m.evictedFamilies, families: m.families, parked };
  }

  // Restores parked families when importing a shared-neighborhood save into a free slot.
  function importBundle(slot, activeState, bundle, toSaveFn) {
    clearSlot(slot);
    if (!bundle || !Array.isArray(bundle.families) || !bundle.parked) return true;
    const kept = [];
    for (const f of bundle.families.slice(0, maxFamilies)) {
      if (f.id === bundle.activeId) {
        kept.push(makeRoster(activeState, f.id));
        continue;
      }
      const raw = bundle.parked[f.id];
      const clean = raw ? sanitize(raw) : null;
      if (clean && storeOf(slot, f.id).save(toSaveFn(clean))) {
        kept.push(makeRoster(clean, f.id));
      }
    }
    if (kept.length > 1) {
      writeManifest(slot, {
        activeId: bundle.activeId || kept[0].id,
        nextSeq: Math.max(kept.length + 1, Number(bundle.nextSeq) || kept.length + 1),
        evictedFamilies: Array.isArray(bundle.evictedFamilies) ? [...new Set(bundle.evictedFamilies)] : [],
        families: kept,
      });
    }
    return true;
  }

  function clearSlot(slot) {
    const m = readManifest(slot);
    if (m) {
      for (const f of m.families) drop(houseKey(slot, f.id));
    }
    // Also sweep any leftover h1..h12 keys
    for (let k = 1; k <= 12; k++) drop(houseKey(slot, `h${k}`));
    drop(townKey(slot));
  }

  // Every key one slot uses, to take a full copy before a big change.
  function keys(slot) {
    const ids = new Set([...Array.from({ length: 12 }, (_, k) => `h${k + 1}`), ...(readManifest(slot)?.families || []).map((f) => f.id)]);
    return [townKey(slot), ...[...ids].map((id) => houseKey(slot, id))];
  }

  function totalBytes(slotCount = 4) {
    let sum = 0;
    for (let slot = 0; slot < slotCount; slot++) {
      const mRaw = read(townKey(slot));
      if (mRaw) sum += byteLength(mRaw);
      const m = readManifest(slot);
      if (!m) continue;
      for (const f of m.families) {
        const hRaw = read(houseKey(slot, f.id));
        if (hRaw) sum += byteLength(hRaw);
      }
    }
    return sum;
  }

  return {
    maxFamilies,
    ensure,
    list,
    activeId,
    otherFamilies,
    familyAtLot,
    sharedEvicted,
    addFamily,
    switchFamily,
    removeInactive,
    exportBundle,
    importBundle,
    clearSlot,
    keys,
    totalBytes,
  };
}
