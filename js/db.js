/*************************************************************************
 * 4. INDEXEDDB & STORAGE PERSISTENCE
 *************************************************************************/
function initIndexedDB() {
  if (!('indexedDB' in window)) return;
  try {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = (e) => {
      const d = e.target.result;
      if (!d.objectStoreNames.contains(IDB_AUDIO_STORE)) {
        d.createObjectStore(IDB_AUDIO_STORE, { keyPath: 'id' });
      }
      if (!d.objectStoreNames.contains(IDB_TTS_STORE)) {
        const st = d.createObjectStore(IDB_TTS_STORE, { keyPath: 'key' });
        st.createIndex('cardId', 'cardId', { unique: false });
      }
    };
    req.onsuccess = (e) => {
      db = e.target.result;
      refreshAudioList();
      refreshTtsCacheIndex();
    };
  } catch (err) { console.warn('[Qabas DB]', err); }
}

function refreshAudioList() {
  if (!db) return;
  try {
    const tx = db.transaction(IDB_AUDIO_STORE, 'readonly');
    const req = tx.objectStore(IDB_AUDIO_STORE).getAll();
    req.onsuccess = () => {
      audioList = (req.result || []).map(r => ({
        id: r.id, name: r.name, size: r.size || (r.blob ? r.blob.size : 0),
        type: r.type || 'audio/mpeg', createdAt: r.createdAt || ''
      }));
      if (currentView === 'offline' || currentView === 'archive' || currentView === 'settings') render();
    };
  } catch (err) { console.warn('[Qabas DB]', err); }
}

