/*************************************************************************
 * QABAS GRAMMAR FOUNDATION (v1.9.0)
 * 6 Fixed Categories + Micro-Grammar Lessons + 3 One-Tap Drills
 * Schema is JSON-clean and ready for future SM-2 / linkedIds integration.
 *************************************************************************/

const GRAMMAR_CATEGORIES = [
  { id: 'tenses', label: 'الأزمنة الأساسية', icon: '⏱️', subtitle: 'المضارع والماضي والمستقبل' },
  { id: 'sentence_structure', label: 'تركيب الجملة والأسئلة', icon: '🧱', subtitle: 'الإثبات والنفي وتكوين السؤال' },
  { id: 'modals', label: 'الأفعال الناقصة', icon: '🎯', subtitle: 'can / should / must / might' },
  { id: 'articles_nouns', label: 'الأدوات والأسماء', icon: '🏷️', subtitle: 'a / an / the والمعدود وغير المعدود' },
  { id: 'prepositions', label: 'حروف الجر والربط', icon: '🔗', subtitle: 'in / on / at والروابط اليومية' },
  { id: 'conditionals_clauses', label: 'الجمل الشرطية والمقارنة', icon: '⚖️', subtitle: 'if والمقارنة والتفضيل' }
];

const GRAMMAR_LESSONS = [
  {
    id: 'g_present_simple',
    category: 'tenses',
    level: 'A1',
    title: 'Present Simple',
    titleAr: 'المضارع البسيط',
    formula: [
      { role: 'subject', text: 'Subject' },
      { role: 'verb', text: 'V1 (s / es)' },
      { role: 'object', text: 'Object' }
    ],
    summaryAr: 'يُستخدم للعادات اليومية والحقائق الثابتة والمواعيد المنتظمة.',
    examples: {
      positive: { en: 'She drinks coffee every morning.', ar: 'هي تشرب القهوة كل صباح.' },
      negative: { en: 'She does not drink coffee at night.', ar: 'هي لا تشرب القهوة في الليل.' },
      question: { en: 'Does she drink coffee every morning?', ar: 'هل تشرب القهوة كل صباح؟' }
    },
    noteAr: 'مع he / she / it أضف s للفعل في الإثبات، واحذفها بعد does في النفي والسؤال.',
    linkedIds: [],
    drills: [
      {
        type: 'cloze',
        promptAr: 'اختر الفعل الصحيح لإكمال الجملة:',
        sentence: 'He ___ to work by bus every day.',
        choices: ['go', 'goes', 'going', 'went'],
        answer: 'goes',
        explainAr: 'مع الفاعل المفرد He نضيف es إلى الفعل go ليصبح goes.'
      },
      {
        type: 'order',
        promptAr: 'رتّب الكلمات لتكوين سؤال صحيح:',
        words: ['coffee', 'Does', 'drink', 'she', '?'],
        answerWords: ['Does', 'she', 'drink', 'coffee', '?'],
        explainAr: 'يبدأ السؤال بـ Does ثم الفاعل she ثم الفعل المجرّد drink.'
      },
      {
        type: 'spot_error',
        promptAr: 'اضغط على الكلمة الخاطئة في الجملة:',
        tokens: ['She', 'does', 'not', 'likes', 'spicy', 'food.'],
        errorIndex: 3,
        correction: 'like',
        explainAr: 'بعد does not نستخدم الفعل المجرّد like بدون s.'
      }
    ]
  },
  {
    id: 'g_past_simple',
    category: 'tenses',
    level: 'A1',
    title: 'Past Simple',
    titleAr: 'الماضي البسيط',
    formula: [
      { role: 'subject', text: 'Subject' },
      { role: 'verb', text: 'V2 (ed / irregular)' },
      { role: 'object', text: 'Object' }
    ],
    summaryAr: 'يُستخدم لوصف حدث وقع وانتهى في وقت محدد بالماضي.',
    examples: {
      positive: { en: 'They visited Baghdad last week.', ar: 'هم زاروا بغداد الأسبوع الماضي.' },
      negative: { en: 'They did not visit the museum.', ar: 'هم لم يزوروا المتحف.' },
      question: { en: 'Did they visit Baghdad last week?', ar: 'هل زاروا بغداد الأسبوع الماضي؟' }
    },
    noteAr: 'بعد did أو did not يعود الفعل دائماً إلى صورته المجرّدة V1.',
    linkedIds: [],
    drills: [
      {
        type: 'cloze',
        promptAr: 'اختر الصيغة الصحيحة في الماضي:',
        sentence: 'We ___ the meeting yesterday.',
        choices: ['finish', 'finished', 'finishing', 'finishes'],
        answer: 'finished',
        explainAr: 'وجود yesterday يدل على الماضي البسيط، لذا نستخدم finished.'
      },
      {
        type: 'order',
        promptAr: 'رتّب الكلمات لتكوين جملة نفي صحيحة:',
        words: ['did', 'the', 'not', 'He', 'read', 'email.'],
        answerWords: ['He', 'did', 'not', 'read', 'the', 'email.'],
        explainAr: 'في النفي بالماضي: الفاعل + did not + الفعل المجرّد.'
      },
      {
        type: 'spot_error',
        promptAr: 'اضغط على الكلمة الخاطئة في الجملة:',
        tokens: ['Did', 'you', 'went', 'to', 'the', 'lab?'],
        errorIndex: 2,
        correction: 'go',
        explainAr: 'بعد Did في السؤال نستخدم الفعل المجرّد go وليس went.'
      }
    ]
  },
  {
    id: 'g_modals_should',
    category: 'modals',
    level: 'A2',
    title: 'Should (Advice)',
    titleAr: 'النصيحة باستخدام Should',
    formula: [
      { role: 'subject', text: 'Subject' },
      { role: 'aux', text: 'should' },
      { role: 'neg', text: '(not)' },
      { role: 'verb', text: 'V1' }
    ],
    summaryAr: 'تُستخدم should لتقديم النصيحة أو الاقتراح اللطيف، ولا تتغيّر مع أي فاعل.',
    examples: {
      positive: { en: 'You should review your notes daily.', ar: 'ينبغي أن تراجع ملاحظاتك يومياً.' },
      negative: { en: 'You should not skip breakfast.', ar: 'لا ينبغي أن تتجاهل وجبة الفطور.' },
      question: { en: 'Should I call him today?', ar: 'هل ينبغي أن أتصل به اليوم؟' }
    },
    noteAr: 'لا تضع to بعد should، ولا تضف s مع he / she / it.',
    linkedIds: [],
    drills: [
      {
        type: 'cloze',
        promptAr: 'أكمل النصيحة بالفعل المناسب:',
        sentence: 'She should ___ more water.',
        choices: ['drinks', 'to drink', 'drink', 'drank'],
        answer: 'drink',
        explainAr: 'بعد الأفعال الناقصة مثل should يأتي الفعل مجرّداً دائماً (drink).'
      },
      {
        type: 'order',
        promptAr: 'رتّب الكلمات لتكوين سؤال نصيحة:',
        words: ['now', 'leave', 'Should', 'we', '?'],
        answerWords: ['Should', 'we', 'leave', 'now', '?'],
        explainAr: 'لتكوين سؤال مع should نضعها قبل الفاعل ثم الفعل المجرّد.'
      },
      {
        type: 'spot_error',
        promptAr: 'اضغط على الكلمة الخاطئة في الجملة:',
        tokens: ['You', 'should', 'to', 'sleep', 'early.'],
        errorIndex: 2,
        correction: '(احذف to)',
        explainAr: 'لا نستخدم to بعد should؛ الصحيح: You should sleep early.'
      }
    ]
  }
];

