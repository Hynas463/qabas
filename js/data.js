/*************************************************************************
 * 1. APP METADATA & CONSTANTS (Version shown EXCLUSIVELY in Settings->About)
 *************************************************************************/
const APP_NAME = 'قبس';
const APP_VERSION = 'v1.9.1';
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
  wifiSync: 'qabas_wifi_sync_v1',
  supabaseSync: 'qabas_supabase_sync_v1',
  migration122: 'qabas_migration_v122_done',
  reviewDirection: 'qabas_review_direction_v1',
  speechRate: 'qabas_speech_rate_v1'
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
  return `
    <details class="qabas-other-meanings mt-2 text-right rounded-xl bg-slate-100/80 dark:bg-[#1c2840]/70 border border-slate-200 dark:border-[#24324a] px-3 py-2">
      <summary class="cursor-pointer text-[11px] font-extrabold text-teal-600 dark:text-teal-400 select-none">معانٍ أخرى (${others.length})</summary>
      <div class="mt-2 pt-2 border-t border-slate-200/70 dark:border-[#24324a] space-y-1.5">
        ${others.map(m => `
          <div class="text-xs space-y-0.5">
            ${(m.topic || m.group) ? `<span class="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200/80 dark:bg-[#131c2e] text-slate-500 dark:text-slate-300">${escapeHtml(m.topic || m.group)}</span>` : ''}
            <div class="font-bold text-slate-800 dark:text-slate-100">${escapeHtml(m.msa || '')}</div>
            ${m.iraqi ? `<div class="text-[11px] text-teal-600 dark:text-teal-400 font-semibold">${escapeHtml(m.iraqi)}</div>` : ''}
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
  sentences: [
    { id: 's_1', en: "How's your day going so far?", msa: 'كيف يمضي يومك حتى الآن؟', iraqi: 'شلون ماشي يومك لحد هسه؟', pronAr: 'هاوز يور داي غو-إنغ سو فار؟', topic: 'التحيات', note: 'عبارة ودودة شائعة للسؤال عن سير اليوم.', favorite: true, inReview: true },
    { id: 's_2', en: "It's great to finally meet you.", msa: 'من الرائع أن ألتقي بك أخيراً.', iraqi: 'فرحان شفتك وأخيراً التقينا.', pronAr: 'إتس غريت تو فاي-نَ-لي ميت يو', topic: 'التحيات', note: 'تُستخدم عند اللقاء الأول بعد تواصل مسبق.', favorite: false, inReview: true },
    { id: 's_3', en: "I'm running a little behind schedule.", msa: 'أنا متأخر قليلاً عن موعدي.', iraqi: 'متأخر شوية على موعدي.', pronAr: 'آيم رَن-إنغ أ لِت-ل بي-هايند سكَج-وَل', topic: 'الحياة اليومية', note: 'صيغة مهذبة للاعتذار عن تأخر بسيط.', favorite: true, inReview: true },
    { id: 's_4', en: 'Could you give me a quick hand with this?', msa: 'هل يمكنك مساعدتي بسرعة في هذا؟', iraqi: 'تكدر تساعدني شوية بهاي الشغلة؟', pronAr: 'كُد يو غِف مي أ كوِك هاند وِذ ذِس؟', topic: 'الحياة اليومية', note: 'give a hand تعني المساعدة.', favorite: false, inReview: true },
    { id: 's_5', en: "Let's wrap up this part before noon.", msa: 'لنُنهِ هذا الجزء قبل الظهر.', iraqi: 'خل نخلص هذا الجزء قبل الظهر.', pronAr: 'لِتس راب أب ذِس بارت بي-فور نون', topic: 'العمل', note: 'wrap up فعل مركب يعني إتمام أو إنهاء.', favorite: false, inReview: true },
    { id: 's_6', en: "I'll send you the updated file shortly.", msa: 'سأرسل لك الملف المحدّث بعد قليل.', iraqi: 'هسه شوية وأدزلك الملف المعدّل.', pronAr: 'آيل سِند يو ذي أب-داي-تِد فايل شور-تلي', topic: 'العمل', note: 'shortly تعني خلال وقت قصير جداً.', favorite: false, inReview: true },
    { id: 's_7', en: 'Where can I catch the next bus?', msa: 'من أين يمكنني ركوب الحافلة التالية؟', iraqi: 'منين أكدر أركب الباص الجاي؟', pronAr: 'وير كان آي كاتش ذَ نِكست بَص؟', topic: 'السفر', note: 'نستخدم catch مع المواصلات العامة.', favorite: false, inReview: true },
    { id: 's_8', en: 'Is there a quiet place nearby to study?', msa: 'هل يوجد مكان هادئ قريب للدراسة؟', iraqi: 'أكو مكان هادئ قريب للدراسة؟', pronAr: 'إز ذير أ كواي-إت بليس نير-باي تو ستَ-دي؟', topic: 'السفر', note: 'nearby صفة وظرف بمعنى قريب من هنا.', favorite: false, inReview: true },
    { id: 's_sci_1', en: 'Porosity is the percentage of void space in a rock.', msa: 'المسامية هي نسبة الفراغات في الصخرة.', iraqi: 'المسامية هي نسبة الفراغات اللي بالصخرة.', pronAr: 'بو-رو-سِ-تي إز ذَ بَر-سِن-تِج أوف فويد سبيس إن أ روك', topic: 'جمل علمية وتعريفات', note: 'تعريف علمي بصيغة المضارع البسيط.', favorite: false, status: 'new', inReview: false },
    { id: 's_sci_2', en: 'An exothermic reaction releases energy as heat.', msa: 'التفاعل الطارد للحرارة يُطلق الطاقة على شكل حرارة.', iraqi: 'التفاعل الطارد للحرارة يطلّع طاقة بشكل حرارة.', pronAr: 'آن إك-سو-ثير-مِك ري-آك-شَن ري-لي-سِز إن-َر-جي آز هيت', topic: 'جمل علمية وتعريفات', note: 'جملة وصفية علمية.', favorite: false, status: 'new', inReview: false }
  ],
  words: [
    { id: 'w_1', en: 'Accurate', pos: 'adj', msa: 'دقيق', iraqi: 'مضبوط / دقيق', pronAr: 'آك-يُ-رَت', topic: 'صفات', note: 'Accurate measurements are essential in engineering.', favorite: true, inReview: true },
    { id: 'w_2', en: 'Approach', pos: 'noun/verb', msa: 'منهجية / يقترب', iraqi: 'طريقة / يتقرب', pronAr: 'أ-بروتْش', topic: 'العمل', note: 'We need a practical approach to this problem.', favorite: false, inReview: true },
    { id: 'w_3', en: 'Schedule', pos: 'noun/verb', msa: 'جدول زمني / يجدول', iraqi: 'جدول / يرتب موعد', pronAr: 'سكَج-وَل', topic: 'الحياة اليومية', note: 'Check your schedule before confirming the meeting.', favorite: false, inReview: true },
    { id: 'w_4', en: 'Consistent', pos: 'adj', msa: 'متّسق / ثابت', iraqi: 'ثابت ومستمر', pronAr: 'كَن-سِس-تَنت', topic: 'صفات', note: 'Consistent daily practice builds fluency.', favorite: true, inReview: true },
    { id: 'w_5', en: 'Efficient', pos: 'adj', msa: 'فعّال / كفؤ', iraqi: 'كفوء وسريع', pronAr: 'إ-فِش-َنت', topic: 'العمل', note: 'An efficient system saves time and energy.', favorite: false, inReview: true },
    { id: 'w_6', en: 'Confirm', pos: 'verb', msa: 'يؤكّد', iraqi: 'يأكد / يثبّت', pronAr: 'كَن-فيرم', topic: 'التواصل', note: 'Please confirm your attendance by email.', favorite: false, inReview: true },
    { id: 'w_7', en: 'Commute', pos: 'verb/noun', msa: 'يتنقل يومياً للعمل أو الدراسة', iraqi: 'الروحة والرجعة اليومية', pronAr: 'كَ-ميوت', topic: 'الحياة اليومية', note: 'My morning commute takes thirty minutes.', favorite: false, inReview: true },
    { id: 'w_8', en: 'Reliable', pos: 'adj', msa: 'موثوق', iraqi: 'ثقة / يُعتمد عليه', pronAr: 'ري-لاي-أ-بَل', topic: 'صفات', note: 'We rely on reliable data sources.', favorite: false, inReview: true },
    { id: 'a_1', en: 'Exothermic Reaction', pos: 'noun phrase', msa: 'تفاعل طارد للحرارة', iraqi: 'تفاعل يبعث حرارة', pronAr: 'إك-سو-ثير-مِك ري-آك-شَن', topic: 'مصطلحات الدراسة', note: 'Releases energy into the surroundings as heat.', favorite: false, inReview: true },
    { id: 'a_2', en: 'Hydrocarbon Reservoir', pos: 'noun phrase', msa: 'مكمن هيدروكربوني', iraqi: 'مكمن نفطي/غازي', pronAr: 'هاي-درو-كار-بَن رِز-َر-فوار', topic: 'مصطلحات الدراسة', note: 'A subsurface rock formation containing oil or gas.', favorite: true, inReview: true },
    { id: 'a_3', en: 'Porosity', pos: 'noun', msa: 'المسامية', iraqi: 'نسبة الفراغات بالصخرة', pronAr: 'بو-رو-سِ-تي', topic: 'مصطلحات الدراسة', note: 'Percentage of void space in a rock capable of holding fluids.', favorite: false, inReview: true },
    { id: 'a_4', en: 'Permeability', pos: 'noun', msa: 'النفاذية', iraqi: 'قابلية مرور السوائل عبر الصخرة', pronAr: 'بير-مي-أ-بِل-ِ-تي', topic: 'مصطلحات الدراسة', note: 'Measure of the ability of rock to transmit fluids.', favorite: false, inReview: true },
    { id: 'a_5', en: 'Viscosity', pos: 'noun', msa: 'اللزوجة', iraqi: 'ثخن/لزوجة السائل', pronAr: 'فِس-كو-سِ-تي', topic: 'مصطلحات الدراسة', note: 'A fluid\'s resistance to flow.', favorite: false, inReview: true },
    { id: 'a_6', en: 'Pressure Drop', pos: 'noun phrase', msa: 'انخفاض الضغط / هبوط الضغط', iraqi: 'نزول الضغط', pronAr: 'برِش-َر دروب', topic: 'مصطلحات الدراسة', note: 'The difference in total pressure between two points.', favorite: false, inReview: true },
    { id: 'a_7', en: 'Evaluate', pos: 'verb', msa: 'يُقيّم', iraqi: 'يقيّم بالأرقام والأدلة', pronAr: 'إ-فال-يو-إيت', topic: 'مصطلحات الدراسة', note: 'Assess the value, quality, or accuracy of results.', favorite: false, inReview: true },
    { id: 'a_8', en: 'Derive', pos: 'verb', msa: 'يشتق / يستنتج معادلة', iraqi: 'يشتق قانون أو نتيجة', pronAr: 'دي-رايف', topic: 'مصطلحات الدراسة', note: 'Obtain a formula or conclusion from a general principle.', favorite: false, inReview: true },
    { id: 'a_9', en: 'Justify', pos: 'verb', msa: 'يُبرّر / يقدّم دليلاً منطقياً', iraqi: 'يبرر بالمنطق والدليل', pronAr: 'جَس-تِ-فاي', topic: 'مصطلحات الدراسة', note: 'Provide clear evidence or reasoning to support a claim.', favorite: false, inReview: true }
  ],
  dialogues: [
    {
      id: 'd_1',
      title: 'Coffee Shop Small Talk',
      arabicTitle: 'حديث ودي في المقهى',
      group: 'الحياة اليومية والمنزل',
      topic: 'الحياة اليومية',
      level: 'A2',
      setting: 'مقهى هادئ في الصباح، يلتقي عمر وطارق صدفةً قبل بدء الدوام.',
      favorite: true,
      audioId: null,
      lines: [
        { speaker: 'A', name: 'Omar', en: "Hey Tariq! How's your day going so far?", ar: 'أهلاً طارق! كيف يمضي يومك حتى الآن؟' },
        { speaker: 'B', name: 'Tariq', en: "Pretty good, thanks! I'm grabbing a quick coffee before heading to the lab.", ar: 'جيد جداً، شكراً! آخذ قهوة سريعة قبل الذهاب إلى المختبر.' },
        { speaker: 'A', name: 'Omar', en: 'Same here. Are we still meeting at noon to review the data?', ar: 'وأنا كذلك. هل ما زلنا سنلتقي عند الظهر لمراجعة البيانات؟' },
        { speaker: 'B', name: 'Tariq', en: "Yes, let's confirm at eleven thirty just to be safe.", ar: 'نعم، لنؤكد الموعد عند الحادية عشرة والنصف احتياطاً.' }
      ],
      newWords: [
        { en: 'Grab', pos: 'verb', msa: 'يأخذ بسرعة', iraqi: 'ياخذ على السريع' },
        { en: 'Head to', pos: 'phrasal verb', msa: 'يتوجه إلى', iraqi: 'يتجه لـ / يروح لـ' }
      ],
      phrases: [
        { en: 'Same here.', msa: 'وأنا كذلك / نفس الشيء عندي.' },
        { en: 'Just to be safe.', msa: 'من باب الاحتياط.' }
      ],
      languageFocus: 'استخدام "grab a quick coffee" للتعبير الطبيعي عن طلب شيء بسرعة في الحياة اليومية.'
    },
    {
      id: 'd_2',
      title: 'Asking About Study Schedule',
      arabicTitle: 'السؤال عن جدول الدراسة',
      group: 'العمل والدراسة والمال',
      topic: 'الدراسة',
      level: 'A2',
      setting: 'زينب تسأل علياً عن خطة المراجعة قبل الامتحان.',
      favorite: false,
      audioId: null,
      lines: [
        { speaker: 'A', name: 'Zainab', gender: 'female', en: 'Do you have a consistent study schedule this week?', ar: 'هل لديك جدول دراسة ثابت هذا الأسبوع؟' },
        { speaker: 'B', name: 'Ali', gender: 'male', en: 'I try to review two chapters every evening right after my commute.', ar: 'أحاول مراجعة فصلين كل مساء مباشرةً بعد عودتي من الطريق.' },
        { speaker: 'A', name: 'Zainab', gender: 'female', en: 'That sounds very efficient. Could you share your summary notes?', ar: 'يبدو ذلك فعالاً جداً. هل يمكنك مشاركة ملاحظاتك الملخّصة؟' },
        { speaker: 'B', name: 'Ali', gender: 'male', en: "Of course! I'll send you the updated file shortly.", ar: 'بالتأكيد! سأرسل لك الملف المحدّث بعد قليل.' }
      ],
      newWords: [
        { en: 'Chapter', pos: 'noun', msa: 'فصل دراسي / باب في كتاب', iraqi: 'فصل / جابتر' },
        { en: 'Summary', pos: 'noun', msa: 'ملخص', iraqi: 'ملخص' }
      ],
      phrases: [
        { en: 'That sounds very efficient.', msa: 'يبدو هذا فعالاً جداً.' }
      ],
      languageFocus: 'المزج بين المضارع البسيط للعادات (I try to review) والمستقبل البسيط للوعود السريعة (I\'ll send).'
    },
    {
      id: 'd_3',
      title: 'Lab Team Check-in',
      arabicTitle: 'اجتماع سريع لفريق المختبر',
      group: 'العمل والدراسة والمال',
      topic: 'العمل والتخصص',
      level: 'B1',
      setting: 'ثلاثة أعضاء من الفريق (عمر، زينب، علي) يتفقدون العينات وقراءات الضغط قبل تسليم التقرير.',
      favorite: false,
      audioId: null,
      lines: [
        { speaker: 'A', name: 'Omar', gender: 'male', en: 'Good morning, everyone. Are the lab samples ready for testing?', ar: 'صباح الخير جميعاً. هل عينات المختبر جاهزة للاختبار؟' },
        { speaker: 'B', name: 'Zainab', gender: 'female', en: 'Yes, I labeled all six samples and double-checked the calibration.', ar: 'نعم، وضعتُ الملصقات على العينات الست وتحققتُ من المعايرة مرتين.' },
        { speaker: 'C', name: 'Ali', gender: 'male', en: 'Great work. I noticed a slight pressure drop on valve two earlier.', ar: 'عمل رائع. لاحظتُ انخفاضاً طفيفاً في الضغط على الصمام الثاني قبل قليل.' },
        { speaker: 'A', name: 'Omar', gender: 'male', en: "Let's record that reading carefully so our report stays accurate.", ar: 'لنسجّل هذه القراءة بعناية حتى يبقى تقريرنا دقيقاً.' },
        { speaker: 'B', name: 'Zainab', gender: 'female', en: "I'll update the spreadsheet while you both finish the final run.", ar: 'سأحدّث جدول البيانات بينما يُنهي كلاكما التشغيل النهائي.' },
        { speaker: 'C', name: 'Ali', gender: 'male', en: 'Perfect! We can submit the final report before noon.', ar: 'ممتاز! يمكننا تسليم التقرير النهائي قبل الظهر.' }
      ],
      newWords: [
        { en: 'Calibration', pos: 'noun', msa: 'معايرة', iraqi: 'معايرة / ضبط الجهاز' },
        { en: 'Valve', pos: 'noun', msa: 'صمام', iraqi: 'صمام / فالف' }
      ],
      phrases: [
        { en: 'Double-check', msa: 'يتحقق مرتين / يتأكد بدقة.' },
        { en: 'Final run', msa: 'التشغيل النهائي للاختبار.' }
      ],
      languageFocus: 'مثال حي لمحادثة ثلاثية (A، B، C) تُظهر استخدام "Let\'s" للاقتراح الجماعي و"while" لربط عملَين متزامنَين.'
    }
  ],
  tenses: [
    {
      id: 't_1',
      en: 'Present Simple',
      formula: 'Subject + V1 (s/es)',
      msa: 'المضارع البسيط: للعادات والحقائق اليومية.',
      iraqi: 'نستخدمه للروتين والشغلات الثابتة.',
      pronAr: 'برِز-َنت سِم-بَل',
      topic: 'الأزمنة الأساسية',
      note: 'أضف s للفعل مع he / she / it.',
      examples: [
        'I study English every morning.',
        'Water boils at 100 degrees Celsius.'
      ],
      favorite: false,
      inReview: true
    },
    {
      id: 't_2',
      en: 'Present Continuous',
      formula: 'Subject + am/is/are + V-ing',
      msa: 'المضارع المستمر: لحدث يقع الآن أو مؤقتاً.',
      iraqi: 'لشغلة جاي تصير هسه.',
      pronAr: 'برِز-َنت كَن-تِن-يو-وَس',
      topic: 'الأزمنة الأساسية',
      note: 'لا يُستخدم عادةً مع أفعال الحالة مثل know و believe.',
      examples: [
        'She is preparing the lab report right now.',
        'They are working on a new approach this week.'
      ],
      favorite: false,
      inReview: true
    },
    {
      id: 't_3',
      en: 'Past Simple',
      formula: 'Subject + V2 (ed / irregular)',
      msa: 'الماضي البسيط: لحدث اكتمل في وقت محدد بالماضي.',
      iraqi: 'لشغلة صارت وخلصت بالماضي.',
      pronAr: 'باست سِم-بَل',
      topic: 'الأزمنة الأساسية',
      note: 'يأتي مع كلمات مثل yesterday, last week, ago.',
      examples: [
        'We confirmed the schedule yesterday.',
        'He sent the updated file two hours ago.'
      ],
      favorite: false,
      inReview: true
    },
    {
      id: 't_4',
      en: 'Present Perfect',
      formula: 'Subject + have/has + V3',
      msa: 'المضارع التام: لحدث ماضٍ له أثر في الحاضر أو لم يُحدَّد وقته.',
      iraqi: 'شغلة صارت وبعد أثرها موجود هسه.',
      pronAr: 'برِز-َنت بير-فِكت',
      topic: 'الأزمنة الأساسية',
      note: 'يُستخدم كثيراً مع already, yet, just, ever.',
      examples: [
        'I have already checked the pressure readings.',
        'She has just finished her summary notes.'
      ],
      favorite: false,
      inReview: true
    },
    {
      id: 't_5',
      en: 'Future (will / going to)',
      formula: 'will + V1  |  am/is/are going to + V1',
      msa: 'المستقبل: will للقرارات السريعة والوعود، going to للخطط المسبقة.',
      iraqi: 'will للقرار السريع والوعد، وgoing to للشغلات المخطط لها.',
      pronAr: 'فيو-تْشَر (وِل / غو-إنغ تو)',
      topic: 'الأزمنة الأساسية',
      note: 'مهم التمييز بين الوعد اللحظي والخطة المعدّ لها مسبقاً.',
      examples: [
        "I'll send you the file shortly.",
        'We are going to review chapter four tomorrow.'
      ],
      favorite: false,
      inReview: true
    }
  ]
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
function safeJsonSet(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
    return true;
  } catch (err) {
    if (err && (err.name === 'QuotaExceededError' || err.code === 22 || err.code === 1014)) {
      showToast('مساحة التخزين ممتلئة — احذف بعض الصوتيات أو كاش النطق من شاشة التخزين', 4500);
    } else {
      showToast('تعذّر الحفظ محلياً.');
    }
    return false;
  }
}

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
  if (seedScientific) {
    const has = obj.sentences.some(x => x && x.topic === SCIENTIFIC_SENTENCES_TOPIC);
    if (!has) {
      STARTER_ITEMS.sentences.filter(x => x.topic === SCIENTIFIC_SENTENCES_TOPIC).forEach(x => {
        const k = normalizeEnKey(x.en);
        if (seen.has(k)) return;
        seen.add(k);
        obj.sentences.push(JSON.parse(JSON.stringify(x)));
        changed = true;
      });
    }
  }
  return changed;
}

