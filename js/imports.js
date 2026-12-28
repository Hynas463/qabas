/*************************************************************************
 * 13. ARCHIVE, SEQUENTIAL BATCH TTS GENERATOR & AI MODAL
 *************************************************************************/
function getBatchCandidates(scope) {
  const secs = scope === 'all' ? ['sentences', 'words', 'tenses'] : [scope];
  const arr = [];
  secs.forEach(s => {
    (items[s] || []).forEach(it => {
      if (it.en) arr.push({ cardId: it.id, text: it.en, sec: s });
    });
  });
  return arr;
}

let archiveTopicsOpen = false;

function getCustomTopicsMap() {
  if (!settings || typeof settings !== 'object') return {};
  if (!settings.customTopics || typeof settings.customTopics !== 'object' || Array.isArray(settings.customTopics)) {
    settings.customTopics = {};
  }
  return settings.customTopics;
}

function getSectionTopics(sec) {
  const map = new Map();
  const addTopic = (raw) => {
    const t = String(raw ?? '').trim();
    if (!t) return;
    const key = t.toLowerCase();
    if (!map.has(key)) map.set(key, t);
  };
  addTopic('عام');
  (items[sec] || []).forEach(it => addTopic(it && it.topic));
  const ct = getCustomTopicsMap();
  (Array.isArray(ct[sec]) ? ct[sec] : []).forEach(addTopic);
  return Array.from(map.values());
}

function getSectionTopicCounts(sec) {
  const counts = new Map();
  (items[sec] || []).forEach(it => {
    const t = String(it?.topic || 'عام').trim() || 'عام';
    const key = t.toLowerCase();
    counts.set(key, (counts.get(key) || 0) + 1);
  });
  return counts;
}

function addCustomTopicToSection(sec, rawName) {
  if (!SECTION_META[sec]) return '';
  const name = String(rawName ?? '').trim().slice(0, 60);
  if (!name) return '';
  const ct = getCustomTopicsMap();
  if (!Array.isArray(ct[sec])) ct[sec] = [];
  const existing = getSectionTopics(sec).find(t => t.toLowerCase() === name.toLowerCase());
  if (existing) return existing;
  ct[sec].push(name);
  if (typeof persistSettings === 'function') persistSettings();
  return name;
}

function handleAddArchiveTopic() {
  const inp = document.getElementById('archiveNewTopicInput');
  const raw = (inp?.value || '').trim();
  if (!raw) {
    showToast('اكتب اسم التصنيف الجديد أولاً.');
    if (inp) inp.focus();
    return;
  }
  const existing = getSectionTopics(archiveSection).find(t => t.toLowerCase() === raw.toLowerCase());
  if (existing) {
    showToast('هذا التصنيف موجود بالفعل في القسم.');
    return;
  }
  addCustomTopicToSection(archiveSection, raw);
  archiveTopicsOpen = true;
  if (inp) inp.value = '';
  render();
  showToast(`تمت إضافة التصنيف «${raw.slice(0, 60)}» ✓`);
}

function openRenameTopicModalFromBtn(el) {
  if (!el) return;
  const sec = el.getAttribute('data-sec') || archiveSection;
  const topic = el.getAttribute('data-topic') || '';
  if (!topic) return;
  openRenameTopicModal(sec, topic);
}

function openRenameTopicModal(sec, oldTopic) {
  const box = document.getElementById('modalBox');
  const overlay = document.getElementById('modalOverlay');
  if (!box || !overlay) return;
  box.innerHTML = `
    <div id="renameTopicModal" class="space-y-4">
      <div class="flex items-center justify-between gap-2">
        <h3 class="font-extrabold text-sm sm:text-base">✎ إعادة تسمية التصنيف</h3>
        <button type="button" onclick="closeModal()" class="w-8 h-8 rounded-lg bg-slate-100 dark:bg-[#1c2840] font-bold text-xs">✕</button>
      </div>
      <div class="space-y-1.5">
        <div class="text-[11px] font-bold text-slate-500 dark:text-[#94a3b8]">الاسم الحالي: <span class="text-slate-800 dark:text-slate-100">${escapeHtml(oldTopic)}</span></div>
        <input id="renameTopicInput" type="text" maxlength="60" value="${escapeAttr(oldTopic)}" placeholder="الاسم الجديد للتصنيف..." class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a] text-sm font-bold focus:outline-none focus:border-teal-400" />
      </div>
      <div class="grid grid-cols-2 gap-2 text-xs font-extrabold">
        <button type="button" id="btnConfirmRenameTopic" data-sec="${escapeAttr(sec)}" data-old-topic="${escapeAttr(oldTopic)}" onclick="confirmRenameTopicFromBtn(this)" class="py-3 rounded-xl bg-teal-500 text-slate-950">حفظ</button>
        <button type="button" onclick="closeModal()" class="py-3 rounded-xl bg-slate-200 dark:bg-[#1c2840]">إلغاء</button>
      </div>
    </div>
  `;
  overlay.classList.remove('hidden');
  if (typeof pushNavHistoryStep === 'function') pushNavHistoryStep();
  const inp = document.getElementById('renameTopicInput');
  if (inp) {
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        const btn = document.getElementById('btnConfirmRenameTopic');
        if (btn) confirmRenameTopicFromBtn(btn);
      }
    });
    try { inp.focus(); inp.select(); } catch {}
  }
}

function confirmRenameTopicFromBtn(el) {
  if (!el) return;
  const sec = el.getAttribute('data-sec') || archiveSection;
  const oldTopic = el.getAttribute('data-old-topic') || '';
  const inp = document.getElementById('renameTopicInput');
  const newTopic = (inp?.value || '').trim().slice(0, 60);
  if (!newTopic) {
    showToast('اكتب اسماً صالحاً للتصنيف.');
    if (inp) inp.focus();
    return;
  }
  const oldKey = oldTopic.toLowerCase();
  const newKey = newTopic.toLowerCase();
  if (oldKey === newKey && oldTopic === newTopic) {
    closeModal();
    return;
  }
  const conflict = getSectionTopics(sec).some(t => t.toLowerCase() === newKey && t.toLowerCase() !== oldKey);
  if (conflict) {
    showToast('يوجد تصنيف آخر بهذا الاسم في نفس القسم.');
    return;
  }

  let itemsChanged = false;
  const nowTs = Date.now();
  (items[sec] || []).forEach(it => {
    const cur = String(it?.topic || 'عام').trim() || 'عام';
    if (cur.toLowerCase() === oldKey) {
      it.topic = newTopic;
      it.updatedAt = nowTs;
      itemsChanged = true;
    }
  });

  const ct = getCustomTopicsMap();
  if (!Array.isArray(ct[sec])) ct[sec] = [];
  const idx = ct[sec].findIndex(t => String(t).trim().toLowerCase() === oldKey);
  if (idx >= 0) ct[sec][idx] = newTopic;
  else if (newKey !== 'عام') ct[sec].push(newTopic);
  if (typeof persistSettings === 'function') persistSettings();
  if (itemsChanged && typeof persistItems === 'function') persistItems();

  if (Array.isArray(customSessions) && customSessions.length) {
    let csChanged = false;
    customSessions.forEach(s => {
      if (!Array.isArray(s?.topics)) return;
      s.topics.forEach(tObj => {
        if (tObj && tObj.sec === sec && String(tObj.topic || '').trim().toLowerCase() === oldKey) {
          tObj.topic = newTopic;
          csChanged = true;
        }
      });
    });
    if (csChanged && typeof persistCustomSessions === 'function') persistCustomSessions();
  }

  archiveTopicsOpen = true;
  closeModal();
  render();
  showToast(`تمت إعادة التسمية إلى «${newTopic}» ✓`);
}

function deleteTopicFromBtn(el) {
  if (!el) return;
  const sec = el.getAttribute('data-sec') || archiveSection;
  const topic = el.getAttribute('data-topic') || '';
  if (!topic) return;
  const key = topic.toLowerCase();
  if (key === 'عام') {
    showToast('لا يمكن حذف التصنيف الافتراضي «عام».');
    return;
  }
  const count = (items[sec] || []).filter(it => (String(it?.topic || 'عام').trim() || 'عام').toLowerCase() === key).length;
  if (count === 0) {
    executeDeleteTopic(sec, topic);
    return;
  }
  const box = document.getElementById('modalBox');
  const overlay = document.getElementById('modalOverlay');
  if (!box || !overlay) return;
  box.innerHTML = `
    <div id="deleteTopicModal" class="space-y-4">
      <div class="flex items-center justify-between gap-2">
        <h3 class="font-extrabold text-sm sm:text-base text-rose-500">حذف التصنيف</h3>
        <button type="button" onclick="closeModal()" class="w-8 h-8 rounded-lg bg-slate-100 dark:bg-[#1c2840] font-bold text-xs">✕</button>
      </div>
      <div class="text-xs font-bold text-slate-600 dark:text-slate-300 leading-relaxed">
        سيتم حذف التصنيف «${escapeHtml(topic)}» ونقل <span class="text-teal-500">${count}</span> عنصر إلى «عام».
      </div>
      <div class="grid grid-cols-2 gap-2 text-xs font-extrabold">
        <button type="button" data-sec="${escapeAttr(sec)}" data-topic="${escapeAttr(topic)}" onclick="confirmDeleteTopicFromBtn(this)" class="py-3 rounded-xl bg-rose-500 text-white">حذف ونقل</button>
        <button type="button" onclick="closeModal()" class="py-3 rounded-xl bg-slate-200 dark:bg-[#1c2840]">إلغاء</button>
      </div>
    </div>
  `;
  overlay.classList.remove('hidden');
  if (typeof pushNavHistoryStep === 'function') pushNavHistoryStep();
}

function confirmDeleteTopicFromBtn(el) {
  if (!el) return;
  const sec = el.getAttribute('data-sec') || archiveSection;
  const topic = el.getAttribute('data-topic') || '';
  closeModal();
  executeDeleteTopic(sec, topic);
}

function executeDeleteTopic(sec, topic) {
  const key = String(topic || '').trim().toLowerCase();
  if (!key || key === 'عام') return;
  let moved = 0;
  const nowTs = Date.now();
  (items[sec] || []).forEach(it => {
    const cur = String(it?.topic || 'عام').trim() || 'عام';
    if (cur.toLowerCase() === key) {
      it.topic = 'عام';
      it.updatedAt = nowTs;
      moved++;
    }
  });
  const ct = getCustomTopicsMap();
  if (Array.isArray(ct[sec])) {
    ct[sec] = ct[sec].filter(t => String(t).trim().toLowerCase() !== key);
    if (typeof persistSettings === 'function') persistSettings();
  }
  if (moved > 0 && typeof persistItems === 'function') persistItems();
  archiveTopicsOpen = true;
  render();
  showToast(moved > 0 ? `حُذف التصنيف ونُقل ${moved} عنصر إلى «عام» ✓` : 'تم حذف التصنيف ✓');
}

function renderArchiveContentListHtml() {
  const baseList = items[archiveSection] || [];
  const aq = archiveSearchQuery.trim().toLowerCase();
  const filteredList = aq
    ? baseList.filter(it =>
        String(it.en || it.title || '').toLowerCase().includes(aq) ||
        String(it.msa || it.arabicTitle || '').toLowerCase().includes(aq) ||
        String(it.topic || '').toLowerCase().includes(aq)
      )
    : baseList;
  const visible = filteredList.slice(0, archiveRenderLimit);
  const remaining = Math.max(0, filteredList.length - visible.length);

  return `
    ${visible.map(it => {
      const enTxt = it.en || it.title || '';
      const cached = archiveSection !== 'dialogues' && isCardCached(it.id, enTxt, settings.dialect);
      return `
        <div class="cv-row p-3 rounded-xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            ${archiveSection !== 'dialogues' ? `<span data-cache-dot-id="${escapeAttr(it.id)}" data-cache-dot-text="${escapeAttr(enTxt)}" class="inline-block w-2 h-2 rounded-full shrink-0 ${cached?'bg-teal-400':'bg-slate-400/40 dark:bg-slate-600'}"></span>` : ''}
            <div class="min-w-0">
              <div class="en-text text-sm font-bold truncate">${escapeHtml(enTxt)}</div>
              <div class="text-xs text-slate-500 truncate">${escapeHtml(it.msa || it.arabicTitle || '')}</div>
            </div>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            ${archiveSection !== 'dialogues' ? `<button type="button" data-regen-id="${escapeAttr(it.id)}" data-tts-text="${escapeAttr(enTxt)}" onclick="regenerateFromBtn(this)" class="archive-action-btn px-2.5 py-2 rounded-lg bg-slate-100 dark:bg-[#1c2840] text-xs font-bold text-teal-400" title="تحديث الصوت عبر الخادم المحلي">↻</button>` : ''}
            ${archiveSection !== 'dialogues' ? `<button type="button" data-sec="${escapeAttr(archiveSection)}" data-id="${escapeAttr(it.id)}" onclick="openItemModalFromBtn(this)" class="archive-action-btn px-3 py-2 rounded-lg bg-slate-100 dark:bg-[#1c2840] text-xs font-bold">تعديل</button>` : ''}
            <button type="button" data-sec="${escapeAttr(archiveSection)}" data-id="${escapeAttr(it.id)}" onclick="deleteItemFromBtn(this)" class="archive-action-btn px-3 py-2 rounded-lg bg-rose-500/10 text-rose-500 text-xs font-bold">حذف</button>
          </div>
        </div>
      `;
    }).join('') || `<div class="p-6 text-center text-xs text-slate-400 font-bold">${aq ? 'لا توجد نتائج مطابقة.' : 'لا توجد بطاقات في هذا القسم بعد.'}</div>`}
    ${remaining > 0 ? `<button type="button" onclick="archiveRenderLimit+=${PAGE_SIZE}; updateArchiveListOnly()" class="w-full min-h-[44px] py-2.5 rounded-xl bg-white dark:bg-[#131c2e] border border-teal-500/35 text-teal-600 dark:text-teal-400 text-xs font-extrabold">تحميل المزيد (متبقي ${remaining})</button>` : ''}
  `;
}

function onArchiveSearchInput(val) {
  archiveSearchQuery = String(val ?? '');
  archiveRenderLimit = PAGE_SIZE;
  const clearBtn = document.getElementById('btnClearArchiveSearch');
  if (clearBtn) clearBtn.classList.toggle('hidden', !archiveSearchQuery.length);
  updateArchiveListOnly();
}

function clearArchiveSearch() {
  archiveSearchQuery = '';
  archiveRenderLimit = PAGE_SIZE;
  const input = document.getElementById('archiveSearchInput');
  if (input) {
    input.value = '';
    try { input.focus(); } catch {}
  }
  const clearBtn = document.getElementById('btnClearArchiveSearch');
  if (clearBtn) clearBtn.classList.add('hidden');
  updateArchiveListOnly();
}

function updateArchiveListOnly() {
  const container = document.getElementById('archiveListContainer');
  if (!container) { render(); return; }
  container.innerHTML = renderArchiveContentListHtml();
  if (typeof updateCacheDotsOnly === 'function') updateCacheDotsOnly();
}

