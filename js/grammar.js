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

const GRAMMAR_PROGRESS_KEY = 'qabas_grammar_progress';
const GRAMMAR_PLACEMENT_DISMISSED_KEY = 'qabas_placement_banner_dismissed';
const GRAMMAR_PLACEMENT_RESULT_KEY = 'qabas_grammar_placement_v1';

const GRAMMAR_LEVEL_FILTERS = [
  { id: 'ALL', label: 'الكل' },
  { id: 'A1-A2', label: 'A1-A2' },
  { id: 'B1-B2', label: 'B1-B2' },
  { id: 'C1', label: 'C1' }
];

const GRAMMAR_PLACEMENT_QUESTIONS = [
  {
    level: 'A1-A2',
    topicAr: 'المضارع البسيط',
    prompt: 'She ___ to work by bus every day.',
    options: ['go', 'goes', 'going', 'is go'],
    answer: 1
  },
  {
    level: 'A1-A2',
    topicAr: 'الماضي البسيط',
    prompt: 'We ___ a great film last night.',
    options: ['watch', 'watching', 'watched', 'have watch'],
    answer: 2
  },
  {
    level: 'A1-A2',
    topicAr: 'المقارنة',
    prompt: 'My brother is ___ than me.',
    options: ['tall', 'more tall', 'taller', 'tallest'],
    answer: 2
  },
  {
    level: 'B1-B2',
    topicAr: 'المضارع التام',
    prompt: 'I ___ in this city since 2020.',
    options: ['live', 'lived', 'am living', 'have lived'],
    answer: 3
  },
  {
    level: 'B1-B2',
    topicAr: 'الجملة الشرطية الثانية',
    prompt: 'If I ___ more time, I would learn another language.',
    options: ['have', 'had', 'will have', 'would have'],
    answer: 1
  },
  {
    level: 'C1',
    topicAr: 'الشرط المتقدّم',
    prompt: 'Had I known about the traffic, I ___ earlier.',
    options: ['would leave', 'will leave', 'would have left', 'left'],
    answer: 2
  },
  {
    level: 'C1',
    topicAr: 'القلب النحوي (Inversion)',
    prompt: 'Not only ___ the report, but she also presented it clearly.',
    options: ['she finished', 'did she finish', 'she did finish', 'finished she'],
    answer: 1
  }
];

const GRAMMAR_PLACEMENT_LEVEL_META = {
  'A1-A2': {
    title: 'تأسيسي (A1–A2)',
    desc: 'نقطة بداية ممتازة لترسيخ الأزمنة الأساسية والجمل اليومية والمقارنات.'
  },
  'B1-B2': {
    title: 'متوسط (B1–B2)',
    desc: 'لديك أساس جيد؛ نقترح التركيز على الأزمنة التامة والشرط والربط المتوسط.'
  },
  C1: {
    title: 'متقدّم (C1)',
    desc: 'مستواك قوي في القواعد؛ نقترح التركيز على التراكيب المتقدّمة والقلب النحوي.'
  }
};

function loadGrammarPlacementResult() {
  try {
    const raw = localStorage.getItem(GRAMMAR_PLACEMENT_RESULT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || !Object.prototype.hasOwnProperty.call(GRAMMAR_PLACEMENT_LEVEL_META, parsed.level)) return null;
    return parsed;
  } catch (_) {
    return null;
  }
}

function saveGrammarPlacementResult(level, score, total) {
  const payload = {
    level: Object.prototype.hasOwnProperty.call(GRAMMAR_PLACEMENT_LEVEL_META, level) ? level : 'A1-A2',
    score: Number(score) || 0,
    total: Number(total) || GRAMMAR_PLACEMENT_QUESTIONS.length,
    updatedAt: Date.now()
  };
  safeJsonSet(GRAMMAR_PLACEMENT_RESULT_KEY, payload);
  return payload;
}

function evaluateGrammarPlacement(answers) {
  const total = GRAMMAR_PLACEMENT_QUESTIONS.length;
  let score = 0;
  GRAMMAR_PLACEMENT_QUESTIONS.forEach((q, idx) => {
    if (answers[idx] === q.answer) score += 1;
  });
  let level = 'A1-A2';
  if (score >= 6) level = 'C1';
  else if (score >= 4) level = 'B1-B2';
  return { level, score, total };
}

const _savedPlacementInit = loadGrammarPlacementResult();

const grammarUiState = {
  _category: 'ALL',
  get category() { return this._category; },
  set category(val) {
    this._category = val || 'ALL';
    this.activeLessonId = null;
    this.groupQuiz = null;
    this.drillRunner = null;
    this.placementModalOpen = false;
  },
  search: '',
  levelFilter: _savedPlacementInit ? _savedPlacementInit.level : 'ALL',
  openGroups: null,
  activeLessonId: null,
  drillRunner: null,
  groupQuiz: null,
  placementModalOpen: false,
  placementQuiz: null,
  lastLegacyCount: 0
};

function loadGrammarProgress() {
  try {
    const raw = localStorage.getItem(GRAMMAR_PROGRESS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch (_) {
    return {};
  }
}

function normalizeGrammarCategoryId(rawCat) {
  const val = String(rawCat || '').trim();
  if (!val) return 'tenses';
  if (GRAMMAR_CATEGORIES.some(c => c.id === val)) return val;
  const low = val.toLowerCase();
  if (low.includes('ناقص') || low.includes('modal')) return 'modals';
  if (low.includes('شرط') || low.includes('مقارن') || low.includes('conditional')) return 'conditionals_clauses';
  if (low.includes('جر') || low.includes('ربط') || low.includes('preposition')) return 'prepositions';
  if (low.includes('أدوات') || low.includes('أسماء') || low.includes('article')) return 'articles_nouns';
  if (low.includes('جملة') || low.includes('سؤال') || low.includes('structure')) return 'sentence_structure';
  return 'tenses';
}

function normalizeGrammarTitleKey(str) {
  return String(str || '').trim().toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]+/g, ' ').trim();
}

