/*************************************************************************
 * QABAS PACKS & NEW CARDS UI (v54)
 * Standalone Vanilla JS module extracted from js/app.js:
 * - New Cards view, split packs catalog & bulk download workflow
 * - Pending new cards counters & drawer badge updates
 * - Manifest parsing, version comparison & pack/dialect audio downloads
 *************************************************************************/

let drawerNewCardsBusy = false;
let dialectAudioDownloading = false;
let dialectAudioMissingCount = 0;
const PACK_LEVEL_META_LS_KEY = 'qabas_pack_level_meta_v1';
let packLevelMetaCache = safeJsonGet(PACK_LEVEL_META_LS_KEY, {});
if (!packLevelMetaCache || typeof packLevelMetaCache !== 'object' || Array.isArray(packLevelMetaCache)) {
  packLevelMetaCache = {};
}
let packLevelMetaFetching = new Set();

function persistPackLevelMetaCache() {
  safeJsonSet(PACK_LEVEL_META_LS_KEY, packLevelMetaCache);
}

function computeLevelCountsFromPackJson(packJson) {
  const counts = { A1: 0, A2: 0, B1: 0, B2: 0, C1: 0, unlabeled: 0, total: 0 };
  const root = (packJson && typeof packJson === 'object' && packJson.items && typeof packJson.items === 'object')
    ? packJson.items
    : packJson;
  const secs = (typeof PUBLIC_ARCHIVE_SECTIONS !== 'undefined' && Array.isArray(PUBLIC_ARCHIVE_SECTIONS))
    ? PUBLIC_ARCHIVE_SECTIONS
    : ['sentences', 'words', 'tenses', 'dialogues'];
  secs.forEach(s => {
    const arr = Array.isArray(root?.[s]) ? root[s] : [];
    arr.forEach(it => {
      if (!it || typeof it !== 'object') return;
      counts.total += 1;
      const lv = typeof getCardCefrLevel === 'function' ? getCardCefrLevel(it) : '';
      if (lv && Object.prototype.hasOwnProperty.call(counts, lv)) counts[lv] += 1;
      else counts.unlabeled += 1;
    });
  });
  return counts;
}

function prefetchPendingPackLevelCounts(packs) {
  if (!navigator.onLine || !Array.isArray(packs)) return;
  packs.forEach(p => {
    if (!p || !p.id || !p.url) return;
    const st = getPackInstallState(p);
    if (st.code === 'up_to_date') return;
    const cached = packLevelMetaCache[p.id];
    if (cached && cached.version === p.version && cached.counts) return;
    if (packLevelMetaFetching.has(p.id)) return;
    const safeUrl = sanitizePackFetchUrl(p.url);
    if (!safeUrl) return;
    packLevelMetaFetching.add(p.id);
    fetch(`${safeUrl}${safeUrl.includes('?') ? '&' : '?'}t=${Date.now()}`, { cache: 'no-store' })
      .then(r => (r.ok ? r.json() : null))
      .then(json => {
        if (!json || typeof json !== 'object') return;
        packLevelMetaCache[p.id] = {
          version: p.version || '1.0.0',
          counts: computeLevelCountsFromPackJson(json)
        };
        persistPackLevelMetaCache();
        updateDrawerNewCardsBadge();
      })
      .catch(() => {})
      .finally(() => {
        packLevelMetaFetching.delete(p.id);
      });
  });
}

function countMatchedInLevelCounts(counts, activeLevels) {
  if (!counts || typeof counts !== 'object') return null;
  if (!Array.isArray(activeLevels) || !activeLevels.length) return Number(counts.total) || 0;
  let sum = Number(counts.unlabeled) || 0;
  activeLevels.forEach(lv => {
    sum += Number(counts[lv]) || 0;
  });
  return sum;
}

function getPendingNewCardsInfo() {
  const splitPacks = Array.isArray(updatesState?.catalog?.splitPacks) ? updatesState.catalog.splitPacks : [];
  const packs = Array.isArray(updatesState?.catalog?.packs) ? updatesState.catalog.packs : [];
  const secs = (typeof PUBLIC_ARCHIVE_SECTIONS !== 'undefined' && Array.isArray(PUBLIC_ARCHIVE_SECTIONS))
    ? PUBLIC_ARCHIVE_SECTIONS
    : ['sentences', 'words', 'tenses', 'dialogues'];
  const activeLevels = typeof getActiveCefrLevels === 'function' ? getActiveCefrLevels() : [];
  const cefrActive = activeLevels.length > 0;

  if (splitPacks.length > 0) {
    let pendingPacks = 0;
    let pendingItemsAll = 0;
    let pendingItemsMatched = 0;

    splitPacks.forEach(sp => {
      if (!sp || !sp.id) return;
      const st = getPackInstallState(sp);
      if (st.code === 'up_to_date') return;
      const remoteCount = Math.max(0, Number(sp.itemCount) || 0);
      let diffAll = remoteCount;
      if (st.code === 'update_available') {
        const entry = installedPacks && installedPacks[sp.id];
        const prevCount = (entry && typeof entry === 'object') ? Math.max(0, Number(entry.itemCount) || 0) : 0;
        diffAll = Math.max(0, remoteCount - prevCount);
      }
      pendingPacks += 1;
      pendingItemsAll += diffAll;
      const spLevel = String(sp.level || '').trim().toUpperCase();
      if (!cefrActive || !spLevel || activeLevels.includes(spLevel)) {
        pendingItemsMatched += diffAll;
      }
    });

    return {
      totalPacks: splitPacks.length,
      pendingPacks,
      pendingItems: cefrActive ? pendingItemsMatched : pendingItemsAll,
      pendingItemsAll,
      hasLevelBreakdown: true,
      hasUpdate: pendingPacks > 0,
      usingSplitPacks: true
    };
  }

  const localTotal = secs.reduce((acc, s) => acc + ((items?.[s] || []).length), 0);
  const localMatched = cefrActive
    ? secs.reduce((acc, s) => acc + ((items?.[s] || []).filter(itemMatchesCefrFilter).length), 0)
    : localTotal;
  let pendingPacks = 0;
  let pendingItemsAll = 0;
  let pendingItemsMatched = 0;
  let hasLevelBreakdown = false;

  packs.forEach(p => {
    const st = getPackInstallState(p);
    if (st.code === 'up_to_date') return;
    const remoteCount = Math.max(0, Number(p.itemCount) || 0);
    const cached = packLevelMetaCache[p.id];
    const levelCounts = (cached && cached.version === p.version && cached.counts) ? cached.counts : null;
    const remoteMatched = (cefrActive && levelCounts) ? countMatchedInLevelCounts(levelCounts, activeLevels) : null;
    if (remoteMatched !== null) hasLevelBreakdown = true;

    if (st.code === 'update_available') {
      const entry = installedPacks && installedPacks[p.id];
      const prevCount = (entry && typeof entry === 'object') ? Math.max(0, Number(entry.itemCount) || 0) : 0;
      const baseline = Math.max(prevCount, p.id === 'public-pack' ? localTotal : 0);
      const diffAll = Math.max(0, remoteCount - baseline);
      pendingPacks += 1;
      pendingItemsAll += diffAll;
      if (remoteMatched !== null) {
        const baselineMatched = p.id === 'public-pack' ? localMatched : 0;
        pendingItemsMatched += Math.max(0, Math.min(diffAll, remoteMatched - baselineMatched));
      } else {
        pendingItemsMatched += diffAll;
      }
      return;
    }
    if (p.id === 'public-pack' && remoteCount > 0 && localTotal >= remoteCount) {
      return;
    }
    const diffAll = (p.id === 'public-pack' && localTotal > 0)
      ? Math.max(0, remoteCount - localTotal)
      : remoteCount;
    pendingPacks += 1;
    pendingItemsAll += diffAll;
    if (remoteMatched !== null) {
      pendingItemsMatched += (p.id === 'public-pack' && localMatched > 0)
        ? Math.max(0, remoteMatched - localMatched)
        : remoteMatched;
    } else {
      pendingItemsMatched += diffAll;
    }
  });
  return {
    totalPacks: packs.length,
    pendingPacks,
    pendingItems: cefrActive ? pendingItemsMatched : pendingItemsAll,
    pendingItemsAll,
    hasLevelBreakdown,
    hasUpdate: pendingPacks > 0,
    usingSplitPacks: false
  };
}

