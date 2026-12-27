/*************************************************************************
 * 8. FSRS SPACED REPETITION ENGINE (official ts-fsrs via SM-2 compatible API)
 *************************************************************************/
const AGAIN_DELAY_MINUTES = 10;
const AGAIN_DELAY_MS = AGAIN_DELAY_MINUTES * 60 * 1000;
const FSRS_RETENTION = 0.9;
const FSRS_MAX_INTERVAL = 36500;
const FSRS_STATE_TO_NUM = { new: 0, learning: 1, review: 2, relearning: 3 };
const FSRS_NUM_TO_STATE = ['new', 'learning', 'review', 'relearning'];
let _fsrsScheduler = null;
let _fsrsSchedulerRetention = null;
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
  showToast(`كثافة التكرار الذكي: ${pct}% ✓`);
}

function setDailyGoal(val) {
  const num = Math.max(1, Math.min(200, Math.round(Number(val) || 10)));
  settings.dailyGoal = num;
  persistSettings();
  render();
  showToast(`الهدف اليومي: ${num} بطاقة ✓`);
}

function setDailyReviewCap(val) {
  const num = Math.max(5, Math.min(200, Math.round(Number(val) || 40)));
  settings.dailyReviewCap = num;
  persistSettings();
  render();
  showToast(`الحد الأقصى للمراجعة اليومية: ${num} بطاقة ✓`);
}

function isContextualClozeEnabled() {
  return !(typeof settings !== 'undefined' && settings && settings.contextualCloze === false);
}

function toggleContextualCloze() {
  if (typeof settings !== 'undefined' && settings) {
    settings.contextualCloze = !isContextualClozeEnabled();
    if (typeof persistSettings === 'function') persistSettings();
  }
  resetReviewCardTransientState();
  render();
  if (typeof showToast === 'function') {
    showToast(isContextualClozeEnabled() ? 'الكلمات داخل جمل: مفعّل ✓' : 'الكلمات داخل جمل: متوقف');
  }
}

function isLeechesClinicEnabled() {
  return !(typeof settings !== 'undefined' && settings && settings.leechesClinic === false);
}

function toggleLeechesClinic() {
  if (typeof settings !== 'undefined' && settings) {
    settings.leechesClinic = !isLeechesClinicEnabled();
    if (typeof persistSettings === 'function') persistSettings();
  }
  render();
  if (typeof showToast === 'function') {
    showToast(isLeechesClinicEnabled() ? 'عيادة البطاقات الصعبة: مفعّلة ✓' : 'عيادة البطاقات الصعبة: متوقفة');
  }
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
    showToast(isGrammarInReviewEnabled() ? 'تم إدراج القواعد في التكرار الذكي ✓' : 'تم إيقاف إدراج القواعد في المراجعة');
  }
}

function isSmartInterleavingEnabled() {
  return !!(typeof settings !== 'undefined' && settings && settings.smartInterleaving === true);
}

function toggleSmartInterleaving() {
  if (typeof settings !== 'undefined' && settings) {
    settings.smartInterleaving = !isSmartInterleavingEnabled();
    if (typeof persistSettings === 'function') persistSettings();
  }
  if (typeof reviewSessionActive !== 'undefined' && reviewSessionActive) {
    startReview(activeReviewScope);
  }
  render();
  if (typeof showToast === 'function') {
    showToast(isSmartInterleavingEnabled() ? '🔀 المزج الذكي: مفعّل ✓' : '🔀 المزج الذكي: مطفأ');
  }
}

function getInterleavingBucketKey(entry) {
  const sec = String(entry?.sec || 'other');
  const grp = String(entry?.item?.group || entry?.item?.topic || '').trim();
  return grp ? `${sec}:${grp}` : sec;
}

function interleaveReviewQueue(list) {
  if (!Array.isArray(list) || list.length <= 2) return Array.isArray(list) ? list.slice() : [];
  const buckets = new Map();
  list.forEach(entry => {
    const key = getInterleavingBucketKey(entry);
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(entry);
  });
  if (buckets.size <= 1) return list.slice();
  const keys = Array.from(buckets.keys());
  const result = [];
  let lastKey = null;
  while (result.length < list.length) {
    let bestKey = null;
    let bestLen = -1;
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      const arr = buckets.get(k);
      if (!arr || !arr.length) continue;
      if (k === lastKey) continue;
      if (arr.length > bestLen) {
        bestLen = arr.length;
        bestKey = k;
      }
    }
    if (bestKey === null) {
      for (let i = 0; i < keys.length; i++) {
        const k = keys[i];
        const arr = buckets.get(k);
        if (arr && arr.length) { bestKey = k; break; }
      }
    }
    if (bestKey === null) break;
    result.push(buckets.get(bestKey).shift());
    lastKey = bestKey;
  }
  return result;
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

function isGrammarLessonDueForFsrs(lesson, nowMs = Date.now(), todayStr = todayIso(), bypassCefr = false) {
  if (!lesson || !lesson.id) return false;
  const p = progressMap[lesson.id];
  if (!p) {
    if (!bypassCefr && typeof itemMatchesCefrFilter === 'function' && !itemMatchesCefrFilter(lesson)) return false;
    return true;
  }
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
  } else if (window.QabasSfx) {
    window.QabasSfx.tap();
  }
}

function clampEase(val) {
  return Math.max(1.3, Math.round(val * 100) / 100);
}

function getFsrsLib() {
  return (typeof window !== 'undefined' && window.FSRS)
    || (typeof globalThis !== 'undefined' && globalThis.FSRS)
    || null;
}

function getFsrsScheduler() {
  const lib = getFsrsLib();
  if (!lib || typeof lib.fsrs !== 'function') {
    throw new Error('ts-fsrs (window.FSRS) is not loaded');
  }
  const retention = getFsrsRetention();
  if (!_fsrsScheduler || _fsrsSchedulerRetention !== retention) {
    const opts = {
      request_retention: retention,
      maximum_interval: FSRS_MAX_INTERVAL,
      enable_fuzz: false,
      enable_short_term: true
    };
    const params = typeof lib.generatorParameters === 'function'
      ? lib.generatorParameters(opts)
      : opts;
    _fsrsScheduler = lib.fsrs(params);
    _fsrsSchedulerRetention = retention;
  }
  return _fsrsScheduler;
}

function fsrsStateToNum(state) {
  if (typeof state === 'number' && state >= 0 && state <= 3) return Math.floor(state);
  if (typeof state === 'string' && Object.prototype.hasOwnProperty.call(FSRS_STATE_TO_NUM, state)) {
    return FSRS_STATE_TO_NUM[state];
  }
  return 0;
}

function fsrsNumToState(num) {
  return FSRS_NUM_TO_STATE[num] || 'review';
}

function fsrsDateFromProgress(p, fallbackDate) {
  if (p && typeof p.dueAt === 'number' && Number.isFinite(p.dueAt) && p.dueAt > 0) {
    return new Date(p.dueAt);
  }
  if (p && typeof p.due === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.due)) {
    const parts = p.due.split('-').map(Number);
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return fallbackDate;
}

function formatFsrsIntervalLabel(diffMs, scheduledDays, isShortTerm) {
  if (!isShortTerm && scheduledDays >= 1) {
    return `${scheduledDays} يوم`;
  }
  const mins = Math.max(1, Math.round(diffMs / 60000));
  if (mins < 60) {
    if (mins === 1) return 'دقيقة';
    if (mins === 2) return 'دقيقتان';
    return mins <= 10 ? `${mins} دقائق` : `${mins} دقيقة`;
  }
  const hours = Math.max(1, Math.round(mins / 60));
  if (hours < 24) {
    if (hours === 1) return 'ساعة';
    if (hours === 2) return 'ساعتان';
    return hours <= 10 ? `${hours} ساعات` : `${hours} ساعة`;
  }
  const days = Math.max(1, Math.round(diffMs / 86400000));
  return `${days} يوم`;
}

