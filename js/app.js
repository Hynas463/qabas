/*************************************************************************
 * 9. NAVIGATION, DRAWER, THEME & TOAST
 *************************************************************************/
let toastTimer = null;
function showToast(msg, ms = 2600) {
  const wrap = document.getElementById('toastWrapper');
  const box = document.getElementById('toastBox');
  if (!wrap || !box) return;
  box.textContent = msg;
  wrap.classList.remove('opacity-0', 'pointer-events-none');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { wrap.classList.add('opacity-0', 'pointer-events-none'); }, ms);
}

function openDrawer() {
  document.getElementById('sideDrawer').classList.remove('translate-x-full');
  document.getElementById('drawerBackdrop').classList.remove('opacity-0', 'pointer-events-none');
  updateFavBadges();
}
function closeDrawer() {
  document.getElementById('sideDrawer').classList.add('translate-x-full');
  document.getElementById('drawerBackdrop').classList.add('opacity-0', 'pointer-events-none');
}

function applyTheme() {
  const isDark = settings.theme !== 'light';
  document.documentElement.classList.toggle('dark', isDark);
  const lbl = document.getElementById('drawerThemeLabel');
  const ico = document.getElementById('drawerThemeIcon');
  if (lbl) lbl.textContent = isDark ? 'تبديل إلى الوضع الفاتح' : 'تبديل إلى الوضع الداكن';
  if (ico) ico.textContent = isDark ? '☀️' : '🌙';
}
function toggleTheme() {
  settings.theme = settings.theme === 'light' ? 'dark' : 'light';
  persistSettings();
  applyTheme();
  showToast(settings.theme === 'light' ? 'تم تفعيل الوضع الفاتح ☀️' : 'تم تفعيل الوضع الداكن 🌙');
}

function updateOnlinePill() {
  const pill = document.getElementById('onlinePill');
  if (!pill) return;
  if (navigator.onLine) {
    pill.textContent = '● متصل / محلي';
    pill.className = 'px-2.5 py-1 rounded-full text-[11px] font-bold border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400';
  } else {
    pill.textContent = '● بدون إنترنت';
    pill.className = 'px-2.5 py-1 rounded-full text-[11px] font-bold border border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400';
  }
}

function countAllFavorites() {
  return Object.values(items).reduce((s, arr) => s + (arr || []).filter(x => x.favorite).length, 0);
}

function updateFavBadges() {
  const df = document.getElementById('drawerFavBadge');
  if (df) df.textContent = countAllFavorites();
}

function handleHeaderLeftAction() {
  if (currentView === 'home' || currentView === 'dictation' || currentView === 'archive' || currentView === 'settings') {
    openDrawer();
  } else if (currentView === 'section' && activeDialogueId) {
    activeDialogueId = null;
    render();
  } else if (currentView === 'section' && currentSectionTab === 'study' && studySession.active) {
    exitStudySession();
  } else {
    navigate('home');
  }
}

