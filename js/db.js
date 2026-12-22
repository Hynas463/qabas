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
  } catch {}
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
  } catch {}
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
      if (currentView === 'offline' || currentView === 'settings') render();
    };
  } catch {}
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

function idbPutTtsCache(record) {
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
        if (err && (err.name === 'QuotaExceededError' || err.code === 22)) {
          showToast('مساحة التخزين ممتلئة — احذف بعض الصوتيات أو كاش النطق من شاشة التخزين', 4500);
        }
        resolve(false);
      };
    } catch (err) {
      if (err && err.name === 'QuotaExceededError') {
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

function clearTtsCacheOnly() {
  if (!db) return;
  try {
    const tx = db.transaction(IDB_TTS_STORE, 'readwrite');
    tx.objectStore(IDB_TTS_STORE).clear();
    tx.oncomplete = () => {
      ttsCachedKeys.clear();
      ttsMemClear();
      ttsCacheStats = { count: 0, bytes: 0 };
      updateCacheDotsOnly();
      checkStorageStatus(false);
      showToast('تم مسح كاش النطق الصوتي فقط ✓');
      if (currentView === 'offline' || currentView === 'settings') render();
    };
  } catch {}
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
  } catch {}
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
async function loadPregenAudioMap() {
  try {
    if (location.protocol !== 'http:' && location.protocol !== 'https:') return;
    const res = await fetch('./packs/audio-map.json', { cache: 'no-cache' });
    if (!res.ok) return;
    const data = await res.json();
    const map = (data && typeof data === 'object' && data.items && typeof data.items === 'object')
      ? data.items
      : ((data && typeof data === 'object' && !Array.isArray(data)) ? data : null);
    if (map) {
      pregenAudioMap = Object.assign({}, pregenAudioMap, map);
      try { localStorage.setItem(LS_KEYS.audioMapCache, JSON.stringify(pregenAudioMap)); } catch {}
    }
  } catch {}
}

function sanitizeAudioAssetUrl(rawUrl) {
  const u = String(rawUrl ?? '').trim();
  if (!u || u.includes('..') || u.includes('\\')) return '';
  try {
    const resolved = new URL(u, window.location.href);
    if (resolved.origin !== window.location.origin) return '';
    if (!/\.(mp3|wav|ogg|m4a)$/i.test(resolved.pathname)) return '';
    return resolved.href;
  } catch {
    return '';
  }
}

function resolveCardAudioUrl(cardId, explicitUrl = '') {
  if (explicitUrl) {
    const cleanExp = sanitizeAudioAssetUrl(explicitUrl);
    if (cleanExp) return cleanExp;
  }
  const id = String(cardId ?? '').trim();
  if (!id) return '';

  if (pregenAudioMap && pregenAudioMap[id]) {
    const mapped = sanitizeAudioAssetUrl(pregenAudioMap[id]);
    if (mapped) return mapped;
  }

  // Check card audioUrl / exampleAudioUrls / dialogue line audioUrl in items
  for (const sec of ['sentences', 'words', 'tenses']) {
    const found = (items[sec] || []).find(x => x && x.id === id);
    if (found && found.audioUrl) {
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
      if (exUrl) {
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
    if (lineUrl) {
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
  try { localStorage.setItem(LS_KEYS.apiKey, apiKey); } catch {}
  apiTestStatus = { ok: null, code: 0, title: 'جارٍ فحص المفتاح عبر x-goog-api-key...', detail: '' };
  renderApiTestStatusBox();

  try {
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1', {
      method: 'GET',
      headers: { 'x-goog-api-key': cleanKey }
    });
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
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ contents: [{ parts: [{ text: 'ping' }] }], generationConfig: { maxOutputTokens: 5 } })
    });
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
    const res = await fetch(url, {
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
    });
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
    <div class="p-3 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a] space-y-2">
      <div class="flex items-center justify-between gap-2">
        <span class="font-extrabold">${label} <span class="en-text text-[10px] opacity-70">${accent}</span></span>
        <span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${list.length ? 'bg-emerald-500/15 text-emerald-500' : 'bg-rose-500/15 text-rose-500'}">${list.length ? `${local} محلي • ${online} أونلاين` : 'لا توجد أصوات'}</span>
      </div>
      ${list.length ? `
        <select onchange="setVoicePref('${accent}', this.value)" class="en-text w-full px-2.5 py-2 rounded-lg bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-[11px]">
          <option value="">تلقائي${auto ? ' — ' + escapeHtml(auto.name) : ''}</option>
          ${opts}
        </select>
      ` : `<div class="text-[11px] text-rose-500 font-bold">لم يكتشف المتصفح أي صوت ${accent} على هذا الجهاز. اتبع الدليل أدناه ثم اضغط «تحديث القائمة».</div>`}
      <button onclick="testVoice('${accent}')" class="w-full py-2 rounded-lg bg-teal-500/15 text-teal-600 dark:text-teal-400 text-[11px] font-extrabold">🔈 جرّب صوت ${label}</button>
    </div>`;
}

function renderVoicePanelInner() {
  if (!('speechSynthesis' in window)) {
    return `<div class="text-xs text-rose-500 font-bold">هذا المتصفح لا يدعم Web Speech API.</div>`;
  }
  return `
    ${renderVoiceBlock('en-GB', 'بريطاني')}
    ${renderVoiceBlock('en-US', 'أمريكي')}
    <div class="flex items-center justify-between text-[11px] text-slate-500 dark:text-[#94a3b8]">
      <span>إجمالي الأصوات المكتشفة: <b class="en-text">${webVoices.length}</b> • الاتصال: ${navigator.onLine ? 'متصل (تُستخدم الأصوات الطبيعية الأونلاين إن وُجدت)' : 'غير متصل (الأصوات المحلية فقط)'}</span>
      <button onclick="ensureWebVoices(600).then(updateVoicePanel); showToast('تم تحديث قائمة الأصوات')" class="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#1c2840] font-bold shrink-0">تحديث القائمة</button>
    </div>
    <details class="rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a] p-3 text-[11px] leading-relaxed">
      <summary class="font-extrabold cursor-pointer">📘 كيف أنزّل حزمة الصوت البريطاني (en-GB)؟</summary>
      <div class="mt-2 space-y-2 text-slate-600 dark:text-slate-300">
        <div><b>Windows 10/11 مع Edge:</b>
          <div>١) الإعدادات ← الوقت واللغة ← اللغة والمنطقة ← «إضافة لغة» ← English (United Kingdom).</div>
          <div>٢) من خيارات اللغة نزّل «الكلام/Speech» (أو الإعدادات ← الوقت واللغة ← الكلام ← إدارة الأصوات ← إضافة أصوات ← English UK).</div>
          <div>٣) أغلق Edge تماماً وأعد فتحه ثم اضغط «تحديث القائمة». عند وجود إنترنت قد تظهر أيضاً أصوات «Online (Natural)» الأعلى جودة، وهي لا تعمل أوفلاين.</div>
        </div>
        <div><b>Android مع Chrome (Tecno):</b>
          <div>١) الإعدادات ← اللغات والإدخال (أو ابحث عن «تحويل النص إلى كلام») ← المحرّك المفضّل: Google Speech Services.</div>
          <div>٢) اضغط ⚙ بجانبه ← «تثبيت بيانات الصوت» ← English (United Kingdom) ← نزّل صوتاً (يفضّل ما يُعرض كصوت محلي).</div>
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
async function checkLocalTts(force = false) {
  if (!settings.localTtsEnabled) return false;
  const age = Date.now() - localTts.checkedAt;
  if (!force && localTts.checkedAt && age < (localTts.ok ? 30000 : 15000)) return !!localTts.ok;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 1500);
  try {
    const r = await fetch(LOCAL_TTS_URL + '/health', { signal: ctrl.signal });
    localTts.ok = r.ok;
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
    localTts.info = e && e.name === 'AbortError' ? 'انتهت المهلة' : 'لا يوجد اتصال بالخادم';
  }
  clearTimeout(timer);
  localTts.checkedAt = Date.now();
  updateLocalTtsBox();
  return !!localTts.ok;
}

