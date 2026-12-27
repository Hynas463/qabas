/*************************************************************************
 * QABAS — STANDALONE DICTATION TAB (3 Levels + Damerau-Levenshtein + Spaced Re-queue)
 *         Completely independent of SM-2 progressMap, due dates, and stats!
 *************************************************************************/
let dictState = {
  initialized: false,
  filter: 'all',    // all | words | sentences | study
  level: 'easy',    // easy | medium | hard
  queue: [],        // [{ sec, cardId, isRetry, puzzle }]
  idx: 0,
  userInput: '',
  pickedTiles: [],
  checked: false,
  lastEval: null,
  hintShown: false,
  correctCount: 0,
  answeredCount: 0,
  retryGapToggle: false
};

const DICT_STOPWORDS = new Set([
  'the','a','an','is','am','are','was','were','be','to','in','on','at','of','for','it','i','you','we','they','he','she','my','your','our','this','that','and','or','so','as','by'
]);

function getDictationScopeMode() {
  if (typeof getPracticeFilters === 'function') {
    const s = getPracticeFilters().scope;
    if (s === 'review' || s === 'fav' || s === 'all') return s;
  }
  return settings.dictationScopeMode === 'review' ? 'review' : 'all';
}

function setDictationScopeMode(mode) {
  const next = (mode === 'review' || mode === 'fav') ? mode : 'all';
  if (typeof setPracticeFilterField === 'function') {
    setPracticeFilterField('scope', next);
    return;
  }
  settings.dictationScopeMode = next === 'review' ? 'review' : 'all';
  persistSettings();
  startDictationSession(dictState.filter, dictState.level, false);
}

function normalizeDictationFilter(filter = dictState.filter) {
  if (filter === 'academic') return 'study';
  if (typeof filter === 'string' && filter.startsWith('custom:')) {
    const sid = filter.slice('custom:'.length);
    const exists = Array.isArray(customSessions) && customSessions.some(s => s && s.id === sid);
    return exists ? filter : 'all';
  }
  if (filter === 'study' || (Array.isArray(REVIEW_SECS) && REVIEW_SECS.includes(filter))) return filter;
  return 'all';
}

function resolveDictationScope(cleanFilter) {
  if (cleanFilter === 'study') return 'study';
  if (typeof cleanFilter === 'string' && cleanFilter.startsWith('custom:')) {
    const sid = cleanFilter.slice('custom:'.length);
    const found = (Array.isArray(customSessions) ? customSessions : []).find(s => s && s.id === sid);
    if (found) {
      return { type: 'custom', id: found.id, name: found.name, sections: found.sections || [], topics: found.topics || [] };
    }
    return 'all';
  }
  return cleanFilter;
}

function getDictationPool(filter = dictState.filter, scopeMode = getDictationScopeMode()) {
  const cleanFilter = normalizeDictationFilter(filter);
  const scope = resolveDictationScope(cleanFilter);
  const isCustom = !!(scope && typeof scope === 'object' && scope.type === 'custom');
  const pool = [];
  REVIEW_SECS.forEach(sec => {
    (items[sec] || []).forEach(it => {
      if (!it || !String(it.en || '').trim()) return;
      if (scope === 'study') {
        const ok = (sec === 'words' && it.topic === STUDY_TERMS_TOPIC) || (sec === 'sentences' && it.topic === SCIENTIFIC_SENTENCES_TOPIC);
        if (!ok) return;
      } else if (!itemMatchesScope(scope, sec, it)) {
        return;
      }
      if (progressMap[it.id]?.suspended) return;
      if (typeof itemMatchesPracticeFilters === 'function') {
        if (!itemMatchesPracticeFilters(it, { scopeOverride: scopeMode, skipGlobalCefr: isCustom })) return;
      } else {
        if (!isCustom && typeof itemMatchesCefrFilter === 'function' && !itemMatchesCefrFilter(it)) return;
        if (scopeMode === 'review' && isCardNew(it)) return;
        if (scopeMode === 'fav' && !it.favorite) return;
      }
      pool.push({ sec, item: it });
    });
  });
  return pool;
}