function getAudioRecord(id) {
  return new Promise((resolve) => {
    if (!db || !id) return resolve(null);
    try {
      const tx = db.transaction(IDB_AUDIO_STORE, 'readonly');
      const req = tx.objectStore(IDB_AUDIO_STORE).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
}

function putAudioRecord(rec) {
  return new Promise((resolve, reject) => {
    if (!db) return reject(new Error('IndexedDB غير متاح'));
    try {
      const tx = db.transaction(IDB_AUDIO_STORE, 'readwrite');
      tx.objectStore(IDB_AUDIO_STORE).put(rec);
      tx.oncomplete = () => { refreshAudioList(); checkStorageStatus(false); resolve(); };
      tx.onerror = (ev) => {
        const err = ev?.target?.error || tx.error;
        if (err && (err.name === 'QuotaExceededError' || err.code === 22)) {
          showToast('مساحة التخزين ممتلئة — احذف بعض الصوتيات أو كاش النطق من شاشة التخزين', 4500);
        }
        reject(err || new Error('فشل حفظ الملف الصوتي'));
      };
    } catch (err) { reject(err); }
  });
}

function deleteAudioRecord(id) {
  return new Promise((resolve) => {
    if (!db) return resolve();
    try {
      const tx = db.transaction(IDB_AUDIO_STORE, 'readwrite');
      tx.objectStore(IDB_AUDIO_STORE).delete(id);
      tx.oncomplete = () => { refreshAudioList(); checkStorageStatus(false); resolve(); };
      tx.onerror = () => resolve();
    } catch { resolve(); }
  });
}

function refreshTtsCacheIndex() {
  if (!db) return;
  try {
    const tx = db.transaction(IDB_TTS_STORE, 'readonly');
    const req = tx.objectStore(IDB_TTS_STORE).getAll();
    req.onsuccess = () => {
      const all = req.result || [];
      ttsCachedKeys = new Set(all.map(x => x.key));
      const bytes = all.reduce((s, x) => s + (x.size || (x.blob ? x.blob.size : 0)), 0);
      ttsCacheStats = { count: all.length, bytes };
      updateCacheDotsOnly();
      if (typeof refreshDialectAudioMissingStatus === 'function') refreshDialectAudioMissingStatus(false);
      if (currentView === 'offline' || currentView === 'settings') render();
    };
  } catch (err) { console.warn('[Qabas DB]', err); }
}

function idbGetTtsCache(key) {
  return new Promise((resolve) => {
    if (!db) return resolve(null);
    try {
      const tx = db.transaction(IDB_TTS_STORE, 'readonly');
      const req = tx.objectStore(IDB_TTS_STORE).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
}

function idbPutTtsCache(record, opts = {}) {
  const silentQuota = !!(opts && opts.silentQuota);
  return new Promise((resolve) => {
    if (!db) return resolve(false);
    try {
      const tx = db.transaction(IDB_TTS_STORE, 'readwrite');
      tx.objectStore(IDB_TTS_STORE).put(record);
      tx.oncomplete = () => {
        ttsMemDrop(record.key);
        ttsCachedKeys.add(record.key);
        ttsCacheStats.count += 1;
        ttsCacheStats.bytes += (record.size || 0);
        updateCacheDotsOnly();
        resolve(true);
      };
      tx.onerror = (ev) => {
        const err = ev?.target?.error || tx.error;
        if (!silentQuota && err && (err.name === 'QuotaExceededError' || err.code === 22)) {
          showToast('مساحة التخزين ممتلئة — احذف بعض الصوتيات أو كاش النطق من شاشة التخزين', 4500);
        }
        resolve(false);
      };
    } catch (err) {
      if (!silentQuota && err && err.name === 'QuotaExceededError') {
        showToast('مساحة التخزين ممتلئة — احذف بعض الصوتيات أو كاش النطق من شاشة التخزين', 4500);
      }
      resolve(false);
    }
  });
}

function idbInvalidateCardTts(cardId) {
  return new Promise((resolve) => {
    if (!db || !cardId) return resolve();
    try {
      const tx = db.transaction(IDB_TTS_STORE, 'readwrite');
      const store = tx.objectStore(IDB_TTS_STORE);
      const idx = store.index('cardId');
      const req = idx.getAllKeys(cardId);
      req.onsuccess = () => {
        (req.result || []).forEach(k => { store.delete(k); ttsCachedKeys.delete(k); ttsMemDrop(k); });
      };
      tx.oncomplete = () => { refreshTtsCacheIndex(); resolve(); };
      tx.onerror = () => resolve();
    } catch { resolve(); }
  });
}

function collectCardTtsIdsFromMap(itemsMap) {
  const ids = new Set();
  if (!itemsMap || typeof itemsMap !== 'object') return ids;
  ['sentences', 'words', 'tenses'].forEach(sec => {
    (itemsMap[sec] || []).forEach(it => {
      if (!it || it.id == null) return;
      const base = String(it.id).trim();
      if (!base) return;
      ids.add(base);
      if (Array.isArray(it.examples)) {
        it.examples.forEach((_, idx) => ids.add(`${base}_ex${idx}`));
      }
    });
  });
  (itemsMap.dialogues || []).forEach(d => {
    if (!d || d.id == null) return;
    const base = String(d.id).trim();
    if (!base) return;
    ids.add(base);
    if (Array.isArray(d.lines)) {
      d.lines.forEach((_, idx) => {
        ids.add(`${base}_L${idx}`);
        ids.add(`${base}_${idx}`);
      });
    }
  });
  return ids;
}

function deleteAudioForCardRecordsAsync(deletedBySection, remainingItems) {
  return new Promise((resolve) => {
    if (!db || !deletedBySection || typeof deletedBySection !== 'object') {
      resolve({ ttsDeleted: 0, audioDeleted: 0 });
      return;
    }

    const remainingTtsIds = collectCardTtsIdsFromMap(remainingItems);
    const deletedTtsIds = collectCardTtsIdsFromMap(deletedBySection);
    const targetTtsIds = Array.from(deletedTtsIds).filter(id => !remainingTtsIds.has(id));

    const deletedBasePrefixes = [];
    ['sentences', 'words', 'tenses', 'dialogues'].forEach(sec => {
      (deletedBySection[sec] || []).forEach(it => {
        const base = String(it?.id ?? '').trim();
        if (base && !remainingTtsIds.has(base)) deletedBasePrefixes.push(base);
      });
    });

    const remainingAudioIds = new Set(
      (remainingItems?.dialogues || [])
        .map(d => String(d?.audioId || '').trim())
        .filter(Boolean)
    );
    const targetAudioIds = [...new Set(
      (deletedBySection.dialogues || [])
        .map(d => String(d?.audioId || '').trim())
        .filter(aid => aid && !remainingAudioIds.has(aid))
    )];

    const deleteTtsPromise = new Promise((resTts) => {
      if (typeof IDB_TTS_STORE === 'undefined' || (!targetTtsIds.length && !deletedBasePrefixes.length)) {
        resTts(0);
        return;
      }
      let ttsDeleted = 0;
      try {
        const tx = db.transaction(IDB_TTS_STORE, 'readwrite');
        const store = tx.objectStore(IDB_TTS_STORE);
        const idx = store.index('cardId');
        const deletedKeys = new Set();

        const removeKeys = (keys) => {
          (keys || []).forEach(k => {
            if (deletedKeys.has(k)) return;
            deletedKeys.add(k);
            store.delete(k);
            ttsCachedKeys.delete(k);
            ttsMemDrop(k);
            ttsDeleted += 1;
          });
        };

        targetTtsIds.forEach(cid => {
          const req = idx.getAllKeys(cid);
          req.onsuccess = () => removeKeys(req.result);
        });

        deletedBasePrefixes.forEach(base => {
          ['_ex', '_L'].forEach(suffix => {
            try {
              const range = IDBKeyRange.bound(`${base}${suffix}`, `${base}${suffix}\uffff`);
              const cursorReq = idx.openKeyCursor(range);
              cursorReq.onsuccess = (ev) => {
                const cur = ev.target.result;
                if (!cur) return;
                const cid = String(cur.key || '');
                if (!remainingTtsIds.has(cid)) removeKeys([cur.primaryKey]);
                cur.continue();
              };
            } catch {}
          });
        });

        tx.oncomplete = () => {
          refreshTtsCacheIndex();
          resTts(ttsDeleted);
        };
        tx.onerror = () => resTts(ttsDeleted);
      } catch {
        resTts(ttsDeleted);
      }
    });

    const deleteUploadedPromise = new Promise((resAud) => {
      if (typeof IDB_AUDIO_STORE === 'undefined' || !targetAudioIds.length) {
        resAud(0);
        return;
      }
      let audioDeleted = 0;
      try {
        const tx = db.transaction(IDB_AUDIO_STORE, 'readwrite');
        const store = tx.objectStore(IDB_AUDIO_STORE);
        targetAudioIds.forEach(aid => {
          store.delete(aid);
          audioDeleted += 1;
          if (typeof activeMiniAudioId !== 'undefined' && activeMiniAudioId === aid && typeof closeMiniAudio === 'function') {
            try { closeMiniAudio(); } catch {}
          }
        });
        tx.oncomplete = () => {
          refreshAudioList();
          resAud(audioDeleted);
        };
        tx.onerror = () => resAud(audioDeleted);
      } catch {
        resAud(audioDeleted);
      }
    });

    Promise.all([deleteTtsPromise, deleteUploadedPromise]).then(([ttsDeleted, audioDeleted]) => {
      checkStorageStatus(false);
      resolve({ ttsDeleted, audioDeleted });
    });
  });
}

function clearTtsCacheOnly(opts = {}) {
  const silent = !!(opts && opts.silent);
  const resetMemAndMeta = () => {
    ttsCachedKeys.clear();
    ttsMemClear();
    ttsCacheStats = { count: 0, bytes: 0 };
    updateCacheDotsOnly();
    if (!silent) {
      checkStorageStatus(false);
      showToast('تم مسح كاش النطق الصوتي فقط ✓');
      if (currentView === 'offline' || currentView === 'settings') render();
    }
  };
  return new Promise((resolve) => {
    if (!db) {
      resetMemAndMeta();
      resolve(false);
      return;
    }
    try {
      const tx = db.transaction(IDB_TTS_STORE, 'readwrite');
      tx.objectStore(IDB_TTS_STORE).clear();
      tx.oncomplete = () => {
        resetMemAndMeta();
        resolve(true);
      };
      tx.onerror = () => {
        resetMemAndMeta();
        resolve(false);
      };
    } catch {
      resetMemAndMeta();
      resolve(false);
    }
  });
}

function clearUploadedAudioOnly() {
  if (!db) return;
  try {
    const tx = db.transaction(IDB_AUDIO_STORE, 'readwrite');
    tx.objectStore(IDB_AUDIO_STORE).clear();
    tx.oncomplete = () => {
      audioList = [];
      (items.dialogues || []).forEach(d => { d.audioId = null; });
      persistItems();
      checkStorageStatus(false);
      showToast('تم مسح الصوتيات المرفوعة فقط ✓');
      if (currentView === 'offline' || currentView === 'settings') render();
    };
  } catch (err) { console.warn('[Qabas DB]', err); }
}

async function checkStorageStatus(tryPersist = false) {
  const info = {
    persisted: false,
    usage: 0,
    quota: 0,
    supported: !!(navigator.storage && navigator.storage.estimate)
  };
  try {
    if (navigator.storage && navigator.storage.persisted) {
      info.persisted = await navigator.storage.persisted();
    }
    if (tryPersist && !info.persisted && navigator.storage && navigator.storage.persist) {
      info.persisted = await navigator.storage.persist();
    }
  } catch {}
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const est = await navigator.storage.estimate();
      info.usage = est.usage || 0;
      info.quota = est.quota || 0;
    }
  } catch {}
  storageStatus = info;
  if (currentView === 'offline' || (currentView === 'settings' && settingsSubPage === 'audio')) render();
}

// In-memory LRU of Blob URLs (cacheKey -> blob: URL) so replays/prefetched cards skip IndexedDB reads.
const ttsMemUrls = new Map();
const TTS_MEM_MAX = 40;
function ttsMemGet(key) {
  const u = ttsMemUrls.get(key);
  if (u) { ttsMemUrls.delete(key); ttsMemUrls.set(key, u); }
  return u || null;
}
function ttsMemDrop(key) {
  const u = ttsMemUrls.get(key);
  if (u) { try { URL.revokeObjectURL(u); } catch {} ttsMemUrls.delete(key); }
}
function ttsMemClear() { Array.from(ttsMemUrls.keys()).forEach(ttsMemDrop); }
function ttsMemSet(key, blob) {
  ttsMemDrop(key);
  const url = URL.createObjectURL(blob);
  ttsMemUrls.set(key, url);
  while (ttsMemUrls.size > TTS_MEM_MAX) ttsMemDrop(ttsMemUrls.keys().next().value);
  return url;
}
function getPregenAudioMapForAccent(accent = settings.dialect) {
  const acc = (accent === 'en-GB' || accent === 'en-US') ? accent : 'en-GB';
  if (!pregenAudioMap || typeof pregenAudioMap !== 'object' || Array.isArray(pregenAudioMap)) return {};
  if (pregenAudioMap[acc] && typeof pregenAudioMap[acc] === 'object' && !Array.isArray(pregenAudioMap[acc])) {
    return pregenAudioMap[acc];
  }
  return {};
}

async function loadPregenAudioMap() {
  try {
    if (location.protocol !== 'http:' && location.protocol !== 'https:') return;
    const res = await fetchWithTimeout('./packs/audio-map.json', { cache: 'no-cache' }, 12000);
    if (!res.ok) return;
    const data = await res.json();
    const nextMap = {
      'en-GB': Object.assign({}, getPregenAudioMapForAccent('en-GB')),
      'en-US': Object.assign({}, getPregenAudioMapForAccent('en-US'))
    };
    let changed = false;
    if (data && typeof data === 'object' && data.accents && typeof data.accents === 'object') {
      ['en-GB', 'en-US'].forEach(acc => {
        const itemsObj = data.accents[acc]?.items;
        if (itemsObj && typeof itemsObj === 'object' && !Array.isArray(itemsObj)) {
          nextMap[acc] = Object.assign({}, itemsObj);
          changed = true;
        }
      });
    } else if (data && typeof data === 'object' && data.items && typeof data.items === 'object') {
      const acc = (data.accent === 'en-GB' || data.accent === 'en-US') ? data.accent : 'en-GB';
      nextMap[acc] = Object.assign({}, data.items);
      changed = true;
    }
    if (changed) {
      pregenAudioMap = nextMap;
      safeJsonSet(LS_KEYS.audioMapCache, pregenAudioMap);
    }
  } catch {}
}

function getManifestAudioBaseUrl() {
  try {
    const live = (typeof updatesState !== 'undefined' && updatesState?.catalog?.audioBaseUrl)
      ? String(updatesState.catalog.audioBaseUrl).trim()
      : '';
    if (live) return live.replace(/\/+$/, '');
    if (typeof LS_KEYS !== 'undefined' && LS_KEYS.packsCatalogCache) {
      const cached = safeJsonGet(LS_KEYS.packsCatalogCache, null);
      const fromCache = cached && typeof cached.audioBaseUrl === 'string' ? cached.audioBaseUrl.trim() : '';
      if (fromCache) return fromCache.replace(/\/+$/, '');
    }
  } catch {}
  return '';
}

function buildAudioAssetUrl(rawUrl, baseUrlOverride = null) {
  const u = String(rawUrl ?? '').trim();
  if (!u || u.includes('..') || u.includes('\\')) return '';
  const base = (typeof baseUrlOverride === 'string')
    ? baseUrlOverride.trim().replace(/\/+$/, '')
    : getManifestAudioBaseUrl();
  try {
    let target = u;
    let allowedOrigin = window.location.origin;
    if (base && !/^https?:\/\//i.test(u)) {
      const baseParsed = new URL(base);
      if (baseParsed.protocol === 'https:' || baseParsed.protocol === 'http:') {
        target = `${base}/${u.replace(/^\.?\//, '')}`;
        allowedOrigin = baseParsed.origin;
      }
    } else if (base && /^https?:\/\//i.test(u)) {
      const baseParsed = new URL(base);
      const uParsed = new URL(u);
      if (uParsed.origin === baseParsed.origin) {
        allowedOrigin = baseParsed.origin;
      }
    }
    const resolved = new URL(target, window.location.href);
    if (resolved.origin !== window.location.origin && resolved.origin !== allowedOrigin) return '';
    if (!/\.(mp3|wav|ogg|m4a)$/i.test(resolved.pathname)) return '';
    return resolved.href;
  } catch {
    return '';
  }
}

function sanitizeAudioAssetUrl(rawUrl) {
  return buildAudioAssetUrl(rawUrl);
}

function isAudioUrlCompatibleWithAccent(rawUrl, accent) {
  const s = String(rawUrl ?? '');
  if (!s) return false;
  if (/(?:^|\/)packs\/audio\/(?!en-GB\/|en-US\/)[^/?#]+\.mp3(?:[?#]|$)/i.test(s)) return false;
  if (accent === 'en-US' && /\/packs\/audio\/en-GB\//i.test(s)) return false;
  if (accent === 'en-GB' && /\/packs\/audio\/en-US\//i.test(s)) return false;
  return true;
}

function resolveCardAudioUrl(cardId, explicitUrl = '', accent = settings.dialect) {
  const acc = (accent === 'en-GB' || accent === 'en-US') ? accent : 'en-GB';
  if (explicitUrl && isAudioUrlCompatibleWithAccent(explicitUrl, acc)) {
    const cleanExp = sanitizeAudioAssetUrl(explicitUrl);
    if (cleanExp) return cleanExp;
  }
  const id = String(cardId ?? '').trim();
  if (!id) return '';

  const accentMap = getPregenAudioMapForAccent(acc);
  if (accentMap && accentMap[id]) {
    const mapped = sanitizeAudioAssetUrl(accentMap[id]);
    if (mapped) return mapped;
  }

  // Check card audioUrl / exampleAudioUrls / dialogue line audioUrl in items
  for (const sec of ['sentences', 'words', 'tenses']) {
    const found = (items[sec] || []).find(x => x && x.id === id);
    if (found && found.audioUrl && isAudioUrlCompatibleWithAccent(found.audioUrl, acc)) {
      const u = sanitizeAudioAssetUrl(found.audioUrl);
      if (u) return u;
    }
  }

  const exMatch = id.match(/^(.+)_ex(\d+)$/);
  if (exMatch) {
    const baseId = exMatch[1];
    const exIdx = parseInt(exMatch[2], 10);
    for (const sec of ['sentences', 'words', 'tenses']) {
      const found = (items[sec] || []).find(x => x && x.id === baseId);
      const exUrl = found?.exampleAudioUrls?.[exIdx];
      if (exUrl && isAudioUrlCompatibleWithAccent(exUrl, acc)) {
        const u = sanitizeAudioAssetUrl(exUrl);
        if (u) return u;
      }
    }
  }

  const dlgMatch = id.match(/^(.+)_L(\d+)$/);
  if (dlgMatch) {
    const dlgId = dlgMatch[1];
    const lIdx = parseInt(dlgMatch[2], 10);
    const dlg = (items.dialogues || []).find(d => d && d.id === dlgId);
    const lineUrl = dlg?.lines?.[lIdx]?.audioUrl;
    if (lineUrl && isAudioUrlCompatibleWithAccent(lineUrl, acc)) {
      const u = sanitizeAudioAssetUrl(lineUrl);
      if (u) return u;
    }
  }

  return '';
}

async function fetchPregenAudioBlob(safeAudioUrl, timeoutMs = 6000) {
  if (!safeAudioUrl) return null;
  if (location.protocol !== 'http:' && location.protocol !== 'https:') return null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(safeAudioUrl, { signal: ctrl.signal });
    if (!r.ok) return null;
    const b = await r.blob();
    if (!b || !b.size) return null;
    return (b.type || '').startsWith('audio/') ? b : new Blob([b], { type: 'audio/mpeg' });
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function cacheAudioBlobOnPlay({ key, cardId, accent, text, blob, source = 'pack-mp3' }) {
  if (!key || !blob || !blob.size || !db) return;
  if (ttsCachedKeys.has(key)) return;
  Promise.resolve().then(() =>
    idbPutTtsCache({
      key,
      cardId,
      accent,
      text,
      blob,
      size: blob.size,
      createdAt: new Date().toISOString(),
      source
    }, { silentQuota: true })
  ).catch(() => {});
}

function sanitizeAudioPackMeta(raw, fallbackAccent = 'en-GB') {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const mapUrl = String(raw.mapUrl || '').trim();
  if (!mapUrl || mapUrl.includes('..') || mapUrl.includes('\\')) return null;
  try {
    const resolved = new URL(mapUrl, window.location.href);
    if (resolved.origin !== window.location.origin) return null;
    if (!resolved.pathname.toLowerCase().endsWith('.json')) return null;
  } catch {
    return null;
  }
  const rawAccent = String(raw.accent || fallbackAccent || 'en-GB').trim();
  const accent = (rawAccent === 'en-GB' || rawAccent === 'en-US') ? rawAccent : 'en-GB';
  const defaultBase = `packs/audio/${accent}/`;
  const basePath = String(raw.basePath || defaultBase).trim();
  return {
    version: String(raw.version || '1.0.0').trim(),
    accent,
    count: Math.max(0, parseInt(raw.count, 10) || 0),
    mapUrl,
    basePath: (basePath && !basePath.includes('..') && !basePath.includes('\\')) ? basePath : defaultBase
  };
}

function sanitizeAudioPacksMeta(rawAudioPacks, legacyAudioPack = null) {
  const result = {};
  if (rawAudioPacks && typeof rawAudioPacks === 'object' && !Array.isArray(rawAudioPacks)) {
    ['en-GB', 'en-US'].forEach(acc => {
      const clean = sanitizeAudioPackMeta(rawAudioPacks[acc], acc);
      if (clean) result[acc] = clean;
    });
  }
  if (!Object.keys(result).length && legacyAudioPack) {
    const legacy = sanitizeAudioPackMeta(legacyAudioPack);
    if (legacy) result[legacy.accent] = legacy;
  }
  return Object.keys(result).length ? result : null;
}

function idbEnsureTtsKeysLoaded() {
  return new Promise((resolve) => {
    if (!db) return resolve(false);
    try {
      const tx = db.transaction(IDB_TTS_STORE, 'readonly');
      const req = tx.objectStore(IDB_TTS_STORE).getAllKeys();
      req.onsuccess = () => {
        (req.result || []).forEach(k => ttsCachedKeys.add(k));
        resolve(true);
      };
      req.onerror = () => resolve(false);
    } catch { resolve(false); }
  });
}

function countMissingAudioForAccent(accent = settings.dialect) {
  const acc = (accent === 'en-GB' || accent === 'en-US') ? accent : 'en-GB';
  const targets = (typeof getAllTtsTargets === 'function') ? getAllTtsTargets() : [];
  let missing = 0;
  const seen = new Set();
  for (const t of targets) {
    if (!t || !t.cardId || !t.text) continue;
    const cleanText = String(t.text).trim();
    if (!cleanText) continue;
    const key = buildTtsCacheKey(t.cardId, acc, cleanText);
    if (seen.has(key)) continue;
    seen.add(key);
    if (!ttsCachedKeys.has(key)) missing += 1;
  }
  return { total: seen.size, missing, cached: Math.max(0, seen.size - missing), accent: acc };
}

async function checkMissingAudioForAccent(accent = settings.dialect, reloadIdb = true) {
  if (reloadIdb) await idbEnsureTtsKeysLoaded();
  return countMissingAudioForAccent(accent);
}

async function syncMissingAudioFromPack(audioPackOrPacks, opts = {}) {
  const requestedAccent = (opts.accent === 'en-GB' || opts.accent === 'en-US')
    ? opts.accent
    : ((settings.dialect === 'en-GB' || settings.dialect === 'en-US') ? settings.dialect : 'en-GB');

  let cleanPack = null;
  if (audioPackOrPacks && typeof audioPackOrPacks === 'object' && !Array.isArray(audioPackOrPacks)) {
    if (audioPackOrPacks['en-GB'] || audioPackOrPacks['en-US']) {
      cleanPack = sanitizeAudioPackMeta(audioPackOrPacks[requestedAccent], requestedAccent);
    } else {
      const single = sanitizeAudioPackMeta(audioPackOrPacks, requestedAccent);
      if (single && single.accent === requestedAccent) cleanPack = single;
    }
  }
  if (!cleanPack) {
    return { ok: true, added: 0, skipped: 0, failed: 0, available: 0, accent: requestedAccent, version: '' };
  }
  if (location.protocol !== 'http:' && location.protocol !== 'https:') {
    return { ok: false, added: 0, skipped: 0, failed: 0, available: cleanPack.count, accent: requestedAccent, version: cleanPack.version };
  }
  if (!db || !navigator.onLine) {
    return { ok: false, added: 0, skipped: 0, failed: 0, available: cleanPack.count, accent: requestedAccent, version: cleanPack.version };
  }

  const packAccent = requestedAccent;
  const ctrl = new AbortController();
  const mapTimer = setTimeout(() => ctrl.abort(), 8000);
  let remoteMap = null;
  try {
    const resolved = new URL(cleanPack.mapUrl, window.location.href);
    const bustUrl = `${resolved.href}${resolved.href.includes('?') ? '&' : '?'}t=${Date.now()}`;
    const res = await fetch(bustUrl, { cache: 'no-store', signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (data && typeof data === 'object' && data.accents && typeof data.accents === 'object') {
      const accItems = data.accents[packAccent]?.items;
      remoteMap = (accItems && typeof accItems === 'object' && !Array.isArray(accItems)) ? accItems : {};
    } else if (data && typeof data === 'object' && data.items && typeof data.items === 'object') {
      const mapAccent = (data.accent === 'en-GB' || data.accent === 'en-US') ? data.accent : 'en-GB';
      remoteMap = (mapAccent === packAccent) ? data.items : {};
    } else {
      throw new Error('invalid_audio_map');
    }
  } catch {
    return { ok: false, added: 0, skipped: 0, failed: 1, available: cleanPack.count, accent: packAccent, version: cleanPack.version };
  } finally {
    clearTimeout(mapTimer);
  }

  const otherAccent = packAccent === 'en-GB' ? 'en-US' : 'en-GB';
  pregenAudioMap = {
    [otherAccent]: Object.assign({}, getPregenAudioMapForAccent(otherAccent)),
    [packAccent]: Object.assign({}, remoteMap)
  };
  safeJsonSet(LS_KEYS.audioMapCache, pregenAudioMap);

  const availableCount = Object.keys(remoteMap).length;
  if (!availableCount) {
    return { ok: true, added: 0, skipped: 0, failed: 0, available: 0, accent: packAccent, version: cleanPack.version };
  }

  await idbEnsureTtsKeysLoaded();

  const targetFilter = (opts.section || opts.level)
    ? { section: opts.section || '', level: opts.level || '' }
    : null;
  const targets = (typeof getAllTtsTargets === 'function') ? getAllTtsTargets(targetFilter) : [];
  const queue = [];
  const seenKeys = new Set();
  let skipped = 0;

  for (const t of targets) {
    if (!t || !t.cardId || !t.text) continue;
    const cleanText = String(t.text).trim();
    if (!cleanText) continue;
    const cacheKey = buildTtsCacheKey(t.cardId, packAccent, cleanText);
    if (seenKeys.has(cacheKey)) continue;
    seenKeys.add(cacheKey);
    if (ttsCachedKeys.has(cacheKey)) {
      skipped += 1;
      continue;
    }

    let rawUrl = remoteMap[t.cardId] || '';
    if (!rawUrl && /_L(\d+)$/.test(t.cardId)) {
      const altId = t.cardId.replace(/_L(\d+)$/, '_$1');
      rawUrl = remoteMap[altId] || '';
    }
    const safeUrl = sanitizeAudioAssetUrl(rawUrl) || resolveCardAudioUrl(t.cardId, '', packAccent);
    if (!safeUrl) continue;

    queue.push({ cacheKey, cardId: t.cardId, text: cleanText, safeUrl });
  }

  if (!queue.length) {
    return { ok: true, added: 0, skipped, failed: 0, available: availableCount, accent: packAccent, version: cleanPack.version };
  }

  const concurrency = Math.max(1, Math.min(6, Number(opts.concurrency) || 4));
  const pendingRecords = [];
  let cursor = 0;
  let failed = 0;
  let added = 0;

  async function flushRecords(forceAll = false) {
    if (!pendingRecords.length || (!forceAll && pendingRecords.length < 20)) return;
    const batch = pendingRecords.splice(0, pendingRecords.length);
    let saved = 0;
    if (typeof idbPutTtsBatch === 'function') {
      saved = await idbPutTtsBatch(batch);
      if (saved > 0) batch.forEach(r => ttsMemDrop(r.key));
    } else {
      for (const rec of batch) {
        if (await idbPutTtsCache(rec)) saved += 1;
      }
    }
    added += saved;
    failed += (batch.length - saved);
  }

  async function worker() {
    while (cursor < queue.length) {
      const idx = cursor++;
      const job = queue[idx];
      const blob = await fetchPregenAudioBlob(job.safeUrl, 8000);
      if (!blob) {
        failed += 1;
        continue;
      }
      pendingRecords.push({
        key: job.cacheKey,
        cardId: job.cardId,
        accent: packAccent,
        text: job.text,
        blob,
        size: blob.size,
        createdAt: new Date().toISOString(),
        source: 'pack-mp3'
      });
      if (pendingRecords.length >= 20) {
        await flushRecords(false);
      }
    }
  }

  const workers = [];
  for (let i = 0; i < Math.min(concurrency, queue.length); i++) {
    workers.push(worker());
  }
  await Promise.all(workers);
  await flushRecords(true);

  if (added > 0) {
    refreshTtsCacheIndex();
    checkStorageStatus(false);
  }

  return { ok: true, added, skipped, failed, available: availableCount, accent: packAccent, version: cleanPack.version };
}

async function prefetchTts(text, cardId, accent = settings.dialect) {
  const key = buildTtsCacheKey(cardId, accent, text);
  if (ttsMemUrls.has(key)) return;
  if (ttsCachedKeys.has(key)) {
    const rec = await idbGetTtsCache(key);
    if (rec && rec.blob) ttsMemSet(key, rec.blob);
    return;
  }
  const readyUrl = resolveCardAudioUrl(cardId);
  if (readyUrl && navigator.onLine) {
    const blob = await fetchPregenAudioBlob(readyUrl, 4000);
    if (blob) {
      await idbPutTtsCache({
        key,
        cardId,
        accent,
        text: String(text || '').trim(),
        blob,
        size: blob.size,
        createdAt: new Date().toISOString(),
        source: 'pack-mp3'
      });
      ttsMemSet(key, blob);
    }
  }
}
function prefetchNextCardTts() {
  try {
    let nxt = null;
    if (currentView === 'globalReview' && reviewSessionActive) nxt = reviewQueue[reviewIdx + 1]?.item;
    else if (studySession && studySession.active) {
      const id = studySession.queueIds[studySession.idx + 1];
      nxt = (items[studySession.sec] || []).find(x => x.id === id);
    }
    if (nxt && nxt.en) prefetchTts(String(nxt.en).trim(), nxt.id);
  } catch {}
}

function isCardCached(cardId, text, accent) {
  return ttsCachedKeys.has(buildTtsCacheKey(cardId, accent || settings.dialect, text));
}

function updateCacheDotsOnly() {
  const dots = document.querySelectorAll('[data-cache-dot-id]');
  dots.forEach(dot => {
    const id = dot.getAttribute('data-cache-dot-id');
    const txt = dot.getAttribute('data-cache-dot-text') || '';
    const cached = isCardCached(id, txt, settings.dialect);
    dot.classList.toggle('bg-teal-400', cached);
    dot.classList.toggle('bg-slate-400/40', !cached);
    dot.classList.toggle('dark:bg-slate-600', !cached);
  });
}

/*************************************************************************
 * 5. GEMINI API INTEGRATION (x-goog-api-key header + HTTP codes)
 *************************************************************************/
function mapGeminiHttpError(status, rawMsg) {
  const cleanRaw = rawMsg ? String(rawMsg).slice(0, 220) : '';
  let ar = `خطأ في الاتصال (${status})`;
  if (status === 400) ar = 'طلب غير صالح أو صيغة مفتاح غير مقبولة (400)';
  else if (status === 401) ar = 'فشل الاستيثاق (401) — انتظر دقيقة واحدة بعد إنشاء مفتاح AQ. الجديد ثم أعد المحاولة';
  else if (status === 402) ar = 'رصيد الفوترة صفري (402)';
  else if (status === 403) ar = 'مرفوض (403) — تحقق من تفعيل/التحقق من المشروع أو قيود المفتاح في AI Studio';
  else if (status === 429) ar = 'تم تجاوز الحصة أو حد الطلبات (429)';
  return { ar, raw: cleanRaw };
}

async function testApiKey() {
  const inputEl = document.getElementById('settingsApiKeyInput');
  const cleanKey = (inputEl ? inputEl.value : apiKey).trim();
  if (!cleanKey) {
    apiTestStatus = { ok: false, code: 0, title: 'أدخل مفتاح Gemini API أولاً', detail: '' };
    renderApiTestStatusBox();
    showToast('أدخل المفتاح أولاً');
    return;
  }
  apiKey = cleanKey;
  safeStorageSet(LS_KEYS.apiKey, apiKey);
  apiTestStatus = { ok: null, code: 0, title: 'جارٍ فحص المفتاح عبر x-goog-api-key...', detail: '' };
  renderApiTestStatusBox();

  try {
    const res = await fetchWithTimeout('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1', {
      method: 'GET',
      headers: { 'x-goog-api-key': cleanKey }
    }, 15000);
    if (res.ok) {
      apiTestStatus = {
        ok: true,
        code: res.status,
        title: `تم التحقق بنجاح ✓ (${res.status})`,
        detail: 'المفتاح صالح ويعمل مع واجهة Gemini API عبر ترويسة x-goog-api-key.'
      };
      showToast('مفتاح Gemini API صالح ويعمل ✓');
    } else {
      let rawMsg = '';
      try {
        const errData = await res.json();
        rawMsg = errData?.error?.message || '';
      } catch {}
      const mapped = mapGeminiHttpError(res.status, rawMsg);
      let probe = null;
      if (res.status === 401 || res.status === 403) probe = await probeGenerateContent(cleanKey);
      if (probe && probe.ok) {
        geminiBlockedUntil = 0;
        apiTestStatus = {
          ok: true, code: 200,
          title: 'ListModels مرفوض لكن generateContent يعمل ✓',
          detail: `قائمة النماذج أعطت ${res.status}، بينما طلب التوليد نجح — قد يعمل النطق/الاستخراج بهذا المفتاح.`
        };
        showToast('generateContent يعمل بهذا المفتاح ✓');
      } else {
        const extra = probe ? ` — وفشل generateContent أيضاً (${probe.status || 'ERR'}): استخدم أصوات الجهاز أو حزمة MP3.` : '';
        apiTestStatus = { ok: false, code: res.status, title: mapped.ar + extra, detail: mapped.raw };
        showToast(mapped.ar, 4500);
      }
    }
  } catch (err) {
    apiTestStatus = {
      ok: false,
      code: 0,
      title: 'تعذّر الوصول إلى الخادم — تحقق من اتصال الإنترنت أو حظر CORS',
      detail: err?.message || ''
    };
    showToast('فشل الاتصال بخادم Google API');
  }
  renderApiTestStatusBox();
}

async function probeGenerateContent(key) {
  try {
    const r = await fetchWithTimeout('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ contents: [{ parts: [{ text: 'ping' }] }], generationConfig: { maxOutputTokens: 5 } })
    }, 15000);
    return { ok: r.ok, status: r.status };
  } catch { return { ok: false, status: 0 }; }
}

function renderApiTestStatusBox() {
  const box = document.getElementById('apiTestStatusBox');
  if (!box) return;
  if (!apiTestStatus) { box.classList.add('hidden'); return; }
  box.classList.remove('hidden');
  const tone = apiTestStatus.ok === true
    ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-700 dark:text-emerald-300'
    : apiTestStatus.ok === false
      ? 'bg-rose-500/10 border-rose-500/35 text-rose-700 dark:text-rose-300'
      : 'bg-sky-500/10 border-sky-500/35 text-sky-700 dark:text-sky-300';
  box.className = `p-3 rounded-xl border text-xs space-y-1 ${tone}`;
  box.innerHTML = `
    <div class="font-extrabold">${escapeHtml(apiTestStatus.title)}</div>
    ${apiTestStatus.detail ? `<div class="en-text text-[11px] opacity-85 break-words">${escapeHtml(apiTestStatus.detail)}</div>` : ''}
  `;
}

function pcmL16ToWavBlob(pcmBytes, sampleRate = 24000, numChannels = 1) {
  const byteRate = sampleRate * numChannels * 2;
  const blockAlign = numChannels * 2;
  const buffer = new ArrayBuffer(44 + pcmBytes.length);
  const view = new DataView(buffer);
  const writeStr = (off, s) => { for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i)); };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + pcmBytes.length, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, pcmBytes.length, true);
  new Uint8Array(buffer, 44).set(pcmBytes);
  return new Blob([buffer], { type: 'audio/wav' });
}

async function fetchGeminiTtsBlob(text, accent) {
  const cleanKey = (apiKey || '').trim();
  if (!cleanKey) return { ok: false, status: 0, error: 'لم يتم إدخال مفتاح Gemini API في الإعدادات.' };
  const model = settings.geminiModel || 'gemini-2.5-flash-preview-tts';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const voiceName = accent === 'en-GB' ? 'Charon' : 'Puck';
  const prompt = accent === 'en-GB'
    ? `Say clearly in a natural British English accent: ${text}`
    : `Say clearly in a natural American English accent: ${text}`;

  try {
    const res = await fetchWithTimeout(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': cleanKey
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName } }
          }
        }
      })
    }, 25000);
    if (!res.ok) {
      let rawMsg = '';
      try { const e = await res.json(); rawMsg = e?.error?.message || ''; } catch {}
      const mapped = mapGeminiHttpError(res.status, rawMsg);
      return { ok: false, status: res.status, error: mapped.ar, raw: mapped.raw };
    }
    const data = await res.json();
    const part = data?.candidates?.[0]?.content?.parts?.find(p => p.inlineData?.data);
    if (!part) return { ok: false, status: 200, error: 'لم يُرجع النموذج بيانات صوتية.' };
    const mime = part.inlineData.mimeType || 'audio/L16;rate=24000';
    const binStr = atob(part.inlineData.data);
    const bytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
    let blob;
    if (/pcm|L16/i.test(mime)) {
      const rateMatch = mime.match(/rate=(\d+)/i);
      const sr = rateMatch ? parseInt(rateMatch[1], 10) : 24000;
      blob = pcmL16ToWavBlob(bytes, sr, 1);
    } else {
      blob = new Blob([bytes], { type: mime });
    }
    return { ok: true, blob, mime: blob.type };
  } catch (err) {
    return { ok: false, status: 0, error: err?.message || 'خطأ شبكة أثناء توليد الصوت' };
  }
}