async function refreshDialectAudioMissingStatus(reloadIdb = true) {
  if (typeof checkMissingAudioForAccent === 'function') {
    const res = await checkMissingAudioForAccent(settings.dialect, reloadIdb);
    dialectAudioMissingCount = Math.max(0, Number(res?.missing) || 0);
  } else {
    dialectAudioMissingCount = 0;
  }
  updateDrawerNewCardsBadge();
  return dialectAudioMissingCount;
}

function updateDrawerNewCardsBadge() {
  const btn = document.getElementById('drawerNewCardsBtn');
  const icon = document.getElementById('drawerNewCardsIcon');
  const badge = document.getElementById('drawerNewCardsBadge');
  const dialectBtn = document.getElementById('drawerDownloadDialectBtn');
  const filterMeta = document.getElementById('drawerNewCardsFilterMeta');

  if (dialectBtn) {
    const showDialectBtn = dialectAudioDownloading || dialectAudioMissingCount > 0;
    dialectBtn.classList.toggle('hidden', !showDialectBtn);
    dialectBtn.disabled = dialectAudioDownloading || drawerNewCardsBusy;
    dialectBtn.classList.toggle('opacity-70', dialectAudioDownloading);
    dialectBtn.textContent = dialectAudioDownloading ? '⏳ جارٍ...' : '⬇️ تنزيل اللهجة';
  }

  if (!btn || !icon || !badge) return;

  btn.disabled = drawerNewCardsBusy;
  btn.classList.toggle('opacity-70', drawerNewCardsBusy);
  if (drawerNewCardsBusy) {
    icon.innerHTML = '<span class="qabas-spinner text-teal-500" aria-hidden="true"></span>';
    badge.textContent = 'جارٍ الفحص...';
    badge.className = 'px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 bg-teal-500/15 text-teal-600 dark:text-teal-400';
    return;
  }

  icon.textContent = '✨';
  const info = getPendingNewCardsInfo();
  const cefrActive = typeof isCefrFilterActive === 'function' && isCefrFilterActive();
  if (!info.usingSplitPacks && info.hasUpdate && cefrActive && !info.hasLevelBreakdown && Array.isArray(updatesState?.catalog?.packs)) {
    prefetchPendingPackLevelCounts(updatesState.catalog.packs);
  }
  if (info.hasUpdate) {
    badge.dir = 'ltr';
    badge.textContent = info.pendingItems > 0 ? `+${info.pendingItems}` : (cefrActive ? '0' : 'جديد');
    badge.className = 'px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 bg-teal-500 text-slate-950';
  } else if (info.totalPacks > 0 && updatesState.lastCheckedAt) {
    badge.removeAttribute('dir');
    badge.textContent = 'محدّث';
    badge.className = 'px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400';
  } else {
    badge.removeAttribute('dir');
    badge.textContent = '';
    badge.className = 'hidden px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0';
  }

  if (filterMeta) {
    if (cefrActive) {
      const label = typeof getCefrFilterLabel === 'function' ? getCefrFilterLabel() : '';
      let matchedCnt = 0;
      let totalCnt = 0;
      if (info.hasUpdate && info.pendingItemsAll > 0) {
        matchedCnt = info.pendingItems;
        totalCnt = info.pendingItemsAll;
      } else {
        ['sentences', 'words', 'tenses'].forEach(k => {
          (items[k] || []).forEach(it => {
            if (!isCardNew(it)) return;
            totalCnt += 1;
            if (itemMatchesCefrFilter(it)) matchedCnt += 1;
          });
        });
      }
      filterMeta.innerHTML = `<span class="truncate">المستوى: <span dir="ltr" class="en-text font-extrabold text-teal-600 dark:text-teal-400">${escapeHtml(label)}</span> <span dir="ltr" class="en-text">(${matchedCnt} / ${totalCnt})</span></span><button type="button" id="btnDrawerCefrShowAll" onclick="clearCefrLevelFilter()" class="text-teal-600 dark:text-teal-400 font-extrabold hover:underline shrink-0">إظهار الكل</button>`;
      filterMeta.classList.remove('hidden');
    } else {
      filterMeta.innerHTML = '';
      filterMeta.classList.add('hidden');
    }
  }
}