function normalizeForDictation(str, ignorePunct = settings.dictationIgnorePunctuation) {
  let s = String(str ?? '')
    .replace(/[\u2018\u2019\u201B`]/g, "'")
    .replace(/[\u201C\u201D]/g, '"');
  if (ignorePunct) {
    s = s.toLowerCase()
         .replace(/'/g, '')
         .replace(/[-—–\/\\]/g, ' ')
         .replace(/[.,!?;:"()\[\]{}…]/g, '');
  }
  return s.trim().replace(/\s+/g, ' ');
}

function damerauLevenshteinAlign(aStr, bStr) {
  const a = Array.from(String(aStr ?? ''));
  const b = Array.from(String(bStr ?? ''));
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Int32Array(n + 1));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1] && a[i - 1] !== a[i - 2]) {
        best = Math.min(best, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = best;
    }
  }

  const ops = [];
  let i = m, j = n;
  while (i > 0 || j > 0) {
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1] && a[i - 1] !== a[i - 2] && dp[i][j] === dp[i - 2][j - 2] + 1) {
      ops.push({ type: 'transpose', user: a[i - 2] + a[i - 1], target: b[j - 2] + b[j - 1] });
      i -= 2; j -= 2;
    } else if (i > 0 && j > 0 && dp[i][j] === dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)) {
      if (a[i - 1] === b[j - 1]) ops.push({ type: 'match', user: a[i - 1], target: b[j - 1] });
      else ops.push({ type: 'sub', user: a[i - 1], target: b[j - 1] });
      i--; j--;
    } else if (j > 0 && (i === 0 || dp[i][j] === dp[i][j - 1] + 1)) {
      ops.push({ type: 'missing', user: '', target: b[j - 1] });
      j--;
    } else {
      ops.push({ type: 'extra', user: a[i - 1], target: '' });
      i--;
    }
  }
  ops.reverse();
  return { distance: dp[m][n], ops };
}

function evaluateDictationStrings(userRaw, targetRaw, ignorePunct = settings.dictationIgnorePunctuation) {
  const normUser = normalizeForDictation(userRaw, ignorePunct);
  const normTarget = normalizeForDictation(targetRaw, ignorePunct);
  const { distance, ops } = damerauLevenshteinAlign(normUser, normTarget);
  const maxLen = Math.max(normUser.length, normTarget.length);
  let similarity = normUser.length === 0
    ? 0
    : (maxLen === 0 ? 100 : Math.max(0, Math.round(((maxLen - distance) / maxLen) * 100)));
  const exact = normUser.length > 0 && distance === 0;
  let passed = normUser.length > 0 && similarity >= 85;
  if (!ignorePunct && normUser.length > 0 && !exact) {
    let punctErrs = 0;
    let caseErrs = 0;
    const punctRe = /[.,!?;:'"()\[\]{}…\-—–]/;
    for (const op of ops) {
      if (op.type === 'match') continue;
      if (op.type === 'sub' && op.user.toLowerCase() === op.target.toLowerCase()) {
        caseErrs += 1;
      } else if (punctRe.test(op.user + op.target)) {
        punctErrs += 1;
      }
    }
    if (punctErrs > 0 || caseErrs > 0) {
      const strictPenalty = punctErrs * 12 + caseErrs * 8;
      similarity = Math.max(0, Math.min(80, similarity - strictPenalty));
      passed = false;
    }
  }

  const userSpans = ops.map(op => {
    if (op.type === 'match') return `<span class="text-emerald-600 dark:text-emerald-400">${escapeHtml(op.user)}</span>`;
    if (op.type === 'transpose') return `<span class="px-0.5 rounded bg-amber-500/20 text-amber-600 dark:text-amber-300 underline" title="تبديل حرفين متجاورين">${escapeHtml(op.user)}</span>`;
    if (op.type === 'sub' || op.type === 'extra') return `<span class="px-0.5 rounded bg-rose-500/20 text-rose-500 line-through">${escapeHtml(op.user)}</span>`;
    return `<span class="px-0.5 rounded bg-rose-500/15 text-rose-500 font-extrabold">_</span>`;
  }).join('');

  const targetSpans = ops.map(op => {
    if (op.type === 'match') return `<span class="text-emerald-600 dark:text-emerald-400">${escapeHtml(op.target)}</span>`;
    if (op.type === 'transpose') return `<span class="px-0.5 rounded bg-amber-500/20 text-amber-600 dark:text-amber-300 font-extrabold">${escapeHtml(op.target)}</span>`;
    if (op.type === 'sub' || op.type === 'missing') return `<span class="px-0.5 rounded bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 font-extrabold underline">${escapeHtml(op.target)}</span>`;
    return '';
  }).join('');

  return {
    exact,
    passed,
    similarity,
    distance,
    normUser,
    normTarget,
    userDiffHtml: userSpans,
    targetDiffHtml: targetSpans
  };
}

function stripOuterPunct(tok) {
  const s = String(tok || '');
  const m = s.match(/^([^A-Za-z0-9']*)([A-Za-z0-9'][A-Za-z0-9'-]*[A-Za-z0-9']|[A-Za-z0-9'])([^A-Za-z0-9']*)$/);
  if (!m) return { lead: '', core: s, trail: '' };
  return { lead: m[1], core: m[2], trail: m[3] };
}

function buildEasyPuzzle(sec, item) {
  const text = String(item.en || '').trim();
  const tokens = text.split(/\s+/).filter(Boolean);

  if (tokens.length <= 1) {
    const { core } = stripOuterPunct(text);
    const cleanWord = (settings.dictationIgnorePunctuation ? core.replace(/'/g, '') : text) || text;
    const chars = Array.from(cleanWord);
    const tiles = chars.map((ch, idx) => ({ idx, ch }));
    for (let attempt = 0; attempt < 6; attempt++) {
      for (let i = tiles.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
      }
      if (tiles.map(t => t.ch).join('').toLowerCase() !== cleanWord.toLowerCase()) break;
    }
    return { mode: 'scramble', targetWord: cleanWord, tiles };
  }

  const parsed = tokens.map((tok, i) => ({ i, tok, ...stripOuterPunct(tok) }));
  const candidates = parsed.filter(p => p.core.length >= 4 && !DICT_STOPWORDS.has(p.core.toLowerCase()));
  const pool = candidates.length ? candidates : parsed.filter(p => p.core.length >= 2);
  const chosen = (pool.length ? pool : parsed)[Math.floor(Math.random() * (pool.length || parsed.length))];

  const before = tokens.slice(0, chosen.i).join(' ');
  const after = tokens.slice(chosen.i + 1).join(' ');

  const targetCore = chosen.core;
  const targetLower = targetCore.toLowerCase();
  const targetLen = targetCore.length;
  const targetIsStop = DICT_STOPWORDS.has(targetLower);
  const targetStartsUpper = /^[A-Z]/.test(targetCore);
  const targetIsAllUpper = targetCore.length > 1 && targetCore === targetCore.toUpperCase();
  const targetSuffix = targetLen >= 5 ? targetLower.slice(-3) : (targetLen >= 4 ? targetLower.slice(-2) : '');
  const sentenceWordsLower = new Set(parsed.map(p => p.core.toLowerCase()));
  const cleanWordRe = /^[A-Za-z]+(?:'[A-Za-z]+)?$/;
  const scoredMap = new Map();

  const scoreCandidate = (rawWord, sameSec, sameContext) => {
    const c = stripOuterPunct(rawWord).core;
    if (!c || c.length < 3 || !cleanWordRe.test(c)) return;
    const low = c.toLowerCase();
    if (low === targetLower || sentenceWordsLower.has(low)) return;
    if (!targetIsStop && DICT_STOPWORDS.has(low)) return;
    const isAllUpper = c.length > 1 && c === c.toUpperCase();
    if (isAllUpper !== targetIsAllUpper) return;
    const lenDiff = Math.abs(c.length - targetLen);
    if (lenDiff > Math.max(4, Math.ceil(targetLen * 0.6))) return;

    let displayWord = c;
    if (chosen.i === 0 && targetStartsUpper && !targetIsAllUpper) {
      displayWord = c.charAt(0).toUpperCase() + c.slice(1);
    } else if (!targetStartsUpper && /^[A-Z]/.test(c)) {
      return; // Avoid mid-sentence proper nouns when target is lowercase
    }

    let score = 0;
    if (sameContext) score += 4;
    if (sameSec) score += 2;
    if (lenDiff <= 1) score += 4;
    else if (lenDiff <= 2) score += 2;
    else if (lenDiff <= 3) score += 1;
    if (targetSuffix && low.endsWith(targetSuffix)) score += 3;
    if (low[0] === targetLower[0]) score += 1;

    const prev = scoredMap.get(low);
    if (!prev || score > prev.score) {
      scoredMap.set(low, { word: displayWord, score });
    }
  };

  REVIEW_SECS.forEach(s => {
    const sameSec = s === sec;
    (items[s] || []).forEach(it => {
      if (!it || it.id === item.id) return;
      const sameContext = !!(
        (item.topic && it.topic && it.topic === item.topic) ||
        (item.group && it.group && it.group === item.group)
      );
      String(it.en || '').split(/\s+/).forEach(w => scoreCandidate(w, sameSec, sameContext));
    });
  });

  const ranked = Array.from(scoredMap.values())
    .sort((a, b) => (b.score - a.score) || (Math.random() - 0.5));
  const topPool = ranked.slice(0, Math.min(18, ranked.length)).map(x => x.word);
  for (let i = topPool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [topPool[i], topPool[j]] = [topPool[j], topPool[i]];
  }
  const choices = [targetCore, ...topPool.slice(0, 3)];
  for (let i = choices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [choices[i], choices[j]] = [choices[j], choices[i]];
  }

  return {
    mode: 'blank',
    before,
    after,
    leadPunct: chosen.lead,
    trailPunct: chosen.trail,
    targetWord: chosen.core,
    choices
  };
}

function findDictCard(sec, cardId) {
  return (items[sec] || []).find(x => x.id === cardId) || null;
}

function prepareCurrentDictationCard(autoPlay = false) {
  dictState.userInput = '';
  dictState.pickedTiles = [];
  dictState.checked = false;
  dictState.lastEval = null;
  dictState.hintShown = false;
  const entry = dictState.queue[dictState.idx];
  if (!entry) return;
  const item = findDictCard(entry.sec, entry.cardId);
  if (!item) return;
  if (dictState.level === 'easy' && !entry.puzzle) {
    entry.puzzle = buildEasyPuzzle(entry.sec, item);
  }
  if (autoPlay && (dictState.level === 'medium' || dictState.level === 'hard')) {
    TTSEngine.speak(item.en, { cardId: item.id });
  }
}

function startDictationSession(filter = dictState.filter, level = dictState.level, autoPlay = false) {
  TTSEngine.stop();
  dictState.initialized = true;
  dictState.filter = normalizeDictationFilter(filter);
  dictState.level = level;
  const pool = getDictationPool(dictState.filter).slice();
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const roundLimit = typeof getPracticeRoundSize === 'function' ? getPracticeRoundSize() : pool.length;
  dictState.queue = pool.slice(0, roundLimit).map(e => ({ sec: e.sec, cardId: e.item.id, isRetry: false, puzzle: null }));
  dictState.idx = 0;
  dictState.correctCount = 0;
  dictState.answeredCount = 0;
  prepareCurrentDictationCard(autoPlay);
  if (currentView === 'dictation') render();
}

function pickDictationTile(pos) {
  if (dictState.checked) return;
  const entry = dictState.queue[dictState.idx];
  const tiles = entry?.puzzle?.tiles;
  if (!tiles || pos < 0 || pos >= tiles.length) return;
  if (dictState.pickedTiles.includes(pos)) return;
  dictState.pickedTiles.push(pos);
  dictState.userInput = dictState.pickedTiles.map(p => tiles[p].ch).join('');
  if (window.QabasSfx) window.QabasSfx.tap();
  render();
}

function popDictationTile(pickedIdx = -1) {
  if (dictState.checked || !dictState.pickedTiles.length) return;
  const entry = dictState.queue[dictState.idx];
  const tiles = entry?.puzzle?.tiles || [];
  if (pickedIdx >= 0 && pickedIdx < dictState.pickedTiles.length) {
    dictState.pickedTiles.splice(pickedIdx, 1);
  } else {
    dictState.pickedTiles.pop();
  }
  dictState.userInput = dictState.pickedTiles.map(p => tiles[p]?.ch || '').join('');
  render();
}

function clearDictationTiles() {
  if (dictState.checked) return;
  dictState.pickedTiles = [];
  dictState.userInput = '';
  render();
}

function pickDictationChoiceFromBtn(el) {
  if (!el || dictState.checked) return;
  dictState.userInput = el.getAttribute('data-choice') || '';
  const inp = document.getElementById('dictInput');
  if (inp) inp.value = dictState.userInput;
  if (window.QabasSfx) window.QabasSfx.tap();
  render();
}

function submitDictationAnswer() {
  if (dictState.checked) {
    nextDictationCard();
    return;
  }
  const entry = dictState.queue[dictState.idx];
  if (!entry) return;
  const item = findDictCard(entry.sec, entry.cardId);
  if (!item) return;

  const inp = document.getElementById('dictInput');
  if (inp) dictState.userInput = inp.value;

  const isEasySubWord = dictState.level === 'easy' && entry.puzzle;
  const targetStr = isEasySubWord ? entry.puzzle.targetWord : item.en;
  const ev = evaluateDictationStrings(dictState.userInput, targetStr, settings.dictationIgnorePunctuation);

  dictState.checked = true;
  dictState.answeredCount += 1;
  let reinsertedAfter = 0;

  if (ev.passed) {
    dictState.correctCount += 1;
    if (typeof recordDailyActivity === 'function') recordDailyActivity(1);
    if (window.QabasSfx) window.QabasSfx.success();
  } else {
    if (window.QabasSfx) window.QabasSfx.error();
    const desiredGap = dictState.retryGapToggle ? 3 : 2;
    dictState.retryGapToggle = !dictState.retryGapToggle;
    let remaining = dictState.queue.length - (dictState.idx + 1);

    if (remaining < 2) {
      const pool = getDictationPool(dictState.filter).filter(p => p.item.id !== entry.cardId);
      while (remaining < 2 && pool.length > 0) {
        const pick = pool[Math.floor(Math.random() * pool.length)];
        dictState.queue.push({ sec: pick.sec, cardId: pick.item.id, isRetry: false, puzzle: null });
        remaining = dictState.queue.length - (dictState.idx + 1);
        if (pool.length === 1) break;
      }
    }

    const actualGap = remaining >= 2 ? Math.min(desiredGap, remaining) : remaining;
    const insertAt = dictState.idx + 1 + actualGap;
    dictState.queue.splice(insertAt, 0, {
      sec: entry.sec,
      cardId: entry.cardId,
      isRetry: true,
      puzzle: null
    });
    reinsertedAfter = actualGap;
  }

  dictState.lastEval = Object.assign({}, ev, {
    targetDisplay: targetStr,
    fullSentence: item.en,
    reinsertedAfter
  });
  render();
}

function nextDictationCard() {
  dictState.idx += 1;
  if (dictState.idx < dictState.queue.length) {
    prepareCurrentDictationCard(true);
  }
  render();
}

function toggleDictationPunctuation() {
  settings.dictationIgnorePunctuation = !settings.dictationIgnorePunctuation;
  persistSettings();
  if (dictState.initialized && dictState.level === 'easy') {
    dictState.queue.forEach(e => { e.puzzle = null; });
  }
  render();
  showToast(settings.dictationIgnorePunctuation ? 'الترقيم: مرن ✓' : 'الترقيم: صارم');
}

function renderDictationTab() {
  dictState.filter = normalizeDictationFilter(dictState.filter);
  const scopeMode = getDictationScopeMode();
  const sortedCustom = typeof getSortedCustomSessions === 'function'
    ? getSortedCustomSessions()
    : (Array.isArray(customSessions) ? customSessions : []);

  const filters = [
    ['all', '🌐 الكل'],
    ['sentences', `${SECTION_META.sentences.icon} ${SECTION_META.sentences.label}`],
    ['words', `${SECTION_META.words.icon} ${SECTION_META.words.label}`],
    ['tenses', `${SECTION_META.tenses.icon} القواعد`],
    ...sortedCustom.map(s => [`custom:${s.id}`, `${s.pinned ? '📌' : '⭐'} ${s.name}`])
  ];
  const levels = [
    ['easy', '🟢 سهل'],
    ['medium', '🟡 متوسط'],
    ['hard', '🔴 صعب']
  ];

  const reviewPoolCount = getDictationPool(dictState.filter, 'review').length;
  const allPoolCount = getDictationPool(dictState.filter, 'all').length;
  const poolCount = scopeMode === 'review'
    ? reviewPoolCount
    : (scopeMode === 'fav' ? getDictationPool(dictState.filter, 'fav').length : allPoolCount);

  if (poolCount > 0 && (!dictState.queue.length || !findDictCard(dictState.queue[0]?.sec, dictState.queue[0]?.cardId))) {
    startDictationSession(dictState.filter, dictState.level, false);
  }

  const practiceSwitcherHtml = typeof renderPracticeModeSwitcher === 'function' ? renderPracticeModeSwitcher() : '';

  const controlsHtml = `
    <div class="dict-controls-row no-scrollbar p-2.5 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a]">
      <div id="dictScopeToggle" class="flex items-center gap-0.5 p-0.5 rounded-xl bg-slate-100 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a] text-[11px] font-extrabold shrink-0">
        <button type="button" data-dict-scope="review" onclick="selectDictScopeModeFromBtn(this)" class="min-h-[38px] px-2.5 py-1.5 rounded-lg transition whitespace-nowrap inline-flex items-center justify-center ${scopeMode === 'review' ? 'bg-teal-500 text-slate-950 shadow-sm' : 'text-slate-600 dark:text-[#94a3b8]'}">مراجعة (${reviewPoolCount})</button>
        <button type="button" data-dict-scope="all" onclick="selectDictScopeModeFromBtn(this)" class="min-h-[38px] px-2.5 py-1.5 rounded-lg transition whitespace-nowrap inline-flex items-center justify-center ${scopeMode === 'all' ? 'bg-teal-500 text-slate-950 shadow-sm' : 'text-slate-600 dark:text-[#94a3b8]'}">الكل (${allPoolCount})</button>
      </div>
      <select id="dictFilterSelect" aria-label="فلتر القسم" onchange="startDictationSession(this.value, dictState.level, false)" class="dict-filter-select min-h-[38px] px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a] text-[11px] font-extrabold shrink-0 focus:outline-none focus:border-teal-400">
        ${filters.map(([k, lbl]) => `<option value="${escapeAttr(k)}" ${dictState.filter === k ? 'selected' : ''}>${escapeHtml(lbl)}</option>`).join('')}
      </select>
      <button type="button" onclick="openCustomSessionModal()" title="جلسة مخصصة" aria-label="جلسة مخصصة" class="dict-custom-btn shrink-0 min-w-[38px] min-h-[38px] w-[38px] h-[38px] rounded-xl text-sm font-extrabold border border-dashed border-teal-500/45 text-teal-600 dark:text-teal-400 bg-teal-500/10 inline-flex items-center justify-center">+</button>
      <div class="flex items-center gap-0.5 p-0.5 rounded-xl bg-slate-100 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a] text-[11px] font-extrabold shrink-0">
        ${levels.map(([k, lbl]) => `
          <button type="button" data-dict-level="${escapeAttr(k)}" onclick="selectDictLevelFromBtn(this)" class="min-h-[38px] px-2.5 py-1.5 rounded-lg transition whitespace-nowrap inline-flex items-center justify-center ${dictState.level === k ? 'bg-indigo-500 text-white' : 'text-slate-600 dark:text-[#94a3b8]'}">${escapeHtml(lbl)}</button>
        `).join('')}
      </div>
      <button type="button" id="dictPunctToggle" onclick="toggleDictationPunctuation()" class="shrink-0 min-h-[38px] px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold border transition whitespace-nowrap inline-flex items-center justify-center ${settings.dictationIgnorePunctuation ? 'bg-teal-500/15 text-teal-600 dark:text-teal-400 border-teal-500/40' : 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/40'}" title="تبديل وضع علامات الترقيم">
        ${settings.dictationIgnorePunctuation ? 'مرن' : 'صارم'}
      </button>
    </div>
  `;

  if (poolCount === 0) {
    return `
      <div class="space-y-4 animate-fade">
        ${practiceSwitcherHtml}
        ${controlsHtml}
        <div class="p-8 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-center space-y-3">
          <div class="text-3xl">✍️</div>
          <div class="font-extrabold text-base">${scopeMode === 'review' ? 'لا توجد بطاقات مراجعة في هذا الفلتر بعد' : 'لا توجد بطاقات مطابقة لهذا الفلتر'}</div>
          <div class="text-xs text-slate-500 dark:text-[#94a3b8]">${scopeMode === 'review' ? 'أنت في وضع «بطاقات المراجعة فقط». يمكنك التبديل إلى «الكل (شامل)» للتدرب فوراً دون المساس بمواعيد المراجعة، أو دراسة بطاقات جديدة أولاً.' : 'أضف بطاقات لهذا القسم أو اختر جلسة أخرى.'}</div>
          <div class="flex items-center justify-center flex-wrap gap-2">
            ${scopeMode === 'review' && allPoolCount > 0 ? `<button type="button" data-dict-scope="all" onclick="selectDictScopeModeFromBtn(this)" class="px-4 py-2.5 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold">📚 التبديل إلى «الكل (شامل)» (${allPoolCount})</button>` : ''}
            <button type="button" onclick="navigate('home')" class="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-xs font-extrabold">📖 الذهاب لتبويب الدراسة</button>
          </div>
        </div>
      </div>
    `;
  }

  if (dictState.idx >= dictState.queue.length) {
    return `
      <div class="space-y-4 animate-fade">
        ${practiceSwitcherHtml}
        ${controlsHtml}
        <div class="p-8 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-center space-y-3">
          <div class="text-3xl">🏆</div>
          <div class="font-extrabold text-base">أنهيت جلسة الإملاء بنجاح!</div>
          <div class="text-xs text-slate-500 dark:text-[#94a3b8]">أصبت في ${dictState.correctCount} من أصل ${dictState.answeredCount} محاولة • لم تتأثر مواعيد المراجعة.</div>
          <button type="button" onclick="startDictationSession(dictState.filter, dictState.level, true)" class="px-5 py-2.5 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold">🔄 جولة إملاء جديدة</button>
        </div>
      </div>
    `;
  }

  const entry = dictState.queue[dictState.idx];
  const item = findDictCard(entry.sec, entry.cardId);
  if (!item) return `<div class="space-y-4">${practiceSwitcherHtml}${controlsHtml}</div>`;
  if (dictState.level === 'easy' && !entry.puzzle) {
    entry.puzzle = buildEasyPuzzle(entry.sec, item);
  }

  const kindLabel = getCardKindLabel(item);
  const showArabicPrompt = dictState.level !== 'hard' || dictState.hintShown || dictState.checked;

  let workspaceHtml = '';
  if (dictState.level === 'easy' && entry.puzzle?.mode === 'scramble') {
    const tiles = entry.puzzle.tiles;
    const pickedSet = new Set(dictState.pickedTiles);
    workspaceHtml = `
      <div class="space-y-3">
        <div id="dictScrambleAnswerBox" class="en-text min-h-[52px] p-3 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a] flex items-center justify-center flex-wrap gap-1.5">
          ${dictState.pickedTiles.length
            ? dictState.pickedTiles.map((tPos, pIdx) => `<button type="button" onclick="popDictationTile(${pIdx})" class="min-w-[40px] min-h-[44px] px-2.5 rounded-lg bg-teal-500 text-slate-950 font-extrabold text-base shadow-sm inline-flex items-center justify-center">${escapeHtml(tiles[tPos]?.ch || '')}</button>`).join('')
            : `<span class="text-xs text-slate-400">انقر على الحروف المبعثرة بالترتيب الصحيح...</span>`
          }
        </div>
        <div class="en-text flex items-center justify-center flex-wrap gap-1.5">
          ${tiles.map((t, pos) => {
            const used = pickedSet.has(pos);
            return `<button type="button" data-tile-pos="${pos}" onclick="pickDictationTile(${pos})" ${used || dictState.checked ? 'disabled' : ''} class="min-w-[40px] min-h-[44px] px-2.5 rounded-lg font-extrabold text-base border transition inline-flex items-center justify-center ${used ? 'opacity-25 bg-slate-200 dark:bg-[#1c2840] border-transparent cursor-not-allowed' : 'bg-white dark:bg-[#1c2840] border-slate-300 dark:border-[#24324a] active:scale-95'}">${escapeHtml(t.ch)}</button>`;
          }).join('')}
        </div>
        ${!dictState.checked ? `
          <div class="flex justify-center gap-2 text-xs font-bold">
            <button type="button" onclick="popDictationTile()" class="min-h-[44px] px-3 py-2 rounded-lg bg-slate-100 dark:bg-[#1c2840] inline-flex items-center justify-center">⌫ حذف حرف</button>
            <button type="button" onclick="clearDictationTiles()" class="min-h-[44px] px-3 py-2 rounded-lg bg-slate-100 dark:bg-[#1c2840] inline-flex items-center justify-center">🔄 مسح</button>
          </div>
        ` : ''}
      </div>
    `;
  } else if (dictState.level === 'easy' && entry.puzzle?.mode === 'blank') {
    const pz = entry.puzzle;
    workspaceHtml = `
      <div class="space-y-3">
        <div class="en-text p-3.5 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a] text-base font-bold leading-relaxed flex flex-wrap items-center gap-1.5">
          ${pz.before ? `<span>${escapeHtml(pz.before)}</span>` : ''}
          <span>${escapeHtml(pz.leadPunct)}</span>
          <input id="dictInput" type="text" dir="ltr" aria-label="كتابة الإجابة بالإنجليزية" autocomplete="off" spellcheck="false" ${dictState.checked ? 'disabled' : ''} value="${escapeAttr(dictState.userInput)}" oninput="dictState.userInput=this.value" onkeydown="if(event.key==='Enter'){event.preventDefault();submitDictationAnswer();}" placeholder="......" class="en-text px-2.5 py-1 w-36 rounded-lg bg-white dark:bg-[#131c2e] border-2 border-teal-500/60 text-center font-extrabold text-sm focus:outline-none" />
          <span>${escapeHtml(pz.trailPunct)}</span>
          ${pz.after ? `<span>${escapeHtml(pz.after)}</span>` : ''}
        </div>
        ${!dictState.checked ? `
          <div class="en-text flex items-center justify-center flex-wrap gap-2">
            ${pz.choices.map(ch => `
              <button type="button" data-choice="${escapeAttr(ch)}" onclick="pickDictationChoiceFromBtn(this)" class="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-extrabold border inline-flex items-center justify-center ${dictState.userInput === ch ? 'bg-teal-500 text-slate-950 border-teal-500' : 'bg-slate-100 dark:bg-[#1c2840] border-slate-200 dark:border-[#24324a]'}">${escapeHtml(ch)}</button>
            `).join('')}
          </div>
        ` : ''}
      </div>
    `;
  } else {
    workspaceHtml = `
      <div class="space-y-2">
        <input id="dictInput" type="text" dir="ltr" aria-label="كتابة الإجابة بالإنجليزية" autocomplete="off" spellcheck="false" ${dictState.checked ? 'disabled' : ''} value="${escapeAttr(dictState.userInput)}" oninput="dictState.userInput=this.value" onkeydown="if(event.key==='Enter'){event.preventDefault();submitDictationAnswer();}" placeholder="${dictState.level === 'hard' ? 'استمع للصوت واكتب النص الإنجليزي كاملاً...' : 'اكتب الكلمة أو الجملة بالإنجليزية...'}" class="en-text w-full px-3.5 py-3 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-300 dark:border-[#24324a] text-base font-bold focus:outline-none focus:border-teal-400" />
      </div>
    `;
  }

  const { primary: dictPrimary, others: dictOthers } = resolveCardMeanings(item, {});
  const ev = dictState.lastEval;
  const feedbackMsg = ev
    ? (ev.exact
        ? '✓ مطابقة 100%'
        : ev.passed
          ? `✓ مقبولة (${ev.similarity}%)`
          : `✕ تحتاج إعادة (${ev.similarity}%)${ev.reinsertedAfter > 0 ? ` • بعد ${ev.reinsertedAfter}` : ''}`)
    : '';
  const feedbackHtml = dictState.checked && ev ? `
    <div id="dictFeedbackBox" class="p-3.5 rounded-2xl border space-y-2 ${ev.exact ? 'bg-emerald-500/10 border-emerald-500/35' : ev.passed ? 'bg-amber-500/10 border-amber-500/35' : 'bg-rose-500/10 border-rose-500/35'}">
      <div id="dictRetryNotice" class="text-xs font-extrabold ${ev.exact ? 'text-emerald-600 dark:text-emerald-400' : ev.passed ? 'text-amber-600 dark:text-amber-300' : 'text-rose-600 dark:text-rose-400'}">${feedbackMsg}</div>
      ${!ev.exact ? `
        <div class="p-2.5 rounded-xl bg-white/80 dark:bg-[#0b1220] border border-slate-200/70 dark:border-[#24324a] space-y-1.5 text-xs">
          <div class="flex flex-wrap items-baseline gap-1.5">
            <span class="text-[11px] font-extrabold text-slate-600 dark:text-slate-300 shrink-0">إجابتك:</span>
            <span dir="ltr" class="en-text font-mono font-bold break-all">${ev.userDiffHtml || '<span class="text-rose-500" dir="rtl">(فارغ)</span>'}</span>
          </div>
          <div class="flex flex-wrap items-baseline gap-1.5">
            <span class="text-[11px] font-extrabold text-emerald-700 dark:text-emerald-400 shrink-0">الصحيح:</span>
            <span dir="ltr" class="en-text font-mono font-extrabold break-all">${ev.targetDiffHtml}</span>
          </div>
        </div>
      ` : ''}
      ${renderOtherMeaningsHtml(dictOthers)}
    </div>
  ` : '';

  return `
    <div class="space-y-3.5 animate-fade">
      <div id="inlineAudioNoticeSlot"></div>
      ${practiceSwitcherHtml}
      ${controlsHtml}

      <div class="flex items-center justify-between text-xs font-bold px-1">
        <span>السؤال ${dictState.idx + 1} / ${dictState.queue.length}${entry.isRetry ? ' <span class="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-500 text-[10px]">🔁 تثبيت</span>' : ''}</span>
        <span class="text-slate-400 text-[11px]">${dictState.correctCount}/${dictState.answeredCount} صحيح</span>
      </div>

      <section class="p-5 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-4">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-[#1c2840] text-slate-500">${SECTION_META[entry.sec]?.label || entry.sec}</span>
            ${kindLabel ? `<span class="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/25">${escapeHtml(kindLabel)}</span>` : ''}
          </div>
          <div class="flex items-center gap-1.5">
            <button type="button" onclick="cycleSpeechRate()" class="speed-cycle-btn en-text min-h-[44px] min-w-[44px] px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-xs font-bold inline-flex items-center justify-center ${speechRate < 1 ? 'is-slow' : ''}" title="تبديل سرعة النطق (0.5x / 0.75x / 1x / 1.25x)">${speechRate}x</button>
            <button type="button" id="dictSpeakBtn" data-tts-id="${escapeAttr(item.id)}" data-tts-text="${escapeAttr(item.en)}" onclick="speakFromBtn(this)" class="min-h-[44px] px-3.5 py-1.5 rounded-xl bg-teal-500/15 text-teal-700 dark:text-teal-400 text-xs font-extrabold inline-flex items-center justify-center">🔊 استماع</button>
          </div>
        </div>

        ${showArabicPrompt ? `
          <div class="text-center space-y-1 py-1">
            <div class="text-base sm:text-lg font-extrabold text-slate-800 dark:text-slate-100">${escapeHtml(dictPrimary.msa)}</div>
            ${settings.showIraqi !== false && dictPrimary.iraqi ? `<div class="text-xs text-teal-600 dark:text-teal-400 font-semibold">${escapeHtml(dictPrimary.iraqi)}</div>` : ''}
          </div>
        ` : `
          <div class="text-center py-2 space-y-2">
            <div class="text-xs font-bold text-slate-400">🎧 المستوى الصعب: استمع للصوت واكتب الجملة غيباً</div>
            <button type="button" onclick="dictState.hintShown=true; render()" class="px-3 py-1 rounded-lg bg-slate-100 dark:bg-[#1c2840] text-[11px] font-bold text-slate-500">💡 إظهار المعنى العربي كتلميح</button>
          </div>
        `}

        ${workspaceHtml}
        ${feedbackHtml}

        <button type="button" id="dictActionBtn" onclick="submitDictationAnswer()" class="w-full py-3.5 rounded-2xl ${dictState.checked ? 'bg-indigo-500 text-white' : 'bg-teal-500 text-slate-950'} font-extrabold text-sm active:scale-[0.99] transition">
          ${dictState.checked ? 'السؤال التالي ←' : 'تحقق من الإملاء ✓'}
        </button>
      </section>
    </div>
  `;
}
