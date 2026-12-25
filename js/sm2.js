/*************************************************************************
 * 8. FSRS SPACED REPETITION ENGINE (SM-2 interface compatible)
 *************************************************************************/
const AGAIN_DELAY_MINUTES = 10;
const AGAIN_DELAY_MS = AGAIN_DELAY_MINUTES * 60 * 1000;
const FSRS_W = [
  0.40255, 1.18385, 3.173, 15.69105,
  7.1949, 0.5345, 1.4604, 0.0046,
  1.54575, 0.1192, 1.01925, 1.9395,
  0.11, 0.29605, 2.2698, 0.2315,
  2.9898, 0.51655, 0.6621
];
const FSRS_DECAY = -0.5;
const FSRS_FACTOR = 19 / 81;
const FSRS_RETENTION = 0.9;
const FSRS_MAX_INTERVAL = 36500;
const LEECH_THRESHOLD = 5;
let dueRefreshTimer = null;
let reviewLeechOnly = false;

function getFsrsRetention() {
  const val = Number(typeof settings !== 'undefined' ? settings?.fsrsRetention : FSRS_RETENTION);
  if (Number.isFinite(val) && val >= 0.7 && val <= 0.99) return val;
  return FSRS_RETENTION;
}

function setFsrsRetention(val) {
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0.7 || num > 0.99) return;
  settings.fsrsRetention = num;
  persistSettings();
  render();
  const pct = Math.round(num * 100);
  showToast(`ثبات المراجعة (FSRS): ${pct}% ✓`);
}

function setDailyGoal(val) {
  const num = Math.max(1, Math.min(200, Math.round(Number(val) || 10)));
  settings.dailyGoal = num;
  persistSettings();
  render();
  showToast(`الهدف اليومي: ${num} بطاقة ✓`);
}

let reviewDirection = (() => {
  try {
    return localStorage.getItem(LS_KEYS.reviewDirection) === 'ar-en' ? 'ar-en' : 'en-ar';
  } catch {
    return 'en-ar';
  }
})();

let reviewAudioRevealed = false;
let activeReviewCloze = { cardId: null, sentence: null, clozeHtml: '', total: 0, forceSingleWord: false };
const lastClozeSentenceByWord = {};

function resetReviewCardTransientState() {
  reviewAudioRevealed = false;
  activeReviewCloze = { cardId: null, sentence: null, clozeHtml: '', total: 0, forceSingleWord: false };
}

function isAudioFirstReview() {
  return !!(typeof settings !== 'undefined' && settings && settings.audioFirstReview);
}

function toggleAudioFirstReview() {
  if (typeof settings !== 'undefined' && settings) {
    settings.audioFirstReview = !isAudioFirstReview();
    if (typeof persistSettings === 'function') persistSettings();
  }
  reviewAudioRevealed = false;
  render();
  showToast(isAudioFirstReview() ? 'وضع الاستماع أولاً: مفعّل 🎧' : 'وضع الاستماع أولاً: متوقف');
}

function isGrammarInReviewEnabled() {
  return !!(typeof settings !== 'undefined' && settings && settings.includeGrammarInReview === true);
}

function toggleIncludeGrammarInReview() {
  if (typeof settings !== 'undefined' && settings) {
    settings.includeGrammarInReview = !isGrammarInReviewEnabled();
    if (typeof persistSettings === 'function') persistSettings();
  }
  if (typeof reviewSessionActive !== 'undefined' && reviewSessionActive) {
    startReview(activeReviewScope);
  }
  render();
  if (typeof showToast === 'function') {
    showToast(isGrammarInReviewEnabled() ? 'تم إدراج القواعد في المراجعة (FSRS) ✓' : 'تم إيقاف إدراج القواعد في المراجعة');
  }
}

function grammarMatchesReviewScope(scope, lesson) {
  if (!lesson || !lesson.id) return false;
  if (!scope || scope === 'all') return true;
  if (typeof scope === 'string') return scope === 'tenses';
  if (scope.type === 'section') return scope.sec === 'tenses';
  if (scope.type === 'custom') {
    const secs = Array.isArray(scope.sections) ? scope.sections : [];
    if (secs.includes('tenses')) return true;
    const topics = Array.isArray(scope.topics) ? scope.topics : [];
    return topics.some(x => x && x.sec === 'tenses' && (!x.topic || x.topic === lesson.category || x.topic === lesson.titleAr));
  }
  return false;
}

function isGrammarLessonDueForFsrs(lesson, nowMs = Date.now(), todayStr = todayIso()) {
  if (!lesson || !lesson.id) return false;
  const p = progressMap[lesson.id];
  if (!p) return true;
  if (p.suspended) return false;
  if (typeof p.dueAt === 'number' && p.dueAt > 0) {
    return nowMs >= p.dueAt;
  }
  return !p.due || p.due <= todayStr;
}

function buildGrammarReviewCard(lesson) {
  const firstDrill = Array.isArray(lesson.drills) && lesson.drills.length ? lesson.drills[0] : null;
  const posEx = lesson.examples && lesson.examples.positive ? lesson.examples.positive : null;
  const formulaText = Array.isArray(lesson.formula)
    ? lesson.formula.map(f => String(f?.text || '').trim()).filter(Boolean).join(' + ')
    : '';
  return {
    id: lesson.id,
    isGrammarCard: true,
    en: posEx?.en || lesson.title || '',
    msa: lesson.titleAr || lesson.title || '',
    iraqi: '',
    level: lesson.level || '',
    topic: lesson.category || 'tenses',
    grammarTitle: lesson.title || '',
    grammarTitleAr: lesson.titleAr || '',
    grammarSummaryAr: lesson.summaryAr || '',
    grammarFormula: formulaText,
    grammarNoteAr: lesson.noteAr || '',
    grammarDrill: firstDrill,
    example: posEx?.en || '',
    exampleAr: posEx?.ar || '',
    note: lesson.noteAr || ''
  };
}

function revealAudioFirstText() {
  reviewAudioRevealed = true;
  render();
}

function showClozeSingleWord() {
  activeReviewCloze.forceSingleWord = true;
  render();
}

function getOrPickReviewCloze(item) {
  if (!item || !item.id || typeof pickClozeSentenceForWord !== 'function') return null;
  if (activeReviewCloze.cardId === item.id) return activeReviewCloze;
  const prevSentId = lastClozeSentenceByWord[item.id] || '';
  const picked = pickClozeSentenceForWord(item, prevSentId);
  if (picked && picked.sentence) {
    lastClozeSentenceByWord[item.id] = picked.sentence.id;
    activeReviewCloze = {
      cardId: item.id,
      sentence: picked.sentence,
      clozeHtml: picked.clozeHtml,
      total: picked.total || 1,
      forceSingleWord: false
    };
  } else {
    activeReviewCloze = {
      cardId: item.id,
      sentence: null,
      clozeHtml: '',
      total: 0,
      forceSingleWord: false
    };
  }
  return activeReviewCloze;
}

