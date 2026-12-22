/*************************************************************************
 * 8. SM-2 SPACED REPETITION ENGINE
 *************************************************************************/
const AGAIN_DELAY_MINUTES = 10;
const AGAIN_DELAY_MS = AGAIN_DELAY_MINUTES * 60 * 1000;
let dueRefreshTimer = null;

function clampEase(val) {
  return Math.max(1.3, Math.round(val * 100) / 100);
}

function getProgress(cardId) {
  if (!progressMap[cardId]) {
    progressMap[cardId] = { reps: 0, interval: 0, ease: 2.5, due: todayIso(), suspended: false };
  }
  return progressMap[cardId];
}

function computeSm2Options(p, nowMs = Date.now()) {
  const prevReps = Math.max(0, Math.floor(Number(p?.reps) || 0));
  const prevInterval = Math.max(0, Number(p?.interval) || 0);
  const prevEase = clampEase(Number(p?.ease) || 2.5);

  // 1) أعد (1): يعيد البطاقة خلال 10 دقائق، ويُصفّر reps = 0، ويُنقص ease بمقدار 0.20 (حد أدنى 1.3)
  const againDueAt = nowMs + AGAIN_DELAY_MS;
  const opt1 = {
    quality: 1,
    reps: 0,
    interval: 0,
    durationDays: AGAIN_DELAY_MINUTES / 1440,
    ease: clampEase(prevEase - 0.20),
    dueAt: againDueAt,
    due: localDateIso(new Date(againDueAt)),
    label: '10 دقائق'
  };

  // 2) صعب (2): فاصل تصاعدي لا يتجمد (على الأقل +1 يوم عن الفاصل السابق إذا كان >= 1)، ويُنقص ease بمقدار 0.15
  const hardInterval = prevInterval >= 1
    ? Math.max(Math.ceil(prevInterval) + 1, Math.round(prevInterval * 1.2))
    : 1;
  const hardDate = new Date(nowMs);
  hardDate.setDate(hardDate.getDate() + hardInterval);
  const opt2 = {
    quality: 2,
    reps: prevReps + 1,
    interval: hardInterval,
    durationDays: hardInterval,
    ease: clampEase(prevEase - 0.15),
    dueAt: null,
    due: localDateIso(hardDate),
    label: `${hardInterval} يوم`
  };

  // 3) جيد (3): 3 أيام عند reps === 0، و6 أيام عند reps === 1، وبعدها Math.round(interval * ease)
  //    مع ضمان أن يكون أكبر من «صعب» بيوم واحد على الأقل
  const rawGood = prevReps === 0
    ? 3
    : (prevReps === 1 ? 6 : Math.round(prevInterval * prevEase));
  const goodInterval = Math.max(hardInterval + 1, rawGood);
  const goodDate = new Date(nowMs);
  goodDate.setDate(goodDate.getDate() + goodInterval);
  const opt3 = {
    quality: 3,
    reps: prevReps + 1,
    interval: goodInterval,
    durationDays: goodInterval,
    ease: prevEase,
    dueAt: null,
    due: localDateIso(goodDate),
    label: `${goodInterval} يوم`
  };

  // 4) سهل (4): 5 أيام عند reps === 0، وبعدها Math.max(goodInterval + 1, Math.round(interval * ease * 1.3))
  //    ويزيد ease بمقدار 0.15، مع التحقق من الترتيب الصارم أعد < صعب < جيد < سهل في جميع الحالات
  const rawEasy = prevReps === 0
    ? 5
    : Math.round(prevInterval * prevEase * 1.3);
  const easyInterval = Math.max(goodInterval + 1, rawEasy);
  const easyDate = new Date(nowMs);
  easyDate.setDate(easyDate.getDate() + easyInterval);
  const opt4 = {
    quality: 4,
    reps: prevReps + 1,
    interval: easyInterval,
    durationDays: easyInterval,
    ease: clampEase(prevEase + 0.15),
    dueAt: null,
    due: localDateIso(easyDate),
    label: `${easyInterval} يوم`
  };

  return { 1: opt1, 2: opt2, 3: opt3, 4: opt4 };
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
  reviewIdx += 1;
  render();
}

function undoLastReview() {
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
  render();
  showToast('تم التراجع ↩️');
}