/*************************************************************************
 * 6. MULTI-TIER TTS ENGINE
 *************************************************************************/
/*************************************************************************
 * 6a. WEB SPEECH VOICE MANAGEMENT (local voices, accent-aware)
 *************************************************************************/
function normVoiceLang(l) {
  const s = String(l || '').replace(/_/g, '-');
  const low = s.toLowerCase();
  if (low === 'eng-gbr') return 'en-GB';
  if (low === 'eng-usa') return 'en-US';
  const m = s.match(/^([a-z]{2,3})-([a-z]{2,3})/i);
  return m ? (m[1].toLowerCase() + '-' + m[2].toUpperCase()) : s;
}
function voiceId(v) { return `${v.name}|${v.lang}`; }

function refreshWebVoices() {
  if (!('speechSynthesis' in window)) return [];
  try { webVoices = window.speechSynthesis.getVoices() || []; } catch { webVoices = []; }
  return webVoices;
}

function ensureWebVoices(timeoutMs = 1500) {
  return new Promise((resolve) => {
    if (!('speechSynthesis' in window)) return resolve([]);
    if (refreshWebVoices().length) return resolve(webVoices);
    let done = false;
    const finish = () => { if (done) return; done = true; refreshWebVoices(); resolve(webVoices); };
    try { window.speechSynthesis.addEventListener('voiceschanged', finish, { once: true }); } catch {}
    setTimeout(finish, timeoutMs);
  });
}

function getVoicesForAccent(accent) {
  return webVoices.filter(v => normVoiceLang(v.lang) === accent);
}

// Local voices win offline; "Natural" online voices (Edge) win while online.
function scoreVoice(v, online) {
  const n = String(v.name || '').toLowerCase();
  let s = 0;
  if (v.localService) s += 30; else if (!online) return -1;
  if (/natural|neural/.test(n)) s += v.localService ? 20 : 45;
  if (/google/.test(n)) s += 8;
  if (/microsoft/.test(n)) s += 6;
  if (v.default) s += 2;
  return s;
}

function pickBestVoice(accent, ignorePref = false) {
  if (!webVoices.length) refreshWebVoices();
  const online = navigator.onLine;
  if (!ignorePref) {
    const pref = settings.voicePref && settings.voicePref[accent];
    if (pref) {
      const chosen = webVoices.find(v => voiceId(v) === pref);
      if (chosen && (chosen.localService || online)) return chosen;
    }
  }
  const ranked = getVoicesForAccent(accent)
    .map(v => ({ v, s: scoreVoice(v, online) }))
    .filter(x => x.s >= 0)
    .sort((a, b) => b.s - a.s);
  return ranked.length ? ranked[0].v : null;
}

let activeWebUtterance = null;