function renderArchiveTopicsManagerHtml() {
  const topics = getSectionTopics(archiveSection);
  const counts = getSectionTopicCounts(archiveSection);
  return `
    <details id="archiveTopicsManager" ${archiveTopicsOpen ? 'open' : ''} ontoggle="archiveTopicsOpen=this.open" class="rounded-xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] overflow-hidden">
      <summary class="px-3.5 py-2.5 flex items-center justify-between gap-2 cursor-pointer text-xs font-extrabold">
        <span>🏷️ إدارة التصنيفات (${topics.length})</span>
        <span class="text-[11px] font-bold text-slate-400">${escapeHtml(SECTION_META[archiveSection]?.label || '')}</span>
      </summary>
      <div class="px-3.5 pb-3 pt-2 border-t border-slate-100 dark:border-[#24324a] space-y-2.5">
        <div class="flex gap-2">
          <input id="archiveNewTopicInput" type="text" maxlength="60" onkeydown="if(event.key==='Enter'){event.preventDefault();handleAddArchiveTopic();}" placeholder="اسم تصنيف جديد..." class="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a] text-xs font-bold focus:outline-none focus:border-teal-400" />
          <button type="button" onclick="handleAddArchiveTopic()" class="px-3.5 py-2 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold shrink-0">+ إضافة</button>
        </div>
        <div class="space-y-1.5 max-h-56 overflow-y-auto">
          ${topics.map(t => {
            const cnt = counts.get(t.toLowerCase()) || 0;
            const isDefault = t.toLowerCase() === 'عام';
            return `
              <div class="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200/70 dark:border-[#24324a]">
                <div class="flex items-center gap-1.5 min-w-0">
                  <span class="text-xs font-bold truncate">${escapeHtml(t)}</span>
                  <span class="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-200/80 dark:bg-[#1c2840] text-slate-500 dark:text-[#94a3b8] shrink-0">${cnt}</span>
                </div>
                <div class="flex items-center gap-1 shrink-0">
                  <button type="button" data-sec="${escapeAttr(archiveSection)}" data-topic="${escapeAttr(t)}" onclick="shareOrExportSectionJsonFromBtn(this)" class="archive-action-btn px-2.5 py-1.5 rounded-lg bg-teal-500/15 text-teal-600 dark:text-teal-400 text-[11px] font-bold" title="مشاركة / تصدير القسم">📤</button>
                  <button type="button" data-sec="${escapeAttr(archiveSection)}" data-topic="${escapeAttr(t)}" onclick="openRenameTopicModalFromBtn(this)" class="archive-action-btn px-2.5 py-1.5 rounded-lg bg-slate-200/70 dark:bg-[#1c2840] text-[11px] font-bold">تعديل</button>
                  ${!isDefault ? `<button type="button" data-sec="${escapeAttr(archiveSection)}" data-topic="${escapeAttr(t)}" onclick="deleteTopicFromBtn(this)" class="archive-action-btn px-2.5 py-1.5 rounded-lg bg-rose-500/10 text-rose-500 text-[11px] font-bold">حذف</button>` : ''}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    </details>
  `;
}

function renderArchive() {
  if (!SECTION_META[archiveSection]) archiveSection = 'sentences';
  if (archiveTab === 'audio') archiveTab = 'content';

  let tabBody = '';
  if (archiveTab === 'content') {
    tabBody = `
      <div class="space-y-3">
        <div class="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
          ${Object.entries(SECTION_META).map(([k, m]) => `
            <button type="button" onclick="archiveSection='${k}'; archiveRenderLimit=PAGE_SIZE; render()" class="shrink-0 px-3.5 py-2 rounded-xl text-xs font-extrabold border ${archiveSection===k?'bg-teal-500 text-slate-950 border-teal-500':'bg-white dark:bg-[#131c2e] border-slate-200 dark:border-[#24324a]'}">${m.icon} ${m.label}</button>
          `).join('')}
        </div>

        <div id="archiveSearchBar" class="flex items-center gap-2">
          <div class="relative flex-1 min-w-0">
            <input id="archiveSearchInput" type="text" value="${escapeAttr(archiveSearchQuery)}" oninput="onArchiveSearchInput(this.value)" placeholder="ابحث داخل القسم..." class="w-full pl-9 pr-3 py-2.5 rounded-xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-xs font-bold focus:outline-none focus:border-teal-400" />
            <button type="button" id="btnClearArchiveSearch" onclick="clearArchiveSearch()" aria-label="مسح البحث" title="مسح البحث" class="${archiveSearchQuery ? '' : 'hidden'} absolute left-1.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg bg-slate-100 dark:bg-[#1c2840] text-slate-500 dark:text-slate-300 text-xs font-extrabold inline-flex items-center justify-center">✕</button>
          </div>
          <button type="button" data-sec="${escapeAttr(archiveSection)}" onclick="openItemModalFromBtn(this)" class="px-4 py-2.5 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold shrink-0">+ إضافة عنصر</button>
        </div>

        <div class="flex items-center justify-between gap-2 px-1">
          <span class="text-[11px] font-bold text-slate-500 dark:text-[#94a3b8]">بطاقات ${escapeHtml(SECTION_META[archiveSection]?.label || '')} (${(items[archiveSection] || []).length})</span>
          <button type="button" id="btnShareExportSection" data-sec="${escapeAttr(archiveSection)}" onclick="shareOrExportSectionJsonFromBtn(this)" class="px-3 py-1.5 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 border border-teal-500/30 text-[11px] font-extrabold shrink-0">📤 مشاركة / تصدير القسم</button>
        </div>

        ${renderArchiveTopicsManagerHtml()}

        <div id="archiveListContainer" class="space-y-2">
          ${renderArchiveContentListHtml()}
        </div>
      </div>
    `;
  } else if (archiveTab === 'import') {
    tabBody = `
      <div class="space-y-3">
        <div class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-3">
          <div class="font-extrabold text-sm">📤 استيراد محتوى نصي (بدون API)</div>
          <div class="text-[11px] text-slate-500 dark:text-[#94a3b8]">اختر القسم المستهدف ثم ارفع ملف JSON أو CSV أو TXT.</div>
          <div id="archiveDefaultSectionHint" class="text-[11px] font-bold text-slate-600 dark:text-slate-300">القسم الافتراضي (يُتجاهل تلقائياً إذا كان ملف JSON يحدد القسم لكل عنصر)</div>
          <select onchange="archiveSection=this.value; render()" class="w-full px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-[#1c2840] border border-slate-200 dark:border-[#24324a] text-xs font-bold">
            ${Object.entries(SECTION_META).filter(([k]) => k !== 'dialogues').map(([k, m]) => `
              <option value="${k}" ${archiveSection===k?'selected':''}>${m.icon} ${m.label}</option>
            `).join('')}
          </select>
          <div class="grid grid-cols-2 gap-2">
            <label class="py-2.5 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold text-center cursor-pointer">📤 رفع JSON / CSV / TXT<input type="file" accept=".json,.csv,.txt" onchange="handleImportFile(event,'${archiveSection === 'dialogues' ? 'sentences' : archiveSection}')" class="hidden" /></label>
            <button onclick="downloadSampleJson()" class="py-2.5 rounded-xl bg-slate-200 dark:bg-[#1c2840] text-xs font-bold">📥 نموذج JSON جاهز</button>
          </div>
          <div class="text-[11px] text-slate-500 dark:text-[#94a3b8] font-semibold">على أندرويد: لاستيراد ملف JSON اضغط مشاركة (Share) ← قبس (وليس «فتح باستخدام»).</div>
          ${lastImportReport ? `
            <div class="p-3 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-teal-500/30 text-xs font-bold space-y-1">
              <div class="text-teal-600 dark:text-teal-400">نتيجة الاستيراد (${escapeHtml(lastImportReport.fileName)}):</div>
              <div>أُضيف: <span class="text-emerald-500 font-extrabold">${lastImportReport.added}</span>${lastImportReport.updated ? ` • حُدِّث/دُمج: <span class="text-teal-500 font-extrabold">${lastImportReport.updated}</span>` : ''} • تخطّي بسبب التكرار: <span class="text-amber-500 font-extrabold">${lastImportReport.skipped}</span></div>
            </div>
          ` : ''}
        </div>

        <div class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-2.5">
          <div class="flex items-center justify-between">
            <span class="text-xs font-extrabold">🎧 ملفات صوت المحادثات (${audioList.length})</span>
            <label class="px-3 py-1.5 rounded-lg bg-teal-500/15 text-teal-600 dark:text-teal-400 text-[11px] font-extrabold cursor-pointer">+ رفع MP3/WAV/M4A<input type="file" accept="audio/*" onchange="handleUploadAudioFile(event)" class="hidden" /></label>
          </div>
          ${audioList.map(a => `
            <div class="flex items-center justify-between gap-2 text-xs p-2 rounded-xl bg-slate-50 dark:bg-[#1c2840]">
              <span class="truncate font-bold">${escapeHtml(a.name)} (${formatBytes(a.size)})</span>
              <div class="flex gap-1 shrink-0">
                <button type="button" data-audio-id="${escapeAttr(a.id)}" data-audio-title="${escapeAttr(a.name)}" onclick="playAudioFromBtn(this)" class="px-2 py-1 rounded bg-teal-500/15 text-teal-500 font-bold">▶</button>
                <button type="button" data-audio-id="${escapeAttr(a.id)}" onclick="deleteAudioFromBtn(this)" class="px-2 py-1 rounded bg-rose-500/10 text-rose-500 font-bold">حذف</button>
              </div>
            </div>
          `).join('') || `<div class="text-[11px] text-slate-400">لا توجد ملفات صوت مرفوعة بعد.</div>`}
        </div>
      </div>
    `;
  }

  return `
    <div class="space-y-4 animate-fade">
      <div class="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-200/70 dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-xs font-extrabold">
        <button onclick="archiveTab='content'; render()" class="py-2 rounded-xl transition ${archiveTab==='content'?'bg-white dark:bg-[#1c2840] text-teal-600 dark:text-teal-400 shadow-sm':'text-slate-500 dark:text-[#94a3b8]'}">📚 المحتوى</button>
        <button onclick="archiveTab='import'; render()" class="py-2 rounded-xl transition ${archiveTab==='import'?'bg-white dark:bg-[#1c2840] text-teal-600 dark:text-teal-400 shadow-sm':'text-slate-500 dark:text-[#94a3b8]'}">📤 الاستيراد</button>
      </div>
      ${tabBody}
      ${typeof renderSelectiveArchiveDeleteCardHtml === 'function' ? renderSelectiveArchiveDeleteCardHtml() : ''}
    </div>
  `;
}

async function startBatchTts() {
  if (!apiKey) { showToast('أضف مفتاح Gemini API في الإعدادات أولاً.'); return; }
  const cands = getBatchCandidates(batchState.scope);
  batchState.running = true;
  batchState.paused = false;
  batchState.cancelRequested = false;
  batchState.total = cands.length;
  batchState.done = 0; batchState.skipped = 0; batchState.failed = 0;
  batchState.logs = [`بدء التجهيز (${cands.length} عنصر)...`];
  render();

  for (const c of cands) {
    if (batchState.cancelRequested) { batchState.logs.push('تم الإلغاء.'); break; }
    while (batchState.paused && !batchState.cancelRequested) {
      await new Promise(r => setTimeout(r, 300));
    }
    if (isCardCached(c.cardId, c.text, settings.dialect)) {
      batchState.skipped += 1;
      continue;
    }
    const res = await fetchGeminiTtsBlob(c.text, settings.dialect);
    if (res.ok && res.blob) {
      await idbPutTtsCache({ key: buildTtsCacheKey(c.cardId, settings.dialect, c.text), cardId: c.cardId, accent: settings.dialect, text: c.text, blob: res.blob, size: res.blob.size, createdAt: new Date().toISOString() });
      batchState.done += 1;
      batchState.logs.push(`✓ ${c.text.slice(0, 28)}`);
    } else {
      batchState.failed += 1;
      batchState.logs.push(`✕ ${c.text.slice(0, 20)} (${res.status || 'ERR'})`);
    }
    render();
    await new Promise(r => setTimeout(r, 1200));
  }
  batchState.running = false;
  batchState.logs.push(`اكتمل: ${batchState.done} جديد، ${batchState.skipped} موجود مسبقاً، ${batchState.failed} فشل.`);
  render();
  showToast('انتهت عملية تجهيز الصوتيات ✓');
}

/*************************************************************************
 * 13a. OFFLINE MP3 PACK (edge-tts on laptop → import → IndexedDB ttsCache)
 *************************************************************************/
const EDGE_TTS_SCRIPT = String.raw`#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
قبس — توليد ملفات MP3 دفعة واحدة بصوت en-GB / en-US عبر edge-tts

الاستخدام:
  1) pip install edge-tts
  2) في قبس: الأرشيف والاستيراد ← «تصدير قائمة النطق» لتحصل على qabas_tts_manifest.json
  3) python qabas_edge_tts.py qabas_tts_manifest.json
 اختياري:  --accent en-GB   |  --rate=-10%   |  --out qabas_mp3  |  --concurrency 3
  4) في قبس: الأرشيف والاستيراد ← «استيراد ملفات MP3» ثم حدّد كل ملفات المجلد qabas_mp3