// Core app state
let items = safeJsonGet(LS_KEYS.items, null) || JSON.parse(JSON.stringify(STARTER_ITEMS));
(function runAcademicMigration() {
  let done = true;
  try { done = localStorage.getItem(LS_KEYS.migration122) === '1'; } catch {}
  let changed = migrateLegacyAcademicItems(items, !done);
  // Non-destructively backfill optional pronAr onto existing starter cards in localStorage
  const starterPronMap = new Map();
  ['sentences', 'words', 'tenses'].forEach(sec => {
    (STARTER_ITEMS[sec] || []).forEach(st => {
      if (st && st.en && st.pronAr) starterPronMap.set(normalizeEnKey(st.en), st.pronAr);
    });
  });
  ['sentences', 'words', 'tenses'].forEach(sec => {
    (items[sec] || []).forEach(it => {
      if (!it || !it.en || (it.pronAr && String(it.pronAr).trim())) return;
      const p = starterPronMap.get(normalizeEnKey(it.en));
      if (p) { it.pronAr = p; changed = true; }
    });
  });
  // Non-destructively backfill optional speaker gender, group & level onto starter dialogues in localStorage
  (STARTER_ITEMS.dialogues || []).forEach(stDlg => {
    const curDlg = (items.dialogues || []).find(d => d && d.id === stDlg.id);
    if (!curDlg) return;
    if (stDlg.group && !curDlg.group) { curDlg.group = stDlg.group; changed = true; }
    if (stDlg.level && !curDlg.level) { curDlg.level = stDlg.level; changed = true; }
    if (!Array.isArray(curDlg.lines) || !Array.isArray(stDlg.lines)) return;
    curDlg.lines.forEach((line, idx) => {
      const stLine = stDlg.lines[idx];
      if (line && stLine && stLine.gender && !line.gender && normalizeEnKey(line.en) === normalizeEnKey(stLine.en)) {
        line.gender = stLine.gender;
        changed = true;
      }
    });
  });
  try { localStorage.setItem(LS_KEYS.migration122, '1'); } catch {}
  if (changed) safeJsonSet(LS_KEYS.items, items);
})();
let progressMap = safeJsonGet(LS_KEYS.progress, {});
let settings = Object.assign({
  theme: 'dark',
  dialect: 'en-US',
  geminiModel: 'gemini-2.5-flash-preview-tts',
  fontSize: 'normal',
  showPronAr: true,
  dailyReviewCap: 40,
  dailyNewCap: 15,
  dailyGoal: 10,
  fsrsRetention: 0.90,
  autoListenDelaySec: 2,
  silentFallback: true,
  voicePref: { 'en-US': '', 'en-GB': '' },
  localTtsEnabled: true,
  dictationIgnorePunctuation: true,
  dictationScopeMode: 'all'
}, safeJsonGet(LS_KEYS.settings, {}));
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
let speechEvalState = { activeKey: '', listening: false, recording: false, results: {} };
let roleplaySessionState = { dlgId: '', scores: {}, showSummary: false, weakQueue: null };
let dialogueSeqState = { playing: false, paused: false, waitingForRoleplay: false, dlgId: '', lineIdx: -1, runId: 0 };
let activeDialogueGroup = null;
let dialogueEmptyGroupsOpen = false;
let dialogueGroupSearch = '';
let dialogueLevelFilter = 'ALL';

