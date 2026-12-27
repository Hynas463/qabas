/*************************************************************************
 * 1. APP METADATA & CONSTANTS (Version shown EXCLUSIVELY in Settings->About)
 *************************************************************************/
const APP_NAME = 'قبس';
const APP_VERSION = 'v1.9.1';
const APP_BUILD = 'v80';
const APP_DISPLAY_VERSION = `${APP_VERSION} (${APP_BUILD})`;
const PAGE_SIZE = 25;

// Optional Supabase Cloud Sync (Email OTP — 6 digits).
// Leave empty to keep Qabas in 100% offline-only safe mode without errors.
// Note: SUPABASE_PUBLISHABLE_KEY was previously known as SUPABASE_ANON_KEY.
const SUPABASE_URL = 'https://aiclwzpqthxgdkviuqyt.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_e01rp7R-Fgi_7V1sBCWZ2Q_DfU13cgJ';
const SUPABASE_SYNC_TABLE = 'qabas_user_sync';

const LS_KEYS = {
  items: 'qabas_items_v3',
  progress: 'qabas_progress_v3',
  settings: 'qabas_settings_v3',
  stats: 'qabas_stats_v3',
  apiKey: 'qabas_gemini_api_key',
  customSessions: 'qabas_custom_sessions_v1',
  contentVersion: 'qabas_content_version_v1',
  installedPacks: 'qabas_installed_packs',
  packsCatalogCache: 'qabas_packs_catalog_v1',
  audioMapCache: 'qabas_audio_map_v1',
  installBannerDismissed: 'qabas_install_banner_dismissed',
  supabaseSync: 'qabas_supabase_sync_v1',
  migration122: 'qabas_migration_v122_done',
  reviewDirection: 'qabas_review_direction_v1',
  reviewMode: 'qabas_review_mode_v1',
  speechRate: 'qabas_speech_rate_v1',
  roleplayAutoAdvance: 'qabas_roleplay_auto_advance_v1',
  roleplayHandsFree: 'qabas_roleplay_hands_free_v1',
  mnemonics: 'qabas_mnemonics_v1',
  retentionLog: 'qabas_retention_log_v1'
};

const DEFAULT_RELEASE_NOTES = [
  'v1.9.1 — تبسيط واجهة القواعد إلى شاشتين: فهرس مجموعات قابل للطي مع بحث سريع وفلاتر مستوى (A1–C1) وشريط تقدّم واختبار نهاية المجموعة، وشاشة درس موحّدة تتبدّل بسلاسة إلى تمرين متسلسل من 3 أسئلة مع حفظ الإتقان.',
  'v1.9.0 — تأسيس قسم القواعد المصغّرة (Micro-Grammar): 6 تصنيفات ثابتة، بطاقات قواعد بشرائح صيغ ملوّنة وأمثلة (إثبات/نفي/سؤال) مع الاستماع، و3 تمارين تفاعلية بضغطة واحدة (إكمال، ترتيب الكلمات، اكتشف الخطأ).',
  'v1.8.1 — أساس الميكروفون للتظليل وتمثيل الدور: وحدة speech.js المعزولة للتعرّف الصوتي وتسجيل الصوت محلياً، تبديل «إظهار نصّي / إخفاء نصّي» في المحادثات، تقييم النطق كلمةً بكلمة مع نسبة الدقة، وزر ميكروفون مدمج على بطاقات الجمل.',
  'v1.8.0 — تنظيف واجهة الكلمات (زر تصفية منسدل، طيّ الفئات الفارغة، وتبديل حسب الموضوع/المستوى A1–C1)، إزالة تكرار زر السرعة، تمرير أفقي سلس لوسوم المواضيع على سطح المكتب، وترقية قسم المحادثات بفئات موحّدة وتشغيل الكل وتمثيل الدور.',
  'v1.7.0 — ترقية قسم الكلمات: 10 فئات كبرى موحّدة مع شريط تقدّم، فلاتر المستوى (A1–C1) ونوع الكلمة، شارات المستوى والنوع والمثال السياقي على البطاقات، ومزامنة تخصيص الجلسة ونموذج إضافة/تعديل الكلمة.',
  'v1.6.0 — إعادة تسمية فئة «الآراء والنقاش والمواقف»، تحديث برومبت JSON الشامل، زر سرعة 0.75x/1x للتظليل، إعدادات ثبات FSRS (85%/90%/95%)، هدف يومي وتوقّع أسبوعي وإدارة البطاقات الصعبة.',
  'v1.5.1 — ربط المواضيع المتبقية بالفئات الكبرى، توحيد فئات الجمل في تخصيص الجلسة وإضافة/تعديل العناصر، تحسين أزرار شريط المراجعة، وتنعيم الحركات مع دعم تقليل الحركة.',
  'v1.5.0 — ترقية خوارزمية المراجعة المتباعدة إلى FSRS، وتنظيم الجمل في 10 تصنيفات رئيسية مع بحث وأشرطة تقدّم، ودعم المعاني المتعددة للبطاقة الواحدة، وتبديل اتجاه المراجعة (AR ← EN).',
  'v1.4.0 — المزامنة السحابية الاختيارية عبر الإيميل (Supabase Email OTP بـ 6 أرقام) للبطاقات المخصصة وتقدّم SM-2 مع بقاء الصوتيات محلية.',
  'v1.4.0 — مشاركة وتصدير أي قسم أو تصنيف مخصّص كملف JSON نظيف، مع إظهار قبس في قائمة «مشاركة» على أندرويد للاستيراد المباشر.',
  'v1.3.2 — إعادة ترتيب الإعدادات ونقل خيارات المطور خلف 7 نقرات ورمز PIN، مع ملف شخصي مدمج وتبويب الحساب في القائمة الجانبية.',
  'v1.3.2 — دعم اللهجتين (en-GB و en-US) مع زر «تنزيل اللهجة» ودليل إنشاء بطاقات JSON الخاصة بالتصنيف التلقائي.'
];

const IDB_NAME = 'qabas_audio_db_v3';
const IDB_AUDIO_STORE = 'audioFiles';
const IDB_TTS_STORE = 'ttsCache';

const SECTION_META = {
  sentences: { label: 'الجمل', subtitle: 'العبارات اليومية', icon: '💬', color: 'teal' },
  words:     { label: 'الكلمات', subtitle: 'المفردات الأساسية', icon: '📘', color: 'indigo' },
  dialogues: { label: 'المحادثات', subtitle: 'الحوارات الواقعية', icon: '🗣️', color: 'amber' },
  tenses:    { label: 'القواعد والترجمة', subtitle: 'التراكيب والأمثلة والترجمة', icon: '🧩', color: 'emerald' }
};

const SENTENCE_GROUPS = [
  { id: 'التعارف والتواصل الأساسي', label: 'التعارف والتواصل الأساسي', icon: '👋' },
  { id: 'الحياة اليومية والمنزل', label: 'الحياة اليومية والمنزل', icon: '🏠' },
  { id: 'السفر والمواصلات', label: 'السفر والمواصلات', icon: '✈️' },
  { id: 'الطعام والمطاعم والتسوّق', label: 'الطعام والمطاعم والتسوّق', icon: '🍽️' },
  { id: 'العمل والدراسة والمال', label: 'العمل والدراسة والمال', icon: '💼' },
  { id: 'الصحة والطوارئ والسلامة', label: 'الصحة والطوارئ والسلامة', icon: '🏥' },
  { id: 'المشاعر والعلاقات والمجتمع', label: 'المشاعر والعلاقات والمجتمع', icon: '🤝' },
  { id: 'التقنية والإنترنت والإعلام', label: 'التقنية والإنترنت والإعلام', icon: '💻' },
  { id: 'الترفيه والرياضة والهوايات', label: 'الترفيه والرياضة والهوايات', icon: '⚽' },
  { id: 'الآراء والنقاش والمواقف', label: 'الآراء والنقاش والمواقف', icon: '💭' }
];
const SENTENCE_GROUP_SET = new Set(SENTENCE_GROUPS.map(g => g.id));
const LEGACY_SENTENCE_GROUP_MAP = {
  'الآراء والنقاش والقواعد': 'الآراء والنقاش والمواقف'
};
function normalizeSentenceGroup(name) {
  const s = String(name || '').trim();
  return LEGACY_SENTENCE_GROUP_MAP[s] || s;
}
const SENTENCE_FALLBACK_GROUP = 'متنوع';
function resolveDialogueGroup(d) {
  if (!d) return SENTENCE_FALLBACK_GROUP;
  const direct = normalizeSentenceGroup(d.group);
  if (direct && SENTENCE_GROUP_SET.has(direct)) return direct;
  if (typeof resolveSentenceGroup === 'function') {
    const inferred = resolveSentenceGroup(d);
    if (inferred && SENTENCE_GROUP_SET.has(inferred)) return inferred;
  }
  const t = String(d.topic || '').trim();
  if (/دراسة|عمل|تخصص|مكتب|امتحان|جامعة|مال/.test(t)) return 'العمل والدراسة والمال';
  if (/مقهى|طعام|مطعم|تسو|قهوة/.test(t)) return 'الطعام والمطاعم والتسوّق';
  if (/سفر|مطار|فندق|مواصلات/.test(t)) return 'السفر والمواصلات';
  if (/صحة|طبيب|طوارئ|مستشفى/.test(t)) return 'الصحة والطوارئ والسلامة';
  if (/تعارف|تحية|تواصل/.test(t)) return 'التعارف والتواصل الأساسي';
  if (/منزل|حياة|يومية|روتين/.test(t)) return 'الحياة اليومية والمنزل';
  if (/مشاعر|علاقات|أصدقاء|مجتمع/.test(t)) return 'المشاعر والعلاقات والمجتمع';
  if (/تقنية|إنترنت|حاسوب|هاتف/.test(t)) return 'التقنية والإنترنت والإعلام';
  if (/ترفيه|رياضة|هوايات/.test(t)) return 'الترفيه والرياضة والهوايات';
  if (/رأي|نقاش|مواقف/.test(t)) return 'الآراء والنقاش والمواقف';
  return SENTENCE_FALLBACK_GROUP;
}