const GRAMMAR_ROLE_CLASSES = {
  subject: 'qabas-g-role-subject',
  aux: 'qabas-g-role-aux',
  verb: 'qabas-g-role-verb',
  object: 'qabas-g-role-object',
  neg: 'qabas-g-role-neg'
};

const grammarUiState = {
  category: 'ALL',
  openDrills: {},
  activeTab: {},
  cloze: {},
  order: {},
  spot: {}
};

function getGrammarLessonById(lessonId) {
  return GRAMMAR_LESSONS.find(l => l.id === lessonId) || null;
}

function getGrammarCategoryMeta(catId) {
  return GRAMMAR_CATEGORIES.find(c => c.id === catId) || { id: catId, label: catId, icon: '🧩', subtitle: '' };
}

function selectGrammarCategory(catId) {
  grammarUiState.category = catId || 'ALL';
  if (typeof render === 'function') render();
}

function toggleGrammarDrills(lessonId) {
  grammarUiState.openDrills[lessonId] = !grammarUiState.openDrills[lessonId];
  if (!grammarUiState.activeTab[lessonId]) grammarUiState.activeTab[lessonId] = 'cloze';
  updateGrammarDrillBox(lessonId);
}

function selectGrammarDrillTab(lessonId, tabType) {
  grammarUiState.openDrills[lessonId] = true;
  grammarUiState.activeTab[lessonId] = tabType;
  updateGrammarDrillBox(lessonId);
}