function getAllGrammarLessons() {
  const merged = GRAMMAR_LESSONS.map(l => ({ ...l }));
  const byId = new Map();
  const byEnKey = new Map();
  const byArKey = new Map();
  merged.forEach(l => {
    byId.set(l.id, l);
    const ek = normalizeGrammarTitleKey(l.title);
    const ak = normalizeGrammarTitleKey(l.titleAr);
    if (ek) byEnKey.set(ek, l);
    if (ak) byArKey.set(ak, l);
  });

  const extra = (typeof items !== 'undefined' && items && Array.isArray(items.tenses)) ? items.tenses : [];
  extra.forEach((raw, idx) => {
    if (!raw || typeof raw !== 'object') return;
    const rawId = String(raw.id || `t_extra_${idx}`).trim();
    const rawTitle = String(raw.title || raw.en || rawId).trim();
    const rawTitleAr = String(raw.titleAr || raw.ar || rawTitle).trim();
    const ek = normalizeGrammarTitleKey(rawTitle);
    const ak = normalizeGrammarTitleKey(rawTitleAr);
    const existing = byId.get(rawId) || (ek && byEnKey.get(ek)) || (ak && byArKey.get(ak));
    if (existing) {
      if (rawId && rawId !== existing.id && !existing.linkedTenseId) {
        existing.linkedTenseId = rawId;
      }
      return;
    }
    const normalized = {
      id: rawId,
      category: normalizeGrammarCategoryId(raw.category),
      level: String(raw.level || 'A1').toUpperCase(),
      title: rawTitle,
      titleAr: rawTitleAr,
      formula: Array.isArray(raw.formula) ? raw.formula : [],
      summaryAr: String(raw.summaryAr || raw.note || raw.ar || '').trim(),
      examples: raw.examples && typeof raw.examples === 'object'
        ? raw.examples
        : (raw.en ? { positive: { en: raw.en, ar: raw.ar || '' } } : {}),
      noteAr: String(raw.noteAr || '').trim(),
      linkedIds: Array.isArray(raw.linkedIds) ? raw.linkedIds : [],
      drills: Array.isArray(raw.drills) ? raw.drills : []
    };
    merged.push(normalized);
    byId.set(normalized.id, normalized);
    if (ek) byEnKey.set(ek, normalized);
    if (ak) byArKey.set(ak, normalized);
  });
  return merged;
}

function getGrammarProgressMapEntry(lessonOrId) {
  if (typeof progressMap === 'undefined' || !progressMap) return null;
  const id = typeof lessonOrId === 'string' ? lessonOrId : lessonOrId?.id;
  if (!id) return null;
  if (progressMap[id]) return progressMap[id];
  const linkedId = typeof lessonOrId === 'object' && lessonOrId ? lessonOrId.linkedTenseId : getGrammarLessonById(id)?.linkedTenseId;
  return linkedId && progressMap[linkedId] ? progressMap[linkedId] : null;
}

function saveGrammarLessonProgress(lessonId, score, total) {
  const prog = loadGrammarProgress();
  const isMastered = score >= 2;
  prog[lessonId] = {
    status: isMastered ? 'mastered' : 'needs_practice',
    score,
    total,
    updatedAt: Date.now()
  };
  safeJsonSet(GRAMMAR_PROGRESS_KEY, prog);
  if (typeof progressMap !== 'undefined' && progressMap && lessonId) {
    const prev = progressMap[lessonId] || {
      status: 'new',
      reps: 0,
      interval: 0,
      ease: 2.5,
      due: typeof todayIso === 'function' ? todayIso() : ''
    };
    progressMap[lessonId] = {
      ...prev,
      status: isMastered ? 'mastered' : (prev.status === 'mastered' ? 'mastered' : 'learning'),
      reps: Math.max(Number(prev.reps) || 0, isMastered ? 2 : 1),
      lastReviewed: Date.now(),
      updatedAt: Date.now()
    };
    if (typeof persistProgress === 'function') persistProgress();
  }
  return prog;
}

function isGrammarLessonMastered(lessonOrId, grammarProg) {
  const id = typeof lessonOrId === 'string' ? lessonOrId : lessonOrId?.id;
  if (!id) return false;
  const map = grammarProg || loadGrammarProgress();
  if (map[id]?.status === 'mastered') return true;
  const p = getGrammarProgressMapEntry(lessonOrId);
  return !!p && (p.status === 'mastered' || (Number(p.interval) || 0) >= 6 || (Number(p.reps) || 0) >= 2);
}

function isPlacementBannerDismissed() {
  try {
    return localStorage.getItem(GRAMMAR_PLACEMENT_DISMISSED_KEY) === '1';
  } catch (_) {
    return false;
  }
}

function dismissPlacementBanner(ev) {
  if (ev && typeof ev.stopPropagation === 'function') ev.stopPropagation();
  safeStorageSet(GRAMMAR_PLACEMENT_DISMISSED_KEY, '1');
  if (typeof render === 'function') render();
}

function openPlacementModal() {
  grammarUiState.placementModalOpen = true;
  grammarUiState.placementQuiz = { idx: 0, answers: [], selected: null, result: null };
  if (typeof pushNavOverlayHistory === 'function') pushNavOverlayHistory();
  if (typeof render === 'function') render();
}

function closePlacementModal() {
  grammarUiState.placementModalOpen = false;
  if (typeof render === 'function') render();
}

function answerPlacementQuestion(optIdx) {
  const pq = grammarUiState.placementQuiz;
  if (!pq || pq.result || pq.selected !== null) return;
  const q = GRAMMAR_PLACEMENT_QUESTIONS[pq.idx];
  if (!q) return;
  pq.selected = optIdx;
  pq.answers[pq.idx] = optIdx;
  if (typeof render === 'function') render();
}

function nextPlacementQuestion() {
  const pq = grammarUiState.placementQuiz;
  if (!pq || pq.selected === null) return;
  if (pq.idx < GRAMMAR_PLACEMENT_QUESTIONS.length - 1) {
    pq.idx += 1;
    pq.selected = null;
  } else {
    const res = evaluateGrammarPlacement(pq.answers);
    pq.result = saveGrammarPlacementResult(res.level, res.score, res.total);
    grammarUiState.levelFilter = pq.result.level;
  }
  if (typeof render === 'function') render();
}

function restartPlacementQuiz() {
  grammarUiState.placementQuiz = { idx: 0, answers: [], selected: null, result: null };
  if (typeof render === 'function') render();
}

function applyPlacementFilterAndClose(levelId) {
  grammarUiState.levelFilter = levelId || 'ALL';
  grammarUiState.placementModalOpen = false;
  if (typeof render === 'function') render();
}

function ensureGrammarOpenGroups() {
  if (grammarUiState.openGroups) return grammarUiState.openGroups;
  const open = {};
  const allLessons = getAllGrammarLessons();
  const grammarProg = loadGrammarProgress();
  let firstUnmasteredCatId = null;
  let firstWithLessonsCatId = null;

  GRAMMAR_CATEGORIES.forEach((c) => {
    const inCat = allLessons.filter(l => l.category === c.id);
    if (inCat.length > 0) {
      if (!firstWithLessonsCatId) firstWithLessonsCatId = c.id;
      if (!firstUnmasteredCatId && inCat.some(l => !isGrammarLessonMastered(l, grammarProg))) {
        firstUnmasteredCatId = c.id;
      }
    }
  });

  const targetCatId = firstUnmasteredCatId || firstWithLessonsCatId || (GRAMMAR_CATEGORIES[0] && GRAMMAR_CATEGORIES[0].id);
  GRAMMAR_CATEGORIES.forEach((c) => {
    open[c.id] = c.id === targetCatId;
  });
  grammarUiState.openGroups = open;
  return open;
}

function getGrammarLessonById(lessonId) {
  return getAllGrammarLessons().find(l => l.id === lessonId) || null;
}

function getGrammarCategoryMeta(catId) {
  return GRAMMAR_CATEGORIES.find(c => c.id === catId) || { id: catId, label: catId, icon: '🧩', subtitle: '' };
}