function toggleReviewDirection() {
  if (typeof cleanupSpeechOnCardChange === 'function') cleanupSpeechOnCardChange();
  reviewDirection = reviewDirection === 'ar-en' ? 'en-ar' : 'ar-en';
  try { localStorage.setItem(LS_KEYS.reviewDirection, reviewDirection); } catch {}
  if (reviewDirection === 'ar-en' && autoListenActive) stopAutoListen();
  reviewFlipped = false;
  resetReviewCardTransientState();
  TTSEngine.stop();
  render();
  showToast(reviewDirection === 'ar-en' ? 'اتجاه المراجعة: عربي ← إنجليزي' : 'اتجاه المراجعة: إنجليزي ← عربي');
}

function flipReviewCard(playAudioOnFlip = true) {
  if (reviewFlipped) return;
  reviewFlipped = true;
  render();
  if (playAudioOnFlip && reviewDirection === 'ar-en') {
    const entry = reviewQueue[reviewIdx];
    if (entry && entry.item) {
      TTSEngine.speak(entry.item.en, { cardId: entry.item.id });
    }
  }
}

function clampEase(val) {
  return Math.max(1.3, Math.round(val * 100) / 100);
}

function fsrsClampD(d) {
  return Math.min(10, Math.max(1, Math.round(d * 10000) / 10000));
}

function fsrsRoundS(s) {
  return Math.max(0.1, Math.round(s * 10000) / 10000);
}

function fsrsInitStability(rating) {
  return fsrsRoundS(FSRS_W[Math.min(4, Math.max(1, rating)) - 1]);
}

function fsrsInitDifficulty(rating) {
  return fsrsClampD(FSRS_W[4] - Math.exp(FSRS_W[5] * (rating - 1)) + 1);
}

function fsrsRetrievability(elapsedDays, stability) {
  return Math.pow(1 + FSRS_FACTOR * Math.max(0, elapsedDays) / Math.max(0.1, stability), FSRS_DECAY);
}

function fsrsNextDifficulty(d, rating) {
  const nextD = d - FSRS_W[6] * (rating - 3);
  return fsrsClampD(FSRS_W[7] * fsrsInitDifficulty(4) + (1 - FSRS_W[7]) * nextD);
}

function fsrsNextRecallStability(d, s, r, rating) {
  const hardPenalty = rating === 2 ? FSRS_W[15] : 1;
  const easyBonus = rating === 4 ? FSRS_W[16] : 1;
  return fsrsRoundS(
    s * (1 + Math.exp(FSRS_W[8]) * (11 - d) * Math.pow(s, -FSRS_W[9]) * (Math.exp((1 - r) * FSRS_W[10]) - 1) * hardPenalty * easyBonus)
  );
}

function fsrsNextForgetStability(d, s, r) {
  const sForget = FSRS_W[11] * Math.pow(d, -FSRS_W[12]) * (Math.pow(s + 1, FSRS_W[13]) - 1) * Math.exp((1 - r) * FSRS_W[14]);
  return fsrsRoundS(Math.min(s, sForget));
}

function fsrsNextInterval(stability) {
  const raw = (stability / FSRS_FACTOR) * (Math.pow(getFsrsRetention(), 1 / FSRS_DECAY) - 1);
  return Math.min(FSRS_MAX_INTERVAL, Math.max(1, Math.round(raw)));
}

function hasFsrsState(p) {
  return !!(
    p &&
    typeof p.stability === 'number' && Number.isFinite(p.stability) && p.stability > 0 &&
    typeof p.difficulty === 'number' && Number.isFinite(p.difficulty) &&
    typeof p.reps === 'number' &&
    typeof p.lapses === 'number' &&
    typeof p.state === 'string' && p.state !== 'new'
  );
}

function getProgress(cardId) {
  if (!progressMap[cardId]) {
    progressMap[cardId] = {
      reps: 0,
      lapses: 0,
      stability: 0,
      difficulty: 0,
      state: 'new',
      interval: 0,
      ease: 2.5,
      due: todayIso(),
      suspended: false
    };
  }
  return progressMap[cardId];
}

function computeSm2Options(p, nowMs = Date.now()) {
  const isExisting = hasFsrsState(p);
  const prevReps = isExisting ? Math.max(0, Math.floor(p.reps)) : 0;
  const prevLapses = Math.max(0, Math.floor(Number(p?.lapses) || 0));
  const prevEase = clampEase(Number(p?.ease) || 2.5);

  const elapsedDays = isExisting
    ? (typeof p.lastReviewed === 'number' && p.lastReviewed > 0
        ? Math.max(0, (nowMs - p.lastReviewed) / 86400000)
        : Math.max(0, Number(p.interval) || 0))
    : 0;
  const retrievability = isExisting ? fsrsRetrievability(elapsedDays, p.stability) : 1;

  const calcSD = (rating) => {
    if (!isExisting) {
      return { s: fsrsInitStability(rating), d: fsrsInitDifficulty(rating) };
    }
    const d = fsrsNextDifficulty(p.difficulty, rating);
    const s = rating === 1
      ? fsrsNextForgetStability(d, p.stability, retrievability)
      : fsrsNextRecallStability(d, p.stability, retrievability, rating);
    return { s, d };
  };

  const sd1 = calcSD(1);
  const sd2 = calcSD(2);
  const sd3 = calcSD(3);
  const sd4 = calcSD(4);

  const againDueAt = nowMs + AGAIN_DELAY_MS;
  const opt1 = {
    quality: 1,
    reps: isExisting ? prevReps + 1 : 0,
    lapses: prevLapses + 1,
    stability: sd1.s,
    difficulty: sd1.d,
    state: isExisting ? 'relearning' : 'learning',
    interval: 0,
    durationDays: AGAIN_DELAY_MINUTES / 1440,
    ease: clampEase(prevEase - 0.20),
    dueAt: againDueAt,
    due: localDateIso(new Date(againDueAt)),
    label: '10 دقائق'
  };

  const hardInterval = Math.max(1, fsrsNextInterval(sd2.s));
  const goodInterval = Math.max(hardInterval + 1, fsrsNextInterval(sd3.s));
  const easyInterval = Math.max(goodInterval + 1, fsrsNextInterval(sd4.s));

  const makeDayOpt = (quality, sd, days, easeDelta) => {
    const dt = new Date(nowMs);
    dt.setDate(dt.getDate() + days);
    return {
      quality,
      reps: prevReps + 1,
      lapses: prevLapses,
      stability: sd.s,
      difficulty: sd.d,
      state: 'review',
      interval: days,
      durationDays: days,
      ease: clampEase(prevEase + easeDelta),
      dueAt: null,
      due: localDateIso(dt),
      label: `${days} يوم`
    };
  };

  return {
    1: opt1,
    2: makeDayOpt(2, sd2, hardInterval, -0.15),
    3: makeDayOpt(3, sd3, goodInterval, 0),
    4: makeDayOpt(4, sd4, easyInterval, 0.15)
  };
}

