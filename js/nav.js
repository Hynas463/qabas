/*************************************************************************
 * QABAS CENTRAL NAVIGATION, HISTORY GUARD & OVERLAY INERT (v58)
 * Standalone Vanilla JS module extracted from js/app.js:
 * - Background inert protection for modals & side drawer
 * - Side drawer open/close controls
 * - Central navStack, history.pushState/popstate guard & navBack()
 * - Main/sub-screen navigation, header action & bottom nav bar updates
 *************************************************************************/

const BACKGROUND_INERT_IDS = ['topHeader', 'swUpdateBannerSlot', 'pwaInstallBannerSlot', 'mainContent', 'miniAudioPlayer', 'bottomNav'];
function syncOverlayInert() {
  const modalOpen = isModalOpen();
  const drawerOpen = isDrawerOpen();
  const sheetOpen = typeof isQabasSheetOpen === 'function' && isQabasSheetOpen();
  const active = modalOpen || drawerOpen || sheetOpen;
  BACKGROUND_INERT_IDS.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.inert = active;
  });
  const dr = document.getElementById('sideDrawer');
  if (dr) {
    dr.inert = !drawerOpen;
    if (drawerOpen) {
      dr.removeAttribute('aria-hidden');
      dr.setAttribute('aria-modal', 'true');
    } else {
      dr.setAttribute('aria-hidden', 'true');
      dr.removeAttribute('aria-modal');
    }
  }
  const ov = document.getElementById('modalOverlay');
  if (ov) {
    if (modalOpen) {
      ov.removeAttribute('aria-hidden');
      ov.setAttribute('aria-modal', 'true');
    } else {
      ov.setAttribute('aria-hidden', 'true');
      ov.removeAttribute('aria-modal');
    }
  }
}
function initOverlayInertObserver() {
  if (typeof MutationObserver === 'undefined') return;
  const targets = [document.getElementById('modalOverlay'), document.getElementById('sideDrawer')].filter(Boolean);
  if (!targets.length) return;
  const obs = new MutationObserver(() => syncOverlayInert());
  targets.forEach(el => obs.observe(el, { attributes: true, attributeFilter: ['class'] }));
  syncOverlayInert();
}

function openDrawer() {
  pushNavOverlayHistory();
  const dr = document.getElementById('sideDrawer');
  const bd = document.getElementById('drawerBackdrop');
  if (dr) dr.classList.remove('translate-x-full');
  if (bd) bd.classList.remove('opacity-0', 'pointer-events-none');
  syncOverlayInert();
  updateDrawerProfileUi();
  updateFavBadges();
  updateDrawerNewCardsBadge();
  if (navigator.onLine && !updatesState.checking && !updatesState.lastCheckedAt) {
    checkUpdatesAndPacks(true);
  }
}
function closeDrawer(opts = {}) {
  const dr = document.getElementById('sideDrawer');
  const bd = document.getElementById('drawerBackdrop');
  const wasOpen = isDrawerOpen();
  if (dr) dr.classList.add('translate-x-full');
  if (bd) bd.classList.add('opacity-0', 'pointer-events-none');
  syncOverlayInert();
  if (wasOpen) {
    if (opts.restoreFocus !== false) {
      const trigger = document.getElementById('headerLeftBtn');
      if (trigger && typeof trigger.focus === 'function' && !trigger.inert && trigger.textContent.trim() === '☰') {
        try { trigger.focus(); } catch {}
      }
    }
    if (!opts.fromPopState && typeof history !== 'undefined' && history.state && history.state.qabasOverlay === true) {
      if (navHistoryDepth > 1) {
        silentHistoryBack();
      } else if (history.replaceState) {
        try { history.replaceState({ qabasGuard: true }, ''); } catch {}
      }
    }
  }
}

const MAX_NAV_STACK = 40;
let navStack = [{ view: 'home', params: {} }];
let navHistoryDepth = 0;
let navHistorySeq = 0;
let isPoppingState = false;
let pendingSilentHistoryBacks = 0;
let pendingNavSync = false;
let lastBackExitToastAt = 0;
let openedSubPageFromDrawer = false;

function isModalOpen() {
  const ov = document.getElementById('modalOverlay');
  return !!(ov && !ov.classList.contains('hidden'));
}