async function fetchLocalTtsBlob(text, accent, voice = '') {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  const bodyObj = { text, accent, rate: '+0%' };
  if (voice) bodyObj.voice = voice;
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
  return `
    <div class="flex items-center justify-between gap-2">
      <span class="en-text text-[11px] opacity-80">${LOCAL_TTS_URL}</span>
      <span class="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${st[1]}">● ${st[0]}</span>
    </div>
    ${localTts.info ? `<div class="text-[11px] text-slate-500 dark:text-[#94a3b8]">${escapeHtml(localTts.info)}</div>` : ''}
    <div class="grid grid-cols-2 gap-2">
      <button onclick="checkLocalTts(true).then(ok => showToast(ok ? 'الخادم المحلي يعمل ✓' : 'الخادم المحلي غير متاح'))" class="py-2.5 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold">فحص الخادم المحلي</button>
      <button onclick="settings.localTtsEnabled=!settings.localTtsEnabled; persistSettings(); updateLocalTtsBox()" class="py-2.5 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-xs font-extrabold">${on ? 'تعطيل الاستخدام' : 'تفعيل الاستخدام'}</button>
    </div>`;
}

function updateLocalTtsBox() {
  const el = document.getElementById('localTtsBox');
  if (el) el.innerHTML = renderLocalTtsBoxInner();
  else if (currentView === 'settings' && !settingsSubPage) render();
}