function previewNextInterval(p, quality) {
  const opts = computeSm2Options(p);
  return opts[quality]?.label || '';
}

function scheduleNextDueRefresh() {
  if (dueRefreshTimer) { clearTimeout(dueRefreshTimer); dueRefreshTimer = null; }
  const nowMs = Date.now();
  let earliest = Infinity;
  Object.values(progressMap).forEach(p => {
    if (p && !p.suspended && typeof p.dueAt === 'number' && p.dueAt > nowMs && p.dueAt < earliest) {
      earliest = p.dueAt;
    }
  });
  if (!Number.isFinite(earliest)) return;
  const waitMs = Math.min(2147483647, Math.max(250, earliest - nowMs + 150));
  dueRefreshTimer = setTimeout(() => {
    dueRefreshTimer = null;
    const activeTag = document.activeElement?.tagName;
    const modalHidden = document.getElementById('modalOverlay')?.classList.contains('hidden') !== false;
    if (!['INPUT', 'TEXTAREA', 'SELECT'].includes(activeTag) && modalHidden && !reviewFlipped && !autoListenActive) {
      render();
    }
    scheduleNextDueRefresh();
  }, waitMs);
}

function applySm2(cardId, quality) {
  if (typeof cleanupSpeechOnCardChange === 'function') cleanupSpeechOnCardChange();
  const hadPrev = Object.prototype.hasOwnProperty.call(progressMap, cardId);
  const p = getProgress(cardId);
  const nowMs = Date.now();
  const t = todayIso();
  reviewUndoStack.push({
    cardId,
    hadPrev,
    prev: JSON.parse(JSON.stringify(p)),
    idx: reviewIdx,
    reviewDate: t
  });

  const next = computeSm2Options(p, nowMs)[quality];
  if (!next) return;
  p.reps = next.reps;
  p.lapses = next.lapses;
  p.stability = next.stability;
  p.difficulty = next.difficulty;
  p.state = next.state;
  p.interval = next.interval;
  p.ease = next.ease;
  p.due = next.due;
  if (next.dueAt) p.dueAt = next.dueAt;
  else delete p.dueAt;
  p.lastReviewed = nowMs;
  p.updatedAt = nowMs;
  progressMap[cardId] = p;
  persistProgress();
  scheduleNextDueRefresh();

  if (stats.lastStudyDate !== t) {
    stats.streak = stats.lastStudyDate === yesterdayIso() ? (stats.streak + 1) : 1;
    stats.lastStudyDate = t;
    stats.reviewedToday = 0;
    stats.newToday = 0;
  }
  stats.reviewedToday += 1;
  stats.totalReviews += 1;
  stats.history[t] = (stats.history[t] || 0) + 1;
  persistStats();

  reviewFlipped = false;
  resetReviewCardTransientState();
  reviewIdx += 1;
  render();
}

function undoLastReview() {
  if (typeof cleanupSpeechOnCardChange === 'function') cleanupSpeechOnCardChange();
  const last = reviewUndoStack.pop();
  if (!last) { showToast('لا توجد عملية للتراجع عنها'); return; }
  if (last.hadPrev === false) delete progressMap[last.cardId];
  else {
    progressMap[last.cardId] = last.prev;
    progressMap[last.cardId].updatedAt = Date.now();
  }
  persistProgress();
  scheduleNextDueRefresh();

  stats.reviewedToday = Math.max(0, (Number(stats.reviewedToday) || 0) - 1);
  stats.totalReviews = Math.max(0, (Number(stats.totalReviews) || 0) - 1);
  const dk = last.reviewDate || todayIso();
  if (stats.history && Object.prototype.hasOwnProperty.call(stats.history, dk)) {
    stats.history[dk] = Math.max(0, (Number(stats.history[dk]) || 0) - 1);
  }
  persistStats();

  reviewIdx = last.idx;
  reviewFlipped = false;
  resetReviewCardTransientState();
  render();
  showToast('تم التراجع ↩️');
}

function toggleSuspendCard(cardId) {
  if (typeof cleanupSpeechOnCardChange === 'function') cleanupSpeechOnCardChange();
  const p = getProgress(cardId);
  p.suspended = !p.suspended;
  p.updatedAt = Date.now();
  persistProgress();
  scheduleNextDueRefresh();
  showToast(p.suspended ? 'تم تعليق البطاقة ⏸️' : 'تم إلغاء تعليق البطاقة ▶️');
  reviewIdx += 1;
  reviewFlipped = false;
  resetReviewCardTransientState();
  render();
}

function isCardDue(item, nowMs = Date.now(), todayStr = todayIso()) {
  if (!item || isCardNew(item)) return false;
  const p = progressMap[item.id];
  if (!p || p.suspended) return false;
  if (typeof p.dueAt === 'number' && p.dueAt > 0) {
    return nowMs >= p.dueAt;
  }
  return !p.due || p.due <= todayStr;
}

const REVIEW_SECS = ['sentences', 'words', 'tenses'];

function normTopicOf(it) {
  return String(it?.topic || 'عام').trim() || 'عام';
}

// scope: 'all' | 'sentences' | 'words' | 'tenses' | 'dialogues' | { type:'custom', sections:[], topics:[{sec,topic,group?}] }
function itemMatchesScope(scope, sec, it) {
  if (!scope || scope === 'all') return true;
  if (typeof scope === 'string') return scope === sec;
  if (scope.type === 'custom') {
    const secs = Array.isArray(scope.sections) ? scope.sections : [];
    if (secs.includes(sec)) return true;
    const t = normTopicOf(it);
    const meaningTopics = Array.isArray(it?.meanings)
      ? it.meanings.map(m => String(m?.topic || '').trim()).filter(Boolean)
      : [];
    return (Array.isArray(scope.topics) ? scope.topics : []).some(x =>
      x && x.sec === sec && (x.topic === t || meaningTopics.includes(x.topic))
    );
  }
  if (scope.type === 'section') return scope.sec === sec;
  return true;
}

function isCardLeech(itemOrId) {
  const id = typeof itemOrId === 'string' ? itemOrId : itemOrId?.id;
  if (!id) return false;
  const p = progressMap[id];
  return !!(p && !p.suspended && (Number(p.lapses) || 0) >= LEECH_THRESHOLD);
}

function getLeechItems(scope = 'all') {
  const list = [];
  REVIEW_SECS.forEach(s => {
    (items[s] || []).forEach(it => {
      if (itemMatchesScope(scope, s, it) && isCardLeech(it.id)) list.push({ sec: s, item: it });
    });
  });
  return list;
}