const WORD_GROUPS = [
  { id: 'الأشخاص والعائلة والمجتمع', label: 'الأشخاص والعائلة والمجتمع', icon: '👥' },
  { id: 'الجسم والصحة والملابس', label: 'الجسم والصحة والملابس', icon: '🩺' },
  { id: 'المنزل والأثاث والأدوات', label: 'المنزل والأثاث والأدوات', icon: '🛋️' },
  { id: 'الطعام والشراب والمطاعم', label: 'الطعام والشراب والمطاعم', icon: '🍽️' },
  { id: 'الطبيعة والحيوانات والطقس', label: 'الطبيعة والحيوانات والطقس', icon: '🌿' },
  { id: 'الجغرافيا والأماكن والسفر', label: 'الجغرافيا والأماكن والسفر', icon: '🗺️' },
  { id: 'العمل والدراسة والمال', label: 'العمل والدراسة والمال', icon: '💼' },
  { id: 'التقنية والإعلام والأشياء اليومية', label: 'التقنية والإعلام والأشياء اليومية', icon: '📱' },
  { id: 'الوقت والأرقام والقياس', label: 'الوقت والأرقام والقياس', icon: '⏱️' },
  { id: 'المشاعر والأفعال والصفات المجردة', label: 'المشاعر والأفعال والصفات المجردة', icon: '💡' }
];
const WORD_GROUP_SET = new Set(WORD_GROUPS.map(g => g.id));
const WORD_FALLBACK_GROUP = 'متنوع';
const WORD_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'];
const WORD_POS_OPTIONS = [
  { id: 'noun', label: 'اسم' },
  { id: 'verb', label: 'فعل' },
  { id: 'adj', label: 'صفة' },
  { id: 'adv', label: 'ظرف' }
];
const WORD_TOPIC_GROUP_FALLBACK = {
  'الأشخاص': 'الأشخاص والعائلة والمجتمع',
  'العائلة': 'الأشخاص والعائلة والمجتمع',
  'المجتمع': 'الأشخاص والعائلة والمجتمع',
  'التواصل': 'الأشخاص والعائلة والمجتمع',
  'التعارف': 'الأشخاص والعائلة والمجتمع',
  'التحيات': 'الأشخاص والعائلة والمجتمع',
  'العلاقات': 'الأشخاص والعائلة والمجتمع',
  'الجسم': 'الجسم والصحة والملابس',
  'الصحة': 'الجسم والصحة والملابس',
  'الملابس': 'الجسم والصحة والملابس',
  'الطب': 'الجسم والصحة والملابس',
  'المنزل': 'المنزل والأثاث والأدوات',
  'الأثاث': 'المنزل والأثاث والأدوات',
  'الأدوات': 'المنزل والأثاث والأدوات',
  'الحياة اليومية': 'المنزل والأثاث والأدوات',
  'الطعام': 'الطعام والشراب والمطاعم',
  'الشراب': 'الطعام والشراب والمطاعم',
  'المطاعم': 'الطعام والشراب والمطاعم',
  'التسوق': 'الطعام والشراب والمطاعم',
  'التسوّق': 'الطعام والشراب والمطاعم',
  'الطبيعة': 'الطبيعة والحيوانات والطقس',
  'الحيوانات': 'الطبيعة والحيوانات والطقس',
  'الطقس': 'الطبيعة والحيوانات والطقس',
  'الجغرافيا': 'الجغرافيا والأماكن والسفر',
  'الأماكن': 'الجغرافيا والأماكن والسفر',
  'السفر': 'الجغرافيا والأماكن والسفر',
  'المواصلات': 'الجغرافيا والأماكن والسفر',
  'العمل': 'العمل والدراسة والمال',
  'الدراسة': 'العمل والدراسة والمال',
  'مصطلحات الدراسة': 'العمل والدراسة والمال',
  'العمل والتخصص': 'العمل والدراسة والمال',
  'المال': 'العمل والدراسة والمال',
  'التقنية': 'التقنية والإعلام والأشياء اليومية',
  'الإعلام': 'التقنية والإعلام والأشياء اليومية',
  'الإنترنت': 'التقنية والإعلام والأشياء اليومية',
  'الأشياء اليومية': 'التقنية والإعلام والأشياء اليومية',
  'الوقت': 'الوقت والأرقام والقياس',
  'الأرقام': 'الوقت والأرقام والقياس',
  'القياس': 'الوقت والأرقام والقياس',
  'صفات': 'المشاعر والأفعال والصفات المجردة',
  'الصفات': 'المشاعر والأفعال والصفات المجردة',
  'أفعال': 'المشاعر والأفعال والصفات المجردة',
  'الأفعال': 'المشاعر والأفعال والصفات المجردة',
  'المشاعر': 'المشاعر والأفعال والصفات المجردة',
  'الظروف': 'المشاعر والأفعال والصفات المجردة'
};

function normalizeWordPos(rawPos) {
  const s = String(rawPos || '').trim().toLowerCase();
  if (!s) return '';
  if (s === 'noun' || s.startsWith('noun') || s === 'n' || s === 'n.' || s === 'اسم') return 'noun';
  if (s === 'verb' || s.startsWith('verb') || s === 'v' || s === 'v.' || s === 'فعل') return 'verb';
  if (s === 'adj' || s.startsWith('adj') || s === 'صفة') return 'adj';
  if (s === 'adv' || s.startsWith('adv') || s === 'ظرف') return 'adv';
  return s;
}

function getWordPosLabel(rawPos) {
  const norm = normalizeWordPos(rawPos);
  const found = WORD_POS_OPTIONS.find(o => o.id === norm);
  return found ? found.label : String(rawPos || '').trim();
}

function resolveWordGroup(card) {
  if (!card) return WORD_FALLBACK_GROUP;
  const direct = String(card.group || '').trim();
  if (direct) {
    if (WORD_GROUP_SET.has(direct)) return direct;
    if (WORD_TOPIC_GROUP_FALLBACK[direct]) return WORD_TOPIC_GROUP_FALLBACK[direct];
    return direct;
  }
  if (Array.isArray(card.meanings) && card.meanings.length) {
    const firstG = String(card.meanings[0]?.group || '').trim();
    if (firstG) {
      if (WORD_GROUP_SET.has(firstG)) return firstG;
      if (WORD_TOPIC_GROUP_FALLBACK[firstG]) return WORD_TOPIC_GROUP_FALLBACK[firstG];
      return firstG;
    }
  }
  const t = String(card.topic || '').trim();
  if (t && WORD_GROUP_SET.has(t)) return t;
  if (t && WORD_TOPIC_GROUP_FALLBACK[t]) return WORD_TOPIC_GROUP_FALLBACK[t];
  return WORD_FALLBACK_GROUP;
}
const SENTENCE_TOPIC_GROUP_FALLBACK = {
  'التحيات': 'التعارف والتواصل الأساسي',
  'التعارف': 'التعارف والتواصل الأساسي',
  'التواصل': 'التعارف والتواصل الأساسي',
  'البدء في المحادثة': 'التعارف والتواصل الأساسي',
  'انتهاء المحادثة والوداع': 'التعارف والتواصل الأساسي',
  'التواصل اليومي': 'التعارف والتواصل الأساسي',
  'الحياة اليومية': 'الحياة اليومية والمنزل',
  'المنزل': 'الحياة اليومية والمنزل',
  'السفر': 'السفر والمواصلات',
  'المواصلات': 'السفر والمواصلات',
  'الطعام': 'الطعام والمطاعم والتسوّق',
  'المطاعم': 'الطعام والمطاعم والتسوّق',
  'التسوق': 'الطعام والمطاعم والتسوّق',
  'التسوّق': 'الطعام والمطاعم والتسوّق',
  'العمل': 'العمل والدراسة والمال',
  'الدراسة': 'العمل والدراسة والمال',
  'المال': 'العمل والدراسة والمال',
  'جمل علمية وتعريفات': 'العمل والدراسة والمال',
  'الصحة': 'الصحة والطوارئ والسلامة',
  'الطوارئ': 'الصحة والطوارئ والسلامة',
  'المشاعر': 'المشاعر والعلاقات والمجتمع',
  'العلاقات': 'المشاعر والعلاقات والمجتمع',
  'التقنية': 'التقنية والإنترنت والإعلام',
  'الإنترنت': 'التقنية والإنترنت والإعلام',
  'الترفيه': 'الترفيه والرياضة والهوايات',
  'الرياضة': 'الترفيه والرياضة والهوايات',
  'الآراء': 'الآراء والنقاش والمواقف',
  'النقاش': 'الآراء والنقاش والمواقف',
  'المواقف': 'الآراء والنقاش والمواقف',
  'القواعد': 'الآراء والنقاش والمواقف',
  'الآراء والنقاش والقواعد': 'الآراء والنقاش والمواقف'
};