function answerGrammarCloze(lessonId, choiceIdx) {
  const lesson = getGrammarLessonById(lessonId);
  if (!lesson) return;
  const drill = (lesson.drills || []).find(d => d.type === 'cloze');
  if (!drill || !Array.isArray(drill.choices)) return;
  const chosen = drill.choices[choiceIdx];
  if (chosen === undefined) return;
  grammarUiState.cloze[lessonId] = {
    selected: chosen,
    correct: chosen === drill.answer
  };
  updateGrammarDrillBox(lessonId);
}

function pickGrammarOrderWord(lessonId, wordIdx) {
  const st = grammarUiState.order[lessonId] || { picked: [], checked: false, correct: false };
  if (st.picked.includes(wordIdx)) return;
  st.picked = st.picked.concat(wordIdx);
  st.checked = false;
  st.correct = false;
  grammarUiState.order[lessonId] = st;
  updateGrammarDrillBox(lessonId);
}

function removeGrammarOrderWord(lessonId, posIdx) {
  const st = grammarUiState.order[lessonId];
  if (!st || !Array.isArray(st.picked)) return;
  st.picked = st.picked.filter((_, i) => i !== posIdx);
  st.checked = false;
  st.correct = false;
  grammarUiState.order[lessonId] = st;
  updateGrammarDrillBox(lessonId);
}

function checkGrammarOrder(lessonId) {
  const lesson = getGrammarLessonById(lessonId);
  if (!lesson) return;
  const drill = (lesson.drills || []).find(d => d.type === 'order');
  if (!drill) return;
  const st = grammarUiState.order[lessonId] || { picked: [], checked: false, correct: false };
  const built = st.picked.map(i => drill.words[i]);
  const isOk = built.length === drill.answerWords.length &&
    built.every((w, i) => w === drill.answerWords[i]);
  st.checked = true;
  st.correct = isOk;
  grammarUiState.order[lessonId] = st;
  updateGrammarDrillBox(lessonId);
}

function resetGrammarOrder(lessonId) {
  grammarUiState.order[lessonId] = { picked: [], checked: false, correct: false };
  updateGrammarDrillBox(lessonId);
}

function answerGrammarSpotError(lessonId, tokenIdx) {
  const lesson = getGrammarLessonById(lessonId);
  if (!lesson) return;
  const drill = (lesson.drills || []).find(d => d.type === 'spot_error');
  if (!drill) return;
  grammarUiState.spot[lessonId] = {
    selectedIndex: tokenIdx,
    correct: tokenIdx === drill.errorIndex
  };
  updateGrammarDrillBox(lessonId);
}

function updateGrammarDrillBox(lessonId) {
  const lesson = getGrammarLessonById(lessonId);
  const el = document.getElementById(`gDrillBox_${lessonId}`);
  if (!lesson || !el) return;
  el.innerHTML = renderGrammarDrillsInner(lesson);
}