function toggleReviewLeechFilter(forceVal) {
  reviewLeechOnly = typeof forceVal === 'boolean' ? forceVal : !reviewLeechOnly;
  render();
}

function slowReplayLeechBtn(el) {
  if (typeof setSpeechRate === 'function') setSpeechRate(0.75);
  if (el && typeof speakFromBtn === 'function') speakFromBtn(el);
}

function getWeeklyReviewForecast() {
  const nowMs = Date.now();
  const base = new Date(nowMs);
  base.setHours(0, 0, 0, 0);
  const arDays = ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];
  const days = [];
  const idxByIso = {};
  for (let i = 0; i < 7; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    const iso = localDateIso(d);
    const label = i === 0 ? 'اليوم' : (i === 1 ? 'غداً' : arDays[d.getDay()]);
    days.push({ dateIso: iso, label, count: 0 });
    idxByIso[iso] = i;
  }
  const todayStr = days[0].dateIso;
  const lastStr = days[6].dateIso;
  REVIEW_SECS.forEach(s => {
    (items[s] || []).forEach(it => {
      if (!it || isCardNew(it)) return;
      const p = progressMap[it.id];
      if (!p || p.suspended) return;
      if (typeof p.dueAt === 'number' && p.dueAt > 0) {
        const iso = localDateIso(new Date(p.dueAt));
        if (p.dueAt <= nowMs || iso <= todayStr) days[0].count += 1;
        else if (idxByIso[iso] !== undefined) days[idxByIso[iso]].count += 1;
        return;
      }
      const dueStr = String(p.due || todayStr);
      if (dueStr <= todayStr) days[0].count += 1;
      else if (dueStr <= lastStr && idxByIso[dueStr] !== undefined) days[idxByIso[dueStr]].count += 1;
    });
  });
  if (isGrammarInReviewEnabled() && typeof GRAMMAR_LESSONS !== 'undefined' && Array.isArray(GRAMMAR_LESSONS)) {
    GRAMMAR_LESSONS.forEach(lesson => {
      if (!lesson || !lesson.id) return;
      const p = progressMap[lesson.id];
      if (!p) {
        days[0].count += 1;
        return;
      }
      if (p.suspended) return;
      if (typeof p.dueAt === 'number' && p.dueAt > 0) {
        const iso = localDateIso(new Date(p.dueAt));
        if (p.dueAt <= nowMs || iso <= todayStr) days[0].count += 1;
        else if (idxByIso[iso] !== undefined) days[idxByIso[iso]].count += 1;
        return;
      }
      const dueStr = String(p.due || todayStr);
      if (dueStr <= todayStr) days[0].count += 1;
      else if (dueStr <= lastStr && idxByIso[dueStr] !== undefined) days[idxByIso[dueStr]].count += 1;
    });
  }
  const total = days.reduce((s, d) => s + d.count, 0);
  const max = Math.max(1, ...days.map(d => d.count));
  return { days, total, max };
}

function getDueItems(scope) {
  const nowMs = Date.now();
  const t = todayIso();
  const includeGrammar = isGrammarInReviewEnabled() && typeof GRAMMAR_LESSONS !== 'undefined' && Array.isArray(GRAMMAR_LESSONS);
  if (reviewLeechOnly) {
    const dueLeeches = [];
    const otherLeeches = [];
    REVIEW_SECS.forEach(s => {
      (items[s] || []).forEach(it => {
        if (!itemMatchesScope(scope, s, it) || !isCardLeech(it.id)) return;
        if (isCardDue(it, nowMs, t)) dueLeeches.push({ sec: s, item: it });
        else otherLeeches.push({ sec: s, item: it });
      });
    });
    if (includeGrammar) {
      GRAMMAR_LESSONS.forEach(lesson => {
        if (!grammarMatchesReviewScope(scope, lesson) || !isCardLeech(lesson.id)) return;
        const card = buildGrammarReviewCard(lesson);
        if (isGrammarLessonDueForFsrs(lesson, nowMs, t)) dueLeeches.push({ sec: 'tenses', item: card });
        else otherLeeches.push({ sec: 'tenses', item: card });
      });
    }
    return dueLeeches.concat(otherLeeches);
  }
  const list = [];
  REVIEW_SECS.forEach(s => {
    (items[s] || []).forEach(it => {
      if (itemMatchesScope(scope, s, it) && isCardDue(it, nowMs, t)) list.push({ sec: s, item: it });
    });
  });
  if (includeGrammar) {
    GRAMMAR_LESSONS.forEach(lesson => {
      if (grammarMatchesReviewScope(scope, lesson) && isGrammarLessonDueForFsrs(lesson, nowMs, t)) {
        list.push({ sec: 'tenses', item: buildGrammarReviewCard(lesson) });
      }
    });
  }
  return list;
}