const FEMALE_VOICE_RE = /(#female|\bfemale\b|\bwoman\b|\bgirl\b|\b(aria|jenny|sonia|libby|maisie|ava|emma|michelle|ana|ashley|amber|cora|elizabeth|monica|natasha|clara|molly|emily|hazel|susan|zira|helena|catherine|linda|samantha|victoria|karen|moira|tessa|fiona|veena|allison|salli|joanna|kendra|kimberly|ivy|amy|sarah|hannah|olivia)\b)/i;
const MALE_VOICE_RE = /(#male|\bmale\b|\bman\b|\bboy\b|\b(guy|ryan|christopher|eric|andrew|brian|steffan|roger|jacob|liam|connor|mitchell|thomas|alfie|elliot|ethan|noah|oliver|david|mark|george|james|richard|daniel|alex|fred|tom|arthur|gordon|lee|rishi|matthew|justin|joey|russell|geraint)\b)/i;

function normalizeDialogueGender(raw) {
  const g = String(raw ?? '').trim().toLowerCase();
  if (g === 'male' || g === 'm') return 'male';
  if (g === 'female' || g === 'f') return 'female';
  return 'unknown';
}

function getLineSpeakerKey(line) {
  const s = String(line?.speaker ?? '').trim();
  if (s) return s;
  const n = String(line?.name ?? '').trim();
  return n || 'A';
}

function classifyWebVoiceGender(v) {
  if (!v) return 'unknown';
  const probe = `${v.name || ''} ${v.voiceURI || ''}`;
  if (FEMALE_VOICE_RE.test(probe)) return 'female';
  if (MALE_VOICE_RE.test(probe)) return 'male';
  return 'unknown';
}

function getDialogueVoiceCandidates(accent) {
  if (!webVoices.length) refreshWebVoices();
  const online = navigator.onLine;
  const primary = getVoicesForAccent(accent)
    .map(v => ({ v, s: scoreVoice(v, online) }))
    .filter(x => x.s >= 0)
    .sort((a, b) => b.s - a.s)
    .map(x => x.v);

  const pref = settings.voicePref && settings.voicePref[accent];
  if (pref) {
    const pIdx = primary.findIndex(v => voiceId(v) === pref);
    if (pIdx > 0) {
      const [pv] = primary.splice(pIdx, 1);
      primary.unshift(pv);
    }
  }
  if (primary.length >= 3) return primary;

  const seen = new Set(primary.map(voiceId));
  const secondary = webVoices
    .filter(v => /^en(-|$)/i.test(normVoiceLang(v.lang)) && !seen.has(voiceId(v)))
    .map(v => ({ v, s: scoreVoice(v, online) }))
    .filter(x => x.s >= 0)
    .sort((a, b) => b.s - a.s)
    .map(x => x.v);
  return [...primary, ...secondary];
}

function pickEdgeNeuralVoice(accent, gender, genderSlot, overallSlot) {
  const isGb = accent === 'en-GB';
  const maleList = isGb
    ? ['en-GB-RyanNeural', 'en-GB-ThomasNeural', 'en-GB-AlfieNeural']
    : ['en-US-GuyNeural', 'en-US-ChristopherNeural', 'en-US-EricNeural'];
  const femaleList = isGb
    ? ['en-GB-SoniaNeural', 'en-GB-LibbyNeural', 'en-GB-MaisieNeural']
    : ['en-US-AriaNeural', 'en-US-JennyNeural', 'en-US-MichelleNeural'];
  const mixedList = isGb
    ? ['en-GB-RyanNeural', 'en-GB-SoniaNeural', 'en-GB-ThomasNeural', 'en-GB-LibbyNeural']
    : ['en-US-GuyNeural', 'en-US-AriaNeural', 'en-US-ChristopherNeural', 'en-US-JennyNeural'];

  if (gender === 'male') return maleList[genderSlot % maleList.length];
  if (gender === 'female') return femaleList[genderSlot % femaleList.length];
  return mixedList[overallSlot % mixedList.length];
}

function buildDialogueVoicePlan(dialogue, accent = settings.dialect) {
  const plan = new Map();
  const lines = Array.isArray(dialogue?.lines) ? dialogue.lines : [];
  if (!lines.length) return plan;

  // 1. Collect unique speakers in order of appearance, aggregating optional gender
  const speakers = [];
  const byKey = new Map();
  lines.forEach(l => {
    if (!l) return;
    const key = getLineSpeakerKey(l);
    const g = normalizeDialogueGender(l.gender);
    if (!byKey.has(key)) {
      const sp = { key, name: String(l.name || key).trim() || key, gender: g, idx: speakers.length };
      byKey.set(key, sp);
      speakers.push(sp);
    } else if (g !== 'unknown' && byKey.get(key).gender === 'unknown') {
      byKey.get(key).gender = g;
    }
  });

  // 2. Discover candidate browser voices
  const candidates = getDialogueVoiceCandidates(accent);
  const malePool = candidates.filter(v => classifyWebVoiceGender(v) === 'male');
  const femalePool = candidates.filter(v => classifyWebVoiceGender(v) === 'female');
  const nonFemalePool = candidates.filter(v => classifyWebVoiceGender(v) !== 'female');
  const nonMalePool = candidates.filter(v => classifyWebVoiceGender(v) !== 'male');

  const usedVoiceIds = new Set();
  const usageCounts = new Map();
  const genderSlots = { male: 0, female: 0, unknown: 0 };

  const pickDistinct = (pool) => {
    if (!pool || !pool.length) return null;
    const unused = pool.find(v => !usedVoiceIds.has(voiceId(v)));
    if (unused) return unused;
    let best = pool[0];
    let bestCnt = usageCounts.get(voiceId(best)) || 0;
    for (let i = 1; i < pool.length; i++) {
      const c = usageCounts.get(voiceId(pool[i])) || 0;
      if (c < bestCnt) { best = pool[i]; bestCnt = c; }
    }
    return best;
  };

  const assignments = speakers.map((sp) => {
    let chosen = null;
    if (sp.gender === 'male') {
      chosen = pickDistinct(malePool) || pickDistinct(nonFemalePool) || pickDistinct(candidates);
    } else if (sp.gender === 'female') {
      chosen = pickDistinct(femalePool) || pickDistinct(nonMalePool) || pickDistinct(candidates);
    } else {
      chosen = pickDistinct(candidates);
    }
    const vKey = chosen ? voiceId(chosen) : '__single_fallback__';
    const occ = usageCounts.get(vKey) || 0;
    usageCounts.set(vKey, occ + 1);
    if (chosen) usedVoiceIds.add(vKey);

    const gSlot = genderSlots[sp.gender] || 0;
    genderSlots[sp.gender] = gSlot + 1;
    const edgeVoice = pickEdgeNeuralVoice(accent, sp.gender, gSlot, sp.idx);

    return { sp, chosen, vKey, occ, gSlot, edgeVoice };
  });

  // 3. No artificial pitch/rate shifts (avoids voice distortion when only one browser voice exists);
  //    rely strictly on distinct real voices when available.
  assignments.forEach((a) => {
    const totalSharing = usageCounts.get(a.vKey) || 1;
    plan.set(a.sp.key, {
      speaker: a.sp.key,
      name: a.sp.name,
      gender: a.sp.gender,
      voice: a.chosen,
      pitch: 1.0,
      rateMul: 1.0,
      sharedVoice: totalSharing > 1,
      edgeVoice: a.edgeVoice
    });
  });

  return plan;
}

async function speakWithWebSpeech(cleanText, accent, onEnd, speechProfile = null) {
  await ensureWebVoices();
  return new Promise((resolve) => {
    try {
      const u = new SpeechSynthesisUtterance(cleanText);
      activeWebUtterance = u;
      let voice = (speechProfile && speechProfile.voice) ? speechProfile.voice : pickBestVoice(accent);
      if (!voice) {
        const online = navigator.onLine;
        voice = webVoices.find(v => /^en/i.test(normVoiceLang(v.lang)) && (v.localService || online)) || null;
        if (!voiceNoticeShown[accent]) {
          voiceNoticeShown[accent] = true;
          showInlineAudioNotice(`لا يوجد صوت ${accent === 'en-GB' ? 'بريطاني (en-GB)' : 'أمريكي (en-US)'} متاح على جهازك${online ? '' : ' بدون إنترنت'} — استُخدم أقرب صوت. راجع الإعدادات ← أصوات الجهاز.`, cleanText);
        }
      }
      if (voice) { u.voice = voice; u.lang = voice.lang; } else { u.lang = accent; }
      u.rate = speechRate;
      u.pitch = 1;
      u.onend = () => {
        if (activeWebUtterance === u) activeWebUtterance = null;
        if (onEnd) onEnd();
        resolve(true);
      };
      u.onerror = (ev) => {
        if (activeWebUtterance === u) activeWebUtterance = null;
        const code = ev && ev.error;
        if (code !== 'canceled' && code !== 'interrupted') {
          showInlineAudioNotice('تعذّر تشغيل النطق المحلي — جرّب صوتاً آخر من الإعدادات ← أصوات الجهاز، أو استورد ملفات MP3.', cleanText);
        }
        resolve(false);
      };
      window.speechSynthesis.speak(u);
    } catch {
      activeWebUtterance = null;
      showInlineAudioNotice('النطق غير متاح في هذا المتصفح.', cleanText);
      resolve(false);
    }
  });
}

function setVoicePref(accent, id) {
  if (!settings.voicePref || typeof settings.voicePref !== 'object') settings.voicePref = {};
  settings.voicePref[accent] = id || '';
  persistSettings();
  updateVoicePanel();
}

function testVoice(accent) {
  if (!('speechSynthesis' in window)) { showToast('المتصفح لا يدعم Web Speech API'); return; }
  TTSEngine.stop();
  if (!pickBestVoice(accent)) {
    showToast(`لا يوجد صوت ${accent} متاح الآن على هذا الجهاز — راجع دليل التنزيل أدناه`, 4200);
  }
  const sample = accent === 'en-GB'
    ? 'Good morning. This is the British voice. Could you repeat that, please?'
    : 'Good morning. This is the American voice. Could you say that again, please?';
  speakWithWebSpeech(sample, accent);
}

function renderVoiceBlock(accent, label) {
  const list = getVoicesForAccent(accent);
  const local = list.filter(v => v.localService).length;
  const online = list.length - local;
  const auto = pickBestVoice(accent, true);
  const pref = (settings.voicePref && settings.voicePref[accent]) || '';
  const opts = list.map(v => {
    const tag = v.localService ? 'محلي ✓' : 'يحتاج إنترنت';
    return `<option value="${escapeAttr(voiceId(v))}" ${pref === voiceId(v) ? 'selected' : ''}>${escapeHtml(v.name)} — ${tag}</option>`;
  }).join('');
  return `
    <div class="p-3 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a] space-y-2.5">
      <div class="flex items-center justify-between gap-2">
        <span class="font-extrabold text-xs">${label} <span class="en-text text-[10px] opacity-70">${accent}</span></span>
        <span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${list.length ? 'bg-emerald-500/15 text-emerald-500' : 'bg-rose-500/15 text-rose-500'}">${list.length ? `${local} محلي • ${online} أونلاين` : 'لا توجد أصوات'}</span>
      </div>
      <div class="flex flex-col sm:flex-row gap-2">
        ${list.length ? `
          <select aria-label="اختيار صوت ${label}" onchange="setVoicePref('${accent}', this.value)" class="en-text flex-1 min-w-0 min-h-[44px] px-3 py-2 rounded-xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-xs font-bold">
            <option value="">تلقائي${auto ? ' — ' + escapeHtml(auto.name) : ''}</option>
            ${opts}
          </select>
        ` : `<div class="flex-1 text-[11px] leading-relaxed text-rose-500 font-bold py-1">لم يكتشف المتصفح أي صوت ${accent} على هذا الجهاز. راجع دليل التنزيل أدناه ثم اضغط «تحديث القائمة».</div>`}
        <button type="button" onclick="testVoice('${accent}')" class="min-h-[44px] px-4 py-2 rounded-xl bg-teal-500/15 hover:bg-teal-500/25 text-teal-600 dark:text-teal-400 text-xs font-extrabold shrink-0 transition">🔈 جرّب صوت ${label}</button>
      </div>
    </div>`;
}

function renderVoicePanelInner() {
  if (!('speechSynthesis' in window)) {
    return `<div class="text-xs text-rose-500 font-bold">هذا المتصفح لا يدعم Web Speech API.</div>`;
  }
  const activeAccent = (settings && settings.dialect === 'en-GB') ? 'en-GB' : 'en-US';
  const activeLabel = activeAccent === 'en-GB' ? 'بريطاني' : 'أمريكي';
  return `
    ${renderVoiceBlock(activeAccent, activeLabel)}
    <div class="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-[#94a3b8]">
      <span>الأصوات المكتشفة: <b class="en-text">${webVoices.length}</b> • ${navigator.onLine ? 'متصل (أونلاين + محلي)' : 'أوفلاين (محلي فقط)'}</span>
      <button type="button" onclick="ensureWebVoices(600).then(updateVoicePanel); showToast('تم تحديث قائمة الأصوات')" class="min-h-[36px] px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#1c2840] font-bold shrink-0 active:scale-95 transition">تحديث القائمة</button>
    </div>
    <details class="rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a] p-3 text-[11px] leading-relaxed">
      <summary class="font-extrabold cursor-pointer py-0.5">📘 كيف أنزّل حزمة الصوت؟</summary>
      <div class="mt-2 space-y-2 text-slate-600 dark:text-slate-300">
        <div><b>Windows 10/11 مع Edge:</b>
          <div>١) الإعدادات ← الوقت واللغة ← اللغة والمنطقة ← «إضافة لغة» ← English (United Kingdom) أو English (United States).</div>
          <div>٢) من خيارات اللغة نزّل «الكلام/Speech» (أو الإعدادات ← الوقت واللغة ← الكلام ← إدارة الأصوات ← إضافة أصوات).</div>
          <div>٣) أغلق Edge تماماً وأعد فتحه ثم اضغط «تحديث القائمة». عند وجود إنترنت قد تظهر أيضاً أصوات «Online (Natural)» الأعلى جودة، وهي لا تعمل أوفلاين.</div>
        </div>
        <div><b>Android مع Chrome (Tecno):</b>
          <div>١) الإعدادات ← اللغات والإدخال (أو ابحث عن «تحويل النص إلى كلام») ← المحرّك المفضّل: Google Speech Services.</div>
          <div>٢) اضغط ⚙ بجانبه ← «تثبيت بيانات الصوت» ← اختر English (United Kingdom) أو (United States) ← نزّل صوتاً محلياً.</div>
          <div>٣) أعد تشغيل Chrome ثم «تحديث القائمة». قد تختلف أسماء القوائم قليلاً في واجهة HiOS.</div>
        </div>
        <div class="opacity-80">إن بقيت الجودة غير مرضية: استخدم حزمة MP3 من اللابتوب (الأرشيف والاستيراد) فهي أوضح وتعمل أوفلاين بنفس الجودة على الجهازين.</div>
      </div>
    </details>`;
}

function updateVoicePanel() {
  const el = document.getElementById('voicePanel');
  if (el) el.innerHTML = renderVoicePanelInner();
}

/*************************************************************************
 * 6b. LOCAL TTS SERVER (http://127.0.0.1:8765 — GET /health, POST /tts)
 *************************************************************************/
function sanitizeLocalAudioCardId(cardId) {
  const cleaned = String(cardId || '').trim().replace(/[^A-Za-z0-9_.-]/g, '_').replace(/^\.+/, '');
  return cleaned || 'c_item';
}

function ensureLocalDiskKeys() {
  if (!localTts.diskKeys) localTts.diskKeys = { 'en-GB': new Set(), 'en-US': new Set() };
  if (!(localTts.diskKeys['en-GB'] instanceof Set)) localTts.diskKeys['en-GB'] = new Set();
  if (!(localTts.diskKeys['en-US'] instanceof Set)) localTts.diskKeys['en-US'] = new Set();
  return localTts.diskKeys;
}

function hasLocalDiskAudio(cardId, accent = settings.dialect) {
  const acc = (accent === 'en-GB' || accent === 'en-US') ? accent : 'en-GB';
  const map = ensureLocalDiskKeys()[acc];
  const raw = String(cardId || '').trim();
  if (!raw) return false;
  return map.has(raw) || map.has(sanitizeLocalAudioCardId(raw));
}

function countLocalDiskAudioForAccent(accent = settings.dialect) {
  const acc = (accent === 'en-GB' || accent === 'en-US') ? accent : 'en-GB';
  if (localTts.ok === true && localTts.diskLoaded) {
    const targets = (typeof getAllTtsTargets === 'function') ? getAllTtsTargets() : [];
    let missing = 0;
    const seen = new Set();
    for (const t of targets) {
      if (!t || !t.cardId || !t.text) continue;
      const cleanText = String(t.text).trim();
      if (!cleanText) continue;
      const key = buildTtsCacheKey(t.cardId, acc, cleanText);
      if (seen.has(key)) continue;
      seen.add(key);
      if (!hasLocalDiskAudio(t.cardId, acc)) missing += 1;
    }
    return { total: seen.size, missing, cached: Math.max(0, seen.size - missing), accent: acc, source: 'disk' };
  }
  const res = countMissingAudioForAccent(acc);
  return { ...res, source: 'idb' };
}

async function fetchLocalDiskAudioIndex(force = false) {
  if (!settings.localTtsEnabled || localTts.ok !== true) return false;
  const age = Date.now() - (localTts.diskCheckedAt || 0);
  if (!force && localTts.diskLoaded && age < 15000) return true;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 3500);
  try {
    const r = await fetch(LOCAL_TTS_URL + '/audio/status', { signal: ctrl.signal });
    if (!r.ok) return false;
    const j = await r.json();
    if (!j || !j.ok || !j.accents) return false;
    const diskKeys = ensureLocalDiskKeys();
    ['en-GB', 'en-US'].forEach(acc => {
      const list = Array.isArray(j.accents[acc]?.keys) ? j.accents[acc].keys : [];
      diskKeys[acc] = new Set(list);
    });
    localTts.diskLoaded = true;
    localTts.diskCheckedAt = Date.now();
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

const DEV_TTS_ACCENT_STORAGE_KEY = 'qabas_dev_tts_accent_v1';

function getDevTtsAccent() {
  try {
    const saved = String(localStorage.getItem(DEV_TTS_ACCENT_STORAGE_KEY) || '').trim();
    if (saved === 'en-GB' || saved === 'en-US' || saved === 'both') return saved;
  } catch {}
  return (settings && settings.dialect === 'en-US') ? 'en-US' : 'en-GB';
}

function getDevTtsAccentLabel(mode = getDevTtsAccent()) {
  if (mode === 'both') return 'كلاهما';
  return mode === 'en-US' ? 'en-US' : 'en-GB';
}

function setDevTtsAccent(mode) {
  const clean = (mode === 'en-GB' || mode === 'en-US' || mode === 'both') ? mode : 'en-GB';
  try { localStorage.setItem(DEV_TTS_ACCENT_STORAGE_KEY, clean); } catch {}
  updateLocalTtsBox();
}

function countLocalDiskAudioForSelection(selection = getDevTtsAccent()) {
  if (selection === 'both') {
    const gb = countLocalDiskAudioForAccent('en-GB');
    const us = countLocalDiskAudioForAccent('en-US');
    return {
      total: gb.total + us.total,
      cached: gb.cached + us.cached,
      missing: gb.missing + us.missing,
      accent: 'both',
      source: gb.source
    };
  }
  return countLocalDiskAudioForAccent(selection);
}

async function syncLocalDiskAudioState() {
  if (!settings.localTtsEnabled) { showToast('فعّل الخادم المحلي من الإعدادات أولاً'); return; }
  const ok = await checkLocalTts(true);
  if (!ok) { showToast('الخادم المحلي غير متاح'); return; }
  await fetchLocalDiskAudioIndex(true);
  if (typeof refreshTtsCacheIndex === 'function') refreshTtsCacheIndex();
  updateLocalTtsBox();
  const sel = getDevTtsAccent();
  const st = countLocalDiskAudioForSelection(sel);
  showToast(`تمت المزامنة من القرص (${getDevTtsAccentLabel(sel)}): ${st.cached} محفوظ • ${st.missing} ناقص ✓`, 3500);
}

function getCustomLocalServerUrl() {
  return (typeof settings !== 'undefined' && settings)
    ? String(settings.localTtsUrl || settings.ttsServerUrl || '').trim().replace(/\/+$/, '')
    : '';
}

function getLocalServerBaseUrl() {
  return getCustomLocalServerUrl() || (typeof LOCAL_TTS_URL !== 'undefined' ? LOCAL_TTS_URL : 'http://127.0.0.1:8765');
}

function isLocalNetworkHost(hostname) {
  const h = String(hostname || (typeof window !== 'undefined' && window.location ? window.location.hostname : '') || '').trim().toLowerCase();
  if (!h) return false;
  if (h === 'localhost' || h === '127.0.0.1' || h === '::1' || h === '[::1]') return true;
  if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(h)) return true;
  if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(h)) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(h)) return true;
  return false;
}

function canAutoProbeLocalServer(opts = {}) {
  if (getCustomLocalServerUrl()) return true;
  if (!isLocalNetworkHost()) return false;
  if (opts && opts.startup) {
    const baseUrl = getLocalServerBaseUrl();
    let targetPort = '8765';
    try { targetPort = new URL(baseUrl).port || '8765'; } catch {}
    const currentPort = (typeof window !== 'undefined' && window.location) ? String(window.location.port || '') : '';
    if (!currentPort || currentPort !== targetPort) return false;
  }
  return true;
}

async function checkLocalTts(force = false, opts = {}) {
  if (!settings.localTtsEnabled) return false;
  const userInitiated = !!(opts && opts.userInitiated);
  const startup = !!(opts && opts.startup);
  if (!force) {
    if (!canAutoProbeLocalServer({ startup })) return !!localTts.ok;
    if (localTts.sessionFailed && !userInitiated) return false;
    const age = Date.now() - localTts.checkedAt;
    if (localTts.checkedAt && age < (localTts.ok ? 30000 : 15000)) {
      if (localTts.ok || !userInitiated) return !!localTts.ok;
    }
  }
  const baseUrl = getLocalServerBaseUrl();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 1500);
  try {
    const r = await fetch(baseUrl + '/health', { signal: ctrl.signal });
    localTts.ok = r.ok;
    localTts.sessionFailed = !r.ok;
    localTts.info = r.ok ? '' : `الخادم رد بالرمز ${r.status}`;
    if (r.ok) {
      try {
        const j = await r.json();
        const v = j && (j.engine || j.name || j.status);
        if (v && typeof v !== 'object') localTts.info = String(v).slice(0, 60);
      } catch {}
    }
  } catch (e) {
    localTts.ok = false;
    localTts.sessionFailed = true;
    localTts.info = e && e.name === 'AbortError' ? 'انتهت المهلة' : 'لا يوجد اتصال بالخادم';
  }
  clearTimeout(timer);
  localTts.checkedAt = Date.now();
  if (localTts.ok) {
    await fetchLocalDiskAudioIndex(force);
  } else {
    localTts.diskLoaded = false;
  }
  updateLocalTtsBox();
  return !!localTts.ok;
}