function renderGrammarDrillBody(lesson, activeTab) {
  const drills = lesson.drills || [];
  const drill = drills.find(d => d.type === activeTab) || drills[0];
  if (!drill) return '';

  if (drill.type === 'cloze') {
    const st = grammarUiState.cloze[lesson.id] || null;
    const displaySentence = st && st.selected
      ? escapeHtml(drill.sentence).replace('___', `<span class="qabas-g-gap ${st.correct ? 'is-ok' : 'is-bad'}">${escapeHtml(st.selected)}</span>`)
      : escapeHtml(drill.sentence).replace('___', '<span class="qabas-g-gap">___</span>');

    return `
      <div class="space-y-2.5">
        <div class="text-xs font-bold text-slate-600 dark:text-slate-300">${escapeHtml(drill.promptAr)}</div>
        <div dir="ltr" class="en-text p-3 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a] text-sm font-semibold text-slate-800 dark:text-slate-100 leading-relaxed">${displaySentence}</div>
        <div class="grid grid-cols-2 gap-2" dir="ltr">
          ${drill.choices.map((ch, idx) => {
            let cls = 'qabas-g-opt';
            if (st) {
              if (ch === drill.answer) cls += ' is-correct';
              else if (ch === st.selected && !st.correct) cls += ' is-wrong';
            }
            return `<button type="button" onclick="answerGrammarCloze('${escapeAttr(lesson.id)}', ${idx})" class="${cls} en-text">${escapeHtml(ch)}</button>`;
          }).join('')}
        </div>
        ${st ? `
          <div class="qabas-g-feedback ${st.correct ? 'is-ok' : 'is-bad'}">
            <span class="font-extrabold">${st.correct ? '✓ أحسنت!' : `✕ الإجابة الصحيحة: ${escapeHtml(drill.answer)}`}</span>
            <span>${escapeHtml(drill.explainAr)}</span>
          </div>
        ` : ''}
      </div>
    `;
  }

  if (drill.type === 'order') {
    const st = grammarUiState.order[lesson.id] || { picked: [], checked: false, correct: false };
    const pickedSet = new Set(st.picked);
    const allPicked = st.picked.length === drill.words.length;

    return `
      <div class="space-y-2.5">
        <div class="text-xs font-bold text-slate-600 dark:text-slate-300">${escapeHtml(drill.promptAr)}</div>
        <div dir="ltr" class="qabas-g-answer-row ${st.checked ? (st.correct ? 'is-ok' : 'is-bad') : ''}" aria-label="صف الإجابة">
          ${st.picked.length ? st.picked.map((wIdx, pos) => `
            <button type="button" onclick="removeGrammarOrderWord('${escapeAttr(lesson.id)}', ${pos})" class="qabas-g-word-chip is-picked en-text" title="اضغط لإرجاع الكلمة">${escapeHtml(drill.words[wIdx])}</button>
          `).join('') : '<span class="text-xs text-slate-400 font-semibold" dir="rtl">اضغط على الكلمات أدناه لبناء الجملة...</span>'}
        </div>
        <div dir="ltr" class="flex flex-wrap gap-1.5">
          ${drill.words.map((w, idx) => {
            const used = pickedSet.has(idx);
            return `<button type="button" ${used ? 'disabled' : ''} onclick="pickGrammarOrderWord('${escapeAttr(lesson.id)}', ${idx})" class="qabas-g-word-chip en-text ${used ? 'is-used' : ''}">${escapeHtml(w)}</button>`;
          }).join('')}
        </div>
        <div class="flex items-center gap-2">
          <button type="button" ${!st.picked.length ? 'disabled' : ''} onclick="checkGrammarOrder('${escapeAttr(lesson.id)}')" class="px-4 py-2 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold disabled:opacity-40 active:scale-95 transition">تحقق</button>
          <button type="button" ${!st.picked.length ? 'disabled' : ''} onclick="resetGrammarOrder('${escapeAttr(lesson.id)}')" class="px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300 text-xs font-bold disabled:opacity-40">إعادة</button>
          ${allPicked && !st.checked ? '<span class="text-[11px] text-teal-600 dark:text-teal-400 font-bold">جاهز للتحقق</span>' : ''}
        </div>
        ${st.checked ? `
          <div class="qabas-g-feedback ${st.correct ? 'is-ok' : 'is-bad'}">
            <span class="font-extrabold">${st.correct ? '✓ ترتيب صحيح!' : `✕ الترتيب الصحيح: <span dir="ltr" class="en-text">${escapeHtml(drill.answerWords.join(' '))}</span>`}</span>
            <span>${escapeHtml(drill.explainAr)}</span>
          </div>
        ` : ''}
      </div>
    `;
  }

  if (drill.type === 'spot_error') {
    const st = grammarUiState.spot[lesson.id] || null;
    return `
      <div class="space-y-2.5">
        <div class="text-xs font-bold text-slate-600 dark:text-slate-300">${escapeHtml(drill.promptAr)}</div>
        <div dir="ltr" class="flex flex-wrap gap-1.5 p-3 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a]">
          ${drill.tokens.map((tok, idx) => {
            let cls = 'qabas-g-token en-text';
            if (st) {
              if (idx === drill.errorIndex) cls += ' is-error-target';
              else if (idx === st.selectedIndex && !st.correct) cls += ' is-wrong-pick';
            }
            return `<button type="button" data-index="${idx}" onclick="answerGrammarSpotError('${escapeAttr(lesson.id)}', ${idx})" class="${cls}">${escapeHtml(tok)}</button>`;
          }).join('')}
        </div>
        ${st ? `
          <div class="qabas-g-feedback ${st.correct ? 'is-ok' : 'is-bad'}">
            <span class="font-extrabold">${st.correct ? '✓ اكتشفت الخطأ!' : '✕ ليس هذا الموضع — انظر للكلمة المظلّلة.'} • التصحيح: <span dir="ltr" class="en-text">${escapeHtml(drill.correction)}</span></span>
            <span>${escapeHtml(drill.explainAr)}</span>
          </div>
        ` : ''}
      </div>
    `;
  }

  return '';
}