function matchesGrammarLevelFilter(level, filterId) {
  if (!filterId || filterId === 'ALL') return true;
  const lv = String(level || '').toUpperCase();
  if (filterId === 'A1-A2') return lv === 'A1' || lv === 'A2';
  if (filterId === 'B1-B2') return lv === 'B1' || lv === 'B2';
  if (filterId === 'C1') return lv === 'C1' || lv === 'C2';
  return lv === filterId;
}

function matchesGrammarSearch(lesson, query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return true;
  const en = String(lesson.title || '').toLowerCase();
  const ar = String(lesson.titleAr || '').toLowerCase();
  return en.includes(q) || ar.includes(q);
}

function getFilteredGrammarLessonsCount() {
  const q = String(grammarUiState.search || '').trim();
  const levelFilter = grammarUiState.levelFilter || 'ALL';
  const cefrActive = typeof isCefrFilterActive === 'function' && isCefrFilterActive();
  return getAllGrammarLessons().filter(l => {
    if (levelFilter !== 'ALL') {
      if (!matchesGrammarLevelFilter(l.level, levelFilter)) return false;
    } else if (cefrActive && typeof itemMatchesCefrFilter === 'function' && !itemMatchesCefrFilter(l)) {
      return false;
    }
    return matchesGrammarSearch(l, q);
  }).length;
}

function setGrammarSearch(val) {
  grammarUiState.search = String(val || '');
  const clearBtn = document.getElementById('gQuickSearchClear');
  const hasVal = !!grammarUiState.search.trim();
  if (clearBtn) {
    clearBtn.classList.toggle('hidden', !hasVal);
    clearBtn.classList.toggle('flex', hasVal);
  }
  updateGrammarIndexBody();
  if (typeof updateStudySheetTriggerBadge === 'function') updateStudySheetTriggerBadge();
  if (typeof updateStudySheetLiveCounts === 'function') updateStudySheetLiveCounts();
}

function clearGrammarSearch() {
  grammarUiState.search = '';
  const input = document.getElementById('gQuickSearchInput');
  if (input) {
    input.value = '';
    input.focus();
  }
  const clearBtn = document.getElementById('gQuickSearchClear');
  if (clearBtn) {
    clearBtn.classList.add('hidden');
    clearBtn.classList.remove('flex');
  }
  updateGrammarIndexBody();
  if (typeof updateStudySheetTriggerBadge === 'function') updateStudySheetTriggerBadge();
  if (typeof updateStudySheetLiveCounts === 'function') updateStudySheetLiveCounts();
}

function selectGrammarLevelFilter(levelId) {
  grammarUiState.levelFilter = levelId || 'ALL';
  if (typeof render === 'function') render();
  if (typeof refreshStudyFilterSheetIfOpen === 'function') refreshStudyFilterSheetIfOpen();
}

function toggleGrammarGroupAccordion(catId) {
  const open = ensureGrammarOpenGroups();
  open[catId] = !open[catId];
  updateGrammarIndexBody();
}

function openGrammarLesson(lessonId) {
  if (!getGrammarLessonById(lessonId)) return;
  grammarUiState.activeLessonId = lessonId;
  grammarUiState.groupQuiz = null;
  grammarUiState.drillRunner = null;
  if (typeof pushNavState === 'function') pushNavState();
  if (typeof render === 'function') render();
}

function closeGrammarLessonView() {
  grammarUiState.activeLessonId = null;
  grammarUiState.groupQuiz = null;
  grammarUiState.drillRunner = null;
  if (typeof currentView !== 'undefined' && currentView !== 'section') currentView = 'section';
  if (typeof currentSection !== 'undefined') currentSection = 'tenses';
  if (typeof navStack !== 'undefined' && Array.isArray(navStack)) {
    while (navStack.length > 1) {
      const top = navStack[navStack.length - 1];
      if (top && top.view === 'section' && top.params && top.params.section === 'tenses' &&
          (top.params.grammarLessonId || top.params.grammarGroupQuizCatId || top.params.grammarDrillMode)) {
        navStack.pop();
      } else {
        break;
      }
    }
  }
  if (typeof render === 'function') render();
}

function buildLessonRunnerSteps(lesson) {
  const drills = Array.isArray(lesson.drills) ? lesson.drills : [];
  const preferredOrder = ['cloze', 'order', 'spot_error'];
  const ordered = [];
  preferredOrder.forEach(type => {
    const found = drills.find(d => d.type === type);
    if (found) ordered.push({ lessonId: lesson.id, lessonTitle: lesson.title, drill: found });
  });
  drills.forEach(d => {
    if (ordered.length < 3 && !ordered.some(x => x.drill === d)) {
      ordered.push({ lessonId: lesson.id, lessonTitle: lesson.title, drill: d });
    }
  });
  return ordered.slice(0, 3);
}

function buildGroupQuizSteps(catId) {
  const groupLessons = getAllGrammarLessons().filter(l => l.category === catId && Array.isArray(l.drills) && l.drills.length > 0);
  if (!groupLessons.length) return [];
  const preferredTypes = ['cloze', 'order', 'spot_error'];
  const steps = [];
  const used = new Set();

  for (let i = 0; i < 3; i++) {
    const lesson = groupLessons[i % groupLessons.length];
    const targetType = preferredTypes[i % preferredTypes.length];
    const drills = Array.isArray(lesson.drills) ? lesson.drills : [];
    let drill = drills.find(d => d.type === targetType && !used.has(`${lesson.id}:${d.type}`));
    if (!drill) drill = drills.find(d => !used.has(`${lesson.id}:${d.type}`));
    if (!drill) drill = drills[i % Math.max(1, drills.length)];
    if (drill) {
      used.add(`${lesson.id}:${drill.type}`);
      steps.push({ lessonId: lesson.id, lessonTitle: lesson.title, drill });
    }
  }
  return steps.slice(0, 3);
}

function createRunnerState(mode, targetId, steps) {
  return {
    mode,
    targetId,
    steps,
    stepIdx: 0,
    answers: steps.map(() => ({ answered: false, correct: false, selected: null, picked: [] })),
    finished: false,
    score: 0
  };
}

function startGrammarLessonDrills(lessonId) {
  const lesson = getGrammarLessonById(lessonId);
  if (!lesson) return;
  const steps = buildLessonRunnerSteps(lesson);
  if (!steps.length) return;
  grammarUiState.drillRunner = createRunnerState('lesson', lessonId, steps);
  if (typeof pushNavState === 'function') pushNavState();
  updateGrammarCardContainer();
}

function startGrammarGroupQuiz(catId) {
  const steps = buildGroupQuizSteps(catId);
  if (!steps.length) {
    if (typeof showToast === 'function') {
      showToast('لا توجد دروس في هذه المجموعة بعد للاختبار', 'info');
    }
    return;
  }
  grammarUiState.activeLessonId = null;
  grammarUiState.groupQuiz = { catId };
  grammarUiState.drillRunner = createRunnerState('group', catId, steps);
  if (typeof pushNavState === 'function') pushNavState();
  if (typeof render === 'function') render();
}