function isDrawerOpen() {
  const dr = document.getElementById('sideDrawer');
  return !!(dr && !dr.classList.contains('translate-x-full'));
}

function captureCurrentNavEntry() {
  const view = currentView || 'home';
  if (view === 'section') {
    const isGrammar = currentSection === 'tenses' && typeof grammarUiState !== 'undefined';
    return {
      view: 'section',
      params: {
        section: currentSection || 'sentences',
        sectionTab: currentSectionTab || 'study',
        studyModeView: studyModeView || 'topics',
        sentenceGroup: activeSentenceGroup || null,
        wordGroup: activeWordGroup || null,
        wordLevel: activeWordLevel || null,
        dialogueGroup: activeDialogueGroup || null,
        dialogueId: activeDialogueId || null,
        studySessionActive: !!(studySession && studySession.active),
        studySessionSec: (studySession && studySession.active) ? (studySession.sec || currentSection) : null,
        studySessionGroup: (studySession && studySession.active) ? (studySession.group || '') : '',
        studySessionTopic: (studySession && studySession.active) ? (studySession.topic || '') : '',
        studySessionOrder: (studySession && studySession.active) ? (studySession.order || studyOrder) : studyOrder,
        studySessionQueueIds: (studySession && studySession.active && Array.isArray(studySession.queueIds)) ? studySession.queueIds.slice() : null,
        studySessionIdx: (studySession && studySession.active) ? (Number(studySession.idx) || 0) : 0,
        grammarLessonId: isGrammar ? (grammarUiState.activeLessonId || null) : null,
        grammarGroupQuizCatId: (isGrammar && grammarUiState.groupQuiz) ? (grammarUiState.groupQuiz.catId || null) : null,
        grammarDrillMode: (isGrammar && grammarUiState.drillRunner) ? (grammarUiState.drillRunner.mode || null) : null
      }
    };
  }
  if (view === 'globalReview') {
    return {
      view: 'globalReview',
      params: { reviewSessionActive: !!reviewSessionActive }
    };
  }
  if (view === 'settings') {
    return {
      view: 'settings',
      params: { subPage: settingsSubPage || null }
    };
  }
  if (view === 'stats' || view === 'archive') {
    return {
      view,
      params: { returnToSettings: !!returnToSettings }
    };
  }
  return { view, params: {} };
}

function navEntryKey(entry) {
  if (!entry) return '';
  return JSON.stringify({ view: entry.view || 'home', params: entry.params || {} });
}

function pushBrowserHistoryEntry(stateObj) {
  try {
    if (typeof history === 'undefined' || !history.pushState) return;
    history.pushState(stateObj, '');
    navHistoryDepth += 1;
  } catch {}
}

function pushNavState(entryOverride = null) {
  if (isPoppingState) return false;
  lastBackExitToastAt = 0;
  const entry = entryOverride || captureCurrentNavEntry();
  const top = navStack[navStack.length - 1];
  if (top && navEntryKey(top) === navEntryKey(entry)) {
    return false;
  }
  navStack.push(entry);
  if (navStack.length > MAX_NAV_STACK) {
    navStack.splice(1, navStack.length - MAX_NAV_STACK);
  }
  pushBrowserHistoryEntry({ qabasNav: true, seq: ++navHistorySeq });
  return true;
}

function pushNavOverlayHistory() {
  if (isPoppingState) return;
  lastBackExitToastAt = 0;
  pushBrowserHistoryEntry({ qabasOverlay: true, seq: ++navHistorySeq });
}

// Backward-compatible hook for callers (e.g. security.js / imports.js) invoked before state/DOM update
function pushNavHistoryStep() {
  if (isPoppingState) return;
  lastBackExitToastAt = 0;
  pendingNavSync = true;
  Promise.resolve().then(() => {
    if (!pendingNavSync) return;
    pendingNavSync = false;
    if (
      isModalOpen() ||
      isDrawerOpen() ||
      (typeof grammarUiState !== 'undefined' && grammarUiState.placementModalOpen)
    ) {
      pushNavOverlayHistory();
    } else {
      pushNavState();
    }
  });
}

function ensureBackGuardArmed() {
  try {
    if (typeof history === 'undefined' || !history.pushState) return;
    if (navHistoryDepth <= 0) {
      history.pushState({ qabasGuard: true }, '');
      navHistoryDepth = 1;
    }
  } catch {}
}