function renderGrammarDrillsInner(lesson) {
  const isOpen = !!grammarUiState.openDrills[lesson.id];
  const activeTab = grammarUiState.activeTab[lesson.id] || 'cloze';
  const doneCloze = !!grammarUiState.cloze[lesson.id]?.correct;
  const doneOrder = !!grammarUiState.order[lesson.id]?.correct;
  const doneSpot = !!grammarUiState.spot[lesson.id]?.correct;
  const solvedCount = (doneCloze ? 1 : 0) + (doneOrder ? 1 : 0) + (doneSpot ? 1 : 0);

  return `
    <button type="button" aria-expanded="${isOpen ? 'true' : 'false'}" onclick="toggleGrammarDrills('${escapeAttr(lesson.id)}')" class="w-full px-3.5 py-2.5 rounded-xl bg-slate-100/90 dark:bg-[#1c2840] border border-slate-200 dark:border-[#24324a] flex items-center justify-between gap-2 text-xs font-extrabold transition">
      <span class="flex items-center gap-2">
        <span>⚡ تمارين سريعة</span>
        <span class="en-text px-2 py-0.5 rounded-full text-[10px] ${solvedCount === 3 ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' : 'bg-teal-500/15 text-teal-600 dark:text-teal-400'}">${solvedCount} / 3</span>
      </span>
      <span class="text-slate-400">${isOpen ? '▴ إخفاء' : '▾ ابدأ'}</span>
    </button>
    ${isOpen ? `
      <div class="mt-2.5 p-3 rounded-xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-[#24324a] space-y-3">
        <div class="grid grid-cols-3 gap-1.5" role="tablist">
          <button type="button" role="tab" aria-selected="${activeTab === 'cloze'}" onclick="selectGrammarDrillTab('${escapeAttr(lesson.id)}','cloze')" class="qabas-g-drill-tab ${activeTab === 'cloze' ? 'is-active' : ''}">إكمال${doneCloze ? ' ✓' : ''}</button>
          <button type="button" role="tab" aria-selected="${activeTab === 'order'}" onclick="selectGrammarDrillTab('${escapeAttr(lesson.id)}','order')" class="qabas-g-drill-tab ${activeTab === 'order' ? 'is-active' : ''}">ترتيب${doneOrder ? ' ✓' : ''}</button>
          <button type="button" role="tab" aria-selected="${activeTab === 'spot_error'}" onclick="selectGrammarDrillTab('${escapeAttr(lesson.id)}','spot_error')" class="qabas-g-drill-tab ${activeTab === 'spot_error' ? 'is-active' : ''}">اكتشف الخطأ${doneSpot ? ' ✓' : ''}</button>
        </div>
        ${renderGrammarDrillBody(lesson, activeTab)}
      </div>
    ` : ''}
  `;
}