function toggleSuspendCard(cardId) {
  const p = getProgress(cardId);
  p.suspended = !p.suspended;
  p.updatedAt = Date.now();
  persistProgress();
  scheduleNextDueRefresh();
  showToast(p.suspended ? 'تم تعليق البطاقة ⏸️' : 'تم إلغاء تعليق البطاقة ▶️');
  reviewIdx += 1;
  reviewFlipped = false;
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

// scope: 'all' | 'sentences' | 'words' | 'tenses' | 'dialogues' | { type:'custom', sections:[], topics:[{sec,topic}] }
function itemMatchesScope(scope, sec, it) {
  if (!scope || scope === 'all') return true;
  if (typeof scope === 'string') return scope === sec;
  if (scope.type === 'custom') {
    const secs = Array.isArray(scope.sections) ? scope.sections : [];
    if (secs.includes(sec)) return true;
    const t = normTopicOf(it);
    return (Array.isArray(scope.topics) ? scope.topics : []).some(x => x && x.sec === sec && x.topic === t);
  }
  if (scope.type === 'section') return scope.sec === sec;
  return true;
}

function getDueItems(scope) {
  const nowMs = Date.now();
  const t = todayIso();
  const list = [];
  REVIEW_SECS.forEach(s => {
    (items[s] || []).forEach(it => {
      if (itemMatchesScope(scope, s, it) && isCardDue(it, nowMs, t)) list.push({ sec: s, item: it });
    });
  });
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
  reviewUndoStack = [];
  reviewSessionActive = true;
}

function startAutoListen() {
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
  await TTSEngine.speak(entry.item.en, { cardId: entry.item.id });
  if (runId !== autoRunId || !autoListenActive || autoListenPaused) return;
  const delay = Math.max(1, Number(settings.autoListenDelaySec || 2)) * 1000;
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
  if (!reviewQueue.length) {
    return `
      <div class="p-8 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-center space-y-3">
        <div class="text-3xl">🎉</div>
        <div class="font-extrabold text-base">لا توجد بطاقات مستحقة حالياً!</div>
        <div class="text-xs text-slate-500">أحسنت — عد لاحقاً لمواصلة المراجعة المتباعدة.</div>
        <button type="button" onclick="exitReviewSession()" class="px-4 py-2.5 rounded-xl bg-slate-200 dark:bg-[#1c2840] text-xs font-extrabold">→ اختيار جلسة أخرى</button>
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
  const p = getProgress(item.id);
  const safeEn = escapeAttr(item.en).replace(/'/g, "\\'");
  const kindLabel = getCardKindLabel(item);

  return `
    <div class="space-y-4 animate-fade">
      <div class="flex items-center justify-between gap-2 text-xs font-bold">
        <span>البطاقة ${reviewIdx + 1} / ${reviewQueue.length}</span>
        <div class="flex gap-1.5">
          ${!autoListenActive
            ? `<button onclick="startAutoListen()" class="px-3 py-1.5 rounded-xl bg-indigo-500/15 text-indigo-500 font-bold">🎧 استماع تلقائي</button>`
            : `<button onclick="togglePauseAutoListen()" class="px-3 py-1.5 rounded-xl bg-amber-500/15 text-amber-500 font-bold">${autoListenPaused?'▶ متابعة':'⏸ إيقاف مؤقت'}</button>
               <button onclick="stopAutoListen(); render()" class="px-2.5 py-1.5 rounded-xl bg-rose-500/15 text-rose-500 font-bold">✕</button>`
          }
          <button onclick="undoLastReview()" class="px-2.5 py-1.5 rounded-xl bg-slate-200 dark:bg-[#1c2840]" title="تراجع (Z)">↩️</button>
          <button type="button" data-card-id="${escapeAttr(item.id)}" onclick="toggleSuspendFromBtn(this)" class="px-2.5 py-1.5 rounded-xl bg-slate-200 dark:bg-[#1c2840]" title="تعليق البطاقة">⏸️</button>
        </div>
      </div>

      <div class="p-6 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] flex flex-col items-center justify-center text-center gap-3">
        <div class="w-full flex flex-col items-center justify-center gap-3 min-h-[140px]">
          <div class="flex items-center justify-center gap-1.5 flex-wrap">
            <span class="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-[#1c2840] text-slate-500">${SECTION_META[sec]?.label || sec}</span>
            ${kindLabel ? `<span class="text-[11px] font-extrabold px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/25">${escapeHtml(kindLabel)}</span>` : ''}
          </div>
          <div class="en-text text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">${escapeHtml(item.en)}</div>
        </div>
        <button type="button" data-tts-id="${escapeAttr(item.id)}" data-tts-text="${escapeAttr(item.en)}" onclick="speakFromBtn(this)" class="px-5 py-2.5 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 text-xs font-extrabold">🔊 استماع</button>
        <div class="w-full">
        ${reviewFlipped ? `
          <div class="w-full pt-4 mt-2 border-t border-slate-200 dark:border-[#24324a] space-y-1.5">
            <div class="text-lg font-extrabold text-teal-600 dark:text-teal-400">${escapeHtml(item.msa)}</div>
            ${item.iraqi ? `<div class="text-sm text-slate-600 dark:text-slate-300 font-semibold">${escapeHtml(item.iraqi)}</div>` : ''}
            ${item.note ? `<div class="text-xs text-slate-400 pt-1">💡 ${escapeHtml(item.note)}</div>` : ''}
          </div>
        ` : `<button type="button" onclick="reviewFlipped=true; render()" class="mt-2 px-5 py-2.5 rounded-xl bg-indigo-500 text-white text-xs font-extrabold">إظهار الإجابة</button>`}
        </div>
      </div>

      ${reviewFlipped ? `
        <div class="grid grid-cols-4 gap-2 text-xs font-extrabold">
          <button type="button" data-card-id="${escapeAttr(item.id)}" onclick="applySm2FromBtn(this,1)" class="p-3 rounded-xl bg-rose-500/15 text-rose-500 border border-rose-500/30">أعد (1)<div class="text-[10px] font-semibold mt-0.5">${previewNextInterval(p,1)}</div></button>
          <button type="button" data-card-id="${escapeAttr(item.id)}" onclick="applySm2FromBtn(this,2)" class="p-3 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">صعب (2)<div class="text-[10px] font-semibold mt-0.5">${previewNextInterval(p,2)}</div></button>
          <button type="button" data-card-id="${escapeAttr(item.id)}" onclick="applySm2FromBtn(this,3)" class="p-3 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 border border-teal-500/30">جيد (3)<div class="text-[10px] font-semibold mt-0.5">${previewNextInterval(p,3)}</div></button>
          <button type="button" data-card-id="${escapeAttr(item.id)}" onclick="applySm2FromBtn(this,4)" class="p-3 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">سهل (4)<div class="text-[10px] font-semibold mt-0.5">${previewNextInterval(p,4)}</div></button>
        </div>
      ` : `<button onclick="reviewFlipped=true; render()" class="w-full py-3.5 rounded-2xl bg-teal-500 text-slate-950 font-extrabold text-sm">إظهار الإجابة</button>`}
    </div>
  `;
}

