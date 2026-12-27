/*************************************************************************
 * QABAS — OFFLINE QUICK WORD MATCHING GAME (Isolated Practice Sub-Mode)
 *         Does not touch SM-2 (ts-fsrs), progressMap, or Supabase sync.
 *************************************************************************/
(function () {
  const MATCH_PAIR_COUNT = 5;

  const matchState = {
    subMode: 'dictation', // 'dictation' | 'match'
    initialized: false,
    pairs: [],            // [{ id, en, ar }]
    enOrder: [],          // [{ id, text }]
    arOrder: [],          // [{ id, text }]
    selectedEnId: null,
    selectedArId: null,
    matchedIds: new Set(),
    errorEnId: null,
    errorArId: null,
    errorTimer: null,
    mistakes: 0,
    completed: false
  };

  function shuffleArray(arr) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  function extractArabicMeaning(item) {
    if (!item) return '';
    if (typeof resolveCardMeanings === 'function') {
      try {
        const res = resolveCardMeanings(item, {});
        const msa = String(res?.primary?.msa || '').trim();
        if (msa) return msa;
        const iraqi = String(res?.primary?.iraqi || '').trim();
        if (iraqi) return iraqi;
      } catch {}
    }
    return String(item.ar || item.msa || item.meaning || '').trim();
  }

  function getMatchWordPool() {
    const rawWords = Array.isArray(typeof items !== 'undefined' ? items?.words : null)
      ? items.words
      : [];
    const seenEn = new Set();
    const seenAr = new Set();
    const pool = [];

    for (let i = 0; i < rawWords.length; i++) {
      const it = rawWords[i];
      if (!it || !it.id) continue;
      if (typeof progressMap !== 'undefined' && progressMap[it.id]?.suspended) continue;
      const en = String(it.en || '').trim();
      const ar = extractArabicMeaning(it);
      if (!en || !ar) continue;
      const enKey = en.toLowerCase();
      const arKey = ar.toLowerCase();
      if (seenEn.has(enKey) || seenAr.has(arKey)) continue;
      seenEn.add(enKey);
      seenAr.add(arKey);
      pool.push({ id: String(it.id), en, ar });
    }
    return pool;
  }

  function clearErrorFlash() {
    if (matchState.errorTimer) {
      clearTimeout(matchState.errorTimer);
      matchState.errorTimer = null;
    }
    matchState.errorEnId = null;
    matchState.errorArId = null;
  }

  function startMatchRound(shouldRender = true) {
    clearErrorFlash();
    const pool = getMatchWordPool();
    const chosen = shuffleArray(pool).slice(0, MATCH_PAIR_COUNT);

    matchState.initialized = true;
    matchState.pairs = chosen;
    matchState.enOrder = shuffleArray(chosen.map(p => ({ id: p.id, text: p.en })));
    matchState.arOrder = shuffleArray(chosen.map(p => ({ id: p.id, text: p.ar })));
    matchState.selectedEnId = null;
    matchState.selectedArId = null;
    matchState.matchedIds = new Set();
    matchState.mistakes = 0;
    matchState.completed = false;

    if (shouldRender && typeof render === 'function') {
      render();
    }
  }

  function getPracticeSubMode() {
    if (matchState.subMode === 'match') return 'match';
    if (matchState.subMode === 'cloze') return 'cloze';
    return 'dictation';
  }

  function setPracticeSubMode(mode, shouldRender = true) {
    const next = mode === 'match' ? 'match' : (mode === 'cloze' ? 'cloze' : 'dictation');
    if (matchState.subMode === next && (next !== 'match' || matchState.initialized)) {
      return;
    }
    clearErrorFlash();
    matchState.subMode = next;
    if (next === 'match') {
      if (!matchState.initialized || matchState.pairs.length === 0) {
        startMatchRound(false);
      }
    } else if (next === 'cloze') {
      if (typeof ensureClozeRound === 'function') {
        ensureClozeRound();
      }
    } else if (typeof dictState !== 'undefined' && !dictState.initialized && typeof startDictationSession === 'function') {
      startDictationSession(dictState.filter, dictState.level, false);
    }
    if (shouldRender && typeof render === 'function') {
      if (window.QabasSfx) window.QabasSfx.tap();
      render();
    }
  }

  function resetPracticeSubModeToDefault() {
    clearErrorFlash();
    matchState.subMode = 'dictation';
  }

  function renderPracticeModeSwitcher() {
    const active = getPracticeSubMode();
    const isDict = active === 'dictation';
    const isMatch = active === 'match';
    const isCloze = active === 'cloze';
    return `
      <div class="qabas-practice-switcher" role="group" aria-label="اختيار نشاط التدريب">
        <button type="button"
                id="practiceModeBtnDictation"
                onclick="setPracticeSubMode('dictation')"
                aria-pressed="${isDict ? 'true' : 'false'}"
                class="qabas-practice-tab rounded-xl${isDict ? ' is-active' : ''}">
          ✍️ إملاء
        </button>
        <button type="button"
                id="practiceModeBtnMatch"
                onclick="setPracticeSubMode('match')"
                aria-pressed="${isMatch ? 'true' : 'false'}"
                class="qabas-practice-tab rounded-xl${isMatch ? ' is-active' : ''}">
          🔗 مطابقة
        </button>
        <button type="button"
                id="practiceModeBtnCloze"
                onclick="setPracticeSubMode('cloze')"
                aria-pressed="${isCloze ? 'true' : 'false'}"
                class="qabas-practice-tab rounded-xl${isCloze ? ' is-active' : ''}">
          🧩 فراغ
        </button>
      </div>
    `;
  }

  function evaluateMatchSelection() {
    const enId = matchState.selectedEnId;
    const arId = matchState.selectedArId;
    if (!enId || !arId) return;

    if (enId === arId) {
      matchState.matchedIds.add(enId);
      matchState.selectedEnId = null;
      matchState.selectedArId = null;
      const done = matchState.matchedIds.size >= matchState.pairs.length && matchState.pairs.length > 0;
      if (done) {
        matchState.completed = true;
        if (typeof recordDailyActivity === 'function') recordDailyActivity(1);
        if (window.QabasSfx) window.QabasSfx.complete();
      } else {
        if (window.QabasSfx) window.QabasSfx.success();
      }
      if (typeof render === 'function') render();
      return;
    }

    // Mismatch: subtle error flash then clear
    matchState.mistakes += 1;
    matchState.errorEnId = enId;
    matchState.errorArId = arId;
    matchState.selectedEnId = null;
    matchState.selectedArId = null;
    if (window.QabasSfx) window.QabasSfx.error();
    if (typeof render === 'function') render();

    matchState.errorTimer = setTimeout(() => {
      matchState.errorTimer = null;
      matchState.errorEnId = null;
      matchState.errorArId = null;
      if (typeof currentView !== 'undefined' && currentView === 'dictation' && getPracticeSubMode() === 'match') {
        if (typeof render === 'function') render();
      }
    }, 420);
  }

  function handleMatchPick(side, id) {
    if (!id || matchState.completed) return;
    const cardId = String(id);
    if (matchState.matchedIds.has(cardId)) return;

    if (matchState.errorTimer) {
      clearErrorFlash();
    }

    if (side === 'en') {
      matchState.selectedEnId = (matchState.selectedEnId === cardId) ? null : cardId;
    } else if (side === 'ar') {
      matchState.selectedArId = (matchState.selectedArId === cardId) ? null : cardId;
    } else {
      return;
    }

    if (matchState.selectedEnId && matchState.selectedArId) {
      evaluateMatchSelection();
    } else {
      if (window.QabasSfx) window.QabasSfx.tap();
      if (typeof render === 'function') render();
    }
  }

  function handleMatchPickFromBtn(btn) {
    if (!btn) return;
    const side = btn.getAttribute('data-match-side');
    const id = btn.getAttribute('data-match-id');
    handleMatchPick(side, id);
  }

  function renderMatchTab() {
    if (!matchState.initialized) {
      startMatchRound(false);
    }

    const switcherHtml = renderPracticeModeSwitcher();
    const total = matchState.pairs.length;
    const matched = matchState.matchedIds.size;

    if (total < 2) {
      return `
        <div class="space-y-4 animate-fade">
          ${switcherHtml}
          <section class="qabas-match-surface p-6 rounded-2xl text-center space-y-3">
            <div class="text-3xl">🔗</div>
            <div class="font-extrabold text-base">لا توجد كلمات كافية للمطابقة بعد</div>
            <div class="text-xs qabas-match-muted">أضف كلمتين على الأقل مع معانيها العربية لتبدأ جولة المطابقة السريعة.</div>
            <button type="button" onclick="navigate('home')" class="qabas-match-secondary px-4 py-2.5 rounded-xl text-xs font-extrabold">📖 الذهاب لتبويب الدراسة</button>
          </section>
        </div>
      `;
    }

    if (matchState.completed) {
      return `
        <div class="space-y-4 animate-fade">
          ${switcherHtml}
          <section class="qabas-match-surface p-7 rounded-2xl text-center space-y-3.5">
            <div class="text-4xl">🎉</div>
            <div class="font-extrabold text-base">أحسنت! أكملت جولة المطابقة بنجاح</div>
            <div class="text-xs qabas-match-muted">
              طابقت ${total} من ${total} أزواج${matchState.mistakes === 0 ? ' • بدون أي خطأ!' : ` • أخطاء: ${matchState.mistakes}`}
            </div>
            <div class="pt-1">
              <button type="button" id="matchNewRoundBtn" onclick="startMatchRound(true)" class="qabas-match-primary px-5 py-2.5 rounded-xl text-xs font-extrabold">
                🔄 جولة جديدة
              </button>
            </div>
          </section>
        </div>
      `;
    }

    const enCardsHtml = matchState.enOrder.map((entry) => {
      const isMatched = matchState.matchedIds.has(entry.id);
      const isSelected = matchState.selectedEnId === entry.id;
      const isError = matchState.errorEnId === entry.id;
      const stateClass = isMatched
        ? ' is-matched'
        : (isError ? ' is-error' : (isSelected ? ' is-selected' : ''));
      return `
        <button type="button"
                data-match-side="en"
                data-match-id="${escapeAttr(entry.id)}"
                onclick="handleMatchPickFromBtn(this)"
                ${isMatched ? 'disabled' : ''}
                aria-pressed="${isSelected ? 'true' : 'false'}"
                class="qabas-match-card rounded-xl${stateClass}">
          <span dir="ltr" class="qabas-match-en en-text">${escapeHtml(entry.text)}</span>
          ${isMatched ? '<span class="qabas-match-check" aria-hidden="true">✓</span>' : ''}
        </button>
      `;
    }).join('');

    const arCardsHtml = matchState.arOrder.map((entry) => {
      const isMatched = matchState.matchedIds.has(entry.id);
      const isSelected = matchState.selectedArId === entry.id;
      const isError = matchState.errorArId === entry.id;
      const stateClass = isMatched
        ? ' is-matched'
        : (isError ? ' is-error' : (isSelected ? ' is-selected' : ''));
      return `
        <button type="button"
                data-match-side="ar"
                data-match-id="${escapeAttr(entry.id)}"
                onclick="handleMatchPickFromBtn(this)"
                ${isMatched ? 'disabled' : ''}
                aria-pressed="${isSelected ? 'true' : 'false'}"
                class="qabas-match-card rounded-xl${stateClass}">
          <span class="qabas-match-ar">${escapeHtml(entry.text)}</span>
          ${isMatched ? '<span class="qabas-match-check" aria-hidden="true">✓</span>' : ''}
        </button>
      `;
    }).join('');

    return `
      <div class="space-y-3.5 animate-fade">
        ${switcherHtml}

        <div class="flex items-center justify-between gap-2 px-1 text-xs font-bold">
          <span>المطابقة السريعة • <span class="qabas-match-accent">${matched} / ${total}</span></span>
          <button type="button" onclick="startMatchRound(true)" class="qabas-match-secondary px-3 py-1.5 rounded-xl text-[11px] font-extrabold min-h-[36px]">
            🔀 جولة جديدة
          </button>
        </div>

        <section class="qabas-match-surface p-3.5 sm:p-4 rounded-2xl space-y-3">
          <div class="text-[11px] font-semibold qabas-match-muted text-center">
            اختر الكلمة الإنجليزية ثم طابقها مع معناها العربي
          </div>
          <div class="qabas-match-grid">
            <div class="qabas-match-col" aria-label="الكلمات الإنجليزية">
              ${enCardsHtml}
            </div>
            <div class="qabas-match-col" aria-label="المعاني العربية">
              ${arCardsHtml}
            </div>
          </div>
        </section>
      </div>
    `;
  }

  window.getPracticeSubMode = getPracticeSubMode;
  window.setPracticeSubMode = setPracticeSubMode;
  window.resetPracticeSubModeToDefault = resetPracticeSubModeToDefault;
  window.renderPracticeModeSwitcher = renderPracticeModeSwitcher;
  window.startMatchRound = startMatchRound;
  window.handleMatchPick = handleMatchPick;
  window.handleMatchPickFromBtn = handleMatchPickFromBtn;
  window.renderMatchTab = renderMatchTab;
})();