async function downloadCurrentDialectAudio() {
  if (dialectAudioDownloading || drawerNewCardsBusy) return;
  if (!navigator.onLine) {
    showToast('لا يوجد اتصال لتنزيل صوتيات اللهجة');
    return;
  }
  const activeAccent = (settings.dialect === 'en-GB' || settings.dialect === 'en-US') ? settings.dialect : 'en-GB';
  dialectAudioDownloading = true;
  updateDrawerNewCardsBadge();

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const manifestUrl = `./packs/manifest.json?t=${Date.now()}`;
    const res = await fetch(manifestUrl, { cache: 'no-store', signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    clearTimeout(timer);

    const audioPacks = (typeof sanitizeAudioPacksMeta === 'function')
      ? sanitizeAudioPacksMeta(data?.audioPacks, data?.audioPack)
      : null;

    if (!audioPacks || !audioPacks[activeAccent] || !(audioPacks[activeAccent].count > 0)) {
      showToast(`لا توجد حزمة صوتية جاهزة للهجة (${activeAccent}) حالياً`, 3600);
      return;
    }

    const audioRes = await syncMissingAudioFromPack(audioPacks, { accent: activeAccent });
    await refreshDialectAudioMissingStatus(true);
    if (audioRes?.added > 0) {
      showToast(`تم تنزيل ${audioRes.added} ملف صوتي (${activeAccent}) ✓`, 3600);
      if (currentView === 'settings') render();
    } else if (audioRes?.available === 0) {
      showToast(`لا توجد ملفات صوتية جاهزة للهجة (${activeAccent}) حالياً`, 3400);
    } else if (audioRes?.failed > 0) {
      showToast(`تعذّر تنزيل ${audioRes.failed} ملف صوتي (${activeAccent})`, 3600);
    } else {
      showToast(`صوتيات اللهجة (${activeAccent}) مكتملة بالفعل ✓`);
    }
  } catch {
    showToast('تعذّر تنزيل صوتيات اللهجة — تحقق من الاتصال');
  } finally {
    clearTimeout(timer);
    dialectAudioDownloading = false;
    updateDrawerNewCardsBadge();
  }
}

async function fetchNewCardsFromDrawer() {
  if (drawerNewCardsBusy) return;
  if (!navigator.onLine) {
    showToast('لا يوجد اتصال للفحص');
    return;
  }

  drawerNewCardsBusy = true;
  updateDrawerNewCardsBadge();

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const manifestUrl = `./packs/manifest.json?t=${Date.now()}`;
    const res = await fetch(manifestUrl, { cache: 'no-store', signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('invalid_manifest');

    const audioPacks = (typeof sanitizeAudioPacksMeta === 'function')
      ? sanitizeAudioPacksMeta(data.audioPacks, data.audioPack)
      : null;
    const catalog = {
      appVersion: String(data.appVersion || '').trim(),
      updatedAt: String(data.updatedAt || '').trim(),
      releaseNotes: Array.isArray(data.releaseNotes)
        ? data.releaseNotes.map(n => String(n ?? '').trim()).filter(Boolean)
        : [],
      packs: Array.isArray(data.packs)
        ? data.packs
            .filter(p => p && p.id && p.title && p.url)
            .map(p => ({
              id: sanitizeId(p.id, 'pack'),
              title: String(p.title).trim(),
              description: String(p.description || '').trim(),
              version: String(p.version || '1.0.0').trim(),
              itemCount: Math.max(0, parseInt(p.itemCount, 10) || 0),
              url: String(p.url).trim()
            }))
        : [],
      audioPacks,
      audioPack: (audioPacks && audioPacks[settings.dialect]) || ((typeof sanitizeAudioPackMeta === 'function') ? sanitizeAudioPackMeta(data.audioPack) : null)
    };
    updatesState.catalog = catalog;
    try { localStorage.setItem(LS_KEYS.packsCatalogCache, JSON.stringify(catalog)); } catch {}
    updatesState.lastCheckedAt = new Date().toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' });

    const pending = catalog.packs.filter(p => getPackInstallState(p).code !== 'up_to_date');
    let totalAdded = 0;
    let totalUpdated = 0;
    let installedAny = false;
    let failedAny = false;

    for (const pack of pending) {
      const safeUrl = sanitizePackFetchUrl(pack.url);
      if (!safeUrl) { failedAny = true; continue; }
      try {
        const bustUrl = `${safeUrl}${safeUrl.includes('?') ? '&' : '?'}t=${Date.now()}`;
        const pRes = await fetch(bustUrl, { cache: 'no-store', signal: ctrl.signal });
        if (!pRes.ok) throw new Error(`HTTP ${pRes.status}`);
        const packJson = await pRes.json();
        const mergeRes = mergeContentPackPayload(packJson, `${pack.title} (v${pack.version})`, { silentToast: true });
        if (!mergeRes || !mergeRes.ok) throw new Error('merge_failed');
        totalAdded += Number(mergeRes.added) || 0;
        totalUpdated += Number(mergeRes.updated) || 0;
        installedPacks[pack.id] = {
          version: pack.version,
          title: pack.title,
          itemCount: Math.max(0, Number(pack.itemCount) || 0),
          installedAt: new Date().toISOString()
        };
        installedAny = true;
      } catch {
        failedAny = true;
      }
    }

    if (installedAny) persistInstalledPacks();
    clearTimeout(timer);

    // Sync only missing MP3 files for the currently selected dialect without deleting the other dialect
    let audioAdded = 0;
    let audioFailed = 0;
    const activeAccent = (settings.dialect === 'en-GB' || settings.dialect === 'en-US') ? settings.dialect : 'en-GB';
    if ((catalog.audioPacks || catalog.audioPack) && typeof syncMissingAudioFromPack === 'function') {
      const audioRes = await syncMissingAudioFromPack(catalog.audioPacks || catalog.audioPack, { accent: activeAccent });
      if (audioRes) {
        audioAdded = Number(audioRes.added) || 0;
        audioFailed = Number(audioRes.failed) || 0;
      }
    }
    await refreshDialectAudioMissingStatus(true);

    if (totalAdded > 0 && audioAdded > 0) {
      showToast(`أُضيفت ${totalAdded} بطاقة و${audioAdded} صوت ✓`, 3800);
      render();
    } else if (totalAdded > 0) {
      showToast(`أُضيفت ${totalAdded} بطاقة جديدة ✓`, 3400);
      render();
    } else if (totalUpdated > 0 && audioAdded > 0) {
      showToast(`تم تحديث ${totalUpdated} بطاقة وأُضيف ${audioAdded} صوت ✓`, 3600);
      render();
    } else if (totalUpdated > 0) {
      showToast(`تم تحديث ${totalUpdated} بطاقة ✓`, 3200);
      render();
    } else if (audioAdded > 0) {
      showToast(`أُضيف ${audioAdded} صوت جديد ✓`, 3400);
    } else if (failedAny && !installedAny && !audioAdded) {
      showToast('لا يوجد اتصال للفحص');
    } else if (audioFailed > 0) {
      showToast(`تعذّر تنزيل ${audioFailed} ملف صوتي — سيعمل صوت الجهاز مؤقتاً`, 3800);
    } else {
      showToast('لديك أحدث البطاقات والصوتيات بالفعل ✓');
    }
  } catch {
    showToast('لا يوجد اتصال للفحص');
  } finally {
    clearTimeout(timer);
    drawerNewCardsBusy = false;
    updateDrawerNewCardsBadge();
  }
}

function openUpdatesFromDrawer() {
  openNewCardsView();
}

function normalizeVerStr(v) {
  return String(v ?? '').trim().replace(/^[vV]/, '');
}

function compareVersions(vA, vB) {
  const a = normalizeVerStr(vA);
  const b = normalizeVerStr(vB);
  if (!a && !b) return 0;
  if (a === b) return 0;
  const pa = a.split('.').map(x => parseInt(x, 10));
  const pb = b.split('.').map(x => parseInt(x, 10));
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const na = Number.isFinite(pa[i]) ? pa[i] : 0;
    const nb = Number.isFinite(pb[i]) ? pb[i] : 0;
    if (na > nb) return 1;
    if (na < nb) return -1;
  }
  return a > b ? 1 : (a < b ? -1 : 0);
}

function getInstalledPackVersion(packId) {
  const entry = installedPacks && installedPacks[packId];
  if (!entry) return '';
  if (typeof entry === 'string') return entry.trim();
  if (typeof entry === 'object' && entry.version) return String(entry.version).trim();
  return '';
}

function getPackInstallState(pack) {
  const instVer = getInstalledPackVersion(pack.id);
  const remoteVer = String(pack.version || '1.0.0').trim();
  if (!instVer) return { code: 'not_installed', label: 'جديدة', installedVer: '', remoteVer };
  if (compareVersions(remoteVer, instVer) > 0) {
    return { code: 'update_available', label: 'تحديث متاح', installedVer: instVer, remoteVer };
  }
  return { code: 'up_to_date', label: 'منزّلة', installedVer: instVer, remoteVer };
}

function sanitizePackFetchUrl(rawUrl) {
  const u = String(rawUrl ?? '').trim();
  if (!u || u.includes('..') || u.includes('\\')) return '';
  try {
    const resolved = new URL(u, window.location.href);
    if (resolved.origin !== window.location.origin) return '';
    if (!resolved.pathname.toLowerCase().endsWith('.json')) return '';
    return resolved.href;
  } catch {
    return '';
  }
}

function sanitizeAudioBaseUrl(rawUrl) {
  const u = String(rawUrl ?? '').trim();
  if (!u) return '';
  if (u.includes('..') || u.includes('\\')) return '';
  try {
    const resolved = new URL(u);
    if (resolved.protocol !== 'https:' && resolved.protocol !== 'http:') return '';
    return resolved.href.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

function parseManifestCatalog(data) {
  const allowedSecs = new Set(['sentences', 'words', 'tenses', 'dialogues']);
  const allowedLvls = new Set(['A1', 'A2', 'B1', 'B2', 'C1']);
  const audioPacks = (typeof sanitizeAudioPacksMeta === 'function')
    ? sanitizeAudioPacksMeta(data.audioPacks, data.audioPack)
    : null;
  const splitPacks = Array.isArray(data.splitPacks)
    ? data.splitPacks
        .filter(sp => sp && sp.id && sp.file && allowedSecs.has(String(sp.section || '').trim()) && allowedLvls.has(String(sp.level || '').trim().toUpperCase()))
        .map(sp => ({
          id: sanitizeId(sp.id, 'split'),
          section: String(sp.section).trim(),
          level: String(sp.level).trim().toUpperCase(),
          file: String(sp.file).trim(),
          itemCount: Math.max(0, parseInt(sp.itemCount, 10) || 0),
          sizeBytes: Math.max(0, parseInt(sp.sizeBytes, 10) || 0),
          version: String(sp.version || '1.0.0').trim()
        }))
    : [];

  return {
    schemaVersion: Math.max(1, parseInt(data.schemaVersion, 10) || 1),
    audioBaseUrl: sanitizeAudioBaseUrl(data.audioBaseUrl || ''),
    appVersion: String(data.appVersion || '').trim(),
    updatedAt: String(data.updatedAt || '').trim(),
    releaseNotes: Array.isArray(data.releaseNotes)
      ? data.releaseNotes.map(n => String(n ?? '').trim()).filter(Boolean)
      : [],
    splitPacks,
    packs: Array.isArray(data.packs)
      ? data.packs
          .filter(p => p && p.id && p.title && p.url)
          .map(p => ({
            id: sanitizeId(p.id, 'pack'),
            title: String(p.title).trim(),
            description: String(p.description || '').trim(),
            version: String(p.version || '1.0.0').trim(),
            itemCount: Math.max(0, parseInt(p.itemCount, 10) || 0),
            url: String(p.url).trim()
          }))
      : [],
    audioPacks,
    audioPack: (audioPacks && audioPacks[settings.dialect]) || ((typeof sanitizeAudioPackMeta === 'function') ? sanitizeAudioPackMeta(data.audioPack) : null)
  };
}

async function checkUpdatesAndPacks(silentAuto = false) {
  if (updatesState.checking) return;
  updatesState.checking = true;
  updatesState.offlineNotice = '';
  updatesState.errorNotice = '';
  updatesState.statusText = '⏳ جارٍ فحص التحديثات...';
  if (typeof updateAboutUpdateControlsDom === 'function') updateAboutUpdateControlsDom();
  if (currentView === 'newCards') render();

  try {
    if (swRegistrationRef && typeof swRegistrationRef.update === 'function') {
      swRegistrationRef.update().catch(() => {});
    }
  } catch {}

  if (!navigator.onLine) {
    updatesState.checking = false;
    updatesState.offlineNotice = 'أنت تعمل حالياً بدون إنترنت — تعذّر فحص التحديثات الآن.';
    updatesState.statusText = '📡 أنت بدون إنترنت — تعذّر الفحص حالياً.';
    if (!silentAuto) showToast('أنت في وضع عدم الاتصال (أوفلاين)');
    if (typeof updateAboutUpdateControlsDom === 'function') updateAboutUpdateControlsDom();
    if (currentView === 'newCards') render();
    return;
  }

  try {
    const manifestUrl = `./packs/manifest.json?t=${Date.now()}`;
    const res = await fetchWithTimeout(manifestUrl, { cache: 'no-store' }, 8000);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('invalid_manifest');

    const catalog = parseManifestCatalog(data);
    updatesState.catalog = catalog;
    try { localStorage.setItem(LS_KEYS.packsCatalogCache, JSON.stringify(catalog)); } catch {}
    updatesState.lastCheckedAt = new Date().toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' });
    if (!catalog.splitPacks.length) {
      prefetchPendingPackLevelCounts(catalog.packs);
    }

    const hasNewerApp = !!(swWaitingWorker || (swRegistrationRef && swRegistrationRef.waiting) || (catalog.appVersion && compareVersions(catalog.appVersion, APP_VERSION) > 0));
    updatesState.statusText = hasNewerApp
      ? `✨ يتوفر تحديث جديد (${catalog.appVersion ? 'v' + normalizeVerStr(catalog.appVersion) : 'جديد'}) — اضغط «تحديث» للتثبيت.`
      : `✓ لديك أحدث إصدار بالفعل (آخر فحص: ${updatesState.lastCheckedAt})`;
    if (!silentAuto) {
      showToast(hasNewerApp ? 'يتوفر تحديث جديد للتطبيق! اضغط «تحديث» ✨' : 'تم تحديث الفهرس ✓');
    }
  } catch {
    updatesState.offlineNotice = 'تعذّر الوصول إلى فهرس التحديثات حالياً — تحقق من الاتصال بالإنترنت.';
    updatesState.statusText = '⚠️ تعذّر الوصول إلى الخادم للفحص حالياً.';
    if (!silentAuto) showToast('تعذّر الاتصال بفهرس التحديثات — التطبيق يعمل محلياً');
  } finally {
    updatesState.checking = false;
    updateDrawerNewCardsBadge();
    if (typeof updateAboutUpdateControlsDom === 'function') updateAboutUpdateControlsDom();
    if (currentView === 'newCards') {
      render();
    } else if (currentView === 'home') {
      const totalLocal = Object.values(items || {}).reduce((s, a) => s + (Array.isArray(a) ? a.length : 0), 0);
      if (totalLocal === 0) render();
    }
  }
}

let newCardsSectionFilter = 'all';
let downloadingSplitAudioPackId = '';
let bulkSplitDownloadState = {
  active: false,
  current: 0,
  total: 0,
  succeeded: 0,
  failed: 0,
  currentTitle: ''
};

function isSplitPackAudioSaved(packId, accent) {
  const entry = installedPacks && installedPacks[packId];
  if (!entry || typeof entry !== 'object') return false;
  const key = (accent === 'en-GB' || accent === 'en-US') ? accent : 'en-GB';
  return !!(entry.audioOffline && entry.audioOffline[key] === true);
}

function markSplitPackAudioSaved(packId, accent) {
  if (!packId || typeof installedPacks !== 'object' || !installedPacks) return;
  const key = (accent === 'en-GB' || accent === 'en-US') ? accent : 'en-GB';
  const prev = installedPacks[packId];
  const entry = (prev && typeof prev === 'object')
    ? prev
    : { version: typeof prev === 'string' ? prev : '1.0.0' };
  if (!entry.audioOffline || typeof entry.audioOffline !== 'object') {
    entry.audioOffline = {};
  }
  entry.audioOffline[key] = true;
  installedPacks[packId] = entry;
  if (typeof persistInstalledPacks === 'function') persistInstalledPacks();
}

function openSectionFromInstalledPack(sec) {
  const valid = ['sentences', 'words', 'tenses', 'dialogues'];
  const target = valid.includes(sec) ? sec : 'sentences';
  if (typeof navigate === 'function') {
    navigate('section', target);
  }
}

function openNewCardsView() {
  if (typeof closeDrawer === 'function') closeDrawer();
  openedSubPageFromDrawer = false;
  returnToSettings = false;
  navigate('newCards');
  const hasSplit = Array.isArray(updatesState?.catalog?.splitPacks) && updatesState.catalog.splitPacks.length > 0;
  if (!updatesState.checking && (!hasSplit || !updatesState.lastCheckedAt) && navigator.onLine) {
    checkUpdatesAndPacks(true);
  }
}

function setNewCardsSectionFilter(sec) {
  if (bulkSplitDownloadState.active) return;
  const valid = ['all', 'sentences', 'words', 'tenses', 'dialogues'];
  newCardsSectionFilter = valid.includes(sec) ? sec : 'all';
  if (currentView === 'newCards') render();
}

function getSplitPackDisplayTitle(pack) {
  const secLabel = SECTION_META?.[pack.section]?.label || pack.section;
  return `${secLabel} — ${pack.level}`;
}

function formatPackSizeKb(bytes) {
  const b = Math.max(0, Number(bytes) || 0);
  if (!b) return '0 KB';
  const kb = b / 1024;
  return kb >= 100 ? `${Math.round(kb)} KB` : `${kb.toFixed(1)} KB`;
}

function getVisibleSplitPacks() {
  const splitPacks = Array.isArray(updatesState.catalog?.splitPacks) ? updatesState.catalog.splitPacks : [];
  const activeLevels = typeof getActiveCefrLevels === 'function' ? getActiveCefrLevels() : [];
  const cefrActive = activeLevels.length > 0;
  const sectionOrder = ['sentences', 'words', 'tenses', 'dialogues'];
  const levelOrder = ['A1', 'A2', 'B1', 'B2', 'C1'];

  return splitPacks
    .filter(sp => (newCardsSectionFilter === 'all' || sp.section === newCardsSectionFilter))
    .filter(sp => (!cefrActive || activeLevels.includes(sp.level)))
    .slice()
    .sort((a, b) => {
      const sDiff = sectionOrder.indexOf(a.section) - sectionOrder.indexOf(b.section);
      if (sDiff !== 0) return sDiff;
      return levelOrder.indexOf(a.level) - levelOrder.indexOf(b.level);
    });
}

async function installSingleSplitPack(pack) {
  const safeUrl = sanitizePackFetchUrl(pack?.file);
  if (!safeUrl) throw new Error('invalid_url');
  const displayTitle = getSplitPackDisplayTitle(pack);
  const bustUrl = `${safeUrl}${safeUrl.includes('?') ? '&' : '?'}t=${Date.now()}`;
  const res = await fetchWithTimeout(bustUrl, { cache: 'no-store' }, 12000);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const packJson = await res.json();
  const mergeRes = mergeContentPackPayload(packJson, `${displayTitle} (v${pack.version})`, { silentToast: true });
  if (!mergeRes || !mergeRes.ok) throw new Error('merge_failed');

  installedPacks[pack.id] = {
    version: pack.version,
    section: pack.section,
    level: pack.level,
    title: displayTitle,
    itemCount: Math.max(0, Number(pack.itemCount) || 0),
    installedAt: new Date().toISOString()
  };
  persistInstalledPacks();
  updatesState.packFeedback[pack.id] = `أُضيف ${mergeRes.added} جديد${mergeRes.updated ? ` • حُدِّث ${mergeRes.updated}` : ''}${mergeRes.skipped ? ` • تخطّي ${mergeRes.skipped}` : ''} ✓`;
  return { mergeRes, displayTitle };
}

async function downloadAndInstallSplitPack(packId) {
  if (!packId || updatesState.downloadingPackId || bulkSplitDownloadState.active) return;
  const splitPacks = Array.isArray(updatesState.catalog?.splitPacks) ? updatesState.catalog.splitPacks : [];
  const pack = splitPacks.find(p => p.id === packId);
  if (!pack) {
    showToast('اضغط «تحديث الفهرس» أولاً لتحميل قائمة الحزم.');
    return;
  }
  if (!sanitizePackFetchUrl(pack.file)) {
    showToast('رابط الحزمة غير صالح.');
    return;
  }
  if (!navigator.onLine) {
    updatesState.offlineNotice = 'أنت بدون إنترنت حالياً — اتصل بالإنترنت لتنزيل هذه الحزمة.';
    if (currentView === 'newCards') render();
    showToast('تنزيل الحزمة يحتاج اتصالاً بالإنترنت');
    return;
  }

  updatesState.downloadingPackId = pack.id;
  updatesState.offlineNotice = '';
  updatesState.errorNotice = '';
  if (currentView === 'newCards') render();

  const displayTitle = getSplitPackDisplayTitle(pack);
  try {
    const { mergeRes } = await installSingleSplitPack(pack);
    showToast(`تم تنزيل «${displayTitle}»: +${mergeRes.added} بطاقة ✓`, 3800);
    refreshDialectAudioMissingStatus(false);
  } catch {
    updatesState.errorNotice = `تعذّر تنزيل الحزمة «${displayTitle}» — تحقق من الاتصال وحاول مجدداً.`;
    showToast('تعذّر تنزيل الحزمة — حاول مجدداً عند توفر الاتصال');
  } finally {
    updatesState.downloadingPackId = '';
    updateDrawerNewCardsBadge();
    if (currentView === 'newCards') render();
  }
}

async function downloadVisibleSplitPacks() {
  if (bulkSplitDownloadState.active || updatesState.downloadingPackId || updatesState.checking) return;
  const targets = getVisibleSplitPacks().filter(sp => getPackInstallState(sp).code !== 'up_to_date');
  if (!targets.length) return;

  if (!navigator.onLine) {
    updatesState.offlineNotice = 'أنت بدون إنترنت حالياً — اتصل بالإنترنت لتنزيل الحزم.';
    if (currentView === 'newCards') render();
    showToast('تنزيل الحزم يحتاج اتصالاً بالإنترنت');
    return;
  }

  bulkSplitDownloadState = {
    active: true,
    current: 0,
    total: targets.length,
    succeeded: 0,
    failed: 0,
    currentTitle: ''
  };
  updatesState.offlineNotice = '';
  updatesState.errorNotice = '';

  try {
    for (let i = 0; i < targets.length; i++) {
      const pack = targets[i];
      bulkSplitDownloadState.current = i + 1;
      bulkSplitDownloadState.currentTitle = getSplitPackDisplayTitle(pack);
      updatesState.downloadingPackId = pack.id;
      if (currentView === 'newCards') render();

      try {
        await installSingleSplitPack(pack);
        bulkSplitDownloadState.succeeded += 1;
        updateDrawerNewCardsBadge();
      } catch {
        bulkSplitDownloadState.failed += 1;
      }
    }
  } finally {
    const { succeeded, failed, total } = bulkSplitDownloadState;
    bulkSplitDownloadState = {
      active: false,
      current: 0,
      total: 0,
      succeeded: 0,
      failed: 0,
      currentTitle: ''
    };
    updatesState.downloadingPackId = '';

    if (succeeded > 0) refreshDialectAudioMissingStatus(false);
    if (failed > 0) {
      updatesState.errorNotice = succeeded > 0
        ? `تم تنزيل ${succeeded} من ${total} حزمة، وتعذّر تنزيل ${failed} حزمة — حاول مجدداً عند استقرار الاتصال.`
        : `تعذّر تنزيل ${failed} حزمة — تحقق من الاتصال بالإنترنت وحاول مجدداً.`;
    }
    updateDrawerNewCardsBadge();
    if (currentView === 'newCards') render();

    if (failed === 0 && succeeded > 0) {
      showToast(`تم تنزيل ${succeeded} حزمة بنجاح ✓`, 4200);
    } else if (succeeded > 0 && failed > 0) {
      showToast(`تم تنزيل ${succeeded} من ${total} حزمة • فشل ${failed}`, 4800);
    } else if (failed > 0) {
      showToast(`تعذّر تنزيل ${failed} حزمة — حاول مجدداً`, 4500);
    }
  }
}

async function downloadAudioForSplitPack(packId) {
  if (!packId || downloadingSplitAudioPackId || dialectAudioDownloading) return;
  const splitPacks = Array.isArray(updatesState.catalog?.splitPacks) ? updatesState.catalog.splitPacks : [];
  const pack = splitPacks.find(p => p.id === packId);
  if (!pack) return;
  if (!navigator.onLine) {
    showToast('لا يوجد اتصال لتنزيل صوتيات الحزمة');
    return;
  }
  const activeAccent = (settings.dialect === 'en-GB' || settings.dialect === 'en-US') ? settings.dialect : 'en-GB';
  const audioPacks = updatesState.catalog?.audioPacks || updatesState.catalog?.audioPack;
  if (!audioPacks || typeof syncMissingAudioFromPack !== 'function') {
    showToast('لا توجد حزمة صوتية متاحة حالياً');
    return;
  }

  downloadingSplitAudioPackId = pack.id;
  if (currentView === 'newCards') render();
  try {
    const audioRes = await syncMissingAudioFromPack(audioPacks, {
      accent: activeAccent,
      section: pack.section,
      level: pack.level
    });
    await refreshDialectAudioMissingStatus(true);
    const audioFailed = Math.max(0, Number(audioRes?.failed) || 0);
    if (audioRes?.ok === false) {
      showToast('تعذّر تنزيل صوتيات الحزمة', 3400);
    } else if (audioFailed > 0) {
      showToast(`تعذّر تنزيل ${audioFailed} ملف صوتي`, 3400);
    } else {
      markSplitPackAudioSaved(pack.id, activeAccent);
      if (audioRes?.added > 0) {
        showToast(`تم حفظ ${audioRes.added} صوت أوفلاين لـ ${getSplitPackDisplayTitle(pack)} (${activeAccent}) ✓`, 3800);
      } else {
        showToast(`صوتيات ${getSplitPackDisplayTitle(pack)} محفوظة بالفعل ✓`);
      }
    }
  } catch {
    showToast('تعذّر تنزيل صوتيات الحزمة');
  } finally {
    downloadingSplitAudioPackId = '';
    if (currentView === 'newCards') render();
  }
}

async function downloadAndInstallPack(packId) {
  if (!packId || updatesState.downloadingPackId) return;
  const packs = Array.isArray(updatesState.catalog?.packs) ? updatesState.catalog.packs : [];
  const pack = packs.find(p => p.id === packId);
  if (!pack) {
    showToast('اضغط «فحص التحديثات» أولاً لتحميل فهرس الحزم.');
    return;
  }
  const safeUrl = sanitizePackFetchUrl(pack.url);
  if (!safeUrl) {
    showToast('رابط الحزمة غير صالح.');
    return;
  }
  if (!navigator.onLine) {
    updatesState.offlineNotice = 'أنت بدون إنترنت حالياً — اتصل بالإنترنت لتنزيل هذه الحزمة.';
    if (currentView === 'settings' || currentView === 'newCards') render();
    showToast('تنزيل الحزمة يحتاج اتصالاً بالإنترنت');
    return;
  }

  updatesState.downloadingPackId = pack.id;
  updatesState.offlineNotice = '';
  updatesState.errorNotice = '';
  if (currentView === 'settings' || currentView === 'newCards') render();

  try {
    const bustUrl = `${safeUrl}${safeUrl.includes('?') ? '&' : '?'}t=${Date.now()}`;
    const res = await fetchWithTimeout(bustUrl, { cache: 'no-store' }, 12000);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const packJson = await res.json();
    const mergeRes = mergeContentPackPayload(packJson, `${pack.title} (v${pack.version})`, { silentToast: true });
    if (!mergeRes || !mergeRes.ok) throw new Error('merge_failed');

    installedPacks[pack.id] = {
      version: pack.version,
      title: pack.title,
      itemCount: Math.max(0, Number(pack.itemCount) || 0),
      installedAt: new Date().toISOString()
    };
    persistInstalledPacks();
    updatesState.packFeedback[pack.id] = `تم الدمج بنجاح (v${pack.version}): أُضيف ${mergeRes.added} جديد${mergeRes.updated ? ` • حُدِّث ${mergeRes.updated} ناقص` : ''} • تخطّي ${mergeRes.skipped} مكرر ✓`;
    showToast(`تم تثبيت «${pack.title}»: أُضيف ${mergeRes.added} جديد${mergeRes.updated ? ` • حُدِّث ${mergeRes.updated} ناقص` : ''} ✓`, 4500);
  } catch {
    updatesState.errorNotice = `تعذّر تنزيل الحزمة «${pack.title}» — تحقق من الاتصال بالإنترنت وحاول مرة أخرى.`;
    showToast('تعذّر تنزيل الحزمة — حاول مجدداً عند توفر الاتصال');
  } finally {
    updatesState.downloadingPackId = '';
    updateDrawerNewCardsBadge();
    if (currentView === 'settings' || currentView === 'newCards') render();
  }
}

function renderNewCardsView() {
  const cat = (updatesState.catalog && typeof updatesState.catalog === 'object') ? updatesState.catalog : null;
  const splitPacks = Array.isArray(cat?.splitPacks) ? cat.splitPacks : [];
  const legacyPacks = Array.isArray(cat?.packs) ? cat.packs : [];
  const useSplit = splitPacks.length > 0;
  const activeLevels = typeof getActiveCefrLevels === 'function' ? getActiveCefrLevels() : [];
  const cefrActive = activeLevels.length > 0;
  const cefrLabel = typeof getCefrFilterLabel === 'function' ? getCefrFilterLabel(activeLevels) : activeLevels.join(' / ');
  const cefrLevelsList = (typeof CEFR_LEVELS !== 'undefined' && Array.isArray(CEFR_LEVELS))
    ? CEFR_LEVELS
    : ['A1', 'A2', 'B1', 'B2', 'C1'];
  const cefrArLabels = {
    A1: 'مبتدئ',
    A2: 'أساسي',
    B1: 'متوسط',
    B2: 'فوق متوسط',
    C1: 'متقدم'
  };
  const info = getPendingNewCardsInfo();
  const activeAccent = (settings.dialect === 'en-GB' || settings.dialect === 'en-US') ? settings.dialect : 'en-GB';
  const isBulkActive = !!bulkSplitDownloadState.active;

  const filterChips = [
    { key: 'all', label: 'الكل' },
    { key: 'sentences', label: 'الجمل' },
    { key: 'words', label: 'الكلمات' },
    { key: 'tenses', label: 'القواعد' },
    { key: 'dialogues', label: 'المحادثات' }
  ];
  const activeSecLabel = newCardsSectionFilter !== 'all'
    ? (filterChips.find(c => c.key === newCardsSectionFilter)?.label || '')
    : '';

  const filtered = useSplit ? getVisibleSplitPacks() : [];
  const pendingVisiblePacks = filtered.filter(sp => getPackInstallState(sp).code !== 'up_to_date');
  const pendingTotalBytes = pendingVisiblePacks.reduce((acc, sp) => acc + Math.max(0, Number(sp.sizeBytes) || 0), 0);
  const pendingApproxKb = pendingTotalBytes > 0 ? Math.max(1, Math.round(pendingTotalBytes / 1024)) : 0;
  const bulkBtnLabel = (cefrActive || newCardsSectionFilter !== 'all') ? 'تنزيل المطابق' : 'تنزيل الكل';
  const bulkPct = bulkSplitDownloadState.total > 0
    ? Math.min(100, Math.round((bulkSplitDownloadState.current / bulkSplitDownloadState.total) * 100))
    : 0;

  let bulkActionHtml = '';
  if (useSplit) {
    if (isBulkActive) {
      bulkActionHtml = `
        <div id="bulkDownloadProgress" class="pt-1 space-y-1.5">
          <div class="flex items-center justify-between gap-2 text-[11px] font-extrabold text-teal-600 dark:text-teal-400">
            <span class="shrink-0">⏳ جارٍ التنزيل: <span dir="ltr" class="en-text">${bulkSplitDownloadState.current} / ${bulkSplitDownloadState.total}</span></span>
            <span class="truncate text-slate-500 dark:text-[#94a3b8]">${escapeHtml(bulkSplitDownloadState.currentTitle)}</span>
          </div>
          <div class="w-full rounded-full bg-slate-200 dark:bg-[#1c2840] overflow-hidden" style="height:6px">
            <div class="h-full rounded-full bg-teal-500 transition-all duration-200" style="width:${bulkPct}%"></div>
          </div>
        </div>
      `;
    } else if (pendingVisiblePacks.length > 0) {
      const bulkDisabled = !!(updatesState.checking || updatesState.downloadingPackId);
      bulkActionHtml = `
        <button type="button" id="btnBulkDownloadPacks" onclick="downloadVisibleSplitPacks()" ${bulkDisabled ? 'disabled' : ''} class="w-full py-2.5 px-3 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold active:scale-[0.99] transition ${bulkDisabled ? 'opacity-70' : ''}">
          ⬇️ ${bulkBtnLabel} (${pendingVisiblePacks.length} حزمة • <span dir="ltr" class="en-text">~${pendingApproxKb} KB</span>)
        </button>
      `;
    } else if (filtered.length > 0) {
      let doneMsgHtml = '✓ تم تنزيل جميع الحزم';
      if (cefrActive && activeSecLabel) {
        doneMsgHtml = `✓ تم تنزيل حزم ${escapeHtml(activeSecLabel)} <span dir="ltr" class="en-text">${escapeHtml(cefrLabel)}</span>`;
      } else if (cefrActive) {
        doneMsgHtml = `✓ تم تنزيل حزم <span dir="ltr" class="en-text">${escapeHtml(cefrLabel)}</span>`;
      } else if (activeSecLabel) {
        doneMsgHtml = `✓ تم تنزيل حزم ${escapeHtml(activeSecLabel)}`;
      }
      bulkActionHtml = `
        <div id="bulkDownloadAllUpToDate" class="py-1.5 px-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-[11px] font-extrabold text-emerald-600 dark:text-emerald-400 text-center">
          ${doneMsgHtml}
        </div>
      `;
    }
  }

  let listHtml = '';
  if (updatesState.checking && !useSplit && !legacyPacks.length) {
    listHtml = `
      <div class="p-6 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-center space-y-2">
        <div class="inline-flex items-center justify-center"><span class="qabas-spinner text-teal-500" aria-hidden="true"></span></div>
        <div class="text-xs font-bold text-slate-500 dark:text-[#94a3b8]">جارٍ تحميل فهرس الحزم...</div>
      </div>
    `;
  } else if (useSplit) {
    if (!filtered.length) {
      listHtml = `
        <div class="p-5 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-center text-xs font-bold text-slate-500 dark:text-[#94a3b8]">
          لا توجد حزم مطابقة للفلتر الحالي.
        </div>
      `;
    } else {
      listHtml = `
        <div id="splitPacksList" class="space-y-2.5">
          ${filtered.map(sp => {
            const st = getPackInstallState(sp);
            const meta = SECTION_META?.[sp.section] || { icon: '📦', label: sp.section };
            const isBusy = updatesState.downloadingPackId === sp.id;
            const isAudioBusy = downloadingSplitAudioPackId === sp.id;
            const isAudioSaved = st.code === 'up_to_date' && isSplitPackAudioSaved(sp.id, activeAccent);
            const statusCls = st.code === 'up_to_date'
              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
              : st.code === 'update_available'
                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30'
                : 'bg-teal-500/15 text-teal-600 dark:text-teal-400 border border-teal-500/30';
            const badgeText = st.code === 'up_to_date' ? '✓ منزّلة' : st.label;
            const btnLabel = isBusy
              ? '⏳ جارٍ التنزيل...'
              : st.code === 'update_available'
                ? '🔄 تحديث الحزمة'
                : '⬇️ تنزيل الحزمة';
            const feedback = updatesState.packFeedback[sp.id] || '';
            const packBtnDisabled = isBusy || isBulkActive;
            const audioBtnCls = isAudioSaved
              ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
              : 'bg-slate-100 dark:bg-[#1c2840] border border-slate-200 dark:border-[#24324a] text-slate-700 dark:text-slate-200 active:scale-[0.98]';
            const audioBtnLabel = isAudioBusy
              ? '⏳ صوت...'
              : (isAudioSaved ? '✓ الصوت محفوظ أوفلاين' : '🔊 صوت أوفلاين');
            const levelAr = cefrArLabels[String(sp.level || '').toUpperCase()] || '';
            return `
              <article data-split-pack-id="${escapeAttr(sp.id)}" data-pack-state="${escapeAttr(st.code)}" class="p-3.5 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-2.5">
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-2.5 min-w-0">
                    <div class="w-9 h-9 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-base flex items-center justify-center shrink-0">${meta.icon}</div>
                    <div class="min-w-0">
                      <div class="flex items-center gap-1.5 flex-wrap">
                        <span class="font-extrabold text-sm truncate">${escapeHtml(meta.label)}</span>
                        <span class="px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-[#1c2840] text-[11px] font-extrabold text-teal-600 dark:text-teal-400 inline-flex items-center gap-1"><span dir="ltr" class="en-text">${escapeHtml(sp.level)}</span>${levelAr ? `<span class="text-[10px] opacity-90">${levelAr}</span>` : ''}</span>
                      </div>
                      <div class="text-[11px] font-bold text-slate-500 dark:text-[#94a3b8] mt-0.5">
                        <span>${sp.itemCount} بطاقة</span>
                        <span class="mx-1">•</span>
                        <span dir="ltr" class="en-text">${escapeHtml(formatPackSizeKb(sp.sizeBytes))}</span>
                      </div>
                    </div>
                  </div>
                  <span data-pack-status-badge="${escapeAttr(sp.id)}" class="px-2.5 py-1 rounded-full text-[10px] font-extrabold shrink-0 ${statusCls}">${escapeHtml(badgeText)}</span>
                </div>

                <div class="flex items-center flex-wrap gap-2">
                  ${st.code === 'up_to_date' ? `
                    <button type="button" data-start-pack-study="${escapeAttr(sp.id)}" data-pack-section="${escapeAttr(sp.section)}" onclick="openSectionFromInstalledPack('${escapeAttr(sp.section)}')" class="flex-1 min-w-[130px] py-2 px-3 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold active:scale-[0.98] transition">
                      📖 ابدأ الدراسة الآن
                    </button>
                    <button type="button" data-download-pack-audio="${escapeAttr(sp.id)}" data-pack-audio-saved="${isAudioSaved ? 'true' : 'false'}" onclick="downloadAudioForSplitPack('${escapeAttr(sp.id)}')" ${isAudioSaved || isAudioBusy || dialectAudioDownloading ? 'disabled' : ''} class="py-2 px-3 rounded-xl text-[11px] font-extrabold shrink-0 transition ${audioBtnCls} ${isAudioBusy ? 'opacity-70' : ''}" title="${isAudioSaved ? `الصوت محفوظ أوفلاين (${escapeAttr(activeAccent)})` : `تنزيل صوتيات هذه الحزمة للأوفلاين (${escapeAttr(activeAccent)})`}">
                      ${audioBtnLabel}
                    </button>
                  ` : `
                    <button type="button" data-download-pack="${escapeAttr(sp.id)}" onclick="downloadAndInstallSplitPack('${escapeAttr(sp.id)}')" ${packBtnDisabled ? 'disabled' : ''} class="flex-1 py-2 px-3 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold active:scale-[0.98] transition ${isBusy || isBulkActive ? 'opacity-70' : ''}">
                      ${btnLabel}
                    </button>
                  `}
                </div>

                ${feedback ? `<div class="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">${escapeHtml(feedback)}</div>` : ''}
              </article>
            `;
          }).join('')}
        </div>
      `;
    }
  } else if (legacyPacks.length) {
    listHtml = `
      <div id="legacyPacksList" class="space-y-2.5">
        ${legacyPacks.map(p => {
          const st = getPackInstallState(p);
          const isBusy = updatesState.downloadingPackId === p.id;
          const statusCls = st.code === 'up_to_date'
            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
            : st.code === 'update_available'
              ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30'
              : 'bg-teal-500/15 text-teal-600 dark:text-teal-400 border border-teal-500/30';
          return `
            <article class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-2.5">
              <div class="flex items-center justify-between gap-2">
                <div class="min-w-0">
                  <div class="font-extrabold text-sm truncate">${escapeHtml(p.title)}</div>
                  <div class="text-[11px] font-bold text-slate-500 dark:text-[#94a3b8]">${p.itemCount} بطاقة • <span dir="ltr" class="en-text">v${escapeHtml(p.version)}</span></div>
                </div>
                <span class="px-2.5 py-1 rounded-full text-[10px] font-extrabold shrink-0 ${statusCls}">${escapeHtml(st.code === 'up_to_date' ? '✓ منزّلة' : st.label)}</span>
              </div>
              ${st.code === 'up_to_date' ? `
                <button type="button" onclick="navigate('home')" class="w-full py-2.5 px-3 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold active:scale-[0.99] transition">
                  📖 ابدأ الدراسة الآن
                </button>
              ` : `
                <button type="button" onclick="downloadAndInstallPack('${escapeAttr(p.id)}')" ${isBusy ? 'disabled' : ''} class="w-full py-2.5 px-3 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold active:scale-[0.99] transition ${isBusy ? 'opacity-70' : ''}">
                  ${isBusy ? '⏳ جارٍ التنزيل...' : '⬇️ تنزيل الحزمة'}
                </button>
              `}
            </article>
          `;
        }).join('')}
      </div>
    `;
  } else {
    listHtml = `
      <div class="p-5 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-center space-y-2">
        <div class="text-xs font-bold text-slate-500 dark:text-[#94a3b8]">اضغط «تحديث الفهرس» لعرض الحزم المتاحة.</div>
      </div>
    `;
  }

  return `
    <div id="newCardsView" class="space-y-3.5 animate-fade">
      <section class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-2.5">
        <div class="flex items-center justify-between gap-2">
          <div class="min-w-0">
            <div class="font-extrabold text-sm">✨ مكتبة الحزم المقسّمة</div>
            <div class="text-[11px] font-bold text-slate-500 dark:text-[#94a3b8] mt-0.5">
              ${useSplit
                ? `${splitPacks.length} حزمة حسب القسم والمستوى • تُحمّل عند الضغط فقط`
                : 'فهرس الحزم المتاحة للتنزيل عند الطلب'}
            </div>
          </div>
          <button type="button" id="btnRefreshNewCardsCatalog" onclick="checkUpdatesAndPacks(false)" ${updatesState.checking || isBulkActive ? 'disabled' : ''} class="py-2 px-3 rounded-xl bg-slate-100 dark:bg-[#1c2840] border border-slate-200 dark:border-[#24324a] text-[11px] font-extrabold shrink-0 active:scale-95 transition ${isBulkActive ? 'opacity-60' : ''}">
            ${updatesState.checking ? '⏳ فحص...' : '🔍 تحديث الفهرس'}
          </button>
        </div>
        ${bulkActionHtml}
        ${updatesState.offlineNotice ? `<div class="text-[11px] font-bold text-amber-600 dark:text-amber-400">${escapeHtml(updatesState.offlineNotice)}</div>` : ''}
        ${updatesState.errorNotice ? `<div class="text-[11px] font-bold text-rose-500">${escapeHtml(updatesState.errorNotice)}</div>` : ''}
      </section>

      <div id="newCardsCefrBar" class="grid grid-cols-3 gap-1.5" role="group" aria-label="تصفية حسب المستوى">
        <button type="button" data-cefr="ALL" onclick="toggleCefrLevelFilter('ALL')" ${isBulkActive ? 'disabled' : ''} aria-pressed="${!cefrActive ? 'true' : 'false'}" class="min-h-[40px] py-2 px-2 rounded-xl text-xs font-extrabold transition flex items-center justify-center ${isBulkActive ? 'opacity-60' : ''} ${!cefrActive ? 'bg-teal-500 text-slate-950' : 'bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-slate-700 dark:text-slate-200'}">الكل</button>
        ${cefrLevelsList.map(lv => {
          const isAct = activeLevels.includes(lv);
          const arDesc = cefrArLabels[lv] || '';
          return `<button type="button" data-cefr="${lv}" onclick="toggleCefrLevelFilter('${lv}')" ${isBulkActive ? 'disabled' : ''} aria-pressed="${isAct ? 'true' : 'false'}" class="min-h-[40px] py-2 px-1.5 rounded-xl text-[11px] font-extrabold transition flex items-center justify-center gap-1 whitespace-nowrap ${isBulkActive ? 'opacity-60' : ''} ${isAct ? 'bg-teal-500 text-slate-950' : 'bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-slate-700 dark:text-slate-200'}"><span dir="ltr" class="en-text">${lv}</span>${arDesc ? `<span class="opacity-90">${arDesc}</span>` : ''}</button>`;
        }).join('')}
      </div>

      ${cefrActive ? renderCefrFilterStatusBarHtml(info.pendingItems, info.pendingItemsAll, 'بطاقات جديدة') : ''}

      ${useSplit ? `
        <div class="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          ${filterChips.map(c => {
            const active = newCardsSectionFilter === c.key;
            return `<button type="button" onclick="setNewCardsSectionFilter('${c.key}')" ${isBulkActive ? 'disabled' : ''} class="new-cards-cat-chip px-3.5 py-2 rounded-xl text-xs font-extrabold shrink-0 transition ${isBulkActive ? 'opacity-60' : ''} ${active ? 'bg-teal-500 text-slate-950' : 'bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-slate-600 dark:text-slate-300'}">${c.label}</button>`;
          }).join('')}
        </div>
      ` : ''}

      ${listHtml}
    </div>
  `;
}