function getCardGroup(item) {
  if (!item) return SENTENCE_FALLBACK_GROUP;
  const direct = normalizeSentenceGroup(item.group);
  if (direct) return direct;
  if (Array.isArray(item.meanings) && item.meanings.length) {
    const firstG = normalizeSentenceGroup(item.meanings[0]?.group);
    if (firstG) return firstG;
  }
  const t = normalizeSentenceGroup(item.topic);
  if (t && SENTENCE_TOPIC_GROUP_FALLBACK[t]) return SENTENCE_TOPIC_GROUP_FALLBACK[t];
  if (t && SENTENCE_GROUP_SET.has(t)) return t;
  return SENTENCE_FALLBACK_GROUP;
}

function getCardGroups(item) {
  const out = new Set();
  if (!item) return [SENTENCE_FALLBACK_GROUP];
  const primary = getCardGroup(item);
  if (primary) out.add(primary);
  if (Array.isArray(item.meanings)) {
    item.meanings.forEach(m => {
      const g = normalizeSentenceGroup(m?.group);
      if (g) out.add(g);
    });
  }
  return Array.from(out);
}

function getCardTopicsInGroup(item, groupName) {
  if (!item) return [];
  const normTarget = normalizeSentenceGroup(groupName);
  const topics = new Set();
  if (Array.isArray(item.meanings) && item.meanings.length) {
    item.meanings.forEach(m => {
      if (!m) return;
      const g = normalizeSentenceGroup(m.group) || getCardGroup(item);
      if (g === normTarget) {
        const t = String(m.topic || item.topic || 'عام').trim() || 'عام';
        topics.add(t);
      }
    });
  }
  if (!topics.size && getCardGroup(item) === normTarget) {
    topics.add(String(item.topic || 'عام').trim() || 'عام');
  }
  return Array.from(topics);
}

function resolveCardMeanings(card, ctx = {}) {
  if (!card) return { primary: { msa: '', iraqi: '', topic: '', group: '' }, others: [] };
  const list = Array.isArray(card.meanings) && card.meanings.length
    ? card.meanings.filter(m => m && (m.msa || m.iraqi))
    : null;
  if (!list || !list.length) {
    return {
      primary: {
        msa: String(card.msa || ''),
        iraqi: String(card.iraqi || ''),
        topic: String(card.topic || ''),
        group: String(card.group || '')
      },
      others: []
    };
  }
  const ctxGroup = String(ctx?.group || '').trim();
  const ctxTopic = String(ctx?.topic || '').trim();
  let idx = -1;
  if (ctxGroup && ctxTopic) {
    idx = list.findIndex(m => String(m.group || '').trim() === ctxGroup && String(m.topic || '').trim() === ctxTopic);
  }
  if (idx < 0 && ctxTopic) {
    idx = list.findIndex(m => String(m.topic || '').trim() === ctxTopic);
  }
  if (idx < 0 && ctxGroup) {
    idx = list.findIndex(m => String(m.group || '').trim() === ctxGroup);
  }
  if (idx < 0) idx = 0;
  const primary = list[idx];
  const others = list.filter((_, i) => i !== idx);
  return {
    primary: {
      msa: String(primary.msa || card.msa || ''),
      iraqi: String(primary.iraqi || ''),
      topic: String(primary.topic || card.topic || ''),
      group: String(primary.group || card.group || '')
    },
    others
  };
}

function renderOtherMeaningsHtml(others) {
  if (!Array.isArray(others) || !others.length) return '';
  const showIraqi = (typeof settings === 'undefined' || settings.showIraqi !== false);
  return `
    <details class="qabas-other-meanings mt-2 text-right rounded-xl bg-slate-100/80 dark:bg-[#1c2840]/70 border border-slate-200 dark:border-[#24324a] px-3 py-2">
      <summary class="cursor-pointer text-[11px] font-extrabold text-teal-600 dark:text-teal-400 select-none">معانٍ أخرى (${others.length})</summary>
      <div class="mt-2 pt-2 border-t border-slate-200/70 dark:border-[#24324a] space-y-1.5">
        ${others.map(m => `
          <div class="text-xs space-y-0.5">
            ${(m.topic || m.group) ? `<span class="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200/80 dark:bg-[#131c2e] text-slate-500 dark:text-slate-300">${escapeHtml(m.topic || m.group)}</span>` : ''}
            <div class="font-bold text-slate-800 dark:text-slate-100">${escapeHtml(m.msa || '')}</div>
            ${showIraqi && m.iraqi ? `<div class="text-[11px] text-teal-600 dark:text-teal-400 font-semibold">${escapeHtml(m.iraqi)}</div>` : ''}
          </div>
        `).join('')}
      </div>
    </details>
  `;
}

// 6-color safe Tailwind opacity speaker palette for multi-speaker Chat-App UI
const SPEAKER_PALETTES = [
  {
    dot: 'bg-teal-500',
    bubble: 'bg-teal-500/15 border-teal-500/30',
    avatar: 'bg-teal-500 text-slate-950',
    name: 'text-teal-600 dark:text-teal-300',
    btnActive: 'bg-teal-500 text-slate-950 border-teal-500'
  },
  {
    dot: 'bg-indigo-500',
    bubble: 'bg-indigo-500/15 border-indigo-500/30',
    avatar: 'bg-indigo-500 text-white',
    name: 'text-indigo-600 dark:text-indigo-300',
    btnActive: 'bg-indigo-500 text-white border-indigo-500'
  },
  {
    dot: 'bg-amber-500',
    bubble: 'bg-amber-500/15 border-amber-500/30',
    avatar: 'bg-amber-500 text-slate-950',
    name: 'text-amber-600 dark:text-amber-300',
    btnActive: 'bg-amber-500 text-slate-950 border-amber-500'
  },
  {
    dot: 'bg-emerald-500',
    bubble: 'bg-emerald-500/15 border-emerald-500/30',
    avatar: 'bg-emerald-500 text-slate-950',
    name: 'text-emerald-600 dark:text-emerald-300',
    btnActive: 'bg-emerald-500 text-slate-950 border-emerald-500'
  },
  {
    dot: 'bg-rose-500',
    bubble: 'bg-rose-500/15 border-rose-500/30',
    avatar: 'bg-rose-500 text-white',
    name: 'text-rose-600 dark:text-rose-300',
    btnActive: 'bg-rose-500 text-white border-rose-500'
  },
  {
    dot: 'bg-sky-500',
    bubble: 'bg-sky-500/15 border-sky-500/30',
    avatar: 'bg-sky-500 text-slate-950',
    name: 'text-sky-600 dark:text-sky-300',
    btnActive: 'bg-sky-500 text-slate-950 border-sky-500'
  }
];

/*************************************************************************
 * 2. STARTER DATA (Exact specification)
 *************************************************************************/
const STARTER_ITEMS = {
  sentences: [],
  words: [],
  dialogues: [],
  tenses: []
};

/*************************************************************************
 * 3. STATE & STORAGE HELPERS
 *************************************************************************/