function hasFsrsState(p) {
  return !!(
    p &&
    typeof p.stability === 'number' && Number.isFinite(p.stability) && p.stability > 0 &&
    typeof p.difficulty === 'number' && Number.isFinite(p.difficulty) &&
    typeof p.reps === 'number' &&
    typeof p.lapses === 'number' &&
    ((typeof p.state === 'string' && p.state !== 'new') || (typeof p.state === 'number' && p.state > 0))
  );
}

function progressToFsrsCard(p, nowDate) {
  const lib = getFsrsLib();
  if (!hasFsrsState(p)) {
    return lib.createEmptyCard(nowDate);
  }
  const hasLastReviewed = typeof p.lastReviewed === 'number' && Number.isFinite(p.lastReviewed) && p.lastReviewed > 0;
  const elapsedDays = (typeof p.elapsedDays === 'number' && Number.isFinite(p.elapsedDays) && p.elapsedDays >= 0)
    ? p.elapsedDays
    : (hasLastReviewed
        ? Math.max(0, Math.floor((nowDate.getTime() - p.lastReviewed) / 86400000))
        : Math.max(0, Number(p.interval) || 0));
  return {
    due: fsrsDateFromProgress(p, nowDate),
    stability: Number(p.stability) || 0,
    difficulty: Number(p.difficulty) || 0,
    elapsed_days: elapsedDays,
    scheduled_days: Math.max(0, Number(p.interval) || 0),
    reps: Math.max(0, Math.floor(Number(p.reps) || 0)),
    lapses: Math.max(0, Math.floor(Number(p.lapses) || 0)),
    learning_steps: Math.max(0, Math.floor(Number(p.learningSteps) || 0)),
    state: fsrsStateToNum(p.state),
    last_review: hasLastReviewed ? new Date(p.lastReviewed) : undefined
  };
}

function getProgress(cardId) {
  if (!progressMap[cardId]) {
    progressMap[cardId] = {
      reps: 0,
      lapses: 0,
      stability: 0,
      difficulty: 0,
      state: 'new',
      learningSteps: 0,
      elapsedDays: 0,
      interval: 0,
      ease: 2.5,
      due: todayIso(),
      suspended: false
    };
  }
  return progressMap[cardId];
}

function computeSm2Options(p, nowMs = Date.now()) {
  const nowDate = new Date(nowMs);
  const scheduler = getFsrsScheduler();
  const card = progressToFsrsCard(p, nowDate);
  const recordLog = scheduler.repeat(card, nowDate);
  const prevEase = clampEase(Number(p?.ease) || 2.5);
  const easeDeltas = { 1: -0.20, 2: -0.15, 3: 0, 4: 0.15 };

  const out = {};
  for (let rating = 1; rating <= 4; rating++) {
    const nextCard = recordLog[rating]?.card;
    if (!nextCard) continue;
    const dueDate = nextCard.due instanceof Date ? nextCard.due : new Date(nextCard.due);
    const dueMs = dueDate.getTime();
    const diffMs = Math.max(60000, dueMs - nowMs);
    const nextState = fsrsNumToState(nextCard.state);
    const scheduledDays = Math.max(0, Math.round(Number(nextCard.scheduled_days) || 0));
    const isShortTerm = nextState === 'learning' || nextState === 'relearning' || scheduledDays === 0;
    const intervalDays = isShortTerm ? 0 : scheduledDays;

    out[rating] = {
      quality: rating,
      reps: Math.max(0, Math.floor(Number(nextCard.reps) || 0)),
      lapses: Math.max(0, Math.floor(Number(nextCard.lapses) || 0)),
      stability: Math.max(0.1, Math.round((Number(nextCard.stability) || 0) * 10000) / 10000),
      difficulty: Math.min(10, Math.max(1, Math.round((Number(nextCard.difficulty) || 0) * 10000) / 10000)),
      state: nextState,
      learningSteps: Math.max(0, Math.floor(Number(nextCard.learning_steps) || 0)),
      elapsedDays: Math.max(0, Number(nextCard.elapsed_days) || 0),
      interval: intervalDays,
      durationDays: isShortTerm ? diffMs / 86400000 : scheduledDays,
      ease: clampEase(prevEase + easeDeltas[rating]),
      dueAt: isShortTerm ? dueMs : null,
      due: localDateIso(dueDate),
      label: formatFsrsIntervalLabel(diffMs, scheduledDays, isShortTerm)
    };
  }
  return out;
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
    prev: safeDeepClone(p, {}),
    idx: reviewIdx,
    reviewDate: t,
    quality
  });

  const next = computeSm2Options(p, nowMs)[quality];
  if (!next) return;
  p.reps = next.reps;
  p.lapses = next.lapses;
  p.stability = next.stability;
  p.difficulty = next.difficulty;
  p.state = next.state;
  p.learningSteps = next.learningSteps;
  p.elapsedDays = next.elapsedDays;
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

  if (stats.lastStudyDate !== t || !(Number(stats.streak) > 0) || !hasRecordedStudyActivity()) {
    const prevHadActivity = hasRecordedStudyActivity();
    stats.streak = (prevHadActivity && stats.lastStudyDate === yesterdayIso()) ? ((Number(stats.streak) || 0) + 1) : 1;
    stats.lastStudyDate = t;
    stats.reviewedToday = 0;
    stats.newToday = 0;
  }
  stats.reviewedToday += 1;
  stats.totalReviews += 1;
  stats.history[t] = (stats.history[t] || 0) + 1;
  persistStats();
  if (typeof recordRetentionOutcome === 'function') recordRetentionOutcome(quality, t);
  if (typeof recordDailyActivity === 'function') recordDailyActivity(1, t);

  reviewFlipped = false;
  resetReviewCardTransientState();
  reviewIdx += 1;
  if (window.QabasSfx) {
    if (reviewQueue.length > 0 && reviewIdx >= reviewQueue.length) {
      window.QabasSfx.complete();
    } else if (quality === 1) {
      window.QabasSfx.error();
    } else if (quality === 3 || quality === 4) {
      window.QabasSfx.success();
    } else {
      window.QabasSfx.tap();
    }
  }
  render();
}

function undoLastReview() {
  if (typeof cleanupSpeechOnCardChange === 'function') cleanupSpeechOnCardChange();
  const last = reviewUndoStack.pop();
  if (!last) { showToast('لا توجد عملية للتراجع عنها'); return; }
  if (last.hadPrev === false) delete progressMap[last.cardId];
  else {
    progressMap[last.cardId] = last.prev;
    if (last.type === 'suspend') progressMap[last.cardId].suspended = !!last.prev.suspended;
    progressMap[last.cardId].updatedAt = Date.now();
  }
  persistProgress();
  scheduleNextDueRefresh();

  if (last.type !== 'suspend') {
    stats.reviewedToday = Math.max(0, (Number(stats.reviewedToday) || 0) - 1);
    stats.totalReviews = Math.max(0, (Number(stats.totalReviews) || 0) - 1);
    const dk = last.reviewDate || todayIso();
    if (stats.history && Object.prototype.hasOwnProperty.call(stats.history, dk)) {
      stats.history[dk] = Math.max(0, (Number(stats.history[dk]) || 0) - 1);
    }
    persistStats();
    if (typeof revertRetentionOutcome === 'function' && last.quality) revertRetentionOutcome(last.quality, dk);
    if (typeof revertDailyActivity === 'function') revertDailyActivity(1, dk);
  }

  reviewIdx = last.idx;
  reviewFlipped = false;
  resetReviewCardTransientState();
  render();
  showToast(last.type === 'suspend' ? 'تم التراجع عن التعليق ↩️' : 'تم التراجع ↩️');
}