function restartGrammarRunner() {
  const r = grammarUiState.drillRunner;
  if (!r) return;
  if (r.mode === 'lesson') {
    startGrammarLessonDrills(r.targetId);
  } else {
    const steps = buildGroupQuizSteps(r.targetId);
    grammarUiState.drillRunner = createRunnerState('group', r.targetId, steps);
    updateGrammarCardContainer();
  }
}

function answerRunnerCloze(choiceIdx) {
  const r = grammarUiState.drillRunner;
  if (!r || r.finished) return;
  const step = r.steps[r.stepIdx];
  const ans = r.answers[r.stepIdx];
  if (!step || !ans || ans.answered) return;
  const chosen = step.drill.choices[choiceIdx];
  if (chosen === undefined) return;
  ans.selected = chosen;
  ans.correct = chosen === step.drill.answer;
  ans.answered = true;
  updateGrammarCardContainer();
}

function pickRunnerOrderWord(wordIdx) {
  const r = grammarUiState.drillRunner;
  if (!r || r.finished) return;
  const ans = r.answers[r.stepIdx];
  if (!ans || ans.answered || ans.picked.includes(wordIdx)) return;
  ans.picked = ans.picked.concat(wordIdx);
  updateGrammarCardContainer();
}

function removeRunnerOrderWord(posIdx) {
  const r = grammarUiState.drillRunner;
  if (!r || r.finished) return;
  const ans = r.answers[r.stepIdx];
  if (!ans || ans.answered) return;
  ans.picked = ans.picked.filter((_, i) => i !== posIdx);
  updateGrammarCardContainer();
}

function resetRunnerOrder() {
  const r = grammarUiState.drillRunner;
  if (!r || r.finished) return;
  const ans = r.answers[r.stepIdx];
  if (!ans || ans.answered) return;
  ans.picked = [];
  updateGrammarCardContainer();
}

function checkRunnerOrder() {
  const r = grammarUiState.drillRunner;
  if (!r || r.finished) return;
  const step = r.steps[r.stepIdx];
  const ans = r.answers[r.stepIdx];
  if (!step || !ans || ans.answered) return;
  const totalWords = Array.isArray(step.drill?.words) ? step.drill.words.length : 0;
  if (!ans.picked.length || ans.picked.length < totalWords) {
    if (typeof showToast === 'function') showToast('رتّب جميع الكلمات أولاً', 1800);
    return;
  }
  const built = ans.picked.map(i => step.drill.words[i]);
  ans.correct = built.length === step.drill.answerWords.length &&
    built.every((w, i) => w === step.drill.answerWords[i]);
  ans.answered = true;
  updateGrammarCardContainer();
}

function answerRunnerSpotError(tokenIdx) {
  const r = grammarUiState.drillRunner;
  if (!r || r.finished) return;
  const step = r.steps[r.stepIdx];
  const ans = r.answers[r.stepIdx];
  if (!step || !ans || ans.answered) return;
  ans.selected = tokenIdx;
  ans.correct = tokenIdx === step.drill.errorIndex;
  ans.answered = true;
  updateGrammarCardContainer();
}

function advanceGrammarRunner() {
  const r = grammarUiState.drillRunner;
  if (!r || r.finished) return;
  if (r.stepIdx < r.steps.length - 1) {
    r.stepIdx += 1;
  } else {
    r.score = r.answers.filter(a => a.correct).length;
    r.finished = true;
    if (r.mode === 'lesson') {
      saveGrammarLessonProgress(r.targetId, r.score, r.steps.length);
    }
  }
  updateGrammarCardContainer();
}

function updateGrammarCardContainer() {
  const el = document.getElementById('gSingleFlowCard');
  if (!el) {
    if (typeof render === 'function') render();
    return;
  }
  if (grammarUiState.drillRunner) {
    el.innerHTML = renderGrammarRunnerInner(grammarUiState.drillRunner);
  } else if (grammarUiState.activeLessonId) {
    const lesson = getGrammarLessonById(grammarUiState.activeLessonId);
    if (lesson) el.innerHTML = renderGrammarLessonCardInner(lesson);
  }
}

function updateGrammarIndexBody() {
  const el = document.getElementById('gIndexBody');
  const clearBtn = document.getElementById('gQuickSearchClear');
  if (clearBtn) clearBtn.classList.toggle('hidden', !grammarUiState.search.trim());
  if (!el) {
    if (typeof render === 'function') render();
    return;
  }
  el.innerHTML = renderGrammarAccordionList();
}