// Study & Pagination state (60/90/120Hz optimized)
let searchOpen = false;
let searchQuery = '';
let searchDebounceTimer = null;
let topicFilter = 'ALL_RANDOM';
let isShuffled = true;
let cachedShuffleKey = '';
let cachedShuffleIds = [];
let studyRenderLimit = PAGE_SIZE;
let studyModeView = 'topics'; // 'topics' | 'list'
let activeSentenceGroup = null;
let sentenceGroupSearch = '';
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
let settingsSubPage = null; // null | 'updates' | 'wifiSync' | 'backup' | 'share' | 'dictation' | 'audio' | 'appearance' | 'about'
let returnToSettings = false;
let speechRate = (() => {
  try {
    const saved = Number(localStorage.getItem(LS_KEYS.speechRate));
    if (Number.isFinite(saved) && saved >= 0.5 && saved <= 2) return saved;
  } catch {}
  return 1;
})();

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
let wifiSyncConfig = Object.assign({
  serverUrl: '',
  pin: '',
  autoSync: false,
  autoSyncTouched: false,
  lastSyncAt: '',
  lastSummary: ''
}, safeJsonGet(LS_KEYS.wifiSync, {}));
let wifiSyncRuntime = {
  running: false,
  showPinPlain: false,
  statusOk: null,
  errorMsg: ''
};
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
function persistWifiSyncConfig() { safeJsonSet(LS_KEYS.wifiSync, wifiSyncConfig); }
function persistSupabaseSyncState() { safeJsonSet(LS_KEYS.supabaseSync, supabaseSyncState); }

function persistItems() { safeJsonSet(LS_KEYS.items, items); }
function persistProgress() { safeJsonSet(LS_KEYS.progress, progressMap); }
function persistSettings() { safeJsonSet(LS_KEYS.settings, settings); }
function persistStats() { safeJsonSet(LS_KEYS.stats, stats); }