function toggleSuspendCard(cardId) {
  if (typeof cleanupSpeechOnCardChange === 'function') cleanupSpeechOnCardChange();
  const hadPrev = Object.prototype.hasOwnProperty.call(progressMap, cardId);
  const p = getProgress(cardId);
  reviewUndoStack.push({
    type: 'suspend',
    cardId,
    hadPrev,
    prev: safeDeepClone(p, {}),
    idx: reviewIdx
  });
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
  if (typeof saveLastReviewMode === 'function') saveLastReviewMode(activeReviewScope, reviewLeechOnly);
  if (typeof reviewSessionActive !== 'undefined' && reviewSessionActive) {
    startReview(activeReviewScope);
  }
  render();
  if (typeof refreshReviewSetupSheetIfOpen === 'function') refreshReviewSetupSheetIfOpen();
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
        if (typeof itemMatchesCefrFilter === 'function' && !itemMatchesCefrFilter(lesson)) return;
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
  const isCustom = !!(scope && typeof scope === 'object' && scope.type === 'custom');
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
        if (isGrammarLessonDueForFsrs(lesson, nowMs, t, true)) dueLeeches.push({ sec: 'tenses', item: card });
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
      if (grammarMatchesReviewScope(scope, lesson) && isGrammarLessonDueForFsrs(lesson, nowMs, t, isCustom)) {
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

function getReviewModeShortLabel(scope = activeReviewScope, leechOnly = reviewLeechOnly) {
  let base = 'الكل';
  if (typeof scope === 'string' && scope && scope !== 'all') {
    base = scope === 'tenses' ? 'القواعد' : (SECTION_META[scope]?.label || scope);
  } else if (scope && typeof scope === 'object' && scope.type === 'custom') {
    base = scope.name || 'مخصّصة';
  }
  if (leechOnly) {
    return (!scope || scope === 'all') ? 'صعبة' : `${base} • صعبة`;
  }
  return base;
}

function getReviewModeStorageKey() {
  return (typeof LS_KEYS !== 'undefined' && LS_KEYS.reviewMode) || 'qabas_review_mode_v1';
}

function saveLastReviewMode(scope = activeReviewScope, leechOnly = reviewLeechOnly) {
  const key = getReviewModeStorageKey();
  let payload = { type: 'all', leechOnly: !!leechOnly };
  if (typeof scope === 'string' && Array.isArray(REVIEW_SECS) && REVIEW_SECS.includes(scope)) {
    payload = { type: 'section', sec: scope, leechOnly: !!leechOnly };
  } else if (scope && typeof scope === 'object' && scope.type === 'custom' && scope.id) {
    payload = { type: 'custom', id: String(scope.id), leechOnly: !!leechOnly };
  }
  try { localStorage.setItem(key, JSON.stringify(payload)); } catch {}
}

function loadLastReviewMode() {
  const key = getReviewModeStorageKey();
  let raw = null;
  try {
    const txt = localStorage.getItem(key);
    if (txt) raw = JSON.parse(txt);
  } catch {}
  const leechOnly = !!(raw && raw.leechOnly);
  if (raw && raw.type === 'section' && typeof raw.sec === 'string' && Array.isArray(REVIEW_SECS) && REVIEW_SECS.includes(raw.sec)) {
    return { scope: raw.sec, leechOnly };
  }
  if (raw && raw.type === 'custom' && raw.id && Array.isArray(customSessions)) {
    const found = customSessions.find(x => x && x.id === raw.id);
    if (found) {
      const scope = (typeof customSessionScope === 'function')
        ? customSessionScope(found)
        : { type: 'custom', id: found.id, name: found.name, sections: found.sections || [], topics: found.topics || [] };
      return { scope, leechOnly };
    }
  }
  return { scope: 'all', leechOnly };
}

function restoreLastReviewSession() {
  const saved = loadLastReviewMode();
  reviewLeechOnly = !!saved.leechOnly;
  startReview(saved.scope);
}

function startReview(scope) {
  stopAutoListen();
  if (typeof exitFluencySprint === 'function' && isFluencySprintActive()) exitFluencySprint(false);
  const sc = (scope === undefined || scope === null) ? activeReviewScope : scope;
  activeReviewScope = sc;
  saveLastReviewMode(sc, !!reviewLeechOnly);
  let list = getDueItems(sc);
  if (isSmartInterleavingEnabled()) {
    list = list.slice().sort((a, b) => {
      const pa = progressMap[a?.item?.id];
      const pb = progressMap[b?.item?.id];
      const da = typeof pa?.dueAt === 'number' ? pa.dueAt : Date.parse(pa?.due || '1970-01-01') || 0;
      const db = typeof pb?.dueAt === 'number' ? pb.dueAt : Date.parse(pb?.due || '1970-01-01') || 0;
      return da - db;
    });
    list = interleaveReviewQueue(list);
  } else if (sc === 'all' || (sc && typeof sc === 'object' && sc.type === 'custom')) {
    shuffleInPlace(list);
  }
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
  if (typeof stopFluencyTimer === 'function') stopFluencyTimer();
  TTSEngine.stop();
}


function hasRecordedStudyActivity() {
  if ((Number(stats?.totalReviews) || 0) > 0) return true;
  if ((Number(stats?.reviewedToday) || 0) > 0) return true;
  if ((Number(stats?.newToday) || 0) > 0) return true;
  if (stats?.history && Object.values(stats.history).some(v => Number(v) > 0)) return true;
  if (typeof progressMap === 'object' && progressMap && Object.keys(progressMap).length > 0) return true;
  return false;
}

function getEffectiveStreak() {
  if (!hasRecordedStudyActivity()) return 0;
  return Math.max(0, Number(stats?.streak) || 0);
}

function countAvailableNewCards() {
  const secs = Array.isArray(REVIEW_SECS) ? REVIEW_SECS : ['sentences', 'words', 'tenses'];
  return secs.reduce((acc, s) => acc + (items[s] || []).filter(it => it && !progressMap[it.id]).length, 0);
}

/*************************************************************************
 * 12. REVIEW UI (SM-2 + AUTO-LISTEN)
 *************************************************************************/
function renderReviewUI(scope) {
  if (!reviewQueue.length) {
    const newCardsCount = countAvailableNewCards();
    const modeShort = getReviewModeShortLabel(scope, reviewLeechOnly);
    return `
      <div id="reviewCalmEmptyState" class="p-7 sm:p-8 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-center space-y-3">
        <div class="text-3xl">🎉</div>
        <div class="font-extrabold text-base">لا توجد بطاقات مستحقة حالياً</div>
        <div class="text-xs text-slate-500 dark:text-[#94a3b8]">الوضع الحالي: <span class="font-extrabold text-slate-700 dark:text-slate-200">${escapeHtml(modeShort)}</span> — يمكنك التبديل إلى قسم أو جلسة أخرى من التجهيز.</div>
        <div class="flex flex-wrap items-center justify-center gap-2 pt-1">
          <button type="button" id="btnReviewEmptyOpenSheet" onclick="openReviewSetupSheet(this)" aria-haspopup="dialog" class="min-h-[40px] px-4 py-2 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold active:scale-95 transition">⚙️ تبديل / تجهيز</button>
          ${newCardsCount > 0 ? `<button type="button" id="btnReviewEmptyStartNew" onclick="returnToSettings=false; settingsSubPage=null; navigate('home')" class="min-h-[40px] px-4 py-2 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-[#24324a] text-xs font-extrabold active:scale-95 transition">📖 ابدأ تعلّم بطاقات جديدة</button>` : ''}
        </div>
      </div>
    `;
  }
  if (reviewIdx >= reviewQueue.length) {
    const dueAgainCount = getDueItems(scope).length;
    return `
      <div id="reviewCompletedState" class="p-7 sm:p-8 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-center space-y-3">
        <div class="text-3xl">🏆</div>
        <div class="font-extrabold text-base">اكتملت جلسة المراجعة!</div>
        <div class="flex flex-wrap items-center justify-center gap-2 pt-1">
          ${dueAgainCount > 0 ? `<button type="button" onclick="startReview(activeReviewScope); render()" class="min-h-[40px] px-4 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-extrabold">🔄 مراجعة المستحقة الآن (${dueAgainCount})</button>` : ''}
          ${reviewUndoStack.length > 0 ? `<button type="button" onclick="undoLastReview()" class="min-h-[40px] px-4 py-2 rounded-xl bg-slate-200 dark:bg-[#1c2840] text-xs font-extrabold">↩️ تراجع عن آخر تقييم</button>` : ''}
          <button type="button" onclick="openReviewSetupSheet(this)" aria-haspopup="dialog" class="min-h-[40px] px-4 py-2 rounded-xl bg-slate-100 dark:bg-[#1c2840] border border-slate-200 dark:border-[#24324a] text-xs font-extrabold">⚙️ تبديل / تجهيز</button>
          <button type="button" onclick="navigate('home')" class="min-h-[40px] px-5 py-2 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold">العودة للدراسة</button>
        </div>
      </div>
    `;
  }
  const { sec, item } = reviewQueue[reviewIdx];
  const isGrammarCard = !!item.isGrammarCard;
  const p = getProgress(item.id);
  const isLeech = isCardLeech(item.id);
  const isSlow = speechRate < 1;
  const kindLabel = getCardKindLabel(item);
  const isArEn = reviewDirection === 'ar-en';
  const audioFirstOn = isAudioFirstReview();
  const audioFirstMasked = audioFirstOn && !isArEn && !reviewFlipped && !reviewAudioRevealed;
  const clozeEnabled = isContextualClozeEnabled();
  const clozeState = (clozeEnabled && !isArEn && !reviewFlipped && !audioFirstMasked && sec === 'words')
    ? getOrPickReviewCloze(item)
    : null;
  const showCloze = !!(clozeState && clozeState.clozeHtml && !clozeState.forceSingleWord);
  const leechesClinicOn = isLeechesClinicEnabled();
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
    <div class="space-y-2.5 animate-fade">
      <div class="flex items-center justify-between gap-1.5 text-xs font-bold flex-wrap">
        <span class="shrink-0">البطاقة ${reviewIdx + 1} / ${reviewQueue.length}</span>
        <div class="flex gap-1.5 flex-wrap items-center">
          <button type="button" onclick="toggleReviewDirection()" class="en-text px-2.5 min-h-[40px] rounded-xl bg-slate-100 dark:bg-[#1c2840] text-slate-700 dark:text-slate-100 text-[11px] font-extrabold border border-slate-300/70 dark:border-[#24324a]" title="تبديل اتجاه المراجعة">${isArEn ? 'AR ← EN' : 'EN ← AR'}</button>
          <button type="button" id="btnReviewAudioFirst" onclick="toggleAudioFirstReview()" ${isArEn ? 'disabled' : ''} aria-disabled="${isArEn ? 'true' : 'false'}" class="px-2.5 min-h-[40px] rounded-xl text-[11px] font-extrabold border transition ${isArEn ? 'qabas-btn-disabled bg-slate-100 dark:bg-[#1c2840] text-slate-400 dark:text-slate-500 border-slate-200 dark:border-[#24324a]' : (audioFirstOn ? 'bg-teal-500/20 text-teal-600 dark:text-teal-300 border-teal-500/40' : 'bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300 border-slate-300/70 dark:border-[#24324a]')}" title="${isArEn ? 'يعمل في اتجاه EN ← AR فقط' : 'وضع الاستماع أولاً: إخفاء النص الإنجليزي قبل كشف الإجابة'}">👂 استماع أولاً</button>
          ${!autoListenActive
            ? `<button type="button" onclick="startAutoListen()" ${isArEn ? 'disabled' : ''} class="px-2.5 min-h-[40px] rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 font-bold text-[11px] ${isArEn ? 'opacity-45 cursor-not-allowed' : ''}" title="${isArEn ? 'غير متاح في وضع عربي ← إنجليزي (يُشغّل الصوت عند القلب)' : 'استماع تلقائي'}">🎧 تلقائي</button>`
            : `<button type="button" onclick="togglePauseAutoListen()" class="px-2.5 min-h-[40px] rounded-xl bg-amber-500/15 text-amber-500 font-bold text-[11px]">${autoListenPaused?'▶ متابعة':'⏸ إيقاف مؤقت'}</button>
               <button type="button" onclick="stopAutoListen(); render()" class="qabas-icon-btn rounded-xl bg-rose-500/15 text-rose-700 dark:text-rose-400 font-extrabold" title="إيقاف الاستماع التلقائي" aria-label="إيقاف الاستماع التلقائي">✕</button>`
          }
          <button type="button" onclick="undoLastReview()" class="qabas-icon-btn rounded-xl bg-slate-100 dark:bg-[#1c2840] text-slate-700 dark:text-slate-100 border border-slate-300/70 dark:border-[#24324a] font-extrabold" title="تراجع (Z)" aria-label="تراجع">↶</button>
          <button type="button" data-card-id="${escapeAttr(item.id)}" onclick="toggleSuspendFromBtn(this)" class="min-h-[40px] px-2.5 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-slate-700 dark:text-slate-100 border border-slate-300/70 dark:border-[#24324a] text-[11px] font-extrabold inline-flex items-center gap-1" title="تعليق البطاقة وإخفاؤها من المراجعة" aria-label="تعليق البطاقة">⊘ تعليق</button>
        </div>
      </div>

      <div class="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] flex flex-col items-center justify-center text-center gap-2.5">
        <div class="w-full flex flex-col items-center justify-center gap-2 min-h-[96px]">
          <div class="flex items-center justify-center gap-1.5 flex-wrap">
            <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-[#1c2840] text-slate-500">${SECTION_META[sec]?.label || sec}</span>
            ${item.pos ? `<span class="en-text text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">${escapeHtml(item.pos)}</span>` : ''}
            ${item.level ? `<span class="en-text text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-600 dark:text-teal-400 border border-teal-500/25">${escapeHtml(item.level)}</span>` : ''}
            ${isArEn && topicHint ? `<span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-teal-500/15 text-teal-600 dark:text-teal-400">${escapeHtml(topicHint)}</span>` : ''}
            ${kindLabel ? `<span class="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/25">${escapeHtml(kindLabel)}</span>` : ''}
            ${isLeech ? `<span class="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30">صعبة</span>` : ''}
          </div>
          ${isLeech ? `
            <div class="flex items-center justify-center gap-1.5 flex-wrap text-[11px] font-bold px-2.5 py-1.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-600 dark:text-rose-300">
              <span>إخفاق متكرر (${p.lapses || LEECH_THRESHOLD})</span>
              <button type="button" data-tts-id="${escapeAttr(item.id)}" data-tts-text="${escapeAttr(item.en)}" onclick="slowReplayLeechBtn(this)" class="en-text px-2.5 min-h-[36px] rounded-lg bg-amber-500/20 text-amber-700 dark:text-amber-300 font-extrabold">🐢 0.75x</button>
              <button type="button" data-card-id="${escapeAttr(item.id)}" onclick="toggleSuspendFromBtn(this)" class="px-2.5 min-h-[36px] rounded-lg bg-slate-200/80 dark:bg-[#1c2840] text-slate-700 dark:text-slate-200 font-extrabold">⊘ تعليق</button>
            </div>
          ` : ''}
          ${isGrammarCard ? (() => {
            const dr = item.grammarDrill;
            const drillPromptText = dr
              ? (dr.sentence || (Array.isArray(dr.tokens) ? dr.tokens.join(' ') : (Array.isArray(dr.words) ? dr.words.join(' / ') : '')))
              : '';
            return `
              <div class="w-full space-y-2">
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
            <div class="space-y-1">
              <div class="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">${escapeHtml(primary.msa)}</div>
              ${settings.showIraqi !== false && primary.iraqi ? `<div class="text-sm text-teal-600 dark:text-teal-400 font-semibold">${escapeHtml(primary.iraqi)}</div>` : ''}
            </div>
          ` : audioFirstMasked ? `
            <div class="qabas-audio-first-cover w-full max-w-md flex flex-col items-center justify-center gap-2">
              <div class="text-xs font-bold text-slate-500 dark:text-slate-400">اضغط للاستماع أو إظهار النص</div>
              <div class="flex items-center justify-center gap-2 flex-wrap">
                <button type="button" data-tts-id="${escapeAttr(item.id)}" data-tts-text="${escapeAttr(item.en)}" onclick="speakFromBtn(this)" class="min-h-[44px] px-5 py-2.5 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold shadow-sm active:scale-95 transition">🔊 استماع</button>
                <button type="button" onclick="toggleSlow06Speed()" aria-pressed="${speechRate === 0.6 ? 'true' : 'false'}" dir="ltr" class="qabas-slow06-btn en-text min-h-[44px] px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-[#24324a] text-xs font-extrabold ${speechRate === 0.6 ? 'is-active' : ''}" title="نطق بطيء جداً 0.6×">🐢 0.6×</button>
                <button type="button" onclick="toggleShadowSpeed()" aria-pressed="${isSlow ? 'true' : 'false'}" dir="ltr" class="qabas-speed-toggle en-text min-h-[44px] px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-[#24324a] text-xs font-extrabold ${isSlow ? 'is-slow' : ''}" title="تبديل سرعة النطق (0.5x / 0.6x / 0.75x / 1x / 1.25x)">${speechRate}x</button>
                <button type="button" onclick="revealAudioFirstText()" class="min-h-[44px] px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-[#24324a] text-xs font-bold">👁 إظهار النص</button>
              </div>
            </div>
          ` : showCloze ? `
            <div class="w-full space-y-2">
              <div class="text-[11px] font-bold text-teal-600 dark:text-teal-400">فجوة سياقية — خمّن الكلمة المفقودة</div>
              <div class="en-text text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white leading-relaxed">${clozeState.clozeHtml}</div>
              <div class="flex items-center justify-center pt-0.5">
                <button type="button" onclick="showClozeSingleWord()" class="min-h-[40px] px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-slate-500 dark:text-slate-300 border border-slate-200 dark:border-[#24324a] text-[11px] font-bold">عرض الكلمة منفردة</button>
              </div>
            </div>
          ` : `
            <div class="en-text text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">${reviewFlipped && sec === 'sentences' && typeof renderInteractiveEnglishText === 'function' ? renderInteractiveEnglishText(item.en) : escapeHtml(item.en)}</div>
            ${typeof renderIpaCollapsibleHtml === 'function' ? renderIpaCollapsibleHtml(item, { centered: true }) : ''}
          `}
        </div>
        ${!isGrammarCard && !isArEn && !audioFirstMasked ? `
          <div class="w-full space-y-1.5">
            <div class="flex items-center justify-center gap-2 flex-wrap">
              <button type="button" data-tts-id="${escapeAttr(item.id)}" data-tts-text="${escapeAttr(item.en)}" onclick="speakFromBtn(this)" class="min-h-[42px] px-4 py-2 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 text-xs font-extrabold">🔊 استماع</button>
              ${showWordMic ? renderWordMicButtonHtml(wordMicKey, item.en) : ''}
              <button type="button" onclick="toggleSlow06Speed()" aria-pressed="${speechRate === 0.6 ? 'true' : 'false'}" dir="ltr" class="qabas-slow06-btn en-text min-h-[42px] px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-[#24324a] text-xs font-extrabold ${speechRate === 0.6 ? 'is-active' : ''}" title="نطق بطيء جداً 0.6×">🐢 0.6×</button>
              <button type="button" onclick="toggleShadowSpeed()" aria-pressed="${isSlow ? 'true' : 'false'}" dir="ltr" class="qabas-speed-toggle en-text min-h-[42px] px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-[#24324a] text-xs font-extrabold ${isSlow ? 'is-slow' : ''}" title="تبديل سرعة النطق (0.5x / 0.6x / 0.75x / 1x / 1.25x)">${speechRate}x</button>
            </div>
            ${showWordMic && typeof renderWordMicFeedbackHtml === 'function' ? `<div class="text-right">${renderWordMicFeedbackHtml(wordMicKey)}</div>` : ''}
          </div>
        ` : ''}
        ${reviewFlipped ? `
          <div class="w-full pt-3 mt-1 border-t border-slate-200 dark:border-[#24324a] space-y-1.5">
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
                  <div class="qabas-word-example flex items-center justify-between gap-2 text-left mt-1.5">
                    <div class="flex-1 space-y-0.5">
                      <div class="en-text text-xs font-bold text-slate-800 dark:text-slate-100 leading-relaxed" dir="ltr">${escapeHtml(item.example)}</div>
                      ${item.exampleAr ? `<div class="text-[11px] text-slate-500 dark:text-slate-400 text-right">${escapeHtml(item.exampleAr)}</div>` : ''}
                    </div>
                    <button type="button" data-tts-id="${escapeAttr(`${item.id}_gex`)}" data-tts-text="${escapeAttr(item.example)}" onclick="speakFromBtn(this)" class="w-10 h-10 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 text-xs font-bold shrink-0" title="استماع للمثال" aria-label="استماع للمثال">🔊</button>
                  </div>
                ` : ''}
                ${item.grammarNoteAr ? `<div class="text-xs text-slate-400 pt-1">💡 ${escapeHtml(item.grammarNoteAr)}</div>` : ''}
              `;
            })() : isArEn ? `
              <div class="en-text text-2xl sm:text-3xl font-extrabold text-teal-600 dark:text-teal-400">${sec === 'sentences' && typeof renderInteractiveEnglishText === 'function' ? renderInteractiveEnglishText(item.en) : escapeHtml(item.en)}</div>
              ${typeof renderIpaCollapsibleHtml === 'function' ? renderIpaCollapsibleHtml(item, { centered: true }) : ''}
              <div class="flex items-center justify-center gap-2 flex-wrap">
                <button type="button" data-tts-id="${escapeAttr(item.id)}" data-tts-text="${escapeAttr(item.en)}" onclick="speakFromBtn(this)" class="min-h-[42px] px-4 py-2 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 text-xs font-extrabold">🔊 استماع</button>
                ${showWordMic ? renderWordMicButtonHtml(wordMicKey, item.en) : ''}
                <button type="button" onclick="toggleSlow06Speed()" aria-pressed="${speechRate === 0.6 ? 'true' : 'false'}" dir="ltr" class="qabas-slow06-btn en-text min-h-[42px] px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-[#24324a] text-xs font-extrabold ${speechRate === 0.6 ? 'is-active' : ''}" title="نطق بطيء جداً 0.6×">🐢 0.6×</button>
                <button type="button" onclick="toggleShadowSpeed()" aria-pressed="${isSlow ? 'true' : 'false'}" dir="ltr" class="qabas-speed-toggle en-text min-h-[42px] px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-[#24324a] text-xs font-extrabold ${isSlow ? 'is-slow' : ''}" title="تبديل سرعة النطق (0.5x / 0.6x / 0.75x / 1x / 1.25x)">${speechRate}x</button>
              </div>
              ${showWordMic && typeof renderWordMicFeedbackHtml === 'function' ? `<div class="text-right">${renderWordMicFeedbackHtml(wordMicKey)}</div>` : ''}
            ` : `
              <div class="text-lg font-extrabold text-teal-600 dark:text-teal-400">${escapeHtml(primary.msa)}</div>
              ${settings.showIraqi !== false && primary.iraqi ? `<div class="text-sm text-slate-600 dark:text-slate-300 font-semibold">${escapeHtml(primary.iraqi)}</div>` : ''}
              ${(audioFirstMasked || showCloze) && typeof renderIpaCollapsibleHtml === 'function' ? renderIpaCollapsibleHtml(item, { centered: true }) : ''}
            `}
            ${!isGrammarCard ? renderOtherMeaningsHtml(others) : ''}
            ${!isGrammarCard && String(item.example || '').trim() ? `
              <div class="qabas-word-example flex items-center justify-between gap-2 text-left mt-1.5">
                <div class="en-text text-xs font-medium text-slate-700 dark:text-slate-200 flex-1 leading-relaxed">${escapeHtml(String(item.example).trim())}</div>
                <button type="button" data-tts-id="${escapeAttr(`${item.id}_wex`)}" data-tts-text="${escapeAttr(String(item.example).trim())}" onclick="speakFromBtn(this)" class="w-10 h-10 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 text-xs font-bold shrink-0" title="استماع للمثال" aria-label="استماع للمثال">🔊</button>
              </div>
            ` : ''}
            ${sec === 'words' && typeof renderRelatedSentencesHtml === 'function' ? renderRelatedSentencesHtml(item, 3) : ''}
            ${!isGrammarCard && item.note ? `<div class="text-xs text-slate-400 pt-1">💡 ${escapeHtml(item.note)}</div>` : ''}
            ${isLeech && leechesClinicOn ? renderLeechClinicHtml(sec, item) : ''}
          </div>
        ` : ''}
      </div>

      ${reviewFlipped ? `
        <div id="reviewRatingGrid" class="grid grid-cols-4 gap-2 text-xs font-extrabold">
          <button type="button" data-card-id="${escapeAttr(item.id)}" onclick="applySm2FromBtn(this,1)" class="min-h-[48px] py-2.5 px-1.5 rounded-xl bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30">أعد (1)<div class="text-[10px] font-semibold mt-0.5">${previewNextInterval(p,1)}</div></button>
          <button type="button" data-card-id="${escapeAttr(item.id)}" onclick="applySm2FromBtn(this,2)" class="min-h-[48px] py-2.5 px-1.5 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">صعب (2)<div class="text-[10px] font-semibold mt-0.5">${previewNextInterval(p,2)}</div></button>
          <button type="button" data-card-id="${escapeAttr(item.id)}" onclick="applySm2FromBtn(this,3)" class="min-h-[48px] py-2.5 px-1.5 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 border border-teal-500/30">جيد (3)<div class="text-[10px] font-semibold mt-0.5">${previewNextInterval(p,3)}</div></button>
          <button type="button" data-card-id="${escapeAttr(item.id)}" onclick="applySm2FromBtn(this,4)" class="min-h-[48px] py-2.5 px-1.5 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">سهل (4)<div class="text-[10px] font-semibold mt-0.5">${previewNextInterval(p,4)}</div></button>
        </div>
      ` : `<button type="button" id="btnReviewShowAnswer" onclick="flipReviewCard(true)" class="w-full min-h-[46px] py-3 rounded-2xl bg-teal-500 text-slate-950 font-extrabold text-sm">إظهار الإجابة</button>`}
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
    const simIraqi = settings.showIraqi !== false ? (simResolved?.primary?.iraqi || similarCard.iraqi || '') : '';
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
          <input id="leechMnemonicInput" type="text" aria-label="إضافة رابط ذهني أو تلميح" maxlength="280" value="${escapeAttr(savedMnemonic)}" placeholder="أضف رابطاً ذهنياً أو تلميحاً شخصياً يثبّتها..." onkeydown="if(event.key==='Enter'){event.preventDefault();saveLeechMnemonicFromBtn(this.nextElementSibling);}" class="qabas-leech-input" />
          <button type="button" data-card-id="${escapeAttr(item.id)}" onclick="saveLeechMnemonicFromBtn(this)" class="qabas-leech-save-btn">حفظ</button>
        </div>
        ${simBlock}
      </div>
    </details>
  `;
}

/*************************************************************************
 * 13. TRUE RETENTION TRACKING & FLUENCY SPRINT (v38)
 *************************************************************************/
const RETENTION_LOG_MAX_DAYS = 90;

function loadRetentionLog() {
  const key = (typeof LS_KEYS !== 'undefined' && LS_KEYS.retentionLog) || 'qabas_retention_log_v1';
  const raw = typeof safeJsonGet === 'function' ? safeJsonGet(key, {}) : {};
  return (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
}

function saveRetentionLog(log) {
  const key = (typeof LS_KEYS !== 'undefined' && LS_KEYS.retentionLog) || 'qabas_retention_log_v1';
  if (!log || typeof log !== 'object') return;
  const cutoffMs = Date.now() - (RETENTION_LOG_MAX_DAYS * 86400000);
  const pruned = {};
  Object.keys(log).forEach(dk => {
    const ts = Date.parse(dk + 'T00:00:00');
    if (Number.isFinite(ts) && ts < cutoffMs) return;
    const entry = log[dk];
    if (!entry || typeof entry !== 'object') return;
    const pass = Math.max(0, Math.floor(Number(entry.pass) || 0));
    const fail = Math.max(0, Math.floor(Number(entry.fail) || 0));
    if (pass > 0 || fail > 0) pruned[dk] = { pass, fail };
  });
  if (typeof safeJsonSet === 'function') safeJsonSet(key, pruned);
}

function recordRetentionOutcome(quality, dateIso = todayIso()) {
  const q = Number(quality);
  if (!Number.isFinite(q) || q < 1 || q > 4) return;
  const log = loadRetentionLog();
  const dk = String(dateIso || todayIso());
  if (!log[dk] || typeof log[dk] !== 'object') log[dk] = { pass: 0, fail: 0 };
  if (q === 1) log[dk].fail = Math.max(0, Math.floor(Number(log[dk].fail) || 0)) + 1;
  else log[dk].pass = Math.max(0, Math.floor(Number(log[dk].pass) || 0)) + 1;
  saveRetentionLog(log);
}

function revertRetentionOutcome(quality, dateIso = todayIso()) {
  const q = Number(quality);
  if (!Number.isFinite(q) || q < 1 || q > 4) return;
  const log = loadRetentionLog();
  const dk = String(dateIso || todayIso());
  if (!log[dk] || typeof log[dk] !== 'object') return;
  if (q === 1) log[dk].fail = Math.max(0, Math.floor(Number(log[dk].fail) || 0) - 1);
  else log[dk].pass = Math.max(0, Math.floor(Number(log[dk].pass) || 0) - 1);
  saveRetentionLog(log);
}

function computeTrueRetentionStats(days = 30, nowMs = Date.now()) {
  const windowDays = Math.max(1, Math.floor(Number(days) || 30));
  const log = loadRetentionLog();
  const base = new Date(nowMs);
  base.setHours(0, 0, 0, 0);
  const startMs = base.getTime() - ((windowDays - 1) * 86400000);
  const endMs = base.getTime() + 86400000;
  let pass = 0;
  let fail = 0;
  Object.keys(log).forEach(dk => {
    const ts = Date.parse(dk + 'T00:00:00');
    if (!Number.isFinite(ts) || ts < startMs || ts >= endMs) return;
    const entry = log[dk];
    if (!entry || typeof entry !== 'object') return;
    pass += Math.max(0, Math.floor(Number(entry.pass) || 0));
    fail += Math.max(0, Math.floor(Number(entry.fail) || 0));
  });
  const total = pass + fail;
  const target = Math.round(getFsrsRetention() * 100);
  if (total === 0) {
    return { rate: null, pass: 0, fail: 0, total: 0, days: windowDays, target, belowTarget: false, hint: '' };
  }
  const rate = Math.round((pass / total) * 100);
  const belowTarget = total >= 10 && rate <= (target - 8);
  const hint = belowTarget ? 'أقل من الهدف — خفّف البطاقات الجديدة أو راجع البطاقات الصعبة.' : '';
  return { rate, pass, fail, total, days: windowDays, target, belowTarget, hint };
}

const FLUENCY_MIN_MASTERED = 20;
const FLUENCY_CARD_COUNT_DEFAULT = 12;
const FLUENCY_CARD_COUNT_MIN = 10;
const FLUENCY_CARD_COUNT_MAX = 15;
const FLUENCY_TIMER_SEC = 8;
let fluencySprintState = null;
let fluencyTimerId = null;

function getMasteredCardsForFluency(minStabilityDays = 7) {
  const minDays = Math.max(1, Number(minStabilityDays) || 7);
  const list = [];
  const secs = typeof REVIEW_SECS !== 'undefined' ? REVIEW_SECS : ['sentences', 'words', 'tenses'];
  secs.forEach(s => {
    ((typeof items !== 'undefined' && items[s]) || []).forEach(it => {
      if (!it || !it.id) return;
      const p = progressMap[it.id];
      if (!p || p.suspended) return;
      if (typeof isCardNew === 'function' && isCardNew(it)) return;
      if (p.state === 'new') return;
      const stab = Number(p.stability) || 0;
      const ivl = Number(p.interval) || 0;
      const reps = Number(p.reps) || 0;
      const lapses = Number(p.lapses) || 0;
      if (reps < 2 || lapses >= LEECH_THRESHOLD) return;
      if (stab >= minDays || ivl >= minDays) {
        list.push({ sec: s, item: it, p });
      }
    });
  });
  return list;
}

function isFluencySprintActive() {
  return !!(fluencySprintState && fluencySprintState.active);
}

function stopFluencyTimer() {
  if (fluencyTimerId) {
    clearInterval(fluencyTimerId);
    fluencyTimerId = null;
  }
}

function updateFluencyTimerDom() {
  if (!fluencySprintState || !fluencySprintState.active || fluencySprintState.finished || fluencySprintState.revealed || !fluencySprintState.timerEnabled) return;
  const elapsed = Date.now() - fluencySprintState.cardStartedAt;
  const totalMs = FLUENCY_TIMER_SEC * 1000;
  const remaining = Math.max(0, totalMs - elapsed);
  fluencySprintState.remainingMs = remaining;
  const pct = Math.max(0, Math.min(100, (remaining / totalMs) * 100));
  const fillEl = document.getElementById('fluencyTimerFill');
  const secEl = document.getElementById('fluencyTimerSec');
  if (fillEl) fillEl.style.width = `${pct}%`;
  if (secEl) secEl.textContent = `${Math.ceil(remaining / 1000)}ث`;
  if (remaining <= 0) {
    stopFluencyTimer();
    fluencySprintState.timedOut = true;
    const hintEl = document.getElementById('fluencyTimeoutHint');
    if (hintEl) hintEl.classList.remove('hidden');
  }
}

function startFluencyCardTimer() {
  stopFluencyTimer();
  if (!fluencySprintState || !fluencySprintState.active || fluencySprintState.finished || fluencySprintState.revealed) return;
  fluencySprintState.cardStartedAt = Date.now();
  fluencySprintState.remainingMs = FLUENCY_TIMER_SEC * 1000;
  fluencySprintState.timedOut = false;
  if (!fluencySprintState.timerEnabled) return;
  fluencyTimerId = setInterval(updateFluencyTimerDom, 120);
}

function startFluencySprint(count = FLUENCY_CARD_COUNT_DEFAULT) {
  const mastered = getMasteredCardsForFluency(7);
  if (mastered.length < FLUENCY_MIN_MASTERED) {
    if (typeof showToast === 'function') {
      showToast(`يتفعّل تحدّي الطلاقة عند إتقان ${FLUENCY_MIN_MASTERED} بطاقة مستقرة (الحالي: ${mastered.length}/${FLUENCY_MIN_MASTERED})`);
    }
    return false;
  }
  stopAutoListen();
  const targetCount = Math.max(
    FLUENCY_CARD_COUNT_MIN,
    Math.min(FLUENCY_CARD_COUNT_MAX, Math.round(Number(count) || FLUENCY_CARD_COUNT_DEFAULT))
  );
  let picked = [];
  let adjacentFillCount = 0;
  if (typeof isCefrFilterActive === 'function' && isCefrFilterActive()) {
    const activeLevels = typeof getActiveCefrLevels === 'function' ? getActiveCefrLevels() : [];
    const matched = mastered.filter(x => typeof itemMatchesCefrFilter === 'function' ? itemMatchesCefrFilter(x.item) : true);
    const others = mastered.filter(x => !(typeof itemMatchesCefrFilter === 'function' ? itemMatchesCefrFilter(x.item) : true));
    shuffleInPlace(matched);
    if (matched.length >= targetCount) {
      picked = matched.slice(0, targetCount);
    } else {
      shuffleInPlace(others);
      others.sort((a, b) => {
        const da = typeof cefrLevelDistance === 'function' ? cefrLevelDistance(getCardCefrLevel(a.item), activeLevels) : 99;
        const db = typeof cefrLevelDistance === 'function' ? cefrLevelDistance(getCardCefrLevel(b.item), activeLevels) : 99;
        return da - db;
      });
      const need = Math.min(targetCount, mastered.length) - matched.length;
      const fill = others.slice(0, Math.max(0, need));
      adjacentFillCount = fill.length;
      picked = shuffleInPlace(matched.concat(fill));
    }
  } else {
    picked = shuffleInPlace(mastered.slice()).slice(0, Math.min(targetCount, mastered.length));
  }
  fluencySprintState = {
    active: true,
    queue: picked,
    idx: 0,
    revealed: false,
    timerEnabled: true,
    remainingMs: FLUENCY_TIMER_SEC * 1000,
    cardStartedAt: Date.now(),
    timedOut: false,
    remembered: 0,
    forgotten: 0,
    skipped: 0,
    totalResponseMs: 0,
    answered: 0,
    adjacentFillCount,
    finished: false
  };
  reviewSessionActive = true;
  if (typeof pushNavState === 'function') pushNavState();
  render();
  startFluencyCardTimer();
  if (adjacentFillCount > 0 && typeof showToast === 'function') {
    showToast(`أُكملت الجولة بـ ${adjacentFillCount} بطاقة من المستويات المجاورة`, 3200);
  }
  window.scrollTo({ top: 0, behavior: 'auto' });
  return true;
}

function toggleFluencyTimer() {
  if (!isFluencySprintActive()) return;
  fluencySprintState.timerEnabled = !fluencySprintState.timerEnabled;
  if (!fluencySprintState.timerEnabled) stopFluencyTimer();
  else startFluencyCardTimer();
  render();
}

function revealFluencyCard() {
  if (!isFluencySprintActive() || fluencySprintState.finished) return;
  stopFluencyTimer();
  fluencySprintState.revealed = true;
  render();
}

function answerFluencyCard(remembered) {
  if (!isFluencySprintActive() || fluencySprintState.finished) return;
  stopFluencyTimer();
  const elapsed = Math.max(150, Math.min(30000, Date.now() - (fluencySprintState.cardStartedAt || Date.now())));
  fluencySprintState.totalResponseMs += elapsed;
  fluencySprintState.answered += 1;
  if (remembered) fluencySprintState.remembered += 1;
  else fluencySprintState.forgotten += 1;
  fluencySprintState.idx += 1;
  fluencySprintState.revealed = false;
  fluencySprintState.timedOut = false;
  if (fluencySprintState.idx >= fluencySprintState.queue.length) {
    fluencySprintState.finished = true;
  }
  render();
  if (!fluencySprintState.finished) startFluencyCardTimer();
}

function skipFluencyCard() {
  if (!isFluencySprintActive() || fluencySprintState.finished) return;
  stopFluencyTimer();
  fluencySprintState.skipped += 1;
  fluencySprintState.idx += 1;
  fluencySprintState.revealed = false;
  fluencySprintState.timedOut = false;
  if (fluencySprintState.idx >= fluencySprintState.queue.length) {
    fluencySprintState.finished = true;
  }
  render();
  if (!fluencySprintState.finished) startFluencyCardTimer();
}

function exitFluencySprint(shouldRender = true) {
  stopFluencyTimer();
  fluencySprintState = null;
  reviewSessionActive = false;
  if (shouldRender) {
    if (typeof restoreLastReviewSession === 'function') restoreLastReviewSession();
    render();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }
}

function renderFluencySprintUI() {
  if (!isFluencySprintActive()) return '';
  const st = fluencySprintState;
  const total = st.queue.length;
  if (st.finished || st.idx >= total) {
    const acc = st.answered > 0 ? Math.round((st.remembered / st.answered) * 100) : 0;
    const avgSec = st.answered > 0 ? (st.totalResponseMs / st.answered / 1000).toFixed(1) : '—';
    return `
      <div id="fluencySprintSummary" class="qabas-fluency-card p-6 rounded-2xl border text-center space-y-4 animate-fade">
        <div class="text-3xl">⚡</div>
        <div class="space-y-1">
          <div class="font-extrabold text-base">انتهى تحدّي الطلاقة!</div>
          <div class="text-[11px] font-semibold text-slate-500 dark:text-[#94a3b8]">وضع تدريبي فقط — لم تتأثر جدولة التكرار الذكي.</div>
        </div>
        <div class="grid grid-cols-3 gap-2 text-center">
          <div class="p-3 rounded-xl bg-teal-500/10 border border-teal-500/25">
            <div class="text-[10px] font-bold text-teal-600 dark:text-teal-300">الدقة</div>
            <div dir="ltr" class="en-text text-lg font-extrabold text-teal-600 dark:text-teal-400 mt-0.5">${st.answered > 0 ? `${acc}%` : '—'}</div>
          </div>
          <div class="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/25">
            <div class="text-[10px] font-bold text-indigo-600 dark:text-indigo-300">متوسط السرعة</div>
            <div dir="ltr" class="en-text text-lg font-extrabold text-indigo-600 dark:text-indigo-400 mt-0.5">${avgSec === '—' ? '—' : `${avgSec}s`}</div>
          </div>
          <div class="p-3 rounded-xl bg-slate-100 dark:bg-[#1c2840] border border-slate-200 dark:border-[#24324a]">
            <div class="text-[10px] font-bold text-slate-500 dark:text-[#94a3b8]">تذكّرت / نسيت</div>
            <div dir="ltr" class="en-text text-lg font-extrabold mt-0.5">${st.remembered} / ${st.forgotten}</div>
          </div>
        </div>
        <div class="flex flex-wrap items-center justify-center gap-2 pt-1">
          <button type="button" onclick="startFluencySprint()" class="px-4 py-2.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-extrabold active:scale-95 transition">⚡ جولة جديدة</button>
          <button type="button" onclick="exitFluencySprint()" class="px-4 py-2.5 rounded-xl bg-slate-200 dark:bg-[#1c2840] text-xs font-extrabold">→ العودة للمراجعة</button>
        </div>
      </div>
    `;
  }

  const entry = st.queue[st.idx];
  const item = entry.item;
  const resolved = typeof resolveCardMeanings === 'function'
    ? resolveCardMeanings(item)
    : { primary: { msa: item.msa || '', iraqi: item.iraqi || '' } };
  const msa = resolved?.primary?.msa || item.msa || '';
  const iraqi = settings.showIraqi !== false ? (resolved?.primary?.iraqi || item.iraqi || '') : '';
  const remSec = Math.ceil((st.remainingMs || (FLUENCY_TIMER_SEC * 1000)) / 1000);
  const timerPct = Math.max(0, Math.min(100, ((st.remainingMs || 0) / (FLUENCY_TIMER_SEC * 1000)) * 100));

  return `
    <div id="fluencySprintRoot" class="space-y-4 animate-fade">
      <div class="p-3.5 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] flex items-center justify-between gap-2 flex-wrap">
        <div class="flex items-center gap-2">
          <span class="font-extrabold text-sm">⚡ تحدّي الطلاقة</span>
          <span class="en-text text-xs font-extrabold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">${st.idx + 1} / ${total}</span>
        </div>
        <div class="flex items-center gap-1.5">
          <button type="button" onclick="toggleFluencyTimer()" class="px-2.5 h-8 rounded-xl text-[11px] font-extrabold border transition ${st.timerEnabled ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/35' : 'bg-slate-100 dark:bg-[#1c2840] text-slate-500 border-slate-300/70 dark:border-[#24324a]'}" title="تفعيل أو إيقاف مهلة 8 ثوانٍ الهادئة">⏱ ${st.timerEnabled ? `${FLUENCY_TIMER_SEC}ث` : 'بدون مؤقّت'}</button>
          <button type="button" onclick="exitFluencySprint()" class="px-3 h-8 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-xs font-extrabold">خروج</button>
        </div>
      </div>

      ${st.adjacentFillCount > 0 ? `
        <div id="fluencyAdjacentNotice" class="px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/25 text-[11px] font-bold text-amber-700 dark:text-amber-300 text-center">
          تم إكمال الجولة تلقائياً بـ ${st.adjacentFillCount} بطاقة من المستويات المجاورة.
        </div>
      ` : ''}

      ${st.timerEnabled ? `
        <div class="space-y-1">
          <div class="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-[#94a3b8]">
            <span>مهلة هادئة للتذكّر السريع</span>
            <span id="fluencyTimerSec" class="en-text font-extrabold text-amber-600 dark:text-amber-400">${remSec}ث</span>
          </div>
          <div class="qabas-fluency-timer-track"><div id="fluencyTimerFill" class="qabas-fluency-timer-fill" style="width:${timerPct}%"></div></div>
          <div id="fluencyTimeoutHint" class="${st.timedOut ? '' : 'hidden'} text-[11px] font-semibold text-amber-600 dark:text-amber-400 text-center">انتهت المهلة الهادئة — اكشف الإجابة أو تخطَّ بهدوء بدون أي عقوبة.</div>
        </div>
      ` : ''}

      <div class="qabas-fluency-card p-6 rounded-2xl border flex flex-col items-center justify-center text-center gap-3 min-h-[190px]">
        <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-[#1c2840] text-slate-500">${escapeHtml(SECTION_META[entry.sec]?.label || entry.sec)}</span>
        <div class="en-text text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white leading-snug" dir="ltr">${escapeHtml(item.en || '')}</div>
        <button type="button" data-tts-id="${escapeAttr(item.id)}" data-tts-text="${escapeAttr(item.en || '')}" onclick="speakFromBtn(this)" class="px-3 py-1.5 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 text-xs font-extrabold">🔊 استماع</button>
        ${st.revealed ? `
          <div class="w-full pt-3 mt-1 border-t border-slate-200/80 dark:border-[#24324a] space-y-1 animate-fade">
            ${msa ? `<div class="text-base font-extrabold text-teal-600 dark:text-teal-400">${escapeHtml(msa)}</div>` : ''}
            ${iraqi ? `<div class="text-xs font-semibold text-slate-500 dark:text-[#94a3b8]">${escapeHtml(iraqi)}</div>` : ''}
          </div>
        ` : `
          <button type="button" onclick="revealFluencyCard()" class="mt-2 px-4 py-2 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-xs font-extrabold text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-[#24324a]">👁 اكشف المعنى</button>
        `}
      </div>

      <div class="grid grid-cols-2 gap-2.5">
        <button type="button" onclick="answerFluencyCard(true)" class="py-3.5 px-4 rounded-xl bg-teal-500 text-slate-950 font-extrabold text-sm active:scale-[0.98] transition">✓ تذكّرتها</button>
        <button type="button" onclick="answerFluencyCard(false)" class="py-3.5 px-4 rounded-xl bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30 font-extrabold text-sm active:scale-[0.98] transition">✗ نسيتها</button>
      </div>
      <div class="text-center">
        <button type="button" onclick="skipFluencyCard()" class="text-xs font-bold text-slate-500 dark:text-[#94a3b8] hover:text-teal-500 px-3 py-1">تخطّي البطاقة بدون احتساب ←</button>
      </div>
    </div>
  `;
}