function silentHistoryBack() {
  try {
    if (typeof history === 'undefined' || !history.back) return;
    if (navHistoryDepth <= 1) return;
    navHistoryDepth -= 1;
    pendingSilentHistoryBacks += 1;
    const token = pendingSilentHistoryBacks;
    setTimeout(() => {
      if (pendingSilentHistoryBacks >= token && pendingSilentHistoryBacks > 0) {
        pendingSilentHistoryBacks -= 1;
      }
    }, 350);
    history.back();
  } catch {}
}

function closeTopOverlay(opts = {}) {
  if (typeof isQabasSheetOpen === 'function' && isQabasSheetOpen()) {
    closeQabasSheet({ fromPopState: !!opts.fromPopState });
    return true;
  }
  if (typeof isWordPopoverOpen === 'function' && isWordPopoverOpen()) {
    closeWordPopover();
    return true;
  }
  if (isModalOpen()) {
    if (typeof closeModal === 'function') closeModal();
    else {
      const ov = document.getElementById('modalOverlay');
      if (ov) ov.classList.add('hidden');
    }
    return true;
  }
  if (typeof grammarUiState !== 'undefined' && grammarUiState.placementModalOpen) {
    if (typeof closePlacementModal === 'function') closePlacementModal();
    else {
      grammarUiState.placementModalOpen = false;
      render();
    }
    return true;
  }
  if (isDrawerOpen()) {
    closeDrawer({ fromPopState: !!opts.fromPopState });
    return true;
  }
  if (currentView === 'section' && searchOpen) {
    searchOpen = false;
    searchQuery = '';
    render();
    return true;
  }
  if (currentView === 'section' && currentSection === 'words' && typeof wordFiltersOpen !== 'undefined' && wordFiltersOpen) {
    wordFiltersOpen = false;
    render();
    return true;
  }
  return false;
}