اسم كل ملف = مفتاح IndexedDB نفسه:  cardId__accent__textHash.mp3
لذلك يرتبط تلقائياً بالبطاقة الصحيحة دون أي إعداد.
"""
import argparse
import asyncio
import json
import os
import sys

try:
import edge_tts
except ImportError:
sys.exit("edge-tts غير مثبّت. نفّذ:  pip install edge-tts")

DEFAULT_VOICES = {
"en-GB": "en-GB-SoniaNeural",   # بدائل: en-GB-RyanNeural , en-GB-LibbyNeural
"en-US": "en-US-AriaNeural",    # بدائل: en-US-GuyNeural , en-US-JennyNeural
}


async def generate(sem, row, voice, out_dir, rate, stats):
path = os.path.join(out_dir, row["key"] + ".mp3")
if os.path.exists(path) and os.path.getsize(path) > 0:
    stats["skipped"] += 1
    return
async with sem:
    for attempt in range(3):
        try:
            communicate = edge_tts.Communicate(row["text"], voice, rate=rate)
            await communicate.save(path)
            stats["ok"] += 1
            print("OK  ", row["key"])
            return
        except Exception as exc:  # noqa: BLE001
            if os.path.exists(path):
                os.remove(path)
            if attempt == 2:
                stats["failed"] += 1
                print("ERR ", row["key"], exc)
            else:
                await asyncio.sleep(1.5 * (attempt + 1))


async def main():
ap = argparse.ArgumentParser(description="Qabas edge-tts batch generator")
ap.add_argument("manifest", help="qabas_tts_manifest.json")
ap.add_argument("--accent", choices=["en-GB", "en-US"], help="ولّد لهجة واحدة فقط")
ap.add_argument("--voice-gb", default=DEFAULT_VOICES["en-GB"])
ap.add_argument("--voice-us", default=DEFAULT_VOICES["en-US"])
ap.add_argument("--rate", default="+0%", help='مثال: --rate=-10%% لنطق أبطأ')
ap.add_argument("--out", default="qabas_mp3")
ap.add_argument("--concurrency", type=int, default=3)
args = ap.parse_args()

with open(args.manifest, "r", encoding="utf-8") as fh:
    data = json.load(fh)
rows = data["items"] if isinstance(data, dict) else data
if args.accent:
    rows = [r for r in rows if r["accent"] == args.accent]

os.makedirs(args.out, exist_ok=True)
voices = {"en-GB": args.voice_gb, "en-US": args.voice_us}
stats = {"ok": 0, "skipped": 0, "failed": 0}
sem = asyncio.Semaphore(max(1, args.concurrency))

print(f"عدد المقاطع المطلوبة: {len(rows)}")
await asyncio.gather(*[
    generate(sem, r, voices[r["accent"]], args.out, args.rate, stats) for r in rows
])
print(f"انتهى: {stats['ok']} جديد، {stats['skipped']} موجود، {stats['failed']} فشل")
print(f"الملفات في: {os.path.abspath(args.out)}")


if __name__ == "__main__":
asyncio.run(main())`;

function getAllTtsTargets(filterOpts = null) {
  const arr = [];
  const wantSec = filterOpts && typeof filterOpts.section === 'string' ? filterOpts.section.trim() : '';
  const wantLvl = filterOpts && typeof filterOpts.level === 'string' ? filterOpts.level.trim().toUpperCase() : '';
  const matchesLvl = (it) => {
    if (!wantLvl) return true;
    const lv = (typeof getCardCefrLevel === 'function')
      ? getCardCefrLevel(it)
      : String(it?.level || '').trim().toUpperCase();
    return lv === wantLvl;
  };
  ['sentences', 'words', 'tenses'].forEach(sec => {
    if (wantSec && wantSec !== sec) return;
    (items[sec] || []).forEach(it => {
      if (!matchesLvl(it)) return;
      if (it.en) arr.push({ cardId: it.id, text: it.en });
      if (Array.isArray(it.examples)) {
        it.examples.forEach((ex, exIdx) => { if (ex) arr.push({ cardId: `${it.id}_ex${exIdx}`, text: ex }); });
      }
    });
  });
  if (!wantSec || wantSec === 'dialogues') {
    (items.dialogues || []).forEach(d => {
      if (!matchesLvl(d)) return;
      (d.lines || []).forEach((l, idx) => { if (l.en) arr.push({ cardId: `${d.id}_L${idx}`, text: l.en }); });
    });
  }
  return arr;
}

function downloadTextFile(name, text, mime) {
  const blob = new Blob([text], { type: mime || 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportTtsManifest() {
  const rows = [];
  getAllTtsTargets().forEach(t => {
    ['en-GB', 'en-US'].forEach(accent => {
      const key = buildTtsCacheKey(t.cardId, accent, t.text);
      if (ttsCachedKeys.has(key)) return; // الناقص فقط
      rows.push({ key, cardId: t.cardId, accent, text: String(t.text).trim() });
    });
  });
  if (!rows.length) { showToast('كل المقاطع موجودة محلياً — لا يوجد ناقص ✓'); return; }
  downloadTextFile('qabas_tts_manifest.json', JSON.stringify({ app: APP_NAME, createdAt: new Date().toISOString(), items: rows }, null, 2), 'application/json');
  showToast(`تم تصدير ${rows.length} مقطع مطلوب (الناقص فقط) ✓`);
}

function downloadEdgeTtsScript() {
  downloadTextFile('qabas_edge_tts.py', EDGE_TTS_SCRIPT, 'text/x-python');
  showToast('تم تنزيل سكربت Python ✓');
}

function idbPutTtsBatch(records) {
  return new Promise((resolve) => {
    if (!db || !records.length) return resolve(0);
    try {
      const tx = db.transaction(IDB_TTS_STORE, 'readwrite');
      const st = tx.objectStore(IDB_TTS_STORE);
      records.forEach(r => st.put(r));
      tx.oncomplete = () => resolve(records.length);
      const fail = () => {
        const err = tx.error;
        if (err && (err.name === 'QuotaExceededError' || err.code === 22)) {
          showToast('مساحة التخزين ممتلئة — احذف بعض الصوتيات أو كاش النطق من شاشة التخزين', 4500);
        }
        resolve(0);
      };
      tx.onerror = fail;
      tx.onabort = fail;
    } catch { resolve(0); }
  });
}

async function handleImportTtsPack(event) {
  const files = Array.from(event.target.files || []);
  event.target.value = '';
  if (!files.length) return;
  if (!db) { showToast('IndexedDB غير متاح في هذا المتصفح'); return; }

  const keyMap = new Map();
  getAllTtsTargets().forEach(t => {
    ['en-US', 'en-GB'].forEach(accent => {
      keyMap.set(buildTtsCacheKey(t.cardId, accent, t.text), { cardId: t.cardId, accent, text: String(t.text).trim() });
    });
  });

  const box = document.getElementById('ttsImportStatus');
  const setStatus = (msg) => { if (box) { box.classList.remove('hidden'); box.textContent = msg; } };
  let ok = 0, unmatched = 0, failed = 0;
  const sampleUnmatched = [];
  const CHUNK = 40;

  for (let i = 0; i < files.length; i += CHUNK) {
    const records = [];
    files.slice(i, i + CHUNK).forEach(f => {
      const base = f.name.replace(/\.[^.]+$/, '');
      const meta = keyMap.get(base);
      if (!meta) { unmatched++; if (sampleUnmatched.length < 3) sampleUnmatched.push(f.name); return; }
      records.push({
        key: base, cardId: meta.cardId, accent: meta.accent, text: meta.text,
        blob: new Blob([f], { type: f.type || 'audio/mpeg' }),
        size: f.size, createdAt: new Date().toISOString(), source: 'import'
      });
    });
    const saved = await idbPutTtsBatch(records);
    ok += saved;
    failed += (records.length - saved);
    setStatus(`جارٍ الاستيراد… ${Math.min(i + CHUNK, files.length)} / ${files.length}`);
    await new Promise(r => setTimeout(r, 0));
  }

  refreshTtsCacheIndex();
  checkStorageStatus(false);
  let msg = `اكتمل الاستيراد: ${ok} مرتبط بالبطاقات`;
  if (unmatched) msg += ` • ${unmatched} لا يطابق أي بطاقة حالية (نص مُعدَّل أو اسم مختلف)`;
  if (failed) msg += ` • ${failed} فشل الحفظ`;
  if (sampleUnmatched.length) msg += ` — مثال: ${sampleUnmatched.join('، ')}`;
  setStatus(msg);
  showToast(ok ? `تم ربط ${ok} ملف صوتي بالبطاقات ✓` : 'لم يُربط أي ملف — تحقق من أسماء الملفات', 4200);
}

async function handleUploadAudioFile(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    const rec = { id: 'aud_' + Date.now(), name: file.name, size: file.size, type: file.type || 'audio/mpeg', blob: file, createdAt: new Date().toISOString() };
    await putAudioRecord(rec);
    showToast('تم حفظ الملف الصوتي محلياً ✓');
  } catch (err) {
    console.error('[Qabas Audio Upload]', err);
    showToast('تعذّر حفظ الملف الصوتي محلياً — تحقق من مساحة التخزين أو صيغة الملف', 4000);
  }
}

function deleteItem(sec, id) {
  const list = items[sec] || [];
  const item = list.find(x => x.id === id);
  if (!item) return;
  const box = document.getElementById('modalBox');
  const overlay = document.getElementById('modalOverlay');
  if (!box || !overlay) return;
  const label = String(item.en || item.title || item.msa || item.arabicTitle || '').trim();
  box.innerHTML = `
    <div id="deleteItemModal" class="space-y-4">
      <div class="flex items-center justify-between gap-2">
        <h3 class="font-extrabold text-sm sm:text-base text-rose-500">حذف البطاقة</h3>
        <button type="button" onclick="closeModal()" class="w-8 h-8 rounded-lg bg-slate-100 dark:bg-[#1c2840] font-bold text-xs">✕</button>
      </div>
      <div class="text-xs font-bold text-slate-600 dark:text-slate-300 leading-relaxed">
        هل تريد حذف هذه البطاقة من الأرشيف المحلي؟${label ? `<div class="mt-2 p-2.5 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-slate-800 dark:text-slate-100 en-text truncate" dir="auto">${escapeHtml(label)}</div>` : ''}
      </div>
      <div class="grid grid-cols-2 gap-2 text-xs font-extrabold">
        <button type="button" data-sec="${escapeAttr(sec)}" data-id="${escapeAttr(id)}" onclick="confirmDeleteItemFromBtn(this)" class="py-3 rounded-xl bg-rose-500 text-white">تأكيد الحذف</button>
        <button type="button" onclick="closeModal()" class="py-3 rounded-xl bg-slate-200 dark:bg-[#1c2840]">إلغاء</button>
      </div>
    </div>
  `;
  overlay.classList.remove('hidden');
  if (typeof pushNavHistoryStep === 'function') pushNavHistoryStep();
}

function confirmDeleteItemFromBtn(el) {
  if (!el) return;
  const sec = el.getAttribute('data-sec') || '';
  const id = el.getAttribute('data-id') || '';
  closeModal();
  if (sec && id) executeDeleteItem(sec, id);
}

function executeDeleteItem(sec, id) {
  items[sec] = (items[sec] || []).filter(x => x.id !== id);
  persistItems();
  if (sec !== 'dialogues') idbInvalidateCardTts(id);
  render();
  showToast('تم الحذف ✓');
}

function onItemTopicSelectChange(val) {
  const wrap = document.getElementById('mNewTopicWrap');
  const inp = document.getElementById('mNewTopicInput');
  const grpSel = document.getElementById('mGroupSelect');
  if (wrap) {
    const isNew = val === '__NEW_TOPIC__';
    wrap.classList.toggle('hidden', !isNew);
    if (isNew && inp) {
      try { inp.focus(); } catch {}
    }
  }
  if (grpSel && val && val !== '__NEW_TOPIC__') {
    const grpSec = grpSel.getAttribute('data-sec') || 'sentences';
    if (grpSec === 'words' && typeof resolveWordGroup === 'function') {
      const mapped = resolveWordGroup({ topic: val });
      if (mapped && WORD_GROUP_SET.has(mapped)) {
        grpSel.value = mapped;
      }
    } else if (typeof getCardGroup === 'function') {
      const mapped = getCardGroup({ topic: val });
      if (mapped && SENTENCE_GROUP_SET.has(mapped)) {
        grpSel.value = mapped;
      }
    }
  }
}

function openItemModal(sec, id = null) {
  const targetSec = SECTION_META[sec] ? sec : 'sentences';
  const existing = id ? (items[targetSec] || []).find(x => x.id === id) : null;
  const box = document.getElementById('modalBox');
  const overlay = document.getElementById('modalOverlay');
  if (!box || !overlay) return;
  const secTopics = getSectionTopics(targetSec);
  const currentTopic = String(existing?.topic || 'عام').trim() || 'عام';
  const currentTopicKey = currentTopic.toLowerCase();
  const currentGroup = targetSec === 'sentences'
    ? (typeof getCardGroup === 'function' ? getCardGroup(existing || { topic: currentTopic }) : SENTENCE_GROUPS[0].id)
    : (targetSec === 'words'
      ? (typeof resolveWordGroup === 'function' ? resolveWordGroup(existing || { topic: currentTopic }) : WORD_GROUPS[0].id)
      : '');
  const selectedGroup = targetSec === 'words'
    ? (WORD_GROUP_SET.has(currentGroup) ? currentGroup : WORD_GROUPS[0].id)
    : (SENTENCE_GROUP_SET.has(currentGroup) ? currentGroup : SENTENCE_GROUPS[0].id);
  const existingPos = String(existing?.pos || '').trim();
  const normalizedPos = typeof normalizeWordPos === 'function' ? normalizeWordPos(existingPos) : existingPos.toLowerCase();
  const hasCustomPos = existingPos && !WORD_POS_OPTIONS.some(o => o.id === existingPos || o.id === normalizedPos);
  const existingLevel = String(existing?.level || '').trim().toUpperCase();

  box.innerHTML = `
    <div class="flex items-center justify-between"><h3 class="font-extrabold text-base">${existing?'تعديل عنصر':'إضافة عنصر جديد'}</h3><button type="button" onclick="closeModal()" class="w-8 h-8 rounded-lg bg-slate-100 dark:bg-[#1c2840] font-bold">✕</button></div>
    <div class="space-y-3 text-xs font-bold">
      <input id="mEn" type="text" value="${escapeAttr(existing?.en || '')}" placeholder="English text" class="en-text w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a]" />
      <input id="mMsa" type="text" value="${escapeAttr(existing?.msa || '')}" placeholder="المعنى بالعربية الفصحى" class="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a]" />
      <input id="mIraqi" type="text" value="${escapeAttr(existing?.iraqi || '')}" placeholder="المعنى بالعامية العراقية (اختياري)" class="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a]" />
      <input id="mPronAr" type="text" value="${escapeAttr(existing?.pronAr || '')}" placeholder="النطق المعرّب التقريبي (اختياري — مثال: آك-يُ-رَت)" class="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a]" />
      ${targetSec === 'sentences' || targetSec === 'words' ? `
      <div class="space-y-1.5">
        <label for="mGroupSelect" class="block text-[11px] text-slate-500 dark:text-[#94a3b8]">الفئة الكبرى</label>
        <select id="mGroupSelect" data-sec="${escapeAttr(targetSec)}" class="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a] text-xs font-bold focus:outline-none focus:border-teal-400">
          ${(targetSec === 'words' ? WORD_GROUPS : SENTENCE_GROUPS).map(g => `<option value="${escapeAttr(g.id)}" ${g.id === selectedGroup ? 'selected' : ''}>${g.icon} ${escapeHtml(g.label)}</option>`).join('')}
        </select>
      </div>
      ` : ''}
      ${targetSec === 'words' ? `
      <div class="grid grid-cols-2 gap-2">
        <div class="space-y-1.5">
          <label for="mPosSelect" class="block text-[11px] text-slate-500 dark:text-[#94a3b8]">نوع الكلمة (pos)</label>
          <select id="mPosSelect" class="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a] text-xs font-bold focus:outline-none focus:border-teal-400">
            <option value="">— غير محدد —</option>
            ${WORD_POS_OPTIONS.map(o => `<option value="${o.id}" ${(existingPos === o.id || (!hasCustomPos && normalizedPos === o.id)) ? 'selected' : ''}>${escapeHtml(o.label)} (${o.id})</option>`).join('')}
            ${hasCustomPos ? `<option value="${escapeAttr(existingPos)}" selected>${escapeHtml(existingPos)}</option>` : ''}
          </select>
        </div>
        <div class="space-y-1.5">
          <label for="mLevelSelect" class="block text-[11px] text-slate-500 dark:text-[#94a3b8]">المستوى (level)</label>
          <select id="mLevelSelect" class="en-text w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a] text-xs font-bold focus:outline-none focus:border-teal-400">
            <option value="">— غير محدد —</option>
            ${WORD_LEVELS.map(lv => `<option value="${lv}" ${existingLevel === lv ? 'selected' : ''}>${lv}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="space-y-1.5">
        <label for="mExample" class="block text-[11px] text-slate-500 dark:text-[#94a3b8]">مثال سياقي (example)</label>
        <input id="mExample" type="text" value="${escapeAttr(existing?.example || '')}" placeholder="مثال إنجليزي يوضح استخدام الكلمة في جملة (اختياري)" class="en-text w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a]" />
      </div>
      ` : ''}
      <div class="space-y-2">
        <label for="mTopicSelect" class="block text-[11px] text-slate-500 dark:text-[#94a3b8]">الموضوع / التصنيف (${escapeHtml(SECTION_META[targetSec]?.label || '')})</label>
        <select id="mTopicSelect" onchange="onItemTopicSelectChange(this.value)" class="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a] text-xs font-bold focus:outline-none focus:border-teal-400">
          ${secTopics.map(t => `<option value="${escapeAttr(t)}" ${t.toLowerCase() === currentTopicKey ? 'selected' : ''}>${escapeHtml(t)}</option>`).join('')}
          <option value="__NEW_TOPIC__">+ تصنيف جديد</option>
        </select>
        <div id="mNewTopicWrap" class="hidden">
          <input id="mNewTopicInput" type="text" maxlength="60" placeholder="اكتب اسم التصنيف الجديد..." class="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-teal-500/40 text-xs font-bold focus:outline-none focus:border-teal-400" />
        </div>
      </div>
      <textarea id="mNote" rows="2" placeholder="ملاحظة أو مثال..." class="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a]">${escapeHtml(existing?.note || '')}</textarea>
    </div>
    <button type="button" data-sec="${escapeAttr(targetSec)}" data-id="${escapeAttr(id || '')}" onclick="saveItemModalFromBtn(this)" class="w-full py-3 rounded-xl bg-teal-500 text-slate-950 font-extrabold text-sm">حفظ</button>
  `;
  overlay.classList.remove('hidden');
  if (typeof pushNavHistoryStep === 'function') pushNavHistoryStep();
}

function saveItemModal(sec, id) {
  const targetSec = SECTION_META[sec] ? sec : 'sentences';
  const enEl = document.getElementById('mEn');
  const msaEl = document.getElementById('mMsa');
  const en = (enEl?.value || '').trim();
  const msa = (msaEl?.value || '').trim();
  if (!en || !msa) { showToast('أدخل النص الإنجليزي والمعنى العربي.'); return; }

  const topicSelectEl = document.getElementById('mTopicSelect');
  const newTopicEl = document.getElementById('mNewTopicInput');
  const legacyTopicEl = document.getElementById('mTopic');
  let resolvedTopic = 'عام';
  if (topicSelectEl) {
    if (topicSelectEl.value === '__NEW_TOPIC__') {
      const customName = (newTopicEl?.value || '').trim();
      if (!customName) {
        showToast('اكتب اسم التصنيف الجديد أو اختر تصنيفاً موجوداً.');
        if (newTopicEl) newTopicEl.focus();
        return;
      }
      resolvedTopic = addCustomTopicToSection(targetSec, customName) || 'عام';
    } else {
      resolvedTopic = topicSelectEl.value.trim() || 'عام';
    }
  } else if (legacyTopicEl) {
    resolvedTopic = legacyTopicEl.value.trim() || 'عام';
  }

  const pronVal = (document.getElementById('mPronAr')?.value || '').trim();
  const iraqiVal = (document.getElementById('mIraqi')?.value || '').trim();
  const noteVal = (document.getElementById('mNote')?.value || '').trim();
  const groupSelEl = document.getElementById('mGroupSelect');
  const resolvedGroup = targetSec === 'sentences'
    ? ((groupSelEl?.value || '').trim() || (typeof getCardGroup === 'function' ? getCardGroup({ topic: resolvedTopic }) : ''))
    : (targetSec === 'words'
      ? ((groupSelEl?.value || '').trim() || (typeof resolveWordGroup === 'function' ? resolveWordGroup({ topic: resolvedTopic }) : ''))
      : '');
  const posVal = (document.getElementById('mPosSelect')?.value || '').trim();
  const levelVal = (document.getElementById('mLevelSelect')?.value || '').trim().toUpperCase();
  const exampleVal = (document.getElementById('mExample')?.value || '').trim();
  const nowTs = Date.now();
  const obj = {
    id: id || `${targetSec[0]}_${nowTs}`,
    en, msa,
    iraqi: iraqiVal,
    topic: resolvedTopic,
    note: noteVal,
    favorite: false,
    status: 'new',
    inReview: false,
    updatedAt: nowTs
  };
  if ((targetSec === 'sentences' || targetSec === 'words') && resolvedGroup) obj.group = resolvedGroup;
  if (targetSec === 'words') {
    if (posVal) obj.pos = posVal;
    else if (id) obj.pos = '';
    if (levelVal) obj.level = levelVal;
    else if (id) obj.level = '';
    if (exampleVal) obj.example = exampleVal;
    else if (id) obj.example = '';
  }
  if (pronVal) obj.pronAr = pronVal;
  else if (id) obj.pronAr = '';
  if (!Array.isArray(items[targetSec])) items[targetSec] = [];
  if (id) {
    const idx = items[targetSec].findIndex(x => x.id === id);
    if (idx >= 0) {
      const prev = items[targetSec][idx];
      const oldEn = prev.en;
      obj.favorite = prev.favorite;
      obj.status = isCardNew(prev) ? 'new' : 'review';
      obj.inReview = !isCardNew(prev);
      items[targetSec][idx] = Object.assign(prev, obj);
      if (oldEn !== en) idbInvalidateCardTts(id);
    }
  } else {
    items[targetSec].unshift(obj);
  }
  persistItems();
  closeModal();
  render();
  showToast('تم الحفظ بنجاح ✓');
}

function closeModal() { imgEd = null; document.getElementById('modalOverlay')?.classList.add('hidden'); if (typeof syncOverlayInert === 'function') syncOverlayInert(); }

function openAIModal(sec) {
  aiTargetSection = sec;
  aiPreviewRows = [];
  aiImageBase64 = null;
  aiImageMime = null;
  imgEd = null;
  const box = document.getElementById('modalBox');
  box.innerHTML = `
    <div class="flex items-center justify-between"><h3 class="font-extrabold text-base">✨ معالجة ذكية بالذكاء الاصطناعي</h3><button onclick="closeModal()" class="w-8 h-8 rounded-lg bg-slate-100 dark:bg-[#1c2840] font-bold">✕</button></div>
    <div class="text-xs text-slate-500">أدخل نصاً أو ارفع صورة ليستخرج Gemini الكلمات/الجمل تلقائياً كـ JSON قابل للمعاينة قبل الحفظ.</div>
    <textarea id="aiTextInput" rows="4" placeholder="الصق نصاً إنجليزياً أو ملاحظات هنا..." class="en-text w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a] text-xs"></textarea>
    <label class="block py-2 px-3 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-xs font-bold text-center cursor-pointer">📷 أو اختر صورة (اختياري)<input type="file" accept="image/*" onchange="handleAiImage(event)" class="hidden" /></label>
    <div id="aiImageSlot"></div>
    <div id="aiErrorSlot"></div>
    <div id="aiPreviewSlot" class="space-y-2"></div>
    <button onclick="runAiParse()" class="w-full py-3 rounded-xl bg-indigo-500 text-white font-extrabold text-sm">استخراج الآن</button>
  `;
  document.getElementById('modalOverlay')?.classList.remove('hidden');
  if (typeof pushNavHistoryStep === 'function') pushNavHistoryStep();
}

/*************************************************************************
 * 13c. LIGHTWEIGHT IMAGE EDITOR (Canvas) — rotate / tilt / crop / contrast / B&W
 *      Preview works on a small copy (≤720px) for smooth sliders on mid-range phones;
 *      the final export is rebuilt once from the ≤1600px working copy.
 *************************************************************************/
const IMG_ED_MAX_FULL = 1600;
const IMG_ED_MAX_PREVIEW = 720;

function imgEdLoadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ img, url });
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('decode')); };
    img.src = url;
  });
}

function imgEdScaleToCanvas(srcEl, sw, sh, maxSide) {
  const s = Math.min(1, maxSide / Math.max(sw, sh));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(sw * s));
  c.height = Math.max(1, Math.round(sh * s));
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(srcEl, 0, 0, c.width, c.height);
  return c;
}

function imgEdBuildBase(src, rot, tilt) {
  const q = ((rot % 4) + 4) % 4;
  const sw = (q % 2 === 0) ? src.width : src.height;
  const sh = (q % 2 === 0) ? src.height : src.width;
  const b = document.createElement('canvas');
  b.width = sw; b.height = sh;
  const c = b.getContext('2d');
  c.fillStyle = '#fff';
  c.fillRect(0, 0, sw, sh);
  c.save();
  c.translate(sw / 2, sh / 2);
  c.rotate(q * Math.PI / 2 + tilt * Math.PI / 180);
  c.drawImage(src, -src.width / 2, -src.height / 2);
  c.restore();
  return b;
}

function imgAdjustLut(brightness, contrast) {
  const lut = new Uint8ClampedArray(256);
  const k = contrast / 100;
  for (let i = 0; i < 256; i++) lut[i] = (i - 128) * k + 128 + brightness;
  return lut;
}

function imgApplyAdjust(data, p) {
  const lut = imgAdjustLut(p.brightness, p.contrast);
  const n = data.length;
  if (p.mode === 'color') {
    for (let i = 0; i < n; i += 4) { data[i] = lut[data[i]]; data[i + 1] = lut[data[i + 1]]; data[i + 2] = lut[data[i + 2]]; }
  } else if (p.mode === 'gray') {
    for (let i = 0; i < n; i += 4) {
      const v = lut[(data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8];
      data[i] = data[i + 1] = data[i + 2] = v;
    }
  } else {
    const t = p.threshold;
    for (let i = 0; i < n; i += 4) {
      const v = lut[(data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8] > t ? 255 : 0;
      data[i] = data[i + 1] = data[i + 2] = v;
    }
  }
}

// Otsu threshold computed only inside the crop rectangle (ignores dark table edges).
function imgOtsu(data, w, h, crop, lut) {
  const x0 = Math.max(0, Math.floor(crop.x0 * w)), x1 = Math.min(w, Math.ceil(crop.x1 * w));
  const y0 = Math.max(0, Math.floor(crop.y0 * h)), y1 = Math.min(h, Math.ceil(crop.y1 * h));
  const hist = new Uint32Array(256);
  let total = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * w + x) * 4;
      hist[lut[(data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8]]++;
      total++;
    }
  }
  if (!total) return 128;
  let sum = 0;
  for (let t = 0; t < 256; t++) sum += t * hist[t];
  let sumB = 0, wB = 0, best = -1, thr = 128;
  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (!wB) continue;
    const wF = total - wB;
    if (!wF) break;
    sumB += t * hist[t];
    const mB = sumB / wB, mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) * (mB - mF);
    if (between > best) { best = between; thr = t; }
  }
  return thr;
}

async function handleAiImage(event) {
  const input = event.target;
  const f = input.files?.[0];
  if (!f) return;
  const slot = document.getElementById('aiImageSlot');
  try {
    // Original bytes stay available (used as-is if the user skips editing).
    const dataUrl = await new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(String(r.result || ''));
      r.onerror = () => rej(r.error);
      r.readAsDataURL(f);
    });
    aiImageBase64 = dataUrl.split(',')[1] || null;
    aiImageMime = f.type || 'image/jpeg';

    const { img, url } = await imgEdLoadImage(f);
    const srcFull = imgEdScaleToCanvas(img, img.naturalWidth, img.naturalHeight, IMG_ED_MAX_FULL);
    URL.revokeObjectURL(url);
    const srcP = imgEdScaleToCanvas(srcFull, srcFull.width, srcFull.height, IMG_ED_MAX_PREVIEW);
    imgEd = {
      srcFull, srcP, rot: 0, tilt: 0, brightness: 0, contrast: 100,
      mode: 'color', threshold: 128, autoThr: true,
      crop: { x0: 0, y0: 0, x1: 1, y1: 1 },
      baseP: null, pw: 0, ph: 0, dirty: false,
      origB64: aiImageBase64, origMime: aiImageMime,
      outCanvas: null, raf: 0, ovRaf: 0, drag: null
    };
    imgEdMount();
    showToast('تم تحميل الصورة — عدّلها ثم اعتمدها، أو اضغط «استخدام الأصل» ✓');
  } catch {
    imgEd = null;
    if (slot) slot.innerHTML = '';
    showToast(aiImageBase64 ? 'تم تحميل الصورة للمعالجة ✓ (تعذّر فتح المحرر لهذه الصيغة)' : 'تعذّر قراءة الصورة');
  }
  try { input.value = ''; } catch {}
}

function imgEdSliderRow(label, id, min, max, step, value, key, valId, valText) {
  return `
    <div class="space-y-1">
      <div class="flex items-center justify-between text-[11px] font-bold"><span>${label}</span><span id="${valId}" class="en-text text-teal-500">${valText}</span></div>
      <input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${value}" oninput="imgEdSet('${key}', this.value)" class="w-full h-1.5" />
    </div>`;
}

function imgEdMount() {
  const slot = document.getElementById('aiImageSlot');
  const E = imgEd;
  if (!slot || !E) return;
  const modeBtn = (m, label) => `<button onclick="imgEdSetMode('${m}')" data-imgmode="${m}" class="py-2 rounded-lg text-[11px] font-extrabold ${E.mode === m ? 'bg-teal-500 text-slate-950' : 'bg-slate-100 dark:bg-[#1c2840]'}">${label}</button>`;
  slot.innerHTML = `
    <div id="imgEditorBox" class="p-3 rounded-xl border border-indigo-500/30 bg-slate-50 dark:bg-[#0b1220] space-y-3">
      <div class="flex items-center justify-between">
        <span class="text-xs font-extrabold">🖼️ تعديل الصورة قبل التحليل</span>
        <button onclick="imgEdRemove()" class="px-2 py-1 rounded-lg bg-rose-500/10 text-rose-500 text-[11px] font-bold">إزالة</button>
      </div>
      <div class="text-[11px] text-slate-500 dark:text-[#94a3b8]">اسحب الزوايا أو الحواف لقصّ الهوامش. الألوان في المعاينة تقريبية؛ المعالجة النهائية بدقة أعلى.</div>
      <div id="imgEdStage" class="relative mx-auto rounded-lg overflow-hidden bg-white" style="touch-action:none">
        <canvas id="imgEdCanvas" class="block"></canvas>
        <canvas id="imgEdOverlay" class="absolute" style="left:0;top:0;touch-action:none"></canvas>
      </div>
      <div class="grid grid-cols-4 gap-1.5 text-[11px] font-extrabold">
        <button onclick="imgEdRotate(-1)" class="py-2 rounded-lg bg-slate-100 dark:bg-[#1c2840]">⟲ 90°</button>
        <button onclick="imgEdRotate(1)" class="py-2 rounded-lg bg-slate-100 dark:bg-[#1c2840]">90° ⟳</button>
        <button onclick="imgEdResetCrop()" class="py-2 rounded-lg bg-slate-100 dark:bg-[#1c2840]">إلغاء القص</button>
        <button onclick="imgEdResetAll()" class="py-2 rounded-lg bg-slate-100 dark:bg-[#1c2840]">ضبط الكل</button>
      </div>
      ${imgEdSliderRow('الميلان (درجات)', 'imgTiltSlider', -10, 10, 0.5, E.tilt, 'tilt', 'imgTiltVal', E.tilt + '°')}
      ${imgEdSliderRow('السطوع', 'imgBrSlider', -60, 60, 2, E.brightness, 'brightness', 'imgBrVal', E.brightness)}
      ${imgEdSliderRow('التباين', 'imgCtSlider', 50, 250, 5, E.contrast, 'contrast', 'imgCtVal', E.contrast + '%')}
      <div class="grid grid-cols-3 gap-1.5">
        ${modeBtn('color', 'ألوان')}${modeBtn('gray', 'رمادي')}${modeBtn('bw', 'أبيض وأسود')}
      </div>
      <div id="imgBwRow" class="${E.mode === 'bw' ? '' : 'hidden'} space-y-1">
        ${imgEdSliderRow('حدّ الأبيض/الأسود (تلقائي حتى تحرّكه)', 'imgThrSlider', 30, 230, 1, E.threshold, 'threshold', 'imgThrVal', E.threshold)}
      </div>
      <div class="grid grid-cols-2 gap-2">
        <button onclick="imgEdApply(false)" class="py-2.5 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold">✓ اعتماد الصورة المعدّلة</button>
        <button onclick="imgEdUseOriginal()" class="py-2.5 rounded-xl bg-slate-200 dark:bg-[#1c2840] text-xs font-extrabold">استخدام الأصل</button>
      </div>
      <button onclick="imgEdOcr()" class="w-full py-2.5 rounded-xl bg-indigo-500/15 text-indigo-500 dark:text-indigo-300 text-xs font-extrabold">🔤 استخراج النص محلياً (OCR تجريبي — بدون مفتاح)</button>
      <div id="imgEdStatus" class="text-[11px] font-bold text-slate-500 dark:text-[#94a3b8] min-h-[1rem]"></div>
    </div>`;
  imgEdRebuildPreviewBase();
  imgEdLayout();
  imgEdBindPointer();
  imgEdRenderPreview();
}

function imgEdRebuildPreviewBase() {
  const E = imgEd; if (!E) return;
  E.baseP = imgEdBuildBase(E.srcP, E.rot, E.tilt);
}

function imgEdLayout() {
  const E = imgEd;
  const stage = document.getElementById('imgEdStage');
  const cv = document.getElementById('imgEdCanvas');
  const ov = document.getElementById('imgEdOverlay');
  const holder = document.getElementById('imgEditorBox');
  if (!E || !stage || !cv || !ov || !E.baseP) return;
  const avail = Math.max(200, Math.min(360, (holder ? holder.clientWidth - 24 : 320)));
  let pw = Math.round(avail);
  let ph = Math.round(avail * E.baseP.height / E.baseP.width);
  if (ph > 420) { ph = 420; pw = Math.round(ph * E.baseP.width / E.baseP.height); }
  E.pw = pw; E.ph = ph;
  [cv, ov].forEach(c => { c.width = pw; c.height = ph; c.style.width = pw + 'px'; c.style.height = ph + 'px'; });
  stage.style.width = pw + 'px';
  stage.style.height = ph + 'px';
}

function imgEdParams() {
  const E = imgEd;
  return { brightness: E.brightness, contrast: E.contrast, mode: E.mode, threshold: E.threshold };
}
function imgEdIsIdentity(p) { return p.mode === 'color' && p.brightness === 0 && p.contrast === 100; }

function imgEdScheduleRender() {
  const E = imgEd; if (!E || E.raf) return;
  E.raf = requestAnimationFrame(() => { E.raf = 0; imgEdRenderPreview(); });
}
function imgEdScheduleOverlay() {
  const E = imgEd; if (!E || E.ovRaf) return;
  E.ovRaf = requestAnimationFrame(() => { E.ovRaf = 0; imgEdDrawOverlay(); });
}

function imgEdRenderPreview() {
  const E = imgEd, cv = document.getElementById('imgEdCanvas');
  if (!E || !cv || !E.baseP) return;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(E.baseP, 0, 0, E.pw, E.ph);
  const p = imgEdParams();
  if (!imgEdIsIdentity(p)) {
    const id = ctx.getImageData(0, 0, E.pw, E.ph);
    if (p.mode === 'bw' && E.autoThr) {
      p.threshold = E.threshold = imgOtsu(id.data, E.pw, E.ph, E.crop, imgAdjustLut(p.brightness, p.contrast));
      const sl = document.getElementById('imgThrSlider'); if (sl) sl.value = String(p.threshold);
      const tv = document.getElementById('imgThrVal'); if (tv) tv.textContent = p.threshold;
    }
    imgApplyAdjust(id.data, p);
    ctx.putImageData(id, 0, 0);
  }
  imgEdDrawOverlay();
}

function imgEdDrawOverlay() {
  const E = imgEd, ov = document.getElementById('imgEdOverlay');
  if (!E || !ov) return;
  const ctx = ov.getContext('2d'), W = ov.width, H = ov.height, c = E.crop;
  ctx.clearRect(0, 0, W, H);
  const x0 = c.x0 * W, y0 = c.y0 * H, x1 = c.x1 * W, y1 = c.y1 * H;
  ctx.fillStyle = 'rgba(2,6,23,0.55)';
  ctx.fillRect(0, 0, W, y0);
  ctx.fillRect(0, y1, W, H - y1);
  ctx.fillRect(0, y0, x0, y1 - y0);
  ctx.fillRect(x1, y0, W - x1, y1 - y0);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 1; i < 3; i++) {
    const gx = x0 + (x1 - x0) * i / 3, gy = y0 + (y1 - y0) * i / 3;
    ctx.moveTo(gx, y0); ctx.lineTo(gx, y1);
    ctx.moveTo(x0, gy); ctx.lineTo(x1, gy);
  }
  ctx.stroke();
  ctx.strokeStyle = '#14b8a6';
  ctx.lineWidth = 2;
  ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
  ctx.fillStyle = '#14b8a6';
  [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].forEach(([hx, hy]) => {
    ctx.beginPath(); ctx.arc(hx, hy, 8, 0, Math.PI * 2); ctx.fill();
  });
}

/* ---- crop interaction (pointer events: touch + mouse) ---- */
function imgEdBindPointer() {
  const ov = document.getElementById('imgEdOverlay');
  if (!ov) return;
  ov.addEventListener('pointerdown', imgEdPointerDown);
  ov.addEventListener('pointermove', imgEdPointerMove);
  ov.addEventListener('pointerup', imgEdPointerUp);
  ov.addEventListener('pointercancel', imgEdPointerUp);
}

function imgEdPt(e) {
  const ov = e.currentTarget, r = ov.getBoundingClientRect();
  return { x: (e.clientX - r.left) * ov.width / r.width, y: (e.clientY - r.top) * ov.height / r.height };
}

function imgEdHit(px, py, W, H) {
  const c = imgEd.crop, T = 22;
  const x0 = c.x0 * W, x1 = c.x1 * W, y0 = c.y0 * H, y1 = c.y1 * H;
  const inY = py >= y0 - T && py <= y1 + T, inX = px >= x0 - T && px <= x1 + T;
  const nearL = Math.abs(px - x0) <= T && inY, nearR = Math.abs(px - x1) <= T && inY;
  const nearT = Math.abs(py - y0) <= T && inX, nearB = Math.abs(py - y1) <= T && inX;
  if (nearL || nearR || nearT || nearB) {
    const l = nearL && (!nearR || Math.abs(px - x0) <= Math.abs(px - x1));
    const r = nearR && !l;
    const t = nearT && (!nearB || Math.abs(py - y0) <= Math.abs(py - y1));
    const b = nearB && !t;
    return { mode: 'resize', l, r, t, b };
  }
  if (px > x0 && px < x1 && py > y0 && py < y1) return { mode: 'move' };
  return { mode: 'new' };
}

function imgEdPointerDown(e) {
  const E = imgEd; if (!E) return;
  e.preventDefault();
  const ov = e.currentTarget, p = imgEdPt(e);
  E.drag = { id: e.pointerId, hit: imgEdHit(p.x, p.y, ov.width, ov.height), start: p, crop0: { ...E.crop } };
  try { ov.setPointerCapture(e.pointerId); } catch {}
}

function imgEdPointerMove(e) {
  const E = imgEd;
  if (!E || !E.drag || E.drag.id !== e.pointerId) return;
  const ov = e.currentTarget, W = ov.width, H = ov.height, p = imgEdPt(e), d = E.drag, c0 = d.crop0, MIN = 0.06;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const nx = clamp(p.x / W, 0, 1), ny = clamp(p.y / H, 0, 1);
  let { x0, y0, x1, y1 } = c0;
  if (d.hit.mode === 'new') {
    const sx = clamp(d.start.x / W, 0, 1), sy = clamp(d.start.y / H, 0, 1);
    x0 = Math.min(sx, nx); x1 = Math.max(sx, nx); y0 = Math.min(sy, ny); y1 = Math.max(sy, ny);
    if (x1 - x0 < MIN || y1 - y0 < MIN) return;
  } else if (d.hit.mode === 'move') {
    const w = c0.x1 - c0.x0, h = c0.y1 - c0.y0;
    x0 = clamp(c0.x0 + (p.x - d.start.x) / W, 0, 1 - w); x1 = x0 + w;
    y0 = clamp(c0.y0 + (p.y - d.start.y) / H, 0, 1 - h); y1 = y0 + h;
  } else {
    if (d.hit.l) x0 = clamp(nx, 0, c0.x1 - MIN);
    if (d.hit.r) x1 = clamp(nx, c0.x0 + MIN, 1);
    if (d.hit.t) y0 = clamp(ny, 0, c0.y1 - MIN);
    if (d.hit.b) y1 = clamp(ny, c0.y0 + MIN, 1);
  }
  E.crop = { x0, y0, x1, y1 };
  E.dirty = true;
  imgEdScheduleOverlay();
}

function imgEdPointerUp(e) {
  const E = imgEd;
  if (!E || !E.drag || E.drag.id !== e.pointerId) return;
  E.drag = null;
  if (E.mode === 'bw' && E.autoThr) imgEdScheduleRender();
}

/* ---- controls ---- */
function imgEdSet(key, v) {
  const E = imgEd; if (!E) return;
  const n = Number(v);
  const setTxt = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
  if (key === 'tilt') { E.tilt = n; setTxt('imgTiltVal', n + '°'); imgEdRebuildPreviewBase(); }
  else if (key === 'brightness') { E.brightness = n; setTxt('imgBrVal', n); }
  else if (key === 'contrast') { E.contrast = n; setTxt('imgCtVal', n + '%'); }
  else if (key === 'threshold') { E.threshold = n; E.autoThr = false; setTxt('imgThrVal', n); }
  E.dirty = true;
  imgEdScheduleRender();
}

function imgEdSetMode(m) {
  const E = imgEd; if (!E) return;
  E.mode = m;
  if (m === 'bw') E.autoThr = true;
  document.querySelectorAll('[data-imgmode]').forEach(b => {
    const on = b.getAttribute('data-imgmode') === m;
    b.classList.toggle('bg-teal-500', on);
    b.classList.toggle('text-slate-950', on);
    b.classList.toggle('bg-slate-100', !on);
    b.classList.toggle('dark:bg-[#1c2840]', !on);
  });
  const row = document.getElementById('imgBwRow');
  if (row) row.classList.toggle('hidden', m !== 'bw');
  E.dirty = true;
  imgEdScheduleRender();
}

function imgEdRotate(dir) {
  const E = imgEd; if (!E) return;
  const c = E.crop;
  if (dir > 0) E.crop = { x0: 1 - c.y1, x1: 1 - c.y0, y0: c.x0, y1: c.x1 };
  else E.crop = { x0: c.y0, x1: c.y1, y0: 1 - c.x1, y1: 1 - c.x0 };
  E.rot = (E.rot + (dir > 0 ? 1 : 3)) % 4;
  E.dirty = true;
  imgEdRebuildPreviewBase();
  imgEdLayout();
  imgEdRenderPreview();
}

function imgEdResetCrop() {
  const E = imgEd; if (!E) return;
  E.crop = { x0: 0, y0: 0, x1: 1, y1: 1 };
  E.dirty = true;
  imgEdScheduleRender();
}

function imgEdResetAll() {
  const E = imgEd; if (!E) return;
  Object.assign(E, { rot: 0, tilt: 0, brightness: 0, contrast: 100, mode: 'color', threshold: 128, autoThr: true, crop: { x0: 0, y0: 0, x1: 1, y1: 1 }, dirty: true });
  imgEdMount();
}

function imgEdRemove() {
  imgEd = null;
  aiImageBase64 = null;
  aiImageMime = null;
  const slot = document.getElementById('aiImageSlot');
  if (slot) slot.innerHTML = '';
  showToast('تمت إزالة الصورة');
}

function imgEdUseOriginal() {
  const E = imgEd; if (!E) return;
  aiImageBase64 = E.origB64;
  aiImageMime = E.origMime;
  E.dirty = false;
  E.outCanvas = null;
  const st = document.getElementById('imgEdStatus');
  if (st) st.textContent = '✓ سيُستخدم ملف الصورة الأصلي كما هو.';
}

async function imgEdApply(silent) {
  const E = imgEd; if (!E) return false;
  const st = document.getElementById('imgEdStatus');
  if (st && !silent) st.textContent = 'جارٍ المعالجة…';
  await new Promise(r => setTimeout(r, 0));
  try {
    const base = imgEdBuildBase(E.srcFull, E.rot, E.tilt);
    const c = E.crop;
    const sx = Math.min(base.width - 16, Math.max(0, Math.round(c.x0 * base.width)));
    const sy = Math.min(base.height - 16, Math.max(0, Math.round(c.y0 * base.height)));
    const sw = Math.max(16, Math.min(base.width - sx, Math.round((c.x1 - c.x0) * base.width)));
    const sh = Math.max(16, Math.min(base.height - sy, Math.round((c.y1 - c.y0) * base.height)));
    const out = document.createElement('canvas');
    out.width = sw; out.height = sh;
    const ctx = out.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(base, sx, sy, sw, sh, 0, 0, sw, sh);
    const p = imgEdParams();
    if (!imgEdIsIdentity(p)) {
      const id = ctx.getImageData(0, 0, sw, sh);
      imgApplyAdjust(id.data, p);
      ctx.putImageData(id, 0, 0);
    }
    const type = p.mode === 'bw' ? 'image/png' : 'image/jpeg';
    const blob = await new Promise(res => out.toBlob(res, type, 0.88));
    if (!blob) throw new Error('toBlob');
    const dataUrl = await new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(String(r.result || ''));
      r.onerror = () => rej(r.error);
      r.readAsDataURL(blob);
    });
    aiImageBase64 = dataUrl.split(',')[1] || null;
    aiImageMime = type;
    E.outCanvas = out;
    E.dirty = false;
    if (st) st.textContent = `✓ تم اعتماد الصورة المعدّلة (${sw}×${sh} • ${formatBytes(blob.size)})`;
    return true;
  } catch {
    aiImageBase64 = E.origB64;
    aiImageMime = E.origMime;
    E.dirty = false;
    if (st) st.textContent = 'تعذّرت معالجة الصورة — سيُستخدم الأصل.';
    return false;
  }
}

function loadScriptOnce(src) {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[data-dyn-src="${src}"]`)) return resolve();
    const s = document.createElement('script');
    s.src = src;
    s.dataset.dynSrc = src;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('load'));
    document.head.appendChild(s);
  });
}

// Experimental local OCR (Tesseract.js). First run needs internet to fetch the library + English data.
async function imgEdOcr() {
  const E = imgEd; if (!E) return;
  const st = document.getElementById('imgEdStatus');
  const setSt = (t) => { if (st) st.textContent = t; };
  try {
    if (typeof Tesseract === 'undefined') {
      if (!navigator.onLine) { showToast('أول استخدام لـ OCR يحتاج إنترنت لتحميل المحرك والبيانات (مرة واحدة)', 4500); return; }
      setSt('جارٍ تحميل محرك OCR…');
      await loadScriptOnce('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js');
    }
    if (E.dirty || !E.outCanvas) await imgEdApply(true);
    const target = E.outCanvas || E.srcFull;
    const result = await Tesseract.recognize(target, 'eng', {
      logger: (m) => { if (m && m.status) setSt(`OCR: ${m.status}${m.progress ? ' ' + Math.round(m.progress * 100) + '%' : ''}`); }
    });
    const txt = String(result?.data?.text || '').trim();
    const ta = document.getElementById('aiTextInput');
    if (ta && txt) ta.value = (ta.value.trim() ? ta.value.trim() + '\n' : '') + txt;
    setSt(txt ? '✓ أُضيف النص المستخرج إلى مربع النص أعلاه — راجعه وصحّحه.' : 'لم يُعثر على نص واضح — جرّب قصاً أدق أو وضع «أبيض وأسود».');
  } catch {
    setSt('تعذّر تشغيل OCR المحلي (تحقق من الاتصال لأول مرة).');
  }
}

async function runAiParse() {
  const cleanKey = (apiKey || '').trim();
  const errSlot = document.getElementById('aiErrorSlot');
  if (!cleanKey) {
    if (errSlot) errSlot.innerHTML = `<div class="p-2.5 rounded-xl bg-rose-500/10 text-rose-500 text-xs font-bold">أدخل مفتاح Gemini API في الإعدادات أولاً.</div>`;
    return;
  }
  const text = (document.getElementById('aiTextInput')?.value || '').trim();
  if (imgEd && imgEd.dirty) await imgEdApply(true); // اعتماد التعديلات غير المعتمدة تلقائياً
  const parts = [{ text: `Extract English learning items from the following input as a JSON array of objects with keys: "en", "msa", "iraqi", "topic", "note". Output ONLY raw JSON array.\n\n${text}` }];
  if (aiImageBase64) parts.push({ inlineData: { mimeType: aiImageMime, data: aiImageBase64 } });

  try {
    const res = await fetchWithTimeout('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': cleanKey },
      body: JSON.stringify({ contents: [{ parts }] })
    }, 45000);
    if (!res.ok) {
      let rawMsg = '';
      try { const e = await res.json(); rawMsg = e?.error?.message || ''; } catch {}
      const mapped = mapGeminiHttpError(res.status, rawMsg);
      if (errSlot) errSlot.innerHTML = `<div class="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs space-y-1"><div class="font-bold">${escapeHtml(mapped.ar)}</div>${mapped.raw?`<div class="en-text text-[10px]">${escapeHtml(mapped.raw)}</div>`:''}</div>`;
      return;
    }
    const data = await res.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || '[]';
    const cleaned = raw.replace(/```json|```/gi, '').trim();
    aiPreviewRows = JSON.parse(cleaned);
    if (!Array.isArray(aiPreviewRows)) aiPreviewRows = [];
    const slot = document.getElementById('aiPreviewSlot');
    if (slot) {
      slot.innerHTML = aiPreviewRows.length
        ? `<div class="text-xs font-extrabold text-teal-500">تم استخراج ${aiPreviewRows.length} عنصر:</div>` +
          aiPreviewRows.map(r => `<div class="p-2 rounded-xl bg-slate-100 dark:bg-[#0b1220] text-xs"><div class="en-text font-bold">${escapeHtml(r.en)}</div><div>${escapeHtml(r.msa)}</div></div>`).join('') +
          `<button onclick="commitAiPreview()" class="w-full py-2.5 rounded-xl bg-teal-500 text-slate-950 font-extrabold text-xs">إضافة الكل للأرشيف</button>`
        : `<div class="text-xs text-slate-400">لم يتم العثور على عناصر.</div>`;
    }
  } catch (err) {
    if (errSlot) errSlot.innerHTML = `<div class="p-2.5 rounded-xl bg-rose-500/10 text-rose-500 text-xs font-bold">خطأ: ${escapeHtml(err?.message || '')}</div>`;
  }
}

function commitAiPreview() {
  const existingMap = buildArchiveEnMap();
  const newBatch = [];
  let updated = 0;
  let skipped = 0;
  const now = Date.now();
  aiPreviewRows.forEach((r, i) => {
    if (!r || !r.en || !r.msa) return;
    const cleanEn = String(r.en).trim();
    const norm = normalizeEnKey(cleanEn);
    if (!norm) return;
    if (existingMap.has(norm)) {
      if (mergeImportedCardContext(existingMap.get(norm), r, null)) updated++;
      else skipped++;
      return;
    }
    const obj = {
      id: `${aiTargetSection[0]}_${now}_${i}`,
      en: cleanEn, msa: String(r.msa).trim(), iraqi: String(r.iraqi || '').trim(),
      topic: String(r.topic || 'مستورد AI').trim() || 'مستورد AI', note: String(r.note || '').trim(),
      favorite: false, status: 'new', inReview: false, updatedAt: now
    };
    if (r.pronAr !== undefined && String(r.pronAr).trim()) obj.pronAr = String(r.pronAr).trim();
    if (r.kind !== undefined && String(r.kind).trim()) obj.kind = String(r.kind).trim();
    if (r.role !== undefined && String(r.role).trim()) obj.role = String(r.role).trim();
    existingMap.set(norm, obj);
    newBatch.push(obj);
  });
  if (newBatch.length) items[aiTargetSection].unshift(...newBatch);
  persistItems();
  closeModal();
  render();
  const updTag = updated > 0 ? ` • دُمج سياق ${updated}` : '';
  showToast(`أُضيف ${newBatch.length} عنصر (جديد للدراسة)${updTag} • تخطّي ${skipped} مكرر ✓`, 4000);
}

function downloadSampleJson() {
  const sample = [{ en: 'Keep up the good work.', msa: 'استمر في العمل الجيد.', iraqi: 'استمر بهاي الشغل الحلو.', topic: 'تشجيع', note: '' }];
  const blob = new Blob([JSON.stringify(sample, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = 'qabas_sample.json'; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function buildArchiveEnSet() {
  const set = new Set();
  ['sentences', 'words', 'tenses'].forEach(s => {
    (items[s] || []).forEach(it => {
      const k = normalizeEnKey(it.en);
      if (k) set.add(k);
    });
  });
  return set;
}

function buildArchiveEnMap() {
  const map = new Map();
  ['sentences', 'words', 'tenses'].forEach(s => {
    (items[s] || []).forEach(it => {
      const k = normalizeEnKey(it.en);
      if (k && !map.has(k)) map.set(k, it);
    });
  });
  return map;
}

function pickImportTopic(r, forceTopic) {
  const explicit = String(r?.topic ?? '').trim().slice(0, 60);
  if (explicit) return explicit;
  return String(forceTopic || 'مستورد').trim().slice(0, 60) || 'مستورد';
}

function registerImportedTopicsMap(addedBySec, addedDialogues = []) {
  const ct = getCustomTopicsMap();
  let changed = false;
  const ensure = (sec, rawTopic) => {
    if (!SECTION_META[sec]) return;
    const name = String(rawTopic ?? '').trim().slice(0, 60);
    if (!name || name === 'عام') return;
    if (!Array.isArray(ct[sec])) ct[sec] = [];
    const exists = ct[sec].some(t => String(t || '').trim().toLowerCase() === name.toLowerCase());
    if (!exists) {
      ct[sec].push(name);
      changed = true;
    }
  };
  Object.entries(addedBySec || {}).forEach(([sec, arr]) => {
    (arr || []).forEach(it => ensure(sec, it?.topic));
  });
  (addedDialogues || []).forEach(d => ensure('dialogues', d?.topic));
  if (changed && typeof persistSettings === 'function') persistSettings();
}

function buildImportedObject(r, cleanEn, id, topic, favorite) {
  const ts = (typeof r.updatedAt === 'number' && r.updatedAt > 0) ? Math.floor(r.updatedAt) : Date.now();
  const obj = {
    id,
    en: cleanEn,
    msa: String(r.msa).trim(),
    iraqi: String(r.iraqi || '').trim(),
    topic,
    note: String(r.note || '').trim(),
    favorite: !!favorite,
    status: 'new',
    inReview: false,
    updatedAt: ts
  };
  if (r.pronAr !== undefined && String(r.pronAr).trim()) obj.pronAr = String(r.pronAr).trim();
  if (r.ipa !== undefined && String(r.ipa).trim()) obj.ipa = String(r.ipa).trim();
  if (r.audioUrl !== undefined && String(r.audioUrl).trim()) obj.audioUrl = String(r.audioUrl).trim();
  if (r.kind !== undefined && String(r.kind).trim()) obj.kind = String(r.kind).trim();
  if (r.role !== undefined && String(r.role).trim()) obj.role = String(r.role).trim();
  if (r.pos !== undefined && String(r.pos).trim()) obj.pos = String(r.pos).trim();
  if (r.level !== undefined && String(r.level).trim()) obj.level = String(r.level).trim();
  if (r.group !== undefined && String(r.group).trim()) obj.group = String(r.group).trim();
  if (r.example !== undefined && r.example !== null) {
    if (typeof r.example === 'string') {
      if (r.example.trim()) obj.example = r.example.trim();
    } else if (typeof r.example === 'object') {
      obj.example = safeDeepClone(r.example, {});
    }
  }
  if (Array.isArray(r.meanings)) {
    const ms = r.meanings.filter(Boolean);
    if (ms.length) obj.meanings = safeDeepClone(ms, []);
  } else if (r.meanings !== undefined && String(r.meanings).trim()) {
    obj.meanings = String(r.meanings).trim();
  }
  if (r.formula !== undefined && r.formula !== null) {
    if (Array.isArray(r.formula)) {
      if (r.formula.length) obj.formula = safeDeepClone(r.formula, []);
    } else if (String(r.formula).trim()) {
      obj.formula = String(r.formula).trim();
    }
  }
  if (Array.isArray(r.examples)) {
    obj.examples = r.examples
      .map(x => (x && typeof x === 'object') ? safeDeepClone(x, null) : String(x || '').trim())
      .filter(Boolean);
  } else if (r.examples && typeof r.examples === 'object' && Object.keys(r.examples).length) {
    obj.examples = safeDeepClone(r.examples, {});
  }
  if (Array.isArray(r.exampleAudioUrls)) {
    const eau = r.exampleAudioUrls.map(x => String(x || '').trim());
    if (eau.some(Boolean)) obj.exampleAudioUrls = eau;
  }
  return obj;
}

// Fills missing optional text/content fields (such as pronAr & audioUrl) on an existing card
// WITHOUT duplicating the card and WITHOUT touching SM-2 progressMap, due dates, status, or favorite.
function fillMissingCardTextFields(prev, r, keepTimestamp = false) {
  if (!prev || !r || typeof r !== 'object') return false;
  let updated = false;
  const textKeys = ['pronAr', 'ipa', 'audioUrl', 'iraqi', 'note', 'pos', 'level', 'group', 'kind', 'role', 'category', 'title', 'titleAr', 'summaryAr', 'noteAr'];
  textKeys.forEach(k => {
    const cur = prev[k] !== undefined && prev[k] !== null ? String(prev[k]).trim() : '';
    const inc = r[k] !== undefined && r[k] !== null ? String(r[k]).trim() : '';
    if (!cur && inc) {
      prev[k] = inc;
      updated = true;
    }
  });
  if ((prev.example === undefined || prev.example === null || (typeof prev.example === 'string' && !prev.example.trim())) && r.example !== undefined && r.example !== null) {
    if (typeof r.example === 'string') {
      if (r.example.trim()) { prev.example = r.example.trim(); updated = true; }
    } else if (typeof r.example === 'object') {
      prev.example = safeDeepClone(r.example, {});
      updated = true;
    }
  }
  if ((!Array.isArray(prev.meanings) || !prev.meanings.length) && Array.isArray(r.meanings) && r.meanings.length) {
    prev.meanings = safeDeepClone(r.meanings.filter(Boolean), []);
    updated = true;
  }
  if ((!prev.formula || (Array.isArray(prev.formula) && !prev.formula.length) || (typeof prev.formula === 'string' && !prev.formula.trim())) && r.formula !== undefined && r.formula !== null) {
    if (Array.isArray(r.formula) && r.formula.length) {
      prev.formula = safeDeepClone(r.formula, []);
      updated = true;
    } else if (typeof r.formula === 'string' && r.formula.trim()) {
      prev.formula = r.formula.trim();
      updated = true;
    }
  }
  const prevHasExamples = (Array.isArray(prev.examples) && prev.examples.length > 0)
    || (prev.examples && typeof prev.examples === 'object' && !Array.isArray(prev.examples) && Object.keys(prev.examples).length > 0);
  if (!prevHasExamples) {
    if (Array.isArray(r.examples)) {
      const ex = r.examples
        .map(x => (x && typeof x === 'object') ? safeDeepClone(x, null) : String(x || '').trim())
        .filter(Boolean);
      if (ex.length) {
        prev.examples = ex;
        updated = true;
      }
    } else if (r.examples && typeof r.examples === 'object' && Object.keys(r.examples).length) {
      prev.examples = safeDeepClone(r.examples, {});
      updated = true;
    }
  }
  if ((!Array.isArray(prev.linkedIds) || !prev.linkedIds.length) && Array.isArray(r.linkedIds) && r.linkedIds.length) {
    prev.linkedIds = safeDeepClone(r.linkedIds, []);
    updated = true;
  }
  if ((!Array.isArray(prev.drills) || !prev.drills.length) && Array.isArray(r.drills) && r.drills.length) {
    prev.drills = safeDeepClone(r.drills, []);
    updated = true;
  }
  if ((!Array.isArray(prev.exampleAudioUrls) || !prev.exampleAudioUrls.some(Boolean)) && Array.isArray(r.exampleAudioUrls)) {
    const eau = r.exampleAudioUrls.map(x => String(x || '').trim());
    if (eau.some(Boolean)) {
      prev.exampleAudioUrls = eau;
      updated = true;
    }
  }
  if (updated && !keepTimestamp) prev.updatedAt = Date.now();
  return updated;
}

function fillMissingDialogueLineFields(existingDlg, cleanDlg, keepTimestamp = false) {
  if (!existingDlg || !cleanDlg) return false;
  let updated = false;
  if (!existingDlg.group && cleanDlg.group) { existingDlg.group = cleanDlg.group; updated = true; }
  if (!existingDlg.level && cleanDlg.level) { existingDlg.level = cleanDlg.level; updated = true; }
  if (!existingDlg.note && cleanDlg.note) { existingDlg.note = cleanDlg.note; updated = true; }
  if (Array.isArray(existingDlg.lines) && Array.isArray(cleanDlg.lines)) {
    existingDlg.lines.forEach((line, idx) => {
      const inc = cleanDlg.lines[idx];
      if (!line || !inc || normalizeEnKey(line.en) !== normalizeEnKey(inc.en)) return;
      if (!line.audioUrl && inc.audioUrl) { line.audioUrl = inc.audioUrl; updated = true; }
      if (!line.gender && inc.gender) { line.gender = inc.gender; updated = true; }
      if (!line.msa && inc.msa) { line.msa = inc.msa; updated = true; }
      if (!line.iraqi && inc.iraqi) { line.iraqi = inc.iraqi; updated = true; }
      if (!line.pronAr && inc.pronAr) { line.pronAr = inc.pronAr; updated = true; }
    });
  }
  if (updated && !keepTimestamp) existingDlg.updatedAt = Date.now();
  return updated;
}

const GENERIC_IMPORT_TOPICS = new Set(['', 'عام', 'مستورد', 'مستورد ai']);

function normalizeContextCmp(val) {
  return String(val ?? '')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function appendUniqueNoteLine(prev, rawLine) {
  const candidate = String(rawLine ?? '').replace(/\s+/g, ' ').trim();
  if (!candidate) return false;
  const normCand = normalizeContextCmp(candidate);
  if (!normCand) return false;

  const rawLines = String(prev.note ?? '')
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);

  for (let i = 0; i < rawLines.length; i++) {
    const normExisting = normalizeContextCmp(rawLines[i]);
    if (normExisting === normCand || normExisting.startsWith(normCand + ' — ')) {
      return false;
    }
    if (normCand.startsWith(normExisting + ' — ') && /^سياق\s+[آاأ]خر\b/.test(normExisting)) {
      rawLines[i] = candidate;
      prev.note = rawLines.join('\n');
      return true;
    }
  }

  rawLines.push(candidate);
  prev.note = rawLines.join('\n');
  return true;
}

// Merges an imported duplicate-`en` row into an existing card WITHOUT creating a duplicate card
// and WITHOUT touching SM-2 progressMap, due dates, status, or favorite:
// - Backfills missing optional fields (pronAr, audioUrl, etc.).
// - If incoming topic / msa / iraqi / note introduces a new meaning or context not already on the card,
//   appends a concise deduplicated line into `prev.note`:
//   "سياق آخر (<topic>): <msa> / <iraqi>" (+ " — <note>" when an imported note is present).
function mergeImportedCardContext(prev, r, forceTopic = null) {
  if (!prev || !r || typeof r !== 'object') return false;

  const rawIncTopic = String(forceTopic || (r.topic !== undefined && r.topic !== null ? r.topic : '')).trim();
  const incMsa = String(r.msa ?? '').trim();
  const incIraqi = String(r.iraqi ?? '').trim();
  const rawIncNote = String(r.note ?? '').trim();

  const curTopicCmp = normalizeContextCmp(prev.topic);
  const incTopicCmp = normalizeContextCmp(rawIncTopic);
  const curMsaCmp = normalizeContextCmp(prev.msa);
  const incMsaCmp = normalizeContextCmp(incMsa);
  const curIraqiCmp = normalizeContextCmp(prev.iraqi);
  const incIraqiCmp = normalizeContextCmp(incIraqi);

  const incNoteLines = rawIncNote
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);
  const preformattedCtxLines = [];
  const plainIncNotes = [];
  incNoteLines.forEach(line => {
    if (/^سياق\s+[آاأ]خر\b/.test(line)) preformattedCtxLines.push(line);
    else plainIncNotes.push(line);
  });

  const existingNoteLinesCmp = new Set(
    String(prev.note ?? '')
      .split(/\r?\n/)
      .map(l => normalizeContextCmp(l))
      .filter(Boolean)
  );

  const hasNewTopic = !!(incTopicCmp && !GENERIC_IMPORT_TOPICS.has(incTopicCmp) && incTopicCmp !== curTopicCmp);
  const hasNewMsa = !!(incMsaCmp && incMsaCmp !== curMsaCmp);
  const hasNewIraqi = !!(incIraqiCmp && curIraqiCmp && incIraqiCmp !== curIraqiCmp);
  const hasAlternateSenseOrTopic = hasNewTopic || hasNewMsa || hasNewIraqi;

  let changed = false;

  // 1. Backfill missing fields. When incoming row represents a different meaning/topic, only backfill
  //    headword-level fields (pronAr, audioUrl, etc.) so primary `iraqi`/`note` stay aligned with primary `msa`.
  if (hasAlternateSenseOrTopic) {
    const headwordFields = {
      pronAr: r.pronAr,
      ipa: r.ipa,
      audioUrl: r.audioUrl,
      pos: r.pos,
      level: r.level,
      group: r.group,
      example: r.example,
      meanings: r.meanings,
      kind: r.kind,
      role: r.role,
      formula: r.formula,
      examples: r.examples,
      exampleAudioUrls: r.exampleAudioUrls
    };
    if (fillMissingCardTextFields(prev, headwordFields, true)) changed = true;
  } else {
    const sameContextFields = Object.assign({}, r);
    if (preformattedCtxLines.length) {
      sameContextFields.note = plainIncNotes.join('\n');
    }
    if (fillMissingCardTextFields(prev, sameContextFields, true)) {
      changed = true;
      existingNoteLinesCmp.clear();
      String(prev.note ?? '')
        .split(/\r?\n/)
        .map(l => normalizeContextCmp(l))
        .filter(Boolean)
        .forEach(c => existingNoteLinesCmp.add(c));
    }
  }

  // 2. Append formatted alternate-context line if topic/msa/iraqi differs or a new distinct note exists.
  const curNoteHasContent = existingNoteLinesCmp.size > 0;
  const remainingPlainNotes = plainIncNotes.filter(line => {
    const cmp = normalizeContextCmp(line);
    return cmp && !existingNoteLinesCmp.has(cmp) && cmp !== curMsaCmp && cmp !== curIraqiCmp;
  });

  if (hasAlternateSenseOrTopic || (curNoteHasContent && remainingPlainNotes.length > 0)) {
    const topicLabel = rawIncTopic || String(prev.topic || '').trim();
    const header = topicLabel ? `سياق آخر (${topicLabel})` : 'سياق آخر';

    let meaningPart = '';
    if (incMsa && incIraqi && incIraqiCmp !== incMsaCmp) {
      meaningPart = `${incMsa} / ${incIraqi}`;
    } else {
      meaningPart = incMsa || incIraqi;
    }

    const noteSuffix = remainingPlainNotes.join(' — ');
    const body = (meaningPart && noteSuffix) ? `${meaningPart} — ${noteSuffix}` : (meaningPart || noteSuffix);

    if (body) {
      const formattedLine = `${header}: ${body}`;
      if (appendUniqueNoteLine(prev, formattedLine)) {
        changed = true;
      }
    }
  }

  // 3. Preserve any pre-formatted "سياق آخر (...)" lines carried inside r.note without duplication.
  preformattedCtxLines.forEach(ctxLine => {
    if (appendUniqueNoteLine(prev, ctxLine)) {
      changed = true;
    }
  });

  if (changed) {
    prev.updatedAt = Date.now();
  }
  return changed;
}

function mergeDuplicateMeta(prev, r, forceTopic = null) {
  if (!prev) return false;
  const updated = mergeImportedCardContext(prev, r, forceTopic);
  if (!hasSm2Schedule(prev)) { prev.status = 'new'; prev.inReview = false; }
  return updated;
}

// The dropdown section is only the DEFAULT; per-item `section`/`sec` in the JSON overrides it.
function handleImportFile(event, sec) {
  const f = event.target.files?.[0];
  try { event.target.value = ''; } catch {}
  if (!f) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const text = String(reader.result || '').trim();
      const defSec = AUTO_IMPORT_SECTIONS.includes(sec) ? sec : 'sentences';
      const existingMap = buildArchiveEnMap();
      const addedBySec = {};
      let added = 0;
      let updated = 0;
      let skipped = 0;
      const now = Date.now();
      const looksLikeJson = f.name.toLowerCase().endsWith('.json') || text.startsWith('[') || text.startsWith('{');
      if (looksLikeJson) {
        const parsedJson = JSON.parse(text);
        if (isContentPackPayload(parsedJson)) {
          mergeContentPackPayload(parsedJson, f.name);
          return;
        }
        const rows = normalizeAutoImportPayload(parsedJson, defSec);
        (rows || []).forEach(({ sec: tSec, row: r, forceTopic }, i) => {
          if (!r || !r.en || !r.msa) return;
          const cleanEn = String(r.en).trim();
          const norm = normalizeEnKey(cleanEn);
          if (!norm) return;
          if (existingMap.has(norm)) {
            if (mergeDuplicateMeta(existingMap.get(norm), r, forceTopic)) updated++;
            else skipped++;
            return;
          }
          const obj = buildImportedObject(r, cleanEn, `${tSec[0]}_${now}_${i}`, pickImportTopic(r, forceTopic), false);
          existingMap.set(norm, obj);
          (addedBySec[tSec] = addedBySec[tSec] || []).push(obj);
          added++;
        });
      } else {
        text.split(/\r?\n/).forEach((line, i) => {
          const parts = line.split(/[,|\t]/);
          if (parts.length >= 2 && parts[0].trim() && parts[1].trim()) {
            const cleanEn = parts[0].trim();
            const norm = normalizeEnKey(cleanEn);
            if (!norm) return;
            if (existingMap.has(norm)) {
              const prev = existingMap.get(norm);
              const csvRow = {
                en: cleanEn,
                msa: parts[1].trim(),
                iraqi: (parts[2] || '').trim(),
                topic: '',
                note: (parts[3] || '').trim()
              };
              if (mergeDuplicateMeta(prev, csvRow, null)) updated++;
              else skipped++;
              return;
            }
            const obj = { id: `${defSec[0]}_${now}_${i}`, en: cleanEn, msa: parts[1].trim(), iraqi: (parts[2] || '').trim(), topic: 'مستورد', note: (parts[3] || '').trim(), favorite: false, status: 'new', inReview: false, updatedAt: now };
            existingMap.set(norm, obj);
            (addedBySec[defSec] = addedBySec[defSec] || []).push(obj);
            added++;
          }
        });
      }
      Object.entries(addedBySec).forEach(([s, arr]) => items[s].unshift(...arr));
      registerImportedTopicsMap(addedBySec);
      lastImportReport = { sec: defSec, added, updated, skipped, fileName: f.name };
      persistItems();
      render();
      const updTag = updated > 0 ? ` • حُدِّث/دُمج ${updated}` : '';
      showToast(`تم الاستيراد: أُضيف ${added}${updTag} • تخطّي ${skipped} مكرر ✓`, 4200);
    } catch { showToast('تعذّر قراءة الملف — تأكد من الصيغة.'); }
  };
  reader.readAsText(f);
}


function getStoredContentVersion() {
  try {
    const v = parseInt(localStorage.getItem(LS_KEYS.contentVersion) || '0', 10);
    return Number.isFinite(v) && v > 0 ? v : 0;
  } catch {
    return 0;
  }
}

function setStoredContentVersion(ver) {
  const n = Math.max(1, Math.floor(Number(ver) || 1));
  try { localStorage.setItem(LS_KEYS.contentVersion, String(n)); } catch {}
  return n;
}

function sanitizePackCard(it, sec) {
  if (!it || typeof it !== 'object') return null;

  if (sec === 'tenses') {
    const rawId = String(it.id || '').trim();
    const hasExamples = (Array.isArray(it.examples) && it.examples.length > 0)
      || (it.examples && typeof it.examples === 'object' && !Array.isArray(it.examples) && Object.keys(it.examples).length > 0);
    const hasGrammarContent = !!(
      String(it.title || '').trim()
      || String(it.titleAr || '').trim()
      || String(it.summaryAr || '').trim()
      || String(it.en || '').trim()
      || hasExamples
    );
    const hasLegacyFlat = !!(String(it.en || '').trim() && String(it.msa || '').trim());
    if (!((rawId && hasGrammarContent) || hasLegacyFlat)) return null;

    const card = {
      id: sanitizeId(it.id, 't')
    };
    const strKeys = ['category', 'level', 'title', 'titleAr', 'summaryAr', 'noteAr', 'en', 'msa', 'iraqi', 'topic', 'group', 'note', 'pronAr', 'ipa', 'audioUrl', 'pos', 'kind', 'role'];
    strKeys.forEach(k => {
      if (it[k] !== undefined && it[k] !== null && String(it[k]).trim()) {
        card[k] = String(it[k]).trim();
      }
    });
    if (it.formula !== undefined && it.formula !== null) {
      if (Array.isArray(it.formula)) {
        if (it.formula.length) card.formula = safeDeepClone(it.formula, []);
      } else if (String(it.formula).trim()) {
        card.formula = String(it.formula).trim();
      }
    }
    if (Array.isArray(it.examples)) {
      const ex = it.examples
        .map(x => (x && typeof x === 'object') ? safeDeepClone(x, null) : String(x || '').trim())
        .filter(Boolean);
      if (ex.length) card.examples = ex;
    } else if (it.examples && typeof it.examples === 'object' && Object.keys(it.examples).length) {
      card.examples = safeDeepClone(it.examples, {});
    }
    if (it.example !== undefined && it.example !== null) {
      if (typeof it.example === 'string') {
        if (it.example.trim()) card.example = it.example.trim();
      } else if (typeof it.example === 'object') {
        card.example = safeDeepClone(it.example, {});
      }
    }
    if (Array.isArray(it.linkedIds)) card.linkedIds = safeDeepClone(it.linkedIds, []);
    if (Array.isArray(it.drills)) card.drills = safeDeepClone(it.drills, []);
    if (Array.isArray(it.exampleAudioUrls)) {
      const eau = it.exampleAudioUrls.map(x => String(x || '').trim());
      if (eau.some(Boolean)) card.exampleAudioUrls = eau;
    }
    return card;
  }

  if (!it.en || !it.msa) return null;
  const card = {
    id: sanitizeId(it.id, sec[0]),
    en: String(it.en).trim(),
    msa: String(it.msa).trim(),
    iraqi: String(it.iraqi || '').trim(),
    topic: String(it.topic || 'عام').trim() || 'عام',
    note: String(it.note || '').trim()
  };
  if (!card.en || !card.msa) return null;
  if (it.pronAr !== undefined && String(it.pronAr).trim()) card.pronAr = String(it.pronAr).trim();
  if (it.ipa !== undefined && String(it.ipa).trim()) card.ipa = String(it.ipa).trim();
  if (it.audioUrl !== undefined && String(it.audioUrl).trim()) card.audioUrl = String(it.audioUrl).trim();
  if (it.pos !== undefined && String(it.pos).trim()) card.pos = String(it.pos).trim();
  if (it.level !== undefined && String(it.level).trim()) card.level = String(it.level).trim();
  if (it.group !== undefined && String(it.group).trim()) card.group = String(it.group).trim();
  if (it.example !== undefined && it.example !== null) {
    if (typeof it.example === 'string') {
      if (it.example.trim()) card.example = it.example.trim();
    } else if (typeof it.example === 'object') {
      card.example = safeDeepClone(it.example, {});
    }
  }
  if (Array.isArray(it.meanings)) {
    const ms = it.meanings.filter(Boolean);
    if (ms.length) card.meanings = safeDeepClone(ms, []);
  } else if (it.meanings !== undefined && String(it.meanings).trim()) {
    card.meanings = String(it.meanings).trim();
  }
  if (it.kind !== undefined && String(it.kind).trim()) card.kind = String(it.kind).trim();
  if (it.role !== undefined && String(it.role).trim()) card.role = String(it.role).trim();
  if (it.formula !== undefined && String(it.formula).trim()) card.formula = String(it.formula).trim();
  if (Array.isArray(it.examples)) {
    const ex = it.examples
      .map(x => (x && typeof x === 'object') ? safeDeepClone(x, null) : String(x || '').trim())
      .filter(Boolean);
    if (ex.length) card.examples = ex;
  } else if (it.examples && typeof it.examples === 'object' && Object.keys(it.examples).length) {
    card.examples = safeDeepClone(it.examples, {});
  }
  if (Array.isArray(it.exampleAudioUrls)) {
    const eau = it.exampleAudioUrls.map(x => String(x || '').trim());
    if (eau.some(Boolean)) card.exampleAudioUrls = eau;
  }
  return card;
}

function sanitizePackDialogue(d) {
  if (!d) return null;
  // Backward compatibility: allow flat single-line object or structured dialogue
  const rawTitle = String(d.title || d.arabicTitle || d.topic || '').trim();
  const rawLines = Array.isArray(d.lines)
    ? d.lines
    : (d.en ? [{ speaker: d.speaker || 'A', name: d.name || d.speaker || 'A', gender: d.gender, en: d.en, msa: d.msa, iraqi: d.iraqi, pronAr: d.pronAr, ar: d.ar }] : []);
  if (!rawTitle && !rawLines.length) return null;
  const title = rawTitle || 'Dialogue';
  const normGroup = typeof normalizeSentenceGroup === 'function' ? normalizeSentenceGroup(d.group) : String(d.group || '').trim();
  const rawLv = String(d.level || '').trim().toUpperCase();
  const level = /^(A1|A2|B1|B2|C1)$/.test(rawLv) ? rawLv : '';
  const cleanDlg = {
    id: sanitizeId(d.id, 'd'),
    title,
    arabicTitle: String(d.arabicTitle || '').trim(),
    group: (normGroup && typeof SENTENCE_GROUP_SET !== 'undefined' && SENTENCE_GROUP_SET.has(normGroup)) ? normGroup : '',
    topic: String(d.topic || 'عام').trim() || 'عام',
    level,
    setting: String(d.setting || '').trim(),
    note: String(d.note || '').trim(),
    lines: rawLines
      .filter(l => l && l.en)
      .map(l => {
        const msaTxt = String(l.msa || '').trim();
        const arTxt = String(l.ar || msaTxt).trim();
        const cleanLine = {
          speaker: String(l.speaker || 'A').trim() || 'A',
          name: String(l.name || l.speaker || 'A').trim() || 'A',
          en: String(l.en).trim(),
          ar: arTxt
        };
        if (msaTxt) cleanLine.msa = msaTxt;
        const iraqiTxt = String(l.iraqi || '').trim();
        if (iraqiTxt) cleanLine.iraqi = iraqiTxt;
        const pronArTxt = String(l.pronAr || '').trim();
        if (pronArTxt) cleanLine.pronAr = pronArTxt;
        const rawG = String(l.gender ?? '').trim().toLowerCase();
        if (rawG === 'male' || rawG === 'm') cleanLine.gender = 'M';
        else if (rawG === 'female' || rawG === 'f') cleanLine.gender = 'F';
        else if (rawG === 'unknown') cleanLine.gender = 'unknown';
        if (l.audioUrl !== undefined && String(l.audioUrl).trim()) {
          cleanLine.audioUrl = String(l.audioUrl).trim();
        }
        return cleanLine;
      }),
    newWords: (Array.isArray(d.newWords) ? d.newWords : [])
      .filter(w => w && w.en && w.msa)
      .map(w => ({
        en: String(w.en).trim(),
        pos: String(w.pos || '').trim(),
        msa: String(w.msa).trim(),
        iraqi: String(w.iraqi || '').trim()
      })),
    phrases: (Array.isArray(d.phrases) ? d.phrases : [])
      .filter(p => p && p.en && p.msa)
      .map(p => ({
        en: String(p.en).trim(),
        msa: String(p.msa).trim()
      })),
    languageFocus: String(d.languageFocus || '').trim()
  };
  if (!cleanDlg.group && typeof resolveDialogueGroup === 'function') {
    const resolved = resolveDialogueGroup(cleanDlg);
    if (resolved && resolved !== SENTENCE_FALLBACK_GROUP) cleanDlg.group = resolved;
  }
  return cleanDlg;
}

function buildContentOnlyPackPayload(contentVersion) {
  const cleanItems = {
    sentences: (items.sentences || []).map(it => sanitizePackCard(it, 'sentences')).filter(Boolean),
    words: (items.words || []).map(it => sanitizePackCard(it, 'words')).filter(Boolean),
    dialogues: (items.dialogues || []).map(sanitizePackDialogue).filter(Boolean),
    tenses: (items.tenses || []).map(it => sanitizePackCard(it, 'tenses')).filter(Boolean)
  };
  const topics = {};
  ['sentences', 'words', 'dialogues', 'tenses'].forEach(sec => {
    topics[sec] = [...new Set(cleanItems[sec].map(x => x.topic).filter(Boolean))];
  });
  const counts = {
    sentences: cleanItems.sentences.length,
    words: cleanItems.words.length,
    dialogues: cleanItems.dialogues.length,
    tenses: cleanItems.tenses.length
  };
  counts.total = counts.sentences + counts.words + counts.dialogues + counts.tenses;
  return {
    type: 'qabas-content-pack',
    app: APP_NAME,
    contentVersion,
    exportedAt: new Date().toISOString(),
    topics,
    counts,
    items: cleanItems
  };
}

function exportContentPackJson() {
  const nextVer = setStoredContentVersion(getStoredContentVersion() + 1);
  const payload = buildContentOnlyPackPayload(nextVer);
  const fileName = `qabas_content_pack_v${nextVer}_${todayIso()}.json`;
  downloadTextFile(fileName, JSON.stringify(payload, null, 2), 'application/json');
  lastContentPackReport = {
    mode: 'export',
    contentVersion: String(nextVer),
    added: 0,
    skipped: 0,
    total: payload.counts.total,
    fileName
  };
  if (currentView === 'settings') render();
  showToast(`تم تصدير حزمة المحتوى (v${nextVer} • ${payload.counts.total} عنصر — بدون التقدّم الشخصي) ✓`, 4200);
}

function buildSectionSharePayload(sec, topic = null) {
  const validSec = SECTION_META[sec] ? sec : 'sentences';
  const topicFilter = topic ? String(topic).trim().toLowerCase() : '';
  const sourceList = Array.isArray(items[validSec]) ? items[validSec] : [];
  const filtered = topicFilter
    ? sourceList.filter(it => String(it?.topic || 'عام').trim().toLowerCase() === topicFilter)
    : sourceList;

  const cleanList = filtered
    .map(it => {
      if (validSec === 'dialogues') {
        const d = sanitizePackDialogue(it);
        if (!d) return null;
        if (Array.isArray(d.lines)) d.lines.forEach(l => { delete l.audioUrl; });
        return d;
      }
      const c = sanitizePackCard(it, validSec);
      if (!c) return null;
      delete c.audioUrl;
      delete c.exampleAudioUrls;
      return c;
    })
    .filter(Boolean);

  const topicsList = [...new Set(cleanList.map(x => x.topic).filter(Boolean))];
  const cleanItems = { [validSec]: cleanList };
  return {
    type: 'qabas-content-pack',
    app: APP_NAME,
    contentVersion: getStoredContentVersion(),
    exportedAt: new Date().toISOString(),
    section: validSec,
    topic: topic ? String(topic).trim() : null,
    topics: { [validSec]: topicsList },
    counts: { [validSec]: cleanList.length, total: cleanList.length },
    items: cleanItems
  };
}

function shareOrExportSectionJsonFromBtn(btn) {
  if (!btn) return;
  const sec = btn.getAttribute('data-sec') || archiveSection;
  const topic = btn.getAttribute('data-topic') || null;
  shareOrExportSectionJson(sec, topic);
}

async function shareOrExportSectionJson(sec, topic = null) {
  const validSec = SECTION_META[sec] ? sec : 'sentences';
  const payload = buildSectionSharePayload(validSec, topic);
  const count = payload.counts.total || 0;
  if (!count) {
    showToast('لا توجد بطاقات في هذا القسم للمشاركة.');
    return false;
  }

  const secLabel = SECTION_META[validSec]?.label || validSec;
  const topicClean = topic ? String(topic).trim() : '';
  const safeSlug = (topicClean ? `${validSec}_${topicClean}` : validSec)
    .replace(/[^\p{L}\p{N}_-]+/gu, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48) || validSec;
  const fileName = `qabas_${safeSlug}_${todayIso()}.json`;
  const jsonStr = JSON.stringify(payload, null, 2);
  const shareTitle = topicClean ? `${APP_NAME} — ${secLabel} (${topicClean})` : `${APP_NAME} — ${secLabel}`;

  try {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof File === 'function') {
      const file = new File([jsonStr], fileName, { type: 'application/json' });
      const canShareFiles = (typeof navigator.canShare === 'function') ? navigator.canShare({ files: [file] }) : false;
      if (canShareFiles) {
        await navigator.share({
          title: shareTitle,
          text: `${shareTitle} (${count} بطاقة)`,
          files: [file]
        });
        showToast(`تمت مشاركة القسم (${count} بطاقة) ✓`, 3200);
        return true;
      }
    }
  } catch (err) {
    if (err && err.name === 'AbortError') return false;
  }

  downloadTextFile(fileName, jsonStr, 'application/json');
  showToast(`تم تصدير القسم (${count} بطاقة — بدون التقدّم أو الصوتيات) ✓`, 3800);
  return true;
}

function isContentPackPayload(p) {
  return !!(
    p &&
    typeof p === 'object' &&
    !Array.isArray(p) &&
    (p.type === 'qabas-content-pack' || p.contentVersion !== undefined) &&
    !p.progressMap &&
    !p.stats
  );
}

function mergeContentPackPayload(parsed, fileName = 'content_pack.json', opts = {}) {
  if (!parsed || typeof parsed !== 'object') {
    showToast('صيغة حزمة المحتوى غير مدعومة.');
    return false;
  }
  const existingMap = buildArchiveEnMap();
  const usedIds = new Set();
  Object.values(items).forEach(arr => (arr || []).forEach(x => x && x.id && usedIds.add(x.id)));

  let added = 0;
  let updated = 0;
  let skipped = 0;
  const now = Date.now();
  const addedBySec = { sentences: [], words: [], tenses: [] };
  const addedDialogues = [];

  const rawContainer = (!Array.isArray(parsed) && parsed.sections && typeof parsed.sections === 'object' && !Array.isArray(parsed.sections))
    ? parsed.sections
    : ((!Array.isArray(parsed) && parsed.items && typeof parsed.items === 'object' && !Array.isArray(parsed.items))
      ? parsed.items
      : (!Array.isArray(parsed) ? parsed : null));

  const hasSectionBuckets = !!(
    rawContainer &&
    ['sentences', 'words', 'tenses', 'dialogues', 'academic'].some(k => Array.isArray(rawContainer[k]))
  );

  if (hasSectionBuckets) {
    const packClone = {};
    ['sentences', 'words', 'tenses', 'dialogues', 'academic'].forEach(k => {
      if (Array.isArray(rawContainer[k])) packClone[k] = safeDeepClone(rawContainer[k], []);
    });
    migrateLegacyAcademicItems(packClone, false);

    ['sentences', 'words'].forEach(sec => {
      (packClone[sec] || []).forEach((r, idx) => {
        if (!r || !r.en || !r.msa) return;
        const cleanEn = String(r.en).trim();
        const norm = normalizeEnKey(cleanEn);
        if (!norm) return;
        if (existingMap.has(norm)) {
          if (mergeImportedCardContext(existingMap.get(norm), r, null)) updated++;
          else skipped++;
          return;
        }
        let id = r.id ? sanitizeId(r.id, sec[0]) : `${sec[0]}_${now}_cp_${idx}`;
        if (usedIds.has(id)) id = `${sec[0]}_${now}_cp_${added}_${idx}`;
        usedIds.add(id);
        const obj = buildImportedObject(r, cleanEn, id, pickImportTopic(r, null), false);
        existingMap.set(norm, obj);
        addedBySec[sec].push(obj);
        added++;
      });
    });

    const existingTensesById = new Map();
    const existingTensesByKey = new Map();
    (items.tenses || []).forEach(t => {
      if (!t) return;
      if (t.id) existingTensesById.set(String(t.id).trim(), t);
      const k = normalizeEnKey(t.en || t.title || '');
      if (k && !existingTensesByKey.has(k)) existingTensesByKey.set(k, t);
    });
    (packClone.tenses || []).forEach((r, idx) => {
      const cleanTense = sanitizePackCard(r, 'tenses');
      if (!cleanTense) return;
      const normKey = normalizeEnKey(cleanTense.en || cleanTense.title || '');
      const existing = existingTensesById.get(cleanTense.id) || (normKey ? existingTensesByKey.get(normKey) : null);
      if (existing) {
        if (fillMissingCardTextFields(existing, cleanTense)) updated++;
        else skipped++;
        return;
      }
      let id = cleanTense.id;
      if (usedIds.has(id)) id = `t_${now}_cp_${added}_${idx}`;
      usedIds.add(id);
      const ts = (typeof r.updatedAt === 'number' && r.updatedAt > 0) ? Math.floor(r.updatedAt) : now;
      const obj = Object.assign({}, cleanTense, {
        id,
        favorite: false,
        status: 'new',
        inReview: false,
        updatedAt: ts
      });
      existingTensesById.set(id, obj);
      if (normKey) existingTensesByKey.set(normKey, obj);
      if (cleanTense.en) {
        const normEn = normalizeEnKey(cleanTense.en);
        if (normEn) existingMap.set(normEn, obj);
      }
      addedBySec.tenses.push(obj);
      added++;
    });

    (packClone.dialogues || []).forEach((d, idx) => {
      const cleanDlg = sanitizePackDialogue(d);
      if (!cleanDlg) return;
      const ts = (typeof d.updatedAt === 'number' && d.updatedAt > 0) ? Math.floor(d.updatedAt) : now;
      const normTitle = normalizeEnKey(cleanDlg.title);
      const existingDlg = (items.dialogues || []).find(x => normalizeEnKey(x.title) === normTitle);
      if (existingDlg) {
        if (fillMissingDialogueLineFields(existingDlg, cleanDlg)) updated++;
        else {
          if (!(typeof existingDlg.updatedAt === 'number' && existingDlg.updatedAt > 0)) {
            existingDlg.updatedAt = ts;
          }
          skipped++;
        }
        return;
      }
      if (addedDialogues.some(x => normalizeEnKey(x.title) === normTitle)) {
        skipped++;
        return;
      }
      let id = cleanDlg.id;
      if (usedIds.has(id)) id = `d_${now}_cp_${idx}`;
      usedIds.add(id);
      cleanDlg.id = id;
      cleanDlg.favorite = false;
      cleanDlg.audioId = null;
      cleanDlg.updatedAt = ts;
      addedDialogues.push(cleanDlg);
      added++;
    });
  } else {
    const rows = normalizeAutoImportPayload(parsed);
    if (!rows) {
      showToast('صيغة حزمة المحتوى غير مدعومة.');
      return false;
    }
    rows.forEach(({ sec, row: r, forceTopic }, idx) => {
      if (!r || !r.en || !r.msa) return;
      const cleanEn = String(r.en).trim();
      const norm = normalizeEnKey(cleanEn);
      if (!norm) return;
      if (existingMap.has(norm)) {
        if (mergeImportedCardContext(existingMap.get(norm), r, forceTopic)) updated++;
        else skipped++;
        return;
      }
      let id = r.id ? sanitizeId(r.id, sec[0]) : `${sec[0]}_${now}_cp_${idx}`;
      if (usedIds.has(id)) id = `${sec[0]}_${now}_cp_${added}_${idx}`;
      usedIds.add(id);
      const obj = buildImportedObject(r, cleanEn, id, pickImportTopic(r, forceTopic), false);
      existingMap.set(norm, obj);
      (addedBySec[sec] = addedBySec[sec] || []).push(obj);
      added++;
    });
  }

  ['sentences', 'words', 'tenses'].forEach(sec => {
    if (!Array.isArray(items[sec])) items[sec] = [];
    if (addedBySec[sec] && addedBySec[sec].length) {
      items[sec].push(...addedBySec[sec]);
    }
  });
  if (!Array.isArray(items.dialogues)) items.dialogues = [];
  if (addedDialogues.length) {
    items.dialogues.push(...addedDialogues);
  }
  registerImportedTopicsMap(addedBySec, addedDialogues);

  let verLabel = '';
  if (parsed && !Array.isArray(parsed) && parsed.contentVersion !== undefined && parsed.contentVersion !== null && String(parsed.contentVersion).trim() !== '') {
    verLabel = String(parsed.contentVersion).trim().slice(0, 32);
    const numVer = Number(verLabel);
    if (Number.isFinite(numVer) && numVer > getStoredContentVersion()) {
      setStoredContentVersion(Math.floor(numVer));
    }
  }

  persistItems();
  lastContentPackReport = {
    mode: 'import',
    contentVersion: verLabel,
    added,
    updated,
    skipped,
    total: added + updated + skipped,
    fileName
  };
  lastImportReport = { sec: 'pack', added, updated, skipped, fileName };
  render();
  const verTag = verLabel ? ` (v${verLabel})` : '';
  const updTag = updated > 0 ? ` • حُدِّث/دُمج ${updated}` : '';
  if (!opts.silentToast) {
    showToast(`تحديث المحتوى${verTag}: أُضيف ${added} جديد${updTag} • تخطّي ${skipped} مكرر — دون المساس بتقدّمك ✓`, 4600);
  }
  return { ok: true, added, updated, skipped, contentVersion: verLabel };
}

function handleImportContentPackJson(event) {
  const f = event.target.files?.[0];
  try { event.target.value = ''; } catch {}
  if (!f) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result || '').trim());
      mergeContentPackPayload(parsed, f.name);
    } catch {
      showToast('تعذّر قراءة ملف حزمة المحتوى JSON — تحقق من سلامة الملف.');
    }
  };
  reader.readAsText(f);
}

function readGrammarLocalJson(key, fallbackVal) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallbackVal;
    const parsed = JSON.parse(raw);
    return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : fallbackVal;
  } catch {
    return fallbackVal;
  }
}

function exportBackupJson() {
  const qabas_grammar_progress = readGrammarLocalJson('qabas_grammar_progress', {});
  const qabas_grammar_placement_v1 = readGrammarLocalJson('qabas_grammar_placement_v1', null);
  const qabas_mnemonics_v1 = typeof readCurrentMnemonicsMap === 'function'
    ? readCurrentMnemonicsMap()
    : readGrammarLocalJson('qabas_mnemonics_v1', {});
  const qabas_retention_log_v1 = typeof pruneRetentionLogMap === 'function'
    ? pruneRetentionLogMap(typeof loadRetentionLog === 'function' ? loadRetentionLog() : readGrammarLocalJson('qabas_retention_log_v1', {}), 90)
    : readGrammarLocalJson('qabas_retention_log_v1', {});
  const payload = {
    app: APP_NAME,
    version: APP_VERSION,
    exportedAt: new Date().toISOString(),
    items,
    progressMap,
    settings,
    stats,
    customSessions,
    qabas_grammar_progress,
    qabas_grammar_placement_v1,
    qabas_mnemonics_v1,
    qabas_retention_log_v1
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = `qabas_backup_${todayIso()}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast('تم تصدير النسخة الاحتياطية (مفتاح API مستثنى للأمان) ✓');
}

function isFullBackupPayload(p) {
  return !!(p && typeof p === 'object' && !Array.isArray(p) && !isContentPackPayload(p) && p.items && typeof p.items === 'object' && !Array.isArray(p.items));
}

// Settings -> comprehensive backup restore: items + progressMap + stats + settings + custom sessions + grammar progress (duplicate-safe merge).
function restoreFullBackup(parsed, fileName) {
  const bk = safeDeepClone(parsed.items, {});
  migrateLegacyAcademicItems(bk, false);
  const bProgress = (parsed.progressMap && typeof parsed.progressMap === 'object') ? parsed.progressMap : {};
  const existingMap = buildArchiveEnMap();
  const usedIds = new Set();
  Object.values(items).forEach(arr => (arr || []).forEach(x => x && x.id && usedIds.add(x.id)));
  let added = 0, skipped = 0, progressRestored = 0;

  REVIEW_SECS.forEach(sec => {
    (Array.isArray(bk[sec]) ? bk[sec] : []).forEach(it => {
      if (!it || !it.en) return;
      const norm = normalizeEnKey(it.en);
      if (!norm) return;
      const prev = existingMap.get(norm);
      if (prev) {
        if (!hasSm2Schedule(prev) && bProgress[it.id]) {
          progressMap[prev.id] = bProgress[it.id];
          prev.status = 'review';
          prev.inReview = true;
          progressRestored++;
        }
        skipped++;
        return;
      }
      const clone = safeDeepClone(it, null);
      if (!clone) return;
      let id = sanitizeId(clone.id, sec[0]);
      if (usedIds.has(id)) id = `${id}_r${Date.now().toString(36)}${added}`;
      usedIds.add(id);
      clone.id = id;
      if (bProgress[it.id]) { progressMap[id] = bProgress[it.id]; progressRestored++; }
      existingMap.set(norm, clone);
      items[sec].push(clone);
      added++;
    });
  });

  (Array.isArray(bk.dialogues) ? bk.dialogues : []).forEach(d => {
    if (!d || !d.title) return;
    const dup = (items.dialogues || []).some(x => x.id === d.id || normalizeEnKey(x.title) === normalizeEnKey(d.title));
    if (dup) { skipped++; return; }
    const clone = safeDeepClone(d, null);
    if (!clone) return;
    clone.id = sanitizeId(clone.id, 'd');
    if (usedIds.has(clone.id)) clone.id = `${clone.id}_r${Date.now().toString(36)}`;
    usedIds.add(clone.id);
    items.dialogues.push(clone);
    added++;
  });

  const bs = parsed.stats && typeof parsed.stats === 'object' ? parsed.stats : null;
  if (bs) {
    stats.totalReviews = Math.max(Number(stats.totalReviews) || 0, Number(bs.totalReviews) || 0);
    stats.streak = Math.max(Number(stats.streak) || 0, Number(bs.streak) || 0);
    const hist = Object.assign({}, stats.history || {});
    Object.entries(bs.history || {}).forEach(([k, v]) => { hist[k] = Math.max(Number(hist[k]) || 0, Number(v) || 0); });
    stats.history = hist;
    if (String(bs.lastStudyDate || '') > String(stats.lastStudyDate || '')) {
      stats.lastStudyDate = bs.lastStudyDate;
      stats.reviewedToday = Number(bs.reviewedToday) || 0;
      stats.newToday = Number(bs.newToday) || 0;
    }
  }
  if (parsed.settings && typeof parsed.settings === 'object') {
    const clean = Object.assign({}, parsed.settings);
    delete clean.apiKey;
    Object.assign(settings, clean);
  }
  if (Array.isArray(parsed.customSessions)) {
    parsed.customSessions.forEach(s => {
      if (s && s.id && s.name && !customSessions.some(x => x.id === s.id)) {
        customSessions.push({ id: String(s.id), name: String(s.name), pinned: !!s.pinned, sections: Array.isArray(s.sections) ? s.sections : [], topics: Array.isArray(s.topics) ? s.topics : [] });
      }
    });
    persistCustomSessions();
  }
  if (parsed.qabas_grammar_progress && typeof parsed.qabas_grammar_progress === 'object' && !Array.isArray(parsed.qabas_grammar_progress)) {
    const currentGp = readGrammarLocalJson('qabas_grammar_progress', {});
    const mergedGp = Object.assign({}, currentGp);
    Object.entries(parsed.qabas_grammar_progress).forEach(([lessonId, entry]) => {
      if (!lessonId || !entry || typeof entry !== 'object') return;
      const existing = mergedGp[lessonId];
      if (!existing || (Number(entry.updatedAt) || 0) >= (Number(existing.updatedAt) || 0)) {
        mergedGp[lessonId] = entry;
      }
    });
    try { localStorage.setItem('qabas_grammar_progress', JSON.stringify(mergedGp)); } catch {}
  }
  if (parsed.qabas_grammar_placement_v1 && typeof parsed.qabas_grammar_placement_v1 === 'object' && !Array.isArray(parsed.qabas_grammar_placement_v1) && parsed.qabas_grammar_placement_v1.level) {
    const currentPl = readGrammarLocalJson('qabas_grammar_placement_v1', null);
    if (!currentPl || (Number(parsed.qabas_grammar_placement_v1.updatedAt) || 0) >= (Number(currentPl.updatedAt) || 0)) {
      try { localStorage.setItem('qabas_grammar_placement_v1', JSON.stringify(parsed.qabas_grammar_placement_v1)); } catch {}
    }
  }
  if (parsed.qabas_mnemonics_v1 && typeof parsed.qabas_mnemonics_v1 === 'object' && !Array.isArray(parsed.qabas_mnemonics_v1)) {
    const mergedMn = typeof readCurrentMnemonicsMap === 'function'
      ? readCurrentMnemonicsMap()
      : readGrammarLocalJson('qabas_mnemonics_v1', {});
    let mnChanged = false;
    Object.entries(parsed.qabas_mnemonics_v1).forEach(([rawId, rawText]) => {
      const id = String(rawId ?? '').trim();
      const cleaned = typeof rawText === 'string' ? rawText.trim().slice(0, 280) : '';
      if (!id || !cleaned) return;
      if (!mergedMn[id]) {
        mergedMn[id] = cleaned;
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
  if (parsed.qabas_retention_log_v1 && typeof parsed.qabas_retention_log_v1 === 'object' && !Array.isArray(parsed.qabas_retention_log_v1)) {
    const currentRet = typeof loadRetentionLog === 'function'
      ? loadRetentionLog()
      : readGrammarLocalJson('qabas_retention_log_v1', {});
    const mergedRet = Object.assign({}, currentRet);
    Object.entries(parsed.qabas_retention_log_v1).forEach(([dk, incEntry]) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dk) || !incEntry || typeof incEntry !== 'object') return;
      const curEntry = (mergedRet[dk] && typeof mergedRet[dk] === 'object') ? mergedRet[dk] : { pass: 0, fail: 0 };
      const pass = Math.max(Math.max(0, Math.floor(Number(curEntry.pass) || 0)), Math.max(0, Math.floor(Number(incEntry.pass) || 0)));
      const fail = Math.max(Math.max(0, Math.floor(Number(curEntry.fail) || 0)), Math.max(0, Math.floor(Number(incEntry.fail) || 0)));
      if (pass > 0 || fail > 0) mergedRet[dk] = { pass, fail };
    });
    const prunedRet = typeof pruneRetentionLogMap === 'function'
      ? pruneRetentionLogMap(mergedRet, 90)
      : mergedRet;
    if (typeof saveRetentionLog === 'function') saveRetentionLog(prunedRet);
    else { try { localStorage.setItem('qabas_retention_log_v1', JSON.stringify(prunedRet)); } catch {} }
  }
  persistItems();
  persistProgress();
  persistStats();
  persistSettings();
  applyTheme();
  scheduleNextDueRefresh();
  lastImportReport = { sec: 'backup', added, skipped, fileName };
  render();
  showToast(`استعادة شاملة: أُضيف ${added} • تخطّي ${skipped} مكرر • تقدّم مُستعاد ${progressRestored} ✓`, 5000);
}

function importBackupJsonText(rawText, fileName = 'imported.json') {
  try {
    const parsed = JSON.parse(String(rawText || '').trim());
    if (isContentPackPayload(parsed)) { return mergeContentPackPayload(parsed, fileName); }
    if (isFullBackupPayload(parsed)) { restoreFullBackup(parsed, fileName); return { ok: true, mode: 'backup' }; }
    const rows = normalizeAutoImportPayload(parsed);
    if (!rows) {
      showToast('صيغة ملف JSON غير مدعومة.');
      return { ok: false };
    }
    const existingMap = buildArchiveEnMap();
    const now = Date.now();
    let added = 0, updated = 0, skipped = 0;
    const addedBySec = {};
    rows.forEach(({ sec, row: r, forceTopic }, i) => {
      if (!r || !r.en || !r.msa) return;
      const cleanEn = String(r.en).trim();
      const norm = normalizeEnKey(cleanEn);
      if (!norm) return;
      if (existingMap.has(norm)) {
        if (mergeDuplicateMeta(existingMap.get(norm), r, forceTopic)) updated++;
        else skipped++;
        return;
      }
      const obj = buildImportedObject(r, cleanEn, `${sec[0]}_${now}_bk_${i}`, pickImportTopic(r, forceTopic), r.favorite);
      existingMap.set(norm, obj);
      (addedBySec[sec] = addedBySec[sec] || []).push(obj);
      added++;
    });
    Object.entries(addedBySec).forEach(([sec, arr]) => {
    if (!Array.isArray(items[sec])) items[sec] = [];
    items[sec].unshift(...arr);
  });
    registerImportedTopicsMap(addedBySec);
    lastImportReport = { sec: 'backup', added, updated, skipped, fileName };
    persistItems();
    render();
    const updTag = updated > 0 ? ` • حُدِّث/دُمج ${updated}` : '';
    showToast(`استيراد JSON: أُضيف ${added}${updTag} • تخطّي ${skipped} مكرر ✓`, 4500);
    return { ok: true, added, updated, skipped };
  } catch {
    showToast('تعذّر قراءة ملف JSON — تحقق من سلامة الملف.');
    return { ok: false };
  }
}

function handleImportBackupJson(event) {
  const f = event.target.files?.[0];
  try { event.target.value = ''; } catch {}
  if (!f) return;
  const reader = new FileReader();
  reader.onload = () => {
    importBackupJsonText(String(reader.result || ''), f.name);
  };
  reader.readAsText(f);
}

/*************************************************************************
 * 14b. AUTO-IMPORT FROM imports/ FOLDER (served by the local server)
 *      GET /imports/pending -> merge with duplicate prevention -> POST /imports/ack
 *************************************************************************/
const AUTO_IMPORT_SECTIONS = ['sentences', 'words', 'tenses'];

// Resolves a raw section name (also legacy «academic») to { sec, topic? }.
function resolveImportTarget(rowSec, defRaw, row) {
  for (const raw of [rowSec, defRaw]) {
    if (raw === undefined || raw === null || raw === '') continue;
    const s = String(raw).trim();
    if (AUTO_IMPORT_SECTIONS.includes(s)) return { sec: s, topic: null };
    const leg = resolveLegacySection(s, row);
    if (leg) return { sec: leg.sec, topic: leg.topic };
  }
  return { sec: 'sentences', topic: null };
}

// Accepts: [rows] | {section, items:[rows]} | {sentences:[..], words:[..], academic:[..]} | backup {items:{sentences:[..]}}
// Per-item `section`/`sec` overrides the default section (defaultSec).
function normalizeAutoImportPayload(data, defaultSec = 'sentences') {
  const out = [];
  const push = (row, defRaw) => {
    const t = resolveImportTarget(row && (row.section || row.sec), defRaw, row);
    out.push({ sec: t.sec, row, forceTopic: t.topic });
  };
  if (Array.isArray(data)) {
    data.forEach(row => push(row, defaultSec));
    return out;
  }
  if (!data || typeof data !== 'object') return null;
  if (Array.isArray(data.items)) {
    const def = data.section || data.sec || defaultSec;
    data.items.forEach(row => push(row, def));
    return out;
  }
  const map = (data.items && typeof data.items === 'object') ? data.items : data;
  let found = false;
  [...AUTO_IMPORT_SECTIONS, 'academic'].forEach(key => {
    if (Array.isArray(map[key])) {
      found = true;
      map[key].forEach(row => push(row, key));
    }
  });
  return found ? out : null;
}

async function checkAutoImports(opts = {}) {
  const force = !!(opts && opts.force);
  const startup = !!(opts && opts.startup);
  if (!force) {
    if (typeof canAutoProbeLocalServer === 'function' && !canAutoProbeLocalServer({ startup })) {
      return null;
    }
    if (typeof localTts !== 'undefined' && localTts.ok !== true) {
      return null;
    }
  }
  const baseUrl = (typeof getLocalServerBaseUrl === 'function')
    ? getLocalServerBaseUrl()
    : LOCAL_TTS_URL;
  let payload = null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 2500);
  try {
    const r = await fetch(baseUrl + '/imports/pending', { signal: ctrl.signal });
    if (!r.ok) return null;
    payload = await r.json();
  } catch { return null; } finally { clearTimeout(timer); }

  const files = Array.isArray(payload?.files) ? payload.files : [];
  let bad = Array.isArray(payload?.errors) ? payload.errors.length : 0;
  if (!files.length && !bad) return { added: 0, skipped: 0, moved: 0, bad: 0 };

  const existingMap = buildArchiveEnMap();
  const now = Date.now();
  const addedBySec = {};
  const addedObjs = [];
  const toAck = [];
  let added = 0, updated = 0, skipped = 0;

  files.forEach((f, fi) => {
    const rows = normalizeAutoImportPayload(f.data);
    if (!rows) { bad++; return; }
    rows.forEach(({ sec, row: r, forceTopic }, i) => {
      if (!r || !r.en || !r.msa) return;
      const cleanEn = String(r.en).trim();
      const norm = normalizeEnKey(cleanEn);
      if (!norm) return;
      if (existingMap.has(norm)) {
        const prev = existingMap.get(norm);
        if (prev && mergeDuplicateMeta(prev, r, forceTopic)) updated++;
        else skipped++;
        return;
      }
      const obj = buildImportedObject(r, cleanEn, `${sec[0]}_${now}_${fi}_${i}`, pickImportTopic(r, forceTopic), false);
      existingMap.set(norm, obj);
      (addedBySec[sec] = addedBySec[sec] || []).push(obj);
      addedObjs.push(obj);
      added++;
    });
    toAck.push(f.name);
  });

  Object.entries(addedBySec).forEach(([sec, arr]) => {
    if (!Array.isArray(items[sec])) items[sec] = [];
    items[sec].unshift(...arr);
  });
  if (!safeJsonSet(LS_KEYS.items, items)) {
    // storage failed: roll back in-memory additions and do NOT acknowledge (files stay in imports/)
    const ids = new Set(addedObjs.map(o => o.id));
    Object.keys(addedBySec).forEach(sec => { items[sec] = items[sec].filter(x => !ids.has(x.id)); });
    showToast('تعذّر حفظ الاستيراد التلقائي — بقيت الملفات في مجلد imports', 4500);
    return { added: 0, updated: 0, skipped, moved: 0, bad, failed: true };
  }
  registerImportedTopicsMap(addedBySec);

  let moved = 0;
  if (toAck.length) {
    try {
      const r = await fetchWithTimeout(baseUrl + '/imports/ack', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ files: toAck })
      }, 10000);
      if (r.ok) moved = ((await r.json()).moved || []).length;
    } catch {}
  }
  lastImportReport = { sec: 'auto', added, updated, skipped, fileName: `imports/ (${toAck.length} ملف)` };
  render();
  const updTag = updated > 0 ? ` • حُدِّث/دُمج ${updated}` : '';
  showToast(`استيراد تلقائي: أُضيف ${added}${updTag} • تخطّي ${skipped} مكرر • نُقل ${moved} ملف إلى done${bad ? ` • ${bad} ملف غير صالح` : ''} ✓`, 5000);
  return { added, updated, skipped, moved, bad };
}