function localDateIso(d = new Date()) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
function todayIso() { return localDateIso(new Date()); }
function tomorrowIso() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return localDateIso(d);
}
function yesterdayIso() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return localDateIso(d);
}
function normalizeEnKey(str) {
  return String(str ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
}
function hasSm2Schedule(item) {
  if (!item || !item.id) return false;
  const p = progressMap[item.id];
  return !!(p && typeof p === 'object' && (p.due || p.dueAt));
}
function formatProgressDue(p, nowMs = Date.now()) {
  if (!p) return '-';
  if (typeof p.dueAt === 'number' && p.dueAt > 0) {
    if (p.dueAt > nowMs) {
      const mins = Math.max(1, Math.ceil((p.dueAt - nowMs) / 60000));
      return `خلال ${mins} د`;
    }
    return 'مستحقة الآن';
  }
  return p.due || '-';
}
function isCardNew(item) {
  if (!item) return false;
  if (item.status === 'new' || item.inReview === false) return true;
  return !hasSm2Schedule(item);
}
function getCardKindLabel(item) {
  if (!item) return '';
  const raw = item.kind !== undefined && item.kind !== null && String(item.kind).trim() !== ''
    ? item.kind
    : item.role;
  return String(raw ?? '').trim();
}
function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 2)} ${units[i]}`;
}
function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}
function safeJsonGet(key, fallback) {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; }
  catch { return fallback; }
}
function safeStorageSet(key, rawVal) {
  try {
    localStorage.setItem(key, String(rawVal));
    return true;
  } catch (err) {
    if (err && (err.name === 'QuotaExceededError' || err.code === 22 || err.code === 1014)) {
      if (typeof showToast === 'function') {
        showToast('مساحة التخزين ممتلئة — احذف بعض الصوتيات أو كاش النطق من شاشة التخزين', 4500);
      }
    } else if (typeof showToast === 'function') {
      showToast('تعذّر الحفظ محلياً.');
    }
    return false;
  }
}
function safeJsonSet(key, val) {
  try {
    return safeStorageSet(key, JSON.stringify(val));
  } catch (err) {
    console.warn('[Qabas Storage]', err);
    if (typeof showToast === 'function') showToast('تعذّر الحفظ محلياً.');
    return false;
  }
}
function safeDeepClone(value, fallback = null) {
  if (value === undefined || value === null) return fallback;
  try {
    return JSON.parse(JSON.stringify(value));
  } catch (err) {
    console.warn('[Qabas Clone]', err);
    return fallback;
  }
}
function fetchWithTimeout(url, options = {}, timeoutMs = 15000) {
  const ms = Number(timeoutMs);
  if (typeof AbortController !== 'function' || !Number.isFinite(ms) || ms <= 0) {
    return fetch(url, options);
  }
  const ctrl = new AbortController();
  const extSignal = options && options.signal;
  let onExtAbort = null;
  if (extSignal) {
    if (extSignal.aborted) {
      ctrl.abort(extSignal.reason);
    } else {
      onExtAbort = () => ctrl.abort(extSignal.reason);
      extSignal.addEventListener('abort', onExtAbort, { once: true });
    }
  }
  const timer = setTimeout(() => ctrl.abort(new Error(`Request timeout (${ms}ms)`)), ms);
  const merged = Object.assign({}, options, { signal: ctrl.signal });
  return fetch(url, merged).finally(() => {
    clearTimeout(timer);
    if (extSignal && onExtAbort) {
      try { extSignal.removeEventListener('abort', onExtAbort); } catch {}
    }
  });
}

(function bindQabasGlobalErrorSafetyNet() {
  if (typeof window === 'undefined' || window.__qabasGlobalErrorBound) return;
  window.__qabasGlobalErrorBound = true;
  let lastErrorToastAt = 0;
  const ERROR_TOAST_THROTTLE_MS = 8000;
  const notifyQuietly = () => {
    const now = Date.now();
    if (now - lastErrorToastAt < ERROR_TOAST_THROTTLE_MS) return;
    lastErrorToastAt = now;
    if (typeof showToast === 'function') {
      showToast('حدث خطأ غير متوقّع — يمكنك المتابعة أو تحديث الصفحة.', 3500);
    }
  };
  window.addEventListener('error', (event) => {
    console.error('[Qabas Error]', event?.error || event?.message || event);
    notifyQuietly();
  });
  window.addEventListener('unhandledrejection', (event) => {
    console.error('[Qabas UnhandledRejection]', event?.reason || event);
    notifyQuietly();
  });
})();

function fnv1aHash(str) {
  let h = 0x811c9dc5;
  const s = String(str || '').trim();
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = (h + (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24)) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

function buildTtsCacheKey(cardId, accent, text) {
  return `${cardId || 'tmp'}__${accent || 'en-US'}__${fnv1aHash(text)}`;
}

function estimateLocalStorageBytes() {
  let total = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      const v = localStorage.getItem(k);
      total += (k ? k.length : 0) + (v ? v.length : 0);
    }
  } catch {}
  return total * 2; // UTF-16 bytes approx
}

/*************************************************************************
 * 3b. DISSOLVED «academic» SECTION -> words/«مصطلحات الدراسة» + sentences/«جمل علمية وتعريفات»
 *************************************************************************/
const STUDY_TERMS_TOPIC = 'مصطلحات الدراسة';
const SCIENTIFIC_SENTENCES_TOPIC = 'جمل علمية وتعريفات';
const LEGACY_ACADEMIC_ALIASES = ['academic', 'الدراسة', 'الدراسة والتخصص', 'الدراسة والملخص'];

function looksLikeSentenceRow(row) {
  const en = String(row?.en || '').trim();
  if (!en) return false;
  if (row && row.pos && String(row.pos).trim()) return false;
  const wc = en.split(/\s+/).filter(Boolean).length;
  return /[.!?]$/.test(en) || wc >= 5;
}

// Returns { sec, topic } when rawSec points to the dissolved section, otherwise null.
function resolveLegacySection(rawSec, row) {
  const s = String(rawSec ?? '').trim();
  if (!LEGACY_ACADEMIC_ALIASES.includes(s)) return null;
  return looksLikeSentenceRow(row)
    ? { sec: 'sentences', topic: SCIENTIFIC_SENTENCES_TOPIC }
    : { sec: 'words', topic: STUDY_TERMS_TOPIC };
}

// Moves legacy items.academic into the new sub-topics (ids are preserved so progressMap / TTS keys keep matching).
function migrateLegacyAcademicItems(obj, seedScientific = false) {
  let changed = false;
  if (!obj || typeof obj !== 'object') return false;
  ['sentences', 'words', 'dialogues', 'tenses'].forEach(k => {
    if (!Array.isArray(obj[k])) { obj[k] = []; changed = true; }
  });
  const seen = new Set();
  ['sentences', 'words', 'tenses'].forEach(s => obj[s].forEach(it => seen.add(normalizeEnKey(it && it.en))));
  if (Array.isArray(obj.academic)) {
    obj.academic.forEach(it => {
      if (!it || !it.en) return;
      const k = normalizeEnKey(it.en);
      if (seen.has(k)) return;
      seen.add(k);
      const r = resolveLegacySection('academic', it);
      const moved = Object.assign({}, it, { topic: r.topic });
      if (it.topic && it.topic !== r.topic && !moved.origTopic) moved.origTopic = it.topic;
      obj[r.sec].push(moved);
    });
    delete obj.academic;
    changed = true;
  } else if ('academic' in obj) {
    delete obj.academic;
    changed = true;
  }
  return changed;
}

// Core app state (Anki-style: starts empty with no built-in seed cards)
const _storedItems = safeJsonGet(LS_KEYS.items, null);
let items = (_storedItems && typeof _storedItems === 'object' && !Array.isArray(_storedItems))
  ? _storedItems
  : JSON.parse(JSON.stringify(STARTER_ITEMS));
(function runAcademicMigration() {
  const changed = migrateLegacyAcademicItems(items, false);
  try { localStorage.setItem(LS_KEYS.migration122, '1'); } catch {}
  if (changed) safeJsonSet(LS_KEYS.items, items);
})();
let progressMap = safeJsonGet(LS_KEYS.progress, {});
const CEFR_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'];

function normalizeCefrLevels(val) {
  if (!Array.isArray(val) || !val.length) return [];
  const allowed = new Set();
  for (let i = 0; i < val.length; i++) {
    const lv = String(val[i] || '').trim().toUpperCase();
    if (CEFR_LEVELS.includes(lv)) allowed.add(lv);
  }
  if (allowed.size === 0 || allowed.size >= CEFR_LEVELS.length) return [];
  return CEFR_LEVELS.filter(lv => allowed.has(lv));
}

const COLOR_THEMES = ['default', 'sepia', 'emerald', 'midnight'];

function normalizeColorTheme(val) {
  const s = String(val || '').trim().toLowerCase();
  return COLOR_THEMES.includes(s) ? s : 'default';
}

const DEFAULT_SETTINGS = {
  theme: 'dark',
  colorTheme: 'default',
  dialect: 'en-US',
  geminiModel: 'gemini-2.5-flash-preview-tts',
  fontSize: 'normal',
  showPronAr: true,
  showIraqi: true,
  dailyReviewCap: 40,
  dailyGoal: 10,
  fsrsRetention: 0.90,
  audioFirstReview: false,
  contextualCloze: true,
  leechesClinic: true,
  autoListenDelaySec: 2,
  silentFallback: true,
  voicePref: { 'en-US': '', 'en-GB': '' },
  localTtsEnabled: true,
  dictationIgnorePunctuation: true,
  dictationScopeMode: 'all',
  dialogueHintMode: 'full',
  dialogueAutoAdvance: false,
  dialogueHandsFree: false,
  includeGrammarInReview: false,
  smartInterleaving: false,
  sfxEnabled: true,
  cefrLevels: []
};
let settings = Object.assign({}, DEFAULT_SETTINGS, safeJsonGet(LS_KEYS.settings, {}));
if ('dailyNewCap' in settings) delete settings.dailyNewCap;
settings.cefrLevels = normalizeCefrLevels(settings.cefrLevels);
settings.colorTheme = normalizeColorTheme(settings.colorTheme);

function getActiveCefrLevels() {
  return normalizeCefrLevels(settings && settings.cefrLevels);
}

function isCefrFilterActive() {
  return getActiveCefrLevels().length > 0;
}

function getCardCefrLevel(item) {
  if (!item || typeof item !== 'object') return '';
  const lv = String(item.level || item.cefr || '').trim().toUpperCase();
  return CEFR_LEVELS.includes(lv) ? lv : '';
}

function itemMatchesCefrFilter(item) {
  const active = getActiveCefrLevels();
  if (!active.length) return true;
  const lv = getCardCefrLevel(item);
  if (!lv) return true; // Keep unlabeled cards visible safely
  return active.includes(lv);
}

function getCefrFilterLabel(levels = getActiveCefrLevels()) {
  const clean = normalizeCefrLevels(levels);
  return clean.length ? clean.join(' + ') : 'الكل';
}

function cefrLevelDistance(level, activeLevels = getActiveCefrLevels()) {
  const idx = CEFR_LEVELS.indexOf(String(level || '').trim().toUpperCase());
  if (idx < 0 || !Array.isArray(activeLevels) || !activeLevels.length) return 99;
  let minD = 99;
  for (let i = 0; i < activeLevels.length; i++) {
    const aIdx = CEFR_LEVELS.indexOf(activeLevels[i]);
    if (aIdx >= 0) {
      const d = Math.abs(idx - aIdx);
      if (d < minD) minD = d;
    }
  }
  return minD;
}
let stats = Object.assign({
  streak: 1,
  lastStudyDate: todayIso(),
  reviewedToday: 0,
  newToday: 0,
  totalReviews: 0,
  history: {}
}, safeJsonGet(LS_KEYS.stats, {}));

let apiKey = '';
try { apiKey = localStorage.getItem(LS_KEYS.apiKey) || ''; } catch {}
let showApiKeyPlain = false;
let apiTestStatus = null; // { ok, code, title, detail }
let geminiBlockedUntil = 0;     // circuit-breaker after 401/403 (ms timestamp)
let webVoices = [];             // Web Speech voices discovered on this device
let voiceNoticeShown = {};      // one-time notices per accent
const LOCAL_TTS_URL = 'http://127.0.0.1:8765';
let localTts = { ok: null, checkedAt: 0, info: '' };
let localBatch = { running: false, cancel: false, msg: '', msgs: { 'en-US': '', 'en-GB': '' } };

// Navigation & UI state
let currentView = 'home'; // home, section, globalReview, archive, offline, settings, stats, favorites, privacy
let currentSection = 'sentences';
let currentSectionTab = 'study'; // study, review, fav
let activeDialogueId = null;
let activeDialogueTab = 'scene'; // scene, lines, words, phrases, focus
let shadowingTarget = 'none';
let roleplayHideText = false; // false = إظهار نصّي (default), true = إخفاء نصّي
let revealedShadowLines = new Set();
let revealedDialogueHintLines = new Set();
let speechEvalState = { activeKey: '', listening: false, recording: false, results: {} };
let roleplaySessionState = { dlgId: '', scores: {}, showSummary: false, weakQueue: null };
let dialogueSeqState = { playing: false, paused: false, waitingForRoleplay: false, dlgId: '', lineIdx: -1, runId: 0 };
let activeDialogueGroup = null;
let dialogueEmptyGroupsOpen = false;
let dialogueGroupSearch = '';
let dialogueLevelFilter = 'ALL';
let dialogueRenderLimit = 20;
let dialogueSearchDebounceTimer = null;

// Study & Pagination state (60/90/120Hz optimized)
let searchOpen = false;
let searchQuery = '';
let searchDebounceTimer = null;
let topicFilter = 'ALL_RANDOM';
let isShuffled = true;
let cachedShuffleKey = '';
let cachedShuffleIds = [];
let studyRenderLimit = PAGE_SIZE;
let searchRenderLimit = 25;
let studyModeView = 'topics'; // 'topics' | 'list'
let activeSentenceGroup = null;
let sentenceEmptyGroupsOpen = false;
let sentenceGroupSearch = '';
let sentenceLevelFilter = 'ALL';
let activeWordGroup = null;
let activeWordLevel = null;
let wordViewMode = 'group'; // 'group' | 'level'
let wordFiltersOpen = false;
let wordEmptyGroupsOpen = false;
let wordGroupSearch = '';
let wordLevelFilter = 'ALL';
let wordPosFilter = 'ALL';
let studyOrder = 'sequential'; // 'sequential' | 'random'
let studySession = {
  active: false,
  sec: 'sentences',
  group: '',
  topic: '',
  order: 'sequential',
  queueIds: [],
  idx: 0
};
let archiveRenderLimit = PAGE_SIZE;
let archiveSection = 'sentences';
let archiveTab = 'content'; // content, import, audio
let archiveSearchQuery = '';
let lastImportReport = null; // { sec, added, skipped, fileName }
let lastContentPackReport = null; // { mode, contentVersion, added, skipped, total, fileName }
let statsResetFilter = '';
let statsSelectedCards = new Set();
let settingsSubPage = null; // null | 'learning' | 'updates' | 'backup' | 'share' | 'audio' | 'appearance' | 'about'
let returnToSettings = false;
const SPEECH_RATE_STEPS = [0.5, 0.6, 0.75, 1, 1.25];
function normalizeSpeechRate(val) {
  const num = Number(val);
  if (!Number.isFinite(num) || num <= 0) return 1;
  let closest = SPEECH_RATE_STEPS[0];
  let bestDiff = Math.abs(num - closest);
  for (let i = 1; i < SPEECH_RATE_STEPS.length; i++) {
    const diff = Math.abs(num - SPEECH_RATE_STEPS[i]);
    if (diff < bestDiff) {
      bestDiff = diff;
      closest = SPEECH_RATE_STEPS[i];
    }
  }
  return closest;
}
function readStoredSpeechRate() {
  try {
    const raw = localStorage.getItem(LS_KEYS.speechRate);
    if (raw !== null && raw !== '') return normalizeSpeechRate(raw);
  } catch {}
  return 1;
}
function writeStoredSpeechRate(val) {
  const next = normalizeSpeechRate(val);
  speechRate = next;
  try { localStorage.setItem(LS_KEYS.speechRate, String(next)); } catch {}
  return next;
}
function getNextSpeechRate(current = speechRate) {
  const norm = normalizeSpeechRate(current);
  const idx = SPEECH_RATE_STEPS.indexOf(norm);
  return SPEECH_RATE_STEPS[(idx + 1) % SPEECH_RATE_STEPS.length];
}
let speechRate = readStoredSpeechRate();

// Review & SM-2 state
let reviewQueue = [];
let reviewIdx = 0;
let reviewFlipped = false;
let reviewUndoStack = [];
let autoRunId = 0;
let autoListenActive = false;
let autoListenPaused = false;
let autoListenTimer = null;

// Media & IndexedDB state
let db = null;
let audioList = [];
let ttsCachedKeys = new Set();
let ttsCacheStats = { count: 0, bytes: 0 };
let storageStatus = { persisted: false, usage: 0, quota: 0, supported: false };

let activeMiniAudioId = null;
let miniAudioObjectUrl = null;
let miniAudioRepeatCount = 0;
let activeTtsObjectUrl = null;
let ttsActiveBtnText = null;

// AI Modal state
let aiImageBase64 = null;
let aiImageMime = null;
let aiPreviewRows = [];
let aiTargetSection = 'words';
let imgEd = null; // image editor state (null when no image is loaded)

// Batch TTS Generator state
let batchState = {
  running: false,
  paused: false,
  cancelRequested: false,
  scope: 'all',
  total: 0,
  done: 0,
  skipped: 0,
  failed: 0,
  logs: []
};

let customSessions = (() => {
  const v = safeJsonGet(LS_KEYS.customSessions, []);
  return Array.isArray(v) ? v.filter(s => s && s.id && s.name) : [];
})();
let installedPacks = (() => {
  const v = safeJsonGet(LS_KEYS.installedPacks, {});
  return (v && typeof v === 'object' && !Array.isArray(v)) ? v : {};
})();
let pregenAudioMap = (() => {
  const v = safeJsonGet(LS_KEYS.audioMapCache, {});
  return (v && typeof v === 'object' && !Array.isArray(v)) ? v : {};
})();
let updatesState = {
  checking: false,
  offlineNotice: '',
  errorNotice: '',
  lastCheckedAt: '',
  catalog: safeJsonGet(LS_KEYS.packsCatalogCache, null),
  downloadingPackId: '',
  packFeedback: {}
};
let swWaitingWorker = null;
let swRegistrationRef = null;
let swBannerDismissed = false;
let swUpdateReloading = false;
let deferredInstallPrompt = null;
let pwaInstalledConfirmed = false;
let supabaseSyncState = Object.assign({
  email: '',
  userId: '',
  accessToken: '',
  refreshToken: '',
  expiresAt: 0,
  lastSyncAt: '',
  lastSummary: ''
}, safeJsonGet(LS_KEYS.supabaseSync, {}));
let supabaseSyncRuntime = {
  step: 'email', // 'email' | 'otp'
  pendingEmail: '',
  busy: false,
  errorMsg: '',
  infoMsg: ''
};
let reviewSessionActive = false;
let activeReviewScope = 'all';
function persistCustomSessions() { safeJsonSet(LS_KEYS.customSessions, customSessions); }
function persistInstalledPacks() { safeJsonSet(LS_KEYS.installedPacks, installedPacks); }
function persistSupabaseSyncState() { safeJsonSet(LS_KEYS.supabaseSync, supabaseSyncState); }

function persistItems() {
  safeJsonSet(LS_KEYS.items, items);
  if (typeof invalidateSentenceWordIndex === 'function') invalidateSentenceWordIndex();
}
function persistProgress() { safeJsonSet(LS_KEYS.progress, progressMap); }
function persistSettings() { safeJsonSet(LS_KEYS.settings, settings); }
function persistStats() { safeJsonSet(LS_KEYS.stats, stats); }

/*************************************************************************
 * LIVE CARD LINKING — LAZY INVERTED INDEX (Words -> Archive Sentences)
 *************************************************************************/
const SENTENCE_INDEX_STOPWORDS = new Set([
  'the', 'a', 'an', 'is', 'am', 'are', 'was', 'were', 'be', 'been', 'being',
  'to', 'of', 'in', 'on', 'for', 'with', 'and', 'or', 'but', 'at', 'by', 'from',
  'as', 'it', 'its', 'this', 'that', 'these', 'those', 'do', 'does', 'did',
  'have', 'has', 'had', 'i', 'you', 'he', 'she', 'we', 'they', 'me', 'him',
  'her', 'us', 'them', 'my', 'your', 'his', 'our', 'their', 'not', 'no', 'so',
  'if', 'can', 'will', 'would', 'could', 'should', 'may', 'might', 'must', 'shall'
]);

let _sentenceWordIndex = null;
let _sentenceByIdMap = null;
let _sentenceIndexRef = null;
let _sentenceIndexLen = -1;

let _wordLookupMap = null;
let _wordByIdMap = null;
let _wordLookupRef = null;
let _wordLookupLen = -1;

let _archiveByIdMap = null;
let _archiveIndexSig = '';
let _archiveSentsRef = null;
let _archiveWordsRef = null;
let _archiveDlgsRef = null;

function invalidateSentenceWordIndex() {
  _sentenceWordIndex = null;
  _sentenceByIdMap = null;
  _sentenceIndexRef = null;
  _sentenceIndexLen = -1;
  _wordLookupMap = null;
  _wordByIdMap = null;
  _wordLookupRef = null;
  _wordLookupLen = -1;
  _archiveByIdMap = null;
  _archiveIndexSig = '';
  _archiveSentsRef = null;
  _archiveWordsRef = null;
  _archiveDlgsRef = null;
}

function tokenizeSentenceWords(text) {
  const normalized = String(text || '').toLowerCase().replace(/[’`]/g, "'");
  const matches = normalized.match(/[a-z]+(?:'[a-z]+)?/g);
  if (!matches) return [];
  const out = [];
  for (let i = 0; i < matches.length; i++) {
    let tok = matches[i];
    if (tok.endsWith("'s") && tok.length > 2) tok = tok.slice(0, -2);
    if (tok.length > 1) out.push(tok);
  }
  return out;
}

function ensureSentenceWordIndex() {
  const list = Array.isArray(items?.sentences) ? items.sentences : [];
  if (_sentenceWordIndex && _sentenceIndexRef === list && _sentenceIndexLen === list.length) {
    return _sentenceWordIndex;
  }
  const index = new Map();
  const byId = new Map();
  for (let i = 0; i < list.length; i++) {
    const sent = list[i];
    if (!sent || !sent.id || !sent.en) continue;
    const sid = String(sent.id);
    byId.set(sid, sent);
    const tokens = tokenizeSentenceWords(sent.en);
    if (!tokens.length) continue;
    const seenInSent = new Set();
    for (let j = 0; j < tokens.length; j++) {
      const tok = tokens[j];
      if (SENTENCE_INDEX_STOPWORDS.has(tok) || seenInSent.has(tok)) continue;
      seenInSent.add(tok);
      let bucket = index.get(tok);
      if (!bucket) {
        bucket = [];
        index.set(tok, bucket);
      }
      bucket.push(sid);
    }
  }
  _sentenceWordIndex = index;
  _sentenceByIdMap = byId;
  _sentenceIndexRef = list;
  _sentenceIndexLen = list.length;
  return index;
}

function addSimpleInflections(base, outSet) {
  if (!base || base.length < 2 || SENTENCE_INDEX_STOPWORDS.has(base)) return;
  outSet.add(base);
  outSet.add(base + 's');
  outSet.add(base + 'es');
  outSet.add(base + 'ed');
  outSet.add(base + 'ing');
  if (base.length >= 3 && base.endsWith('e')) {
    outSet.add(base + 'd');
    outSet.add(base.slice(0, -1) + 'ing');
  }
  if (base.length >= 3 && /[^aeiou]y$/.test(base)) {
    const stem = base.slice(0, -1);
    outSet.add(stem + 'ies');
    outSet.add(stem + 'ied');
  }
  if (base.length >= 3 && /[aeiou][bcdfghjklmnpqrstvz]$/.test(base) && !/[aeiou]{2}[bcdfghjklmnpqrstvz]$/.test(base)) {
    const doubled = base + base[base.length - 1];
    outSet.add(doubled + 'ed');
    outSet.add(doubled + 'ing');
  }
}

function getWordMatchCriteria(wordItem) {
  const singleForms = new Set();
  const phrases = [];
  if (!wordItem) return { singleForms, phrases };

  const rawEn = String(typeof wordItem === 'string' ? wordItem : (wordItem.en || ''))
    .replace(/\([^)]*\)/g, ' ')
    .trim();
  const baseTokens = tokenizeSentenceWords(rawEn);

  if (baseTokens.length === 1) {
    addSimpleInflections(baseTokens[0], singleForms);
  } else if (baseTokens.length > 1) {
    const anchor = baseTokens.find(t => !SENTENCE_INDEX_STOPWORDS.has(t));
    if (anchor) {
      phrases.push({ tokens: baseTokens, anchor });
    }
  }

  const extraForms = Array.isArray(wordItem?.forms)
    ? wordItem.forms
    : (typeof wordItem?.forms === 'string' && wordItem.forms.trim()
      ? wordItem.forms.split(/[,،\n]+/)
      : []);

  for (let i = 0; i < extraForms.length; i++) {
    const fTokens = tokenizeSentenceWords(extraForms[i]);
    if (fTokens.length === 1) {
      if (!SENTENCE_INDEX_STOPWORDS.has(fTokens[0])) singleForms.add(fTokens[0]);
    } else if (fTokens.length > 1) {
      const anchor = fTokens.find(t => !SENTENCE_INDEX_STOPWORDS.has(t));
      if (anchor) phrases.push({ tokens: fTokens, anchor });
    }
  }

  return { singleForms, phrases };
}