async function startLocalBatchTts() {
  if (localBatch.running) return;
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
  setMsg('جارٍ فحص الخادم المحلي…');
  if (!(await checkLocalTts(true))) {
    setMsg(`الخادم المحلي غير متاح على ${LOCAL_TTS_URL} — شغّل start_qabas_server.bat ثم أعد المحاولة.`);
    return;
  }
  const accent = settings.dialect;
  const todo = getAllTtsTargets().filter(t => !ttsCachedKeys.has(buildTtsCacheKey(t.cardId, accent, t.text)));
  if (!todo.length) { setMsg(`كل المقاطع (${accent}) موجودة محلياً ✓`, accent); return; }
  localBatch.running = true; localBatch.cancel = false;
  let ok = 0, fail = 0, consecutive = 0, aborted = false;
  for (let i = 0; i < todo.length; i++) {
    if (localBatch.cancel) break;
    const t = todo[i];
    const res = await fetchLocalTtsBlob(String(t.text).trim(), accent);
    if (res.ok && res.blob) {
      const saved = await idbPutTtsCache({
        key: buildTtsCacheKey(t.cardId, accent, t.text),
        cardId: t.cardId,
        accent,
        text: String(t.text).trim(),
        blob: res.blob,
        size: res.blob.size,
        createdAt: new Date().toISOString(),
        source: 'local-server'
      });
      if (saved) { ok++; consecutive = 0; } else { fail++; }
    } else {
      fail++; consecutive++;
      if (consecutive >= 3) { aborted = true; break; }
    }
    setMsg(`جارٍ التوليد (${accent})… ${i + 1} / ${todo.length} • نجح ${ok} • فشل ${fail}`, accent);
  }
  localBatch.running = false;
  refreshTtsCacheIndex();
  checkStorageStatus(false);
  setMsg(`${aborted ? 'توقّف بعد 3 إخفاقات متتالية' : localBatch.cancel ? 'تم الإيقاف' : 'اكتمل'}: ${ok} محفوظ • ${fail} فشل • (${accent})`, accent);
  showToast(ok ? `تم حفظ ${ok} مقطع من الخادم المحلي ✓` : 'لم يُحفظ أي مقطع', 3500);
}

const TTSEngine = {
  init() {
    const audio = document.getElementById('ttsAudioEl');
    if (audio) {
      audio.onended = () => { this.cleanupObjectUrl(); };
      audio.onerror = () => { this.cleanupObjectUrl(); };
    }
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
    } catch {}
  },
  async speak(text, opts = {}) {
    const cleanText = String(text || '').trim();
    if (!cleanText) return false;
    this.stop();
    ttsActiveBtnText = cleanText;
    const accent = opts.accent || settings.dialect || 'en-US';
    const cardId = opts.cardId || fnv1aHash(cleanText);
    const cacheKey = buildTtsCacheKey(cardId, accent, cleanText);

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

      const readyAudioUrl = resolveCardAudioUrl(cardId, opts.audioUrl || '');
      if (readyAudioUrl) {
        const preBlob = await fetchPregenAudioBlob(readyAudioUrl, 6000);
        if (token !== this._tok) return false;
        if (preBlob) {
          await idbPutTtsCache({
            key: cacheKey,
            cardId,
            accent,
            text: cleanText,
            blob: preBlob,
            size: preBlob.size,
            createdAt: new Date().toISOString(),
            source: 'pack-mp3'
          });
          if (token !== this._tok) return false;
          return await this.playUrl(ttsMemSet(cacheKey, preBlob), opts.onEnd);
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
        <button onclick="document.getElementById('inlineAudioNoticeSlot').innerHTML=''" class="px-2 py-1 rounded-lg opacity-70">✕</button>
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
  const steps = [1, 0.75, 0.5];
  const idx = steps.indexOf(speechRate);
  speechRate = steps[(idx + 1) % steps.length];
  document.querySelectorAll('.speed-cycle-btn').forEach(b => { b.textContent = `${speechRate}x`; });
  const gAudio = document.getElementById('globalAudioEl');
  if (gAudio) gAudio.playbackRate = speechRate;
  const tAudio = document.getElementById('ttsAudioEl');
  if (tAudio) tAudio.playbackRate = speechRate;
  showToast(`سرعة التشغيل: ${speechRate}x`);
}

/*************************************************************************
 * 7. MINI AUDIO PLAYER (for linked dialogue MP3/WAV/M4A)
 *************************************************************************/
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
  document.getElementById('miniAudioTitle').textContent = title || rec.name || 'ملف صوتي';
  document.getElementById('miniAudioRepeat').textContent = `تكرار: 0 / 10`;
  document.getElementById('miniAudioPlayer').classList.remove('hidden');
  audio.play().catch(() => {});
  document.getElementById('miniPlayBtn').textContent = '⏸';
}

function toggleMiniAudio() {
  const audio = document.getElementById('globalAudioEl');
  if (!audio.src) return;
  if (audio.paused) {
    audio.play().catch(() => {});
    document.getElementById('miniPlayBtn').textContent = '⏸';
  } else {
    audio.pause();
    document.getElementById('miniPlayBtn').textContent = '▶';
  }
}

function seekMiniAudio(val) {
  const audio = document.getElementById('globalAudioEl');
  if (Number.isFinite(audio.duration) && audio.duration > 0) {
    audio.currentTime = (Number(val) / 100) * audio.duration;
  }
}

function closeMiniAudio() {
  const audio = document.getElementById('globalAudioEl');
  audio.pause();
  audio.removeAttribute('src');
  if (miniAudioObjectUrl) { URL.revokeObjectURL(miniAudioObjectUrl); miniAudioObjectUrl = null; }
  activeMiniAudioId = null;
  document.getElementById('miniAudioPlayer').classList.add('hidden');
}