async function fetchLocalTtsBlob(text, accent, voice = '', opts = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  const bodyObj = { text, accent, rate: '+0%' };
  if (voice) bodyObj.voice = voice;
  if (opts && opts.cardId) {
    bodyObj.cardId = String(opts.cardId).trim();
    bodyObj.saveToDisk = opts.saveToDisk !== false;
  }
  try {
    const r = await fetch(LOCAL_TTS_URL + '/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(bodyObj),
      signal: ctrl.signal
    });
    if (!r.ok) return { ok: false, status: r.status, error: `الخادم المحلي أعاد الرمز ${r.status}` };
    const b = await r.blob();
    if (!b.size) return { ok: false, status: 200, error: 'رد فارغ من الخادم المحلي' };
    return { ok: true, blob: (b.type || '').startsWith('audio/') ? b : new Blob([b], { type: 'audio/mpeg' }) };
  } catch {
    localTts.ok = false;
    localTts.diskLoaded = false;
    localTts.checkedAt = Date.now();
    localTts.info = 'انقطع الاتصال بالخادم';
    updateLocalTtsBox();
    return { ok: false, status: 0, error: 'تعذّر الاتصال بالخادم المحلي' };
  } finally { clearTimeout(timer); }
}

function renderLocalTtsBoxInner() {
  const on = settings.localTtsEnabled;
  const st = !on ? ['معطّل', 'bg-slate-500/15 text-slate-400']
    : localTts.ok === true ? ['متصل ✓', 'bg-emerald-500/15 text-emerald-500']
    : localTts.ok === false ? ['غير متاح', 'bg-rose-500/15 text-rose-500']
    : ['لم يُفحص بعد', 'bg-amber-500/15 text-amber-500'];
  const devAccent = getDevTtsAccent();
  const diskStats = (localTts.ok === true) ? countLocalDiskAudioForSelection(devAccent) : null;
  return `
    <div class="flex items-center justify-between gap-2">
      <span class="en-text text-[11px] opacity-80">${LOCAL_TTS_URL}</span>
      <span class="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${st[1]}">● ${st[0]}</span>
    </div>
    ${localTts.info ? `<div class="text-[11px] text-slate-500 dark:text-[#94a3b8]">${escapeHtml(localTts.info)}</div>` : ''}
    ${diskStats ? `<div class="text-[11px] font-bold text-slate-600 dark:text-[#cbd5e1]">ملفات القرص (${escapeHtml(getDevTtsAccentLabel(devAccent))}): <span class="text-emerald-500">${diskStats.cached} محفوظ</span> • <span class="text-amber-500">${diskStats.missing} ناقص</span> / ${diskStats.total}</div>` : ''}
    <div class="grid grid-cols-2 gap-2">
      <button onclick="checkLocalTts(true).then(ok => showToast(ok ? 'الخادم المحلي يعمل ✓' : 'الخادم المحلي غير متاح'))" class="py-2.5 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold">فحص الخادم المحلي</button>
      <button onclick="settings.localTtsEnabled=!settings.localTtsEnabled; persistSettings(); updateLocalTtsBox()" class="py-2.5 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-xs font-extrabold">${on ? 'تعطيل الاستخدام' : 'تفعيل الاستخدام'}</button>
    </div>`;
}

function updateLocalTtsBox() {
  const el = document.getElementById('localTtsBox');
  if (el) el.innerHTML = renderLocalTtsBoxInner();
  else if (currentView === 'settings' && !settingsSubPage) render();

  const ownerDetails = document.getElementById('ownerLocalAudioTools');
  const ownerBadge = document.getElementById('ownerLocalAudioBadge');
  if (ownerDetails) {
    const isConnected = localTts.ok === true;
    ownerDetails.className = `p-4 rounded-2xl border space-y-3 transition ${isConnected ? 'bg-white dark:bg-[#131c2e] border-teal-500/45 shadow-sm' : 'bg-white/70 dark:bg-[#131c2e]/70 border-slate-200 dark:border-[#24324a] opacity-80'}`;
  }
  if (ownerBadge) {
    const isConnected = localTts.ok === true;
    ownerBadge.textContent = isConnected ? '● متصل' : 'محلي فقط';
    ownerBadge.className = `text-[10px] font-extrabold px-2 py-0.5 rounded-full shrink-0 ${isConnected ? 'bg-teal-500/15 text-teal-600 dark:text-teal-400' : 'bg-slate-500/15 text-slate-400'}`;
  }
  const devAccent = getDevTtsAccent();
  const devAccentLabel = getDevTtsAccentLabel(devAccent);
  const toggleWrap = document.getElementById('devTtsAccentToggle');
  if (toggleWrap) {
    toggleWrap.querySelectorAll('button[data-dev-tts-accent]').forEach(btn => {
      const isActive = btn.getAttribute('data-dev-tts-accent') === devAccent;
      btn.className = `min-h-[36px] py-1.5 px-2.5 rounded-lg text-[11px] font-extrabold transition ${isActive ? 'bg-teal-500 text-slate-950 shadow-sm' : 'text-slate-600 dark:text-slate-300'}`;
    });
  }
  const badgeEl = document.getElementById('devTtsAccentBadge');
  if (badgeEl) badgeEl.textContent = devAccentLabel;
  const startBtn = document.getElementById('btnStartLocalBatchTts');
  if (startBtn) startBtn.textContent = `⚡ توليد الناقص (${devAccentLabel})`;

  const tEl = document.getElementById('ownerAudioTotal');
  const cEl = document.getElementById('ownerAudioCached');
  const mEl = document.getElementById('ownerAudioMissing');
  if (tEl || cEl || mEl) {
    const st = countLocalDiskAudioForSelection(devAccent);
    if (tEl) tEl.textContent = String(st.total);
    if (cEl) cEl.textContent = String(st.cached);
    if (mEl) mEl.textContent = String(st.missing);
  }
}

async function startLocalBatchTts(opts = {}) {
  if (localBatch.running) return;
  const forceRegenerate = !!(opts && opts.forceRegenerate);
  const setMsg = (m, acc = '') => {
    if (acc && localBatch.msgs) localBatch.msgs[acc] = m;
    else localBatch.msg = m;
    const box = document.getElementById('localBatchStatus');
    if (box) {
      const lines = ['en-US', 'en-GB'].map(a => localBatch.msgs[a]).filter(Boolean);
      if (!lines.length && localBatch.msg) lines.push(localBatch.msg);
      box.classList.remove('hidden');
      box.innerHTML = lines.map(l => `<div>${escapeHtml(l)}</div>`).join('');
    }
  };
  if (!settings.localTtsEnabled) { showToast('فعّل الخادم المحلي من الإعدادات أولاً'); return; }
  if (!db) { showToast('IndexedDB غير متاح في هذا المتصفح'); return; }
  const selectedMode = (opts && (opts.accent === 'en-GB' || opts.accent === 'en-US' || opts.accent === 'both'))
    ? opts.accent
    : getDevTtsAccent();
  const accents = selectedMode === 'both' ? ['en-GB', 'en-US'] : [selectedMode];
  const modeLabel = getDevTtsAccentLabel(selectedMode);
  if (forceRegenerate && !confirm(`هل تريد إعادة توليد كل المقاطع (${modeLabel}) قسرياً واستبدالها على القرص وفي الكاش؟`)) return;
  setMsg('جارٍ فحص الخادم المحلي وملفات القرص…');
  if (!(await checkLocalTts(true))) {
    setMsg(`الخادم المحلي غير متاح على ${LOCAL_TTS_URL} — شغّل start_qabas_server.bat ثم أعد المحاولة.`);
    return;
  }
  const diskReady = await fetchLocalDiskAudioIndex(true);
  const allTargets = getAllTtsTargets();
  const queues = accents.map(acc => ({
    accent: acc,
    todo: forceRegenerate
      ? allTargets
      : allTargets.filter(t => diskReady
          ? !hasLocalDiskAudio(t.cardId, acc)
          : !ttsCachedKeys.has(buildTtsCacheKey(t.cardId, acc, t.text)))
  }));
  const totalTodo = queues.reduce((sum, q) => sum + q.todo.length, 0);
  if (!totalTodo) {
    updateLocalTtsBox();
    accents.forEach(acc => setMsg(`كل المقاطع (${acc}) موجودة على القرص ✓`, acc));
    return;
  }
  localBatch.running = true; localBatch.cancel = false;
  let totalOk = 0, aborted = false;
  for (const q of queues) {
    if (localBatch.cancel || aborted) break;
    const accent = q.accent;
    const todo = q.todo;
    if (!todo.length) {
      setMsg(`كل المقاطع (${accent}) موجودة على القرص ✓`, accent);
      continue;
    }
    const diskKeys = ensureLocalDiskKeys()[accent];
    let ok = 0, fail = 0, consecutive = 0;
    for (let i = 0; i < todo.length; i++) {
      if (localBatch.cancel) break;
      const t = todo[i];
      const cleanText = String(t.text).trim();
      const res = await fetchLocalTtsBlob(cleanText, accent, '', { cardId: t.cardId, saveToDisk: true });
      if (res.ok && res.blob) {
        const cacheKey = buildTtsCacheKey(t.cardId, accent, cleanText);
        const saved = await idbPutTtsCache({
          key: cacheKey,
          cardId: t.cardId,
          accent,
          text: cleanText,
          blob: res.blob,
          size: res.blob.size,
          createdAt: new Date().toISOString(),
          source: 'local-server'
        });
        if (saved) {
          ttsCachedKeys.add(cacheKey);
          if (diskKeys) {
            diskKeys.add(String(t.cardId));
            diskKeys.add(sanitizeLocalAudioCardId(t.cardId));
          }
          ok++; totalOk++; consecutive = 0;
        } else { fail++; }
      } else {
        fail++; consecutive++;
        if (consecutive >= 3) { aborted = true; break; }
      }
      setMsg(`جارٍ التوليد (${accent})… ${i + 1} / ${todo.length} • نجح ${ok} • فشل ${fail}`, accent);
    }
    setMsg(`${aborted ? 'توقّف بعد 3 إخفاقات متتالية' : localBatch.cancel ? 'تم الإيقاف' : 'اكتمل'}: ${ok} محفوظ • ${fail} فشل • (${accent})`, accent);
  }
  localBatch.running = false;
  if (totalOk > 0) {
    try { await fetchWithTimeout(LOCAL_TTS_URL + '/audio/reindex', { method: 'POST' }, 20000); } catch {}
  }
  await fetchLocalDiskAudioIndex(true);
  refreshTtsCacheIndex();
  checkStorageStatus(false);
  updateLocalTtsBox();
  showToast(totalOk ? `تم حفظ ${totalOk} مقطع على القرص والكاش ✓` : 'لم يُحفظ أي مقطع', 3500);
}