function renderMicroGrammarCard(lesson) {
  const cat = getGrammarCategoryMeta(lesson.category);
  const exRows = [
    { key: 'positive', label: 'إثبات', cls: 'is-pos', data: lesson.examples?.positive },
    { key: 'negative', label: 'نفي', cls: 'is-neg', data: lesson.examples?.negative },
    { key: 'question', label: 'سؤال', cls: 'is-q', data: lesson.examples?.question }
  ].filter(r => r.data && r.data.en);

  return `
    <article class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-3">
      <div class="flex items-start justify-between gap-2">
        <div class="min-w-0 space-y-0.5">
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="en-text px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[10px] font-extrabold">${escapeHtml(lesson.level)}</span>
            <span class="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300 text-[10px] font-bold">${cat.icon} ${escapeHtml(cat.label)}</span>
          </div>
          <h3 dir="ltr" class="en-text text-base sm:text-lg font-extrabold text-slate-900 dark:text-white leading-snug pt-0.5 text-left">${escapeHtml(lesson.title)}</h3>
          <div class="text-xs font-extrabold text-teal-600 dark:text-teal-400">${escapeHtml(lesson.titleAr)}</div>
        </div>
      </div>

      <div dir="ltr" class="flex items-center flex-wrap gap-1.5 p-2.5 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a]" aria-label="القاعدة">
        ${(lesson.formula || []).map((part, idx) => {
          const roleCls = GRAMMAR_ROLE_CLASSES[part.role] || 'qabas-g-role-object';
          return `${idx > 0 ? '<span class="text-slate-400 text-xs font-extrabold select-none">+</span>' : ''}<span class="qabas-g-chip ${roleCls} en-text">${escapeHtml(part.text)}</span>`;
        }).join('')}
      </div>

      <p class="text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 leading-relaxed">${escapeHtml(lesson.summaryAr)}</p>

      <div class="space-y-1.5">
        ${exRows.map(r => {
          const ttsId = `${lesson.id}_${r.key}`;
          return `
            <div class="qabas-g-ex-row">
              <span class="qabas-g-ex-tag ${r.cls}">${r.label}</span>
              <div class="min-w-0 flex-1 space-y-0.5">
                <div dir="ltr" class="en-text text-xs sm:text-[13px] font-semibold text-slate-800 dark:text-slate-100 text-left leading-snug">${escapeHtml(r.data.en)}</div>
                <div class="text-[11px] text-slate-500 dark:text-[#94a3b8] leading-snug">${escapeHtml(r.data.ar)}</div>
              </div>
              <button type="button" data-tts-id="${escapeAttr(ttsId)}" data-tts-text="${escapeAttr(r.data.en)}" onclick="speakFromBtn(this)" class="w-9 h-9 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 text-xs font-bold shrink-0 active:scale-95 transition" title="استماع للمثال" aria-label="استماع للمثال">🔊</button>
            </div>
          `;
        }).join('')}
      </div>

      ${lesson.noteAr ? `<div class="text-[11px] font-semibold text-slate-600 dark:text-[#94a3b8] pt-2 border-t border-slate-100 dark:border-[#24324a]">💡 ${escapeHtml(lesson.noteAr)}</div>` : ''}

      <div id="gDrillBox_${escapeAttr(lesson.id)}" class="pt-1">
        ${renderGrammarDrillsInner(lesson)}
      </div>
    </article>
  `;
}