function escapeRegexChars(str) {
  return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getRelatedSentencePriority(sent, nowMs, todayStr) {
  if (!sent || !sent.id) return 2;
  if (typeof isCardDue === 'function' && isCardDue(sent, nowMs, todayStr)) return 0;
  const p = (typeof progressMap === 'object' && progressMap) ? progressMap[sent.id] : null;
  if (p && !p.suspended) {
    const hasHistory =
      (typeof hasSm2Schedule === 'function' && hasSm2Schedule(sent)) ||
      (p.reps || 0) > 0 ||
      (p.lapses || 0) > 0 ||
      (typeof p.state === 'string' && p.state !== 'new');
    if (hasHistory) return 1;
  }
  return 2;
}

function getRelatedSentencesForWord(wordItem, limit = 3) {
  if (!wordItem) return [];
  const { singleForms, phrases } = getWordMatchCriteria(wordItem);
  if (!singleForms.size && !phrases.length) return [];

  const index = ensureSentenceWordIndex();
  const matchedIds = new Set();

  singleForms.forEach((form) => {
    const ids = index.get(form);
    if (!ids) return;
    for (let i = 0; i < ids.length; i++) matchedIds.add(ids[i]);
  });

  if (phrases.length) {
    for (let i = 0; i < phrases.length; i++) {
      const ph = phrases[i];
      const ids = index.get(ph.anchor);
      if (!ids || !ids.length) continue;
      const pattern = new RegExp(
        '(?:^|[^a-z])' + ph.tokens.map(escapeRegexChars).join("[^a-z']+") + '(?=[^a-z]|$)',
        'i'
      );
      for (let j = 0; j < ids.length; j++) {
        const sid = ids[j];
        if (matchedIds.has(sid)) continue;
        const sent = _sentenceByIdMap ? _sentenceByIdMap.get(sid) : null;
        if (sent && pattern.test(String(sent.en || '').replace(/[’`]/g, "'"))) {
          matchedIds.add(sid);
        }
      }
    }
  }

  if (!matchedIds.size) return [];

  const nowMs = Date.now();
  const todayStr = typeof todayIso === 'function' ? todayIso() : '';
  const scored = [];
  matchedIds.forEach((sid) => {
    const sent = _sentenceByIdMap ? _sentenceByIdMap.get(sid) : null;
    if (!sent) return;
    scored.push({
      sent,
      prio: getRelatedSentencePriority(sent, nowMs, todayStr),
      len: String(sent.en || '').trim().length
    });
  });

  scored.sort((a, b) => {
    if (a.prio !== b.prio) return a.prio - b.prio;
    if (a.len !== b.len) return a.len - b.len;
    return String(a.sent.id).localeCompare(String(b.sent.id));
  });

  const cap = (typeof limit === 'number' && Number.isFinite(limit) && limit > 0)
    ? Math.floor(limit)
    : scored.length;
  return scored.slice(0, cap).map(x => x.sent);
}

function highlightWordFormsInSentence(sentenceText, wordItem) {
  const raw = String(sentenceText || '');
  if (!raw) return '';
  const { singleForms, phrases } = getWordMatchCriteria(wordItem);
  const patterns = [];

  phrases.forEach((ph) => {
    patterns.push(ph.tokens.map(escapeRegexChars).join("[\\s\\-'’]+"));
  });
  Array.from(singleForms)
    .sort((a, b) => b.length - a.length)
    .forEach((form) => {
      patterns.push(escapeRegexChars(form));
    });

  if (!patterns.length) return escapeHtml(raw);

  const re = new RegExp(`(^|[^A-Za-z])(${patterns.join('|')})(?=[^A-Za-z]|$)`, 'gi');
  let result = '';
  let lastIdx = 0;
  let m;
  while ((m = re.exec(raw)) !== null) {
    const prefix = m[1] || '';
    const matched = m[2] || '';
    const matchStart = m.index + prefix.length;
    const matchEnd = matchStart + matched.length;
    if (matchStart > lastIdx) {
      result += escapeHtml(raw.slice(lastIdx, matchStart));
    }
    result += `<mark class="qabas-rel-mark">${escapeHtml(matched)}</mark>`;
    lastIdx = matchEnd;
    if (re.lastIndex === m.index) re.lastIndex++;
  }
  if (lastIdx < raw.length) {
    result += escapeHtml(raw.slice(lastIdx));
  }
  return result;
}

function buildClozeHtmlForSentence(sentenceText, wordItem) {
  const raw = String(sentenceText || '');
  if (!raw || !wordItem) return { html: escapeHtml(raw), matchedCount: 0 };
  const { singleForms, phrases } = getWordMatchCriteria(wordItem);
  const patterns = [];

  phrases.forEach((ph) => {
    patterns.push(ph.tokens.map(escapeRegexChars).join("[\\s\\-'’]+"));
  });
  Array.from(singleForms)
    .sort((a, b) => b.length - a.length)
    .forEach((form) => {
      patterns.push(escapeRegexChars(form));
    });

  if (!patterns.length) return { html: escapeHtml(raw), matchedCount: 0 };

  const re = new RegExp(`(^|[^A-Za-z])(${patterns.join('|')})(?=[^A-Za-z]|$)`, 'gi');
  let html = '';
  let lastIdx = 0;
  let matchedCount = 0;
  let m;
  while ((m = re.exec(raw)) !== null) {
    const prefix = m[1] || '';
    const matched = m[2] || '';
    const matchStart = m.index + prefix.length;
    const matchEnd = matchStart + matched.length;
    if (matchStart > lastIdx) {
      html += escapeHtml(raw.slice(lastIdx, matchStart));
    }
    html += '<span class="qabas-cloze-blank" aria-label="فراغ">_____</span>';
    matchedCount += 1;
    lastIdx = matchEnd;
    if (re.lastIndex === m.index) re.lastIndex++;
  }
  if (lastIdx < raw.length) {
    html += escapeHtml(raw.slice(lastIdx));
  }
  return { html, matchedCount };
}

function pickClozeSentenceForWord(wordItem, excludeId) {
  if (!wordItem) return null;
  const candidates = getRelatedSentencesForWord(wordItem, Infinity);
  if (!candidates.length) return null;

  const valid = [];
  for (let i = 0; i < candidates.length; i++) {
    const sent = candidates[i];
    if (!sent || !sent.en) continue;
    const res = buildClozeHtmlForSentence(sent.en, wordItem);
    if (res.matchedCount > 0) {
      valid.push({ sentence: sent, clozeHtml: res.html });
    }
  }
  if (!valid.length) return null;

  const excl = (excludeId !== undefined && excludeId !== null && String(excludeId) !== '')
    ? String(excludeId)
    : '';
  let pool = valid;
  if (excl && valid.length > 1) {
    const filtered = valid.filter((entry) => String(entry.sentence.id) !== excl);
    if (filtered.length) pool = filtered;
  }

  const picked = pool.length === 1
    ? pool[0]
    : pool[Math.floor(Math.random() * pool.length)];

  return {
    sentence: picked.sentence,
    clozeHtml: picked.clozeHtml,
    total: valid.length
  };
}

function renderRelatedSentencesHtml(wordItem, limit = 3) {
  if (!wordItem || !wordItem.id) return '';
  const allMatches = getRelatedSentencesForWord(wordItem, Infinity);
  if (!allMatches.length) return '';

  const shownCount = Math.min(allMatches.length, Math.max(1, Number(limit) || 3));
  const visible = allMatches.slice(0, shownCount);
  const remaining = allMatches.length - shownCount;
  const nextLimit = remaining <= 6 ? allMatches.length : shownCount + 5;

  return `
    <div class="qabas-related-box space-y-2 text-right" data-rel-word-id="${escapeAttr(wordItem.id)}" data-rel-limit="${shownCount}">
      <div class="flex items-center justify-between gap-2">
        <span class="text-[11px] font-extrabold text-slate-500 dark:text-slate-400">أمثلة من أرشيفك (${allMatches.length})</span>
      </div>
      <div class="space-y-1.5">
        ${visible.map((sent) => {
          const arText = (typeof resolveCardMeanings === 'function')
            ? (resolveCardMeanings(sent).primary.msa || resolveCardMeanings(sent).primary.iraqi || '')
            : String(sent.msa || sent.iraqi || '');
          const sentLv = typeof getCardCefrLevel === 'function'
            ? getCardCefrLevel(sent)
            : String(sent.level || sent.cefr || '').trim().toUpperCase();
          return `
            <div class="qabas-related-item flex items-start justify-between gap-2">
              <div class="min-w-0 flex-1 space-y-0.5">
                <div class="flex items-center gap-1.5 justify-end" dir="ltr">
                  <div class="en-text text-xs font-medium text-slate-800 dark:text-slate-100 leading-relaxed text-left flex-1 min-w-0">${highlightWordFormsInSentence(sent.en, wordItem)}</div>
                  ${sentLv ? `<span class="en-text px-1.5 py-0.5 rounded-md bg-teal-500/15 text-teal-600 dark:text-teal-400 text-[10px] font-extrabold shrink-0">${escapeHtml(sentLv)}</span>` : ''}
                </div>
                ${arText ? `<div class="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">${escapeHtml(arText)}</div>` : ''}
              </div>
              <button type="button" data-tts-id="${escapeAttr(sent.id)}" data-tts-text="${escapeAttr(sent.en)}" onclick="speakFromBtn(this)" class="w-8 h-8 rounded-lg bg-teal-500/15 text-teal-600 dark:text-teal-400 text-xs font-bold shrink-0" title="استماع للجملة">🔊</button>
            </div>
          `;
        }).join('')}
      </div>
      ${remaining > 0 ? `
        <button type="button" data-rel-word-id="${escapeAttr(wordItem.id)}" data-rel-next-limit="${nextLimit}" onclick="expandRelatedSentencesFromBtn(this)" class="w-full py-1.5 rounded-xl bg-slate-100 dark:bg-[#1c2840] hover:bg-slate-200/80 dark:hover:bg-[#24324a] text-[11px] font-extrabold text-teal-600 dark:text-teal-400 transition">عرض المزيد (+${remaining})</button>
      ` : ''}
    </div>
  `;
}

function expandRelatedSentencesFromBtn(el) {
  if (!el) return;
  const wordId = el.getAttribute('data-rel-word-id') || '';
  const nextLimit = Number(el.getAttribute('data-rel-next-limit')) || 8;
  const container = el.closest('.qabas-related-box');
  if (!wordId || !container) return;
  const wordItem = (items?.words || []).find(w => w && String(w.id) === String(wordId));
  if (!wordItem) return;
  container.outerHTML = renderRelatedSentencesHtml(wordItem, nextLimit);
}

/*************************************************************************
 * LIVE CARD LINKING (Phase 2) — LAZY WORD LOOKUP & INTERACTIVE TEXT
 *************************************************************************/
function ensureWordLookupMap() {
  const list = Array.isArray(items?.words) ? items.words : [];
  if (_wordLookupMap && _wordLookupRef === list && _wordLookupLen === list.length) {
    return _wordLookupMap;
  }
  const map = new Map();
  const byId = new Map();

  // Pass 1: exact base word forms first so base words take priority over inflections
  for (let i = 0; i < list.length; i++) {
    const w = list[i];
    if (!w || !w.id || !w.en) continue;
    byId.set(String(w.id), w);
    const rawEn = String(w.en).replace(/\([^)]*\)/g, ' ').trim();
    const baseTokens = tokenizeSentenceWords(rawEn);
    if (baseTokens.length === 1) {
      const base = baseTokens[0];
      if (base.length >= 2 && !SENTENCE_INDEX_STOPWORDS.has(base) && !map.has(base)) {
        map.set(base, w);
      }
    }
  }

  // Pass 2: inflections (s/es/ed/ing + rules) & explicit `forms`
  for (let i = 0; i < list.length; i++) {
    const w = list[i];
    if (!w || !w.id || !w.en) continue;
    const { singleForms } = getWordMatchCriteria(w);
    singleForms.forEach((form) => {
      if (form && form.length >= 2 && !SENTENCE_INDEX_STOPWORDS.has(form) && !map.has(form)) {
        map.set(form, w);
      }
    });
  }

  _wordLookupMap = map;
  _wordByIdMap = byId;
  _wordLookupRef = list;
  _wordLookupLen = list.length;
  return map;
}

function getWordItemById(wordId) {
  if (!wordId) return null;
  ensureWordLookupMap();
  return _wordByIdMap ? (_wordByIdMap.get(String(wordId)) || null) : null;
}

function renderInteractiveEnglishText(text) {
  const raw = String(text || '');
  if (!raw) return '';
  const lookup = ensureWordLookupMap();
  if (!lookup || !lookup.size) return escapeHtml(raw);

  const tokenRe = /[A-Za-z]+(?:['’][A-Za-z]+)*/g;
  let out = '';
  let lastIdx = 0;
  let m;
  while ((m = tokenRe.exec(raw)) !== null) {
    const start = m.index;
    const matched = m[0];
    const end = start + matched.length;
    if (start > lastIdx) {
      out += escapeHtml(raw.slice(lastIdx, start));
    }
    const touchesIdentChar =
      (start > 0 && /[0-9_]/.test(raw[start - 1])) ||
      (end < raw.length && /[0-9_]/.test(raw[end]));
    let wordItem = null;
    if (!touchesIdentChar) {
      const norm = matched.toLowerCase().replace(/’/g, "'");
      if (norm.length >= 2 && !SENTENCE_INDEX_STOPWORDS.has(norm)) {
        wordItem = lookup.get(norm) || null;
        if (!wordItem && norm.endsWith("'s") && norm.length > 3) {
          const stem = norm.slice(0, -2);
          if (!SENTENCE_INDEX_STOPWORDS.has(stem)) {
            wordItem = lookup.get(stem) || null;
          }
        }
      }
    }
    if (wordItem && wordItem.id) {
      out += `<span class="qabas-linked-word" role="button" tabindex="0" data-word-id="${escapeAttr(wordItem.id)}">${escapeHtml(matched)}</span>`;
    } else {
      out += escapeHtml(matched);
    }
    lastIdx = end;
  }
  if (lastIdx < raw.length) {
    out += escapeHtml(raw.slice(lastIdx));
  }
  return out;
}

function normalizeHintMode(mode) {
  return (mode === 'first_word' || mode === 'hidden') ? mode : 'full';
}

function formatTextByHintMode(text, mode) {
  const raw = String(text ?? '').trim();
  if (!raw) return '';
  const m = normalizeHintMode(mode);
  if (m === 'full') return escapeHtml(raw);
  if (m === 'hidden') {
    return '<span class="qabas-hint-hidden" aria-label="نص مخفي">•••••</span>';
  }
  const wordRe = /[A-Za-z0-9\u00C0-\u024F]+(?:['’\-][A-Za-z0-9\u00C0-\u024F]+)*/g;
  let out = '';
  let lastIdx = 0;
  let wordCount = 0;
  let match;
  while ((match = wordRe.exec(raw)) !== null) {
    const start = match.index;
    const matched = match[0];
    const end = start + matched.length;
    if (start > lastIdx) {
      out += escapeHtml(raw.slice(lastIdx, start));
    }
    if (wordCount === 0) {
      out += escapeHtml(matched);
    } else {
      out += '<span class="qabas-hint-blank">_____</span>';
    }
    wordCount += 1;
    lastIdx = end;
  }
  if (lastIdx < raw.length) {
    out += escapeHtml(raw.slice(lastIdx));
  }
  return out;
}

function renderHintLadderHtml(activeMode, handlerName, includeFull = true) {
  const curRaw = normalizeHintMode(activeMode);
  const cur = (!includeFull && curRaw === 'full') ? 'hidden' : curRaw;
  const safeFn = String(handlerName || '').replace(/[^A-Za-z0-9_$.]/g, '');
  const opts = includeFull
    ? [
        ['full', 'كامل'],
        ['first_word', 'الكلمة الأولى'],
        ['hidden', 'مخفي']
      ]
    : [
        ['first_word', 'الكلمة الأولى'],
        ['hidden', 'مخفي']
      ];
  return `
    <div class="qabas-hint-ladder" role="group" aria-label="تدرّج التلميحات">
      ${opts.map(([k, lbl]) => `
        <button type="button" data-hint-mode="${k}" onclick="${safeFn}('${k}')" aria-pressed="${cur === k ? 'true' : 'false'}" class="qabas-hint-btn ${cur === k ? 'is-active' : ''}">${lbl}</button>
      `).join('')}
    </div>
  `;
}

/*************************************************************************
 * LIVE CARD LINKING (Phase 3) — GRAMMAR LESSONS -> ARCHIVE ITEMS
 *************************************************************************/
function ensureArchiveByIdMap() {
  const sents = Array.isArray(items?.sentences) ? items.sentences : [];
  const words = Array.isArray(items?.words) ? items.words : [];
  const dlgs = Array.isArray(items?.dialogues) ? items.dialogues : [];
  const sig = `${sents.length}:${words.length}:${dlgs.length}`;
  if (
    _archiveByIdMap &&
    _archiveIndexSig === sig &&
    _archiveSentsRef === sents &&
    _archiveWordsRef === words &&
    _archiveDlgsRef === dlgs
  ) {
    return _archiveByIdMap;
  }
  const map = new Map();
  const sources = [
    ['sentences', sents],
    ['words', words],
    ['dialogues', dlgs]
  ];
  for (let s = 0; s < sources.length; s++) {
    const sec = sources[s][0];
    const list = sources[s][1];
    for (let i = 0; i < list.length; i++) {
      const it = list[i];
      if (!it || it.id == null) continue;
      const key = String(it.id).trim();
      if (key && !map.has(key)) {
        map.set(key, { sec, item: it });
      }
    }
  }
  _archiveByIdMap = map;
  _archiveIndexSig = sig;
  _archiveSentsRef = sents;
  _archiveWordsRef = words;
  _archiveDlgsRef = dlgs;
  return map;
}

function getArchiveItemById(itemId) {
  if (itemId == null) return null;
  const key = String(itemId).trim();
  if (!key) return null;
  const map = ensureArchiveByIdMap();
  return map.get(key) || null;
}

function getLinkedArchiveItemsForGrammar(grammarItem, limit = 5) {
  if (!grammarItem || !Array.isArray(grammarItem.linkedIds) || !grammarItem.linkedIds.length) {
    return [];
  }
  const cap = (typeof limit === 'number' && Number.isFinite(limit) && limit > 0)
    ? Math.floor(limit)
    : 5;
  const map = ensureArchiveByIdMap();
  if (!map.size) return [];

  const seen = new Set();
  const out = [];
  for (let i = 0; i < grammarItem.linkedIds.length; i++) {
    if (out.length >= cap) break;
    const rawId = grammarItem.linkedIds[i];
    if (rawId == null) continue;
    const key = String(rawId).trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const entry = map.get(key);
    if (entry && entry.item) {
      out.push(entry);
    }
  }
  return out;
}

/*************************************************************************
 * LEECH CLINIC — PERSONAL MNEMONICS & SIMILAR CARD DETECTION (v36)
 *************************************************************************/
let cardMnemonicsMap = (() => {
  const raw = safeJsonGet(LS_KEYS.mnemonics, {});
  return (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
})();

function persistCardMnemonics() {
  safeJsonSet(LS_KEYS.mnemonics, cardMnemonicsMap);
}

function getCardMnemonic(cardId) {
  const key = String(cardId ?? '').trim();
  if (!key) return '';
  const val = cardMnemonicsMap[key];
  return typeof val === 'string' ? val : '';
}

function setCardMnemonic(cardId, text) {
  const key = String(cardId ?? '').trim();
  if (!key) return '';
  const cleaned = String(text ?? '').trim().slice(0, 280);
  if (!cleaned) {
    delete cardMnemonicsMap[key];
  } else {
    cardMnemonicsMap[key] = cleaned;
  }
  persistCardMnemonics();
  return cleaned;
}

function _normalizeLeechText(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9'\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function _levenshteinDistance(a, b) {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  let prev = new Array(n + 1);
  let curr = new Array(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= n; j++) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      const del = prev[j] + 1;
      const ins = curr[j - 1] + 1;
      const sub = prev[j - 1] + cost;
      curr[j] = del < ins ? (del < sub ? del : sub) : (ins < sub ? ins : sub);
    }
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }
  return prev[n];
}

function _charBigramDice(a, b) {
  if (a.length < 2 || b.length < 2) return 0;
  const counts = new Map();
  let totalA = 0;
  for (let i = 0; i < a.length - 1; i++) {
    const bg = a.slice(i, i + 2);
    counts.set(bg, (counts.get(bg) || 0) + 1);
    totalA++;
  }
  let shared = 0;
  let totalB = 0;
  for (let i = 0; i < b.length - 1; i++) {
    const bg = b.slice(i, i + 2);
    const c = counts.get(bg) || 0;
    if (c > 0) {
      shared++;
      counts.set(bg, c - 1);
    }
    totalB++;
  }
  return (2 * shared) / (totalA + totalB);
}

function _scoreLeechSimilarity(normA, normB, sec) {
  if (!normA || !normB || normA === normB) return 0;
  const maxLen = Math.max(normA.length, normB.length);
  const minLen = Math.min(normA.length, normB.length);
  if (minLen < 3) return 0;

  if (sec === 'sentences') {
    const toksA = normA.split(' ').filter(Boolean);
    const toksB = normB.split(' ').filter(Boolean);
    if (toksA.length < 2 || toksB.length < 2) return 0;
    const setB = new Set(toksB);
    let shared = 0;
    for (let i = 0; i < toksA.length; i++) {
      if (setB.has(toksA[i])) shared++;
    }
    if (shared < 2) return 0;
    const tokenDice = (2 * shared) / (toksA.length + toksB.length);
    if (maxLen <= 120) {
      const levSim = 1 - (_levenshteinDistance(normA, normB) / maxLen);
      return (tokenDice * 0.55) + (levSim * 0.45);
    }
    return tokenDice;
  }

  if (Math.abs(normA.length - normB.length) > Math.max(3, Math.ceil(maxLen * 0.45))) return 0;
  const dist = _levenshteinDistance(normA, normB);
  const levSim = 1 - (dist / maxLen);
  const bigramSim = _charBigramDice(normA, normB);

  let pref = 0;
  while (pref < minLen && normA.charCodeAt(pref) === normB.charCodeAt(pref)) pref++;
  let suff = 0;
  while (suff < minLen && normA.charCodeAt(normA.length - 1 - suff) === normB.charCodeAt(normB.length - 1 - suff)) suff++;
  const edgeSim = Math.max(pref, suff) / maxLen;

  return (levSim * 0.65) + (bigramSim * 0.25) + (edgeSim * 0.10);
}

function findSimilarCardForLeech(targetItem, sectionHint = '') {
  if (!targetItem || typeof targetItem !== 'object') return null;
  const normTarget = _normalizeLeechText(targetItem.en);
  if (normTarget.length < 3) return null;

  let sec = (sectionHint === 'words' || sectionHint === 'sentences') ? sectionHint : '';
  if (!sec && targetItem.id != null) {
    const entry = typeof getArchiveItemById === 'function' ? getArchiveItemById(targetItem.id) : null;
    if (entry && (entry.sec === 'words' || entry.sec === 'sentences')) sec = entry.sec;
  }
  if (!sec) {
    sec = normTarget.split(' ').length <= 2 ? 'words' : 'sentences';
  }

  const pool = Array.isArray(items?.[sec]) ? items[sec] : [];
  if (!pool.length) return null;

  const targetIdStr = targetItem.id != null ? String(targetItem.id) : '';
  const threshold = sec === 'sentences' ? 0.55 : 0.58;
  let bestItem = null;
  let bestScore = threshold;

  for (let i = 0; i < pool.length; i++) {
    const cand = pool[i];
    if (!cand || (targetIdStr && String(cand.id) === targetIdStr)) continue;
    const normCand = _normalizeLeechText(cand.en);
    if (!normCand || normCand === normTarget) continue;
    const score = _scoreLeechSimilarity(normTarget, normCand, sec);
    if (score >= bestScore) {
      bestScore = score;
      bestItem = cand;
    }
  }
  return bestItem;
}

