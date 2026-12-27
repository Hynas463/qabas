/*************************************************************************
 * QABAS SETTINGS & LEARNING SYSTEM UI (v53)
 * Standalone Vanilla JS module extracted from js/app.js:
 * - Settings header, sub-page navigation & row renderer
 * - Learning presets, CEFR filter & dialogue/learning toggles
 * - renderLearningSettingsSubPage() & renderSettings()
 *************************************************************************/

function getSettingsHeaderTitle() {
  if (settingsSubPage === 'learning') return 'نظام التعلّم';
  if (settingsSubPage === 'updates') return 'حول التطبيق';
  if (settingsSubPage === 'backup') return 'الأرشيف';
  if (settingsSubPage === 'share') return 'الأرشيف';
  if (settingsSubPage === 'audio') return 'الصوت';
  if (settingsSubPage === 'appearance') return 'المظهر';
  if (settingsSubPage === 'about') return 'حول التطبيق';
  return 'الإعدادات';
}

function openSettingsSubPage(sub) {
  openedSubPageFromDrawer = false;
  settingsSubPage = sub;
  pushNavState();
  if (sub === 'audio') {
    checkStorageStatus(false);
    if (typeof canAutoProbeLocalServer === 'function' && canAutoProbeLocalServer()) {
      checkLocalTts(false, { userInitiated: true });
    }
  }
  if (sub === 'about' && typeof isDevOptionsUnlocked === 'function' && isDevOptionsUnlocked()) {
    if (typeof canAutoProbeLocalServer === 'function' && canAutoProbeLocalServer()) {
      checkLocalTts(false, { userInitiated: true });
    }
  }
  if (sub === 'updates' && !updatesState.checking && !updatesState.lastCheckedAt) {
    checkUpdatesAndPacks(true);
  }
  render();
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function openSettingsRoute(view) {
  returnToSettings = true;
  navigate(view);
}

function renderSettingsRow(id, icon, title, badgeText, onclickCode, badgeTone = 'neutral', subtitle = '') {
  const toneCls = badgeTone === 'accent'
    ? 'bg-teal-500/15 text-teal-600 dark:text-teal-400 border border-teal-500/30'
    : badgeTone === 'warn'
      ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30'
      : 'bg-slate-100 dark:bg-[#1c2840] text-slate-500 dark:text-[#94a3b8]';
  return `
    <button type="button" id="${escapeAttr(id)}" onclick="${onclickCode}" class="w-full p-3.5 sm:p-4 flex items-center justify-between gap-3 text-right hover:bg-slate-50 dark:hover:bg-[#182338] active:bg-slate-100 dark:active:bg-[#1c2840] transition">
      <div class="flex items-center gap-3 min-w-0">
        <div class="w-10 h-10 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-lg flex items-center justify-center shrink-0">${icon}</div>
        <div class="min-w-0">
          <div class="font-extrabold text-sm text-slate-900 dark:text-white truncate">${escapeHtml(title)}</div>
          ${subtitle ? `<div class="text-[11px] font-medium text-slate-500 dark:text-[#94a3b8] truncate mt-0.5">${escapeHtml(subtitle)}</div>` : ''}
        </div>
      </div>
      <div class="flex items-center gap-2 shrink-0">
        ${badgeText ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold ${toneCls}">${escapeHtml(badgeText)}</span>` : ''}
        <span class="text-slate-400 dark:text-slate-500 font-extrabold text-base leading-none">&lt;</span>
      </div>
    </button>
  `;
}

function toggleShowPronAr() {
  settings.showPronAr = settings.showPronAr === false;
  persistSettings();
  render();
  showToast(settings.showPronAr ? 'تم إظهار النطق المعرّب في بطاقات الدراسة ✓' : 'تم إخفاء النطق المعرّب');
}

function toggleShowIraqi() {
  settings.showIraqi = settings.showIraqi === false;
  persistSettings();
  render();
  showToast(settings.showIraqi ? 'تم إظهار اللهجة العراقية في بطاقات الدراسة والمراجعة ✓' : 'تم إخفاء اللهجة العراقية');
}

function toggleSfxEnabled() {
  settings.sfxEnabled = settings.sfxEnabled === false;
  persistSettings();
  if (settings.sfxEnabled && window.QabasSfx) window.QabasSfx.tap();
  render();
  showToast(settings.sfxEnabled ? 'تم تفعيل المؤثرات الصوتية للواجهة ✓' : 'تم إيقاف المؤثرات الصوتية');
  if (typeof scheduleCefrCloudSync === 'function') scheduleCefrCloudSync();
}

function isDialogueAutoAdvanceEnabled() {
  return !!(typeof settings !== 'undefined' && settings && settings.dialogueAutoAdvance);
}

function isDialogueHandsFreeEnabled() {
  return !!(typeof settings !== 'undefined' && settings && settings.dialogueHandsFree);
}

function toggleRoleplayAutoAdvance() {
  const nextOn = !isDialogueAutoAdvanceEnabled();
  settings.dialogueAutoAdvance = nextOn;
  try {
    const k = (typeof LS_KEYS !== 'undefined' && LS_KEYS.roleplayAutoAdvance) || 'qabas_roleplay_auto_advance_v1';
    localStorage.setItem(k, nextOn ? '1' : '0');
  } catch {}
  persistSettings();
  if (!nextOn) cancelRoleplayTimers();
  render();
  showToast(nextOn ? 'تم تفعيل الانتقال التلقائي عند 80% فأعلى ⚡' : 'تم إيقاف الانتقال التلقائي');
}

function toggleRoleplayHandsFree() {
  const nextOn = !isDialogueHandsFreeEnabled();
  const speechOk = typeof isSpeechSupported === 'function' && isSpeechSupported();
  settings.dialogueHandsFree = nextOn;
  try {
    const k = (typeof LS_KEYS !== 'undefined' && LS_KEYS.roleplayHandsFree) || 'qabas_roleplay_hands_free_v1';
    localStorage.setItem(k, nextOn ? '1' : '0');
  } catch {}
  persistSettings();
  if (!nextOn) {
    cancelRoleplayTimers();
  } else if (
    speechOk &&
    dialogueSeqState.waitingForRoleplay &&
    dialogueSeqState.dlgId &&
    dialogueSeqState.lineIdx >= 0 &&
    !speechEvalState.listening &&
    !speechEvalState.recording
  ) {
    scheduleHandsFreeListen(dialogueSeqState.dlgId, dialogueSeqState.lineIdx, 350);
  }
  render();
  if (nextOn && !speechOk) {
    showToast('تم حفظ «بدون لمس» 🎙️ (يتطلّب متصفحاً يدعم التعرّف الصوتي عند التشغيل)');
  } else {
    showToast(nextOn ? 'تم تفعيل وضع «بدون لمس» 🎙️' : 'تم إيقاف وضع «بدون لمس»');
  }
}

function getDialogueHintMode() {
  return typeof normalizeHintMode === 'function' ? normalizeHintMode(settings.dialogueHintMode) : 'full';
}

function setDialogueHintMode(mode) {
  settings.dialogueHintMode = typeof normalizeHintMode === 'function' ? normalizeHintMode(mode) : 'full';
  revealedDialogueHintLines.clear();
  persistSettings();
  render();
}

const LEARNING_PRESETS = [
  { key: 'relaxed', label: 'مريح', dailyGoal: 5, dailyReviewCap: 20, fsrsRetention: 0.85 },
  { key: 'balanced', label: 'متوازن', dailyGoal: 10, dailyReviewCap: 40, fsrsRetention: 0.90 },
  { key: 'intensive', label: 'مكثّف', dailyGoal: 20, dailyReviewCap: 60, fsrsRetention: 0.92 }
];

function getActiveLearningPresetKey() {
  const goal = Number(settings.dailyGoal) || 10;
  const cap = Number(settings.dailyReviewCap) || 40;
  const ret = typeof getFsrsRetention === 'function' ? getFsrsRetention() : (Number(settings.fsrsRetention) || 0.90);
  const found = LEARNING_PRESETS.find(p =>
    p.dailyGoal === goal &&
    p.dailyReviewCap === cap &&
    Math.abs(p.fsrsRetention - ret) < 0.005
  );
  return found ? found.key : null;
}

function applyLearningPreset(key) {
  const preset = LEARNING_PRESETS.find(p => p.key === key);
  if (!preset) return;
  settings.dailyGoal = preset.dailyGoal;
  settings.dailyReviewCap = preset.dailyReviewCap;
  settings.fsrsRetention = preset.fsrsRetention;
  persistSettings();
  render();
  showToast(`تم تطبيق وضع «${preset.label}» ✓`);
}

let _cefrSyncTimer = null;

function scheduleCefrCloudSync() {
  clearTimeout(_cefrSyncTimer);
  _cefrSyncTimer = setTimeout(() => {
    if (
      navigator.onLine &&
      typeof isSupabaseSignedIn === 'function' &&
      isSupabaseSignedIn() &&
      typeof runSupabaseCloudSync === 'function'
    ) {
      runSupabaseCloudSync({ silent: true });
    }
  }, 800);
}

function toggleCefrLevelFilter(level) {
  const code = String(level || '').trim().toUpperCase();
  if (code === 'ALL') {
    settings.cefrLevels = [];
  } else if (typeof CEFR_LEVELS !== 'undefined' && CEFR_LEVELS.includes(code)) {
    const cur = getActiveCefrLevels();
    const next = cur.includes(code)
      ? cur.filter(x => x !== code)
      : cur.concat(code);
    settings.cefrLevels = normalizeCefrLevels(next);
  } else {
    return;
  }
  persistSettings();
  cachedShuffleKey = '';
  studyRenderLimit = PAGE_SIZE;
  if (typeof updateDrawerNewCardsBadge === 'function') updateDrawerNewCardsBadge();
  render();
  scheduleCefrCloudSync();
}

function clearCefrLevelFilter() {
  if (!isCefrFilterActive()) return;
  settings.cefrLevels = [];
  persistSettings();
  cachedShuffleKey = '';
  studyRenderLimit = PAGE_SIZE;
  if (typeof updateDrawerNewCardsBadge === 'function') updateDrawerNewCardsBadge();
  render();
  scheduleCefrCloudSync();
  showToast('تم إظهار جميع المستويات (الكل) ✓');
}

function renderLearningSettingsSubPage() {
  const activePreset = getActiveLearningPresetKey();
  const activeCefr = typeof getActiveCefrLevels === 'function' ? getActiveCefrLevels() : [];
  const cefrAllSelected = activeCefr.length === 0;
  const cefrLabel = typeof getCefrFilterLabel === 'function' ? getCefrFilterLabel(activeCefr) : 'الكل';
  const retVal = typeof getFsrsRetention === 'function' ? getFsrsRetention() : (Number(settings.fsrsRetention) || 0.90);
  const goalVal = Number(settings.dailyGoal) || 10;
  const capVal = Number(settings.dailyReviewCap) || 40;
  const grammarOn = typeof isGrammarInReviewEnabled === 'function' ? isGrammarInReviewEnabled() : !!settings.includeGrammarInReview;
  const interleaveOn = typeof isSmartInterleavingEnabled === 'function' ? isSmartInterleavingEnabled() : !!settings.smartInterleaving;
  const audioFirstOn = typeof isAudioFirstReview === 'function' ? isAudioFirstReview() : !!settings.audioFirstReview;
  const clozeOn = typeof isContextualClozeEnabled === 'function' ? isContextualClozeEnabled() : (settings.contextualCloze !== false);
  const leechesOn = typeof isLeechesClinicEnabled === 'function' ? isLeechesClinicEnabled() : (settings.leechesClinic !== false);
  const pronOn = settings.showPronAr !== false;
  const iraqiOn = settings.showIraqi !== false;
  const punctOn = !!settings.dictationIgnorePunctuation;
  const dlgHint = typeof getDialogueHintMode === 'function' ? getDialogueHintMode() : (settings.dialogueHintMode || 'full');
  const dlgAutoAdvOn = typeof isDialogueAutoAdvanceEnabled === 'function' ? isDialogueAutoAdvanceEnabled() : !!settings.dialogueAutoAdvance;
  const dlgHandsFreeOn = typeof isDialogueHandsFreeEnabled === 'function' ? isDialogueHandsFreeEnabled() : !!settings.dialogueHandsFree;

  return `
    <div id="settingsLearningPage" class="space-y-4 animate-fade">
      <!-- مستويات اللغة (CEFR) — منفصل تماماً عن القوالب -->
      <section id="cefrFilterSettingsSection" class="qabas-learning-group p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-3 text-xs font-bold">
        <div class="flex items-center justify-between gap-2">
          <div class="qabas-learning-group-title">🎯 مستويات اللغة (CEFR)</div>
          <span id="cefrActiveSummaryBadge" dir="ltr" class="en-text px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-teal-500/15 text-teal-600 dark:text-teal-400">${escapeHtml(cefrLabel)}</span>
        </div>
        <div id="cefrFilterButtons" class="grid grid-cols-6 gap-1.5" role="group" aria-label="مستويات اللغة CEFR">
          <button type="button" data-cefr="ALL" onclick="toggleCefrLevelFilter('ALL')" aria-pressed="${cefrAllSelected ? 'true' : 'false'}" class="min-h-[36px] py-2 px-1 rounded-xl text-[11px] font-extrabold active:scale-95 transition ${cefrAllSelected ? 'bg-teal-500 text-slate-950' : 'bg-slate-100 dark:bg-[#1c2840] text-slate-700 dark:text-slate-200'}">الكل</button>
          ${(typeof CEFR_LEVELS !== 'undefined' ? CEFR_LEVELS : ['A1', 'A2', 'B1', 'B2', 'C1']).map(lv => {
            const isAct = activeCefr.includes(lv);
            return `<button type="button" data-cefr="${lv}" onclick="toggleCefrLevelFilter('${lv}')" aria-pressed="${isAct ? 'true' : 'false'}" dir="ltr" class="en-text min-h-[36px] py-2 px-1 rounded-xl text-[11px] font-extrabold active:scale-95 transition ${isAct ? 'bg-teal-500 text-slate-950' : 'bg-slate-100 dark:bg-[#1c2840] text-slate-700 dark:text-slate-200'}">${lv}</button>`;
          }).join('')}
        </div>
        <div class="qabas-setting-micro">يخصّ هذا الفلتر البطاقات الجديدة والمحتوى الافتراضي فقط، ولا يوقف مراجعة البطاقات المستحقة في التكرار الذكي.</div>
      </section>

      <!-- المجموعة 1 — الجرعة والجدولة اليومية -->
      <section class="qabas-learning-group p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-4 text-xs font-bold">
        <div class="qabas-learning-group-title">📅 الجرعة والجدولة اليومية</div>

        <!-- أوضاع جاهزة (Presets) -->
        <div class="space-y-2">
          <div class="flex items-center justify-between gap-2">
            <span>أوضاع جاهزة</span>
            <span class="text-[10px] font-bold text-slate-400">${activePreset ? 'وضع جاهز مفعّل' : 'إعداد مخصّص'}</span>
          </div>
          <div class="qabas-preset-grid">
            ${LEARNING_PRESETS.map(p => {
              const isAct = activePreset === p.key;
              return `
                <button type="button" data-preset="${p.key}" onclick="applyLearningPreset('${p.key}')" aria-pressed="${isAct ? 'true' : 'false'}" class="qabas-preset-btn ${isAct ? 'is-active' : ''}">
                  <span class="font-extrabold text-xs">${p.label}</span>
                  <span dir="ltr" class="en-text text-[10px] opacity-80">${p.dailyGoal} / ${p.dailyReviewCap} · ${Math.round(p.fsrsRetention * 100)}%</span>
                </button>
              `;
            }).join('')}
          </div>
        </div>

        <!-- كثافة الاسترجاع (fsrsRetention) -->
        <div class="qabas-setting-row space-y-2">
          <div class="flex items-center justify-between gap-2">
            <span>كثافة الاسترجاع</span>
            <span dir="ltr" class="en-text text-[11px] font-extrabold text-teal-500">${Math.round(retVal * 100)}%</span>
          </div>
          <div class="qabas-setting-micro">يحدّد مدى تكرار البطاقات؛ النسبة الأعلى تعني مراجعة أكثر وثباتاً أقوى.</div>
          <div class="grid grid-cols-4 gap-1.5">
            ${[0.85, 0.90, 0.92, 0.95].map(v => {
              const active = Math.abs(retVal - v) < 0.005;
              return `<button type="button" onclick="setFsrsRetention(${v})" aria-pressed="${active ? 'true' : 'false'}" dir="ltr" class="en-text min-h-[36px] py-2 px-2 rounded-xl text-[11px] font-extrabold active:scale-95 transition ${active ? 'bg-teal-500 text-slate-950' : 'bg-slate-100 dark:bg-[#1c2840] text-slate-700 dark:text-slate-200'}">${Math.round(v * 100)}%</button>`;
            }).join('')}
          </div>
        </div>

        <!-- الهدف اليومي (dailyGoal) -->
        <div class="qabas-setting-row space-y-2">
          <div class="flex items-center justify-between gap-2">
            <span>الهدف اليومي</span>
            <span dir="ltr" class="en-text text-[11px] font-extrabold text-teal-500">${goalVal}</span>
          </div>
          <div class="qabas-setting-micro">عدد البطاقات التي تطمح لمراجعتها يومياً.</div>
          <div class="flex gap-1.5 flex-wrap">
            ${[5, 10, 20, 30, 50].map(g => {
              const active = goalVal === g;
              return `<button type="button" onclick="setDailyGoal(${g})" aria-pressed="${active ? 'true' : 'false'}" dir="ltr" class="en-text flex-1 min-w-[44px] min-h-[36px] py-2 px-2 rounded-xl text-[11px] font-extrabold active:scale-95 transition ${active ? 'bg-teal-500 text-slate-950' : 'bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300'}">${g}</button>`;
            }).join('')}
          </div>
        </div>

        <!-- الحد الأقصى للمراجعة اليومية (dailyReviewCap) -->
        <div class="qabas-setting-row space-y-2">
          <div class="flex items-center justify-between gap-2">
            <span>الحد الأقصى للمراجعة اليومية</span>
            <span dir="ltr" class="en-text text-[11px] font-extrabold text-teal-500">${capVal}</span>
          </div>
          <div class="qabas-setting-micro">سقف بطاقات الجلسة الواحدة لمنع التراكم والإرهاق.</div>
          <div class="flex gap-1.5 flex-wrap">
            ${[20, 40, 60, 100].map(c => {
              const active = capVal === c;
              return `<button type="button" onclick="setDailyReviewCap(${c})" aria-pressed="${active ? 'true' : 'false'}" dir="ltr" class="en-text flex-1 min-w-[52px] min-h-[36px] py-2 px-2 rounded-xl text-[11px] font-extrabold active:scale-95 transition ${active ? 'bg-teal-500 text-slate-950' : 'bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300'}">${c}</button>`;
            }).join('')}
          </div>
        </div>

        <!-- إدراج القواعد في المراجعة (includeGrammarInReview) -->
        <div class="qabas-setting-row flex items-center justify-between gap-3">
          <div class="space-y-0.5 min-w-0">
            <div>إدراج القواعد في المراجعة</div>
            <div class="qabas-setting-micro">يضيف دروس القواعد المستحقة مع بطاقاتك اليومية تلقائياً.</div>
          </div>
          <button type="button" id="btnLearnToggleGrammar" onclick="toggleIncludeGrammarInReview()" aria-pressed="${grammarOn ? 'true' : 'false'}" class="min-h-[36px] px-3.5 py-2 rounded-xl text-xs font-extrabold shrink-0 active:scale-95 transition ${grammarOn ? 'bg-teal-500 text-slate-950' : 'bg-slate-200 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300'}">${grammarOn ? 'مفعّل ✓' : 'مطفأ'}</button>
        </div>

        <!-- المزج الذكي (smartInterleaving) -->
        <div class="qabas-setting-row flex items-center justify-between gap-3">
          <div class="space-y-0.5 min-w-0">
            <div>المزج الذكي</div>
            <div class="qabas-setting-micro">يخلط الأقسام والفئات داخل الجلسة لمنع تكرار بطاقات متشابهة متتالية.</div>
          </div>
          <button type="button" id="btnLearnToggleInterleaving" onclick="toggleSmartInterleaving()" aria-pressed="${interleaveOn ? 'true' : 'false'}" class="min-h-[36px] px-3.5 py-2 rounded-xl text-xs font-extrabold shrink-0 active:scale-95 transition ${interleaveOn ? 'bg-teal-500 text-slate-950' : 'bg-slate-200 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300'}">${interleaveOn ? 'مفعّل ✓' : 'مطفأ'}</button>
        </div>
      </section>

      <!-- المجموعة 2 — أسلوب التذكّر والمراجعة -->
      <section class="qabas-learning-group p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-4 text-xs font-bold">
        <div class="qabas-learning-group-title">🧠 أسلوب التذكّر والمراجعة</div>

        <!-- الاستماع أولاً (audioFirstReview) -->
        <div class="qabas-setting-row flex items-center justify-between gap-3">
          <div class="space-y-0.5 min-w-0">
            <div>الاستماع أولاً</div>
            <div class="qabas-setting-micro">يخفي النص الإنجليزي قبل الكشف لتعتمد على أذنك أولاً (يعمل في اتجاه <span dir="ltr" class="en-text">EN → AR</span> فقط).</div>
          </div>
          <button type="button" id="btnLearnToggleAudioFirst" onclick="toggleAudioFirstReview()" aria-pressed="${audioFirstOn ? 'true' : 'false'}" class="min-h-[36px] px-3.5 py-2 rounded-xl text-xs font-extrabold shrink-0 active:scale-95 transition ${audioFirstOn ? 'bg-teal-500 text-slate-950' : 'bg-slate-200 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300'}">${audioFirstOn ? 'مفعّل ✓' : 'مطفأ'}</button>
        </div>

        <!-- الكلمات داخل جمل (contextualCloze) -->
        <div class="qabas-setting-row space-y-2">
          <div class="flex items-center justify-between gap-3">
            <div class="space-y-0.5 min-w-0">
              <div>الكلمات داخل جمل</div>
              <div class="qabas-setting-micro">يعرض الكلمة داخل جملة من أرشيفك مع فراغ لتثبيت معناها بالسياق.</div>
            </div>
            <button type="button" id="btnLearnToggleCloze" onclick="toggleContextualCloze()" aria-pressed="${clozeOn ? 'true' : 'false'}" class="min-h-[36px] px-3.5 py-2 rounded-xl text-xs font-extrabold shrink-0 active:scale-95 transition ${clozeOn ? 'bg-teal-500 text-slate-950' : 'bg-slate-200 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300'}">${clozeOn ? 'مفعّل ✓' : 'مطفأ'}</button>
          </div>
          ${audioFirstOn ? `<div class="qabas-setting-note">ملاحظة: عند تفعيل الاستماع أولاً، يُخفى نص الجملة أيضاً حتى تكشف الإجابة.</div>` : ''}
        </div>

        <!-- عيادة البطاقات الصعبة (leechesClinic) -->
        <div class="qabas-setting-row flex items-center justify-between gap-3">
          <div class="space-y-0.5 min-w-0">
            <div>عيادة البطاقات الصعبة</div>
            <div class="qabas-setting-micro">تفتح مساعداً للبطاقات التي تنساها كثيراً لتسجيل رابط ذهني أو مقارنتها ببطاقة مشابهة.</div>
          </div>
          <button type="button" id="btnLearnToggleLeeches" onclick="toggleLeechesClinic()" aria-pressed="${leechesOn ? 'true' : 'false'}" class="min-h-[36px] px-3.5 py-2 rounded-xl text-xs font-extrabold shrink-0 active:scale-95 transition ${leechesOn ? 'bg-teal-500 text-slate-950' : 'bg-slate-200 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300'}">${leechesOn ? 'مفعّل ✓' : 'مطفأ'}</button>
        </div>
      </section>

      <!-- المجموعة 3 — النطق والإملاء والمحادثات -->
      <section class="qabas-learning-group p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-4 text-xs font-bold">
        <div class="qabas-learning-group-title">💬 النطق والإملاء والمحادثات</div>

        <!-- إظهار النطق المعرّب (showPronAr) -->
        <div class="qabas-setting-row flex items-center justify-between gap-3">
          <div class="space-y-0.5 min-w-0">
            <div>إظهار النطق المعرّب</div>
            <div class="qabas-setting-micro">يعرض تقريباً عربياً لنطق الكلمات والجمل لمساعدة المبتدئين.</div>
          </div>
          <button type="button" id="btnToggleShowPronAr" onclick="toggleShowPronAr()" aria-pressed="${pronOn ? 'true' : 'false'}" class="min-h-[36px] px-3.5 py-2 rounded-xl text-xs font-extrabold shrink-0 active:scale-95 transition ${pronOn ? 'bg-teal-500 text-slate-950' : 'bg-slate-200 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300'}">${pronOn ? 'مفعّل ✓' : 'مخفي'}</button>
        </div>

        <!-- إظهار اللهجة العراقية (showIraqi) -->
        <div class="qabas-setting-row flex items-center justify-between gap-3">
          <div class="space-y-0.5 min-w-0">
            <div>إظهار اللهجة العراقية (العامية)</div>
            <div class="qabas-setting-micro">يعرض الترجمة باللهجة العراقية بجانب الفصحى في بطاقات الدراسة والمراجعة.</div>
          </div>
          <button type="button" id="btnToggleShowIraqi" onclick="toggleShowIraqi()" aria-pressed="${iraqiOn ? 'true' : 'false'}" class="min-h-[36px] px-3.5 py-2 rounded-xl text-xs font-extrabold shrink-0 active:scale-95 transition ${iraqiOn ? 'bg-teal-500 text-slate-950' : 'bg-slate-200 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300'}">${iraqiOn ? 'مفعّل ✓' : 'مخفي'}</button>
        </div>

        <!-- تجاهل علامات الترقيم في الإملاء (dictationIgnorePunctuation) -->
        <div class="qabas-setting-row flex items-center justify-between gap-3">
          <div class="space-y-0.5 min-w-0">
            <div>تجاهل علامات الترقيم في الإملاء</div>
            <div class="qabas-setting-micro">يقبل إجابتك في الإملاء حتى لو نسيت النقطة أو الفاصلة.</div>
          </div>
          <button type="button" id="btnToggleDictationPunct" onclick="toggleDictationPunctuation()" aria-pressed="${punctOn ? 'true' : 'false'}" class="min-h-[36px] px-3.5 py-2 rounded-xl text-xs font-extrabold shrink-0 active:scale-95 transition ${punctOn ? 'bg-teal-500 text-slate-950' : 'bg-slate-200 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300'}">${punctOn ? 'مفعّل ✓' : 'صارم'}</button>
        </div>

        <!-- تلميح المحادثات الافتراضي (dialogueHintMode) -->
        <div class="qabas-setting-row space-y-2">
          <div>تلميح المحادثات الافتراضي</div>
          <div class="qabas-setting-micro">يتحكّم بمستوى إخفاء سطور المحادثة للتدرّب على التذكّر.</div>
          <div class="grid grid-cols-3 gap-1.5">
            <button type="button" onclick="setDialogueHintMode('full')" aria-pressed="${dlgHint === 'full' ? 'true' : 'false'}" class="min-h-[36px] py-2 px-2 rounded-xl text-[11px] font-extrabold active:scale-95 transition ${dlgHint === 'full' ? 'bg-teal-500 text-slate-950' : 'bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300'}">كامل</button>
            <button type="button" onclick="setDialogueHintMode('first_word')" aria-pressed="${dlgHint === 'first_word' ? 'true' : 'false'}" class="min-h-[36px] py-2 px-2 rounded-xl text-[11px] font-extrabold active:scale-95 transition ${dlgHint === 'first_word' ? 'bg-teal-500 text-slate-950' : 'bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300'}">الكلمة الأولى</button>
            <button type="button" onclick="setDialogueHintMode('hidden')" aria-pressed="${dlgHint === 'hidden' ? 'true' : 'false'}" class="min-h-[36px] py-2 px-2 rounded-xl text-[11px] font-extrabold active:scale-95 transition ${dlgHint === 'hidden' ? 'bg-teal-500 text-slate-950' : 'bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300'}">مخفي</button>
          </div>
        </div>

        <!-- انتقال تلقائي في تمثيل الدور (dialogueAutoAdvance) -->
        <div class="qabas-setting-row flex items-center justify-between gap-3">
          <div class="space-y-0.5 min-w-0">
            <div>⚡ انتقال تلقائي في تمثيل الدور</div>
            <div class="qabas-setting-micro">ينتقل تلقائياً للسطر التالي عند تحقيق <span dir="ltr" class="en-text">80%</span> فأعلى في تقييم النطق.</div>
          </div>
          <button type="button" id="btnToggleDialogueAutoAdvance" onclick="toggleRoleplayAutoAdvance()" aria-pressed="${dlgAutoAdvOn ? 'true' : 'false'}" class="min-h-[36px] px-3.5 py-2 rounded-xl text-xs font-extrabold shrink-0 active:scale-95 transition ${dlgAutoAdvOn ? 'bg-teal-500 text-slate-950' : 'bg-slate-200 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300'}">${dlgAutoAdvOn ? 'مفعّل ✓' : 'مطفأ'}</button>
        </div>

        <!-- بدون لمس في تمثيل الدور (dialogueHandsFree) -->
        <div class="qabas-setting-row flex items-center justify-between gap-3">
          <div class="space-y-0.5 min-w-0">
            <div>🎙️ بدون لمس في تمثيل الدور</div>
            <div class="qabas-setting-micro">يبدأ الاستماع تلقائياً عند دورك مع مؤقّت صمت داخلي (يتطلّب دعم التعرّف الصوتي).</div>
          </div>
          <button type="button" id="btnToggleDialogueHandsFree" onclick="toggleRoleplayHandsFree()" aria-pressed="${dlgHandsFreeOn ? 'true' : 'false'}" class="min-h-[36px] px-3.5 py-2 rounded-xl text-xs font-extrabold shrink-0 active:scale-95 transition ${dlgHandsFreeOn ? 'bg-teal-500 text-slate-950' : 'bg-slate-200 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300'}">${dlgHandsFreeOn ? 'مفعّل ✓' : 'مطفأ'}</button>
        </div>
      </section>
    </div>
  `;
}

function renderSettings() {
  const totalItems = Object.values(items).reduce((s, a) => s + (a?.length || 0), 0);
  const dueNow = getDueItems('all').length;
  const audioBytes = audioList.reduce((s, a) => s + (a.size || 0), 0);

  // Sub-pages when a phone-style settings row is tapped
  if (settingsSubPage === 'learning') {
    return renderLearningSettingsSubPage();
  }

  if (settingsSubPage === 'updates') {
    return renderUpdatesSettingsSubPage();
  }

  if (settingsSubPage === 'share' || settingsSubPage === 'backup') {
    return `
      <div class="space-y-4 animate-fade">
        ${renderContentPackSettingsCard()}
        ${renderCreateCustomJsonGuideCard()}

        <div class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-2.5">
          <div class="font-extrabold text-sm">🗂️ إدارة الأرشيف الكاملة</div>
          <div class="text-xs text-slate-500 dark:text-[#94a3b8]">إضافة وتعديل وحذف العناصر والتصنيفات، واستيراد CSV/TXT، وتوليد صوتيات البطاقات.</div>
          <button type="button" onclick="openSettingsRoute('archive')" class="w-full py-2.5 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-xs font-extrabold">فتح شاشة الأرشيف والاستيراد &lt;</button>
        </div>
      </div>
    `;
  }

  if (settingsSubPage === 'audio') {
    const rateSteps = (typeof SPEECH_RATE_STEPS !== 'undefined' && Array.isArray(SPEECH_RATE_STEPS)) ? SPEECH_RATE_STEPS : [0.5, 0.6, 0.75, 1, 1.25];
    return `
      <div class="space-y-4 animate-fade">
        <div class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] flex items-center justify-between gap-2 text-xs font-bold">
          <span>اللهجة</span>
          <div class="flex gap-1.5">
            <button type="button" onclick="setAppDialect('en-US')" aria-pressed="${settings.dialect==='en-US'?'true':'false'}" class="min-h-[36px] px-3 py-1.5 rounded-xl active:scale-95 transition ${settings.dialect==='en-US'?'bg-teal-500 text-slate-950':'bg-slate-100 dark:bg-[#1c2840]'}">أمريكية <span dir="ltr" class="en-text">(US)</span></button>
            <button type="button" onclick="setAppDialect('en-GB')" aria-pressed="${settings.dialect==='en-GB'?'true':'false'}" class="min-h-[36px] px-3 py-1.5 rounded-xl active:scale-95 transition ${settings.dialect==='en-GB'?'bg-teal-500 text-slate-950':'bg-slate-100 dark:bg-[#1c2840]'}">بريطانية <span dir="ltr" class="en-text">(UK)</span></button>
          </div>
        </div>

        <div class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] flex items-center justify-between gap-2 flex-wrap text-xs font-bold">
          <span>سرعة النطق</span>
          <div class="flex gap-1.5 flex-wrap">
            ${rateSteps.map(r => `
              <button type="button" onclick="setSpeechRate(${r})" aria-pressed="${speechRate===r?'true':'false'}" dir="ltr" class="en-text min-h-[36px] min-w-[42px] px-2.5 py-1.5 rounded-xl active:scale-95 transition ${speechRate===r?'bg-teal-500 text-slate-950':'bg-slate-100 dark:bg-[#1c2840]'}">${r === 0.6 ? '🐢 ' : ''}${r}x</button>
            `).join('')}
          </div>
        </div>

        <div class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-3 text-xs font-bold">
          <div class="flex items-center justify-between gap-2">
            <div class="font-extrabold text-sm">🔈 أصوات الجهاز</div>
            <span class="en-text text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-600 dark:text-teal-400">${escapeHtml(settings.dialect === 'en-GB' ? 'en-GB' : 'en-US')}</span>
          </div>
          <div id="voicePanel" class="space-y-3">${renderVoicePanelInner()}</div>
        </div>
      </div>
    `;
  }

  if (settingsSubPage === 'appearance') {
    const activeColorTheme = (typeof normalizeColorTheme === 'function') ? normalizeColorTheme(settings.colorTheme) : 'default';
    const themePresets = [
      { key: 'default', label: 'قبس الافتراضي', desc: 'الكحلي والفيروزي القياسي', swatches: ['#0b1220', '#131c2e', '#14b8a6'] },
      { key: 'sepia', label: 'ورقي دافئ', desc: 'مريح للقراءة الطويلة', swatches: ['#f6f0e4', '#fdfaf3', '#b45309'] },
      { key: 'emerald', label: 'واحة زمردي', desc: 'أخضر هادئ ومريح للعين', swatches: ['#071915', '#0d2620', '#10b981'] },
      { key: 'midnight', label: 'ليلي أزرق', desc: 'بديل داكن أنعم للقراءة', swatches: ['#0f172a', '#172236', '#38bdf8'] }
    ];
    return `
      <div class="space-y-4 animate-fade">
        <div class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-4 text-xs font-bold">
          <div class="font-extrabold text-sm">🎨 المظهر وحجم الخط</div>
          <div class="flex items-center justify-between">
            <span>وضع المظهر</span>
            <div class="flex gap-1.5">
              <button type="button" onclick="if(settings.theme==='light') toggleTheme(); else render();" aria-pressed="${settings.theme!=='light'?'true':'false'}" class="px-3.5 py-2 rounded-xl min-h-[40px] ${settings.theme!=='light'?'bg-teal-500 text-slate-950':'bg-slate-100 dark:bg-[#1c2840]'}">الداكن 🌙</button>
              <button type="button" onclick="if(settings.theme!=='light') toggleTheme(); else render();" aria-pressed="${settings.theme==='light'?'true':'false'}" class="px-3.5 py-2 rounded-xl min-h-[40px] ${settings.theme==='light'?'bg-teal-500 text-slate-950':'bg-slate-100 dark:bg-[#1c2840]'}">الفاتح ☀️</button>
            </div>
          </div>
          <div class="pt-3 border-t border-slate-100 dark:border-[#24324a] space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <span>الثيم اللوني للقراءة</span>
              <span class="text-[11px] font-semibold text-slate-500 dark:text-[#94a3b8]">4 ثيمات جاهزة</span>
            </div>
            <div class="qabas-theme-grid" role="group" aria-label="الثيم اللوني للقراءة">
              ${themePresets.map(t => {
                const active = activeColorTheme === t.key;
                return `
                  <button type="button" onclick="setColorTheme('${t.key}')" aria-pressed="${active ? 'true' : 'false'}" class="qabas-theme-card">
                    <div class="w-full flex items-center justify-between gap-2">
                      <span class="font-extrabold text-xs">${escapeHtml(t.label)}</span>
                      <span class="qabas-theme-swatches" aria-hidden="true">
                        ${t.swatches.map(c => `<span class="qabas-theme-swatch" style="background-color:${c}"></span>`).join('')}
                      </span>
                    </div>
                    <span class="text-[11px] font-medium text-slate-500 dark:text-[#94a3b8]">${escapeHtml(t.desc)}</span>
                  </button>
                `;
              }).join('')}
            </div>
          </div>
          <div class="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-[#24324a]">
            <span>حجم الخط الإنجليزي</span>
            <div class="flex gap-1.5">
              <button type="button" onclick="settings.fontSize='normal'; persistSettings(); render()" aria-pressed="${settings.fontSize==='normal'?'true':'false'}" class="px-3.5 py-2 rounded-xl min-h-[40px] ${settings.fontSize==='normal'?'bg-teal-500 text-slate-950':'bg-slate-100 dark:bg-[#1c2840]'}">عادي</button>
              <button type="button" onclick="settings.fontSize='large'; persistSettings(); render()" aria-pressed="${settings.fontSize==='large'?'true':'false'}" class="px-3.5 py-2 rounded-xl min-h-[40px] ${settings.fontSize==='large'?'bg-teal-500 text-slate-950':'bg-slate-100 dark:bg-[#1c2840]'}">كبير</button>
            </div>
          </div>
          <div class="flex items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-[#24324a]">
            <div class="min-w-0">
              <div>المؤثرات الصوتية</div>
              <div class="text-[11px] font-medium text-slate-500 dark:text-[#94a3b8] mt-0.5">نغمات خفيفة عند التقييم والإملاء وإكمال المراجعة</div>
            </div>
            <button type="button" id="btnToggleSfx" onclick="toggleSfxEnabled()" aria-pressed="${settings.sfxEnabled !== false ? 'true' : 'false'}" class="min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-extrabold shrink-0 active:scale-95 transition ${settings.sfxEnabled !== false ? 'bg-teal-500 text-slate-950' : 'bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300'}">${settings.sfxEnabled !== false ? 'مفعّل ✓' : 'مطفأ'}</button>
          </div>
        </div>
      </div>
    `;
  }

  if (settingsSubPage === 'about') {
    const devUnlocked = isDevOptionsUnlocked();
    let devSectionHtml = '';
    if (devUnlocked) {
      const effectiveTtsBadge = (typeof settings !== 'undefined' && String(settings.localTtsUrl || settings.ttsServerUrl || '').trim().replace(/\/+$/, '')) || '127.0.0.1:8765';
      const devTtsAccent = (typeof getDevTtsAccent === 'function') ? getDevTtsAccent() : settings.dialect;
      const devTtsAccentLabel = (typeof getDevTtsAccentLabel === 'function') ? getDevTtsAccentLabel(devTtsAccent) : devTtsAccent;
      const audioStats = (typeof countLocalDiskAudioForSelection === 'function')
        ? countLocalDiskAudioForSelection(devTtsAccent)
        : ((typeof countLocalDiskAudioForAccent === 'function')
          ? countLocalDiskAudioForAccent(settings.dialect)
          : { total: 0, cached: 0, missing: 0 });
      const isLocalConnected = localTts.ok === true;
      devSectionHtml = `
        <section id="developerOptionsSection" class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-teal-500/45 space-y-3.5">
          <div class="flex items-center justify-between gap-2 flex-wrap">
            <div class="flex items-center gap-2">
              <div class="font-extrabold text-sm text-teal-600 dark:text-teal-400">🛠️ خيارات المطور</div>
              <span id="ownerLocalAudioBadge" class="text-[10px] font-extrabold px-2 py-0.5 rounded-full shrink-0 ${isLocalConnected ? 'bg-teal-500/15 text-teal-600 dark:text-teal-400' : 'bg-slate-500/15 text-slate-400'}">${isLocalConnected ? '● متصل' : 'محلي فقط'}</span>
            </div>
            <button type="button" id="btnLockDevOptions" onclick="lockDevOptions()" class="px-3 py-1.5 rounded-xl bg-rose-500/10 text-rose-500 text-[11px] font-extrabold">إخفاء خيارات المطور</button>
          </div>

          <div id="publicArchivePublisherBox" class="p-3.5 rounded-xl bg-slate-50/70 dark:bg-[#0b1220] border border-teal-500/35 space-y-3">
            ${renderPublicArchivePublisherInner()}
          </div>

          <div class="p-3.5 rounded-xl bg-slate-50/70 dark:bg-[#0b1220] border border-teal-500/30 space-y-3">
            <div class="flex items-center justify-between gap-2">
              <div class="font-extrabold text-xs sm:text-sm">⚡ توليد الصوتيات عبر الخادم المحلي</div>
              <span id="devTtsAccentBadge" class="en-text text-[11px] font-bold px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-500">${escapeHtml(devTtsAccentLabel)}</span>
            </div>
            <div id="devTtsAccentToggle" class="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a]">
              <button type="button" data-dev-tts-accent="en-GB" onclick="setDevTtsAccent('en-GB')" class="min-h-[36px] py-1.5 px-2.5 rounded-lg text-[11px] font-extrabold transition ${devTtsAccent === 'en-GB' ? 'bg-teal-500 text-slate-950 shadow-sm' : 'text-slate-600 dark:text-slate-300'}"><span class="en-text">en-GB</span></button>
              <button type="button" data-dev-tts-accent="en-US" onclick="setDevTtsAccent('en-US')" class="min-h-[36px] py-1.5 px-2.5 rounded-lg text-[11px] font-extrabold transition ${devTtsAccent === 'en-US' ? 'bg-teal-500 text-slate-950 shadow-sm' : 'text-slate-600 dark:text-slate-300'}"><span class="en-text">en-US</span></button>
              <button type="button" data-dev-tts-accent="both" onclick="setDevTtsAccent('both')" class="min-h-[36px] py-1.5 px-2.5 rounded-lg text-[11px] font-extrabold transition ${devTtsAccent === 'both' ? 'bg-teal-500 text-slate-950 shadow-sm' : 'text-slate-600 dark:text-slate-300'}">كلاهما</button>
            </div>
            <div class="grid grid-cols-3 gap-2 text-center text-xs">
              <div class="p-2.5 rounded-xl bg-white dark:bg-[#1c2840]"><div class="text-slate-400 text-[10px]">الإجمالي</div><div id="ownerAudioTotal" class="font-extrabold">${audioStats.total}</div></div>
              <div class="p-2.5 rounded-xl bg-emerald-500/10"><div class="text-emerald-500 text-[10px]">المحفوظ</div><div id="ownerAudioCached" class="font-extrabold text-emerald-500">${audioStats.cached}</div></div>
              <div class="p-2.5 rounded-xl bg-amber-500/10"><div class="text-amber-500 text-[10px]">الناقص</div><div id="ownerAudioMissing" class="font-extrabold text-amber-500">${audioStats.missing}</div></div>
            </div>
            <div class="grid grid-cols-3 gap-2">
              <button type="button" id="btnStartLocalBatchTts" onclick="startLocalBatchTts()" class="col-span-2 py-2.5 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold">⚡ توليد الناقص (${escapeHtml(devTtsAccentLabel)})</button>
              <button type="button" onclick="localBatch.cancel=true" class="py-2.5 rounded-xl bg-rose-500/15 text-rose-500 text-xs font-extrabold">إيقاف</button>
            </div>
            <div class="grid grid-cols-2 gap-2">
              <button type="button" onclick="syncLocalDiskAudioState()" class="py-2 rounded-xl bg-white dark:bg-[#1c2840] border border-slate-200 dark:border-[#24324a] text-[11px] font-extrabold">🔄 مزامنة من القرص</button>
              <button type="button" onclick="startLocalBatchTts({ forceRegenerate: true })" class="py-2 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 text-[11px] font-extrabold">♻️ إعادة التوليد القسري</button>
            </div>
            <div id="localBatchStatus" class="${(localBatch.msg || localBatch.msgs['en-US'] || localBatch.msgs['en-GB']) ? '' : 'hidden'} p-2.5 rounded-xl bg-white dark:bg-[#131c2e] text-[11px] font-bold leading-relaxed space-y-1">${['en-US','en-GB'].map(a => localBatch.msgs[a]).filter(Boolean).map(l => `<div>${escapeHtml(l)}</div>`).join('') || escapeHtml(localBatch.msg)}</div>
          </div>

          <div class="p-3.5 rounded-xl bg-slate-50/70 dark:bg-[#0b1220] border border-rose-500/30 space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <div class="font-extrabold text-xs sm:text-sm">🧹 إدارة الأرشيف المحلي</div>
              <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-white dark:bg-[#1c2840] text-slate-600 dark:text-slate-300">${PUBLIC_ARCHIVE_SECTIONS.reduce((acc, s) => acc + ((items?.[s] || []).length), 0)} بطاقة</span>
            </div>
            <div class="text-[11px] leading-relaxed text-slate-500 dark:text-[#94a3b8]">يمسح بيانات البطاقات والأرشيف المحلي فقط دون المساس بالإعدادات أو رابط الخادم المحلي أو جلسة Supabase أو تقدّم القواعد.</div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button type="button" id="btnOwnerClearLocalArchive" onclick="confirmClearLocalArchive()" class="py-2.5 px-3 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-600 dark:text-rose-400 text-xs font-extrabold transition">🗑️ مسح الأرشيف المحلي</button>
              <label class="py-2.5 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-700 dark:text-amber-300 text-xs font-extrabold text-center cursor-pointer transition">🔄 استيراد بالاستبدال الكامل (JSON)<input id="ownerReplaceImportInput" type="file" accept="application/json,.json" onchange="handleOwnerReplaceImportPack(event)" class="hidden" /></label>
            </div>
            <div id="ownerArchiveToolsStatus" class="${ownerArchiveToolsMsg ? '' : 'hidden'} p-2.5 rounded-xl bg-white dark:bg-[#131c2e] text-[11px] font-bold leading-relaxed">${escapeHtml(ownerArchiveToolsMsg)}</div>
          </div>

          <details class="p-3.5 rounded-xl bg-slate-50/70 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a]">
            <summary class="flex items-center justify-between gap-2 cursor-pointer font-extrabold text-xs sm:text-sm">
              <span>🖥️ خادم TTS المحلي</span>
              <span class="en-text text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-500/15 text-slate-400 max-w-[140px] truncate">${escapeHtml(effectiveTtsBadge)}</span>
            </summary>
            <div class="pt-3 space-y-3">
              <div class="p-3.5 rounded-xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-3 text-xs font-bold">
                <div class="flex items-center justify-between gap-2">
                  <div class="font-extrabold">🖥️ خادم TTS المحلي</div>
                  <span class="en-text text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-500/15 text-slate-400 max-w-[160px] truncate">${escapeHtml(effectiveTtsBadge)}</span>
                </div>
                <div id="localTtsBox" class="space-y-2.5">${renderLocalTtsBoxInner()}</div>
              </div>
            </div>
          </details>

          <details class="p-3.5 rounded-xl bg-slate-50/70 dark:bg-[#0b1220] border border-indigo-500/30">
            <summary class="cursor-pointer font-extrabold text-xs sm:text-sm">🎙️ أدوات الحزمة اليدوية (<span class="en-text">edge-tts</span> / استيراد <span class="en-text">MP3</span>)</summary>
            <div class="pt-3 space-y-2.5">
              <div class="text-[11px] leading-relaxed text-slate-500 dark:text-[#94a3b8]">لتوليد الصوتيات خارج التطبيق واستيرادها دفعة واحدة إلى IndexedDB.</div>
              <div class="grid grid-cols-2 gap-2">
                <button type="button" onclick="exportTtsManifest()" class="py-2.5 rounded-xl bg-slate-200 dark:bg-[#1c2840] text-xs font-bold">📋 تصدير قائمة الناقص</button>
                <button type="button" onclick="downloadEdgeTtsScript()" class="py-2.5 rounded-xl bg-slate-200 dark:bg-[#1c2840] text-xs font-bold">🐍 تنزيل سكربت Python</button>
                <label class="col-span-2 py-2.5 rounded-xl bg-indigo-500 text-white text-xs font-extrabold text-center cursor-pointer">📥 استيراد ملفات MP3 (تحديد متعدد)<input type="file" accept="audio/mpeg,audio/*,.mp3" multiple onchange="handleImportTtsPack(event)" class="hidden" /></label>
              </div>
              <div id="ttsImportStatus" class="hidden p-2.5 rounded-xl bg-white dark:bg-[#131c2e] text-[11px] font-bold leading-relaxed"></div>
            </div>
          </details>

          <details class="p-3.5 rounded-xl bg-slate-50/70 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a]">
            <summary class="cursor-pointer font-extrabold text-xs sm:text-sm">💾 قياسات وحماية التخزين</summary>
            <div class="pt-3">
              ${renderOffline()}
            </div>
          </details>

          <details class="p-3.5 rounded-xl bg-slate-50/70 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a]">
            <summary class="flex items-center justify-between gap-2 cursor-pointer font-extrabold text-xs sm:text-sm">
              <span>🔑 مفتاح Gemini API</span>
              <span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-500/15 text-slate-400">احتياطي</span>
            </summary>
            <div class="pt-3 space-y-2.5">
              <div class="flex gap-2">
                <input id="settingsApiKeyInput" type="${showApiKeyPlain?'text':'password'}" aria-label="مفتاح Gemini API" value="${escapeAttr(apiKey)}" oninput="apiKey=this.value.trim(); try{localStorage.setItem(LS_KEYS.apiKey, apiKey);}catch{}" placeholder="AQ... أو AIzaSy..." class="en-text flex-1 px-3 py-2.5 rounded-xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-xs" />
                <button type="button" onclick="showApiKeyPlain=!showApiKeyPlain; render()" class="px-3 rounded-xl bg-slate-200 dark:bg-[#1c2840] text-xs font-bold">${showApiKeyPlain?'إخفاء':'إظهار'}</button>
              </div>
              <button type="button" onclick="testApiKey()" class="w-full py-2.5 rounded-xl bg-teal-500 text-slate-950 font-extrabold text-xs">فحص المفتاح</button>
              <div id="apiTestStatusBox" class="hidden"></div>
            </div>
          </details>
        </section>
      `;
    }
    return `
      <div class="space-y-4 animate-fade">
        ${renderAppVersionAndNotesCards()}
        ${devSectionHtml}
        ${renderPrivacy()}
      </div>
    `;
  }

  // Simplified 4-Row Phone-Style Settings List
  const hasSwWaiting = !!(swWaitingWorker || (swRegistrationRef && swRegistrationRef.waiting));
  const audioBadge = settings.dialect === 'en-GB' ? 'UK' : 'US';
  const colorThemeLabels = { sepia: 'ورقي دافئ', emerald: 'زمردي', midnight: 'ليلي أزرق' };
  const activeCt = (typeof normalizeColorTheme === 'function') ? normalizeColorTheme(settings.colorTheme) : 'default';
  const themeBadge = colorThemeLabels[activeCt] || (settings.theme === 'light' ? 'فاتح' : 'داكن');
  const aboutBadge = hasSwWaiting ? 'تحديث' : APP_DISPLAY_VERSION;
  const activePresetObj = LEARNING_PRESETS.find(p => p.key === getActiveLearningPresetKey());
  const learningBadge = activePresetObj ? activePresetObj.label : 'مخصّص';

  return `
    <div class="space-y-5 animate-fade">
      ${!isAppRunningStandalone() ? `
        <div id="settingsInstallAppBox" class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-teal-500/40 flex items-center justify-between gap-3">
          <div class="min-w-0 space-y-0.5">
            <div class="font-extrabold text-xs sm:text-sm">تثبيت «قبس» على الشاشة الرئيسية</div>
            <div class="text-[11px] text-slate-500 dark:text-[#94a3b8]">افتح التطبيق بملء الشاشة وبدون إنترنت كأنه تطبيق أصلي</div>
          </div>
          <button type="button" id="btnSettingsInstallPwa" onclick="triggerPwaInstall()" class="px-4 py-2.5 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold shrink-0 active:scale-95 transition">📲 تثبيت التطبيق</button>
        </div>
      ` : ''}

      <!-- Unified Phone-Style Settings List -->
      <div id="settingsPhoneList" class="rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] divide-y divide-slate-100 dark:divide-[#24324a] overflow-hidden">
        ${renderSettingsRow('settingsRowLearning', '⚙️', 'نظام التعلّم', learningBadge, "openSettingsSubPage('learning')", 'accent', 'الجرعة اليومية، أسلوب المراجعة، التلميحات، والنطق المعرّب')}
        ${renderSettingsRow('settingsRowAppearance', '🎨', 'المظهر', themeBadge, "openSettingsSubPage('appearance')")}
        ${renderSettingsRow('settingsRowArchiveBackup', '🗂️', 'الأرشيف', String(totalItems), "openSettingsSubPage('backup')")}
        ${renderSettingsRow('settingsRowAudio', '🔊', 'الصوت', audioBadge, "openSettingsSubPage('audio')")}
        ${renderSettingsRow('settingsRowAbout', 'ℹ️', 'حول التطبيق', aboutBadge, "openSettingsSubPage('about')", hasSwWaiting ? 'warn' : 'neutral')}
      </div>
    </div>
  `;
}