const TTSEngine = {
  init() {
    const audio = document.getElementById('ttsAudioEl');
    if (audio) {
      audio.onended = () => { this.cleanupObjectUrl(); this.setMediaSessionState('paused'); };
      audio.onerror = () => { this.cleanupObjectUrl(); this.setMediaSessionState('none'); };
    }
  },
  setMediaSessionState(state) {
    try {
      if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
        navigator.mediaSession.playbackState = state || 'none';
      }
    } catch {}
  },
  updateMediaSession(cleanText, opts = {}) {
    try {
      if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
      const ms = navigator.mediaSession;
      let title = String(opts.mediaTitle || cleanText || '').trim();
      let artist = String(opts.mediaArtist || '').trim();
      const cardId = String(opts.cardId || '').trim();
      if (!artist && typeof items !== 'undefined' && items) {
        const activeDlgId = (typeof dialogueSeqState !== 'undefined' && dialogueSeqState.dlgId)
          || (typeof activeDialogueId !== 'undefined' && activeDialogueId) || '';
        if (activeDlgId && (!cardId || cardId.startsWith(activeDlgId))) {
          const dlg = (items.dialogues || []).find(x => x.id === activeDlgId);
          if (dlg) artist = String(dlg.arabicTitle || dlg.title || 'المحادثات').trim();
        }
        if (!artist && cardId) {
          const secs = ['sentences', 'words', 'tenses'];
          for (let i = 0; i < secs.length; i++) {
            const found = (items[secs[i]] || []).find(x => x.id === cardId);
            if (found) {
              const res = typeof resolveCardMeanings === 'function' ? resolveCardMeanings(found) : null;
              artist = String(res?.primary?.msa || found.msa || found.topic || '').trim();
              break;
            }
          }
        }
      }
      if (!artist) artist = 'قبس لتعلّم الإنجليزية';
      if (typeof MediaMetadata === 'function') {
        ms.metadata = new MediaMetadata({
          title: title || 'قبس',
          artist,
          album: 'قبس لتعلّم الإنجليزية',
          artwork: [
            { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' }
          ]
        });
      }
      ms.playbackState = 'playing';

      const setHandler = (action, fn) => {
        try { ms.setActionHandler(action, fn); } catch {}
      };
      setHandler('play', () => {
        if (typeof dialogueSeqState !== 'undefined' && dialogueSeqState.paused && typeof resumeDialogueSequence === 'function') {
          resumeDialogueSequence();
          return;
        }
        if (typeof autoListenActive !== 'undefined' && autoListenActive && typeof autoListenPaused !== 'undefined' && autoListenPaused && typeof togglePauseAutoListen === 'function') {
          togglePauseAutoListen();
          return;
        }
        if (this._lastText) this.speak(this._lastText, this._lastOpts || {});
      });
      setHandler('pause', () => {
        if (typeof dialogueSeqState !== 'undefined' && dialogueSeqState.playing && typeof pauseDialogueSequence === 'function') {
          pauseDialogueSequence();
          return;
        }
        if (typeof autoListenActive !== 'undefined' && autoListenActive && typeof autoListenPaused !== 'undefined' && !autoListenPaused && typeof togglePauseAutoListen === 'function') {
          togglePauseAutoListen();
          return;
        }
        this.stop();
      });
      setHandler('stop', () => {
        if (typeof dialogueSeqState !== 'undefined' && (dialogueSeqState.playing || dialogueSeqState.paused) && typeof stopDialogueSequence === 'function') {
          stopDialogueSequence(true);
        }
        if (typeof autoListenActive !== 'undefined' && autoListenActive && typeof stopAutoListen === 'function') {
          stopAutoListen();
          if (typeof render === 'function') render();
        }
        this.stop();
        this.setMediaSessionState('none');
      });

      const hasStudyNav = typeof studySession !== 'undefined' && studySession.active && typeof prevStudyCard === 'function' && typeof nextStudyCard === 'function';
      const dlgIdForNav = (typeof dialogueSeqState !== 'undefined' && dialogueSeqState.dlgId)
        || (typeof activeDialogueId !== 'undefined' && activeDialogueId) || '';
      const hasDlgNav = !!(dlgIdForNav && typeof playDialogueSingleLine === 'function');

      const speakCurrentStudyCard = () => {
        try {
          if (typeof studySession === 'undefined' || !studySession.active) return;
          const id = studySession.queueIds[studySession.idx];
          const sec = studySession.sec || 'sentences';
          const card = (items[sec] || []).find(x => x.id === id);
          if (card && card.en) this.speak(card.en, { cardId: card.id });
        } catch {}
      };

      const stepDialogueLine = (delta) => {
        try {
          const d = (items.dialogues || []).find(x => x.id === dlgIdForNav);
          const lines = d?.lines || [];
          if (!d || !lines.length) return;
          const curIdx = (typeof dialogueSeqState !== 'undefined' && dialogueSeqState.dlgId === dlgIdForNav && dialogueSeqState.lineIdx >= 0)
            ? dialogueSeqState.lineIdx
            : 0;
          const nextIdx = Math.max(0, Math.min(lines.length - 1, curIdx + delta));
          if (typeof dialogueSeqState !== 'undefined' && dialogueSeqState.playing && typeof runDialogueSequenceFrom === 'function') {
            const myRunId = ++dialogueSeqState.runId;
            dialogueSeqState.lineIdx = nextIdx;
            runDialogueSequenceFrom(dlgIdForNav, nextIdx, myRunId);
          } else {
            if (typeof dialogueSeqState !== 'undefined') {
              dialogueSeqState.dlgId = dlgIdForNav;
              dialogueSeqState.lineIdx = nextIdx;
            }
            playDialogueSingleLine(dlgIdForNav, nextIdx);
          }
        } catch {}
      };

      if (hasStudyNav) {
        setHandler('previoustrack', () => { prevStudyCard(); speakCurrentStudyCard(); });
        setHandler('nexttrack', () => { nextStudyCard(); speakCurrentStudyCard(); });
      } else if (hasDlgNav) {
        setHandler('previoustrack', () => stepDialogueLine(-1));
        setHandler('nexttrack', () => stepDialogueLine(1));
      } else {
        setHandler('previoustrack', null);
        setHandler('nexttrack', null);
      }
    } catch {}
  },
  cleanupObjectUrl() {
    if (activeTtsObjectUrl) {
      URL.revokeObjectURL(activeTtsObjectUrl);
      activeTtsObjectUrl = null;
    }
  },
  stop() {
    this._tok = (this._tok || 0) + 1;
    try {
      const audio = document.getElementById('ttsAudioEl');
      if (audio) { audio.pause(); audio.currentTime = 0; }
      this.cleanupObjectUrl();
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      this.setMediaSessionState('paused');
    } catch {}
  },
  async speak(text, opts = {}) {
    const cleanText = String(text || '').trim();
    if (!cleanText) return false;
    this.stop();
    this._lastText = cleanText;
    this._lastOpts = opts;
    ttsActiveBtnText = cleanText;
    const accent = opts.accent || settings.dialect || 'en-US';
    const cardId = opts.cardId || fnv1aHash(cleanText);
    const cacheKey = buildTtsCacheKey(cardId, accent, cleanText);
    this.updateMediaSession(cleanText, Object.assign({}, opts, { cardId }));

    const token = this._tok;
    prefetchNextCardTts();

    // Priority 1: IndexedDB ttsCache (or pre-generated audioUrl stored into IndexedDB on first load for offline use)
    if (!opts.forceRefresh) {
      let url = ttsMemGet(cacheKey);
      if (!url) {
        const cached = await idbGetTtsCache(cacheKey);
        if (token !== this._tok) return false;
        if (cached?.blob) url = ttsMemSet(cacheKey, cached.blob);
      }
      if (url) return await this.playUrl(url, opts.onEnd);

      const readyAudioUrl = resolveCardAudioUrl(cardId, opts.audioUrl || '', accent);
      if (readyAudioUrl && isAudioUrlCompatibleWithAccent(readyAudioUrl, accent)) {
        const preBlob = await fetchPregenAudioBlob(readyAudioUrl, 6000);
        if (token !== this._tok) return false;
        if (preBlob) {
          const played = await this.playUrl(ttsMemSet(cacheKey, preBlob), opts.onEnd);
          if (played) {
            cacheAudioBlobOnPlay({
              key: cacheKey,
              cardId,
              accent,
              text: cleanText,
              blob: preBlob,
              source: 'pack-mp3'
            });
          }
          return played;
        }
      }
    }

    // Priority 2: local server qabas_tts_server.py (only when known healthy) with a short deadline
    if (settings.localTtsEnabled && localTts.ok === true) {
      const pending = fetchLocalTtsBlob(cleanText, accent, opts.edgeVoice || '').then(async res => {
        if (!(res.ok && res.blob)) return null;
        await idbPutTtsCache({ key: cacheKey, cardId, accent, text: cleanText, blob: res.blob, size: res.blob.size, createdAt: new Date().toISOString(), source: 'local-server' });
        return res.blob;
      }).catch(() => null);
      const blob = await Promise.race([pending, new Promise(r => setTimeout(() => r(null), 1500))]);
      if (token !== this._tok) return false;
      if (blob) return await this.playUrl(ttsMemSet(cacheKey, blob), opts.onEnd);
    }

    // Playback stays instant: IndexedDB cache -> Web Speech API directly (generation is Archive-only)
    // Tier 2 disabled: playback uses IndexedDB cache -> Web Speech API only.
    if (false) { // legacy Gemini TTS API ( paused for 10 min after a 401/403 so playback stays instant)
    if (apiKey && navigator.onLine && Date.now() > geminiBlockedUntil) {
      const res = await fetchGeminiTtsBlob(cleanText, accent);
      if (res.ok && res.blob) {
        await idbPutTtsCache({
          key: cacheKey,
          cardId,
          accent,
          text: cleanText,
          blob: res.blob,
          size: res.blob.size,
          createdAt: new Date().toISOString()
        });
        return await this.playBlob(res.blob, opts.onEnd);
      }
      if (res.status === 401 || res.status === 403) geminiBlockedUntil = Date.now() + 10 * 60 * 1000;
      if (res.error) showInlineAudioNotice(res.error + (geminiBlockedUntil > Date.now() ? ' — أُوقف Gemini مؤقتاً واستُخدم صوت الجهاز.' : ''), cleanText);
    }

    }
    // Tier 3: Web Speech API (accent-aware & speaker-aware voice selection; local voices when offline)
    if ('speechSynthesis' in window) {
      return await speakWithWebSpeech(cleanText, accent, opts.onEnd, opts.speechProfile || null);
    }

    // Tier 4: Notice bar
    showInlineAudioNotice('لا يوجد محرك نطق متاح حالياً.', cleanText);
    return false;
  },
  playUrl(url, onEnd) {
    return new Promise((resolve) => {
      const audio = document.getElementById('ttsAudioEl');
      if (!audio) return resolve(false);
      this.cleanupObjectUrl();
      audio.src = url;
      audio.playbackRate = speechRate;
      audio.onended = () => { if (onEnd) onEnd(); resolve(true); };
      audio.onerror = () => resolve(false);
      audio.play().catch(() => resolve(false));
    });
  },
  playBlob(blob, onEnd) {
    return new Promise((resolve) => {
      const audio = document.getElementById('ttsAudioEl');
      if (!audio) return resolve(false);
      this.cleanupObjectUrl();
      activeTtsObjectUrl = URL.createObjectURL(blob);
      audio.src = activeTtsObjectUrl;
      audio.playbackRate = speechRate;
      audio.onended = () => { this.cleanupObjectUrl(); if (onEnd) onEnd(); resolve(true); };
      audio.onerror = () => { this.cleanupObjectUrl(); resolve(false); };
      audio.play().catch(() => { this.cleanupObjectUrl(); resolve(false); });
    });
  }
};

function showInlineAudioNotice(msg, text) {
  const slot = document.getElementById('inlineAudioNoticeSlot');
  if (!slot) return;
  const ygUrl = `https://youglish.com/pronounce/${encodeURIComponent(text || '')}/english/${settings.dialect === 'en-GB' ? 'uk' : 'us'}`;
  slot.innerHTML = `
    <div class="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs flex flex-wrap items-center justify-between gap-2">
      <span class="text-amber-700 dark:text-amber-300 font-bold">⚠️ ${escapeHtml(msg)}</span>
      <div class="flex gap-1.5">
        <a href="${escapeAttr(ygUrl)}" target="_blank" rel="noopener" class="px-2.5 py-1 rounded-lg bg-amber-500 text-slate-950 font-bold">YouGlish</a>
        <button onclick="navigate('settings')" class="px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-[#1c2840] font-bold">الإعدادات</button>
        <button onclick="const s=document.getElementById('inlineAudioNoticeSlot');if(s)s.innerHTML=''" class="px-2 py-1 rounded-lg opacity-70">✕</button>
      </div>
    </div>
  `;
}

async function regenerateItemAudio(cardId, text) {
  if (!settings.localTtsEnabled) {
    showToast('فعّل الخادم المحلي من الإعدادات أولاً.');
    return;
  }
  if (!(await checkLocalTts(true))) {
    showToast('الخادم المحلي غير متاح على 127.0.0.1:8765');
    return;
  }
  const btn = Array.from(document.querySelectorAll('[data-regen-id]')).find(b => b.getAttribute('data-regen-id') === cardId);
  if (btn) btn.classList.add('animate-spin');
  await idbInvalidateCardTts(cardId);
  const res = await fetchLocalTtsBlob(text, settings.dialect);
  if (btn) btn.classList.remove('animate-spin');
  if (res.ok && res.blob) {
    const key = buildTtsCacheKey(cardId, settings.dialect, text);
    await idbPutTtsCache({
      key, cardId, accent: settings.dialect, text,
      blob: res.blob, size: res.blob.size,
      createdAt: new Date().toISOString(), source: 'local-server'
    });
    showToast('تم إعادة توليد الصوت محلياً وحفظه ✓');
    TTSEngine.playBlob(res.blob);
  } else {
    showToast(res.error || 'فشل إعادة توليد الصوت', 4000);
  }
}

function cycleSpeechRate() {
  const next = typeof getNextSpeechRate === 'function'
    ? getNextSpeechRate(speechRate)
    : (() => {
        const steps = (typeof SPEECH_RATE_STEPS !== 'undefined' && Array.isArray(SPEECH_RATE_STEPS))
          ? SPEECH_RATE_STEPS
          : [0.5, 0.6, 0.75, 1, 1.25];
        const idx = steps.indexOf(speechRate);
        return steps[(idx + 1) % steps.length];
      })();
  if (typeof setSpeechRate === 'function') {
    setSpeechRate(next);
    return;
  }
  if (typeof writeStoredSpeechRate === 'function') writeStoredSpeechRate(next);
  else speechRate = next;
  document.querySelectorAll('.speed-cycle-btn').forEach(b => { b.textContent = `${speechRate}x`; });
  const isSlow = speechRate < 1;
  document.querySelectorAll('.qabas-speed-toggle').forEach(b => {
    b.textContent = `${speechRate}x`;
    b.classList.toggle('is-slow', isSlow);
    b.setAttribute('aria-pressed', isSlow ? 'true' : 'false');
  });
  const gAudio = document.getElementById('globalAudioEl');
  if (gAudio) gAudio.playbackRate = speechRate;
  const tAudio = document.getElementById('ttsAudioEl');
  if (tAudio) tAudio.playbackRate = speechRate;
  showToast(`سرعة النطق: ${speechRate}x`);
}

/*************************************************************************
 * 7. MINI AUDIO PLAYER (for linked dialogue MP3/WAV/M4A)
 *************************************************************************/
function updateMiniAudioMediaSession(title, state) {
  try {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    if (title && typeof MediaMetadata === 'function') {
      ms.metadata = new MediaMetadata({
        title: String(title).trim() || 'قبس',
        artist: 'قبس لتعلّم الإنجليزية',
        album: 'الملفات الصوتية',
        artwork: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' }
        ]
      });
    }
    if (state) ms.playbackState = state;
    const setHandler = (action, fn) => { try { ms.setActionHandler(action, fn); } catch {} };
    if (state === 'none') {
      setHandler('play', null);
      setHandler('pause', null);
      setHandler('stop', null);
      setHandler('previoustrack', null);
      setHandler('nexttrack', null);
      return;
    }
    setHandler('play', () => {
      const a = document.getElementById('globalAudioEl');
      if (a && a.src && a.paused) toggleMiniAudio();
    });
    setHandler('pause', () => {
      const a = document.getElementById('globalAudioEl');
      if (a && a.src && !a.paused) toggleMiniAudio();
    });
    setHandler('stop', () => closeMiniAudio());
    setHandler('previoustrack', null);
    setHandler('nexttrack', null);
  } catch {}
}

async function playLinkedDialogueAudio(audioId, title) {
  const rec = await getAudioRecord(audioId);
  if (!rec?.blob) {
    showToast('الملف الصوتي غير موجود في التخزين المحلي.');
    return;
  }
  const audio = document.getElementById('globalAudioEl');
  if (miniAudioObjectUrl) { URL.revokeObjectURL(miniAudioObjectUrl); miniAudioObjectUrl = null; }
  miniAudioObjectUrl = URL.createObjectURL(rec.blob);
  activeMiniAudioId = audioId;
  miniAudioRepeatCount = 0;
  audio.src = miniAudioObjectUrl;
  audio.playbackRate = speechRate;
  const resolvedTitle = title || rec.name || 'ملف صوتي';
  const titleEl = document.getElementById('miniAudioTitle');
  const repEl = document.getElementById('miniAudioRepeat');
  const playerEl = document.getElementById('miniAudioPlayer');
  const playBtn = document.getElementById('miniPlayBtn');
  if (titleEl) titleEl.textContent = resolvedTitle;
  if (repEl) repEl.textContent = `تكرار: 0 / 10`;
  if (playerEl) playerEl.classList.remove('hidden');
  audio.play().catch(() => {});
  if (playBtn) playBtn.textContent = '⏸';
  updateMiniAudioMediaSession(resolvedTitle, 'playing');
}

function toggleMiniAudio() {
  const audio = document.getElementById('globalAudioEl');
  if (!audio || !audio.src) return;
  const playBtn = document.getElementById('miniPlayBtn');
  if (audio.paused) {
    audio.play().catch(() => {});
    if (playBtn) playBtn.textContent = '⏸';
    updateMiniAudioMediaSession('', 'playing');
  } else {
    audio.pause();
    if (playBtn) playBtn.textContent = '▶';
    updateMiniAudioMediaSession('', 'paused');
  }
}

function seekMiniAudio(val) {
  const audio = document.getElementById('globalAudioEl');
  if (audio && Number.isFinite(audio.duration) && audio.duration > 0) {
    audio.currentTime = (Number(val) / 100) * audio.duration;
  }
}

function closeMiniAudio() {
  const audio = document.getElementById('globalAudioEl');
  if (audio) {
    audio.pause();
    audio.removeAttribute('src');
  }
  if (miniAudioObjectUrl) { URL.revokeObjectURL(miniAudioObjectUrl); miniAudioObjectUrl = null; }
  activeMiniAudioId = null;
  document.getElementById('miniAudioPlayer')?.classList.add('hidden');
  updateMiniAudioMediaSession('', 'none');
}

/*************************************************************************
 * 7b. SYNC MERGE HELPERS (used by Supabase Cloud Sync)
 *************************************************************************/
function getItemUpdatedAt(obj) {
  if (!obj || typeof obj !== 'object') return 0;
  const v = Number(obj.updatedAt);
  return Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
}

function getProgUpdatedAt(p) {
  if (!p || typeof p !== 'object') return 0;
  for (const k of ['updatedAt', 'lastReviewed', 'studiedAt']) {
    const v = Number(p[k]);
    if (Number.isFinite(v) && v > 0) return Math.floor(v);
  }
  return 0;
}

const CLOUD_LEARNING_SETTING_KEYS = [
  'audioFirstReview',
  'dialogueHintMode',
  'dialogueAutoAdvance',
  'dialogueHandsFree',
  'includeGrammarInReview',
  'smartInterleaving',
  'contextualCloze',
  'leechesClinic',
  'fsrsRetention',
  'dailyGoal',
  'showPronAr',
  'showIraqi',
  'cefrLevels',
  'colorTheme',
  'sfxEnabled'
];

function readSyncLocalJson(key, fallbackVal) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallbackVal;
    const parsed = JSON.parse(raw);
    return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : fallbackVal;
  } catch {
    return fallbackVal;
  }
}

function readCurrentMnemonicsMap() {
  const src = (typeof cardMnemonicsMap !== 'undefined' && cardMnemonicsMap && typeof cardMnemonicsMap === 'object' && !Array.isArray(cardMnemonicsMap))
    ? cardMnemonicsMap
    : readSyncLocalJson('qabas_mnemonics_v1', {});
  const out = {};
  Object.entries(src).forEach(([k, v]) => {
    const id = String(k ?? '').trim();
    const text = typeof v === 'string' ? v.trim().slice(0, 280) : '';
    if (id && text) out[id] = text;
  });
  return out;
}

function pruneRetentionLogMap(rawLog, maxDays = 90) {
  const out = {};
  if (!rawLog || typeof rawLog !== 'object' || Array.isArray(rawLog)) return out;
  const limitDays = Math.max(1, Math.floor(Number(maxDays) || 90));
  const cutoffMs = Date.now() - (limitDays * 86400000);
  const validEntries = [];
  Object.entries(rawLog).forEach(([dk, entry]) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dk) || !entry || typeof entry !== 'object') return;
    const ts = Date.parse(dk + 'T00:00:00');
    if (!Number.isFinite(ts) || ts < cutoffMs) return;
    const pass = Math.max(0, Math.floor(Number(entry.pass) || 0));
    const fail = Math.max(0, Math.floor(Number(entry.fail) || 0));
    if (pass > 0 || fail > 0) validEntries.push([dk, { pass, fail }]);
  });
  validEntries.sort((a, b) => a[0].localeCompare(b[0]));
  const sliced = validEntries.length > limitDays ? validEntries.slice(validEntries.length - limitDays) : validEntries;
  sliced.forEach(([dk, val]) => { out[dk] = val; });
  return out;
}