function renderGrammarRunnerStep(step, ans) {
  const drill = step.drill;
  if (!drill) return '';

  if (drill.type === 'cloze') {
    const displaySentence = ans.answered && ans.selected
      ? escapeHtml(drill.sentence).replace('___', `<span class="qabas-g-gap ${ans.correct ? 'is-ok' : 'is-bad'}">${escapeHtml(ans.selected)}</span>`)
      : escapeHtml(drill.sentence).replace('___', '<span class="qabas-g-gap">___</span>');

    return `
      <div class="space-y-3">
        <div class="text-xs font-bold text-slate-600 dark:text-slate-300">${escapeHtml(drill.promptAr)}</div>
        <div dir="ltr" class="en-text p-3 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a] text-sm font-semibold text-slate-800 dark:text-slate-100 leading-relaxed">${displaySentence}</div>
        <div class="grid grid-cols-2 gap-2" dir="ltr">
          ${drill.choices.map((ch, idx) => {
            let cls = 'qabas-g-opt';
            if (ans.answered) {
              if (ch === drill.answer) cls += ' is-correct';
              else if (ch === ans.selected && !ans.correct) cls += ' is-wrong';
            }
            return `<button type="button" ${ans.answered ? 'disabled' : ''} onclick="answerRunnerCloze(${idx})" class="${cls} en-text">${escapeHtml(ch)}</button>`;
          }).join('')}
        </div>
        ${ans.answered ? `
          <div class="qabas-g-feedback ${ans.correct ? 'is-ok' : 'is-bad'}">
            <span class="font-extrabold">${ans.correct ? '✓ أحسنت!' : `✕ الإجابة الصحيحة: ${escapeHtml(drill.answer)}`}</span>
            <span>${escapeHtml(drill.explainAr)}</span>
          </div>
        ` : ''}
      </div>
    `;
  }

  if (drill.type === 'order') {
    const pickedSet = new Set(ans.picked);
    const allPicked = ans.picked.length === drill.words.length;
    return `
      <div class="space-y-3">
        <div class="text-xs font-bold text-slate-600 dark:text-slate-300">${escapeHtml(drill.promptAr)}</div>
        <div dir="ltr" class="qabas-g-answer-row ${ans.answered ? (ans.correct ? 'is-ok' : 'is-bad') : ''}" aria-label="صف الإجابة">
          ${ans.picked.length ? ans.picked.map((wIdx, pos) => `
            <button type="button" ${ans.answered ? 'disabled' : ''} onclick="removeRunnerOrderWord(${pos})" class="qabas-g-word-chip is-picked en-text" title="اضغط لإرجاع الكلمة">${escapeHtml(drill.words[wIdx])}</button>
          `).join('') : '<span class="text-xs text-slate-400 font-semibold" dir="rtl">اضغط على الكلمات أدناه لبناء الجملة...</span>'}
        </div>
        <div dir="ltr" class="flex flex-wrap gap-1.5">
          ${drill.words.map((w, idx) => {
            const used = pickedSet.has(idx);
            return `<button type="button" ${used || ans.answered ? 'disabled' : ''} onclick="pickRunnerOrderWord(${idx})" class="qabas-g-word-chip en-text ${used ? 'is-used' : ''}">${escapeHtml(w)}</button>`;
          }).join('')}
        </div>
        ${!ans.answered ? `
          <div class="flex items-center gap-2 flex-wrap">
            <button type="button" ${!allPicked ? 'disabled' : ''} onclick="checkRunnerOrder()" class="px-4 py-2 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold disabled:opacity-40 active:scale-95 transition">تحقق</button>
            <button type="button" ${!ans.picked.length ? 'disabled' : ''} onclick="resetRunnerOrder()" class="px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300 text-xs font-bold disabled:opacity-40">إعادة</button>
            ${allPicked
              ? '<span class="text-[11px] text-teal-600 dark:text-teal-400 font-bold">جاهز للتحقق</span>'
              : '<span class="text-[11px] text-slate-500 dark:text-slate-400 font-bold">رتّب جميع الكلمات أولاً</span>'}
          </div>
        ` : `
          <div class="qabas-g-feedback ${ans.correct ? 'is-ok' : 'is-bad'}">
            <span class="font-extrabold">${ans.correct ? '✓ ترتيب صحيح!' : `✕ الترتيب الصحيح: <span dir="ltr" class="en-text">${escapeHtml(drill.answerWords.join(' '))}</span>`}</span>
            <span>${escapeHtml(drill.explainAr)}</span>
          </div>
        `}
      </div>
    `;
  }

  if (drill.type === 'spot_error') {
    return `
      <div class="space-y-3">
        <div class="text-xs font-bold text-slate-600 dark:text-slate-300">${escapeHtml(drill.promptAr)}</div>
        <div dir="ltr" class="flex flex-wrap gap-1.5 p-3 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a]">
          ${drill.tokens.map((tok, idx) => {
            let cls = 'qabas-g-token en-text';
            if (ans.answered) {
              if (idx === drill.errorIndex) cls += ' is-error-target';
              else if (idx === ans.selected && !ans.correct) cls += ' is-wrong-pick';
            }
            return `<button type="button" ${ans.answered ? 'disabled' : ''} onclick="answerRunnerSpotError(${idx})" class="${cls}">${escapeHtml(tok)}</button>`;
          }).join('')}
        </div>
        ${ans.answered ? `
          <div class="qabas-g-feedback ${ans.correct ? 'is-ok' : 'is-bad'}">
            <span class="font-extrabold">${ans.correct ? '✓ اكتشفت الخطأ!' : '✕ ليس هذا الموضع — انظر للكلمة المظلّلة.'} • التصحيح: <span dir="ltr" class="en-text">${escapeHtml(drill.correction)}</span></span>
            <span>${escapeHtml(drill.explainAr)}</span>
          </div>
        ` : ''}
      </div>
    `;
  }

  return '';
}

function renderGrammarRunnerInner(runner) {
  const total = runner.steps.length;
  if (runner.finished) {
    const mastered = runner.score >= 2;
    return `
      <div class="py-4 text-center space-y-4 animate-fade">
        <div class="inline-flex items-center justify-center w-14 h-14 rounded-2xl ${mastered ? 'bg-emerald-500/15 text-emerald-500' : 'bg-amber-500/15 text-amber-500'} text-2xl font-extrabold">
          ${mastered ? '✓' : '★'}
        </div>
        <div class="space-y-1">
          <div class="en-text text-2xl font-extrabold text-slate-900 dark:text-white">${runner.score}/${total}</div>
          <div class="text-sm font-extrabold ${mastered ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}">
            ${runner.mode === 'lesson'
              ? (mastered ? 'متقَن — تم حفظ تقدّمك' : 'يحتاج تدريب — جرّب مرة أخرى')
              : (mastered ? 'أداء ممتاز في اختبار المجموعة!' : 'نتيجة جيدة — راجع دروس المجموعة ثم أعد المحاولة')}
          </div>
        </div>
        <div class="flex items-center justify-center gap-2.5 pt-1">
          <button type="button" onclick="closeGrammarLessonView()" class="px-4 py-2.5 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold active:scale-95 transition">العودة للقائمة</button>
          <button type="button" onclick="restartGrammarRunner()" class="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-slate-700 dark:text-slate-200 text-xs font-extrabold active:scale-95 transition">إعادة التمرين</button>
        </div>
      </div>
    `;
  }

  const step = runner.steps[runner.stepIdx];
  const ans = runner.answers[runner.stepIdx];
  const pct = Math.round(((runner.stepIdx + (ans.answered ? 1 : 0)) / total) * 100);
  const typeLabels = { cloze: 'إكمال الفراغ', order: 'ترتيب الكلمات', spot_error: 'اكتشف الخطأ' };
  const typeLabel = typeLabels[step.drill?.type] || 'تمرين';

  return `
    <div class="space-y-3.5 animate-fade">
      <div class="flex items-center justify-between gap-2">
        <span class="text-xs font-extrabold text-teal-600 dark:text-teal-400">${escapeHtml(typeLabel)}${runner.mode === 'group' && step.lessonTitle ? ` • <span dir="ltr" class="en-text text-slate-500 dark:text-slate-400">${escapeHtml(step.lessonTitle)}</span>` : ''}</span>
        <span class="en-text px-2.5 py-0.5 rounded-full bg-teal-500/15 text-teal-600 dark:text-teal-400 text-xs font-extrabold">${runner.stepIdx + 1}/${total}</span>
      </div>
      <div class="qabas-g-progress-track">
        <div class="qabas-g-progress-fill" style="width:${pct}%"></div>
      </div>

      ${renderGrammarRunnerStep(step, ans)}

      ${ans.answered ? `
        <button type="button" onclick="advanceGrammarRunner()" class="w-full py-3 rounded-xl bg-teal-500 text-slate-950 text-xs sm:text-sm font-extrabold active:scale-[0.99] transition">
          ${runner.stepIdx < total - 1 ? 'السؤال التالي ←' : 'عرض النتيجة'}
        </button>
      ` : ''}
    </div>
  `;
}