function navigate(view, param = null) {
  stopAutoListen();
  currentView = view;
  if (view === 'section') {
    currentSection = param || 'sentences';
    currentSectionTab = 'study';
    searchOpen = false;
    searchQuery = '';
    topicFilter = 'ALL_RANDOM';
    isShuffled = true;
    cachedShuffleKey = '';
    studyRenderLimit = PAGE_SIZE;
    studyModeView = 'topics';
    studySession = { active: false, sec: currentSection, topic: '', order: studyOrder, queueIds: [], idx: 0 };
    activeDialogueId = null;
  } else if (view === 'archive') {
    archiveRenderLimit = PAGE_SIZE;
  } else if (view === 'offline') {
    checkStorageStatus(false);
  } else if (view === 'globalReview') {
    startReview('all');
  } else if (view === 'dictation') {
    if (!dictState.initialized) startDictationSession(dictState.filter, dictState.level, false);
  }
  render();
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function updateHeaderAndNav() {
  const leftBtn = document.getElementById('headerLeftBtn');
  const titleEl = document.getElementById('headerTitle');
  const isMain = (currentView === 'home' || currentView === 'dictation' || currentView === 'archive' || currentView === 'settings');
  leftBtn.textContent = isMain ? '☰' : '→';

  if (currentView === 'home') titleEl.textContent = APP_NAME;
  else if (currentView === 'section') {
    titleEl.textContent = activeDialogueId ? 'تفاصيل المحادثة' : (SECTION_META[currentSection]?.label || APP_NAME);
  } else if (currentView === 'dictation') titleEl.textContent = 'الإملاء والتدريب';
  else if (currentView === 'archive') titleEl.textContent = 'الأرشيف والاستيراد';
  else if (currentView === 'settings') titleEl.textContent = 'الإعدادات';
  else if (currentView === 'offline') titleEl.textContent = 'التخزين بدون إنترنت';
  else if (currentView === 'stats') titleEl.textContent = 'الإحصائيات والتقدّم';
  else if (currentView === 'favorites') titleEl.textContent = 'المفضّلة الشاملة';
  else if (currentView === 'privacy') titleEl.textContent = 'الخصوصية والأمان';
  else if (currentView === 'globalReview') titleEl.textContent = 'المراجعة الشاملة';

  const nav = document.getElementById('bottomNav');
  if (currentView === 'section' && !activeDialogueId) {
    const dueCount = currentSection === 'dialogues' ? 0 : getDueItems(currentSection).length;
    const favCount = (items[currentSection] || []).filter(x => x.favorite).length;
    nav.innerHTML = `
      <div class="h-16 max-w-3xl mx-auto grid grid-cols-3 text-xs font-bold">
        <button onclick="currentSectionTab='study'; studySession.active=false; studyRenderLimit=PAGE_SIZE; render()" class="flex flex-col items-center justify-center gap-0.5 ${currentSectionTab==='study'?'text-teal-500':'text-slate-500 dark:text-[#94a3b8]'}"><span>📖</span><span>دراسة</span></button>
        <button onclick="currentSectionTab='review'; startReview('${currentSection}'); render()" class="relative flex flex-col items-center justify-center gap-0.5 ${currentSectionTab==='review'?'text-teal-500':'text-slate-500 dark:text-[#94a3b8]'}"><span>🧠</span><span>مراجعة</span>${dueCount>0?`<span class="absolute top-2 left-1/2 translate-x-3 px-1.5 rounded-full bg-rose-500 text-white text-[10px]">${dueCount}</span>`:''}</button>
        <button onclick="currentSectionTab='fav'; render()" class="relative flex flex-col items-center justify-center gap-0.5 ${currentSectionTab==='fav'?'text-teal-500':'text-slate-500 dark:text-[#94a3b8]'}"><span>⭐</span><span>المفضّلة</span>${favCount>0?`<span class="absolute top-2 left-1/2 translate-x-3 px-1.5 rounded-full bg-amber-500 text-slate-950 text-[10px]">${favCount}</span>`:''}</button>
      </div>
    `;
  } else {
    nav.innerHTML = `
      <div class="h-16 max-w-3xl mx-auto grid grid-cols-4 text-xs font-bold">
        <button id="navBtnHome" onclick="navigate('home')" class="flex flex-col items-center justify-center gap-0.5 ${currentView==='home'?'text-teal-500':'text-slate-500 dark:text-[#94a3b8]'}"><span>🏠</span><span>الرئيسية</span></button>
        <button id="navBtnDictation" onclick="navigate('dictation')" class="flex flex-col items-center justify-center gap-0.5 ${currentView==='dictation'?'text-teal-500':'text-slate-500 dark:text-[#94a3b8]'}"><span>✍️</span><span>الإملاء</span></button>
        <button id="navBtnArchive" onclick="navigate('archive')" class="flex flex-col items-center justify-center gap-0.5 ${currentView==='archive'?'text-teal-500':'text-slate-500 dark:text-[#94a3b8]'}"><span>🗂️</span><span>الأرشيف</span></button>
        <button id="navBtnSettings" onclick="navigate('settings')" class="flex flex-col items-center justify-center gap-0.5 ${currentView==='settings'?'text-teal-500':'text-slate-500 dark:text-[#94a3b8]'}"><span>⚙️</span><span>الإعدادات</span></button>
      </div>
    `;
  }
  updateFavBadges();
}

/*************************************************************************
 * 10. RENDER VIEWS
 *************************************************************************/
function render() {
  updateHeaderAndNav();
  const main = document.getElementById('mainContent');
  if (currentView === 'home') main.innerHTML = renderHome();
  else if (currentView === 'section') main.innerHTML = activeDialogueId ? renderDialogueDetail(activeDialogueId) : renderSection();
  else if (currentView === 'dictation') main.innerHTML = renderDictationTab();
  else if (currentView === 'globalReview') main.innerHTML = renderReviewUI('all');
  else if (currentView === 'archive') main.innerHTML = renderArchive();
  else if (currentView === 'offline') main.innerHTML = renderOffline();
  else if (currentView === 'settings') { main.innerHTML = renderSettings(); renderApiTestStatusBox(); }
  else if (currentView === 'stats') main.innerHTML = renderStats();
  else if (currentView === 'favorites') main.innerHTML = renderGlobalFavorites();
  else if (currentView === 'privacy') main.innerHTML = renderPrivacy();
  updateCacheDotsOnly();
}

function renderHome() {
  const dueAll = getDueItems('all').length;
  const totalItems = Object.values(items).reduce((s, a) => s + (a?.length || 0), 0);
  return `
    <div class="space-y-4 animate-fade">
      <div class="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] flex items-center justify-between gap-3">
        <div class="space-y-1">
          <div class="text-xs text-slate-500 dark:text-[#94a3b8] font-bold">مرحباً بك في قبس</div>
          <div class="text-xl sm:text-2xl font-extrabold">السلسلة: <span class="text-teal-500">${stats.streak} يوم</span></div>
          <div class="text-xs text-slate-500 dark:text-[#94a3b8]">${stats.reviewedToday} مراجعة اليوم • ${totalItems} عنصر محفوظ</div>
        </div>
        <button onclick="navigate('globalReview')" class="px-4 py-3 rounded-2xl bg-teal-500 text-slate-950 font-extrabold text-xs shrink-0 active:scale-95 transition">
          🧠 مراجعة شاملة<br/><span class="text-[11px] opacity-85">${dueAll} مستحقة</span>
        </button>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        ${Object.entries(SECTION_META).map(([key, m]) => {
          const cnt = (items[key] || []).length;
          const due = key === 'dialogues' ? 0 : getDueItems(key).length;
          return `
            <button onclick="navigate('section','${key}')" class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] hover:border-teal-500/50 text-right transition flex items-center justify-between gap-3 active:scale-[0.99]">
              <div class="flex items-center gap-3 min-w-0">
                <div class="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-[#1c2840] text-2xl flex items-center justify-center shrink-0">${m.icon}</div>
                <div class="min-w-0">
                  <div class="font-extrabold text-sm sm:text-base truncate">${m.label}</div>
                  <div class="text-xs text-slate-500 dark:text-[#94a3b8] truncate">${m.subtitle}</div>
                </div>
              </div>
              <div class="text-left shrink-0 space-y-1">
                <div class="text-xs font-extrabold text-teal-600 dark:text-teal-400">${cnt} عنصر</div>
                ${due > 0 ? `<div class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-500">${due} مستحقة</div>` : ''}
              </div>
            </button>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

function renderSection() {
  if (currentSectionTab === 'review') {
    if (currentSection === 'dialogues') {
      return `<div class="p-6 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-center text-sm font-bold text-slate-500">المراجعة المتباعدة مفعّلة للأقسام النصية (الجمل، الكلمات، القواعد، الدراسة).</div>`;
    }
    return renderReviewUI(currentSection);
  }
  if (currentSectionTab === 'fav') {
    const favs = (items[currentSection] || []).filter(x => x.favorite);
    if (!favs.length) return `<div class="p-8 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-center text-sm text-slate-500 font-bold">لا توجد عناصر مفضّلة في هذا القسم بعد.</div>`;
    return `<div class="space-y-3">${currentSection === 'dialogues' ? favs.map(renderDialogueSummaryCard).join('') : favs.map(it => renderStudyCard(currentSection, it)).join('')}</div>`;
  }
  if (currentSection === 'dialogues') {
    return `<div class="space-y-3 animate-fade">${(items.dialogues || []).map(renderDialogueSummaryCard).join('')}</div>`;
  }
  if (studySession.active && studySession.sec === currentSection) {
    return renderStudySessionView();
  }
  if (studyModeView === 'topics') {
    return renderStudyTopicsView();
  }

  // Study view with cached shuffle, debounced search, and pagination
  const topics = currentSection === 'tenses'
    ? (items.tenses || []).map(x => x.en).filter(Boolean)
    : [...new Set((items[currentSection] || []).map(x => x.topic).filter(Boolean))];
  const filtered = getFilteredStudyItems();
  const visible = filtered.slice(0, studyRenderLimit);
  const remaining = Math.max(0, filtered.length - visible.length);

  return `
    <div class="space-y-3.5 animate-fade">
      <div id="inlineAudioNoticeSlot"></div>
      <div class="flex items-center gap-2">
        <button onclick="studyModeView='topics'; render()" class="px-3 py-2 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 border border-teal-500/30 text-xs font-extrabold">📂 المواضيع</button>
        <button onclick="searchOpen=!searchOpen; render()" class="px-3 py-2 rounded-xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-xs font-bold">🔍 بحث</button>
        <button onclick="toggleStudyShuffle()" class="px-3 py-2 rounded-xl text-xs font-bold border ${isShuffled ? 'bg-teal-500/15 text-teal-600 dark:text-teal-400 border-teal-500/30' : 'bg-white dark:bg-[#131c2e] border-slate-200 dark:border-[#24324a]'}">🔀 خلط عشوائي</button>
        <button onclick="cycleSpeechRate()" class="speed-cycle-btn en-text px-2.5 py-2 rounded-xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-xs font-bold">${speechRate}x</button>
        <span id="studyCountBadge" class="mr-auto text-[11px] text-slate-400 font-bold">${filtered.length} عنصر</span>
      </div>
      ${searchOpen ? `<input id="sectionSearchInput" type="text" value="${escapeAttr(searchQuery)}" oninput="onStudySearchInput(this.value)" placeholder="ابحث بالإنجليزية أو العربية أو الموضوع..." class="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-sm focus:outline-none focus:border-teal-400" />` : ''}
      <div class="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        <button onclick="topicFilter='ALL_RANDOM'; isShuffled=true; cachedShuffleKey=''; studyRenderLimit=PAGE_SIZE; render()" class="shrink-0 px-3.5 py-1.5 rounded-full text-xs font-bold border ${topicFilter === 'ALL_RANDOM' ? 'bg-teal-500 text-slate-950 border-teal-500' : 'bg-white dark:bg-[#131c2e] border-slate-200 dark:border-[#24324a]'}">الكل (عشوائي)</button>
        ${topics.map(t => `<button data-topic-pill="${escapeAttr(t)}" onclick="topicFilter=this.getAttribute('data-topic-pill'); cachedShuffleKey=''; studyRenderLimit=PAGE_SIZE; render()" class="shrink-0 px-3.5 py-1.5 rounded-full text-xs font-bold border ${topicFilter === t ? 'bg-teal-500 text-slate-950 border-teal-500' : 'bg-white dark:bg-[#131c2e] border-slate-200 dark:border-[#24324a]'}">${escapeHtml(t)}</button>`).join('')}
      </div>
      <div id="studyCardsContainer" class="space-y-3">
        ${visible.map(it => renderStudyCard(currentSection, it)).join('')}
        ${remaining > 0 ? `<button onclick="studyRenderLimit+=${PAGE_SIZE}; updateStudyCardsOnly()" class="w-full py-3 rounded-2xl bg-white dark:bg-[#131c2e] border border-teal-500/35 text-teal-600 dark:text-teal-400 text-xs font-extrabold">تحميل المزيد (متبقي ${remaining})</button>` : ''}
      </div>
    </div>
  `;
}

function getSectionTopicsSummary(sec) {
  const list = items[sec] || [];
  const map = new Map();
  list.forEach(it => {
    const t = String(it.topic || 'عام').trim() || 'عام';
    if (!map.has(t)) map.set(t, { topic: t, total: 0, newCount: 0, reviewCount: 0 });
    const entry = map.get(t);
    entry.total += 1;
    if (isCardNew(it)) entry.newCount += 1;
    else entry.reviewCount += 1;
  });
  return Array.from(map.values());
}

function startStudySessionFromBtn(el, sec) {
  if (!el) return;
  const topic = el.getAttribute('data-study-topic') || '__ALL__';
  startStudySession(sec, topic);
}

function startStudySession(sec, topic) {
  TTSEngine.stop();
  const base = (items[sec] || []).filter(it => {
    if (!topic || topic === '__ALL__') return true;
    const t = String(it.topic || 'عام').trim() || 'عام';
    return t === topic;
  });
  if (!base.length) { showToast('لا توجد بطاقات في هذا الموضوع.'); return; }
  const ids = base.map(it => it.id);
  if (studyOrder === 'random') {
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
  }
  studySession = {
    active: true,
    sec,
    topic: topic === '__ALL__' ? 'كل المواضيع' : topic,
    order: studyOrder,
    queueIds: ids,
    idx: 0
  };
  render();
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function exitStudySession() {
  TTSEngine.stop();
  studySession.active = false;
  render();
}

function prevStudyCard() {
  if (!studySession.active || studySession.idx <= 0) return;
  TTSEngine.stop();
  studySession.idx -= 1;
  render();
}

function nextStudyCard() {
  if (!studySession.active || studySession.idx >= studySession.queueIds.length - 1) return;
  TTSEngine.stop();
  studySession.idx += 1;
  render();
}

function markCardStudied(sec, cardId) {
  const it = (items[sec] || []).find(x => x.id === cardId);
  if (!it || !isCardNew(it)) return;
  const firstDue = tomorrowIso();
  it.status = 'review';
  it.inReview = true;
  progressMap[cardId] = {
    reps: 0,
    interval: 1,
    ease: 2.5,
    due: firstDue,
    suspended: false,
    studiedAt: Date.now()
  };
  const t = todayIso();
  if (stats.lastStudyDate !== t) {
    stats.streak = stats.lastStudyDate === yesterdayIso() ? (stats.streak + 1) : 1;
    stats.lastStudyDate = t;
    stats.reviewedToday = 0;
    stats.newToday = 0;
  }
  stats.newToday = (stats.newToday || 0) + 1;
  persistItems();
  persistProgress();
  persistStats();
  render();
  showToast(`أُضيفت للمراجعة — أول موعد: غداً (${firstDue}) ✓`);
}

function renderStudyTopicsView() {
  const allList = items[currentSection] || [];
  const topicsSummary = getSectionTopicsSummary(currentSection);
  const totalNew = allList.filter(isCardNew).length;
  return `
    <div class="space-y-3.5 animate-fade">
      <div class="p-3.5 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-1.5 text-xs font-extrabold">
          <span class="text-slate-400">الترتيب:</span>
          <button onclick="studyOrder='sequential'; render()" class="px-3 py-1.5 rounded-xl border ${studyOrder === 'sequential' ? 'bg-teal-500 text-slate-950 border-teal-500' : 'bg-slate-100 dark:bg-[#1c2840] border-slate-200 dark:border-[#24324a]'}">🔢 بالترتيب</button>
          <button onclick="studyOrder='random'; render()" class="px-3 py-1.5 rounded-xl border ${studyOrder === 'random' ? 'bg-teal-500 text-slate-950 border-teal-500' : 'bg-slate-100 dark:bg-[#1c2840] border-slate-200 dark:border-[#24324a]'}">🔀 عشوائي</button>
        </div>
        <button onclick="studyModeView='list'; render()" class="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-xs font-bold">📋 عرض القائمة (${allList.length})</button>
      </div>

      ${!allList.length ? `
        <div class="p-8 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-center text-sm text-slate-500 font-bold">لا توجد بطاقات في هذا القسم بعد.</div>
      ` : `
        ${topicsSummary.length > 1 ? `
          <div class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-teal-500/35 flex items-center justify-between gap-3">
            <div class="space-y-1 min-w-0">
              <div class="font-extrabold text-sm sm:text-base truncate">📚 كل المواضيع</div>
              <div class="flex items-center gap-1.5 flex-wrap text-[11px] font-bold">
                <span class="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300">${allList.length} بطاقة</span>
                ${totalNew > 0 ? `<span class="px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-400">${totalNew} جديدة</span>` : `<span class="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500">✓ الكل في المراجعة</span>`}
              </div>
            </div>
            <button data-study-topic="__ALL__" onclick="startStudySessionFromBtn(this,'${currentSection}')" class="px-4 py-2.5 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold shrink-0 active:scale-95 transition">بدء الدراسة</button>
          </div>
        ` : ''}

        <div class="space-y-2.5">
          ${topicsSummary.map(t => `
            <div class="cv-row p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] flex items-center justify-between gap-3">
              <div class="space-y-1 min-w-0">
                <div class="font-extrabold text-sm sm:text-base truncate">${escapeHtml(t.topic)}</div>
                <div class="flex items-center gap-1.5 flex-wrap text-[11px] font-bold">
                  <span class="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300">${t.total} بطاقة</span>
                  ${t.newCount > 0 ? `<span class="px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-400">${t.newCount} جديدة</span>` : ''}
                  ${t.reviewCount > 0 ? `<span class="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500">${t.reviewCount} للمراجعة</span>` : ''}
                </div>
              </div>
              <button data-study-topic="${escapeAttr(t.topic)}" onclick="startStudySessionFromBtn(this,'${currentSection}')" class="px-4 py-2.5 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold shrink-0 active:scale-95 transition">بدء الدراسة</button>
            </div>
          `).join('')}
        </div>
      `}
    </div>
  `;
}

function renderStudySessionView() {
  const sec = studySession.sec;
  const map = new Map((items[sec] || []).map(x => [x.id, x]));
  const validIds = studySession.queueIds.filter(id => map.has(id));
  studySession.queueIds = validIds;
  if (!validIds.length) {
    studySession.active = false;
    return renderStudyTopicsView();
  }
  if (studySession.idx >= validIds.length) studySession.idx = validIds.length - 1;
  const item = map.get(validIds[studySession.idx]);
  const p = progressMap[item.id];
  const isNew = isCardNew(item) || !hasSm2Schedule(item);
  const hasPrev = studySession.idx > 0;
  const hasNext = studySession.idx < validIds.length - 1;

  return `
    <div class="space-y-3.5 animate-fade">
      <div id="inlineAudioNoticeSlot"></div>
      <div class="flex items-center justify-between gap-2 text-xs font-bold">
        <button onclick="exitStudySession()" class="px-3 py-1.5 rounded-xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a]">→ المواضيع</button>
        <div class="flex items-center gap-1.5 min-w-0">
          <span class="px-2.5 py-1 rounded-full bg-teal-500/15 text-teal-600 dark:text-teal-400 truncate max-w-[150px]">${escapeHtml(studySession.topic)}</span>
          <span class="px-2 py-1 rounded-full bg-slate-200/70 dark:bg-[#1c2840] text-[10px]">${studySession.order === 'random' ? '🔀 عشوائي' : '🔢 بالترتيب'}</span>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <button onclick="cycleSpeechRate()" class="speed-cycle-btn en-text px-2.5 py-1.5 rounded-xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a]">${speechRate}x</button>
          <span class="en-text px-2.5 py-1 rounded-xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a]">${studySession.idx + 1} / ${validIds.length}</span>
        </div>
      </div>

      ${renderStudyCard(sec, item, true)}

      <div class="grid grid-cols-2 gap-2 text-xs font-extrabold">
        <button onclick="prevStudyCard()" ${!hasPrev ? 'disabled' : ''} class="py-3 rounded-xl border ${hasPrev ? 'bg-white dark:bg-[#131c2e] border-slate-200 dark:border-[#24324a] active:scale-[0.99]' : 'bg-slate-100/60 dark:bg-[#131c2e]/40 border-slate-200/50 dark:border-[#24324a]/50 opacity-45 cursor-not-allowed'}">→ السابق</button>
        <button onclick="nextStudyCard()" ${!hasNext ? 'disabled' : ''} class="py-3 rounded-xl border ${hasNext ? 'bg-white dark:bg-[#131c2e] border-slate-200 dark:border-[#24324a] active:scale-[0.99]' : 'bg-slate-100/60 dark:bg-[#131c2e]/40 border-slate-200/50 dark:border-[#24324a]/50 opacity-45 cursor-not-allowed'}">التالي ←</button>
      </div>

      ${isNew ? `
        <button type="button" data-sec="${escapeAttr(sec)}" data-id="${escapeAttr(item.id)}" onclick="markStudiedFromBtn(this)" class="w-full py-3.5 rounded-2xl bg-teal-500 text-slate-950 font-extrabold text-sm active:scale-[0.99] transition">✅ درستُها (أضف للمراجعة)</button>
      ` : `
        <div class="w-full py-3 px-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 font-extrabold text-xs text-center">✓ مضافة للمراجعة${(p?.due || p?.dueAt) ? ` • الموعد: ${escapeHtml(formatProgressDue(p))}` : ''}</div>
      `}
    </div>
  `;
}

function getFilteredStudyItems() {
  const base = items[currentSection] || [];
  let list = base.slice();
  if (topicFilter && topicFilter !== 'ALL_RANDOM') {
    list = list.filter(x => currentSection === 'tenses' ? x.en === topicFilter : x.topic === topicFilter);
  }
  const q = searchQuery.trim().toLowerCase();
  if (q) {
    list = list.filter(x =>
      String(x.en || '').toLowerCase().includes(q) ||
      String(x.msa || '').toLowerCase().includes(q) ||
      String(x.iraqi || '').toLowerCase().includes(q) ||
      String(x.topic || '').toLowerCase().includes(q)
    );
  }
  if (isShuffled) {
    const key = `${currentSection}|${topicFilter}|${q}|${list.length}`;
    if (cachedShuffleKey !== key) {
      cachedShuffleKey = key;
      const ids = list.map(x => x.id);
      for (let i = ids.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [ids[i], ids[j]] = [ids[j], ids[i]];
      }
      cachedShuffleIds = ids;
    }
    const map = new Map(list.map(x => [x.id, x]));
    list = cachedShuffleIds.map(id => map.get(id)).filter(Boolean);
  }
  return list;
}

function toggleStudyShuffle() {
  isShuffled = !isShuffled;
  cachedShuffleKey = '';
  studyRenderLimit = PAGE_SIZE;
  render();
  showToast(isShuffled ? 'تم تفعيل الخلط العشوائي 🔀' : 'تم إيقاف الخلط');
}

function onStudySearchInput(val) {
  searchQuery = val;
  studyRenderLimit = PAGE_SIZE;
  clearTimeout(searchDebounceTimer);
  searchDebounceTimer = setTimeout(() => { updateStudyCardsOnly(); }, 150);
}

function updateStudyCardsOnly() {
  const container = document.getElementById('studyCardsContainer');
  const badge = document.getElementById('studyCountBadge');
  if (!container) return;
  const filtered = getFilteredStudyItems();
  const visible = filtered.slice(0, studyRenderLimit);
  const remaining = Math.max(0, filtered.length - visible.length);
  if (badge) badge.textContent = `${filtered.length} عنصر`;
  container.innerHTML = visible.map(it => renderStudyCard(currentSection, it)).join('') +
    (remaining > 0 ? `<button onclick="studyRenderLimit+=${PAGE_SIZE}; updateStudyCardsOnly()" class="w-full py-3 rounded-2xl bg-white dark:bg-[#131c2e] border border-teal-500/35 text-teal-600 dark:text-teal-400 text-xs font-extrabold">تحميل المزيد (متبقي ${remaining})</button>` : '');
  updateCacheDotsOnly();
}

function renderStudyCard(sec, item, inSession = false) {
  const safeEn = escapeAttr(item.en).replace(/'/g, "\\'");
  const fontCls = settings.fontSize === 'large' ? 'text-xl sm:text-2xl' : 'text-lg sm:text-xl';
  const cached = isCardCached(item.id, item.en, settings.dialect);
  const kindLabel = getCardKindLabel(item);
  const isNew = isCardNew(item);
  return `
    <article class="cv-card p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-3">
      ${kindLabel ? `<div><span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/25">${escapeHtml(kindLabel)}</span></div>` : ''}
      <div class="flex items-start justify-between gap-2">
        <div class="flex items-center gap-1.5 flex-wrap">
          <span data-cache-dot-id="${escapeAttr(item.id)}" data-cache-dot-text="${escapeAttr(item.en)}" class="inline-block w-2 h-2 rounded-full ${cached?'bg-teal-400':'bg-slate-400/40 dark:bg-slate-600'}" title="${cached?'محفوظ محلياً':'غير محفوظ محلياً'}"></span>
          ${item.topic ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300">${escapeHtml(item.topic)}</span>` : ''}
          ${item.pos ? `<span class="en-text px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/15 text-indigo-500">${escapeHtml(item.pos)}</span>` : ''}
          ${isNew ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/15 text-sky-600 dark:text-sky-400">جديدة</span>` : (inSession ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-500">في المراجعة</span>` : '')}
        </div>
        <div class="flex items-center gap-1 shrink-0">
          <button type="button" data-tts-id="${escapeAttr(item.id)}" data-tts-text="${escapeAttr(item.en)}" onclick="speakFromBtn(this)" class="w-9 h-9 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 text-sm font-bold" title="استماع">🔊</button>

          <button type="button" data-sec="${escapeAttr(sec)}" data-id="${escapeAttr(item.id)}" onclick="toggleFavFromBtn(this)" class="w-9 h-9 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-sm" title="مفضّلة">${item.favorite ? '⭐' : '☆'}</button>
        </div>
      </div>

      <div class="en-text ${fontCls} font-bold leading-snug text-slate-900 dark:text-white">${escapeHtml(item.en)}</div>
      ${item.formula ? `<div class="en-text text-xs font-semibold px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300">${escapeHtml(item.formula)}</div>` : ''}

      <div class="space-y-1 text-sm">
        <div class="font-bold text-slate-800 dark:text-slate-100">${escapeHtml(item.msa)}</div>
        ${item.iraqi ? `<div class="text-xs text-teal-600 dark:text-teal-400 font-semibold">العامية: ${escapeHtml(item.iraqi)}</div>` : ''}
      </div>

      ${item.examples && item.examples.length ? `
        <div class="p-3 rounded-xl bg-slate-50 dark:bg-[#1c2840] border border-slate-200 dark:border-[#24324a] space-y-2">
          ${item.examples.map((ex, exIdx) => {
            const safeEx = escapeAttr(ex).replace(/'/g, "\\'");
            const exCardId = `${item.id}_ex${exIdx}`;
            const exCached = isCardCached(exCardId, ex, settings.dialect);
            return `<div class="flex items-center justify-between gap-2">
              <div class="en-text text-xs font-medium text-slate-700 dark:text-slate-200 flex-1">• ${escapeHtml(ex)}</div>
              <div class="flex items-center gap-1.5 shrink-0">
                <span data-cache-dot-id="${escapeAttr(exCardId)}" data-cache-dot-text="${escapeAttr(ex)}" class="inline-block w-1.5 h-1.5 rounded-full ${exCached?'bg-teal-400':'bg-slate-400/40 dark:bg-slate-600'}"></span>
                <button type="button" data-tts-id="${escapeAttr(exCardId)}" data-tts-text="${escapeAttr(ex)}" onclick="speakFromBtn(this)" class="w-8 h-8 rounded-lg bg-teal-500/15 text-teal-600 dark:text-teal-400 text-xs font-bold" title="استماع للمثال">🔊</button>
              </div>
            </div>`;
          }).join('')}
        </div>
      ` : ''}

      ${item.note ? `<div class="text-[11px] text-slate-500 dark:text-[#94a3b8] pt-2 border-t border-slate-100 dark:border-[#24324a]">💡 ${escapeHtml(item.note)}</div>` : ''}
    </article>
  `;
}

function toggleFavorite(sec, id) {
  const it = (items[sec] || []).find(x => x.id === id);
  if (!it) return;
  it.favorite = !it.favorite;
  persistItems();
  render();
  showToast(it.favorite ? 'أُضيف إلى المفضّلة ⭐' : 'أُزيل من المفضّلة');
}

/*************************************************************************
 * 11. CHAT-APP STYLE DIALOGUES (2, 3, OR ANY NUMBER OF SPEAKERS)
 *************************************************************************/
function renderDialogueSummaryCard(d) {
  const speakersCount = new Set((d.lines || []).map(l => l.speaker)).size;
  return `
    <div data-dlg-id="${escapeAttr(d.id)}" onclick="openDialogueFromEl(this)" class="cv-card cursor-pointer p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] hover:border-teal-500/50 transition space-y-2">
      <div class="flex items-start justify-between gap-2">
        <div>
          <div class="en-text font-extrabold text-base">${escapeHtml(d.title)}</div>
          <div class="text-xs font-bold text-slate-500 dark:text-[#94a3b8]">${escapeHtml(d.arabicTitle || '')}</div>
        </div>
        <button type="button" data-sec="dialogues" data-id="${escapeAttr(d.id)}" onclick="event.stopPropagation(); toggleFavFromBtn(this)" class="w-8 h-8 rounded-lg bg-slate-100 dark:bg-[#1c2840] text-sm">${d.favorite?'⭐':'☆'}</button>
      </div>
      <div class="flex items-center gap-2 text-[11px] font-bold flex-wrap">
        <span class="px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-600 dark:text-teal-400">${escapeHtml(d.topic || 'محادثة')}</span>
        <span class="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300">${speakersCount} متحدثين</span>
        <span class="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300">${(d.lines||[]).length} رسائل</span>
      </div>
    </div>
  `;
}

function toggleRevealShadowLine(lineIdx) {
  if (revealedShadowLines.has(lineIdx)) revealedShadowLines.delete(lineIdx);
  else revealedShadowLines.add(lineIdx);
  render();
}

function renderDialogueDetail(id) {
  const d = (items.dialogues || []).find(x => x.id === id);
  if (!d) return '';
  const tabs = [
    ['scene', 'المشهد'],
    ['lines', 'الحوار'],
    ['words', 'الكلمات الجديدة'],
    ['phrases', 'العبارات المهمة'],
    ['focus', 'التركيز اللغوي']
  ];

  let body = '';
  if (activeDialogueTab === 'scene') {
    body = `
      <div class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-3">
        <div class="text-sm font-bold leading-relaxed">${escapeHtml(d.setting || '')}</div>
        ${d.audioId
          ? `<button type="button" data-audio-id="${escapeAttr(d.audioId)}" data-audio-title="${escapeAttr(d.title)}" onclick="playAudioFromBtn(this)" class="w-full py-3 rounded-xl bg-teal-500 text-slate-950 font-extrabold text-sm">▶ تشغيل الصوت المرتبط (MP3)</button>`
          : `<div class="p-3 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-xs text-slate-500 dark:text-[#94a3b8]">لا يوجد ملف MP3 مرتبط بهذه المحادثة بعد. يمكنك رفعه وربطه من قسم «الأرشيف ← الصوتيات».</div>`
        }
      </div>
    `;
  } else if (activeDialogueTab === 'lines') {
    const lines = d.lines || [];
    // Dynamically extract unique speakers in order of appearance
    const speakers = [];
    const speakerMap = {};
    lines.forEach(l => {
      const code = String(l.speaker || 'A').trim();
      if (speakerMap[code] === undefined) {
        speakerMap[code] = speakers.length;
        speakers.push({ code, name: l.name || code });
      }
    });

    body = `
      <div id="inlineAudioNoticeSlot"></div>

      <!-- Compact Speaker Legend Bar -->
      <div class="flex items-center gap-2 flex-wrap px-3 py-2 rounded-xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a]">
        <span class="text-[11px] font-bold text-slate-400">المتحدثون:</span>
        ${speakers.map(sp => {
          const p = SPEAKER_PALETTES[speakerMap[sp.code] % SPEAKER_PALETTES.length];
          return `<span class="inline-flex items-center gap-1.5 text-xs font-bold"><span class="w-2.5 h-2.5 rounded-full ${p.dot}"></span><span class="${p.name}">${escapeHtml(sp.name)} (${escapeHtml(sp.code)})</span></span>`;
        }).join('')}
      </div>

      <!-- Dynamic Shadowing Controls -->
      <div class="flex items-center gap-1.5 flex-wrap">
        <span class="text-[11px] font-bold text-slate-400">التظليل:</span>
        <button onclick="shadowingTarget='none'; revealedShadowLines.clear(); render()" class="px-2.5 py-1 rounded-lg text-[11px] font-bold border ${shadowingTarget==='none'?'bg-teal-500 text-slate-950 border-teal-500':'bg-white dark:bg-[#131c2e] border-slate-200 dark:border-[#24324a]'}">الكل</button>
        ${speakers.map(sp => {
          const p = SPEAKER_PALETTES[speakerMap[sp.code] % SPEAKER_PALETTES.length];
          const isActive = shadowingTarget === sp.code;
          return `<button type="button" data-speaker="${escapeAttr(sp.code)}" onclick="setShadowTargetFromBtn(this)" class="px-2.5 py-1 rounded-lg text-[11px] font-bold border ${isActive ? p.btnActive : 'bg-white dark:bg-[#131c2e] border-slate-200 dark:border-[#24324a]'}">إخفاء ${escapeHtml(sp.code)}</button>`;
        }).join('')}
        <button onclick="cycleSpeechRate()" class="speed-cycle-btn en-text mr-auto px-2.5 py-1 rounded-lg bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-[11px] font-bold">${speechRate}x</button>
      </div>

      <!-- Chat-App Message Bubbles (Alternating sides in RTL) -->
      <div class="space-y-3 py-1">
        ${lines.map((l, idx) => {
          const code = String(l.speaker || 'A').trim();
          const sIdx = speakerMap[code] || 0;
          const p = SPEAKER_PALETTES[sIdx % SPEAKER_PALETTES.length];
          const isLeftSide = sIdx % 2 === 1;
          const isBlurred = shadowingTarget === code && !revealedShadowLines.has(idx);
          const lineCardId = `${d.id}_L${idx}`;
          const cached = isCardCached(lineCardId, l.en, settings.dialect);
          const initial = escapeHtml(String(l.name || code).trim().charAt(0).toUpperCase() || code);
          const safeLine = escapeAttr(l.en).replace(/'/g, "\\'");

          return `
            <div class="flex items-end gap-2 ${isLeftSide ? 'flex-row-reverse' : 'flex-row'}">
              <div class="w-8 h-8 rounded-full ${p.avatar} text-xs font-extrabold flex items-center justify-center shrink-0 mb-0.5">${initial}</div>
              <div ${isBlurred || (shadowingTarget === code) ? `onclick="toggleRevealShadowLine(${idx})"` : ''} class="max-w-[85%] p-3.5 rounded-2xl border ${p.bubble} ${isLeftSide ? 'rounded-tl-sm' : 'rounded-tr-sm'} space-y-1.5 ${shadowingTarget === code ? 'cursor-pointer' : ''}">
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-1.5 min-w-0">
                    <span class="en-text text-[11px] font-extrabold ${p.name} truncate">${escapeHtml(l.name || code)}</span>
                    <span data-cache-dot-id="${escapeAttr(lineCardId)}" data-cache-dot-text="${escapeAttr(l.en)}" class="inline-block w-2 h-2 rounded-full shrink-0 ${cached?'bg-teal-400':'bg-slate-400/40 dark:bg-slate-600'}"></span>
                  </div>
                  <button type="button" data-tts-id="${escapeAttr(lineCardId)}" data-tts-text="${escapeAttr(l.en)}" onclick="event.stopPropagation(); speakFromBtn(this)" class="px-2 py-0.5 rounded-lg bg-white/70 dark:bg-[#0b1220]/70 text-teal-600 dark:text-teal-400 text-xs shrink-0" title="استماع">🔊</button>
                </div>
                <div class="en-text text-sm font-semibold leading-relaxed text-slate-900 dark:text-white ${isBlurred ? 'shadow-blur' : ''}">${escapeHtml(l.en)}</div>
                <div class="border-t border-slate-300/40 dark:border-white/10 pt-1.5 text-xs text-slate-700 dark:text-slate-200 ${isBlurred ? 'hidden' : ''}">${escapeHtml(l.ar)}</div>
                ${isBlurred ? `<div class="text-[10px] font-bold text-slate-500 dark:text-slate-400">انقر على الفقاعة لإظهار السطر</div>` : ''}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  } else if (activeDialogueTab === 'words') {
    const nw = d.newWords || [];
    body = `<div class="space-y-2.5">${nw.map((w, idx) => `
      <div class="p-3.5 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] flex items-center justify-between gap-2">
        <div>
          <div class="en-text font-extrabold text-sm">${escapeHtml(w.en)} <span class="text-[10px] text-indigo-400">${escapeHtml(w.pos || '')}</span></div>
          <div class="text-xs font-bold text-slate-700 dark:text-slate-200">${escapeHtml(w.msa)}</div>
          ${w.iraqi ? `<div class="text-[11px] text-teal-500">${escapeHtml(w.iraqi)}</div>` : ''}
        </div>
        <button type="button" data-dlg-id="${escapeAttr(d.id)}" data-word-idx="${idx}" onclick="addDlgWordFromBtn(this)" class="px-3 py-1.5 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 text-xs font-extrabold shrink-0">+ أضف</button>
      </div>
    `).join('') || `<div class="p-4 text-center text-xs text-slate-400">لا توجد كلمات إضافية.</div>`}</div>`;
  } else if (activeDialogueTab === 'phrases') {
    body = `<div class="space-y-2.5">${(d.phrases || []).map(ph => `
      <div class="p-3.5 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-1">
        <div class="en-text font-extrabold text-sm">${escapeHtml(ph.en)}</div>
        <div class="text-xs text-slate-600 dark:text-slate-300">${escapeHtml(ph.msa)}</div>
      </div>
    `).join('') || `<div class="p-4 text-center text-xs text-slate-400">لا توجد عبارات إضافية.</div>`}</div>`;
  } else if (activeDialogueTab === 'focus') {
    body = `<div class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-sm leading-relaxed font-semibold">${escapeHtml(d.languageFocus || 'لا توجد ملاحظة تركيز لغوي.')}</div>`;
  }

  return `
    <div class="space-y-3.5 animate-fade">
      <div class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a]">
        <div class="en-text font-extrabold text-lg">${escapeHtml(d.title)}</div>
        <div class="text-xs text-slate-500 dark:text-[#94a3b8] font-bold">${escapeHtml(d.arabicTitle || '')}</div>
      </div>
      <div class="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
        ${tabs.map(([k, lbl]) => `<button onclick="activeDialogueTab='${k}'; render()" class="shrink-0 px-3.5 py-2 rounded-xl text-xs font-extrabold border ${activeDialogueTab===k?'bg-teal-500 text-slate-950 border-teal-500':'bg-white dark:bg-[#131c2e] border-slate-200 dark:border-[#24324a]'}">${lbl}</button>`).join('')}
      </div>
      ${body}
    </div>
  `;
}

function addDialogueWordToVocab(dlgId, wordIdx) {
  const d = (items.dialogues || []).find(x => x.id === dlgId);
  const w = d?.newWords?.[wordIdx];
  if (!w) return;
  if ((items.words || []).some(x => normalizeEnKey(x.en) === normalizeEnKey(w.en))) {
    showToast('الكلمة موجودة بالفعل في قسم الكلمات'); return;
  }
  items.words.unshift({
    id: 'w_' + Date.now(),
    en: w.en, pos: w.pos || '', msa: w.msa, iraqi: w.iraqi || '',
    topic: d.topic || 'محادثات', note: `من محادثة: ${d.title}`, favorite: false, status: 'new', inReview: false
  });
  persistItems();
  showToast('تمت إضافة الكلمة إلى قسم الكلمات ✓');
}


/*************************************************************************
 * 14. SETTINGS, OFFLINE STORAGE, STATS, FAVORITES & PRIVACY
 *************************************************************************/
function renderSettings() {
  return `
    <div class="space-y-4 animate-fade">
      <!-- Optional legacy Gemini API Key Card (collapsed) -->
      <details class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-3">
        <summary class="flex items-center justify-between cursor-pointer font-extrabold text-sm">
          <span>🔑 مفتاح Gemini API (اختياري / غير مطلوب للنطق)</span>
          <span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-500/15 text-slate-400">احتياطي</span>
        </summary>
        <div class="pt-3 space-y-3">
          <div class="flex gap-2">
            <input id="settingsApiKeyInput" type="${showApiKeyPlain?'text':'password'}" value="${escapeAttr(apiKey)}" oninput="apiKey=this.value.trim(); try{localStorage.setItem(LS_KEYS.apiKey, apiKey);}catch{}" placeholder="AQ... أو AIzaSy..." class="en-text flex-1 px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a] text-xs" />
            <button onclick="showApiKeyPlain=!showApiKeyPlain; render()" class="px-3 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-xs font-bold">${showApiKeyPlain?'إخفاء':'إظهار'}</button>
          </div>
          <button onclick="testApiKey()" class="w-full py-2.5 rounded-xl bg-teal-500 text-slate-950 font-extrabold text-xs">فحص المفتاح (x-goog-api-key)</button>
          <div id="apiTestStatusBox" class="hidden"></div>
        </div>
      </details>

      <!-- Speech & Appearance -->
      <div class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-3 text-xs font-bold">
        <div class="font-extrabold text-sm">🎨 المظهر والنطق</div>
        <div class="flex items-center justify-between">
          <span>المظهر</span>
          <button onclick="toggleTheme()" class="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-[#1c2840]">${settings.theme==='light'?'فاتح ☀️':'داكن 🌙'}</button>
        </div>
        <div class="flex items-center justify-between">
          <span>اللهجة</span>
          <div class="flex gap-1">
            <button onclick="settings.dialect='en-US'; persistSettings(); updateCacheDotsOnly(); render()" class="px-3 py-1.5 rounded-lg ${settings.dialect==='en-US'?'bg-teal-500 text-slate-950':'bg-slate-100 dark:bg-[#1c2840]'}">أمريكية (US)</button>
            <button onclick="settings.dialect='en-GB'; persistSettings(); updateCacheDotsOnly(); render()" class="px-3 py-1.5 rounded-lg ${settings.dialect==='en-GB'?'bg-teal-500 text-slate-950':'bg-slate-100 dark:bg-[#1c2840]'}">بريطانية (UK)</button>
          </div>
        </div>
        <div class="flex items-center justify-between">
          <span>حجم الخط الإنجليزي</span>
          <div class="flex gap-1">
            <button onclick="settings.fontSize='normal'; persistSettings(); render()" class="px-3 py-1.5 rounded-lg ${settings.fontSize==='normal'?'bg-teal-500 text-slate-950':'bg-slate-100 dark:bg-[#1c2840]'}">عادي</button>
            <button onclick="settings.fontSize='large'; persistSettings(); render()" class="px-3 py-1.5 rounded-lg ${settings.fontSize==='large'?'bg-teal-500 text-slate-950':'bg-slate-100 dark:bg-[#1c2840]'}">كبير</button>
          </div>
        </div>
        <div class="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-[#24324a]">
          <div>
            <div>التساهل مع علامات الترقيم في الإملاء</div>
            <div class="text-[11px] font-normal text-slate-500 dark:text-[#94a3b8]">تجاهل النقاط والفواصل وعلامات الاستفهام والاقتباس عند الحسم</div>
          </div>
          <button type="button" id="btnToggleDictationPunct" onclick="toggleDictationPunctuation()" class="px-3 py-1.5 rounded-lg font-extrabold shrink-0 ${settings.dictationIgnorePunctuation ? 'bg-teal-500 text-slate-950' : 'bg-slate-100 dark:bg-[#1c2840] text-slate-500'}">${settings.dictationIgnorePunctuation ? 'مفعّل ✓' : 'معطّل'}</button>
        </div>
      </div>

      <!-- Local TTS server -->
      <div class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-3 text-xs font-bold">
        <div class="flex items-center justify-between">
          <div class="font-extrabold text-sm">🖥️ خادم TTS المحلي</div>
          <span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-400">localhost:8765</span>
        </div>
        <div id="localTtsBox" class="space-y-2.5">${renderLocalTtsBoxInner()}</div>
        <div class="text-[11px] leading-relaxed font-normal text-slate-500 dark:text-[#94a3b8]">يدعم <span class="en-text">GET /health</span> و<span class="en-text">POST /tts</span> بجسم <span class="en-text">{text, accent, rate}</span> ويحفظ MP3 في <span class="en-text">IndexedDB</span> تلقائياً. عند عدم توفره أو تعطيله يعمل صوت الجهاز مباشرةً.</div>
      </div>

      <!-- Device voices (Web Speech) -->
      <div class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-3 text-xs font-bold">
        <div class="flex items-center justify-between">
          <div class="font-extrabold text-sm">🔈 أصوات الجهاز (النطق المحلي)</div>
          <span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-400">أوفلاين</span>
        </div>
        <div id="voicePanel" class="space-y-3">${renderVoicePanelInner()}</div>
      </div>

      <!-- Backup -->
      <div class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-2">
        <div class="font-extrabold text-sm">💾 النسخ الاحتياطي (بدون مفتاح API)</div>
        <button onclick="exportBackupJson()" class="w-full py-2.5 rounded-xl bg-indigo-500 text-white text-xs font-extrabold">تصدير نسخة احتياطية JSON</button>
      </div>

      <!-- ABOUT (الموضع الوحيد لعرض رقم الإصدار) -->
      <div class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-2.5">
        <div class="font-extrabold text-sm">ℹ️ حول التطبيق</div>
        <div class="flex items-center justify-between text-xs">
          <span class="text-slate-500 dark:text-[#94a3b8]">اسم التطبيق</span>
          <span class="font-extrabold">${APP_NAME}</span>
        </div>
        <div class="flex items-center justify-between text-xs">
          <span class="text-slate-500 dark:text-[#94a3b8]">الإصدار</span>
          <span class="en-text font-extrabold px-2.5 py-0.5 rounded-full bg-teal-500/15 text-teal-400 border border-teal-500/25">${APP_VERSION}</span>
        </div>
        <div class="pt-2 border-t border-slate-100 dark:border-[#24324a] text-[11px] text-slate-500 dark:text-[#94a3b8] space-y-1">
          <div class="font-bold text-slate-700 dark:text-slate-200">أبرز تحديثات ${APP_VERSION}:</div>
          <div>• تقسيم التطبيق إلى هيكلة ملفات معيارية نظيفة (index.html و css/styles.css ووحدات js/) مع الإبقاء على واجهة وتبويبات v1.1.5 الأصلية بالكامل، وإضافة تبويب «الإملاء» المستقل بـ 3 مستويات ومقارنة Damerau-Levenshtein والتحصين الشامل ضد XSS عبر سمات data-*.</div>
          <div>• استيراد تلقائي عند الفتح: أي ملف .json داخل مجلد imports/ يُقرأ عبر الخادم المحلي ويُدمج مع منع التكرار ثم يُنقل إلى imports/done/، وتقديم التطبيق على الرابط الثابت http://127.0.0.1:8765/ ليبقى التخزين المحلي ثابتاً بين الإصدارات.</div>
          <div>• تنظيم صفحة التقدّم والإحصاءات (ملخص اليوم والأرشيف، الإحصاءات، إدارة التقدّم والتصفير) مع زرّين منفصلين للتصفير (بطاقات الدراسة فقط / التقدّم والإحصاءات بالكامل)، وإصلاح خوارزمية SM-2 بترتيب صارم (أعد 10 دقائق &lt; صعب &lt; جيد &lt; سهل)، واعتماد التوقيت المحلي للجهاز بدل UTC، وإصلاح التراجع لإنقاص عدّادات المراجعة.</div>
          <div>• إصلاح حالة البطاقات في قسم الدراسة باعتماد وجود جدول مراجعة فعلي في progressMap ضمن isCardNew وrenderStudySessionView، ومزامنة حالة البطاقات عند تصفير التقدّم أو التعديل أو إعادة استيراد بيانات v1.1.1.</div>
          <div>• منع التكرار عند الاستيراد بفحص حقل en عبر الأرشيف وداخل الملف مع ملخص المضاف والمتخطّى، وفصل الدراسة عن المراجعة بحالة new وعرض المواضيع وجلسة دراسة بأزرار السابق/التالي/درستُها، ودعم الشارة الاختيارية kind/role.</div>
          <div>• ترتيب قسم الأرشيف في 3 تبويبات (المحتوى / الاستيراد / الصوتيات)، تحويل زر ↻ للخادم المحلي، طيّ بطاقة API، وإضافة التصفير الكامل وبحسب الوقت وبالتحديد في الإحصائيات.</div>
          <div>• إصلاح صوت أسطر المحادثات المحتوية على فاصلة عليا، وتمييز فترات SM-2 في المراجعة الأولى (1 / 3 / 5 أيام).</div>
          <div>• إصلاح تشغيل صوت الجمل المحتوية على فاصلة عليا، إزالة استدعاء Gemini API أثناء النطق، عرض حالة توليد كل لهجة (US/GB) منفصلة، وحصر إظهار الإجابة في المراجعة بزر صريح.</div>
          <div>• إزالة تأخير التشغيل (كاش IndexedDB ثم صوت الجهاز فوراً)، حصر التوليد بالأرشيف فقط، إضافة أزرار صوت وتصفية فردية لأمثلة القواعد والأزمنة، وفصل زر الاستماع في المراجعة.</div>
          <div>• دعم خادم TTS محلي (127.0.0.1:8765): فحص من الإعدادات، وتوليد الناقص دفعة واحدة من الأرشيف (بما يشمل أسطر المحادثات)، وجلب تلقائي عند النطق مع حفظه في IndexedDB وبديل صوت الجهاز.</div>
          <div>• أصوات الجهاز: اختيار تلقائي لأفضل صوت en-GB / en-US (المحلي أوفلاين، والطبيعي أونلاين) مع قائمة الأصوات المتاحة وزر تجربة ودليل تنزيل.</div>
          <div>• استيراد حزمة MP3 من اللابتوب (edge-tts) وربطها تلقائياً بالبطاقات بمفتاح IndexedDB نفسه، مع تصدير قائمة المطلوب وسكربت Python جاهز.</div>
          <div>• محرّر صور خفيف قبل التحليل: تدوير 90° وميلان وقصّ وسطوع وتباين وأبيض/أسود، مع OCR محلي تجريبي.</div>
          <div>• فحص المفتاح يجرّب generateContent عند رفض ListModels، وإيقاف مؤقت لـ Gemini بعد 401/403 لتبقى المراجعة سريعة.</div>
        </div>
      </div>
    </div>
  `;
}


function renderOffline() {
  const textBytes = estimateLocalStorageBytes();
  const audioBytes = audioList.reduce((s, a) => s + (a.size || 0), 0);
  const pct = storageStatus.quota > 0 ? Math.min(100, Math.round((storageStatus.usage / storageStatus.quota) * 100)) : 0;

  return `
    <div class="space-y-4 animate-fade">
      <div class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-3">
        <div class="flex items-center justify-between gap-2 text-xs">
          <span class="font-bold">حماية التخزين من الحذف التلقائي</span>
          <span class="font-bold px-2.5 py-0.5 rounded-full ${storageStatus.persisted?'bg-emerald-500/15 text-emerald-500':'bg-amber-500/15 text-amber-500'}">${storageStatus.persisted?'● محمي من الحذف التلقائي':'● غير محمي بعد'}</span>
        </div>
        ${!storageStatus.persisted ? `<button onclick="checkStorageStatus(true)" class="w-full py-2 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 text-xs font-extrabold">طلب حماية التخزين الدائم</button>` : ''}
        ${storageStatus.supported ? `
          <div class="space-y-1">
            <div class="flex justify-between text-[11px] text-slate-500"><span>المستخدم / الحصة التقديرية</span><span class="en-text font-bold">${formatBytes(storageStatus.usage)} / ${formatBytes(storageStatus.quota)} (${pct}%)</span></div>
            <div class="w-full h-2.5 rounded-full bg-slate-200 dark:bg-[#1c2840] overflow-hidden"><div class="h-full bg-teal-500" style="width:${pct}%"></div></div>
          </div>
        ` : `<div class="text-[11px] text-slate-400">ميزة تقدير المساحة غير مدعومة في هذا المتصفح.</div>`}
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-center">
        <div class="p-3.5 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a]">
          <div class="text-[11px] text-slate-400 font-bold">البيانات النصية</div>
          <div class="en-text text-lg font-extrabold text-teal-400 mt-1">${formatBytes(textBytes)}</div>
        </div>
        <div class="p-3.5 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a]">
          <div class="text-[11px] text-slate-400 font-bold">الصوتيات المرفوعة</div>
          <div class="en-text text-lg font-extrabold text-indigo-400 mt-1">${audioList.length} • ${formatBytes(audioBytes)}</div>
        </div>
        <div class="p-3.5 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a]">
          <div class="text-[11px] text-slate-400 font-bold">كاش النطق الصوتي</div>
          <div class="en-text text-lg font-extrabold text-emerald-400 mt-1">${ttsCacheStats.count} • ${formatBytes(ttsCacheStats.bytes)}</div>
        </div>
      </div>

      <div class="space-y-2">
        <button onclick="refreshAudioList(); refreshTtsCacheIndex(); checkStorageStatus(false); showToast('تم تحديث القياسات ✓')" class="w-full py-3 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 text-xs font-extrabold">تحديث القياسات</button>
        <button onclick="clearTtsCacheOnly()" class="w-full py-3 rounded-xl bg-rose-500/10 text-rose-500 text-xs font-extrabold">مسح كاش النطق الصوتي فقط</button>
        <button onclick="clearUploadedAudioOnly()" class="w-full py-3 rounded-xl bg-rose-500/10 text-rose-500 text-xs font-extrabold">مسح الصوتيات المرفوعة فقط</button>
      </div>
    </div>
  `;
}

function syncCardsToNewState(targetIdSet = null) {
  ['sentences', 'words', 'tenses', 'academic'].forEach(sec => {
    (items[sec] || []).forEach(it => {
      if (!targetIdSet || targetIdSet.has(it.id)) {
        it.status = 'new';
        it.inReview = false;
      }
    });
  });
  persistItems();
}

function resetStudyCardsOnly() {
  if (!confirm('هل تريد تصفير بطاقات الدراسة فقط؟\nسيتم إرجاع جميع البطاقات إلى حالة جديدة (status: new) وحذف جداول مراجعتها من progressMap، مع إبقاء النصوص والأرشيف والإحصاءات والصوتيات كما هي.')) return false;
  progressMap = {};
  syncCardsToNewState(null);
  statsSelectedCards.clear();
  studySession.active = false;
  reviewQueue = [];
  reviewIdx = 0;
  reviewFlipped = false;
  reviewUndoStack = [];
  if (typeof dictState === 'object' && dictState) { dictState.queue = []; dictState.idx = 0; }
  scheduleNextDueRefresh();
  persistProgress();
  render();
  showToast('تم تصفير بطاقات الدراسة فقط مع الحفاظ على الأرشيف والصوتيات ✓');
  return true;
}

function resetAllProgress() {
  if (!confirm('هل تريد تصفير التقدّم والإحصاءات بالكامل؟\nسيتم تصفير حالة جميع البطاقات وجداول المراجعة وعدّادات الإحصاءات بالكامل، دون حذف الجمل أو الأرشيف أو الصوتيات.')) return false;
  progressMap = {};
  syncCardsToNewState(null);
  stats = { streak: 0, lastStudyDate: '', reviewedToday: 0, newToday: 0, totalReviews: 0, history: {} };
  statsSelectedCards.clear();
  studySession.active = false;
  reviewQueue = [];
  reviewIdx = 0;
  reviewFlipped = false;
  reviewUndoStack = [];
  if (typeof dictState === 'object' && dictState) { dictState.queue = []; dictState.idx = 0; }
  scheduleNextDueRefresh();
  persistProgress();
  persistStats();
  render();
  showToast('تم تصفير التقدّم والإحصاءات بالكامل دون حذف الأرشيف أو الصوتيات ✓');
  return true;
}

function resetProgressByWindow(hours, label) {
  const cutoff = Date.now() - (hours * 3600 * 1000);
  const removedIds = new Set();
  Object.keys(progressMap).forEach(id => {
    const ts = progressMap[id]?.lastReviewed || progressMap[id]?.studiedAt;
    if (ts && ts >= cutoff) {
      delete progressMap[id];
      statsSelectedCards.delete(id);
      removedIds.add(id);
    }
  });
  if (!removedIds.size) {
    showToast(`لا توجد بطاقات مسجّلة وقت مراجعتها أو دراستها خلال ${label}.`, 3500);
    return;
  }
  syncCardsToNewState(removedIds);
  scheduleNextDueRefresh();
  persistProgress();
  render();
  showToast(`تمت إعادة ${removedIds.size} بطاقة من ${label} للدراسة ✓`);
}

function toggleStatsCardSelect(id) {
  if (statsSelectedCards.has(id)) statsSelectedCards.delete(id);
  else statsSelectedCards.add(id);
  render();
}

function resetSelectedStatsCards() {
  if (!statsSelectedCards.size) { showToast('حدّد بطاقة واحدة على الأقل أولاً.'); return; }
  const removedIds = new Set(statsSelectedCards);
  removedIds.forEach(id => delete progressMap[id]);
  statsSelectedCards.clear();
  syncCardsToNewState(removedIds);
  scheduleNextDueRefresh();
  persistProgress();
  render();
  showToast(`تم إرجاع ${removedIds.size} بطاقة للدراسة ✓`);
}

function renderStats() {
  const studySections = ['sentences', 'words', 'tenses', 'academic'];
  const totalItems = Object.values(items).reduce((s, a) => s + (a?.length || 0), 0);
  let totalStudyCards = 0;
  let newCardsCount = 0;
  let inReviewCount = 0;
  const reviewedEntries = [];
  studySections.forEach(sec => {
    (items[sec] || []).forEach(it => {
      totalStudyCards += 1;
      if (isCardNew(it)) newCardsCount += 1;
      else inReviewCount += 1;
      if (progressMap[it.id]) {
        reviewedEntries.push({ sec, item: it, p: progressMap[it.id] });
      }
    });
  });
  const dueNowCount = getDueItems('all').length;
  const dialoguesCount = (items.dialogues || []).length;

  const fq = statsResetFilter.trim().toLowerCase();
  const filteredReviewed = fq
    ? reviewedEntries.filter(x =>
        String(x.item.en || '').toLowerCase().includes(fq) ||
        String(x.item.msa || '').toLowerCase().includes(fq)
      )
    : reviewedEntries;

  return `
    <div class="space-y-4 animate-fade">
      <!-- Section 1: Today & Archive Summary (New / In Review / Due) -->
      <section class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-3">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <h2 class="font-extrabold text-sm">📅 ملخص اليوم والأرشيف</h2>
          <span class="en-text text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-teal-500/15 text-teal-600 dark:text-teal-400">${todayIso()}</span>
        </div>
        <div class="grid grid-cols-2 gap-2 text-xs font-bold">
          <div class="p-3 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200/70 dark:border-[#24324a] flex items-center justify-between">
            <span class="text-slate-500 dark:text-[#94a3b8]">بطاقات دُرست اليوم</span>
            <span class="text-base font-extrabold text-teal-500">${stats.newToday || 0}</span>
          </div>
          <div class="p-3 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200/70 dark:border-[#24324a] flex items-center justify-between">
            <span class="text-slate-500 dark:text-[#94a3b8]">مراجعات اليوم</span>
            <span class="text-base font-extrabold text-indigo-400">${stats.reviewedToday || 0}</span>
          </div>
        </div>
        <div class="grid grid-cols-3 gap-2 text-center">
          <div class="p-3 rounded-xl bg-sky-500/10 border border-sky-500/25">
            <div class="text-[11px] font-bold text-sky-600 dark:text-sky-300">الجديدة</div>
            <div id="statsNewCount" class="text-xl font-extrabold text-sky-600 dark:text-sky-400 mt-0.5">${newCardsCount}</div>
          </div>
          <div class="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25">
            <div class="text-[11px] font-bold text-emerald-600 dark:text-emerald-300">قيد المراجعة</div>
            <div id="statsInReviewCount" class="text-xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5">${inReviewCount}</div>
          </div>
          <div class="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25">
            <div class="text-[11px] font-bold text-rose-600 dark:text-rose-300">المستحقة</div>
            <div id="statsDueCount" class="text-xl font-extrabold text-rose-600 dark:text-rose-400 mt-0.5">${dueNowCount}</div>
          </div>
        </div>
        <div class="text-[11px] font-bold text-slate-500 dark:text-[#94a3b8] flex items-center justify-between pt-1 border-t border-slate-100 dark:border-[#24324a]">
          <span>إجمالي بطاقات الدراسة: ${totalStudyCards}</span>
          <span>المحادثات: ${dialoguesCount}</span>
        </div>
      </section>

      <!-- Section 2: General Statistics -->
      <section class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-3">
        <h2 class="font-extrabold text-sm">📊 الإحصاءات</h2>
        <div class="grid grid-cols-2 gap-3">
          <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200/70 dark:border-[#24324a]"><div class="text-xs text-slate-400">السلسلة اليومية</div><div id="statsStreakVal" class="text-2xl font-extrabold text-teal-400 mt-1">${stats.streak} يوم</div></div>
          <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200/70 dark:border-[#24324a]"><div class="text-xs text-slate-400">مراجعات اليوم</div><div id="statsReviewedTodayVal" class="text-2xl font-extrabold text-indigo-400 mt-1">${stats.reviewedToday}</div></div>
          <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200/70 dark:border-[#24324a]"><div class="text-xs text-slate-400">إجمالي المراجعات</div><div id="statsTotalReviewsVal" class="text-2xl font-extrabold text-emerald-400 mt-1">${stats.totalReviews}</div></div>
          <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200/70 dark:border-[#24324a]"><div class="text-xs text-slate-400">إجمالي المحتوى</div><div id="statsTotalItemsVal" class="text-2xl font-extrabold text-amber-400 mt-1">${totalItems}</div></div>
        </div>
      </section>

      <!-- Section 3: Progress & Reset Management (at the bottom) -->
      <section class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-3">
        <div class="space-y-1">
          <h2 class="font-extrabold text-sm">⚙️ إدارة التقدّم والتصفير</h2>
          <p class="text-[11px] text-slate-500 dark:text-[#94a3b8]">جميع خيارات التصفير أدناه تحافظ بالكامل على الجمل والكلمات والمحادثات والأرشيف والصوتيات المحفوظة في IndexedDB.</p>
        </div>

        <div class="space-y-2.5">
          <button id="btnResetStudyOnly" onclick="resetStudyCardsOnly()" class="w-full p-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/20 border border-amber-500/35 text-right transition space-y-0.5">
            <div class="text-xs font-extrabold text-amber-600 dark:text-amber-400">🔄 تصفير بطاقات الدراسة فقط</div>
            <div class="text-[11px] text-slate-600 dark:text-slate-300">يعيد جميع البطاقات إلى حالة جديدة (new) ويحذف جداول مراجعتها مع بقاء الإحصاءات والأرشيف والصوتيات.</div>
          </button>

          <button id="btnResetAllProgress" onclick="resetAllProgress()" class="w-full p-3 rounded-xl bg-rose-500/15 hover:bg-rose-500/20 border border-rose-500/35 text-right transition space-y-0.5">
            <div class="text-xs font-extrabold text-rose-600 dark:text-rose-400">🗑️ تصفير التقدّم والإحصاءات بالكامل</div>
            <div class="text-[11px] text-slate-600 dark:text-slate-300">يصفّر حالة البطاقات وجداول المراجعة وعدّادات الإحصاءات بالكامل دون حذف الجمل أو الصوتيات.</div>
          </button>
        </div>

        <details class="rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a] p-3 space-y-3">
          <summary class="text-xs font-extrabold cursor-pointer">🎯 إرجاع جزئي بحسب الوقت أو لبطاقات محددة (${reviewedEntries.length})</summary>
          <div class="pt-2 space-y-3">
            <div class="grid grid-cols-3 gap-2 text-xs font-extrabold">
              <button onclick="resetProgressByWindow(1,'آخر ساعة')" class="py-2 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">آخر ساعة</button>
              <button onclick="resetProgressByWindow(24,'آخر يوم')" class="py-2 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">آخر يوم</button>
              <button onclick="resetProgressByWindow(168,'آخر أسبوع')" class="py-2 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">آخر أسبوع</button>
            </div>
            <div class="space-y-2">
              <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-bold text-slate-500">تحديد بطاقات لإرجاعها للدراسة</span>
                <button onclick="resetSelectedStatsCards()" class="px-3 py-1.5 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold">إرجاع المحدد (${statsSelectedCards.size})</button>
              </div>
              <input type="text" value="${escapeAttr(statsResetFilter)}" oninput="statsResetFilter=this.value; render()" placeholder="ابحث عن بطاقة مُراجَعة..." class="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-xs font-bold" />
              <div class="max-h-56 overflow-y-auto space-y-1.5">
                ${filteredReviewed.map(({ sec, item, p }) => {
                  const checked = statsSelectedCards.has(item.id);
                  return `
                    <label class="flex items-center gap-2.5 p-2.5 rounded-xl bg-white dark:bg-[#131c2e] cursor-pointer text-xs">
                      <input type="checkbox" ${checked?'checked':''} data-card-id="${escapeAttr(item.id)}" onchange="toggleStatsSelectFromEl(this)" class="accent-teal-500 w-4 h-4 shrink-0" />
                      <div class="min-w-0 flex-1">
                        <div class="en-text font-bold truncate">${escapeHtml(item.en)}</div>
                        <div class="text-[10px] text-slate-400 truncate">${SECTION_META[sec]?.label || sec} • الاستحقاق: ${escapeHtml(formatProgressDue(p))}</div>
                      </div>
                    </label>
                  `;
                }).join('') || `<div class="p-4 text-center text-xs text-slate-400">لا توجد بطاقات مُراجَعة حالياً.</div>`}
              </div>
            </div>
          </div>
        </details>
      </section>
    </div>
  `;
}

function renderGlobalFavorites() {
  const all = [];
  Object.entries(items).forEach(([sec, arr]) => {
    (arr || []).filter(x => x.favorite).forEach(item => all.push({ sec, item }));
  });
  if (!all.length) return `<div class="p-8 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-center text-sm text-slate-500 font-bold">لا توجد عناصر في المفضّلة الشاملة بعد.</div>`;
  return `<div class="space-y-3 animate-fade">${all.map(({ sec, item }) => sec === 'dialogues' ? renderDialogueSummaryCard(item) : renderStudyCard(sec, item)).join('')}</div>`;
}

function renderPrivacy() {
  return `
    <div class="p-5 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-3 text-sm leading-relaxed animate-fade">
      <div class="font-extrabold text-base">🔒 الخصوصية والأمان</div>
      <p class="text-xs text-slate-600 dark:text-slate-300">تُحفظ جميع بياناتك التعليمية وتقدّمك في المراجعة والملفات الصوتية محلياً داخل متصفحك (localStorage و IndexedDB) ولا تُرسل إلى أي خادم خارجي.</p>
      <p class="text-xs text-slate-600 dark:text-slate-300">مفتاح Gemini API يُحفظ بشكل منفصل محلياً في <code>qabas_gemini_api_key</code> ويُستثنى تلقائياً من ملفات النسخ الاحتياطي JSON.</p>
    </div>
  `;
}


/*************************************************************************
 * 15. INIT & EVENT LISTENERS
 *************************************************************************/
window.addEventListener('DOMContentLoaded', () => {
  applyTheme();
  TTSEngine.init();
  if ('speechSynthesis' in window) {
    ensureWebVoices();
    try { window.speechSynthesis.addEventListener('voiceschanged', () => { refreshWebVoices(); updateVoicePanel(); }); } catch {}
  }
  initIndexedDB();
  checkLocalTts(false);
  checkStorageStatus(true);
  updateOnlinePill();
  window.addEventListener('online', updateOnlinePill);
  window.addEventListener('offline', updateOnlinePill);

  const gAudio = document.getElementById('globalAudioEl');
  if (gAudio) {
    gAudio.ontimeupdate = () => {
      document.getElementById('miniCurTime').textContent = formatTime(gAudio.currentTime);
      document.getElementById('miniDurTime').textContent = formatTime(gAudio.duration);
      if (gAudio.duration > 0) document.getElementById('miniSeekBar').value = Math.round((gAudio.currentTime / gAudio.duration) * 100);
    };
    gAudio.onended = () => {
      miniAudioRepeatCount += 1;
      if (miniAudioRepeatCount < 10) {
        document.getElementById('miniAudioRepeat').textContent = `تكرار: ${miniAudioRepeatCount} / 10`;
        gAudio.currentTime = 0;
        gAudio.play().catch(() => {});
      } else {
        document.getElementById('miniPlayBtn').textContent = '▶';
      }
    };
  }

  document.addEventListener('keydown', (e) => {
    if (currentView !== 'globalReview' && !(currentView === 'section' && currentSectionTab === 'review')) return;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
    const entry = reviewQueue[reviewIdx];
    if (!entry) return;
    if (e.code === 'Space') { e.preventDefault(); reviewFlipped = !reviewFlipped; render(); }
    else if (e.key === 'z' || e.key === 'Z') { undoLastReview(); }
    else if (reviewFlipped && ['1', '2', '3', '4'].includes(e.key)) { applySm2(entry.item.id, Number(e.key)); }
  });

  scheduleNextDueRefresh();
  render();
  checkAutoImports();
});
