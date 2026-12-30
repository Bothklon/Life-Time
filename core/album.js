// PaperCut Core: Family Photo Album backed by IndexedDB (keeps heavy image thumbnails out of localStorage saves).
// Supports injected in-memory store for deterministic unit tests and graceful fallback when IndexedDB is blocked.

export const ALBUM_MAX_PHOTOS = 24;
export const ALBUM_MAX_CAPTION = 80;
export const ALBUM_MAX_DATA_BYTES = 180000; // ~180 KB safety cap per 320x240 JPEG/WebP data URL

function cleanCaption(text) {
  return String(text ?? '').replace(/[\r\n]+/g, ' ').trim().slice(0, ALBUM_MAX_CAPTION);
}

function cleanSlotKey(slotKey) {
  return String(slotKey ?? 'slot0').trim() || 'slot0';
}

export function createMemoryAlbumStore() {
  const rows = new Map();
  return {
    available: true,
    async listBySlot(slotKey) {
      return [...rows.values()]
        .filter((r) => r.slotKey === slotKey)
        .sort((a, b) => (b.at - a.at) || String(b.id).localeCompare(String(a.id)));
    },
    async put(record) {
      rows.set(record.id, { ...record });
      return true;
    },
    async remove(id) {
      rows.delete(id);
      return true;
    },
    async clearSlot(slotKey) {
      for (const [id, r] of rows.entries()) {
        if (r.slotKey === slotKey) rows.delete(id);
      }
      return true;
    },
  };
}

export function createIndexedDbAlbumStore({ dbName = 'papercut:life-time:album', storeName = 'photos', idb = typeof indexedDB !== 'undefined' ? indexedDB : null } = {}) {
  if (!idb?.open) {
    return {
      available: false,
      async listBySlot() { return []; },
      async put() { return false; },
      async remove() { return false; },
      async clearSlot() { return false; },
    };
  }

  let dbPromise = null;
  const openDb = () => {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      try {
        const req = idb.open(dbName, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(storeName)) {
            const st = db.createObjectStore(storeName, { keyPath: 'id' });
            st.createIndex('slotKey', 'slotKey', { unique: false });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
      } catch (err) {
        reject(err);
      }
    }).catch(() => {
      dbPromise = null;
      return null;
    });
    return dbPromise;
  };

  const withTx = async (mode, fn, fallback) => {
    const db = await openDb();
    if (!db) return fallback;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(storeName, mode);
        const st = tx.objectStore(storeName);
        const out = fn(st, tx);
        tx.oncomplete = () => resolve(out?.done ? out.value : true);
        tx.onerror = () => resolve(fallback);
        tx.onabort = () => resolve(fallback);
      } catch {
        resolve(fallback);
      }
    });
  };

  return {
    available: true,
    async listBySlot(slotKey) {
      const db = await openDb();
      if (!db) return [];
      return new Promise((resolve) => {
        try {
          const tx = db.transaction(storeName, 'readonly');
          const idx = tx.objectStore(storeName).index('slotKey');
          const req = idx.getAll(slotKey);
          req.onsuccess = () => {
            const list = Array.isArray(req.result) ? req.result : [];
            list.sort((a, b) => (b.at - a.at) || String(b.id).localeCompare(String(a.id)));
            resolve(list);
          };
          req.onerror = () => resolve([]);
        } catch {
          resolve([]);
        }
      });
    },
    async put(record) {
      return withTx('readwrite', (st) => { st.put(record); }, false);
    },
    async remove(id) {
      return withTx('readwrite', (st) => { st.delete(id); }, false);
    },
    async clearSlot(slotKey) {
      const items = await this.listBySlot(slotKey);
      if (!items.length) return true;
      return withTx('readwrite', (st) => {
        for (const it of items) st.delete(it.id);
      }, false);
    },
  };
}

export function createPhotoAlbum({
  store = createIndexedDbAlbumStore(),
  maxPhotos = ALBUM_MAX_PHOTOS,
  now = () => Date.now(),
} = {}) {
  let seq = 0;

  async function list(slotKey) {
    return store.listBySlot(cleanSlotKey(slotKey));
  }

  async function add(slotKey, { dataUrl, caption = '', day = 1, lotName = '', familyName = '', auto = false } = {}) {
    const key = cleanSlotKey(slotKey);
    if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
      return { ok: false, reason: 'invalid_image' };
    }
    if (dataUrl.length > ALBUM_MAX_DATA_BYTES) {
      return { ok: false, reason: 'too_large' };
    }
    const existing = await store.listBySlot(key);
    const id = `ph_${now().toString(36)}_${(++seq).toString(36)}`;
    const record = {
      id,
      slotKey: key,
      dataUrl,
      caption: cleanCaption(caption),
      day: Math.max(1, Math.floor(Number(day) || 1)),
      lotName: String(lotName || '').slice(0, 48),
      familyName: String(familyName || '').slice(0, 32),
      auto: Boolean(auto),
      at: now(),
    };
    const saved = await store.put(record);
    if (!saved) return { ok: false, reason: 'storage_failed' };

    // Evict oldest photos beyond maxPhotos so mobile storage stays bounded
    const nextList = [record, ...existing];
    let evicted = 0;
    if (nextList.length > maxPhotos) {
      for (const old of nextList.slice(maxPhotos)) {
        await store.remove(old.id);
        evicted += 1;
      }
    }
    return { ok: true, photo: record, count: Math.min(nextList.length, maxPhotos), evicted };
  }

  async function setCaption(slotKey, id, caption) {
    const key = cleanSlotKey(slotKey);
    const items = await store.listBySlot(key);
    const target = items.find((p) => p.id === id);
    if (!target) return { ok: false, reason: 'not_found' };
    const updated = { ...target, caption: cleanCaption(caption) };
    const ok = await store.put(updated);
    return ok ? { ok: true, photo: updated } : { ok: false, reason: 'storage_failed' };
  }

  async function remove(id) {
    if (!id) return false;
    return store.remove(id);
  }

  async function clearSlot(slotKey) {
    return store.clearSlot(cleanSlotKey(slotKey));
  }

  return {
    available: () => Boolean(store.available),
    maxPhotos,
    list,
    add,
    setCaption,
    remove,
    clearSlot,
  };
}