function shuffleInPlace(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function getReviewScopeTitle(scope = activeReviewScope) {
  if (!scope || scope === 'all') return 'مراجعة شاملة (عشوائي من الكل)';
  if (typeof scope === 'string') {
    return 'مراجعة: ' + (scope === 'tenses' ? 'القواعد والترجمة' : (SECTION_META[scope]?.label || scope));
  }
  if (scope.type === 'custom') return scope.name || 'جلسة مخصصة';
  return 'مراجعة';
}

function startReview(scope) {
  stopAutoListen();
  const sc = (scope === undefined || scope === null) ? activeReviewScope : scope;
  activeReviewScope = sc;
  const list = getDueItems(sc);
  if (sc === 'all' || (sc && typeof sc === 'object' && sc.type === 'custom')) shuffleInPlace(list);
  reviewQueue = list.slice(0, settings.dailyReviewCap || 40);
  reviewIdx = 0;
  reviewFlipped = false;
  resetReviewCardTransientState();
  reviewUndoStack = [];
  reviewSessionActive = true;
}

function startAutoListen() {
  if (reviewDirection === 'ar-en') {
    showToast('الاستماع التلقائي متاح في وضع EN ← AR فقط.');
    return;
  }
  if (!reviewQueue.length || reviewIdx >= reviewQueue.length) {
    showToast('لا توجد بطاقات للمراجعة.'); return;
  }
  autoListenActive = true;
  autoListenPaused = false;
  autoRunId += 1;
  const runId = autoRunId;
  runAutoListenStep(runId);
  render();
}

async function runAutoListenStep(runId) {
  if (runId !== autoRunId || !autoListenActive || autoListenPaused) return;
  const entry = reviewQueue[reviewIdx];
  if (!entry) { stopAutoListen(); showToast('انتهت جلسة الاستماع التلقائي ✓'); render(); return; }
  reviewFlipped = false;
  render();
  const delay = Math.max(1, Number(settings.autoListenDelaySec || 2)) * 1000;
  if (reviewDirection === 'ar-en') {
    autoListenTimer = setTimeout(async () => {
      if (runId !== autoRunId || !autoListenActive || autoListenPaused) return;
      reviewFlipped = true;
      render();
      await TTSEngine.speak(entry.item.en, { cardId: entry.item.id });
      if (runId !== autoRunId || !autoListenActive || autoListenPaused) return;
      autoListenTimer = setTimeout(() => {
        if (runId !== autoRunId || !autoListenActive || autoListenPaused) return;
        reviewIdx += 1;
        runAutoListenStep(runId);
      }, delay);
    }, delay);
    return;
  }
  await TTSEngine.speak(entry.item.en, { cardId: entry.item.id });
  if (runId !== autoRunId || !autoListenActive || autoListenPaused) return;
  autoListenTimer = setTimeout(() => {
    if (runId !== autoRunId || !autoListenActive || autoListenPaused) return;
    reviewFlipped = true;
    render();
    autoListenTimer = setTimeout(() => {
      if (runId !== autoRunId || !autoListenActive || autoListenPaused) return;
      reviewIdx += 1;
      runAutoListenStep(runId);
    }, delay);
  }, delay);
}

function togglePauseAutoListen() {
  autoListenPaused = !autoListenPaused;
  if (autoListenPaused) { clearTimeout(autoListenTimer); TTSEngine.stop(); }
  else { autoRunId += 1; runAutoListenStep(autoRunId); }
  render();
}

function stopAutoListen() {
  autoRunId += 1;
  autoListenActive = false;
  autoListenPaused = false;
  clearTimeout(autoListenTimer);
  TTSEngine.stop();
}


/*************************************************************************
 * 12. REVIEW UI (SM-2 + AUTO-LISTEN)
 *************************************************************************/
function renderReviewUI(scope) {
  const grammarInReviewOn = isGrammarInReviewEnabled();
  if (!reviewQueue.length) {
    return `
      <div class="p-8 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-center space-y-3">
        <div class="text-3xl">🎉</div>
        <div class="font-extrabold text-base">لا توجد بطاقات مستحقة حالياً!</div>
        <div class="text-xs text-slate-500">أحسنت — عد لاحقاً لمواصلة المراجعة المتباعدة.</div>
        <div class="flex flex-wrap items-center justify-center gap-2">
          <button type="button" id="btnToggleGrammarReview" onclick="toggleIncludeGrammarInReview()" aria-pressed="${grammarInReviewOn ? 'true' : 'false'}" class="px-3.5 py-2.5 rounded-xl text-xs font-extrabold border transition ${grammarInReviewOn ? 'bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 border-indigo-500/40' : 'bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300 border-slate-300/70 dark:border-[#24324a]'}" title="إدراج دروس القواعد ضمن المراجعة المتباعدة (FSRS)">📐 إدراج القواعد: ${grammarInReviewOn ? 'مفعّل' : 'مطفأ'}</button>
          <button type="button" onclick="exitReviewSession()" class="px-4 py-2.5 rounded-xl bg-slate-200 dark:bg-[#1c2840] text-xs font-extrabold">→ اختيار جلسة أخرى</button>
        </div>
      </div>
    `;
  }
  if (reviewIdx >= reviewQueue.length) {
    const dueAgainCount = getDueItems(scope).length;
    return `
      <div class="p-8 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-center space-y-3">
        <div class="text-3xl">🏆</div>
        <div class="font-extrabold text-base">اكتملت جلسة المراجعة!</div>
        <div class="flex flex-wrap items-center justify-center gap-2">
          ${dueAgainCount > 0 ? `<button onclick="startReview(activeReviewScope); render()" class="px-4 py-2.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-extrabold">🔄 مراجعة المستحقة الآن (${dueAgainCount})</button>` : ''}
          ${reviewUndoStack.length > 0 ? `<button onclick="undoLastReview()" class="px-4 py-2.5 rounded-xl bg-slate-200 dark:bg-[#1c2840] text-xs font-extrabold">↩️ تراجع عن آخر تقييم</button>` : ''}
          <button type="button" onclick="exitReviewSession()" class="px-4 py-2.5 rounded-xl bg-slate-200 dark:bg-[#1c2840] text-xs font-extrabold">→ اختيار جلسة أخرى</button>
          <button onclick="navigate('home')" class="px-5 py-2.5 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold">العودة للدراسة</button>
        </div>
      </div>
    `;
  }
  const { sec, item } = reviewQueue[reviewIdx];
  const isGrammarCard = !!item.isGrammarCard;
  const p = getProgress(item.id);
  const isLeech = isCardLeech(item.id);
  const isSlow = speechRate === 0.75;
  const kindLabel = getCardKindLabel(item);
  const isArEn = reviewDirection === 'ar-en';
  const audioFirstOn = isAudioFirstReview();
  const audioFirstMasked = audioFirstOn && !isArEn && !reviewFlipped && !reviewAudioRevealed;
  const clozeState = (!isArEn && !reviewFlipped && !audioFirstMasked && sec === 'words')
    ? getOrPickReviewCloze(item)
    : null;
  const showCloze = !!(clozeState && clozeState.clozeHtml && !clozeState.forceSingleWord);
  let reviewCtx = {};
  if (scope && typeof scope === 'object' && scope.type === 'custom' && Array.isArray(scope.topics) && scope.topics.length) {
    const matched = scope.topics.find(x => x && x.sec === sec && (
      x.topic === normTopicOf(item) ||
      (Array.isArray(item.meanings) && item.meanings.some(m => String(m?.topic || '').trim() === x.topic))
    ));
    if (matched) reviewCtx = { topic: matched.topic, group: matched.group || '' };
  }
  const { primary, others } = resolveCardMeanings(item, reviewCtx);
  const topicHint = primary.topic || item.topic || '';
  const wordMicKey = `rev_word_${item.id}`;
  const showWordMic = sec === 'words' && typeof renderWordMicButtonHtml === 'function' && typeof canUseShadowMic === 'function' && canUseShadowMic();

  return `
    <div class="space-y-4 animate-fade">
      <div class="flex items-center justify-between gap-1.5 text-xs font-bold flex-wrap">
        <span>البطاقة ${reviewIdx + 1} / ${reviewQueue.length}</span>
        <div class="flex gap-1.5 flex-wrap items-center">
          <button type="button" onclick="toggleReviewDirection()" class="en-text px-2.5 h-8 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-slate-700 dark:text-slate-100 text-[11px] font-extrabold border border-slate-300/70 dark:border-[#24324a]" title="تبديل اتجاه المراجعة">${isArEn ? 'AR ← EN' : 'EN ← AR'}</button>
          <button type="button" onclick="toggleAudioFirstReview()" class="px-2.5 h-8 rounded-xl text-[11px] font-extrabold border transition ${audioFirstOn ? 'bg-teal-500/20 text-teal-600 dark:text-teal-300 border-teal-500/40' : 'bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300 border-slate-300/70 dark:border-[#24324a]'}" title="وضع الاستماع أولاً: إخفاء النص الإنجليزي قبل كشف الإجابة">👂 استماع أولاً</button>
          <button type="button" id="btnToggleGrammarReview" onclick="toggleIncludeGrammarInReview()" aria-pressed="${grammarInReviewOn ? 'true' : 'false'}" class="px-2.5 h-8 rounded-xl text-[11px] font-extrabold border transition ${grammarInReviewOn ? 'bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 border-indigo-500/40' : 'bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300 border-slate-300/70 dark:border-[#24324a]'}" title="إدراج دروس القواعد ضمن المراجعة المتباعدة (FSRS)">📐 القواعد</button>
          ${!autoListenActive
            ? `<button type="button" onclick="startAutoListen()" ${isArEn ? 'disabled' : ''} class="px-2.5 h-8 rounded-xl bg-indigo-500/15 text-indigo-500 font-bold text-[11px] ${isArEn ? 'opacity-45 cursor-not-allowed' : ''}" title="${isArEn ? 'غير متاح في وضع عربي ← إنجليزي (يُشغّل الصوت عند القلب)' : 'استماع تلقائي'}">🎧 استماع تلقائي</button>`
            : `<button type="button" onclick="togglePauseAutoListen()" class="px-2.5 h-8 rounded-xl bg-amber-500/15 text-amber-500 font-bold text-[11px]">${autoListenPaused?'▶ متابعة':'⏸ إيقاف مؤقت'}</button>
               <button type="button" onclick="stopAutoListen(); render()" class="qabas-icon-btn rounded-xl bg-rose-500/15 text-rose-500 font-extrabold" title="إيقاف الاستماع التلقائي" aria-label="إيقاف الاستماع التلقائي">✕</button>`
          }
          <button type="button" onclick="undoLastReview()" class="qabas-icon-btn rounded-xl bg-slate-100 dark:bg-[#1c2840] text-slate-700 dark:text-slate-100 border border-slate-300/70 dark:border-[#24324a] font-extrabold" title="تراجع (Z)" aria-label="تراجع">↶</button>
          <button type="button" data-card-id="${escapeAttr(item.id)}" onclick="toggleSuspendFromBtn(this)" class="qabas-icon-btn rounded-xl bg-slate-100 dark:bg-[#1c2840] text-slate-700 dark:text-slate-100 border border-slate-300/70 dark:border-[#24324a] font-extrabold" title="تعليق البطاقة" aria-label="تعليق البطاقة">⏸</button>
        </div>
      </div>

      <div class="p-6 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] flex flex-col items-center justify-center text-center gap-3">
        <div class="w-full flex flex-col items-center justify-center gap-3 min-h-[140px]">
          <div class="flex items-center justify-center gap-1.5 flex-wrap">
            <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-[#1c2840] text-slate-500">${SECTION_META[sec]?.label || sec}</span>
            ${item.pos ? `<span class="en-text text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-500">${escapeHtml(item.pos)}</span>` : ''}
            ${item.level ? `<span class="en-text text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-600 dark:text-teal-400 border border-teal-500/25">${escapeHtml(item.level)}</span>` : ''}
            ${isArEn && topicHint ? `<span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-teal-500/15 text-teal-600 dark:text-teal-400">${escapeHtml(topicHint)}</span>` : ''}
            ${kindLabel ? `<span class="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/25">${escapeHtml(kindLabel)}</span>` : ''}
            ${isLeech ? `<span class="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-rose-500/15 text-rose-500 border border-rose-500/30">صعبة</span>` : ''}
          </div>
          ${isLeech ? `
            <div class="flex items-center justify-center gap-1.5 flex-wrap text-[11px] font-bold px-2.5 py-1.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-600 dark:text-rose-300">
              <span>إخفاق متكرر (${p.lapses || LEECH_THRESHOLD})</span>
              <button type="button" data-tts-id="${escapeAttr(item.id)}" data-tts-text="${escapeAttr(item.en)}" onclick="slowReplayLeechBtn(this)" class="en-text px-2 py-0.5 rounded-lg bg-amber-500/20 text-amber-700 dark:text-amber-300 font-extrabold">🐢 0.75x</button>
              <button type="button" data-card-id="${escapeAttr(item.id)}" onclick="toggleSuspendFromBtn(this)" class="px-2 py-0.5 rounded-lg bg-slate-200/80 dark:bg-[#1c2840] text-slate-700 dark:text-slate-200 font-extrabold">⏸ تعليق</button>
            </div>
          ` : ''}
          ${isGrammarCard ? (() => {
            const dr = item.grammarDrill;
            const drillPromptText = dr
              ? (dr.sentence || (Array.isArray(dr.tokens) ? dr.tokens.join(' ') : (Array.isArray(dr.words) ? dr.words.join(' / ') : '')))
              : '';
            return `
              <div class="w-full space-y-2.5">
                <div class="en-text text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">${escapeHtml(item.grammarTitle || item.en)}</div>
                ${item.grammarTitleAr ? `<div class="text-sm font-bold text-indigo-600 dark:text-indigo-300">${escapeHtml(item.grammarTitleAr)}</div>` : ''}
                ${dr ? `
                  <div class="p-3 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a] space-y-1.5">
                    ${dr.promptAr ? `<div class="text-xs font-bold text-slate-500 dark:text-slate-400">${escapeHtml(dr.promptAr)}</div>` : ''}
                    ${drillPromptText ? `<div class="en-text text-base font-extrabold text-slate-900 dark:text-white" dir="ltr">${escapeHtml(drillPromptText)}</div>` : ''}
                    ${Array.isArray(dr.choices) && dr.choices.length ? `<div class="en-text flex items-center justify-center flex-wrap gap-1.5 pt-1">${dr.choices.map(c => `<span class="px-2.5 py-0.5 rounded-lg bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-xs font-bold">${escapeHtml(c)}</span>`).join('')}</div>` : ''}
                  </div>
                ` : (item.grammarSummaryAr ? `<div class="text-xs font-semibold text-slate-600 dark:text-slate-300">${escapeHtml(item.grammarSummaryAr)}</div>` : '')}
              </div>
            `;
          })() : isArEn ? `
            <div class="space-y-1.5">
              <div class="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">${escapeHtml(primary.msa)}</div>
              ${primary.iraqi ? `<div class="text-sm text-teal-600 dark:text-teal-400 font-semibold">${escapeHtml(primary.iraqi)}</div>` : ''}
            </div>
          ` : audioFirstMasked ? `
            <div class="qabas-audio-first-cover w-full max-w-md flex flex-col items-center justify-center gap-2.5">
              <div class="text-xs font-bold text-slate-500 dark:text-slate-400">اضغط للاستماع أو إظهار النص</div>
              <div class="flex items-center justify-center gap-2 flex-wrap">
                <button type="button" data-tts-id="${escapeAttr(item.id)}" data-tts-text="${escapeAttr(item.en)}" onclick="speakFromBtn(this)" class="min-h-[44px] px-5 py-2.5 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold shadow-sm active:scale-95 transition">🔊 استماع</button>
                <button type="button" onclick="toggleShadowSpeed()" class="qabas-speed-toggle en-text min-h-[44px] px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-[#24324a] text-xs font-extrabold ${isSlow ? 'is-slow' : ''}" title="تبديل سرعة النطق (0.75x / 1x)">${isSlow ? '0.75x' : '1x'}</button>
                <button type="button" onclick="revealAudioFirstText()" class="min-h-[44px] px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-[#24324a] text-xs font-bold">👁 إظهار النص</button>
              </div>
            </div>
          ` : showCloze ? `
            <div class="w-full space-y-2">
              <div class="text-[11px] font-bold text-teal-600 dark:text-teal-400">فجوة سياقية — خمّن الكلمة المفقودة</div>
              <div class="en-text text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white leading-relaxed">${clozeState.clozeHtml}</div>
              <div class="flex items-center justify-center pt-0.5">
                <button type="button" onclick="showClozeSingleWord()" class="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#1c2840] text-slate-500 dark:text-slate-300 border border-slate-200 dark:border-[#24324a] text-[11px] font-bold">عرض الكلمة منفردة</button>
              </div>
            </div>
          ` : `
            <div class="en-text text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">${reviewFlipped && sec === 'sentences' && typeof renderInteractiveEnglishText === 'function' ? renderInteractiveEnglishText(item.en) : escapeHtml(item.en)}</div>
          `}
        </div>
        ${!isGrammarCard && !isArEn && !audioFirstMasked ? `
          <div class="w-full space-y-2">
            <div class="flex items-center justify-center gap-2 flex-wrap">
              <button type="button" data-tts-id="${escapeAttr(item.id)}" data-tts-text="${escapeAttr(item.en)}" onclick="speakFromBtn(this)" class="min-h-[44px] px-4 py-2 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 text-xs font-extrabold">🔊 استماع</button>
              ${showWordMic ? renderWordMicButtonHtml(wordMicKey, item.en) : ''}
              <button type="button" onclick="toggleShadowSpeed()" class="qabas-speed-toggle en-text min-h-[44px] px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-[#24324a] text-xs font-extrabold ${isSlow ? 'is-slow' : ''}" title="تبديل سرعة النطق (0.75x / 1x)">${isSlow ? '0.75x' : '1x'}</button>
            </div>
            ${showWordMic && typeof renderWordMicFeedbackHtml === 'function' ? `<div class="text-right">${renderWordMicFeedbackHtml(wordMicKey)}</div>` : ''}
          </div>
        ` : ''}
        <div class="w-full">
        ${reviewFlipped ? `
          <div class="w-full pt-4 mt-2 border-t border-slate-200 dark:border-[#24324a] space-y-2">
            ${isGrammarCard ? (() => {
              const dr = item.grammarDrill;
              const drillAnswer = dr
                ? (dr.answer || (Array.isArray(dr.answerWords) ? dr.answerWords.join(' ') : (dr.correction || '')))
                : '';
              return `
                ${item.grammarFormula ? `<div class="en-text px-3 py-1.5 rounded-xl bg-indigo-500/10 border border-indigo-500/25 text-xs sm:text-sm font-extrabold text-indigo-600 dark:text-indigo-300" dir="ltr">${escapeHtml(item.grammarFormula)}</div>` : ''}
                ${drillAnswer ? `<div class="text-sm font-extrabold text-teal-600 dark:text-teal-400">الإجابة: <span class="en-text" dir="ltr">${escapeHtml(drillAnswer)}</span></div>` : ''}
                ${dr?.explainAr ? `<div class="text-xs font-semibold text-slate-600 dark:text-slate-300">${escapeHtml(dr.explainAr)}</div>` : ''}
                ${item.grammarSummaryAr ? `<div class="text-xs text-slate-500 dark:text-slate-400">${escapeHtml(item.grammarSummaryAr)}</div>` : ''}
                ${item.example ? `
                  <div class="qabas-word-example flex items-center justify-between gap-2 text-left mt-2">
                    <div class="flex-1 space-y-0.5">
                      <div class="en-text text-xs font-bold text-slate-800 dark:text-slate-100 leading-relaxed" dir="ltr">${escapeHtml(item.example)}</div>
                      ${item.exampleAr ? `<div class="text-[11px] text-slate-500 dark:text-slate-400 text-right">${escapeHtml(item.exampleAr)}</div>` : ''}
                    </div>
                    <button type="button" data-tts-id="${escapeAttr(`${item.id}_gex`)}" data-tts-text="${escapeAttr(item.example)}" onclick="speakFromBtn(this)" class="w-8 h-8 rounded-lg bg-teal-500/15 text-teal-600 dark:text-teal-400 text-xs font-bold shrink-0" title="استماع للمثال">🔊</button>
                  </div>
                ` : ''}
                ${item.grammarNoteAr ? `<div class="text-xs text-slate-400 pt-1">💡 ${escapeHtml(item.grammarNoteAr)}</div>` : ''}
              `;
            })() : isArEn ? `
              <div class="en-text text-2xl sm:text-3xl font-extrabold text-teal-600 dark:text-teal-400">${sec === 'sentences' && typeof renderInteractiveEnglishText === 'function' ? renderInteractiveEnglishText(item.en) : escapeHtml(item.en)}</div>
              <div class="flex items-center justify-center gap-2 flex-wrap">
                <button type="button" data-tts-id="${escapeAttr(item.id)}" data-tts-text="${escapeAttr(item.en)}" onclick="speakFromBtn(this)" class="min-h-[44px] px-4 py-2 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 text-xs font-extrabold">🔊 استماع</button>
                ${showWordMic ? renderWordMicButtonHtml(wordMicKey, item.en) : ''}
                <button type="button" onclick="toggleShadowSpeed()" class="qabas-speed-toggle en-text min-h-[44px] px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-[#24324a] text-xs font-extrabold ${isSlow ? 'is-slow' : ''}" title="تبديل سرعة النطق (0.75x / 1x)">${isSlow ? '0.75x' : '1x'}</button>
              </div>
              ${showWordMic && typeof renderWordMicFeedbackHtml === 'function' ? `<div class="text-right">${renderWordMicFeedbackHtml(wordMicKey)}</div>` : ''}
            ` : `
              <div class="text-lg font-extrabold text-teal-600 dark:text-teal-400">${escapeHtml(primary.msa)}</div>
              ${primary.iraqi ? `<div class="text-sm text-slate-600 dark:text-slate-300 font-semibold">${escapeHtml(primary.iraqi)}</div>` : ''}
            `}
            ${!isGrammarCard ? renderOtherMeaningsHtml(others) : ''}
            ${!isGrammarCard && String(item.example || '').trim() ? `
              <div class="qabas-word-example flex items-center justify-between gap-2 text-left mt-2">
                <div class="en-text text-xs font-medium text-slate-700 dark:text-slate-200 flex-1 leading-relaxed">${escapeHtml(String(item.example).trim())}</div>
                <button type="button" data-tts-id="${escapeAttr(`${item.id}_wex`)}" data-tts-text="${escapeAttr(String(item.example).trim())}" onclick="speakFromBtn(this)" class="w-8 h-8 rounded-lg bg-teal-500/15 text-teal-600 dark:text-teal-400 text-xs font-bold shrink-0" title="استماع للمثال">🔊</button>
              </div>
            ` : ''}
            ${sec === 'words' && typeof renderRelatedSentencesHtml === 'function' ? renderRelatedSentencesHtml(item, 3) : ''}
            ${!isGrammarCard && item.note ? `<div class="text-xs text-slate-400 pt-1">💡 ${escapeHtml(item.note)}</div>` : ''}
            ${isLeech ? renderLeechClinicHtml(sec, item) : ''}
          </div>
        ` : `<button type="button" onclick="flipReviewCard(true)" class="mt-2 px-5 py-2.5 rounded-xl bg-indigo-500 text-white text-xs font-extrabold">إظهار الإجابة</button>`}
        </div>
      </div>

      ${reviewFlipped ? `
        <div class="grid grid-cols-4 gap-2 text-xs font-extrabold">
          <button type="button" data-card-id="${escapeAttr(item.id)}" onclick="applySm2FromBtn(this,1)" class="p-3 rounded-xl bg-rose-500/15 text-rose-500 border border-rose-500/30">أعد (1)<div class="text-[10px] font-semibold mt-0.5">${previewNextInterval(p,1)}</div></button>
          <button type="button" data-card-id="${escapeAttr(item.id)}" onclick="applySm2FromBtn(this,2)" class="p-3 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">صعب (2)<div class="text-[10px] font-semibold mt-0.5">${previewNextInterval(p,2)}</div></button>
          <button type="button" data-card-id="${escapeAttr(item.id)}" onclick="applySm2FromBtn(this,3)" class="p-3 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 border border-teal-500/30">جيد (3)<div class="text-[10px] font-semibold mt-0.5">${previewNextInterval(p,3)}</div></button>
          <button type="button" data-card-id="${escapeAttr(item.id)}" onclick="applySm2FromBtn(this,4)" class="p-3 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">سهل (4)<div class="text-[10px] font-semibold mt-0.5">${previewNextInterval(p,4)}</div></button>
        </div>
      ` : `<button onclick="flipReviewCard(true)" class="w-full py-3.5 rounded-2xl bg-teal-500 text-slate-950 font-extrabold text-sm">إظهار الإجابة</button>`}
    </div>
  `;
}

function saveLeechMnemonicFromBtn(btn) {
  const cardId = btn?.dataset?.cardId;
  if (!cardId || typeof setCardMnemonic !== 'function') return;
  const input = document.getElementById('leechMnemonicInput');
  const saved = setCardMnemonic(cardId, input ? input.value : '');
  if (typeof showToast === 'function') {
    showToast(saved ? 'تم حفظ الرابط الذهني' : 'تم مسح الرابط الذهني', 1800);
  }
  render();
}

function renderLeechClinicHtml(sec, item) {
  if (!item || !item.id) return '';
  const savedMnemonic = typeof getCardMnemonic === 'function' ? getCardMnemonic(item.id) : '';
  const similarCard = typeof findSimilarCardForLeech === 'function' ? findSimilarCardForLeech(item, sec) : null;
  let simBlock = '';
  if (similarCard) {
    const simResolved = typeof resolveCardMeanings === 'function'
      ? resolveCardMeanings(similarCard)
      : { primary: { msa: similarCard.msa || '', iraqi: similarCard.iraqi || '' } };
    const simMsa = simResolved?.primary?.msa || similarCard.msa || '';
    const simIraqi = simResolved?.primary?.iraqi || similarCard.iraqi || '';
    simBlock = `
      <div class="qabas-leech-compare">
        <div class="qabas-leech-compare-label">انتبه للتداخل مع:</div>
        <div class="qabas-leech-compare-row">
          <div class="qabas-leech-compare-text">
            <div class="en-text text-sm font-extrabold text-slate-900 dark:text-white" dir="ltr">${escapeHtml(similarCard.en || '')}</div>
            ${simMsa ? `<div class="text-xs font-bold text-teal-600 dark:text-teal-400">${escapeHtml(simMsa)}</div>` : ''}
            ${simIraqi ? `<div class="text-[11px] font-semibold text-slate-500 dark:text-slate-400">${escapeHtml(simIraqi)}</div>` : ''}
          </div>
          <button type="button" data-tts-id="${escapeAttr(similarCard.id)}" data-tts-text="${escapeAttr(similarCard.en || '')}" onclick="speakFromBtn(this)" class="w-9 h-9 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 text-xs font-extrabold shrink-0" title="استماع للبطاقة المتشابهة" aria-label="استماع للبطاقة المتشابهة">🔊</button>
        </div>
      </div>
    `;
  }
  const summaryBadge = savedMnemonic ? ' · محفوظ' : (similarCard ? ' · بطاقة متشابهة' : '');
  return `
    <details class="qabas-leech-clinic" ${savedMnemonic ? 'open' : ''}>
      <summary class="qabas-leech-clinic-summary">🩺 عيادة هذه البطاقة${summaryBadge}</summary>
      <div class="qabas-leech-clinic-body">
        ${savedMnemonic ? `<div class="qabas-leech-saved-mnemonic">🧠 ${escapeHtml(savedMnemonic)}</div>` : ''}
        <div class="qabas-leech-form">
          <input id="leechMnemonicInput" type="text" maxlength="280" value="${escapeAttr(savedMnemonic)}" placeholder="أضف رابطاً ذهنياً أو تلميحاً شخصياً يثبّتها..." onkeydown="if(event.key==='Enter'){event.preventDefault();saveLeechMnemonicFromBtn(this.nextElementSibling);}" class="qabas-leech-input" />
          <button type="button" data-card-id="${escapeAttr(item.id)}" onclick="saveLeechMnemonicFromBtn(this)" class="qabas-leech-save-btn">حفظ</button>
        </div>
        ${simBlock}
      </div>
    </details>
  `;
}