function renderGrammarSection(legacyList) {
  const list = Array.isArray(legacyList) ? legacyList : [];
  const activeCat = grammarUiState.category || 'ALL';
  const filteredLessons = activeCat === 'ALL'
    ? GRAMMAR_LESSONS
    : GRAMMAR_LESSONS.filter(l => l.category === activeCat);

  const countByCat = {};
  GRAMMAR_LESSONS.forEach(l => {
    countByCat[l.category] = (countByCat[l.category] || 0) + 1;
  });

  return `
    <div class="space-y-3.5 animate-fade">
      <div class="p-3 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] flex items-center justify-between gap-2 flex-wrap">
        <div class="space-y-0.5 min-w-0">
          <div class="text-xs sm:text-sm font-extrabold">🧩 قواعد مصغّرة + تمارين سريعة</div>
          <div class="text-[11px] text-slate-500 dark:text-[#94a3b8] font-semibold">6 تصنيفات ثابتة • ${GRAMMAR_LESSONS.length} دروس تأسيسية</div>
        </div>
        ${list.length ? `<button type="button" onclick="pushNavHistoryStep(); studyModeView='list'; render()" class="px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-xs font-bold shrink-0">📋 بطاقات الحفظ (${list.length})</button>` : ''}
      </div>

      <div data-hscroll-wrap="1" class="qabas-hscroll-wrap">
        <button type="button" data-hscroll-dir="prev" class="qabas-hscroll-btn is-hidden" aria-label="تمرير لليمين">›</button>
        <div class="qabas-hscroll-track flex items-center gap-2 no-scrollbar pb-1">
          <button type="button" onclick="selectGrammarCategory('ALL')" class="shrink-0 px-3.5 py-2 rounded-full text-xs font-extrabold border transition ${activeCat === 'ALL' ? 'bg-teal-500 text-slate-950 border-teal-500' : 'bg-white dark:bg-[#131c2e] border-slate-200 dark:border-[#24324a]'}">الكل (${GRAMMAR_LESSONS.length})</button>
          ${GRAMMAR_CATEGORIES.map(c => {
            const cnt = countByCat[c.id] || 0;
            const isAct = activeCat === c.id;
            return `<button type="button" onclick="selectGrammarCategory('${escapeAttr(c.id)}')" class="shrink-0 px-3.5 py-2 rounded-full text-xs font-bold border transition ${isAct ? 'bg-teal-500 text-slate-950 border-teal-500' : 'bg-white dark:bg-[#131c2e] border-slate-200 dark:border-[#24324a]'}">${c.icon} ${escapeHtml(c.label)} <span class="opacity-70">(${cnt})</span></button>`;
          }).join('')}
        </div>
        <button type="button" data-hscroll-dir="next" class="qabas-hscroll-btn is-hidden" aria-label="تمرير لليسار">‹</button>
      </div>

      ${filteredLessons.length ? `
        <div class="space-y-3">
          ${filteredLessons.map(renderMicroGrammarCard).join('')}
        </div>
      ` : `
        <div class="p-6 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-center space-y-1.5">
          <div class="text-2xl">${getGrammarCategoryMeta(activeCat).icon}</div>
          <div class="text-sm font-extrabold">${escapeHtml(getGrammarCategoryMeta(activeCat).label)}</div>
          <div class="text-xs text-slate-500 dark:text-[#94a3b8] font-semibold">ستُضاف دروس هذا التصنيف قريباً ضمن خطة القواعد.</div>
        </div>
      `}
    </div>
  `;
}