function renderGrammarLinkedArchiveHtml(lesson, limit = 5) {
  if (!lesson || typeof getLinkedArchiveItemsForGrammar !== 'function') return '';
  const linked = getLinkedArchiveItemsForGrammar(lesson, limit);
  if (!linked.length) return '';

  const typeLabels = {
    words: 'كلمة',
    dialogues: 'محادثة'
  };

  return `
    <div class="qabas-related-box space-y-2 text-right" data-grammar-linked-id="${escapeAttr(lesson.id)}">
      <div class="flex items-center justify-between gap-2">
        <span class="text-[11px] font-extrabold text-slate-500 dark:text-slate-400">أمثلة مرتبطة من أرشيفك (${linked.length})</span>
      </div>
      <div class="space-y-1.5">
        ${linked.map(({ sec, item }) => {
          const isDialogue = sec === 'dialogues';
          const enText = isDialogue
            ? String(item.title || (Array.isArray(item.lines) && item.lines[0]?.en) || '').trim()
            : String(item.en || '').trim();
          const arText = isDialogue
            ? String(item.arabicTitle || (Array.isArray(item.lines) && item.lines[0]?.ar) || '').trim()
            : ((typeof resolveCardMeanings === 'function')
              ? (resolveCardMeanings(item).primary.msa || resolveCardMeanings(item).primary.iraqi || '')
              : String(item.msa || item.iraqi || '').trim());
          const enHtml = (sec !== 'words' && typeof renderInteractiveEnglishText === 'function')
            ? renderInteractiveEnglishText(enText)
            : escapeHtml(enText);
          const badge = typeLabels[sec] || '';
          const itemLv = typeof getCardCefrLevel === 'function'
            ? getCardCefrLevel(item)
            : String(item.level || item.cefr || '').trim().toUpperCase();
          return `
            <div class="qabas-related-item flex items-start justify-between gap-2">
              <div class="min-w-0 flex-1 space-y-0.5">
                <div class="flex items-center gap-1.5 justify-end" dir="ltr">
                  <div class="en-text text-xs font-medium text-slate-800 dark:text-slate-100 leading-relaxed text-left flex-1 min-w-0">${enHtml}</div>
                  ${itemLv ? `<span class="en-text px-1.5 py-0.5 rounded-md bg-teal-500/15 text-teal-600 dark:text-teal-400 text-[10px] font-extrabold shrink-0">${escapeHtml(itemLv)}</span>` : ''}
                  ${badge ? `<span dir="rtl" class="px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-[#1c2840] text-[10px] font-bold text-slate-500 dark:text-slate-300 shrink-0">${escapeHtml(badge)}</span>` : ''}
                </div>
                ${arText ? `<div class="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">${escapeHtml(arText)}</div>` : ''}
              </div>
              <div class="flex items-center gap-1 shrink-0">
                ${enText ? `<button type="button" data-tts-id="${escapeAttr(item.id)}" data-tts-text="${escapeAttr(enText)}" onclick="speakFromBtn(this)" class="w-8 h-8 rounded-lg bg-teal-500/15 text-teal-600 dark:text-teal-400 text-xs font-bold" title="استماع" aria-label="استماع">🔊</button>` : ''}
                <button type="button" data-open-sec="${escapeAttr(sec)}" data-open-id="${escapeAttr(item.id)}" onclick="openLinkedArchiveCard(this.getAttribute('data-open-sec'), this.getAttribute('data-open-id'))" class="w-8 h-8 rounded-lg bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300 hover:text-teal-600 dark:hover:text-teal-400 text-xs font-extrabold transition" title="فتح البطاقة" aria-label="فتح البطاقة">↗</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

function renderGrammarLessonCardInner(lesson) {
  const exRows = [
    { key: 'positive', label: '✓ إثبات', cls: 'is-pos', data: lesson.examples?.positive },
    { key: 'negative', label: '✗ نفي', cls: 'is-neg', data: lesson.examples?.negative },
    { key: 'question', label: '? سؤال', cls: 'is-q', data: lesson.examples?.question }
  ].filter(r => r.data && r.data.en);

  return `
    <div class="space-y-3.5 animate-fade">
      <div dir="ltr" class="flex items-center flex-wrap gap-1.5 p-2.5 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a]" aria-label="Formula">
        ${(lesson.formula || []).map((part, idx) => {
          const roleCls = GRAMMAR_ROLE_CLASSES[part.role] || 'qabas-g-role-object';
          return `${idx > 0 ? '<span class="text-slate-400 text-xs font-extrabold select-none">+</span>' : ''}<span class="qabas-g-chip ${roleCls} en-text">${escapeHtml(part.text)}</span>`;
        }).join('')}
      </div>

      <p class="text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 leading-relaxed">
        <span class="font-extrabold text-teal-600 dark:text-teal-400">شرح:</span> ${escapeHtml(lesson.summaryAr)}
      </p>

      <div class="space-y-2">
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

      ${lesson.noteAr ? `
        <div class="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs font-semibold text-amber-800 dark:text-amber-300 leading-relaxed">
          ⚠ <span class="font-extrabold">تنبيه:</span> ${escapeHtml(lesson.noteAr)}
        </div>
      ` : ''}

      ${renderGrammarLinkedArchiveHtml(lesson, 5)}

      ${Array.isArray(lesson.drills) && lesson.drills.length ? `
        <button type="button" onclick="startGrammarLessonDrills('${escapeAttr(lesson.id)}')" class="w-full py-3 rounded-xl bg-teal-500 text-slate-950 text-sm font-extrabold shadow-sm active:scale-[0.99] transition">
          ابدأ تمرين سريع (${lesson.drills.length} أسئلة)
        </button>
      ` : ''}
    </div>
  `;
}

function renderGrammarSingleFlowView() {
  const isGroupQuiz = !!grammarUiState.groupQuiz;
  const lesson = !isGroupQuiz ? getGrammarLessonById(grammarUiState.activeLessonId) : null;
  const cat = isGroupQuiz ? getGrammarCategoryMeta(grammarUiState.groupQuiz.catId) : null;

  const headerTitle = isGroupQuiz
    ? `اختبار نهاية المجموعة: ${cat.label}`
    : (lesson ? `${lesson.titleAr} — ${lesson.title}` : '');
  const badgeText = isGroupQuiz ? '3 أسئلة' : (lesson ? lesson.level : '');

  return `
    <div class="space-y-3 animate-fade">
      <div class="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a]">
        <button type="button" onclick="closeGrammarLessonView()" class="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-slate-700 dark:text-slate-200 text-xs font-extrabold shrink-0 active:scale-95 transition">← رجوع</button>
        <div class="min-w-0 flex-1 text-center px-1">
          <div class="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate">${escapeHtml(headerTitle)}</div>
        </div>
        <span class="en-text px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[11px] font-extrabold shrink-0">${escapeHtml(badgeText)}</span>
      </div>

      <article id="gSingleFlowCard" class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a]">
        ${grammarUiState.drillRunner
          ? renderGrammarRunnerInner(grammarUiState.drillRunner)
          : (lesson ? renderGrammarLessonCardInner(lesson) : '')}
      </article>
    </div>
  `;
}

function renderGrammarAccordionList() {
  const progress = loadGrammarProgress();
  const openGroups = ensureGrammarOpenGroups();
  const allLessons = getAllGrammarLessons();
  const q = grammarUiState.search.trim();
  const levelFilter = grammarUiState.levelFilter || 'ALL';
  const cefrActive = typeof isCefrFilterActive === 'function' && isCefrFilterActive();
  const hasFilter = !!q || levelFilter !== 'ALL' || cefrActive;

  let visibleIdx = 0;
  return GRAMMAR_CATEGORIES.map((cat) => {
    const allInCat = allLessons.filter(l => l.category === cat.id);
    const totalCount = allInCat.length;
    if (totalCount === 0) return '';
    visibleIdx += 1;
    const visibleLessons = allInCat.filter(l => {
      if (levelFilter !== 'ALL') {
        if (!matchesGrammarLevelFilter(l.level, levelFilter)) return false;
      } else if (cefrActive && typeof itemMatchesCefrFilter === 'function' && !itemMatchesCefrFilter(l)) {
        return false;
      }
      return matchesGrammarSearch(l, q);
    });
    const masteredCount = allInCat.filter(l => isGrammarLessonMastered(l, progress)).length;
    const pct = totalCount > 0 ? Math.round((masteredCount / totalCount) * 100) : 0;
    const isOpen = hasFilter ? visibleLessons.length > 0 : !!openGroups[cat.id];
    const hasGroupDrills = allInCat.some(l => Array.isArray(l.drills) && l.drills.length > 0);

    return `
      <section class="qabas-g-acc ${isOpen ? 'is-open' : ''}">
        <button type="button" aria-expanded="${isOpen ? 'true' : 'false'}" onclick="toggleGrammarGroupAccordion('${escapeAttr(cat.id)}')" class="qabas-g-acc-head">
          <div class="flex items-center justify-between gap-2 w-full">
            <div class="flex items-center gap-2 min-w-0">
              <span class="qabas-g-acc-num en-text">${visibleIdx}</span>
              <span class="shrink-0 text-sm leading-none" aria-hidden="true">${cat.icon}</span>
              <span class="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate">${escapeHtml(cat.label)}</span>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <span class="text-[11px] font-bold text-slate-500 dark:text-[#94a3b8]">${masteredCount}/${totalCount} متقَنة</span>
              <span class="text-xs text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}">▾</span>
            </div>
          </div>
          <div class="qabas-g-progress-track mt-2">
            <div class="qabas-g-progress-fill" style="width:${pct}%"></div>
          </div>
        </button>

        ${isOpen ? `
          <div class="qabas-g-acc-body">
            ${visibleLessons.length ? visibleLessons.map(lesson => {
              const lessonProg = progress[lesson.id] || null;
              const fsrsProg = getGrammarProgressMapEntry(lesson);
              const mastered = isGrammarLessonMastered(lesson, progress);
              const tested = !!(lessonProg || fsrsProg);
              const statusLabel = mastered ? 'متقَن' : (tested ? 'يحتاج تدريب' : 'جديد');
              const dotClass = mastered ? 'is-mastered' : (tested ? 'is-practice' : 'is-new');
              const labelCls = mastered
                ? 'text-emerald-600 dark:text-emerald-400'
                : (tested ? 'text-amber-600 dark:text-amber-400' : 'text-sky-600 dark:text-sky-400');
              return `
                <button type="button" onclick="openGrammarLesson('${escapeAttr(lesson.id)}')" class="qabas-g-lesson-row">
                  <div class="min-w-0 flex-1 flex items-center gap-2">
                    <span class="qabas-g-status-dot ${dotClass}" title="${statusLabel}"></span>
                    <span class="text-xs sm:text-[13px] font-extrabold text-slate-800 dark:text-slate-100 truncate">${escapeHtml(lesson.titleAr)}</span>
                    <span dir="ltr" class="en-text text-[11px] font-semibold text-slate-400 truncate hidden sm:inline">${escapeHtml(lesson.title)}</span>
                  </div>
                  <div class="flex items-center gap-1.5 shrink-0">
                    <span class="text-[10px] font-bold ${labelCls}">${statusLabel}</span>
                    <span class="en-text px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[#1c2840] text-slate-700 dark:text-slate-200 text-[10px] font-extrabold">${escapeHtml(lesson.level)}</span>
                  </div>
                </button>
              `;
            }).join('') : `
              <div class="px-3 py-2.5 text-[11px] font-semibold text-slate-400 text-center">
                لا توجد دروس مطابقة للتصفية الحالية.
              </div>
            `}

            ${hasGroupDrills ? `
              <button type="button" onclick="startGrammarGroupQuiz('${escapeAttr(cat.id)}')" class="qabas-g-quiz-row">
                <span class="font-extrabold text-teal-700 dark:text-teal-300">اختبار نهاية المجموعة ★</span>
                <span class="text-[11px] font-bold text-slate-500 dark:text-slate-400">3 أسئلة سريعة</span>
              </button>
            ` : ''}
          </div>
        ` : ''}
      </section>
    `;
  }).join('');
}

function renderPlacementModal() {
  if (!grammarUiState.placementModalOpen) return '';
  const pq = grammarUiState.placementQuiz || { idx: 0, answers: [], selected: null, result: null };
  const total = GRAMMAR_PLACEMENT_QUESTIONS.length;

  if (pq.result) {
    const lv = pq.result.level;
    const meta = GRAMMAR_PLACEMENT_LEVEL_META[lv] || GRAMMAR_PLACEMENT_LEVEL_META['A1-A2'];
    return `
      <div class="qabas-g-modal-backdrop" onclick="closePlacementModal()" role="dialog" aria-modal="true" aria-label="نتيجة اختبار تحديد المستوى">
        <div class="qabas-g-modal-card" onclick="event.stopPropagation()">
          <div class="flex items-center justify-between gap-2">
            <div class="text-sm font-extrabold text-slate-900 dark:text-white">🎯 نتيجتك المقترحة</div>
            <button type="button" onclick="closePlacementModal()" class="w-8 h-8 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-slate-500 font-extrabold" aria-label="إغلاق">×</button>
          </div>
          <div class="p-3.5 rounded-2xl bg-teal-500/10 border border-teal-500/25 text-center space-y-1.5">
            <div class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-500 text-slate-950 text-xs font-extrabold en-text">${escapeHtml(lv)}</div>
            <div class="text-sm font-extrabold text-slate-900 dark:text-white">${escapeHtml(meta.title)}</div>
            <div class="text-xs font-bold text-teal-700 dark:text-teal-300">أجبت بشكل صحيح على ${pq.result.score} من ${pq.result.total}</div>
            <p class="text-xs font-semibold text-slate-600 dark:text-slate-300 leading-relaxed pt-1">${escapeHtml(meta.desc)}</p>
          </div>
          <p class="text-[11px] font-semibold text-slate-500 dark:text-slate-400 leading-relaxed text-center">
            النتيجة إرشادية فقط — تم تفعيل فلتر <span class="en-text font-extrabold">${escapeHtml(lv)}</span> مع إبقاء جميع الدروس والمجموعات مفتوحة بالكامل.
          </p>
          <div class="space-y-2">
            <button type="button" onclick="applyPlacementFilterAndClose('${escapeAttr(lv)}')" class="w-full min-h-[44px] py-2.5 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold">ابدأ بمستوى ${escapeHtml(lv)}</button>
            <div class="grid grid-cols-2 gap-2">
              <button type="button" onclick="applyPlacementFilterAndClose('ALL')" class="min-h-[44px] py-2 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-slate-700 dark:text-slate-200 text-xs font-extrabold border border-slate-200 dark:border-[#24324a]">عرض الكل</button>
              <button type="button" onclick="restartPlacementQuiz()" class="min-h-[44px] py-2 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-slate-700 dark:text-slate-200 text-xs font-extrabold border border-slate-200 dark:border-[#24324a]">إعادة الاختبار</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  const q = GRAMMAR_PLACEMENT_QUESTIONS[pq.idx] || GRAMMAR_PLACEMENT_QUESTIONS[0];
  const pct = Math.round(((pq.idx + (pq.selected !== null ? 1 : 0)) / total) * 100);
  const isLast = pq.idx >= total - 1;
  const promptHtml = escapeHtml(q.prompt).replace('___', '<span class="inline-block px-2 mx-0.5 rounded-md bg-teal-500/15 text-teal-700 dark:text-teal-300 border border-teal-500/30 font-extrabold">___</span>');

  return `
    <div class="qabas-g-modal-backdrop" onclick="closePlacementModal()" role="dialog" aria-modal="true" aria-label="اختبار تحديد المستوى">
      <div class="qabas-g-modal-card" onclick="event.stopPropagation()">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <span class="text-sm font-extrabold text-slate-900 dark:text-white truncate">🎯 اختبر مستواك</span>
            <span class="en-text px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-teal-500/15 text-teal-700 dark:text-teal-300 border border-teal-500/25 shrink-0">${escapeHtml(q.level)}</span>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <span class="text-[11px] font-extrabold text-slate-500 dark:text-slate-400">${pq.idx + 1} / ${total}</span>
            <button type="button" onclick="closePlacementModal()" class="w-8 h-8 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-slate-500 font-extrabold" aria-label="إغلاق">×</button>
          </div>
        </div>

        <div class="w-full h-1.5 rounded-full bg-slate-100 dark:bg-[#1c2840] overflow-hidden">
          <div class="h-full bg-teal-500 transition-all duration-300" style="width:${pct}%"></div>
        </div>

        <div class="text-[11px] font-bold text-slate-500 dark:text-slate-400">اختر الإجابة الصحيحة — ${escapeHtml(q.topicAr)}</div>
        <div dir="ltr" class="en-text text-sm sm:text-base font-extrabold text-slate-900 dark:text-white p-3 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a] text-left leading-relaxed">${promptHtml}</div>

        <div class="space-y-2">
          ${q.options.map((opt, idx) => {
            const answered = pq.selected !== null;
            let cls = 'bg-white dark:bg-[#131c2e] border-slate-200 dark:border-[#24324a] text-slate-800 dark:text-slate-100 hover:border-teal-500/50';
            if (answered) {
              if (idx === q.answer) cls = 'bg-emerald-500/15 border-emerald-500 text-emerald-700 dark:text-emerald-300';
              else if (idx === pq.selected) cls = 'bg-rose-500/15 border-rose-500 text-rose-700 dark:text-rose-300';
              else cls = 'bg-slate-50 dark:bg-[#0f172a] border-slate-200/60 dark:border-[#24324a]/60 text-slate-400 dark:text-slate-500';
            }
            return `<button type="button" ${answered ? 'disabled' : ''} onclick="answerPlacementQuestion(${idx})" dir="ltr" class="qabas-g-placement-opt en-text w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-left text-xs sm:text-sm font-extrabold transition ${cls}">${escapeHtml(opt)}</button>`;
          }).join('')}
        </div>

        ${pq.selected !== null ? `
          <button type="button" onclick="nextPlacementQuestion()" class="w-full min-h-[44px] py-2.5 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold">${isLast ? 'عرض النتيجة المقترحة ←' : 'السؤال التالي ←'}</button>
        ` : ''}
      </div>
    </div>
  `;
}

function renderGrammarSection(legacyList) {
  const list = Array.isArray(legacyList) ? legacyList : [];
  grammarUiState.lastLegacyCount = list.length;

  if (grammarUiState.activeLessonId || grammarUiState.groupQuiz) {
    return renderGrammarSingleFlowView();
  }

  const levelFilter = grammarUiState.levelFilter || 'ALL';
  const savedPlacement = loadGrammarPlacementResult();
  const showPlacementBanner = !savedPlacement && !isPlacementBannerDismissed();

  return `
    <div class="space-y-3 animate-fade">
      ${savedPlacement ? `
        <div class="qabas-g-banner flex-wrap gap-2">
          <div class="flex items-center gap-2 min-w-0 flex-1">
            <span class="text-base shrink-0">🎯</span>
            <div class="min-w-0">
              <div class="text-xs font-extrabold text-teal-900 dark:text-teal-200">المستوى المقترح: <span class="en-text">${escapeHtml(savedPlacement.level)}</span> <span class="font-semibold opacity-75">(${savedPlacement.score}/${savedPlacement.total})</span></div>
              <div class="text-[11px] font-semibold text-teal-700/80 dark:text-teal-300/75">جميع الدروس مفتوحة بالكامل</div>
            </div>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            ${levelFilter !== 'ALL' ? `<button type="button" onclick="selectGrammarLevelFilter('ALL')" class="px-2.5 py-1.5 rounded-lg bg-white/80 dark:bg-[#131c2e] text-teal-800 dark:text-teal-200 border border-teal-500/25 text-[11px] font-extrabold">الكل</button>` : ''}
            <button type="button" onclick="openPlacementModal()" class="px-2.5 py-1.5 rounded-lg bg-teal-500/15 text-teal-800 dark:text-teal-200 text-[11px] font-extrabold">إعادة الاختبار</button>
          </div>
        </div>
      ` : (showPlacementBanner ? `
        <div role="button" tabindex="0" onclick="openPlacementModal()" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();openPlacementModal();}" class="qabas-g-banner">
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="text-lg shrink-0">🎯</span>
            <div class="min-w-0">
              <div class="text-xs sm:text-sm font-extrabold text-teal-900 dark:text-teal-200 truncate">اختبر مستواك (دقيقتان)</div>
              <div class="text-[11px] font-semibold text-teal-700/80 dark:text-teal-300/75 truncate">حدّد نقطة البداية المناسبة لمستواك بسرعة</div>
            </div>
          </div>
          <button type="button" onclick="dismissPlacementBanner(event)" class="w-7 h-7 rounded-lg bg-teal-500/15 text-teal-700 dark:text-teal-300 text-sm font-extrabold shrink-0" aria-label="إغلاق التنبيه">×</button>
        </div>
      ` : '')}

      <div id="gIndexBody" class="space-y-2.5">
        ${renderGrammarAccordionList()}
      </div>

      ${renderPlacementModal()}
    </div>
  `;
}