function extractSafeLearningSettings(src) {
  const out = {};
  if (!src || typeof src !== 'object' || Array.isArray(src)) return out;
  CLOUD_LEARNING_SETTING_KEYS.forEach(key => {
    if (!Object.prototype.hasOwnProperty.call(src, key)) return;
    const val = src[key];
    if (key === 'dialogueHintMode') {
      if (typeof val === 'string') {
        out[key] = typeof normalizeHintMode === 'function'
          ? normalizeHintMode(val)
          : (['full', 'first', 'none'].includes(val) ? val : 'full');
      }
      return;
    }
    if (key === 'fsrsRetention') {
      const n = Number(val);
      if (Number.isFinite(n) && n >= 0.70 && n <= 0.99) out[key] = Math.round(n * 100) / 100;
      return;
    }
    if (key === 'dailyGoal') {
      const n = Number(val);
      if (Number.isFinite(n) && n >= 1) out[key] = Math.max(1, Math.min(500, Math.round(n)));
      return;
    }
    if (key === 'cefrLevels') {
      if (Array.isArray(val)) {
        if (typeof normalizeCefrLevels === 'function') {
          out[key] = normalizeCefrLevels(val);
        } else {
          const allowed = ['A1', 'A2', 'B1', 'B2', 'C1'];
          const seen = new Set();
          val.forEach(v => {
            const lv = String(v || '').trim().toUpperCase();
            if (allowed.includes(lv)) seen.add(lv);
          });
          out[key] = (seen.size === 0 || seen.size >= allowed.length) ? [] : allowed.filter(lv => seen.has(lv));
        }
      }
      return;
    }
    if (key === 'colorTheme') {
      if (typeof val === 'string') {
        out[key] = typeof normalizeColorTheme === 'function'
          ? normalizeColorTheme(val)
          : (['default', 'sepia', 'emerald', 'midnight'].includes(val) ? val : 'default');
      }
      return;
    }
    if (key === 'sfxEnabled') {
      if (typeof val === 'boolean') out[key] = val;
      return;
    }
    if (typeof val === 'boolean') out[key] = val;
  });
  return out;
}

function mergeSyncResponseIntoLocal(serverData) {
  if (!serverData || serverData.ok !== true || !serverData.items || typeof serverData.items !== 'object') {
    return null;
  }
  const sItems = serverData.items;
  const sProg = (serverData.progressMap && typeof serverData.progressMap === 'object') ? serverData.progressMap : {};

  let localAdded = 0;
  let localUpdated = 0;
  const idRemap = new Map();
  const usedIds = new Set();
  Object.values(items).forEach(arr => (arr || []).forEach(x => x && x.id && usedIds.add(x.id)));

  // 1. Merge sentences, words, tenses by ID or normalized English text using latest updatedAt
  ['sentences', 'words', 'tenses'].forEach(sec => {
    const locList = Array.isArray(items[sec]) ? items[sec] : (items[sec] = []);
    const byId = new Map();
    const byNorm = new Map();
    locList.forEach(it => {
      if (!it) return;
      if (it.id) byId.set(it.id, it);
      const nk = normalizeEnKey(it.en);
      if (nk && !byNorm.has(nk)) byNorm.set(nk, it);
    });

    (Array.isArray(sItems[sec]) ? sItems[sec] : []).forEach(inc => {
      if (!inc || !inc.en || !inc.msa) return;
      const cleanEn = String(inc.en).trim();
      const nk = normalizeEnKey(cleanEn);
      if (!nk) return;
      const incId = sanitizeId(inc.id, sec[0]);
      const locCard = byId.get(incId) || byNorm.get(nk);

      if (!locCard) {
        let finalId = incId;
        if (usedIds.has(finalId)) finalId = `${sec[0]}_${Date.now()}_sy_${localAdded}`;
        usedIds.add(finalId);
        if (inc.id && inc.id !== finalId) idRemap.set(String(inc.id), finalId);
        const clone = buildImportedObject(inc, cleanEn, finalId, String(inc.topic || 'عام').trim() || 'عام', !!inc.favorite);
        clone.updatedAt = getItemUpdatedAt(inc);
        locList.push(clone);
        byId.set(finalId, clone);
        byNorm.set(nk, clone);
        localAdded++;
      } else {
        if (inc.id && inc.id !== locCard.id) idRemap.set(String(inc.id), locCard.id);
        const incTs = getItemUpdatedAt(inc);
        const locTs = getItemUpdatedAt(locCard);
        if (incTs > locTs) {
          const keepId = locCard.id;
          locCard.en = cleanEn;
          locCard.msa = String(inc.msa).trim();
          locCard.iraqi = String(inc.iraqi || '').trim();
          locCard.topic = String(inc.topic || locCard.topic || 'عام').trim() || 'عام';
          locCard.note = String(inc.note || '').trim();
          locCard.favorite = !!inc.favorite;
          if (inc.pronAr && String(inc.pronAr).trim()) locCard.pronAr = String(inc.pronAr).trim();
          if (inc.ipa && String(inc.ipa).trim()) locCard.ipa = String(inc.ipa).trim();
          if (inc.audioUrl && String(inc.audioUrl).trim()) locCard.audioUrl = String(inc.audioUrl).trim();
          if (inc.pos !== undefined) locCard.pos = String(inc.pos || '').trim();
          if (inc.kind !== undefined) locCard.kind = String(inc.kind || '').trim();
          if (inc.role !== undefined) locCard.role = String(inc.role || '').trim();
          if (inc.formula !== undefined) locCard.formula = String(inc.formula || '').trim();
          if (Array.isArray(inc.examples)) locCard.examples = inc.examples.map(x => String(x || '').trim()).filter(Boolean);
          if (Array.isArray(inc.exampleAudioUrls)) locCard.exampleAudioUrls = inc.exampleAudioUrls.map(x => String(x || '').trim());
          locCard.id = keepId;
          locCard.updatedAt = incTs;
          localUpdated++;
        } else {
          fillMissingCardTextFields(locCard, inc, true);
        }
      }
    });
  });

  // 2. Merge dialogues by ID or normalized title using latest updatedAt (preserving device-local audioId)
  let latestPackInstalledTs = 0;
  if (typeof installedPacks !== 'undefined' && installedPacks && typeof installedPacks === 'object') {
    Object.values(installedPacks).forEach(entry => {
      const parsedTs = entry && entry.installedAt ? Date.parse(entry.installedAt) : NaN;
      if (Number.isFinite(parsedTs) && parsedTs > latestPackInstalledTs) {
        latestPackInstalledTs = Math.floor(parsedTs);
      }
    });
  }

  const locDlgs = Array.isArray(items.dialogues) ? items.dialogues : (items.dialogues = []);
  const dlgById = new Map();
  const dlgByTitle = new Map();
  locDlgs.forEach(d => {
    if (!d) return;
    if (d.id) dlgById.set(d.id, d);
    const tk = normalizeEnKey(d.title);
    if (tk && !dlgByTitle.has(tk)) dlgByTitle.set(tk, d);
  });

  (Array.isArray(sItems.dialogues) ? sItems.dialogues : []).forEach(incD => {
    const cleanDlg = sanitizePackDialogue(incD);
    if (!cleanDlg) return;
    const tk = normalizeEnKey(cleanDlg.title);
    const locD = dlgById.get(cleanDlg.id) || dlgByTitle.get(tk);
    const incTs = getItemUpdatedAt(incD);

    if (!locD) {
      let finalId = cleanDlg.id;
      if (usedIds.has(finalId)) finalId = `d_${Date.now()}_sy_${localAdded}`;
      usedIds.add(finalId);
      cleanDlg.id = finalId;
      cleanDlg.favorite = !!incD.favorite;
      cleanDlg.audioId = null;
      cleanDlg.updatedAt = incTs;
      locDlgs.push(cleanDlg);
      dlgById.set(finalId, cleanDlg);
      if (tk) dlgByTitle.set(tk, cleanDlg);
      localAdded++;
    } else {
      const rawLocTs = getItemUpdatedAt(locD);
      const locTs = rawLocTs > 0 ? rawLocTs : latestPackInstalledTs;
      if (incTs > 0 && incTs > locTs) {
        const keepId = locD.id;
        const keepAudioId = locD.audioId || null;
        Object.assign(locD, cleanDlg, {
          id: keepId,
          audioId: keepAudioId,
          favorite: !!incD.favorite,
          updatedAt: incTs
        });
        localUpdated++;
      } else {
        if (rawLocTs === 0 && locTs > 0) locD.updatedAt = locTs;
        fillMissingDialogueLineFields(locD, cleanDlg, true);
      }
    }
  });

  // 3. Merge SM-2 progressMap by latest updatedAt (with lastReviewed / studiedAt fallback)
  Object.entries(sProg).forEach(([rawId, incP]) => {
    if (!incP || typeof incP !== 'object') return;
    const targetId = idRemap.get(rawId) || rawId;
    const incPTs = getProgUpdatedAt(incP);
    const curP = progressMap[targetId];
    if (!curP) {
      progressMap[targetId] = safeDeepClone(incP, {});
      localAdded++;
    } else {
      const curPTs = getProgUpdatedAt(curP);
      if (incPTs > curPTs) {
        progressMap[targetId] = safeDeepClone(incP, {});
        localUpdated++;
      }
    }
  });

  // 4. Reconcile status / inReview flags with merged SM-2 schedules
  ['sentences', 'words', 'tenses'].forEach(sec => {
    (items[sec] || []).forEach(it => {
      if (it && hasSm2Schedule(it)) {
        it.status = 'review';
        it.inReview = true;
      }
    });
  });

  const remoteSyncedAt = Number(serverData.syncedAt) || 0;
  const localLastSyncTs = (typeof supabaseSyncState !== 'undefined' && supabaseSyncState)
    ? (Number(supabaseSyncState.lastSyncTs) || 0)
    : 0;
  const remoteIsNewer = !localLastSyncTs || remoteSyncedAt > localLastSyncTs;

  // 5. Merge grammar progress & placement by latest updatedAt (backward-compatible)
  if (serverData.qabas_grammar_progress && typeof serverData.qabas_grammar_progress === 'object' && !Array.isArray(serverData.qabas_grammar_progress)) {
    const currentGp = readSyncLocalJson('qabas_grammar_progress', {});
    const mergedGp = Object.assign({}, currentGp);
    let gpChanged = false;
    Object.entries(serverData.qabas_grammar_progress).forEach(([lessonId, entry]) => {
      if (!lessonId || !entry || typeof entry !== 'object') return;
      const existing = mergedGp[lessonId];
      if (!existing || (Number(entry.updatedAt) || 0) >= (Number(existing.updatedAt) || 0)) {
        mergedGp[lessonId] = safeDeepClone(entry, entry);
        gpChanged = true;
      }
    });
    if (gpChanged) {
      try { localStorage.setItem('qabas_grammar_progress', JSON.stringify(mergedGp)); } catch {}
    }
  }
  if (serverData.qabas_grammar_placement_v1 && typeof serverData.qabas_grammar_placement_v1 === 'object' && !Array.isArray(serverData.qabas_grammar_placement_v1) && serverData.qabas_grammar_placement_v1.level) {
    const currentPl = readSyncLocalJson('qabas_grammar_placement_v1', null);
    if (!currentPl || (Number(serverData.qabas_grammar_placement_v1.updatedAt) || 0) >= (Number(currentPl.updatedAt) || 0)) {
      try { localStorage.setItem('qabas_grammar_placement_v1', JSON.stringify(serverData.qabas_grammar_placement_v1)); } catch {}
    }
  }

  // 6. Merge personal mnemonics (cardId -> non-empty text, preserving local entries)
  if (serverData.qabas_mnemonics_v1 && typeof serverData.qabas_mnemonics_v1 === 'object' && !Array.isArray(serverData.qabas_mnemonics_v1)) {
    const mergedMn = readCurrentMnemonicsMap();
    let mnChanged = false;
    Object.entries(serverData.qabas_mnemonics_v1).forEach(([rawId, rawText]) => {
      const targetId = idRemap.get(rawId) || String(rawId ?? '').trim();
      const cleaned = typeof rawText === 'string' ? rawText.trim().slice(0, 280) : '';
      if (!targetId || !cleaned) return;
      if (!mergedMn[targetId] || (remoteIsNewer && mergedMn[targetId] !== cleaned)) {
        mergedMn[targetId] = cleaned;
        mnChanged = true;
      }
    });
    if (mnChanged) {
      if (typeof cardMnemonicsMap !== 'undefined' && cardMnemonicsMap && typeof cardMnemonicsMap === 'object') {
        Object.keys(cardMnemonicsMap).forEach(k => delete cardMnemonicsMap[k]);
        Object.assign(cardMnemonicsMap, mergedMn);
      }
      if (typeof persistCardMnemonics === 'function') persistCardMnemonics();
      else { try { localStorage.setItem('qabas_mnemonics_v1', JSON.stringify(mergedMn)); } catch {} }
    }
  }

  // 7. Merge true retention log (daily Math.max per date, capped to last 90 days)
  if (serverData.qabas_retention_log_v1 && typeof serverData.qabas_retention_log_v1 === 'object' && !Array.isArray(serverData.qabas_retention_log_v1)) {
    const currentRet = typeof loadRetentionLog === 'function'
      ? loadRetentionLog()
      : readSyncLocalJson('qabas_retention_log_v1', {});
    const mergedRet = Object.assign({}, currentRet);
    Object.entries(serverData.qabas_retention_log_v1).forEach(([dk, incEntry]) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dk) || !incEntry || typeof incEntry !== 'object') return;
      const curEntry = (mergedRet[dk] && typeof mergedRet[dk] === 'object') ? mergedRet[dk] : { pass: 0, fail: 0 };
      const pass = Math.max(Math.max(0, Math.floor(Number(curEntry.pass) || 0)), Math.max(0, Math.floor(Number(incEntry.pass) || 0)));
      const fail = Math.max(Math.max(0, Math.floor(Number(curEntry.fail) || 0)), Math.max(0, Math.floor(Number(incEntry.fail) || 0)));
      if (pass > 0 || fail > 0) mergedRet[dk] = { pass, fail };
    });
    const prunedRet = pruneRetentionLogMap(mergedRet, 90);
    if (typeof saveRetentionLog === 'function') saveRetentionLog(prunedRet);
    else { try { localStorage.setItem('qabas_retention_log_v1', JSON.stringify(prunedRet)); } catch {} }
  }

  // 8. Merge non-sensitive learningSettings allowlist only (never touches apiKey/tokens)
  if (serverData.learningSettings && typeof serverData.learningSettings === 'object' && !Array.isArray(serverData.learningSettings) && typeof settings !== 'undefined' && settings && typeof settings === 'object') {
    const safeRemote = extractSafeLearningSettings(serverData.learningSettings);
    let lsChanged = false;
    Object.entries(safeRemote).forEach(([k, val]) => {
      const differs = Array.isArray(val)
        ? (!Array.isArray(settings[k]) || settings[k].length !== val.length || settings[k].some((x, idx) => x !== val[idx]))
        : (settings[k] !== val);
      if (settings[k] === undefined || (remoteIsNewer && differs)) {
        settings[k] = Array.isArray(val) ? val.slice() : val;
        lsChanged = true;
      }
    });
    if (lsChanged) {
      if (typeof persistSettings === 'function') persistSettings();
      if (typeof applyTheme === 'function') applyTheme();
    }
  }

  persistItems();
  persistProgress();
  scheduleNextDueRefresh();

  const srvSum = serverData.summary || {};
  const totalItemsCount = Object.values(items).reduce((s, arr) => s + (Array.isArray(arr) ? arr.length : 0), 0);
  const totalProgCount = Object.keys(progressMap).length;
  const combinedAdded = Math.max(localAdded, Number(srvSum.added) || 0);
  const combinedUpdated = Math.max(localUpdated, Number(srvSum.updated) || 0);

  return {
    localAdded,
    localUpdated,
    serverAdded: Number(srvSum.added) || 0,
    serverUpdated: Number(srvSum.updated) || 0,
    added: combinedAdded,
    updated: combinedUpdated,
    totalItems: totalItemsCount,
    totalProgress: totalProgCount
  };
}

/*************************************************************************
 * OPTIONAL SUPABASE CLOUD SYNC (Email OTP — 6 digits, Cards & SM-2 only)
 * Safe offline-first fallback when SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY are empty.
 *************************************************************************/