function applyNavEntry(entry) {
  const safeEntry = (entry && entry.view) ? entry : { view: 'home', params: {} };
  const view = safeEntry.view;
  const p = safeEntry.params || {};

  if (typeof isQabasSheetOpen === 'function' && isQabasSheetOpen()) {
    closeQabasSheet({ fromPopState: true, restoreFocus: false });
  }
  stopAutoListen();
  stopDialogueSequence(false);
  if (typeof cleanupSpeechOnCardChange === 'function') cleanupSpeechOnCardChange();
  if (typeof TTSEngine !== 'undefined' && TTSEngine && typeof TTSEngine.stop === 'function') {
    TTSEngine.stop();
  }

  currentView = view;
  searchOpen = false;
  searchQuery = '';
  if (typeof wordFiltersOpen !== 'undefined') wordFiltersOpen = false;

  if (view === 'section') {
    currentSection = p.section || 'sentences';
    currentSectionTab = p.sectionTab || 'study';
    studyModeView = p.studyModeView || 'topics';
    activeSentenceGroup = p.sentenceGroup || null;
    activeWordGroup = p.wordGroup || null;
    activeWordLevel = p.wordLevel || null;
    activeDialogueGroup = p.dialogueGroup || null;
    activeDialogueId = p.dialogueId || null;
    settingsSubPage = null;
    returnToSettings = false;

    if (
      p.studySessionActive &&
      Array.isArray(p.studySessionQueueIds) &&
      p.studySessionQueueIds.length
    ) {
      studySession = {
        active: true,
        sec: p.studySessionSec || currentSection,
        group: p.studySessionGroup || '',
        topic: p.studySessionTopic || '',
        order: p.studySessionOrder || studyOrder,
        queueIds: p.studySessionQueueIds.slice(),
        idx: Math.max(0, Math.min(p.studySessionQueueIds.length - 1, Number(p.studySessionIdx) || 0))
      };
    } else if (
      p.studySessionActive &&
      studySession &&
      studySession.sec === currentSection &&
      Array.isArray(studySession.queueIds) &&
      studySession.queueIds.length
    ) {
      studySession.active = true;
    } else {
      studySession = { active: false, sec: currentSection, group: '', topic: '', order: studyOrder, queueIds: [], idx: 0 };
    }

    if (currentSection === 'tenses' && typeof grammarUiState !== 'undefined') {
      grammarUiState.placementModalOpen = false;
      grammarUiState.activeLessonId = p.grammarLessonId || null;
      grammarUiState.groupQuiz = p.grammarGroupQuizCatId ? { catId: p.grammarGroupQuizCatId } : null;
      if (p.grammarDrillMode) {
        if (!grammarUiState.drillRunner || grammarUiState.drillRunner.mode !== p.grammarDrillMode) {
          if (
            p.grammarDrillMode === 'lesson' &&
            p.grammarLessonId &&
            typeof getGrammarLessonById === 'function' &&
            typeof buildLessonRunnerSteps === 'function' &&
            typeof createRunnerState === 'function'
          ) {
            const lesson = getGrammarLessonById(p.grammarLessonId);
            const steps = lesson ? buildLessonRunnerSteps(lesson) : [];
            grammarUiState.drillRunner = steps.length ? createRunnerState('lesson', p.grammarLessonId, steps) : null;
          } else if (
            p.grammarDrillMode === 'group' &&
            p.grammarGroupQuizCatId &&
            typeof buildGroupQuizSteps === 'function' &&
            typeof createRunnerState === 'function'
          ) {
            const steps = buildGroupQuizSteps(p.grammarGroupQuizCatId);
            grammarUiState.drillRunner = steps.length ? createRunnerState('group', p.grammarGroupQuizCatId, steps) : null;
          } else {
            grammarUiState.drillRunner = null;
          }
        }
      } else {
        grammarUiState.drillRunner = null;
      }
    }
  } else if (view === 'globalReview') {
    settingsSubPage = null;
    returnToSettings = false;
    if (!reviewSessionActive && typeof restoreLastReviewSession === 'function') {
      restoreLastReviewSession();
    }
  } else if (view === 'settings') {
    settingsSubPage = p.subPage || null;
    returnToSettings = false;
    checkStorageStatus(false);
  } else if (view === 'stats' || view === 'archive') {
    returnToSettings = !!p.returnToSettings;
    if (view === 'archive') archiveRenderLimit = PAGE_SIZE;
  } else if (view === 'offline') {
    settingsSubPage = null;
    returnToSettings = false;
    checkStorageStatus(false);
  } else if (view === 'dictation') {
    settingsSubPage = null;
    returnToSettings = false;
    if (typeof resetPracticeSubModeToDefault === 'function') resetPracticeSubModeToDefault();
    if (!dictState.initialized) startDictationSession(dictState.filter, dictState.level, false);
  } else {
    settingsSubPage = null;
    returnToSettings = false;
  }

  render();
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function navBack(opts = {}) {
  const fromPopState = !!opts.fromPopState;

  // 1) Close top open modal / filter / drawer first
  if (closeTopOverlay({ fromPopState })) {
    lastBackExitToastAt = 0;
    if (fromPopState) ensureBackGuardArmed();
    return true;
  }

  // 2) Pop one logical step from navStack
  if (navStack.length > 1) {
    lastBackExitToastAt = 0;
    navStack.pop();
    const target = navStack[navStack.length - 1];
    const prevPopping = isPoppingState;
    isPoppingState = true;
    try {
      applyNavEntry(target);
    } finally {
      isPoppingState = prevPopping;
    }
    if (fromPopState) ensureBackGuardArmed();
    else silentHistoryBack();
    return true;
  }

  // 3) Defensive fallback: if stack has 1 item but currentView is not home, go to home first
  if (currentView !== 'home') {
    lastBackExitToastAt = 0;
    navStack = [{ view: 'home', params: {} }];
    const prevPopping = isPoppingState;
    isPoppingState = true;
    try {
      applyNavEntry(navStack[0]);
    } finally {
      isPoppingState = prevPopping;
    }
    if (fromPopState) ensureBackGuardArmed();
    return true;
  }

  if (!fromPopState) return false;

  // 4) At Home root: show toast for 2 seconds; second press exits app
  const now = Date.now();
  if (lastBackExitToastAt && (now - lastBackExitToastAt) < 2000) {
    lastBackExitToastAt = 0;
    try {
      isPoppingState = true;
      if (navHistoryDepth > 0) {
        const drop = navHistoryDepth + 1;
        navHistoryDepth = 0;
        history.go(-drop);
      } else {
        history.back();
      }
    } catch {}
    return true;
  }

  lastBackExitToastAt = now;
  showToast('اضغط مرة أخرى للخروج', 2000);
  ensureBackGuardArmed();
  return true;
}

function handleBrowserPopState() {
  if (pendingSilentHistoryBacks > 0) {
    pendingSilentHistoryBacks -= 1;
    return;
  }
  if (isDrawerOpen()) {
    navHistoryDepth = Math.max(0, navHistoryDepth - 1);
    closeDrawer({ fromPopState: true });
    lastBackExitToastAt = 0;
    ensureBackGuardArmed();
    return;
  }
  if (isPoppingState) {
    isPoppingState = false;
    return;
  }
  navHistoryDepth = Math.max(0, navHistoryDepth - 1);
  navBack({ fromPopState: true });
}

function initBackHistoryGuard() {
  navStack = [captureCurrentNavEntry()];
  try {
    if (typeof history === 'undefined' || !history.replaceState || !history.pushState) return;
    history.replaceState({ qabasRoot: true }, '');
    history.pushState({ qabasGuard: true }, '');
    navHistoryDepth = 1;
    window.addEventListener('popstate', handleBrowserPopState);
  } catch {}
}

function handleHeaderLeftAction() {
  openDrawer();
}

function toggleSectionSearch() {
  searchOpen = !searchOpen;
  if (searchOpen) pushNavOverlayHistory();
  else searchQuery = '';
  render();
}

function setSectionSubTab(tab) {
  const nextTab = tab === 'fav' ? 'fav' : 'study';
  if (currentSectionTab === nextTab && !(nextTab === 'study' && studySession.active)) return;
  currentSectionTab = nextTab;
  if (nextTab === 'study') {
    studySession.active = false;
    studyRenderLimit = PAGE_SIZE;
  }
  pushNavState();
  render();
}

function openStudyListView() {
  if (studyModeView === 'list') return;
  studyModeView = 'list';
  pushNavState();
  render();
}

function navigate(view, param = null, fromHistory = false) {
  stopAutoListen();
  stopDialogueSequence(false);
  if (activeDialogueId && typeof clearLastRecording === 'function') clearLastRecording();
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
    activeSentenceGroup = null;
    sentenceGroupSearch = '';
    sentenceLevelFilter = 'ALL';
    activeWordGroup = null;
    activeWordLevel = null;
    wordGroupSearch = '';
    wordLevelFilter = 'ALL';
    wordPosFilter = 'ALL';
    activeDialogueGroup = null;
    if (typeof grammarUiState !== 'undefined') grammarUiState.category = 'ALL';
    studySession = { active: false, sec: currentSection, group: '', topic: '', order: studyOrder, queueIds: [], idx: 0 };
    activeDialogueId = null;
  } else if (view === 'archive') {
    archiveRenderLimit = PAGE_SIZE;
    if (typeof canAutoProbeLocalServer === 'function' && canAutoProbeLocalServer()) {
      if (localTts.ok === true) {
        checkAutoImports();
      } else {
        checkLocalTts(false, { userInitiated: true }).then((ok) => {
          if (ok) checkAutoImports();
        });
      }
    }
  } else if (view === 'offline') {
    checkStorageStatus(false);
  } else if (view === 'settings') {
    settingsSubPage = (param && typeof param === 'object' && param.subPage) ? param.subPage : null;
    checkStorageStatus(false);
  } else if (view === 'globalReview') {
    stopAutoListen();
    if (typeof restoreLastReviewSession === 'function') {
      restoreLastReviewSession();
    } else {
      reviewSessionActive = false;
      reviewQueue = [];
      reviewIdx = 0;
      reviewFlipped = false;
    }
  } else if (view === 'dictation') {
    if (typeof resetPracticeSubModeToDefault === 'function') resetPracticeSubModeToDefault();
    if (!dictState.initialized) startDictationSession(dictState.filter, dictState.level, false);
  }
  if (!fromHistory) {
    pushNavState();
  }
  render();
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function goBack(opts = {}) {
  return navBack(opts);
}

function updateHeaderAndNav() {
  const leftBtn = document.getElementById('headerLeftBtn');
  const backBtn = document.getElementById('headerBackBtn');
  const titleEl = document.getElementById('headerTitle');
  if (leftBtn) {
    leftBtn.textContent = '☰';
    leftBtn.setAttribute('aria-label', 'القائمة الجانبية');
  }
  if (backBtn) {
    const showBack = Array.isArray(navStack) && navStack.length > 1;
    backBtn.classList.toggle('hidden', !showBack);
    backBtn.classList.toggle('flex', showBack);
  }

  if (titleEl) {
    if (currentView === 'home') titleEl.textContent = APP_NAME;
    else if (currentView === 'section') {
      titleEl.textContent = activeDialogueId ? 'تفاصيل المحادثة' : (SECTION_META[currentSection]?.label || APP_NAME);
    } else if (currentView === 'dictation') titleEl.textContent = 'تدرّب';
    else if (currentView === 'archive') titleEl.textContent = 'الأرشيف والاستيراد';
    else if (currentView === 'settings') titleEl.textContent = getSettingsHeaderTitle();
    else if (currentView === 'offline') titleEl.textContent = 'التخزين بدون إنترنت';
    else if (currentView === 'stats') titleEl.textContent = 'التقدّم والإحصاءات';
    else if (currentView === 'account') titleEl.textContent = 'الحساب';
    else if (currentView === 'favorites') titleEl.textContent = 'المفضّلة الشاملة';
    else if (currentView === 'privacy') titleEl.textContent = 'الخصوصية والأمان';
    else if (currentView === 'newCards') titleEl.textContent = 'بطاقات جديدة';
    else if (currentView === 'globalReview') titleEl.textContent = reviewSessionActive ? getReviewScopeTitle() : 'المراجعة';
  }

  const dueAll = getDueItems('all').length;
  const isStudyActive = (currentView === 'home' || currentView === 'section');
  const nav = document.getElementById('bottomNav');
  if (nav) {
    let navBtnStudy = document.getElementById('navBtnStudy');
    if (!navBtnStudy) {
      nav.innerHTML = `
        <div class="h-16 max-w-3xl mx-auto grid grid-cols-3 text-xs font-bold">
          <button id="navBtnStudy" onclick="returnToSettings=false; settingsSubPage=null; navigate('home')" class="flex flex-col items-center justify-center gap-0.5 active:scale-95 transition text-slate-500 dark:text-[#94a3b8]"><span>📖</span><span>دراسة</span></button>
          <button id="navBtnReview" onclick="returnToSettings=false; settingsSubPage=null; navigate('globalReview')" class="relative flex flex-col items-center justify-center gap-0.5 active:scale-95 transition text-slate-500 dark:text-[#94a3b8]"><span>🧠</span><span>مراجعة</span><span id="navReviewDueBadge" dir="ltr" class="en-text hidden absolute top-1.5 left-1/2 translate-x-3.5 px-1.5 rounded-full bg-rose-600 text-white text-[10px] leading-tight">0</span></button>
          <button id="navBtnDictation" onclick="returnToSettings=false; settingsSubPage=null; navigate('dictation')" class="flex flex-col items-center justify-center gap-0.5 active:scale-95 transition text-slate-500 dark:text-[#94a3b8]"><span>✍️</span><span>تدرّب</span></button>
        </div>
      `;
      navBtnStudy = document.getElementById('navBtnStudy');
    }
    const navBtnReview = document.getElementById('navBtnReview');
    const navBtnDictation = document.getElementById('navBtnDictation');
    const dueBadge = document.getElementById('navReviewDueBadge');
    const setNavBtnState = (btn, active) => {
      if (!btn) return;
      btn.classList.toggle('text-teal-700', active);
      btn.classList.toggle('dark:text-teal-400', active);
      btn.classList.toggle('text-slate-500', !active);
      btn.classList.toggle('dark:text-[#94a3b8]', !active);
      if (active) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    };
    setNavBtnState(navBtnStudy, isStudyActive);
    setNavBtnState(navBtnReview, currentView === 'globalReview');
    setNavBtnState(navBtnDictation, currentView === 'dictation');
    if (dueBadge) {
      if (dueAll > 0) {
        if (dueBadge.textContent !== String(dueAll)) dueBadge.textContent = String(dueAll);
        dueBadge.classList.remove('hidden');
      } else {
        dueBadge.classList.add('hidden');
      }
    }
  }
  updateFavBadges();
}