function getSupabaseConfig() {
  const url = String(typeof SUPABASE_URL !== 'undefined' ? SUPABASE_URL : '').trim().replace(/\/+$/, '');
  const key = String(typeof SUPABASE_PUBLISHABLE_KEY !== 'undefined' ? SUPABASE_PUBLISHABLE_KEY : '').trim();
  const valid = !!(url && /^https?:\/\//i.test(url) && key);
  return { url, key, valid };
}

function isSupabaseConfigured() {
  return getSupabaseConfig().valid;
}

function isSupabaseSignedIn() {
  return !!(
    isSupabaseConfigured() &&
    supabaseSyncState &&
    supabaseSyncState.accessToken &&
    supabaseSyncState.userId &&
    supabaseSyncState.email
  );
}

function buildCloudSyncPayload() {
  const cleanItems = { sentences: [], words: [], dialogues: [], tenses: [] };
  ['sentences', 'words', 'tenses'].forEach(sec => {
    cleanItems[sec] = (Array.isArray(items[sec]) ? items[sec] : [])
      .map(it => {
        const card = (typeof sanitizePackCard === 'function') ? sanitizePackCard(it, sec) : null;
        if (!card) return null;
        card.favorite = !!it.favorite;
        card.updatedAt = getItemUpdatedAt(it);
        return card;
      })
      .filter(Boolean);
  });
  cleanItems.dialogues = (Array.isArray(items.dialogues) ? items.dialogues : [])
    .map(d => {
      const cleanD = (typeof sanitizePackDialogue === 'function') ? sanitizePackDialogue(d) : null;
      if (!cleanD) return null;
      cleanD.favorite = !!d.favorite;
      cleanD.audioId = null; // MP3 audio always remains local in IndexedDB
      cleanD.updatedAt = getItemUpdatedAt(d);
      return cleanD;
    })
    .filter(Boolean);

  const customTopics = (settings && settings.customTopics && typeof settings.customTopics === 'object' && !Array.isArray(settings.customTopics))
    ? safeDeepClone(settings.customTopics, {})
    : {};

  const qabas_grammar_progress = readSyncLocalJson('qabas_grammar_progress', {});
  const qabas_grammar_placement_v1 = readSyncLocalJson('qabas_grammar_placement_v1', null);
  const qabas_mnemonics_v1 = readCurrentMnemonicsMap();
  const qabas_retention_log_v1 = pruneRetentionLogMap(
    typeof loadRetentionLog === 'function' ? loadRetentionLog() : readSyncLocalJson('qabas_retention_log_v1', {}),
    90
  );
  const learningSettings = extractSafeLearningSettings(typeof settings !== 'undefined' ? settings : null);

  return {
    app: APP_NAME,
    version: APP_VERSION,
    syncedAt: Date.now(),
    items: cleanItems,
    customTopics,
    progressMap: safeDeepClone(progressMap || {}, {}),
    qabas_grammar_progress,
    qabas_grammar_placement_v1,
    qabas_mnemonics_v1,
    qabas_retention_log_v1,
    learningSettings
  };
}

function mergeRemoteCustomTopics(remoteTopics) {
  if (!remoteTopics || typeof remoteTopics !== 'object' || Array.isArray(remoteTopics)) return;
  if (!settings.customTopics || typeof settings.customTopics !== 'object' || Array.isArray(settings.customTopics)) {
    settings.customTopics = {};
  }
  let changed = false;
  ['sentences', 'words', 'dialogues', 'tenses'].forEach(sec => {
    const incoming = Array.isArray(remoteTopics[sec]) ? remoteTopics[sec] : [];
    if (!incoming.length) return;
    const cur = Array.isArray(settings.customTopics[sec]) ? settings.customTopics[sec] : [];
    const seen = new Set(cur.map(t => String(t || '').trim().toLowerCase()).filter(Boolean));
    incoming.forEach(raw => {
      const clean = String(raw || '').trim();
      const key = clean.toLowerCase();
      if (clean && !seen.has(key)) {
        seen.add(key);
        cur.push(clean);
        changed = true;
      }
    });
    if (cur.length) settings.customTopics[sec] = cur;
  });
  if (changed) persistSettings();
}

async function supabaseFetchJson(path, opts = {}) {
  const cfg = getSupabaseConfig();
  if (!cfg.valid) throw new Error('المزامنة السحابية غير مُعدّة بعد — التطبيق يعمل محلياً أوفلاين.');
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('أنت غير متصل بالإنترنت حالياً — بياناتك محفوظة محلياً.');
  }
  const headers = Object.assign({
    'apikey': cfg.key,
    'Content-Type': 'application/json'
  }, opts.headers || {});
  if (opts.token) headers['Authorization'] = `Bearer ${opts.token}`;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), Number(opts.timeoutMs) || 12000);
  try {
    const res = await fetch(`${cfg.url}${path}`, {
      method: opts.method || 'GET',
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: ctrl.signal
    });
    const text = await res.text();
    let data = null;
    if (text) {
      try { data = JSON.parse(text); } catch { data = { raw: text }; }
    }
    return { ok: res.ok, status: res.status, data };
  } catch (err) {
    if (err && err.name === 'AbortError') throw new Error('انتهت مهلة الاتصال بالخادم — حاول مجدداً.');
    throw new Error('تعذّر الاتصال بخادم المزامنة — تحقق من الإنترنت.');
  } finally {
    clearTimeout(timer);
  }
}

async function ensureValidSupabaseAccessToken() {
  if (!isSupabaseSignedIn()) return null;
  const nowSec = Math.floor(Date.now() / 1000);
  if (supabaseSyncState.expiresAt && nowSec < (supabaseSyncState.expiresAt - 60)) {
    return supabaseSyncState.accessToken;
  }
  if (!supabaseSyncState.refreshToken) return supabaseSyncState.accessToken;
  const res = await supabaseFetchJson('/auth/v1/token?grant_type=refresh_token', {
    method: 'POST',
    body: { refresh_token: supabaseSyncState.refreshToken }
  });
  if (!res.ok || !res.data || !res.data.access_token) {
    supabaseSyncState.accessToken = '';
    supabaseSyncState.refreshToken = '';
    supabaseSyncState.expiresAt = 0;
    persistSupabaseSyncState();
    if (typeof updateDrawerProfileUi === 'function') updateDrawerProfileUi();
    throw new Error('انتهت جلسة الحساب — سجّل الدخول مجدداً برمز التحقق.');
  }
  supabaseSyncState.accessToken = String(res.data.access_token);
  if (res.data.refresh_token) supabaseSyncState.refreshToken = String(res.data.refresh_token);
  const expIn = Number(res.data.expires_in) || 3600;
  supabaseSyncState.expiresAt = Math.floor(Date.now() / 1000) + expIn;
  if (res.data.user?.id) supabaseSyncState.userId = String(res.data.user.id);
  if (res.data.user?.email) supabaseSyncState.email = String(res.data.user.email);
  persistSupabaseSyncState();
  return supabaseSyncState.accessToken;
}

async function requestSupabaseEmailOtp() {
  if (!isSupabaseConfigured()) {
    showToast('المزامنة السحابية غير مفعّلة في هذا الإصدار — التطبيق يعمل محلياً بأمان.');
    return false;
  }
  if (supabaseSyncRuntime.busy) return false;
  const inp = document.getElementById('accountEmailInput');
  const email = String(inp ? inp.value : supabaseSyncRuntime.pendingEmail || '').trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    supabaseSyncRuntime.errorMsg = 'يرجى إدخال بريد إلكتروني صحيح.';
    supabaseSyncRuntime.infoMsg = '';
    if (currentView === 'account') render();
    return false;
  }
  supabaseSyncRuntime.busy = true;
  supabaseSyncRuntime.errorMsg = '';
  supabaseSyncRuntime.infoMsg = '';
  supabaseSyncRuntime.pendingEmail = email;
  if (currentView === 'account') render();

  try {
    const res = await supabaseFetchJson('/auth/v1/otp', {
      method: 'POST',
      body: { email, create_user: true }
    });
    if (!res.ok) {
      const msg = res.data?.msg || res.data?.error_description || res.data?.message || `تعذّر إرسال الرمز (${res.status})`;
      throw new Error(String(msg));
    }
    supabaseSyncRuntime.step = 'otp';
    supabaseSyncRuntime.infoMsg = 'تم إرسال رمز التحقق المكوّن من 6 أرقام إلى بريدك الإلكتروني.';
    showToast('تم إرسال رمز OTP إلى بريدك ✓');
    return true;
  } catch (err) {
    supabaseSyncRuntime.errorMsg = String(err?.message || 'تعذّر إرسال رمز التحقق.');
    showToast(supabaseSyncRuntime.errorMsg, 3800);
    return false;
  } finally {
    supabaseSyncRuntime.busy = false;
    if (currentView === 'account') render();
  }
}

async function verifySupabaseEmailOtp() {
  if (!isSupabaseConfigured() || supabaseSyncRuntime.busy) return false;
  const email = String(supabaseSyncRuntime.pendingEmail || '').trim().toLowerCase();
  const otpInp = document.getElementById('accountOtpInput');
  const token = String(otpInp ? otpInp.value : '').replace(/\D+/g, '').slice(0, 6);
  if (!email) {
    supabaseSyncRuntime.step = 'email';
    if (currentView === 'account') render();
    return false;
  }
  if (token.length !== 6) {
    supabaseSyncRuntime.errorMsg = 'أدخل رمز التحقق المكوّن من 6 أرقام بالضبط.';
    if (currentView === 'account') render();
    return false;
  }

  supabaseSyncRuntime.busy = true;
  supabaseSyncRuntime.errorMsg = '';
  supabaseSyncRuntime.infoMsg = '';
  if (currentView === 'account') render();

  try {
    const res = await supabaseFetchJson('/auth/v1/verify', {
      method: 'POST',
      body: { email, token, type: 'email' }
    });
    if (!res.ok || !res.data || !res.data.access_token || !res.data.user?.id) {
      const msg = res.data?.msg || res.data?.error_description || res.data?.message || 'رمز التحقق غير صحيح أو منتهي الصلاحية.';
      throw new Error(String(msg));
    }
    const expIn = Number(res.data.expires_in) || 3600;
    supabaseSyncState.email = String(res.data.user.email || email);
    supabaseSyncState.userId = String(res.data.user.id);
    supabaseSyncState.accessToken = String(res.data.access_token);
    supabaseSyncState.refreshToken = String(res.data.refresh_token || '');
    supabaseSyncState.expiresAt = Math.floor(Date.now() / 1000) + expIn;
    persistSupabaseSyncState();
    supabaseSyncRuntime.step = 'email';
    supabaseSyncRuntime.pendingEmail = '';
    supabaseSyncRuntime.infoMsg = 'تم تسجيل الدخول بنجاح — جاري مزامنة بياناتك...';
    if (typeof updateDrawerProfileUi === 'function') updateDrawerProfileUi();
    supabaseSyncRuntime.busy = false;
    await runSupabaseCloudSync({ silent: false });
    return true;
  } catch (err) {
    supabaseSyncRuntime.busy = false;
    supabaseSyncRuntime.errorMsg = String(err?.message || 'فشل التحقق من الرمز.');
    showToast(supabaseSyncRuntime.errorMsg, 3800);
    if (currentView === 'account') render();
    return false;
  }
}

async function runSupabaseCloudSync(opts = {}) {
  const silent = !!opts.silent;
  if (!isSupabaseSignedIn()) return false;
  if (supabaseSyncRuntime.busy) return false;

  supabaseSyncRuntime.busy = true;
  if (!silent) {
    supabaseSyncRuntime.errorMsg = '';
    if (currentView === 'account') render();
  }

  try {
    const token = await ensureValidSupabaseAccessToken();
    const table = (typeof SUPABASE_SYNC_TABLE !== 'undefined' && SUPABASE_SYNC_TABLE) ? SUPABASE_SYNC_TABLE : 'qabas_user_sync';
    const uid = encodeURIComponent(supabaseSyncState.userId);

    // 1. Pull remote snapshot & merge into local (Cards + customTopics + SM-2 progress only)
    const pullRes = await supabaseFetchJson(`/rest/v1/${table}?user_id=eq.${uid}&select=payload,updated_at`, {
      method: 'GET',
      token
    });
    if (!pullRes.ok) {
      const msg = pullRes.data?.message || pullRes.data?.hint || `تعذّر قراءة بيانات المزامنة (${pullRes.status})`;
      throw new Error(String(msg));
    }

    let mergeStats = null;
    const remoteRow = Array.isArray(pullRes.data) ? pullRes.data[0] : null;
    if (remoteRow && remoteRow.payload && typeof remoteRow.payload === 'object') {
      const rp = remoteRow.payload;
      if (rp.items && typeof rp.items === 'object') {
        mergeStats = mergeSyncResponseIntoLocal({
          ok: true,
          items: rp.items,
          progressMap: rp.progressMap || {},
          syncedAt: Number(rp.syncedAt) || (remoteRow.updated_at ? Date.parse(remoteRow.updated_at) : 0) || 0,
          qabas_grammar_progress: rp.qabas_grammar_progress,
          qabas_grammar_placement_v1: rp.qabas_grammar_placement_v1,
          qabas_mnemonics_v1: rp.qabas_mnemonics_v1,
          qabas_retention_log_v1: rp.qabas_retention_log_v1,
          learningSettings: rp.learningSettings
        });
      }
      if (rp.customTopics) mergeRemoteCustomTopics(rp.customTopics);
    }

    // 2. Push merged clean payload back to Supabase (no MP3 blobs)
    const cleanPayload = buildCloudSyncPayload();
    const pushRes = await supabaseFetchJson(`/rest/v1/${table}?on_conflict=user_id`, {
      method: 'POST',
      token,
      headers: { 'Prefer': 'resolution=merge-duplicates,return=minimal' },
      body: {
        user_id: supabaseSyncState.userId,
        payload: cleanPayload,
        updated_at: new Date().toISOString()
      }
    });
    if (!pushRes.ok) {
      const msg = pushRes.data?.message || pushRes.data?.hint || `تعذّر حفظ بيانات المزامنة (${pushRes.status})`;
      throw new Error(String(msg));
    }

    const stamp = new Date().toLocaleString('ar', {
      hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short'
    });
    const totalCards = Object.values(cleanPayload.items).reduce((s, a) => s + (Array.isArray(a) ? a.length : 0), 0);
    const totalProg = Object.keys(cleanPayload.progressMap || {}).length;
    supabaseSyncState.lastSyncAt = stamp;
    supabaseSyncState.lastSyncTs = Number(cleanPayload.syncedAt) || Date.now();
    supabaseSyncState.lastSummary = `${totalCards} بطاقة • ${totalProg} تقدّم SM-2`;
    persistSupabaseSyncState();

    supabaseSyncRuntime.errorMsg = '';
    supabaseSyncRuntime.infoMsg = mergeStats
      ? `تمت المزامنة السحابية ✓ (أُضيف ${mergeStats.localAdded} • حُدِّث ${mergeStats.localUpdated})`
      : 'تمت المزامنة السحابية بنجاح ✓';

    if (typeof updateDrawerProfileUi === 'function') updateDrawerProfileUi();
    if (!silent) showToast('تمت المزامنة السحابية بنجاح ✓', 3200);
    return true;
  } catch (err) {
    if (!silent) {
      supabaseSyncRuntime.errorMsg = String(err?.message || 'تعذّرت المزامنة السحابية.');
      showToast(supabaseSyncRuntime.errorMsg, 3800);
    }
    return false;
  } finally {
    supabaseSyncRuntime.busy = false;
    if (currentView === 'account' || !silent) render();
  }
}

async function signOutSupabaseAccount() {
  if (supabaseSyncRuntime.busy) return;
  const token = supabaseSyncState.accessToken;
  supabaseSyncState.email = '';
  supabaseSyncState.userId = '';
  supabaseSyncState.accessToken = '';
  supabaseSyncState.refreshToken = '';
  supabaseSyncState.expiresAt = 0;
  supabaseSyncState.lastSyncAt = '';
  supabaseSyncState.lastSummary = '';
  persistSupabaseSyncState();
  supabaseSyncRuntime.step = 'email';
  supabaseSyncRuntime.pendingEmail = '';
  supabaseSyncRuntime.errorMsg = '';
  supabaseSyncRuntime.infoMsg = 'تم تسجيل الخروج. بياناتك لا تزال محفوظة محلياً على جهازك.';
  if (typeof updateDrawerProfileUi === 'function') updateDrawerProfileUi();
  if (currentView === 'account') render();
  showToast('تم تسجيل الخروج ✓');
  if (token && isSupabaseConfigured()) {
    supabaseFetchJson('/auth/v1/logout', { method: 'POST', token, timeoutMs: 4000 }).catch(() => {});
  }
}

function resetSupabaseOtpStep() {
  supabaseSyncRuntime.step = 'email';
  supabaseSyncRuntime.errorMsg = '';
  supabaseSyncRuntime.infoMsg = '';
  if (currentView === 'account') render();
}


