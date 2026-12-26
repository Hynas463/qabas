/*************************************************************************
 * 9. NAVIGATION, DRAWER, THEME & TOAST
 *************************************************************************/
let toastTimer = null;
function showToast(msg, ms = 2600) {
  const wrap = document.getElementById('toastWrapper');
  const box = document.getElementById('toastBox');
  if (!wrap || !box) return;
  box.textContent = msg;
  wrap.classList.remove('opacity-0', 'pointer-events-none');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { wrap.classList.add('opacity-0', 'pointer-events-none'); }, ms);
}

const USER_PROFILE_STORAGE_KEY = 'qabas_user_profile_v1';
const DEV_OPTS_STORAGE_KEY = 'qabas_dev_options_unlocked';
const DEV_PIN_STORAGE_KEY = 'qabas_dev_pin_v1';
const PUBLIC_ARCHIVE_FILTER_KEY = 'qabas_public_archive_topics_v1';
let devVersionTapCount = 0;
let devVersionTapTimer = null;
let pendingProfileAvatarData = null;
let publicPublishBusy = false;
let publicPublishMsg = '';

const AVATAR_GRADIENTS = [
  ['#14b8a6', '#0f766e', '#ccfbf1'],
  ['#0ea5e9', '#1d4ed8', '#e0f2fe'],
  ['#6366f1', '#4338ca', '#e0e7ff'],
  ['#8b5cf6', '#6d28d9', '#ede9fe'],
  ['#ec4899', '#be185d', '#fce7f3'],
  ['#f43f5e', '#be123c', '#ffe4e6'],
  ['#f97316', '#c2410c', '#ffedd5'],
  ['#f59e0b', '#b45309', '#fef3c7'],
  ['#10b981', '#047857', '#d1fae5'],
  ['#06b6d4', '#0e7490', '#cffafe'],
  ['#334155', '#0f172a', '#5eead4'],
  ['#a855f7', '#0ea5e9', '#f5f3ff']
];

const AVATAR_MOTIF_COUNT = 10; // 12 gradients x 10 motifs = 120 offline SVG avatars

function buildOfflineSvgAvatarDataUrl(paletteIdx, motifIdx, initialChar) {
  const pal = AVATAR_GRADIENTS[paletteIdx % AVATAR_GRADIENTS.length];
  const [c1, c2, fg] = pal;
  const gid = `g${paletteIdx}_${motifIdx}`;
  const ch = escapeHtml(Array.from(String(initialChar || 'ق').trim())[0] || 'ق');
  let shape = '';
  switch (motifIdx % AVATAR_MOTIF_COUNT) {
    case 0:
      shape = `<circle cx="48" cy="48" r="30" fill="${fg}" fill-opacity="0.16"/><text x="48" y="60" text-anchor="middle" font-family="system-ui,sans-serif" font-size="38" font-weight="800" fill="${fg}">${ch}</text>`;
      break;
    case 1:
      shape = `<path d="M56 22a26 26 0 1 0 18 44 21 21 0 1 1-18-44z" fill="${fg}" fill-opacity="0.92"/><circle cx="64" cy="30" r="3.5" fill="${fg}"/>`;
      break;
    case 2:
      shape = `<polygon points="48,18 56,37 77,39 61,52 66,73 48,62 30,73 35,52 19,39 40,37" fill="${fg}" fill-opacity="0.9"/>`;
      break;
    case 3:
      shape = `<polygon points="48,16 76,48 48,80 20,48" fill="${fg}" fill-opacity="0.22" stroke="${fg}" stroke-width="3"/><polygon points="48,30 64,48 48,66 32,48" fill="${fg}" fill-opacity="0.9"/>`;
      break;
    case 4:
      shape = `<path d="M22 30c9-4 18-3 26 3 8-6 17-7 26-3v38c-9-4-18-3-26 3-8-6-17-7-26-3V30z" fill="${fg}" fill-opacity="0.88"/><line x1="48" y1="33" x2="48" y2="71" stroke="${c2}" stroke-width="2.5"/>`;
      break;
    case 5:
      shape = `<circle cx="48" cy="48" r="31" fill="none" stroke="${fg}" stroke-width="3" stroke-opacity="0.45"/><circle cx="48" cy="48" r="20" fill="none" stroke="${fg}" stroke-width="3.5" stroke-opacity="0.75"/><circle cx="48" cy="48" r="9" fill="${fg}"/>`;
      break;
    case 6:
      shape = `<polygon points="48,16 74,31 74,65 48,80 22,65 22,31" fill="${fg}" fill-opacity="0.2" stroke="${fg}" stroke-width="3"/><text x="48" y="59" text-anchor="middle" font-family="system-ui,sans-serif" font-size="30" font-weight="800" fill="${fg}">${ch}</text>`;
      break;
    case 7:
      shape = `<path d="M16 66L38 36l14 18 10-12 18 24H16z" fill="${fg}" fill-opacity="0.9"/><circle cx="66" cy="28" r="8" fill="${fg}" fill-opacity="0.8"/>`;
      break;
    case 8:
      shape = `<path d="M48 16c9 14 18 23 18 35a18 18 0 1 1-36 0c0-12 9-21 18-35z" fill="${fg}" fill-opacity="0.88"/><circle cx="48" cy="53" r="6" fill="${c2}" fill-opacity="0.55"/>`;
      break;
    default:
      shape = `<path d="M14 42c11-9 23-9 34 0s23 9 34 0" fill="none" stroke="${fg}" stroke-width="5" stroke-linecap="round"/><path d="M14 58c11-9 23-9 34 0s23 9 34 0" fill="none" stroke="${fg}" stroke-width="5" stroke-linecap="round" stroke-opacity="0.65"/><circle cx="48" cy="26" r="6" fill="${fg}"/>`;
      break;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></linearGradient></defs><rect width="96" height="96" rx="48" fill="url(#${gid})"/>${shape}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function renderProfileAvatarGalleryHtml(initialChar) {
  const buttons = [];
  for (let p = 0; p < AVATAR_GRADIENTS.length; p++) {
    for (let m = 0; m < AVATAR_MOTIF_COUNT; m++) {
      const url = buildOfflineSvgAvatarDataUrl(p, m, initialChar);
      const isSelected = pendingProfileAvatarData === url;
      buttons.push(`<button type="button" data-avatar-tile="${p}_${m}" onclick="selectOfflineSvgAvatar(${p},${m})" class="w-10 h-10 rounded-full overflow-hidden border-2 transition active:scale-95 ${isSelected ? 'border-teal-400 ring-2 ring-teal-400/50' : 'border-transparent hover:border-teal-400/60'}" title="شكل ${p * AVATAR_MOTIF_COUNT + m + 1}"><img src="${escapeAttr(url)}" alt="" class="w-full h-full object-cover" loading="lazy" /></button>`);
    }
  }
  return buttons.join('');
}

function selectOfflineSvgAvatar(paletteIdx, motifIdx) {
  const inp = document.getElementById('profileNameInput');
  const name = (inp?.value || 'متعلّم قبس').trim() || 'متعلّم قبس';
  const initial = Array.from(name)[0] || 'ق';
  pendingProfileAvatarData = buildOfflineSvgAvatarDataUrl(paletteIdx, motifIdx, initial);
  const prev = document.getElementById('profileModalAvatarPreview');
  if (prev) prev.innerHTML = `<img src="${escapeAttr(pendingProfileAvatarData)}" alt="" class="w-full h-full object-cover" />`;
  document.querySelectorAll('[data-avatar-tile]').forEach(btn => {
    const active = btn.getAttribute('data-avatar-tile') === `${paletteIdx}_${motifIdx}`;
    btn.classList.toggle('border-teal-400', active);
    btn.classList.toggle('ring-2', active);
    btn.classList.toggle('ring-teal-400/50', active);
    btn.classList.toggle('border-transparent', !active);
  });
}

function loadUserProfile() {
  try {
    const raw = JSON.parse(localStorage.getItem(USER_PROFILE_STORAGE_KEY) || '{}');
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      return {
        name: String(raw.name || '').trim().slice(0, 40) || 'متعلّم قبس',
        avatar: (typeof raw.avatar === 'string' && raw.avatar.startsWith('data:image/')) ? raw.avatar : ''
      };
    }
  } catch {}
  return { name: 'متعلّم قبس', avatar: '' };
}

function saveUserProfile(profile) {
  const clean = {
    name: String(profile?.name || '').trim().slice(0, 40) || 'متعلّم قبس',
    avatar: (typeof profile?.avatar === 'string' && profile.avatar.startsWith('data:image/')) ? profile.avatar : ''
  };
  safeJsonSet(USER_PROFILE_STORAGE_KEY, clean);
  updateDrawerProfileUi();
  return clean;
}

function updateDrawerProfileUi() {
  const prof = loadUserProfile();
  const nameEl = document.getElementById('drawerUserName');
  const avatarEl = document.getElementById('drawerUserAvatar');
  const syncDot = document.getElementById('drawerSyncDot');

  if (nameEl) nameEl.textContent = prof.name;
  if (avatarEl) {
    if (prof.avatar) {
      avatarEl.innerHTML = `<img src="${escapeAttr(prof.avatar)}" alt="" class="w-full h-full object-cover" />`;
    } else {
      const initial = Array.from(prof.name)[0] || 'ق';
      avatarEl.textContent = initial;
    }
  }
  if (syncDot) {
    const isSynced = !!(typeof supabaseSyncState !== 'undefined' && supabaseSyncState && supabaseSyncState.lastSyncAt && supabaseSyncState.accessToken);
    syncDot.textContent = isSynced ? '● متزامن' : '● محفوظ محلياً';
    syncDot.className = isSynced
      ? 'inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-teal-500/15 text-teal-600 dark:text-teal-400'
      : 'inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400';
  }
}

function openUserProfileModal() {
  const box = document.getElementById('modalBox');
  const overlay = document.getElementById('modalOverlay');
  if (!box || !overlay) return;
  const prof = loadUserProfile();
  pendingProfileAvatarData = prof.avatar;
  const initial = Array.from(prof.name)[0] || 'ق';

  box.innerHTML = `
    <div class="space-y-4">
      <div class="flex items-center justify-between">
        <h3 class="font-extrabold text-base">👤 الملف الشخصي</h3>
        <button type="button" onclick="closeModal()" class="w-8 h-8 rounded-lg bg-slate-100 dark:bg-[#1c2840] font-bold">✕</button>
      </div>
      <div class="flex flex-col items-center gap-2.5">
        <div id="profileModalAvatarPreview" class="w-20 h-20 rounded-full bg-teal-500/15 border-2 border-teal-500/40 text-teal-600 dark:text-teal-400 font-extrabold text-2xl flex items-center justify-center overflow-hidden">
          ${prof.avatar ? `<img src="${escapeAttr(prof.avatar)}" alt="" class="w-full h-full object-cover" />` : escapeHtml(initial)}
        </div>
        <div class="flex items-center gap-2">
          <label class="px-3 py-1.5 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 text-xs font-extrabold cursor-pointer">
            📷 اختيار صورة
            <input type="file" accept="image/*" onchange="handleProfileAvatarChange(event)" class="hidden" />
          </label>
          ${prof.avatar ? `<button type="button" onclick="clearProfileAvatar()" class="px-3 py-1.5 rounded-xl bg-rose-500/10 text-rose-500 text-xs font-extrabold">إزالة</button>` : ''}
        </div>
        <details id="profileAvatarGalleryDetails" class="w-full rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a] px-3 py-2">
          <summary class="cursor-pointer text-xs font-extrabold text-teal-600 dark:text-teal-400 flex items-center justify-between">
            <span>✨ أو اختر شكلاً جاهزاً</span>
            <span class="text-[10px] text-slate-400 font-bold">${AVATAR_GRADIENTS.length * AVATAR_MOTIF_COUNT} شكلاً</span>
          </summary>
          <div id="profileAvatarGalleryGrid" class="mt-2.5 max-h-44 overflow-y-auto grid grid-cols-6 gap-2 justify-items-center py-1 pr-1">
            ${renderProfileAvatarGalleryHtml(initial)}
          </div>
        </details>
      </div>
      <div class="space-y-1.5 text-xs font-bold">
        <label for="profileNameInput" class="block text-slate-600 dark:text-slate-300">الاسم</label>
        <input id="profileNameInput" type="text" maxlength="40" value="${escapeAttr(prof.name)}" placeholder="متعلّم قبس" class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a] text-sm font-bold focus:outline-none focus:border-teal-400" />
      </div>
      <div class="grid grid-cols-2 gap-2">
        <button type="button" onclick="closeModal()" class="py-2.5 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-xs font-extrabold">إلغاء</button>
        <button type="button" onclick="saveUserProfileFromModal()" class="py-2.5 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold">حفظ</button>
      </div>
    </div>
  `;
  overlay.classList.remove('hidden');
  pushNavOverlayHistory();
}

function handleProfileAvatarChange(event) {
  const file = event?.target?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      try {
        const size = 160;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        const minSide = Math.min(img.width, img.height);
        const sx = Math.floor((img.width - minSide) / 2);
        const sy = Math.floor((img.height - minSide) / 2);
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        pendingProfileAvatarData = canvas.toDataURL('image/jpeg', 0.82);
        const prev = document.getElementById('profileModalAvatarPreview');
        if (prev) prev.innerHTML = `<img src="${escapeAttr(pendingProfileAvatarData)}" alt="" class="w-full h-full object-cover" />`;
      } catch {
        showToast('تعذّر معالجة الصورة');
      }
    };
    img.src = String(reader.result || '');
  };
  reader.readAsDataURL(file);
}

function clearProfileAvatar() {
  pendingProfileAvatarData = '';
  const prev = document.getElementById('profileModalAvatarPreview');
  const inp = document.getElementById('profileNameInput');
  const name = (inp?.value || 'متعلّم قبس').trim() || 'متعلّم قبس';
  if (prev) prev.textContent = Array.from(name)[0] || 'ق';
}

function saveUserProfileFromModal() {
  const inp = document.getElementById('profileNameInput');
  const name = (inp?.value || '').trim().slice(0, 40) || 'متعلّم قبس';
  saveUserProfile({ name, avatar: pendingProfileAvatarData || '' });
  closeModal();
  showToast('تم حفظ الملف الشخصي ✓');
}

function isDevOptionsUnlocked() {
  try { return localStorage.getItem(DEV_OPTS_STORAGE_KEY) === '1'; } catch { return false; }
}

function isSha256Hex(val) {
  return /^[a-f0-9]{64}$/i.test(String(val || '').trim());
}

function sha256HexFallback(str) {
  const bytes = new TextEncoder().encode(str);
  const k = [
    0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
    0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
    0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
    0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
    0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
  ];
  const h = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
  const l = bytes.length;
  const bitLen = l * 8;
  const padLen = ((l + 9 + 63) >> 6) << 6;
  const buf = new Uint8Array(padLen);
  buf.set(bytes);
  buf[l] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(padLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(padLen - 4, bitLen >>> 0, false);
  const w = new Uint32Array(64);
  const rotr = (x, n) => (x >>> n) | (x << (32 - n));
  for (let i = 0; i < padLen; i += 64) {
    for (let j = 0; j < 16; j++) w[j] = view.getUint32(i + j * 4, false);
    for (let j = 16; j < 64; j++) {
      const s0 = rotr(w[j - 15], 7) ^ rotr(w[j - 15], 18) ^ (w[j - 15] >>> 3);
      const s1 = rotr(w[j - 2], 17) ^ rotr(w[j - 2], 19) ^ (w[j - 2] >>> 10);
      w[j] = (w[j - 16] + s0 + w[j - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let j = 0; j < 64; j++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (hh + S1 + ch + k[j] + w[j]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      hh = g; g = f; f = e; e = (d + t1) >>> 0;
      d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h[0]=(h[0]+a)>>>0; h[1]=(h[1]+b)>>>0; h[2]=(h[2]+c)>>>0; h[3]=(h[3]+d)>>>0;
    h[4]=(h[4]+e)>>>0; h[5]=(h[5]+f)>>>0; h[6]=(h[6]+g)>>>0; h[7]=(h[7]+hh)>>>0;
  }
  return h.map(x => x.toString(16).padStart(8, '0')).join('');
}

async function hashDevPinSha256(pin) {
  const normalized = String(pin || '').trim();
  if (!normalized) return '';
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(normalized));
      return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');
    }
  } catch {}
  return sha256HexFallback(normalized);
}

function getExpectedDevPin() {
  try {
    const saved = String(localStorage.getItem(DEV_PIN_STORAGE_KEY) || '').trim();
    if (saved) return saved;
  } catch {}
  return '';
}

function handleDevVersionTap() {
  if (isDevOptionsUnlocked()) {
    showToast('خيارات المطور مفتوحة بالفعل');
    return;
  }
  devVersionTapCount += 1;
  clearTimeout(devVersionTapTimer);
  devVersionTapTimer = setTimeout(() => { devVersionTapCount = 0; }, 2500);
  if (devVersionTapCount >= 7) {
    devVersionTapCount = 0;
    clearTimeout(devVersionTapTimer);
    openDevPinModal();
  } else if (devVersionTapCount >= 4) {
    showToast(`تبقّى ${7 - devVersionTapCount} نقرات لفتح خيارات المطور`, 1200);
  }
}

function openDevPinModal() {
  const box = document.getElementById('modalBox');
  const overlay = document.getElementById('modalOverlay');
  if (!box || !overlay) return;
  const hasExistingPin = !!getExpectedDevPin();
  box.innerHTML = `
    <div class="space-y-4">
      <div class="flex items-center justify-between">
        <h3 class="font-extrabold text-base">🔐 فتح خيارات المطور</h3>
        <button type="button" onclick="closeModal()" class="w-8 h-8 rounded-lg bg-slate-100 dark:bg-[#1c2840] font-bold">✕</button>
      </div>
      <div class="text-xs text-slate-500 dark:text-[#94a3b8] leading-relaxed">
        ${hasExistingPin ? 'أدخل رمز PIN لفتح خيارات المطور وأدوات الخادم المحلي.' : 'أدخل رمز PIN (4 إلى 16 رقماً) لتعيينه وفتح خيارات المطور.'}
      </div>
      <input id="devPinUnlockInput" type="password" dir="ltr" inputmode="numeric" maxlength="16" placeholder="••••••" class="en-text w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a] text-sm font-extrabold tracking-widest focus:outline-none focus:border-teal-400" />
      <div class="grid grid-cols-2 gap-2">
        <button type="button" onclick="closeModal()" class="py-2.5 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-xs font-extrabold">إلغاء</button>
        <button type="button" onclick="submitDevPinModal()" class="py-2.5 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold">فتح</button>
      </div>
    </div>
  `;
  overlay.classList.remove('hidden');
  pushNavOverlayHistory();
  setTimeout(() => {
    const inp = document.getElementById('devPinUnlockInput');
    if (inp) {
      inp.focus();
      inp.onkeydown = (e) => { if (e.key === 'Enter') submitDevPinModal(); };
    }
  }, 40);
}

async function submitDevPinModal() {
  const inp = document.getElementById('devPinUnlockInput');
  const entered = String(inp?.value || '').trim();
  if (entered.length < 4) {
    showToast('أدخل رمز PIN من 4 أرقام على الأقل');
    return;
  }
  const enteredHash = await hashDevPinSha256(entered);
  const expected = getExpectedDevPin();
  if (expected) {
    let matched = false;
    if (isSha256Hex(expected)) {
      matched = enteredHash === expected.toLowerCase();
    } else {
      const expectedHash = await hashDevPinSha256(expected);
      matched = enteredHash === expectedHash;
      if (matched) {
        try {
          const savedRaw = String(localStorage.getItem(DEV_PIN_STORAGE_KEY) || '').trim();
          if (savedRaw && !isSha256Hex(savedRaw)) {
            localStorage.setItem(DEV_PIN_STORAGE_KEY, enteredHash);
          }
        } catch {}
      }
    }
    if (!matched) {
      showToast('رمز PIN غير صحيح');
      return;
    }
  } else {
    try { localStorage.setItem(DEV_PIN_STORAGE_KEY, enteredHash); } catch {}
  }
  try { localStorage.setItem(DEV_OPTS_STORAGE_KEY, '1'); } catch {}
  closeModal();
  showToast('تم فتح خيارات المطور ✓');
  if (currentView === 'settings') render();
}

function lockDevOptions() {
  try { localStorage.removeItem(DEV_OPTS_STORAGE_KEY); } catch {}
  showToast('تم إخفاء خيارات المطور ✓');
  render();
}

const PUBLIC_ARCHIVE_SECTIONS = ['sentences', 'words', 'dialogues', 'tenses'];
let ownerArchiveToolsMsg = '';

function getPublicArchiveCategories(sec) {
  if (sec === 'sentences' || sec === 'dialogues') {
    return (typeof SENTENCE_GROUPS !== 'undefined' && Array.isArray(SENTENCE_GROUPS))
      ? SENTENCE_GROUPS.map(g => ({ id: g.id, label: g.label, icon: g.icon || '' }))
      : [];
  }
  if (sec === 'words') {
    return (typeof WORD_GROUPS !== 'undefined' && Array.isArray(WORD_GROUPS))
      ? WORD_GROUPS.map(g => ({ id: g.id, label: g.label, icon: g.icon || '' }))
      : [];
  }
  if (sec === 'tenses') {
    const base = (typeof GRAMMAR_CATEGORIES !== 'undefined' && Array.isArray(GRAMMAR_CATEGORIES))
      ? GRAMMAR_CATEGORIES.map(c => ({ id: c.id, label: c.label, icon: c.icon || '' }))
      : [];
    const seen = new Set(base.map(c => String(c.id).trim().toLowerCase()));
    const list = Array.isArray(items?.tenses) ? items.tenses : [];
    list.forEach(it => {
      if (!it) return;
      const ssotCat = resolvePublicArchiveGrammarCategory(it, true);
      if (ssotCat) return;
      const legacyId = String(it.category || it.group || it.topic || 'أخرى').trim() || 'أخرى';
      const low = legacyId.toLowerCase();
      if (!seen.has(low)) {
        seen.add(low);
        base.push({ id: legacyId, label: legacyId, icon: '🧩' });
      }
    });
    return base;
  }
  return [];
}

function resolvePublicArchiveGrammarCategory(it, ssotOnly = false) {
  const ssotCats = (typeof GRAMMAR_CATEGORIES !== 'undefined' && Array.isArray(GRAMMAR_CATEGORIES))
    ? GRAMMAR_CATEGORIES
    : [];
  if (!it) return '';
  const candidates = [it.category, it.group, it.topic].map(v => String(v || '').trim()).filter(Boolean);
  for (const val of candidates) {
    const low = val.toLowerCase();
    const byId = ssotCats.find(c => String(c.id).toLowerCase() === low);
    if (byId) return byId.id;
    const byLabel = ssotCats.find(c => String(c.label).toLowerCase() === low);
    if (byLabel) return byLabel.id;
  }
  const joined = candidates.join(' ');
  if (/أزمن|زمن|مضارع|ماضي|مستقبل|tense/i.test(joined)) return 'tenses';
  if (/تركيب|تكوين|جمل|سؤال|نفي|إثبات|structure|question/i.test(joined)) return 'sentence_structure';
  if (/ناقص|مشروط|modal|can|should|must|might/i.test(joined)) return 'modals';
  if (/أدوا|أسماء|أقسام الكلام|معدود|article|noun/i.test(joined)) return 'articles_nouns';
  if (/جر|ربط|روابط|preposition|conjunction/i.test(joined)) return 'prepositions';
  if (/شرط|مقارن|تفضيل|متقدم|conditional|clause|compar/i.test(joined)) return 'conditionals_clauses';
  if (ssotOnly) return '';
  return candidates[0] || 'أخرى';
}

function resolvePublicArchiveItemCategories(sec, it) {
  if (!it) return [];
  if (sec === 'sentences') {
    const groups = (typeof getCardGroups === 'function') ? getCardGroups(it) : [];
    const valid = groups.filter(g => typeof SENTENCE_GROUP_SET !== 'undefined' && SENTENCE_GROUP_SET.has(g));
    return [...new Set(valid)];
  }
  if (sec === 'dialogues') {
    const grp = (typeof resolveDialogueGroup === 'function') ? resolveDialogueGroup(it) : '';
    return (grp && typeof SENTENCE_GROUP_SET !== 'undefined' && SENTENCE_GROUP_SET.has(grp)) ? [grp] : [];
  }
  if (sec === 'words') {
    const grp = (typeof resolveWordGroup === 'function') ? resolveWordGroup(it) : '';
    return (grp && typeof WORD_GROUP_SET !== 'undefined' && WORD_GROUP_SET.has(grp)) ? [grp] : [];
  }
  if (sec === 'tenses') {
    const cat = resolvePublicArchiveGrammarCategory(it);
    return cat ? [cat] : [];
  }
  return [];
}

function getPublicArchiveCategoryCounts(sec) {
  const counts = new Map();
  const cats = getPublicArchiveCategories(sec);
  cats.forEach(c => counts.set(String(c.id).trim().toLowerCase(), 0));
  const list = Array.isArray(items?.[sec]) ? items[sec] : [];
  list.forEach(it => {
    const itemCats = resolvePublicArchiveItemCategories(sec, it);
    itemCats.forEach(catId => {
      const k = String(catId).trim().toLowerCase();
      if (counts.has(k)) counts.set(k, (counts.get(k) || 0) + 1);
    });
  });
  return counts;
}

function loadPublicArchiveFilter() {
  try {
    const raw = JSON.parse(localStorage.getItem(PUBLIC_ARCHIVE_FILTER_KEY) || '{}');
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      return {
        sections: (raw.sections && typeof raw.sections === 'object') ? raw.sections : {},
        topics: (raw.topics && typeof raw.topics === 'object') ? raw.topics : {}
      };
    }
  } catch {}
  return { sections: {}, topics: {} };
}

function savePublicArchiveFilter(filter) {
  safeJsonSet(PUBLIC_ARCHIVE_FILTER_KEY, filter);
}

function isPublicArchiveSectionEnabled(sec, filter) {
  const f = filter || loadPublicArchiveFilter();
  return f.sections?.[sec] !== false;
}

function isPublicArchiveTopicSelected(sec, catId, filter) {
  const f = filter || loadPublicArchiveFilter();
  if (f.sections?.[sec] === false) return false;
  const key = String(catId || '').trim().toLowerCase();
  if (!key) return false;
  return f.topics?.[sec]?.[key] !== false;
}

function togglePublicArchiveSection(sec, checked) {
  if (!PUBLIC_ARCHIVE_SECTIONS.includes(sec)) return;
  const f = loadPublicArchiveFilter();
  f.sections[sec] = !!checked;
  f.topics[sec] = {};
  const cats = getPublicArchiveCategories(sec);
  cats.forEach(c => {
    const key = String(c.id).trim().toLowerCase();
    f.topics[sec][key] = !!checked;
  });
  savePublicArchiveFilter(f);
  refreshPublicArchivePublisherBox();
}

function togglePublicArchiveTopic(sec, catId, checked) {
  if (!PUBLIC_ARCHIVE_SECTIONS.includes(sec)) return;
  const f = loadPublicArchiveFilter();
  if (!f.topics[sec] || typeof f.topics[sec] !== 'object') f.topics[sec] = {};
  const key = String(catId || '').trim().toLowerCase();
  if (!key) return;
  f.topics[sec][key] = !!checked;
  const cats = getPublicArchiveCategories(sec);
  const anyChecked = cats.some(c => {
    const k = String(c.id).trim().toLowerCase();
    return f.topics[sec][k] !== false;
  });
  f.sections[sec] = anyChecked;
  savePublicArchiveFilter(f);
  refreshPublicArchivePublisherBox();
}

function setAllPublicArchiveTopics(checked) {
  const f = loadPublicArchiveFilter();
  PUBLIC_ARCHIVE_SECTIONS.forEach(sec => {
    f.sections[sec] = !!checked;
    f.topics[sec] = {};
    const cats = getPublicArchiveCategories(sec);
    cats.forEach(c => {
      const key = String(c.id).trim().toLowerCase();
      f.topics[sec][key] = !!checked;
    });
  });
  savePublicArchiveFilter(f);
  refreshPublicArchivePublisherBox();
}

function buildSelectivePublicPackPayload() {
  const filter = loadPublicArchiveFilter();
  const cleanItems = { sentences: [], words: [], dialogues: [], tenses: [] };
  PUBLIC_ARCHIVE_SECTIONS.forEach(sec => {
    const list = Array.isArray(items?.[sec]) ? items[sec] : [];
    const secCats = getPublicArchiveCategories(sec);
    const allCatsSelected = isPublicArchiveSectionEnabled(sec, filter)
      && secCats.length > 0
      && secCats.every(c => isPublicArchiveTopicSelected(sec, c.id, filter));
    list.forEach(it => {
      const itemCats = resolvePublicArchiveItemCategories(sec, it);
      const isSelected = itemCats.length
        ? itemCats.some(catId => isPublicArchiveTopicSelected(sec, catId, filter))
        : allCatsSelected;
      if (!isSelected) return;
      const clean = sec === 'dialogues'
        ? (typeof sanitizePackDialogue === 'function' ? sanitizePackDialogue(it) : null)
        : (typeof sanitizePackCard === 'function' ? sanitizePackCard(it, sec) : null);
      if (clean) cleanItems[sec].push(clean);
    });
  });
  const topics = {};
  const counts = {};
  let total = 0;
  PUBLIC_ARCHIVE_SECTIONS.forEach(sec => {
    topics[sec] = [...new Set(cleanItems[sec].map(x => x.topic).filter(Boolean))];
    counts[sec] = cleanItems[sec].length;
    total += counts[sec];
  });
  counts.total = total;
  return {
    type: 'qabas-content-pack',
    app: APP_NAME,
    packId: 'public-pack',
    exportedAt: new Date().toISOString(),
    topics,
    counts,
    items: cleanItems
  };
}

function renderPublicArchivePublisherInner() {
  const filter = loadPublicArchiveFilter();
  const preview = buildSelectivePublicPackPayload();
  const totalAll = PUBLIC_ARCHIVE_SECTIONS.reduce((acc, s) => acc + ((items?.[s] || []).length), 0);

  const sectionsHtml = PUBLIC_ARCHIVE_SECTIONS.map(sec => {
    const meta = SECTION_META?.[sec] || { label: sec, icon: '📁' };
    const secCats = getPublicArchiveCategories(sec);
    const catCounts = getPublicArchiveCategoryCounts(sec);
    const secChecked = isPublicArchiveSectionEnabled(sec, filter) && secCats.some(c => isPublicArchiveTopicSelected(sec, c.id, filter));
    const secSelectedCount = preview.counts[sec] || 0;
    const secTotalCount = (items?.[sec] || []).length;

    const catsHtml = secCats.map(c => {
      const checked = isPublicArchiveTopicSelected(sec, c.id, filter);
      const cnt = catCounts.get(String(c.id).trim().toLowerCase()) || 0;
      return `
        <label class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer select-none transition ${checked ? 'bg-teal-500/15 border-teal-500/40 text-teal-700 dark:text-teal-300' : 'bg-slate-100 dark:bg-[#0b1220] border-slate-200 dark:border-[#24324a] text-slate-500 dark:text-slate-400'}">
          <input type="checkbox" class="accent-teal-500" data-sec="${escapeAttr(sec)}" data-topic="${escapeAttr(c.id)}" ${checked ? 'checked' : ''} onchange="togglePublicArchiveTopic(this.dataset.sec, this.dataset.topic, this.checked)" />
          <span>${c.icon ? `${escapeHtml(c.icon)} ` : ''}${escapeHtml(c.label)}</span>
          <span class="text-[10px] opacity-75">(${cnt})</span>
        </label>
      `;
    }).join('');

    return `
      <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a] space-y-2">
        <label class="flex items-center justify-between gap-2 cursor-pointer text-xs font-extrabold">
          <span class="inline-flex items-center gap-1.5">
            <input type="checkbox" class="accent-teal-500" data-sec="${escapeAttr(sec)}" ${secChecked ? 'checked' : ''} onchange="togglePublicArchiveSection(this.dataset.sec, this.checked)" />
            <span>${escapeHtml(meta.icon)} ${escapeHtml(meta.label)}</span>
          </span>
          <span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300">${secSelectedCount} / ${secTotalCount}</span>
        </label>
        <div class="flex flex-wrap gap-1.5">${catsHtml}</div>
      </div>
    `;
  }).join('');

  return `
    <div class="flex items-center justify-between gap-2 flex-wrap">
      <div class="font-extrabold text-xs sm:text-sm">📦 النشر الانتقائي للأرشيف العام</div>
      <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-600 dark:text-teal-400">${preview.counts.total} / ${totalAll} بطاقة</span>
    </div>
    <div class="text-[11px] leading-relaxed text-slate-500 dark:text-[#94a3b8]">حدد الأقسام والتصنيفات العامة للنشر داخل <span class="en-text font-bold">packs/</span> (بدون بيانات تقدّم SM-2). ما يُلغى تحديده يبقى خاصاً بك.</div>
    <div class="flex items-center gap-2">
      <button type="button" onclick="setAllPublicArchiveTopics(true)" class="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#1c2840] text-[11px] font-bold">تحديد الكل</button>
      <button type="button" onclick="setAllPublicArchiveTopics(false)" class="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#1c2840] text-[11px] font-bold">إلغاء الكل</button>
    </div>
    <div class="space-y-2 max-h-64 overflow-y-auto pr-0.5">${sectionsHtml}</div>
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
      <button type="button" id="btnPublishPublicPack" onclick="publishPublicArchivePack()" ${publicPublishBusy ? 'disabled' : ''} class="w-full py-2.5 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold disabled:opacity-60">
        ${publicPublishBusy ? '⏳ جاري التنفيذ...' : `📦 تجهيز حزمة الأرشيف العام (${preview.counts.total})`}
      </button>
      <button type="button" id="btnPublishAndPushGithub" onclick="publishAndPushCardsToGithub()" ${publicPublishBusy ? 'disabled' : ''} class="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 text-xs font-extrabold disabled:opacity-60">
        ${publicPublishBusy ? '⏳ جاري التجهيز والرفع...' : '🚀 تجهيز ورفع إلى GitHub'}
      </button>
    </div>
    <div id="publicPublishStatus" class="${publicPublishMsg ? '' : 'hidden'} p-2.5 rounded-xl bg-slate-100 dark:bg-[#0b1220] text-[11px] font-bold leading-relaxed">${escapeHtml(publicPublishMsg)}</div>
  `;
}

function refreshPublicArchivePublisherBox() {
  const el = document.getElementById('publicArchivePublisherBox');
  if (el) el.innerHTML = renderPublicArchivePublisherInner();
}

function clearLocalArchiveAudioStoreAsync() {
  return new Promise((resolve) => {
    if (typeof db === 'undefined' || !db || typeof IDB_AUDIO_STORE === 'undefined') {
      resolve();
      return;
    }
    try {
      const tx = db.transaction(IDB_AUDIO_STORE, 'readwrite');
      tx.objectStore(IDB_AUDIO_STORE).clear();
      tx.oncomplete = () => {
        if (typeof audioList !== 'undefined' && Array.isArray(audioList)) audioList = [];
        resolve();
      };
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function clearLocalArchiveDataOnly() {
  items = { sentences: [], words: [], dialogues: [], tenses: [] };
  if (typeof persistItems === 'function') persistItems();
  else if (typeof safeJsonSet === 'function' && typeof LS_KEYS !== 'undefined') safeJsonSet(LS_KEYS.items, items);

  if (typeof installedPacks !== 'undefined') {
    installedPacks = {};
    if (typeof persistInstalledPacks === 'function') persistInstalledPacks();
  }
  if (typeof setStoredContentVersion === 'function') {
    setStoredContentVersion(0);
  }
  await clearLocalArchiveAudioStoreAsync();
  if (typeof clearTtsCacheOnly === 'function') {
    await clearTtsCacheOnly({ silent: true });
  } else if (typeof ttsMemClear === 'function') {
    ttsMemClear();
  }

  activeSentenceGroup = null;
  activeWordGroup = null;
  activeWordLevel = null;
  activeDialogueGroup = null;
  cachedShuffleKey = '';
  cachedShuffleIds = [];
  if (typeof checkStorageStatus === 'function') {
    try { checkStorageStatus(false); } catch {}
  }
}

async function confirmClearLocalArchive() {
  const totalNow = PUBLIC_ARCHIVE_SECTIONS.reduce((acc, s) => acc + ((items?.[s] || []).length), 0);
  const ok1 = confirm(
    `⚠️ تنبيه (1/2): سيتم مسح جميع البطاقات والأرشيف المحلي (${totalNow} عنصر) من هذا الجهاز.\n` +
    'لن تتأثر الإعدادات أو رابط الخادم المحلي أو جلسة Supabase أو تقدّم القواعد.\n\nهل تريد المتابعة؟'
  );
  if (!ok1) return;
  const ok2 = confirm(
    '🛑 تأكيد نهائي (2/2): هل أنت متأكد تماماً من مسح الأرشيف المحلي بالكامل؟\n' +
    'لا يمكن التراجع عن هذه العملية إلا باستيراد نسخة احتياطية.'
  );
  if (!ok2) return;

  await clearLocalArchiveDataOnly();
  ownerArchiveToolsMsg = 'تم مسح الأرشيف المحلي بالكامل (0 بطاقة) مع الحفاظ على الإعدادات وتقدّم القواعد ✓';
  refreshPublicArchivePublisherBox();
  render();
  showToast('تم مسح الأرشيف المحلي بالكامل ✓', 4000);
}

const SELECTIVE_DELETE_UNCATEGORIZED_ID = '__uncategorized__';
let selectiveDeleteOpen = false;
let selectiveDeleteBusy = false;
let selectiveDeleteState = { sections: {}, topics: {} };

function resetSelectiveArchiveDeleteState() {
  selectiveDeleteState = { sections: {}, topics: {} };
}

function resolveSelectiveDeleteItemCategories(sec, it) {
  const cats = resolvePublicArchiveItemCategories(sec, it);
  return cats.length ? cats : [SELECTIVE_DELETE_UNCATEGORIZED_ID];
}

function getSelectiveDeleteCategories(sec) {
  const base = getPublicArchiveCategories(sec).slice();
  const list = Array.isArray(items?.[sec]) ? items[sec] : [];
  const hasUncategorized = list.some(it => resolvePublicArchiveItemCategories(sec, it).length === 0);
  if (hasUncategorized && !base.some(c => c.id === SELECTIVE_DELETE_UNCATEGORIZED_ID)) {
    base.push({ id: SELECTIVE_DELETE_UNCATEGORIZED_ID, label: 'غير مصنّف / قديم', icon: '📦' });
  }
  return base;
}

function getSelectiveDeleteCategoryCounts(sec) {
  const counts = new Map();
  const cats = getSelectiveDeleteCategories(sec);
  cats.forEach(c => counts.set(String(c.id).trim().toLowerCase(), 0));
  const list = Array.isArray(items?.[sec]) ? items[sec] : [];
  list.forEach(it => {
    const itemCats = resolveSelectiveDeleteItemCategories(sec, it);
    itemCats.forEach(catId => {
      const k = String(catId).trim().toLowerCase();
      if (counts.has(k)) counts.set(k, (counts.get(k) || 0) + 1);
    });
  });
  return counts;
}

function isSelectiveDeleteTopicSelected(sec, catId) {
  const key = String(catId || '').trim().toLowerCase();
  if (!key) return false;
  return selectiveDeleteState.topics?.[sec]?.[key] === true;
}

function isSelectiveDeleteSectionChecked(sec) {
  const cats = getSelectiveDeleteCategories(sec);
  if (!cats.length) return selectiveDeleteState.sections?.[sec] === true;
  return cats.every(c => isSelectiveDeleteTopicSelected(sec, c.id));
}

function toggleSelectiveDeleteSection(sec, checked) {
  if (!PUBLIC_ARCHIVE_SECTIONS.includes(sec)) return;
  selectiveDeleteState.sections[sec] = !!checked;
  selectiveDeleteState.topics[sec] = {};
  const cats = getSelectiveDeleteCategories(sec);
  cats.forEach(c => {
    const key = String(c.id).trim().toLowerCase();
    selectiveDeleteState.topics[sec][key] = !!checked;
  });
  refreshSelectiveArchiveDeleteBox();
}

function toggleSelectiveDeleteTopic(sec, catId, checked) {
  if (!PUBLIC_ARCHIVE_SECTIONS.includes(sec)) return;
  if (!selectiveDeleteState.topics[sec] || typeof selectiveDeleteState.topics[sec] !== 'object') {
    selectiveDeleteState.topics[sec] = {};
  }
  const key = String(catId || '').trim().toLowerCase();
  if (!key) return;
  selectiveDeleteState.topics[sec][key] = !!checked;
  const cats = getSelectiveDeleteCategories(sec);
  selectiveDeleteState.sections[sec] = cats.length > 0 && cats.every(c => {
    const k = String(c.id).trim().toLowerCase();
    return selectiveDeleteState.topics[sec][k] === true;
  });
  refreshSelectiveArchiveDeleteBox();
}

function setAllSelectiveDeleteTopics(checked) {
  PUBLIC_ARCHIVE_SECTIONS.forEach(sec => {
    selectiveDeleteState.sections[sec] = !!checked;
    selectiveDeleteState.topics[sec] = {};
    const cats = getSelectiveDeleteCategories(sec);
    cats.forEach(c => {
      const key = String(c.id).trim().toLowerCase();
      selectiveDeleteState.topics[sec][key] = !!checked;
    });
  });
  refreshSelectiveArchiveDeleteBox();
}

function computeSelectiveArchiveDeletePlan() {
  const matchedBySection = { sentences: [], words: [], dialogues: [], tenses: [] };
  const remainingBySection = { sentences: [], words: [], dialogues: [], tenses: [] };
  const counts = { sentences: 0, words: 0, dialogues: 0, tenses: 0, total: 0 };
  const summaryLines = [];
  let totalAll = 0;

  PUBLIC_ARCHIVE_SECTIONS.forEach(sec => {
    const list = Array.isArray(items?.[sec]) ? items[sec] : [];
    totalAll += list.length;
    const secCats = getSelectiveDeleteCategories(sec);
    const secAllChecked = isSelectiveDeleteSectionChecked(sec);
    const selectedCats = secCats.filter(c => isSelectiveDeleteTopicSelected(sec, c.id));

    list.forEach(it => {
      const itemCats = resolveSelectiveDeleteItemCategories(sec, it);
      const isMatched = secAllChecked || itemCats.some(catId => isSelectiveDeleteTopicSelected(sec, catId));
      if (isMatched) matchedBySection[sec].push(it);
      else remainingBySection[sec].push(it);
    });

    counts[sec] = matchedBySection[sec].length;
    counts.total += counts[sec];

    if (counts[sec] > 0) {
      const meta = SECTION_META?.[sec] || { label: sec, icon: '📁' };
      const allInSectionMatched = counts[sec] === list.length && secAllChecked;
      summaryLines.push({
        sec,
        icon: meta.icon || '📁',
        label: meta.label || sec,
        count: counts[sec],
        allInSection: allInSectionMatched,
        catLabels: allInSectionMatched ? [] : selectedCats.map(c => c.label)
      });
    }
  });

  return {
    matchedBySection,
    remainingBySection,
    counts,
    totalAll,
    isFullArchive: totalAll > 0 && counts.total === totalAll,
    summaryLines
  };
}

function renderSelectiveArchiveDeleteInner() {
  const plan = computeSelectiveArchiveDeletePlan();

  const sectionsHtml = PUBLIC_ARCHIVE_SECTIONS.map(sec => {
    const meta = SECTION_META?.[sec] || { label: sec, icon: '📁' };
    const secCats = getSelectiveDeleteCategories(sec);
    const catCounts = getSelectiveDeleteCategoryCounts(sec);
    const secChecked = isSelectiveDeleteSectionChecked(sec);
    const secSelectedCount = plan.counts[sec] || 0;
    const secTotalCount = (items?.[sec] || []).length;

    const catsHtml = secCats.map(c => {
      const checked = isSelectiveDeleteTopicSelected(sec, c.id);
      const cnt = catCounts.get(String(c.id).trim().toLowerCase()) || 0;
      return `
        <label class="inline-flex items-center gap-1.5 min-h-[34px] px-2.5 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer select-none transition ${checked ? 'bg-rose-500/15 border-rose-500/45 text-rose-700 dark:text-rose-300' : 'bg-white dark:bg-[#0b1220] border-slate-200 dark:border-[#24324a] text-slate-600 dark:text-slate-300'}">
          <input type="checkbox" class="accent-rose-500 w-3.5 h-3.5 shrink-0" data-sec="${escapeAttr(sec)}" data-topic="${escapeAttr(c.id)}" ${checked ? 'checked' : ''} onchange="toggleSelectiveDeleteTopic(this.dataset.sec, this.dataset.topic, this.checked)" />
          <span>${c.icon ? `${escapeHtml(c.icon)} ` : ''}${escapeHtml(c.label)}</span>
          <span class="text-[10px] opacity-75">(${cnt})</span>
        </label>
      `;
    }).join('');

    return `
      <div class="p-2.5 rounded-xl bg-slate-50/90 dark:bg-[#0b1220] border border-rose-500/20 space-y-2">
        <label class="flex items-center justify-between gap-2 min-h-[32px] cursor-pointer text-xs font-extrabold">
          <span class="inline-flex items-center gap-2">
            <input type="checkbox" class="accent-rose-500 w-4 h-4 shrink-0" data-sec="${escapeAttr(sec)}" ${secChecked ? 'checked' : ''} onchange="toggleSelectiveDeleteSection(this.dataset.sec, this.checked)" />
            <span>${escapeHtml(meta.icon)} ${escapeHtml(meta.label)}</span>
          </span>
          <span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${secSelectedCount > 0 ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400' : 'bg-slate-200 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300'}">${secSelectedCount} / ${secTotalCount}</span>
        </label>
        <div class="flex flex-wrap gap-1.5">${catsHtml}</div>
      </div>
    `;
  }).join('');

  const canDelete = plan.counts.total > 0 && !selectiveDeleteBusy;

  return `
    <div class="text-[11px] leading-relaxed text-slate-600 dark:text-[#94a3b8]">
      حدّد قسماً كاملاً أو تصنيفات محددة لحذف بطاقاتها وتنظيف صوتياتها من هذا الجهاز فقط، دون المساس بالإعدادات أو رابط الخادم المحلي أو جلسة Supabase أو تقدّم القواعد.
    </div>
    <div class="flex items-center justify-between gap-2 flex-wrap">
      <div class="flex items-center gap-2">
        <button type="button" onclick="setAllSelectiveDeleteTopics(true)" class="min-h-[36px] px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-[#1c2840] hover:bg-slate-200 dark:hover:bg-[#24324a] text-[11px] font-extrabold transition">تحديد الكل</button>
        <button type="button" onclick="setAllSelectiveDeleteTopics(false)" class="min-h-[36px] px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-[#1c2840] hover:bg-slate-200 dark:hover:bg-[#24324a] text-[11px] font-extrabold transition">إلغاء الكل</button>
      </div>
      <span class="text-[11px] font-extrabold px-2.5 py-1 rounded-full ${plan.counts.total > 0 ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400' : 'bg-slate-100 dark:bg-[#1c2840] text-slate-500 dark:text-slate-400'}">${plan.counts.total} / ${plan.totalAll} بطاقة</span>
    </div>
    <div class="space-y-2 max-h-72 overflow-y-auto pl-0.5">${sectionsHtml}</div>
    <button type="button" id="btnSelectiveArchiveDelete" onclick="openSelectiveArchiveDeleteConfirm()" ${canDelete ? '' : 'disabled'} class="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-extrabold transition disabled:opacity-45 disabled:cursor-not-allowed">
      ${selectiveDeleteBusy ? '⏳ جاري الحذف وتنظيف الصوتيات...' : `🗑️ حذف المحدد (${plan.counts.total} بطاقة)`}
    </button>
  `;
}

function renderSelectiveArchiveDeleteCardHtml() {
  const totalAll = PUBLIC_ARCHIVE_SECTIONS.reduce((acc, s) => acc + ((items?.[s] || []).length), 0);
  return `
    <details id="selectiveArchiveDeleteCard" ${selectiveDeleteOpen ? 'open' : ''} ontoggle="selectiveDeleteOpen=this.open" class="rounded-2xl bg-rose-500/[0.04] dark:bg-[#131c2e] border border-rose-500/30 overflow-hidden">
      <summary class="px-4 py-3 flex items-center justify-between gap-2 cursor-pointer select-none min-h-[46px]">
        <span class="text-xs sm:text-sm font-extrabold text-rose-600 dark:text-rose-400">🗑️ إدارة وحذف الأرشيف الانتقائي</span>
        <span id="selectiveArchiveDeleteSummaryBadge" class="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400 shrink-0">${totalAll} بطاقة</span>
      </summary>
      <div id="selectiveArchiveDeleteBox" class="px-3.5 pb-3.5 pt-2.5 border-t border-rose-500/20 space-y-3">
        ${renderSelectiveArchiveDeleteInner()}
      </div>
    </details>
  `;
}

function refreshSelectiveArchiveDeleteBox() {
  const box = document.getElementById('selectiveArchiveDeleteBox');
  if (box) box.innerHTML = renderSelectiveArchiveDeleteInner();
  const badge = document.getElementById('selectiveArchiveDeleteSummaryBadge');
  if (badge) {
    const totalAll = PUBLIC_ARCHIVE_SECTIONS.reduce((acc, s) => acc + ((items?.[s] || []).length), 0);
    badge.textContent = `${totalAll} بطاقة`;
  }
}

async function openSelectiveArchiveDeleteConfirm() {
  if (selectiveDeleteBusy) return;
  const plan = computeSelectiveArchiveDeletePlan();
  if (!plan.counts.total) return;

  if (plan.isFullArchive) {
    await confirmClearLocalArchive();
    const totalNow = PUBLIC_ARCHIVE_SECTIONS.reduce((acc, s) => acc + ((items?.[s] || []).length), 0);
    if (totalNow === 0) resetSelectiveArchiveDeleteState();
    return;
  }

  const box = document.getElementById('modalBox');
  const overlay = document.getElementById('modalOverlay');
  if (!box || !overlay) return;

  const summaryHtml = plan.summaryLines.map(line => `
    <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200/80 dark:border-[#24324a] space-y-1">
      <div class="flex items-center justify-between gap-2 text-xs font-extrabold">
        <span>${escapeHtml(line.icon)} ${escapeHtml(line.label)}${line.allInSection ? ' (القسم بالكامل)' : ''}</span>
        <span class="text-rose-600 dark:text-rose-400 shrink-0">${line.count} بطاقة</span>
      </div>
      ${line.catLabels.length ? `<div class="text-[11px] font-bold text-slate-500 dark:text-[#94a3b8] leading-relaxed">التصنيفات: ${line.catLabels.map(lbl => escapeHtml(lbl)).join('، ')}</div>` : ''}
    </div>
  `).join('');

  box.innerHTML = `
    <div id="selectiveArchiveDeleteModal" class="space-y-4">
      <div class="flex items-center justify-between gap-2">
        <h3 class="font-extrabold text-sm sm:text-base text-rose-600 dark:text-rose-400">⚠️ تأكيد الحذف الانتقائي</h3>
        <button type="button" onclick="closeModal()" class="w-9 h-9 rounded-xl bg-slate-100 dark:bg-[#1c2840] font-bold text-xs">✕</button>
      </div>
      <div class="text-xs font-bold text-slate-600 dark:text-slate-300 leading-relaxed">
        سيتم حذف <span class="text-rose-600 dark:text-rose-400 font-extrabold">${plan.counts.total} بطاقة</span> مع صوتياتها المرتبطة فقط من الأرشيف المحلي:
      </div>
      <div class="space-y-1.5 max-h-48 overflow-y-auto">${summaryHtml}</div>
      <div class="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-[11px] font-bold text-rose-700 dark:text-rose-300 leading-relaxed">
        لا يمكن التراجع عن هذا الحذف إلا باستيراد نسخة احتياطية. لن تتأثر البطاقات المتبقية ولا صوتياتها، ولن تتأثر الإعدادات أو رابط الخادم المحلي أو جلسة Supabase أو تقدّم القواعد.
      </div>
      <div class="grid grid-cols-2 gap-2 text-xs font-extrabold">
        <button type="button" onclick="executeSelectiveArchiveDelete()" class="min-h-[44px] py-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white transition">حذف (${plan.counts.total} بطاقة)</button>
        <button type="button" onclick="closeModal()" class="min-h-[44px] py-2.5 rounded-xl bg-slate-200 dark:bg-[#1c2840] transition">تراجع</button>
      </div>
    </div>
  `;
  overlay.classList.remove('hidden');
  if (typeof pushNavHistoryStep === 'function') pushNavHistoryStep();
}

async function executeSelectiveArchiveDelete() {
  if (selectiveDeleteBusy) return;
  const plan = computeSelectiveArchiveDeletePlan();
  if (typeof closeModal === 'function') closeModal();
  if (!plan.counts.total) return;

  if (plan.isFullArchive) {
    await confirmClearLocalArchive();
    const totalNow = PUBLIC_ARCHIVE_SECTIONS.reduce((acc, s) => acc + ((items?.[s] || []).length), 0);
    if (totalNow === 0) resetSelectiveArchiveDeleteState();
    return;
  }

  selectiveDeleteBusy = true;
  refreshSelectiveArchiveDeleteBox();
  try {
    PUBLIC_ARCHIVE_SECTIONS.forEach(sec => {
      items[sec] = plan.remainingBySection[sec];
    });
    if (typeof persistItems === 'function') persistItems();
    else if (typeof safeJsonSet === 'function' && typeof LS_KEYS !== 'undefined') safeJsonSet(LS_KEYS.items, items);

    if (typeof deleteAudioForCardRecordsAsync === 'function') {
      await deleteAudioForCardRecordsAsync(plan.matchedBySection, items);
    }

    if (plan.counts.sentences > 0) activeSentenceGroup = null;
    if (plan.counts.words > 0) {
      activeWordGroup = null;
      activeWordLevel = null;
    }
    if (plan.counts.dialogues > 0) activeDialogueGroup = null;
    cachedShuffleKey = '';
    cachedShuffleIds = [];

    resetSelectiveArchiveDeleteState();
    if (typeof checkStorageStatus === 'function') {
      try { checkStorageStatus(false); } catch {}
    }
    refreshPublicArchivePublisherBox();
    render();
    showToast(`تم حذف ${plan.counts.total} بطاقة وتنظيف صوتياتها بنجاح ✓`, 4000);
  } finally {
    selectiveDeleteBusy = false;
    refreshSelectiveArchiveDeleteBox();
  }
}

async function handleOwnerReplaceImportPack(ev) {
  const input = ev && ev.target;
  const file = input && input.files && input.files[0];
  if (!file) return;
  try {
    const text = await file.text();
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      showToast('ملف JSON غير صالح أو تالف.', 3600);
      return;
    }

    const container = (!Array.isArray(parsed) && parsed && typeof parsed === 'object')
      ? (parsed.items && typeof parsed.items === 'object' && !Array.isArray(parsed.items)
        ? parsed.items
        : (parsed.sections && typeof parsed.sections === 'object' && !Array.isArray(parsed.sections)
          ? parsed.sections
          : parsed))
      : null;

    const isPack = (typeof isContentPackPayload === 'function' && isContentPackPayload(parsed))
      || !!(container && ['sentences', 'words', 'dialogues', 'tenses', 'academic'].some(k => Array.isArray(container[k])));
    if (!isPack) {
      showToast('الملف ليس حزمة محتوى صالحة (qabas-content-pack).', 3800);
      return;
    }

    const previewCounts = ['sentences', 'words', 'dialogues', 'tenses', 'academic']
      .reduce((acc, k) => acc + (Array.isArray(container?.[k]) ? container[k].length : 0), 0);
    const ok = confirm(
      `⚠️ استيراد بالاستبدال الكامل:\n` +
      `سيتم مسح الأرشيف المحلي الحالي بالكامل ثم استيراد الحزمة الجديدة (${previewCounts} عنصر) من «${file.name}».\n` +
      'لن تتأثر الإعدادات أو رابط الخادم المحلي أو جلسة Supabase أو تقدّم القواعد.\n\nهل تريد المتابعة؟'
    );
    if (!ok) return;

    await clearLocalArchiveDataOnly();
    const okImport = (typeof mergeContentPackPayload === 'function')
      ? mergeContentPackPayload(parsed, file.name, { silentToast: true })
      : false;
    if (!okImport || !okImport.ok) {
      ownerArchiveToolsMsg = 'تعذّر استيراد الحزمة بعد التصفير — تأكد من بنية ملف JSON.';
      refreshPublicArchivePublisherBox();
      render();
      return;
    }

    const sCnt = (items?.sentences || []).length;
    const wCnt = (items?.words || []).length;
    const dCnt = (items?.dialogues || []).length;
    const tCnt = (items?.tenses || []).length;
    const newTotal = sCnt + wCnt + dCnt + tCnt;
    ownerArchiveToolsMsg = `تم الاستبدال الكامل واستيراد ${newTotal} عنصر من «${file.name}» (جمل: ${sCnt} | كلمات: ${wCnt} | محادثات: ${dCnt} | قواعد: ${tCnt}) ✓`;
    refreshPublicArchivePublisherBox();
    render();
    showToast(`تم الاستبدال الكامل بنجاح (${newTotal} عنصر) ✓`, 4600);
  } catch (err) {
    showToast('تعذّرت قراءة ملف الحزمة.', 3600);
  } finally {
    if (input) input.value = '';
  }
}

async function publishPublicArchivePack() {
  if (publicPublishBusy) return;
  const payload = buildSelectivePublicPackPayload();
  if (!payload.counts.total) {
    showToast('اختر قسماً أو تصنيفاً واحداً على الأقل يحتوي على بطاقات');
    return;
  }
  const serverUrl = (
    String(settings?.localTtsUrl || settings?.ttsServerUrl || '').trim().replace(/\/+$/, '')
    || ((location.protocol === 'http:' || location.protocol === 'https:') ? location.origin : '')
    || (typeof LOCAL_TTS_URL !== 'undefined' ? LOCAL_TTS_URL : 'http://127.0.0.1:8765')
  );
  if (!serverUrl) {
    showToast('حدّد عنوان الخادم المحلي أولاً');
    return;
  }
  let pin = String(settings?.localServerPin || '').trim();
  if (!pin) {
    const entered = prompt('أدخل رمز PIN للخادم المحلي (من ملف .sync_pin):');
    pin = String(entered || '').trim();
    if (!pin) {
      showToast('رمز PIN مطلوب للنشر عبر الخادم المحلي');
      return;
    }
    if (typeof settings !== 'undefined' && settings) {
      settings.localServerPin = pin;
      if (typeof persistSettings === 'function') persistSettings();
    }
  }

  publicPublishBusy = true;
  publicPublishMsg = 'جاري إرسال البطاقات المحددة وتحديث packs/...';
  refreshPublicArchivePublisherBox();

  try {
    const res = await fetchWithTimeout(`${serverUrl}/publish-pack`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Qabas-Pin': pin
      },
      body: JSON.stringify(payload)
    }, 30000);
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      if (res.status === 401 && typeof settings !== 'undefined' && settings) {
        settings.localServerPin = '';
        if (typeof persistSettings === 'function') persistSettings();
      }
      const errMsg = data.message || data.error || `HTTP ${res.status}`;
      publicPublishMsg = `تعذّر النشر: ${errMsg}`;
      showToast(errMsg, 3800);
    } else {
      if (typeof setStoredContentVersion === 'function' && Number.isFinite(Number(data.contentVersion))) {
        setStoredContentVersion(Number(data.contentVersion));
      }
      publicPublishMsg = `تم نشر حزمة الأرشيف العام ✓ (contentVersion: ${data.contentVersion} • ${data.counts?.total || payload.counts.total} بطاقة • ${data.audioIndexed || 0} ملف صوتي عام)`;
      showToast('تم تجهيز حزمة الأرشيف العام ✓', 3600);
    }
  } catch (err) {
    publicPublishMsg = `تعذّر الاتصال بالخادم المحلي (${serverUrl})`;
    showToast('تعذّر الاتصال بالخادم المحلي');
  } finally {
    publicPublishBusy = false;
    refreshPublicArchivePublisherBox();
  }
}

async function publishAndPushCardsToGithub() {
  if (publicPublishBusy) return;
  const payload = buildSelectivePublicPackPayload();
  const c = payload.counts || { sentences: 0, words: 0, dialogues: 0, tenses: 0, total: 0 };
  if (!c.total) {
    showToast('اختر قسماً أو تصنيفاً واحداً على الأقل يحتوي على بطاقات');
    return;
  }
  if ((c.tenses || 0) === 0) {
    const warnMsg = '⛔ عدد بطاقات القواعد (tenses) يساوي 0 — تم منع الرفع إلى GitHub لمنع فقدان القواعد.';
    publicPublishMsg = warnMsg;
    refreshPublicArchivePublisherBox();
    showToast(warnMsg, 4600);
    return;
  }

  const okConfirm = confirm(
    '🚀 تجهيز ورفع الحزمة إلى GitHub:\n' +
    `جمل: ${c.sentences || 0} | كلمات: ${c.words || 0} | محادثات: ${c.dialogues || 0} | قواعد: ${c.tenses || 0} | المجموع: ${c.total}\n\n` +
    'سيتم تحديث packs/ وفهرسة الصوتيات ثم تنفيذ commit & push لمجلد packs/ فقط. متابعة؟'
  );
  if (!okConfirm) return;

  const serverUrl = (
    String(settings?.localTtsUrl || settings?.ttsServerUrl || '').trim().replace(/\/+$/, '')
    || ((location.protocol === 'http:' || location.protocol === 'https:') ? location.origin : '')
    || (typeof LOCAL_TTS_URL !== 'undefined' ? LOCAL_TTS_URL : 'http://127.0.0.1:8765')
  );
  if (!serverUrl) {
    showToast('حدّد عنوان الخادم المحلي أولاً');
    return;
  }
  let pin = String(settings?.localServerPin || '').trim();
  if (!pin) {
    const entered = prompt('أدخل رمز PIN للخادم المحلي (من ملف .sync_pin):');
    pin = String(entered || '').trim();
    if (!pin) {
      showToast('رمز PIN مطلوب للنشر عبر الخادم المحلي');
      return;
    }
    if (typeof settings !== 'undefined' && settings) {
      settings.localServerPin = pin;
      if (typeof persistSettings === 'function') persistSettings();
    }
  }

  publicPublishBusy = true;
  publicPublishMsg = '1/2 جاري تجهيز حزمة الأرشيف العام داخل packs/...';
  refreshPublicArchivePublisherBox();

  try {
    const pubRes = await fetchWithTimeout(`${serverUrl}/publish-pack`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Qabas-Pin': pin
      },
      body: JSON.stringify(payload)
    }, 45000);
    const pubData = await pubRes.json().catch(() => ({}));
    if (!pubRes.ok || !pubData.ok) {
      if (pubRes.status === 401 && typeof settings !== 'undefined' && settings) {
        settings.localServerPin = '';
        if (typeof persistSettings === 'function') persistSettings();
      }
      const errMsg = pubData.message || pubData.error || `HTTP ${pubRes.status}`;
      publicPublishMsg = `تعذّر تجهيز الحزمة: ${errMsg}`;
      showToast(errMsg, 4200);
      return;
    }

    if (typeof setStoredContentVersion === 'function' && Number.isFinite(Number(pubData.contentVersion))) {
      setStoredContentVersion(Number(pubData.contentVersion));
    }

    publicPublishMsg = '2/2 جاري فهرسة الصوتيات ورفع packs/ إلى GitHub...';
    refreshPublicArchivePublisherBox();

    const gitRes = await fetchWithTimeout(`${serverUrl}/git-publish-cards`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Qabas-Pin': pin
      },
      body: JSON.stringify({})
    }, 45000);
    const gitData = await gitRes.json().catch(() => ({}));
    if (!gitRes.ok || !gitData.ok) {
      const errMsg = gitData.message || gitData.error || `HTTP ${gitRes.status}`;
      publicPublishMsg = `تم تجهيز الحزمة لكن تعذّر الرفع إلى GitHub: ${errMsg}`;
      showToast(errMsg, 4800);
      return;
    }

    const gbCnt = Number(gitData.enGBCount || 0);
    const usCnt = Number(gitData.enUSCount || 0);
    if (gitData.skipped) {
      publicPublishMsg = `لا توجد تغييرات جديدة في packs/ للرفع إلى GitHub • en-GB: ${gbCnt} | en-US: ${usCnt}`;
      showToast('لا توجد تغييرات جديدة للرفع ✓', 3600);
    } else {
      const hashLabel = gitData.commitHash ? `commit: ${gitData.commitHash} • ` : '';
      publicPublishMsg = `تم التجهيز والرفع إلى GitHub ✓ (${hashLabel}en-GB: ${gbCnt} | en-US: ${usCnt} • ${pubData.counts?.total || c.total} بطاقة)`;
      showToast('تم التجهيز والرفع إلى GitHub ✓', 4200);
    }
  } catch (err) {
    publicPublishMsg = `تعذّر الاتصال بالخادم المحلي (${serverUrl})`;
    showToast('تعذّر الاتصال بالخادم المحلي');
  } finally {
    publicPublishBusy = false;
    refreshPublicArchivePublisherBox();
  }
}

function setSpeechRate(val) {
  const num = Number(val);
  if (!Number.isFinite(num) || num <= 0) return;
  if (typeof writeStoredSpeechRate === 'function') {
    writeStoredSpeechRate(num);
  } else {
    speechRate = num;
    try { localStorage.setItem(LS_KEYS.speechRate, String(speechRate)); } catch {}
  }
  const isSlow = speechRate < 1;
  document.querySelectorAll('.speed-cycle-btn').forEach(b => {
    b.textContent = `${speechRate}x`;
    b.classList.toggle('is-slow', isSlow);
  });
  document.querySelectorAll('.qabas-speed-toggle').forEach(b => {
    b.textContent = `${speechRate}x`;
    b.classList.toggle('is-slow', isSlow);
  });
  const gAudio = document.getElementById('globalAudioEl');
  if (gAudio) gAudio.playbackRate = speechRate;
  const tAudio = document.getElementById('ttsAudioEl');
  if (tAudio) tAudio.playbackRate = speechRate;
  showToast(`سرعة النطق: ${speechRate}x`);
  if (currentView === 'settings' && settingsSubPage === 'audio') render();
}

function toggleShadowSpeed() {
  if (typeof cycleSpeechRate === 'function') {
    cycleSpeechRate();
    return;
  }
  const next = typeof getNextSpeechRate === 'function' ? getNextSpeechRate(speechRate) : (speechRate === 0.75 ? 1 : 0.75);
  setSpeechRate(next);
}

function renderAccountView() {
  const prof = loadUserProfile();
  const configured = (typeof isSupabaseConfigured === 'function') && isSupabaseConfigured();
  const signedIn = (typeof isSupabaseSignedIn === 'function') && isSupabaseSignedIn();
  const busy = !!(typeof supabaseSyncRuntime !== 'undefined' && supabaseSyncRuntime.busy);
  const step = (typeof supabaseSyncRuntime !== 'undefined' && supabaseSyncRuntime.step === 'otp') ? 'otp' : 'email';
  const pendingEmail = (typeof supabaseSyncRuntime !== 'undefined' && supabaseSyncRuntime.pendingEmail) || '';
  const errMsg = (typeof supabaseSyncRuntime !== 'undefined' && supabaseSyncRuntime.errorMsg) || '';
  const infoMsg = (typeof supabaseSyncRuntime !== 'undefined' && supabaseSyncRuntime.infoMsg) || '';
  const lastSync = (typeof supabaseSyncState !== 'undefined' && supabaseSyncState.lastSyncAt) || '';
  const lastSum = (typeof supabaseSyncState !== 'undefined' && supabaseSyncState.lastSummary) || '';

  let badgeHtml = `<span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-slate-200/80 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300">● وضع محلي</span>`;
  if (signedIn && lastSync) {
    badgeHtml = `<span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-teal-500/15 text-teal-600 dark:text-teal-400">● متزامن</span>`;
  } else if (signedIn) {
    badgeHtml = `<span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">● مسجّل الدخول</span>`;
  } else if (configured) {
    badgeHtml = `<span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/15 text-amber-600 dark:text-amber-400">اختياري</span>`;
  }

  let bodyHtml = '';
  if (!configured) {
    bodyHtml = `
      <div class="p-3 rounded-xl bg-teal-500/10 border border-teal-500/30 text-xs font-bold text-slate-700 dark:text-slate-200 leading-relaxed">
        ☁️ المزامنة السحابية عبر الإيميل (<span class="en-text">Supabase Email OTP</span>) جاهزة للربط وتعمل حالياً في <b>الوضع الآمن أوفلاين</b> لعدم تعبئة مفاتيح <span class="en-text">Supabase</span> في <span class="en-text">js/data.js</span>. بياناتك محفوظة محلياً بأمان.
      </div>
      <div class="space-y-2 text-xs font-bold opacity-65">
        <label for="accountEmailInput" class="block text-slate-600 dark:text-slate-300">البريد الإلكتروني</label>
        <input id="accountEmailInput" type="email" dir="ltr" disabled placeholder="name@example.com" class="en-text w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a] text-xs font-bold cursor-not-allowed" />
        <button type="button" disabled class="w-full py-2.5 rounded-xl bg-slate-200 dark:bg-[#1c2840] text-slate-500 dark:text-slate-400 text-xs font-extrabold cursor-not-allowed">إرسال رمز التحقق (6 أرقام)</button>
      </div>
    `;
  } else if (signedIn) {
    bodyHtml = `
      <div class="p-3 rounded-xl bg-teal-500/10 border border-teal-500/30 space-y-1 text-xs">
        <div class="font-extrabold text-teal-600 dark:text-teal-400 en-text truncate" dir="ltr">${escapeHtml(supabaseSyncState.email)}</div>
        <div class="text-[11px] font-bold text-slate-600 dark:text-slate-300">
          ${lastSync ? `آخر مزامنة: ${escapeHtml(lastSync)}${lastSum ? ` (${escapeHtml(lastSum)})` : ''}` : 'لم تتم المزامنة بعد — اضغط «مزامنة الآن».'}
        </div>
        <div class="text-[10px] text-slate-500 dark:text-[#94a3b8]">تُزامن البطاقات المخصصة وتقدّم <span class="en-text">SM-2</span> فقط؛ تبقى ملفات الصوت <span class="en-text">MP3</span> محلية في جهازك.</div>
      </div>
      <div class="grid grid-cols-2 gap-2">
        <button type="button" onclick="runSupabaseCloudSync({silent:false})" ${busy ? 'disabled' : ''} class="py-2.5 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold ${busy ? 'opacity-60 cursor-wait' : ''}">${busy ? '⏳ جاري المزامنة...' : '☁️ مزامنة الآن'}</button>
        <button type="button" onclick="signOutSupabaseAccount()" ${busy ? 'disabled' : ''} class="py-2.5 rounded-xl bg-rose-500/10 text-rose-500 text-xs font-extrabold">تسجيل الخروج</button>
      </div>
    `;
  } else if (step === 'otp') {
    bodyHtml = `
      <div class="p-3 rounded-xl bg-teal-500/10 border border-teal-500/30 text-xs font-bold text-slate-700 dark:text-slate-200 leading-relaxed">
        أدخل الرمز المكوّن من <b>6 أرقام</b> المُرسل إلى <span class="en-text text-teal-600 dark:text-teal-400" dir="ltr">${escapeHtml(pendingEmail)}</span> (متوافق مع <span class="en-text">iPhone / iPad PWA</span>).
      </div>
      <div class="space-y-2.5 text-xs font-bold">
        <label for="accountOtpInput" class="block text-slate-600 dark:text-slate-300">رمز التحقق (6 أرقام)</label>
        <input id="accountOtpInput" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" dir="ltr" placeholder="123456" onkeydown="if(event.key==='Enter'){event.preventDefault();verifySupabaseEmailOtp();}" class="en-text text-center tracking-[0.35em] text-base w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a] font-extrabold focus:outline-none focus:border-teal-400" />
        <button type="button" onclick="verifySupabaseEmailOtp()" ${busy ? 'disabled' : ''} class="w-full py-2.5 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold ${busy ? 'opacity-60 cursor-wait' : ''}">${busy ? '⏳ جاري التحقق...' : '✓ تأكيد الرمز والمزامنة'}</button>
        <div class="grid grid-cols-2 gap-2">
          <button type="button" onclick="requestSupabaseEmailOtp()" ${busy ? 'disabled' : ''} class="py-2 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-[11px] font-bold">↻ إعادة إرسال الرمز</button>
          <button type="button" onclick="resetSupabaseOtpStep()" ${busy ? 'disabled' : ''} class="py-2 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-[11px] font-bold">تغيير البريد</button>
        </div>
      </div>
    `;
  } else {
    bodyHtml = `
      <div class="p-3 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a] text-[11px] font-bold text-slate-600 dark:text-slate-300 leading-relaxed">
        ☁️ سجّل دخولك اختيارياً برمز تحقق من <b>6 أرقام</b> لمزامنة البطاقات المخصصة وتقدّم <span class="en-text">SM-2</span> بين أجهزتك. ملفات الصوت <span class="en-text">MP3</span> تبقى محلية في جهازك.
      </div>
      <div class="space-y-2 text-xs font-bold">
        <label for="accountEmailInput" class="block text-slate-600 dark:text-slate-300">البريد الإلكتروني</label>
        <input id="accountEmailInput" type="email" dir="ltr" value="${escapeAttr(pendingEmail)}" placeholder="name@example.com" onkeydown="if(event.key==='Enter'){event.preventDefault();requestSupabaseEmailOtp();}" class="en-text w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a] text-xs font-bold focus:outline-none focus:border-teal-400" />
        <button type="button" onclick="requestSupabaseEmailOtp()" ${busy ? 'disabled' : ''} class="w-full py-2.5 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold ${busy ? 'opacity-60 cursor-wait' : ''}">${busy ? '⏳ جاري الإرسال...' : 'إرسال رمز التحقق (6 أرقام)'}</button>
      </div>
    `;
  }

  return `
    <div id="accountView" class="space-y-4 animate-fade">
      <section class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-3">
        <div class="flex items-center justify-between gap-2">
          <div class="font-extrabold text-sm">👤 الحساب والمزامنة السحابية</div>
          ${badgeHtml}
        </div>
        ${bodyHtml}
        ${errMsg ? `<div class="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-[11px] font-bold text-rose-500">${escapeHtml(errMsg)}</div>` : ''}
        ${infoMsg ? `<div class="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">${escapeHtml(infoMsg)}</div>` : ''}
      </section>

      <section class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] flex items-center justify-between gap-3">
        <div class="min-w-0">
          <div class="text-xs font-extrabold">الملف الشخصي المحلي</div>
          <div class="text-[11px] text-slate-500 dark:text-[#94a3b8] truncate">${escapeHtml(prof.name)}</div>
        </div>
        <button type="button" onclick="openUserProfileModal()" class="px-3.5 py-2 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 text-xs font-extrabold shrink-0">تعديل الاسم والصورة</button>
      </section>
    </div>
  `;
}

const BACKGROUND_INERT_IDS = ['topHeader', 'swUpdateBannerSlot', 'pwaInstallBannerSlot', 'mainContent', 'miniAudioPlayer', 'bottomNav'];
function syncOverlayInert() {
  const active = isModalOpen() || isDrawerOpen();
  BACKGROUND_INERT_IDS.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.inert = active;
  });
}
function initOverlayInertObserver() {
  if (typeof MutationObserver === 'undefined') return;
  const targets = [document.getElementById('modalOverlay'), document.getElementById('sideDrawer')].filter(Boolean);
  if (!targets.length) return;
  const obs = new MutationObserver(() => syncOverlayInert());
  targets.forEach(el => obs.observe(el, { attributes: true, attributeFilter: ['class'] }));
  syncOverlayInert();
}

function openDrawer() {
  pushNavOverlayHistory();
  const dr = document.getElementById('sideDrawer');
  const bd = document.getElementById('drawerBackdrop');
  if (dr) dr.classList.remove('translate-x-full');
  if (bd) bd.classList.remove('opacity-0', 'pointer-events-none');
  syncOverlayInert();
  updateDrawerProfileUi();
  updateFavBadges();
  updateDrawerNewCardsBadge();
  if (navigator.onLine && !updatesState.checking && !updatesState.lastCheckedAt) {
    checkUpdatesAndPacks(true);
  }
}
function closeDrawer() {
  const dr = document.getElementById('sideDrawer');
  const bd = document.getElementById('drawerBackdrop');
  if (dr) dr.classList.add('translate-x-full');
  if (bd) bd.classList.add('opacity-0', 'pointer-events-none');
  syncOverlayInert();
}

function applyTheme() {
  const isDark = settings.theme !== 'light';
  document.documentElement.classList.toggle('dark', isDark);
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', isDark ? '#0b1220' : '#ffffff');
  const lbl = document.getElementById('drawerThemeLabel');
  const ico = document.getElementById('drawerThemeIcon');
  if (lbl) lbl.textContent = isDark ? 'تبديل إلى الوضع الفاتح' : 'تبديل إلى الوضع الداكن';
  if (ico) ico.textContent = isDark ? '☀️' : '🌙';
}
function toggleTheme() {
  settings.theme = settings.theme === 'light' ? 'dark' : 'light';
  persistSettings();
  applyTheme();
  showToast(settings.theme === 'light' ? 'تم تفعيل الوضع الفاتح ☀️' : 'تم تفعيل الوضع الداكن 🌙');
}

function updateOnlinePill() {
  const pill = document.getElementById('onlinePill');
  if (!pill) return;
  if (navigator.onLine) {
    pill.textContent = '● متصل / محلي';
    pill.className = 'px-2.5 py-1 rounded-full text-[11px] font-bold border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400';
  } else {
    pill.textContent = '● بدون إنترنت';
    pill.className = 'px-2.5 py-1 rounded-full text-[11px] font-bold border border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400';
  }
}

function countAllFavorites() {
  return Object.values(items).reduce((s, arr) => s + (arr || []).filter(x => x.favorite).length, 0);
}

function updateFavBadges() {
  const df = document.getElementById('drawerFavBadge');
  if (df) df.textContent = countAllFavorites();
}

const MAX_NAV_STACK = 40;
let navStack = [{ view: 'home', params: {} }];
let navHistoryDepth = 0;
let navHistorySeq = 0;
let isPoppingState = false;
let pendingSilentHistoryBacks = 0;
let pendingNavSync = false;
let lastBackExitToastAt = 0;
let openedSubPageFromDrawer = false;

function isModalOpen() {
  const ov = document.getElementById('modalOverlay');
  return !!(ov && !ov.classList.contains('hidden'));
}

function isDrawerOpen() {
  const dr = document.getElementById('sideDrawer');
  return !!(dr && !dr.classList.contains('translate-x-full'));
}

function captureCurrentNavEntry() {
  const view = currentView || 'home';
  if (view === 'section') {
    const isGrammar = currentSection === 'tenses' && typeof grammarUiState !== 'undefined';
    return {
      view: 'section',
      params: {
        section: currentSection || 'sentences',
        sectionTab: currentSectionTab || 'study',
        studyModeView: studyModeView || 'topics',
        sentenceGroup: activeSentenceGroup || null,
        wordGroup: activeWordGroup || null,
        wordLevel: activeWordLevel || null,
        dialogueGroup: activeDialogueGroup || null,
        dialogueId: activeDialogueId || null,
        studySessionActive: !!(studySession && studySession.active),
        studySessionSec: (studySession && studySession.active) ? (studySession.sec || currentSection) : null,
        studySessionGroup: (studySession && studySession.active) ? (studySession.group || '') : '',
        studySessionTopic: (studySession && studySession.active) ? (studySession.topic || '') : '',
        studySessionOrder: (studySession && studySession.active) ? (studySession.order || studyOrder) : studyOrder,
        studySessionQueueIds: (studySession && studySession.active && Array.isArray(studySession.queueIds)) ? studySession.queueIds.slice() : null,
        studySessionIdx: (studySession && studySession.active) ? (Number(studySession.idx) || 0) : 0,
        grammarLessonId: isGrammar ? (grammarUiState.activeLessonId || null) : null,
        grammarGroupQuizCatId: (isGrammar && grammarUiState.groupQuiz) ? (grammarUiState.groupQuiz.catId || null) : null,
        grammarDrillMode: (isGrammar && grammarUiState.drillRunner) ? (grammarUiState.drillRunner.mode || null) : null
      }
    };
  }
  if (view === 'globalReview') {
    return {
      view: 'globalReview',
      params: { reviewSessionActive: !!reviewSessionActive }
    };
  }
  if (view === 'settings') {
    return {
      view: 'settings',
      params: { subPage: settingsSubPage || null }
    };
  }
  if (view === 'stats' || view === 'archive') {
    return {
      view,
      params: { returnToSettings: !!returnToSettings }
    };
  }
  return { view, params: {} };
}

function navEntryKey(entry) {
  if (!entry) return '';
  return JSON.stringify({ view: entry.view || 'home', params: entry.params || {} });
}

function pushBrowserHistoryEntry(stateObj) {
  try {
    if (typeof history === 'undefined' || !history.pushState) return;
    history.pushState(stateObj, '');
    navHistoryDepth += 1;
  } catch {}
}

function pushNavState(entryOverride = null) {
  if (isPoppingState) return false;
  lastBackExitToastAt = 0;
  const entry = entryOverride || captureCurrentNavEntry();
  const top = navStack[navStack.length - 1];
  if (top && navEntryKey(top) === navEntryKey(entry)) {
    return false;
  }
  navStack.push(entry);
  if (navStack.length > MAX_NAV_STACK) {
    navStack.splice(1, navStack.length - MAX_NAV_STACK);
  }
  pushBrowserHistoryEntry({ qabasNav: true, seq: ++navHistorySeq });
  return true;
}

function pushNavOverlayHistory() {
  if (isPoppingState) return;
  lastBackExitToastAt = 0;
  pushBrowserHistoryEntry({ qabasOverlay: true, seq: ++navHistorySeq });
}

// Backward-compatible hook for callers (e.g. security.js / imports.js) invoked before state/DOM update
function pushNavHistoryStep() {
  if (isPoppingState) return;
  lastBackExitToastAt = 0;
  pendingNavSync = true;
  Promise.resolve().then(() => {
    if (!pendingNavSync) return;
    pendingNavSync = false;
    if (
      isModalOpen() ||
      isDrawerOpen() ||
      (typeof grammarUiState !== 'undefined' && grammarUiState.placementModalOpen)
    ) {
      pushNavOverlayHistory();
    } else {
      pushNavState();
    }
  });
}

function ensureBackGuardArmed() {
  try {
    if (typeof history === 'undefined' || !history.pushState) return;
    if (navHistoryDepth <= 0) {
      history.pushState({ qabasGuard: true }, '');
      navHistoryDepth = 1;
    }
  } catch {}
}

function silentHistoryBack() {
  try {
    if (typeof history === 'undefined' || !history.back) return;
    if (navHistoryDepth <= 1) return;
    navHistoryDepth -= 1;
    pendingSilentHistoryBacks += 1;
    const token = pendingSilentHistoryBacks;
    setTimeout(() => {
      if (pendingSilentHistoryBacks >= token && pendingSilentHistoryBacks > 0) {
        pendingSilentHistoryBacks -= 1;
      }
    }, 350);
    history.back();
  } catch {}
}

function closeTopOverlay() {
  if (typeof isWordPopoverOpen === 'function' && isWordPopoverOpen()) {
    closeWordPopover();
    return true;
  }
  if (isModalOpen()) {
    if (typeof closeModal === 'function') closeModal();
    else {
      const ov = document.getElementById('modalOverlay');
      if (ov) ov.classList.add('hidden');
    }
    return true;
  }
  if (typeof grammarUiState !== 'undefined' && grammarUiState.placementModalOpen) {
    if (typeof closePlacementModal === 'function') closePlacementModal();
    else {
      grammarUiState.placementModalOpen = false;
      render();
    }
    return true;
  }
  if (isDrawerOpen()) {
    closeDrawer();
    return true;
  }
  if (currentView === 'section' && searchOpen) {
    searchOpen = false;
    searchQuery = '';
    render();
    return true;
  }
  if (currentView === 'section' && currentSection === 'words' && typeof wordFiltersOpen !== 'undefined' && wordFiltersOpen) {
    wordFiltersOpen = false;
    render();
    return true;
  }
  return false;
}

function applyNavEntry(entry) {
  const safeEntry = (entry && entry.view) ? entry : { view: 'home', params: {} };
  const view = safeEntry.view;
  const p = safeEntry.params || {};

  stopAutoListen();
  stopDialogueSequence(false);
  if (typeof cleanupSpeechOnCardChange === 'function') cleanupSpeechOnCardChange();
  if (typeof TTSEngine !== 'undefined' && TTSEngine && typeof TTSEngine.stop === 'function') {
    TTSEngine.stop();
  }

  currentView = view;
  searchOpen = false;
  searchQuery = '';
  if (typeof wordFiltersOpen !== 'undefined') wordFiltersOpen = false;

  if (view === 'section') {
    currentSection = p.section || 'sentences';
    currentSectionTab = p.sectionTab || 'study';
    studyModeView = p.studyModeView || 'topics';
    activeSentenceGroup = p.sentenceGroup || null;
    activeWordGroup = p.wordGroup || null;
    activeWordLevel = p.wordLevel || null;
    activeDialogueGroup = p.dialogueGroup || null;
    activeDialogueId = p.dialogueId || null;
    settingsSubPage = null;
    returnToSettings = false;

    if (
      p.studySessionActive &&
      Array.isArray(p.studySessionQueueIds) &&
      p.studySessionQueueIds.length
    ) {
      studySession = {
        active: true,
        sec: p.studySessionSec || currentSection,
        group: p.studySessionGroup || '',
        topic: p.studySessionTopic || '',
        order: p.studySessionOrder || studyOrder,
        queueIds: p.studySessionQueueIds.slice(),
        idx: Math.max(0, Math.min(p.studySessionQueueIds.length - 1, Number(p.studySessionIdx) || 0))
      };
    } else if (
      p.studySessionActive &&
      studySession &&
      studySession.sec === currentSection &&
      Array.isArray(studySession.queueIds) &&
      studySession.queueIds.length
    ) {
      studySession.active = true;
    } else {
      studySession = { active: false, sec: currentSection, group: '', topic: '', order: studyOrder, queueIds: [], idx: 0 };
    }

    if (currentSection === 'tenses' && typeof grammarUiState !== 'undefined') {
      grammarUiState.placementModalOpen = false;
      grammarUiState.activeLessonId = p.grammarLessonId || null;
      grammarUiState.groupQuiz = p.grammarGroupQuizCatId ? { catId: p.grammarGroupQuizCatId } : null;
      if (p.grammarDrillMode) {
        if (!grammarUiState.drillRunner || grammarUiState.drillRunner.mode !== p.grammarDrillMode) {
          if (
            p.grammarDrillMode === 'lesson' &&
            p.grammarLessonId &&
            typeof getGrammarLessonById === 'function' &&
            typeof buildLessonRunnerSteps === 'function' &&
            typeof createRunnerState === 'function'
          ) {
            const lesson = getGrammarLessonById(p.grammarLessonId);
            const steps = lesson ? buildLessonRunnerSteps(lesson) : [];
            grammarUiState.drillRunner = steps.length ? createRunnerState('lesson', p.grammarLessonId, steps) : null;
          } else if (
            p.grammarDrillMode === 'group' &&
            p.grammarGroupQuizCatId &&
            typeof buildGroupQuizSteps === 'function' &&
            typeof createRunnerState === 'function'
          ) {
            const steps = buildGroupQuizSteps(p.grammarGroupQuizCatId);
            grammarUiState.drillRunner = steps.length ? createRunnerState('group', p.grammarGroupQuizCatId, steps) : null;
          } else {
            grammarUiState.drillRunner = null;
          }
        }
      } else {
        grammarUiState.drillRunner = null;
      }
    }
  } else if (view === 'globalReview') {
    settingsSubPage = null;
    returnToSettings = false;
    if (!p.reviewSessionActive) {
      reviewSessionActive = false;
      reviewQueue = [];
      reviewIdx = 0;
      reviewFlipped = false;
    }
  } else if (view === 'settings') {
    settingsSubPage = p.subPage || null;
    returnToSettings = false;
    checkStorageStatus(false);
  } else if (view === 'stats' || view === 'archive') {
    returnToSettings = !!p.returnToSettings;
    if (view === 'archive') archiveRenderLimit = PAGE_SIZE;
  } else if (view === 'offline') {
    settingsSubPage = null;
    returnToSettings = false;
    checkStorageStatus(false);
  } else if (view === 'dictation') {
    settingsSubPage = null;
    returnToSettings = false;
    if (!dictState.initialized) startDictationSession(dictState.filter, dictState.level, false);
  } else {
    settingsSubPage = null;
    returnToSettings = false;
  }

  render();
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function navBack(opts = {}) {
  const fromPopState = !!opts.fromPopState;

  // 1) Close top open modal / filter / drawer first
  if (closeTopOverlay()) {
    lastBackExitToastAt = 0;
    if (fromPopState) ensureBackGuardArmed();
    return true;
  }

  // 2) Pop one logical step from navStack
  if (navStack.length > 1) {
    lastBackExitToastAt = 0;
    navStack.pop();
    const target = navStack[navStack.length - 1];
    const prevPopping = isPoppingState;
    isPoppingState = true;
    try {
      applyNavEntry(target);
    } finally {
      isPoppingState = prevPopping;
    }
    if (fromPopState) ensureBackGuardArmed();
    else silentHistoryBack();
    return true;
  }

  // 3) Defensive fallback: if stack has 1 item but currentView is not home, go to home first
  if (currentView !== 'home') {
    lastBackExitToastAt = 0;
    navStack = [{ view: 'home', params: {} }];
    const prevPopping = isPoppingState;
    isPoppingState = true;
    try {
      applyNavEntry(navStack[0]);
    } finally {
      isPoppingState = prevPopping;
    }
    if (fromPopState) ensureBackGuardArmed();
    return true;
  }

  if (!fromPopState) return false;

  // 4) At Home root: show toast for 2 seconds; second press exits app
  const now = Date.now();
  if (lastBackExitToastAt && (now - lastBackExitToastAt) < 2000) {
    lastBackExitToastAt = 0;
    try {
      isPoppingState = true;
      if (navHistoryDepth > 0) {
        const drop = navHistoryDepth + 1;
        navHistoryDepth = 0;
        history.go(-drop);
      } else {
        history.back();
      }
    } catch {}
    return true;
  }

  lastBackExitToastAt = now;
  showToast('اضغط مرة أخرى للخروج', 2000);
  ensureBackGuardArmed();
  return true;
}

function handleBrowserPopState() {
  if (pendingSilentHistoryBacks > 0) {
    pendingSilentHistoryBacks -= 1;
    return;
  }
  if (isPoppingState) {
    isPoppingState = false;
    return;
  }
  navHistoryDepth = Math.max(0, navHistoryDepth - 1);
  navBack({ fromPopState: true });
}

function initBackHistoryGuard() {
  navStack = [captureCurrentNavEntry()];
  try {
    if (typeof history === 'undefined' || !history.replaceState || !history.pushState) return;
    history.replaceState({ qabasRoot: true }, '');
    history.pushState({ qabasGuard: true }, '');
    navHistoryDepth = 1;
    window.addEventListener('popstate', handleBrowserPopState);
  } catch {}
}

function handleHeaderLeftAction() {
  const isMain = (
    currentView === 'home' ||
    (currentView === 'globalReview' && !reviewSessionActive) ||
    currentView === 'dictation'
  );
  if (isMain) {
    openDrawer();
    return;
  }
  navBack();
}

function toggleSectionSearch() {
  searchOpen = !searchOpen;
  if (searchOpen) pushNavOverlayHistory();
  else searchQuery = '';
  render();
}

function setSectionSubTab(tab) {
  const nextTab = tab === 'fav' ? 'fav' : 'study';
  if (currentSectionTab === nextTab && !(nextTab === 'study' && studySession.active)) return;
  currentSectionTab = nextTab;
  if (nextTab === 'study') {
    studySession.active = false;
    studyRenderLimit = PAGE_SIZE;
  }
  pushNavState();
  render();
}

function openStudyListView() {
  if (studyModeView === 'list') return;
  studyModeView = 'list';
  pushNavState();
  render();
}

function navigate(view, param = null, fromHistory = false) {
  stopAutoListen();
  stopDialogueSequence(false);
  if (activeDialogueId && typeof clearLastRecording === 'function') clearLastRecording();
  currentView = view;
  if (view === 'section') {
    currentSection = param || 'sentences';
    currentSectionTab = 'study';
    searchOpen = false;
    searchQuery = '';
    topicFilter = 'ALL_RANDOM';
    isShuffled = true;
    cachedShuffleKey = '';
    studyRenderLimit = PAGE_SIZE;
    studyModeView = 'topics';
    activeSentenceGroup = null;
    sentenceGroupSearch = '';
    activeWordGroup = null;
    activeWordLevel = null;
    wordGroupSearch = '';
    wordLevelFilter = 'ALL';
    wordPosFilter = 'ALL';
    activeDialogueGroup = null;
    if (typeof grammarUiState !== 'undefined') grammarUiState.category = 'ALL';
    studySession = { active: false, sec: currentSection, group: '', topic: '', order: studyOrder, queueIds: [], idx: 0 };
    activeDialogueId = null;
  } else if (view === 'archive') {
    archiveRenderLimit = PAGE_SIZE;
    if (typeof canAutoProbeLocalServer === 'function' && canAutoProbeLocalServer()) {
      if (localTts.ok === true) {
        checkAutoImports();
      } else {
        checkLocalTts(false, { userInitiated: true }).then((ok) => {
          if (ok) checkAutoImports();
        });
      }
    }
  } else if (view === 'offline') {
    checkStorageStatus(false);
  } else if (view === 'settings') {
    settingsSubPage = (param && typeof param === 'object' && param.subPage) ? param.subPage : null;
    checkStorageStatus(false);
  } else if (view === 'globalReview') {
    stopAutoListen();
    reviewSessionActive = false;
    reviewQueue = [];
    reviewIdx = 0;
    reviewFlipped = false;
  } else if (view === 'dictation') {
    if (!dictState.initialized) startDictationSession(dictState.filter, dictState.level, false);
  }
  if (!fromHistory) {
    pushNavState();
  }
  render();
  window.scrollTo({ top: 0, behavior: 'auto' });
}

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

function updateHeaderAndNav() {
  const leftBtn = document.getElementById('headerLeftBtn');
  const titleEl = document.getElementById('headerTitle');
  const isMain = (currentView === 'home' || (currentView === 'globalReview' && !reviewSessionActive) || currentView === 'dictation');
  if (leftBtn) leftBtn.textContent = isMain ? '☰' : '→';

  if (titleEl) {
    if (currentView === 'home') titleEl.textContent = APP_NAME;
    else if (currentView === 'section') {
      titleEl.textContent = activeDialogueId ? 'تفاصيل المحادثة' : (SECTION_META[currentSection]?.label || APP_NAME);
    } else if (currentView === 'dictation') titleEl.textContent = 'الإملاء';
    else if (currentView === 'archive') titleEl.textContent = 'الأرشيف والاستيراد';
    else if (currentView === 'settings') titleEl.textContent = getSettingsHeaderTitle();
    else if (currentView === 'offline') titleEl.textContent = 'التخزين بدون إنترنت';
    else if (currentView === 'stats') titleEl.textContent = 'التقدّم والإحصاءات';
    else if (currentView === 'account') titleEl.textContent = 'الحساب';
    else if (currentView === 'favorites') titleEl.textContent = 'المفضّلة الشاملة';
    else if (currentView === 'privacy') titleEl.textContent = 'الخصوصية والأمان';
    else if (currentView === 'newCards') titleEl.textContent = 'بطاقات جديدة';
    else if (currentView === 'globalReview') titleEl.textContent = reviewSessionActive ? getReviewScopeTitle() : 'المراجعة';
  }

  const dueAll = getDueItems('all').length;
  const isStudyActive = (currentView === 'home' || currentView === 'section');
  const nav = document.getElementById('bottomNav');
  if (nav) {
    let navBtnStudy = document.getElementById('navBtnStudy');
    if (!navBtnStudy) {
      nav.innerHTML = `
        <div class="h-16 max-w-3xl mx-auto grid grid-cols-3 text-xs font-bold">
          <button id="navBtnStudy" onclick="returnToSettings=false; settingsSubPage=null; navigate('home')" class="flex flex-col items-center justify-center gap-0.5 text-slate-500 dark:text-[#94a3b8]"><span>📖</span><span>دراسة</span></button>
          <button id="navBtnReview" onclick="returnToSettings=false; settingsSubPage=null; navigate('globalReview')" class="relative flex flex-col items-center justify-center gap-0.5 text-slate-500 dark:text-[#94a3b8]"><span>🧠</span><span>مراجعة</span><span id="navReviewDueBadge" class="hidden absolute top-1.5 left-1/2 translate-x-3.5 px-1.5 rounded-full bg-rose-500 text-white text-[10px] leading-tight">0</span></button>
          <button id="navBtnDictation" onclick="returnToSettings=false; settingsSubPage=null; navigate('dictation')" class="flex flex-col items-center justify-center gap-0.5 text-slate-500 dark:text-[#94a3b8]"><span>✍️</span><span>إملاء</span></button>
        </div>
      `;
      navBtnStudy = document.getElementById('navBtnStudy');
    }
    const navBtnReview = document.getElementById('navBtnReview');
    const navBtnDictation = document.getElementById('navBtnDictation');
    const dueBadge = document.getElementById('navReviewDueBadge');
    const setNavBtnState = (btn, active) => {
      if (!btn) return;
      btn.classList.toggle('text-teal-500', active);
      btn.classList.toggle('text-slate-500', !active);
      btn.classList.toggle('dark:text-[#94a3b8]', !active);
    };
    setNavBtnState(navBtnStudy, isStudyActive);
    setNavBtnState(navBtnReview, currentView === 'globalReview');
    setNavBtnState(navBtnDictation, currentView === 'dictation');
    if (dueBadge) {
      if (dueAll > 0) {
        if (dueBadge.textContent !== String(dueAll)) dueBadge.textContent = String(dueAll);
        dueBadge.classList.remove('hidden');
      } else {
        dueBadge.classList.add('hidden');
      }
    }
  }
  updateFavBadges();
}

/*************************************************************************
 * 10. RENDER VIEWS (WITH IN-PLACE UPDATES TO PREVENT FLICKER)
 *************************************************************************/
function pulseCardSoftSwap(el) {
  if (!el) return;
  try {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  } catch {}
  el.classList.remove('qabas-card-soft-swap');
  void el.offsetWidth;
  el.classList.add('qabas-card-soft-swap');
}

function stripFadeClassFromSubtree(root) {
  if (!root || root.nodeType !== 1) return;
  if (root.classList && root.classList.contains('animate-fade')) {
    root.classList.remove('animate-fade');
  }
  if (typeof root.querySelectorAll === 'function') {
    root.querySelectorAll('.animate-fade').forEach(el => el.classList.remove('animate-fade'));
  }
}

function syncAttributesInPlace(target, source) {
  const srcAttrs = source.attributes;
  const tgtAttrs = target.attributes;
  for (let i = tgtAttrs.length - 1; i >= 0; i--) {
    const name = tgtAttrs[i].name;
    if (!source.hasAttribute(name)) target.removeAttribute(name);
  }
  for (let i = 0; i < srcAttrs.length; i++) {
    const { name, value } = srcAttrs[i];
    if (target.getAttribute(name) !== value) target.setAttribute(name, value);
  }
}

function syncNodeInPlace(target, source) {
  if (target.nodeType !== source.nodeType) {
    target.replaceWith(source.cloneNode(true));
    return;
  }
  if (target.nodeType === 3) {
    if (target.nodeValue !== source.nodeValue) target.nodeValue = source.nodeValue;
    return;
  }
  if (target.nodeType !== 1) return;
  if (target.tagName !== source.tagName) {
    target.replaceWith(source.cloneNode(true));
    return;
  }
  const tag = target.tagName;
  const keepInputFocus = (tag === 'INPUT' || tag === 'TEXTAREA') && document.activeElement === target;
  if (tag === 'INPUT' || tag === 'TEXTAREA') {
    const srcVal = source.value;
    syncAttributesInPlace(target, source);
    if (!keepInputFocus && target.value !== srcVal) target.value = srcVal;
    target.disabled = source.disabled;
    if (target.type === 'checkbox' || target.type === 'radio') target.checked = source.checked;
    return;
  }
  syncAttributesInPlace(target, source);
  syncDomChildrenInPlace(target, source);
}

function syncDomChildrenInPlace(target, source) {
  const tgtNodes = Array.from(target.childNodes);
  const srcNodes = Array.from(source.childNodes);
  const minLen = Math.min(tgtNodes.length, srcNodes.length);
  for (let i = 0; i < minLen; i++) {
    syncNodeInPlace(tgtNodes[i], srcNodes[i]);
  }
  for (let i = srcNodes.length; i < tgtNodes.length; i++) {
    tgtNodes[i].remove();
  }
  for (let i = tgtNodes.length; i < srcNodes.length; i++) {
    target.appendChild(srcNodes[i].cloneNode(true));
  }
}

function parseHtmlToFirstElement(html) {
  const tpl = document.createElement('template');
  tpl.innerHTML = String(html || '').trim();
  const el = tpl.content.firstElementChild;
  if (el) stripFadeClassFromSubtree(el);
  return el;
}

function tryUpdateStudySessionInPlace(options = {}) {
  const root = document.getElementById('studySessionRoot');
  if (!root || !studySession.active || studySession.sec !== currentSection) return false;
  const sec = studySession.sec;
  const map = new Map((items[sec] || []).map(x => [x.id, x]));
  const validIds = studySession.queueIds.filter(id => map.has(id));
  studySession.queueIds = validIds;
  if (!validIds.length) return false;
  if (studySession.idx >= validIds.length) studySession.idx = validIds.length - 1;
  if (studySession.idx < 0) studySession.idx = 0;
  const item = map.get(validIds[studySession.idx]);
  if (!item) return false;
  const p = progressMap[item.id];
  const isNew = isCardNew(item) || !hasSm2Schedule(item);
  const hasPrev = studySession.idx > 0;
  const hasNext = studySession.idx < validIds.length - 1;

  const prevCardId = root.getAttribute('data-active-card-id') || '';
  const cardChanged = prevCardId !== String(item.id);
  root.setAttribute('data-active-card-id', item.id);

  const topicBadge = document.getElementById('studySessionTopicBadge');
  if (topicBadge && topicBadge.textContent !== studySession.topic) topicBadge.textContent = studySession.topic;
  const orderBadge = document.getElementById('studySessionOrderBadge');
  const orderText = studySession.order === 'random' ? '🔀 عشوائي' : '🔢 بالترتيب';
  if (orderBadge && orderBadge.textContent !== orderText) orderBadge.textContent = orderText;
  const speedBtn = document.getElementById('studySessionSpeedBtn');
  const speedText = `${speechRate}x`;
  if (speedBtn && speedBtn.textContent !== speedText) speedBtn.textContent = speedText;
  const counterEl = document.getElementById('studySessionCounter');
  const counterText = `${studySession.idx + 1} / ${validIds.length}`;
  if (counterEl && counterEl.textContent !== counterText) counterEl.textContent = counterText;

  const cardSlot = document.getElementById('studySessionCardSlot');
  if (cardSlot) {
    const nextCardEl = parseHtmlToFirstElement(renderStudyCard(sec, item, true));
    if (nextCardEl) {
      if (cardSlot.firstElementChild) syncNodeInPlace(cardSlot.firstElementChild, nextCardEl);
      else cardSlot.appendChild(nextCardEl);
      if (cardChanged || options.pulse) pulseCardSoftSwap(cardSlot.firstElementChild);
    }
  }

  const prevBtn = document.getElementById('studySessionPrevBtn');
  if (prevBtn) {
    prevBtn.disabled = !hasPrev;
    prevBtn.className = `py-3 rounded-xl border ${hasPrev ? 'bg-white dark:bg-[#131c2e] border-slate-200 dark:border-[#24324a] active:scale-[0.99]' : 'bg-slate-100/60 dark:bg-[#131c2e]/40 border-slate-200/50 dark:border-[#24324a]/50 opacity-45 cursor-not-allowed'}`;
  }
  const nextBtn = document.getElementById('studySessionNextBtn');
  if (nextBtn) {
    nextBtn.disabled = !hasNext;
    nextBtn.className = `py-3 rounded-xl border ${hasNext ? 'bg-white dark:bg-[#131c2e] border-slate-200 dark:border-[#24324a] active:scale-[0.99]' : 'bg-slate-100/60 dark:bg-[#131c2e]/40 border-slate-200/50 dark:border-[#24324a]/50 opacity-45 cursor-not-allowed'}`;
  }

  const actionSlot = document.getElementById('studySessionActionSlot');
  if (actionSlot) {
    const actionHtml = isNew
      ? `<button type="button" data-sec="${escapeAttr(sec)}" data-id="${escapeAttr(item.id)}" onclick="markStudiedFromBtn(this)" class="w-full py-3.5 rounded-2xl bg-teal-500 text-slate-950 font-extrabold text-sm active:scale-[0.99] transition">✅ درستُها (أضف للمراجعة)</button>`
      : `<div class="w-full py-3 px-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 font-extrabold text-xs text-center">✓ مضافة للمراجعة${(p?.due || p?.dueAt) ? ` • الموعد: ${escapeHtml(formatProgressDue(p))}` : ''}</div>`;
    const nextAction = parseHtmlToFirstElement(actionHtml);
    if (nextAction) {
      if (actionSlot.firstElementChild) syncNodeInPlace(actionSlot.firstElementChild, nextAction);
      else actionSlot.appendChild(nextAction);
    }
  }
  return true;
}

function tryUpdateReviewInPlace() {
  const root = document.getElementById('globalReviewRoot');
  const uiSlot = document.getElementById('reviewUiSlot');
  if (!root || !uiSlot || !reviewSessionActive) return false;

  const dueScope = getDueItems(activeReviewScope).length;
  const dueEl = document.getElementById('reviewDueScopeCount');
  if (dueEl && dueEl.textContent !== String(dueScope)) dueEl.textContent = String(dueScope);
  const todayEl = document.getElementById('reviewTodayCount');
  const todayStr = String(stats.reviewedToday || 0);
  if (todayEl && todayEl.textContent !== todayStr) todayEl.textContent = todayStr;
  const titleEl = document.getElementById('reviewScopeTitle');
  const titleStr = `🧠 ${getReviewScopeTitle()}`;
  if (titleEl && titleEl.textContent !== titleStr) titleEl.textContent = titleStr;

  const curEntry = (reviewQueue.length && reviewIdx < reviewQueue.length) ? reviewQueue[reviewIdx] : null;
  const nextCardKey = curEntry ? `${curEntry.item.id}|${reviewIdx}` : '__DONE__';
  const prevCardKey = root.getAttribute('data-active-review-key') || '';
  const cardChanged = prevCardKey !== nextCardKey;
  root.setAttribute('data-active-review-key', nextCardKey);

  const nextUi = parseHtmlToFirstElement(renderReviewUI(activeReviewScope));
  if (!nextUi) return false;
  // Stabilize height on the main review card box so flipping/advancing doesn't jump
  if (curEntry && nextUi.children && nextUi.children[1]) {
    nextUi.children[1].classList.add('qabas-review-card-stable');
  }

  if (uiSlot.firstElementChild) syncNodeInPlace(uiSlot.firstElementChild, nextUi);
  else uiSlot.appendChild(nextUi);

  if (cardChanged && curEntry && uiSlot.firstElementChild?.children?.[1]) {
    pulseCardSoftSwap(uiSlot.firstElementChild.children[1]);
  }
  return true;
}

function tryUpdateDictationInPlace() {
  const main = document.getElementById('mainContent');
  if (!main) return false;
  const existing = main.querySelector('[data-dict-root="1"]');
  if (!existing) return false;

  const nextRoot = parseHtmlToFirstElement(renderDictationTab());
  if (!nextRoot) return false;
  nextRoot.setAttribute('data-dict-root', '1');
  const nextCard = nextRoot.querySelector('section');
  if (nextCard) nextCard.classList.add('qabas-card-stable');

  const curEntry = (dictState.queue && dictState.idx < dictState.queue.length) ? dictState.queue[dictState.idx] : null;
  const nextKey = curEntry ? `${curEntry.cardId}|${dictState.idx}|${dictState.level}` : '__EMPTY__';
  const prevKey = existing.getAttribute('data-dict-card-key') || '';
  nextRoot.setAttribute('data-dict-card-key', nextKey);

  syncNodeInPlace(existing, nextRoot);

  if (curEntry && prevKey !== nextKey) {
    const liveCard = existing.querySelector('section');
    if (liveCard) pulseCardSoftSwap(liveCard);
  }
  return true;
}

function render() {
  if (pendingNavSync) {
    pendingNavSync = false;
    pushNavState();
  }
  updateHeaderAndNav();
  renderSwUpdateBanner();
  renderPwaInstallBanner();
  const main = document.getElementById('mainContent');
  if (!main) return;
  if (currentView === 'section' && !activeDialogueId && currentSectionTab === 'study' && studySession.active && studySession.sec === currentSection) {
    if (tryUpdateStudySessionInPlace()) { updateCacheDotsOnly(); return; }
  }
  if (currentView === 'globalReview' && reviewSessionActive) {
    if (tryUpdateReviewInPlace()) { updateCacheDotsOnly(); return; }
  }
  if (currentView === 'dictation') {
    if (tryUpdateDictationInPlace()) { updateCacheDotsOnly(); return; }
  }
  if (currentView === 'home') main.innerHTML = renderHome();
  else if (currentView === 'section') main.innerHTML = activeDialogueId ? renderDialogueDetail(activeDialogueId) : renderSection();
  else if (currentView === 'dictation') {
    main.innerHTML = renderDictationTab();
    const dr = main.firstElementChild;
    if (dr) {
      dr.setAttribute('data-dict-root', '1');
      const curEntry = (dictState.queue && dictState.idx < dictState.queue.length) ? dictState.queue[dictState.idx] : null;
      dr.setAttribute('data-dict-card-key', curEntry ? `${curEntry.cardId}|${dictState.idx}|${dictState.level}` : '__EMPTY__');
      const secEl = dr.querySelector('section');
      if (secEl) secEl.classList.add('qabas-card-stable');
    }
  }
  else if (currentView === 'globalReview') {
    main.innerHTML = renderGlobalReviewTab();
    const revUi = document.getElementById('reviewUiSlot')?.firstElementChild;
    if (revUi && reviewQueue.length && reviewIdx < reviewQueue.length && revUi.children?.[1]) {
      revUi.children[1].classList.add('qabas-review-card-stable');
    }
  }
  else if (currentView === 'archive') main.innerHTML = renderArchive();
  else if (currentView === 'offline') main.innerHTML = renderOffline();
  else if (currentView === 'settings') { main.innerHTML = renderSettings(); renderApiTestStatusBox(); }
  else if (currentView === 'stats') main.innerHTML = renderStats();
  else if (currentView === 'favorites') main.innerHTML = renderGlobalFavorites();
  else if (currentView === 'account') main.innerHTML = renderAccountView();
  else if (currentView === 'privacy') main.innerHTML = renderPrivacy();
  else if (currentView === 'newCards') main.innerHTML = renderNewCardsView();
  updateCacheDotsOnly();
  initHorizontalScrollStrips();
}

function initHorizontalScrollStrips() {
  document.querySelectorAll('[data-hscroll-wrap]').forEach(wrap => {
    const track = wrap.querySelector('.qabas-hscroll-track');
    const prevBtn = wrap.querySelector('[data-hscroll-dir="prev"]');
    const nextBtn = wrap.querySelector('[data-hscroll-dir="next"]');
    if (!track) return;
    const isRtl = getComputedStyle(track).direction === 'rtl';
    const updateBtns = () => {
      const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
      const overflows = maxScroll > 2;
      const pos = Math.abs(track.scrollLeft);
      if (prevBtn) {
        prevBtn.classList.toggle('is-hidden', !overflows);
        prevBtn.disabled = !overflows || pos <= 2;
      }
      if (nextBtn) {
        nextBtn.classList.toggle('is-hidden', !overflows);
        nextBtn.disabled = !overflows || pos >= maxScroll - 2;
      }
    };
    if (!track.dataset.hscrollBound) {
      track.dataset.hscrollBound = '1';
      track.addEventListener('wheel', (e) => {
        if (e.deltaY === 0) return;
        if (track.scrollWidth <= track.clientWidth + 1) return;
        e.preventDefault();
        track.scrollLeft += (isRtl ? -e.deltaY : e.deltaY);
      }, { passive: false });
      track.addEventListener('scroll', updateBtns, { passive: true });
      if (prevBtn) prevBtn.addEventListener('click', () => { track.scrollLeft += (isRtl ? 200 : -200); });
      if (nextBtn) nextBtn.addEventListener('click', () => { track.scrollLeft += (isRtl ? -200 : 200); });
    }
    updateBtns();
    requestAnimationFrame(updateBtns);
  });
}

function exitReviewSession() {
  if (typeof cleanupSpeechOnCardChange === 'function') cleanupSpeechOnCardChange();
  if (!isPoppingState && navStack.length > 1 && navStack[navStack.length - 1]?.params?.reviewSessionActive) {
    navBack();
    return;
  }
  stopAutoListen();
  if (typeof exitFluencySprint === 'function' && typeof isFluencySprintActive === 'function' && isFluencySprintActive()) {
    exitFluencySprint(false);
  }
  reviewSessionActive = false;
  reviewQueue = [];
  reviewIdx = 0;
  reviewFlipped = false;
  render();
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function startAllReview() {
  startReview('all');
  pushNavState();
  render();
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function startSectionReview(sec) {
  if (sec === 'dialogues') {
    showToast('المحادثات لا تحتوي بطاقات SM-2 مستقلة — راجع مفرداتها من قسمَي الكلمات والجمل.', 3800);
    return;
  }
  if (!REVIEW_SECS.includes(sec)) return;
  startReview(sec);
  pushNavState();
  render();
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function getSortedCustomSessions() {
  return [...customSessions].sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned));
}

function customSessionScope(s) {
  return { type: 'custom', id: s.id, name: s.name, sections: s.sections || [], topics: s.topics || [] };
}

function startCustomSession(id) {
  const s = customSessions.find(x => x.id === id);
  if (!s) { showToast('الجلسة غير موجودة.'); return; }
  startReview(customSessionScope(s));
  pushNavState();
  render();
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function togglePinCustomSession(id) {
  const s = customSessions.find(x => x.id === id);
  if (!s) return;
  s.pinned = !s.pinned;
  persistCustomSessions();
  render();
  showToast(s.pinned ? 'تم تثبيت الجلسة وحمايتها من الحذف 📌' : 'تم فك تثبيت الجلسة');
}

let activeRenameSessionId = '';
function openRenameCustomSessionModal(id) {
  const idx = customSessions.findIndex(x => x.id === id);
  if (idx < 0) return;
  const s = customSessions[idx];
  activeRenameSessionId = s.id;
  const defaultLabel = `جلسة مخصصة ${idx + 1}`;
  const box = document.getElementById('modalBox');
  if (!box) return;
  pushNavOverlayHistory();
  box.innerHTML = `
    <div id="renameCustomSessionModal" class="space-y-4">
      <div class="flex items-center justify-between gap-2">
        <h3 class="font-extrabold text-sm sm:text-base">✎ إعادة تسمية الجلسة</h3>
        <button type="button" onclick="closeModal()" class="w-8 h-8 rounded-lg bg-slate-100 dark:bg-[#1c2840] font-bold text-xs">✕</button>
      </div>
      <div class="space-y-1.5">
        <input id="renameCustomSessionInput" type="text" maxlength="40" value="${escapeAttr(s.name)}" placeholder="${escapeAttr(defaultLabel)}" onkeydown="if(event.key==='Enter'){event.preventDefault();saveRenameCustomSessionModal();}" class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a] text-sm font-bold focus:outline-none focus:border-teal-400" />
        <div class="text-[11px] text-slate-500 dark:text-[#94a3b8]">اتركه فارغاً للعودة إلى التسمية الافتراضية (${escapeHtml(defaultLabel)}).</div>
      </div>
      <div class="grid grid-cols-2 gap-2 text-xs font-extrabold">
        <button type="button" id="btnConfirmRenameSession" onclick="saveRenameCustomSessionModal()" class="py-3 rounded-xl bg-teal-500 text-slate-950">حفظ الاسم</button>
        <button type="button" onclick="closeModal()" class="py-3 rounded-xl bg-slate-200 dark:bg-[#1c2840]">إلغاء</button>
      </div>
    </div>
  `;
  document.getElementById('modalOverlay')?.classList.remove('hidden');
  try {
    const inp = document.getElementById('renameCustomSessionInput');
    if (inp) { inp.focus(); inp.select(); }
  } catch {}
}

function saveRenameCustomSessionModal() {
  const idx = customSessions.findIndex(x => x.id === activeRenameSessionId);
  if (idx < 0) { closeModal(); return; }
  const raw = (document.getElementById('renameCustomSessionInput')?.value || '').trim().slice(0, 40);
  const newName = raw || `جلسة مخصصة ${idx + 1}`;
  customSessions[idx].name = newName;
  activeRenameSessionId = '';
  persistCustomSessions();
  closeModal();
  render();
  showToast('تم حفظ اسم الجلسة ✓');
}

function deleteCustomSession(id) {
  const target = customSessions.find(x => x.id === id);
  if (!target) return;
  if (target.pinned) {
    showToast('الجلسة مثبّتة ومحمية — فك التثبيت أولاً لحذفها 🔒');
    return;
  }
  const before = customSessions.length;
  customSessions = customSessions.filter(x => x.id !== id);
  if (customSessions.length === before) return;
  persistCustomSessions();
  render();
  showToast('تم حذف الجلسة المخصصة ✓');
}

function secLabelForReview(sec) {
  return sec === 'tenses' ? 'القواعد والترجمة' : (SECTION_META[sec]?.label || sec);
}

function describeCustomSession(s) {
  const parts = [];
  (s.sections || []).forEach(sec => parts.push(secLabelForReview(sec)));
  (s.topics || []).forEach(t => parts.push(`${secLabelForReview(t.sec)}: ${t.topic}`));
  return parts.join(' • ') || '—';
}

function toggleCustomSessionGroup(el) {
  if (!el) return;
  const sec = el.getAttribute('data-sec') || 'sentences';
  const grp = el.getAttribute('data-group') || '';
  if (!grp) return;
  const checked = !!el.checked;
  document.querySelectorAll(`.cs-topic-check[data-sec="${sec}"]`).forEach(cb => {
    if ((cb.getAttribute('data-group') || '') === grp) cb.checked = checked;
  });
}

function syncCustomSessionGroupCheckbox(el) {
  if (!el) return;
  const sec = el.getAttribute('data-sec') || 'sentences';
  const grp = el.getAttribute('data-group') || '';
  if (!grp) return;
  const grpCb = Array.from(document.querySelectorAll(`.cs-group-check[data-sec="${sec}"]`)).find(c => (c.getAttribute('data-group') || '') === grp);
  if (!grpCb) return;
  const kids = Array.from(document.querySelectorAll(`.cs-topic-check[data-sec="${sec}"]`)).filter(c => (c.getAttribute('data-group') || '') === grp);
  if (!kids.length) return;
  const checkedCount = kids.filter(c => c.checked).length;
  grpCb.checked = checkedCount === kids.length;
  grpCb.indeterminate = checkedCount > 0 && checkedCount < kids.length;
}

function openCustomSessionModal() {
  const box = document.getElementById('modalBox');
  if (!box) return;
  const groups = REVIEW_SECS.map(sec => {
    const m = SECTION_META[sec];
    if (sec === 'sentences' || sec === 'words') {
      const grpList = sec === 'words' ? getWordGroupsSummary(true) : getSentenceGroupsSummary();
      const grpHtml = grpList.map(g => {
        const gTopics = sec === 'words' ? getWordGroupTopicsSummary(g.id, true) : getSentenceGroupTopicsSummary(g.id);
        const disabledAttr = !gTopics.length ? 'disabled' : '';
        return `
          <details class="rounded-xl bg-white/80 dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] px-2.5 py-2 ${!gTopics.length ? 'opacity-55' : ''}">
            <summary class="flex items-center justify-between gap-2 cursor-pointer select-none text-[11px] font-extrabold">
              <span class="flex items-center gap-2 min-w-0">
                <input type="checkbox" class="cs-group-check accent-teal-500 w-3.5 h-3.5 shrink-0" data-sec="${escapeAttr(sec)}" data-group="${escapeAttr(g.id)}" ${disabledAttr} onclick="event.stopPropagation()" onchange="toggleCustomSessionGroup(this)" />
                <span class="truncate">${g.icon} ${escapeHtml(g.label)}</span>
              </span>
              <span class="text-[10px] text-slate-400 font-bold shrink-0">(${g.total})</span>
            </summary>
            ${gTopics.length ? `
              <div class="mt-2 pt-2 border-t border-slate-200/70 dark:border-[#24324a] grid grid-cols-1 gap-1.5 pr-5">
                ${gTopics.map(t => `
                  <label class="flex items-center gap-2 text-[11px] font-bold cursor-pointer">
                    <input type="checkbox" class="cs-topic-check accent-teal-500 w-3.5 h-3.5" data-sec="${escapeAttr(sec)}" data-group="${escapeAttr(g.id)}" data-topic="${escapeAttr(t.topic)}" onchange="syncCustomSessionGroupCheckbox(this)" />
                    <span>${escapeHtml(t.topic)} <span class="text-slate-400">(${t.total})</span></span>
                  </label>
                `).join('')}
              </div>
            ` : `<div class="mt-1.5 pr-5 text-[10px] text-slate-400">لا توجد مواضيع في هذه الفئة بعد.</div>`}
          </details>
        `;
      }).join('');
      return `
        <div class="p-3 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a] space-y-2">
          <label class="flex items-center gap-2 text-xs font-extrabold cursor-pointer">
            <input type="checkbox" class="cs-sec-check accent-teal-500 w-4 h-4" data-sec="${escapeAttr(sec)}" />
            <span>${m.icon} ${escapeHtml(secLabelForReview(sec))} <span class="text-slate-400 font-bold">(كل الفئات والمواضيع)</span></span>
          </label>
          <div class="space-y-1.5 pr-1">${grpHtml}</div>
        </div>`;
    }
    const tops = getSectionTopicsSummary(sec);
    return `
      <div class="p-3 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a] space-y-2">
        <label class="flex items-center gap-2 text-xs font-extrabold cursor-pointer">
          <input type="checkbox" class="cs-sec-check accent-teal-500 w-4 h-4" data-sec="${escapeAttr(sec)}" />
          <span>${m.icon} ${escapeHtml(secLabelForReview(sec))} <span class="text-slate-400 font-bold">(كل المواضيع)</span></span>
        </label>
        <div class="grid grid-cols-1 gap-1.5 pr-6">
          ${tops.map(t => `
            <label class="flex items-center gap-2 text-[11px] font-bold cursor-pointer">
              <input type="checkbox" class="cs-topic-check accent-teal-500 w-3.5 h-3.5" data-sec="${escapeAttr(sec)}" data-topic="${escapeAttr(t.topic)}" />
              <span>${escapeHtml(t.topic)} <span class="text-slate-400">(${t.total})</span></span>
            </label>
          `).join('') || '<div class="text-[11px] text-slate-400">لا توجد مواضيع بعد.</div>'}
        </div>
      </div>`;
  }).join('');
  box.innerHTML = `
    <div id="customSessionModal" class="space-y-4">
      <div class="flex items-center justify-between gap-2">
        <h3 class="font-extrabold text-sm sm:text-base">➕ تخصيص جلسة مراجعة</h3>
        <button type="button" onclick="closeModal()" class="w-8 h-8 rounded-lg bg-slate-100 dark:bg-[#1c2840] font-bold text-xs">✕</button>
      </div>
      <input id="customSessionName" type="text" maxlength="40" placeholder="اسم الجلسة (مثال: مصطلحات الدراسة)" class="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a] text-sm font-bold focus:outline-none focus:border-teal-400" />
      <div class="text-[11px] font-bold text-slate-500 dark:text-[#94a3b8]">اختر الأقسام و/أو المواضيع الفرعية التي تُصفّى بها بطاقات المراجعة المستحقة:</div>
      <div class="space-y-2.5">${groups}</div>
      <div class="grid grid-cols-2 gap-2 text-xs font-extrabold">
        <button type="button" id="btnSaveCustomSession" onclick="saveCustomSessionModal()" class="py-3 rounded-xl bg-teal-500 text-slate-950">حفظ الجلسة</button>
        <button type="button" onclick="closeModal()" class="py-3 rounded-xl bg-slate-200 dark:bg-[#1c2840]">إلغاء</button>
      </div>
    </div>`;
  document.getElementById('modalOverlay')?.classList.remove('hidden');
  pushNavOverlayHistory();
}

function saveCustomSessionModal() {
  const rawName = (document.getElementById('customSessionName')?.value || '').trim().slice(0, 40);
  const name = rawName || `جلسة مخصصة ${customSessions.length + 1}`;
  const sections = Array.from(document.querySelectorAll('.cs-sec-check:checked'))
    .map(el => el.getAttribute('data-sec') || '').filter(s => REVIEW_SECS.includes(s));
  const seenTopics = new Set();
  const topics = [];
  Array.from(document.querySelectorAll('.cs-topic-check:checked')).forEach(el => {
    const sec = el.getAttribute('data-sec') || '';
    const topic = el.getAttribute('data-topic') || '';
    const group = el.getAttribute('data-group') || '';
    if (!REVIEW_SECS.includes(sec) || !topic || sections.includes(sec)) return;
    const key = `${sec}|${topic}`;
    if (seenTopics.has(key)) return;
    seenTopics.add(key);
    topics.push(group ? { sec, topic, group } : { sec, topic });
  });
  if (!sections.length && !topics.length) { showToast('اختر قسماً أو موضوعاً فرعياً واحداً على الأقل.'); return; }
  customSessions.push({
    id: 'cs_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    name, pinned: false, sections, topics, createdAt: Date.now()
  });
  persistCustomSessions();
  closeModal();
  render();
  showToast('تم حفظ الجلسة المخصصة ✓');
}

function renderReviewTopBarHtml() {
  const goal = Math.max(1, Number(settings.dailyGoal) || 10);
  const doneToday = stats.lastStudyDate === todayIso() ? (Number(stats.reviewedToday) || 0) : 0;
  const pct = Math.min(100, Math.round((doneToday / goal) * 100));
  const streak = Math.max(0, Number(stats.streak) || 0);
  const goalDone = doneToday >= goal;
  return `
    <div id="reviewDailyTopBar" class="p-3 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-2">
      <div class="flex items-center justify-between gap-2 text-xs font-extrabold">
        <div class="flex items-center gap-1.5">
          <span>${goalDone ? '🎯' : '📈'} هدف اليوم:</span>
          <span class="${goalDone ? 'text-emerald-500' : 'text-teal-500'} en-text">${doneToday} / ${goal}</span>
        </div>
        <span class="px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/25 text-[11px] font-extrabold">🔥 ${streak} يوم</span>
      </div>
      <div class="qabas-progress-track"><div class="qabas-progress-fill" style="width:${pct}%"></div></div>
    </div>`;
}

function renderTrueRetentionBadgeHtml() {
  if (typeof computeTrueRetentionStats !== 'function') return '';
  const tr = computeTrueRetentionStats(30);
  const rateText = tr.rate === null ? '—' : `${tr.rate}%`;
  const toneClass = tr.rate === null
    ? 'is-empty'
    : (tr.belowTarget ? 'is-low' : 'is-ok');
  return `
    <div id="trueRetentionCard" class="qabas-retention-card ${toneClass}">
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <div class="flex items-center gap-2 min-w-0">
          <span class="text-xs font-extrabold">🎯 الاحتفاظ الحقيقي <span class="text-[10px] font-bold text-slate-400">(آخر ${tr.days} يوماً)</span></span>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <span id="trueRetentionRate" class="qabas-retention-pill en-text">${rateText}</span>
          <span class="text-[11px] font-bold text-slate-500 dark:text-[#94a3b8] en-text">الهدف: ${tr.target}%</span>
        </div>
      </div>
      ${tr.hint ? `<div class="text-[11px] font-semibold text-amber-600 dark:text-amber-400 mt-1">${escapeHtml(tr.hint)}</div>` : (tr.total > 0 ? `<div class="text-[10px] font-semibold text-slate-400 mt-1">بناءً على ${tr.total} مراجعة (${tr.pass} ناجحة / ${tr.fail} إعادة)</div>` : '')}
    </div>`;
}

function renderWeeklyForecastHtml() {
  const fc = typeof getWeeklyReviewForecast === 'function' ? getWeeklyReviewForecast() : null;
  if (!fc) return renderTrueRetentionBadgeHtml();
  return `
    ${renderTrueRetentionBadgeHtml()}
    <details id="reviewWeeklyForecast" class="p-3.5 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-xs">
      <summary class="font-extrabold cursor-pointer flex items-center justify-between gap-2">
        <span>📅 توقّع المراجعات (7 أيام)</span>
        <span class="text-[11px] font-bold text-teal-600 dark:text-teal-400">${fc.total} بطاقة</span>
      </summary>
      <div class="grid grid-cols-7 gap-1.5 pt-3 text-center">
        ${fc.days.map(d => {
          const h = d.count > 0 ? Math.max(16, Math.round((d.count / fc.max) * 100)) : 12;
          return `
            <div class="space-y-1">
              <div class="text-[10px] font-extrabold ${d.count > 0 ? 'text-teal-600 dark:text-teal-400' : 'text-slate-400'}">${d.count}</div>
              <div class="qabas-forecast-bar-wrap"><div class="qabas-forecast-bar ${d.count === 0 ? 'is-zero' : ''}" style="height:${h}%"></div></div>
              <div class="text-[10px] font-bold text-slate-500 dark:text-[#94a3b8] truncate">${escapeHtml(d.label)}</div>
            </div>`;
        }).join('')}
      </div>
    </details>`;
}

function renderReviewSessionPicker() {
  const dueAll = getDueItems('all').length;
  const leechCount = typeof getLeechItems === 'function' ? getLeechItems('all').length : 0;
  const isLeechFilter = !!(typeof reviewLeechOnly !== 'undefined' && reviewLeechOnly);
  const quick = ['sentences', 'words', 'dialogues', 'tenses'].map(sec => {
    const m = SECTION_META[sec];
    const cnt = sec === 'dialogues' ? 0 : getDueItems(sec).length;
    return `
      <button type="button" id="quickReview_${sec}" data-sec="${escapeAttr(sec)}" onclick="startSectionReviewFromBtn(this)" class="p-3.5 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] hover:border-teal-500/50 text-right flex items-center justify-between gap-2 active:scale-[0.99] transition">
        <div class="flex items-center gap-2 min-w-0">
          <span class="w-9 h-9 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-lg flex items-center justify-center shrink-0">${m.icon}</span>
          <span class="font-extrabold text-xs sm:text-sm truncate">${escapeHtml(sec === 'tenses' ? 'القواعد' : m.label)}</span>
        </div>
        <span class="quick-due px-2 py-0.5 rounded-full text-[11px] font-extrabold shrink-0 ${cnt > 0 ? 'bg-rose-500/15 text-rose-500' : 'bg-slate-100 dark:bg-[#1c2840] text-slate-400'}">${cnt}</span>
      </button>`;
  }).join('');
  const custom = getSortedCustomSessions().map(s => {
    const cnt = getDueItems(customSessionScope(s)).length;
    const isPinned = !!s.pinned;
    return `
      <div class="custom-session-row flex items-center gap-1.5">
        <button type="button" data-session-id="${escapeAttr(s.id)}" onclick="startCustomSessionFromBtn(this)" class="flex-1 min-w-0 p-3 rounded-xl bg-slate-50 dark:bg-[#0b1220] border ${isPinned ? 'border-amber-500/35' : 'border-slate-200 dark:border-[#24324a]'} hover:border-teal-500/50 text-right flex items-center justify-between gap-2">
          <div class="min-w-0">
            <div class="font-extrabold text-xs truncate flex items-center gap-1">${isPinned ? '<span class="text-amber-500 text-[11px]" title="مثبّتة">📌</span>' : ''}<span>${escapeHtml(s.name)}</span></div>
            <div class="text-[10px] text-slate-500 dark:text-[#94a3b8] font-semibold truncate">${escapeHtml(describeCustomSession(s))}</div>
          </div>
          <span class="px-2 py-0.5 rounded-full text-[11px] font-extrabold shrink-0 ${cnt > 0 ? 'bg-rose-500/15 text-rose-500' : 'bg-slate-100 dark:bg-[#1c2840] text-slate-400'}">${cnt}</span>
        </button>
        <button type="button" data-session-id="${escapeAttr(s.id)}" onclick="renameCustomSessionFromBtn(this)" title="إعادة تسمية الجلسة" aria-label="إعادة تسمية الجلسة" class="w-9 h-9 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300 hover:text-teal-500 font-extrabold text-xs shrink-0">✎</button>
        <button type="button" data-session-id="${escapeAttr(s.id)}" onclick="togglePinCustomSessionFromBtn(this)" title="${isPinned ? 'مثبّتة ومحمية — اضغط لفك التثبيت' : 'تثبيت وحماية من الحذف'}" aria-label="${isPinned ? 'فك تثبيت الجلسة' : 'تثبيت الجلسة'}" class="w-9 h-9 rounded-xl text-xs font-extrabold shrink-0 border transition ${isPinned ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/35' : 'bg-slate-100 dark:bg-[#1c2840] text-slate-400 border-transparent hover:text-amber-500'}">${isPinned ? '🔒' : '📌'}</button>
        ${!isPinned ? `<button type="button" data-session-id="${escapeAttr(s.id)}" onclick="deleteCustomSessionFromBtn(this)" title="حذف الجلسة" aria-label="حذف الجلسة" class="w-9 h-9 rounded-xl bg-rose-500/10 text-rose-500 font-extrabold shrink-0">×</button>` : ''}
      </div>`;
  }).join('');
  return `
    <div id="reviewSessionPicker" class="space-y-4 animate-fade">
      ${renderReviewTopBarHtml()}

      <div class="flex items-center gap-2 flex-wrap">
        <button type="button" onclick="toggleReviewLeechFilter(false)" class="px-3 py-1.5 rounded-full text-xs font-extrabold border transition ${!isLeechFilter ? 'bg-teal-500 text-slate-950 border-teal-500' : 'bg-white dark:bg-[#131c2e] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-[#24324a]'}">الكل</button>
        <button type="button" id="btnFilterLeeches" onclick="toggleReviewLeechFilter(true)" class="px-3 py-1.5 rounded-full text-xs font-extrabold border transition ${isLeechFilter ? 'bg-rose-500 text-white border-rose-500' : 'bg-white dark:bg-[#131c2e] text-rose-500 border-rose-500/30'}">صعبة (${leechCount})</button>
        <button type="button" id="btnPickerLearningSettings" onclick="navigate('settings', { subPage: 'learning' })" class="mr-auto px-2.5 py-1.5 rounded-full text-[11px] font-bold text-slate-500 dark:text-[#94a3b8] hover:text-teal-600 dark:hover:text-teal-400 border border-slate-200/80 dark:border-[#24324a] bg-white/70 dark:bg-[#131c2e]/70 transition" title="ضبط الجرعة اليومية وأسلوب المراجعة والقواعد والمزج الذكي">⚙️ نظام التعلّم</button>
      </div>

      <button type="button" id="btnReviewAll" onclick="startAllReview()" class="w-full p-4 rounded-2xl ${isLeechFilter ? 'bg-rose-500 text-white' : 'bg-teal-500 text-slate-950'} flex items-center justify-between gap-3 text-right active:scale-[0.99] transition">
        <div class="space-y-0.5">
          <div class="font-extrabold text-sm sm:text-base">${isLeechFilter ? '🔴 مراجعة البطاقات الصعبة فقط' : '🧠 مراجعة شاملة (عشوائي من الكل)'}</div>
          <div class="text-[11px] font-bold opacity-80">راجعت اليوم: ${stats.reviewedToday || 0}</div>
        </div>
        <span id="reviewAllDueCount" class="px-3 py-1 rounded-full bg-slate-950/15 text-sm font-extrabold shrink-0">${dueAll} ${isLeechFilter ? 'صعبة' : 'مستحقة'}</span>
      </button>

      ${(() => {
        if (typeof getMasteredCardsForFluency !== 'function') return '';
        const masteredCount = getMasteredCardsForFluency(7).length;
        const minReq = typeof FLUENCY_MIN_MASTERED !== 'undefined' ? FLUENCY_MIN_MASTERED : 20;
        const unlocked = masteredCount >= minReq;
        return `
          <button type="button" id="btnFluencySprint" ${unlocked ? 'onclick="startFluencySprint()"' : 'disabled'} class="qabas-fluency-btn w-full p-3.5 rounded-2xl border flex items-center justify-between gap-3 text-right transition ${unlocked ? 'is-ready active:scale-[0.99]' : 'is-locked'}">
            <div class="space-y-0.5 min-w-0">
              <div class="font-extrabold text-xs sm:text-sm">⚡ تحدّي الطلاقة <span class="text-[10px] font-bold opacity-75">(للبطاقات المتقَنة)</span></div>
              <div class="text-[11px] font-semibold text-slate-500 dark:text-[#94a3b8]">${unlocked ? 'جلسة سريعة من 12 بطاقة مستقرة بمهلة 8 ثوانٍ هادئة (تدريبي)' : `يتفعّل عند إتقان ${minReq} بطاقة — الحالي: ${masteredCount}/${minReq}`}</div>
            </div>
            <span class="px-2.5 py-1 rounded-full text-[11px] font-extrabold shrink-0 en-text ${unlocked ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300' : 'bg-slate-200/70 dark:bg-[#1c2840] text-slate-500'}">${unlocked ? `${masteredCount} ✓` : `${masteredCount}/${minReq}`}</span>
          </button>`;
      })()}

      ${renderWeeklyForecastHtml()}

      <section class="space-y-2">
        <h2 class="font-extrabold text-xs text-slate-500 dark:text-[#94a3b8]">حسب القسم</h2>
        <div class="grid grid-cols-2 gap-2.5">${quick}</div>
      </section>

      <section id="customSessionsBox" class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-3">
        <div class="flex items-center justify-between gap-2">
          <h2 class="font-extrabold text-sm">⭐ جلساتي المخصصة</h2>
          <button type="button" id="btnNewCustomSession" onclick="openCustomSessionModal()" class="px-3 py-1.5 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 border border-teal-500/30 text-xs font-extrabold">+ تخصيص جلسة</button>
        </div>
        ${custom || '<div class="text-[11px] text-slate-400 font-bold text-center py-2">لا توجد جلسات محفوظة بعد — أنشئ جلسة بالأقسام أو المواضيع التي تفضّلها.</div>'}
      </section>
    </div>`;
}

function renderGlobalReviewTab() {
  if (typeof isFluencySprintActive === 'function' && isFluencySprintActive()) {
    return renderFluencySprintUI();
  }
  if (!reviewSessionActive) return renderReviewSessionPicker();
  const dueScope = getDueItems(activeReviewScope).length;
  const curEntry = (reviewQueue.length && reviewIdx < reviewQueue.length) ? reviewQueue[reviewIdx] : null;
  const activeKey = curEntry ? `${curEntry.item.id}|${reviewIdx}` : '__DONE__';
  return `
    <div id="globalReviewRoot" data-active-review-key="${escapeAttr(activeKey)}" class="space-y-4">
      <div id="inlineAudioNoticeSlot"></div>
      ${renderReviewTopBarHtml()}
      <div class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] flex items-center justify-between gap-3">
        <div class="space-y-0.5 min-w-0">
          <div id="reviewScopeTitle" class="font-extrabold text-sm sm:text-base truncate">🧠 ${escapeHtml(getReviewScopeTitle())}</div>
          <div class="text-xs text-slate-500 dark:text-[#94a3b8]">المستحقة: <span id="reviewDueScopeCount" class="font-extrabold text-rose-500">${dueScope}</span> • راجعت اليوم: <span id="reviewTodayCount" class="font-extrabold text-teal-500">${stats.reviewedToday || 0}</span></div>
        </div>
        <div class="flex gap-1.5 shrink-0">
          <button type="button" id="btnBackToSessionPicker" onclick="exitReviewSession()" class="px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-xs font-extrabold">→ اختيار الجلسة</button>
          <button type="button" onclick="startReview(activeReviewScope); render()" class="px-3 py-2 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 border border-teal-500/30 text-xs font-extrabold active:scale-95 transition">🔄 تحديث</button>
        </div>
      </div>
      <div id="reviewUiSlot">${renderReviewUI(activeReviewScope)}</div>
    </div>
  `;
}

function renderCefrFilterStatusBarHtml(matchedCount, totalCount, contextLabel = '') {
  if (typeof isCefrFilterActive !== 'function' || !isCefrFilterActive()) return '';
  const label = typeof getCefrFilterLabel === 'function' ? getCefrFilterLabel() : '';
  return `
    <div id="cefrActiveFilterBar" class="px-3.5 py-2 rounded-2xl bg-teal-500/10 border border-teal-500/30 flex items-center justify-between gap-2 text-[11px] font-bold">
      <div class="min-w-0 truncate text-teal-700 dark:text-teal-300">
        <span>🎯 مستوى:</span>
        <span class="en-text font-extrabold">${escapeHtml(label)}</span>
        ${contextLabel ? `<span class="opacity-85"> • ${escapeHtml(contextLabel)}</span>` : ''}
        <span class="en-text font-extrabold opacity-90"> (${matchedCount} / ${totalCount})</span>
      </div>
      <button type="button" id="btnCefrShowAll" onclick="clearCefrLevelFilter()" class="px-2.5 py-1 rounded-lg bg-teal-500 text-slate-950 text-[11px] font-extrabold shrink-0 active:scale-95 transition">إظهار الكل</button>
    </div>
  `;
}

function renderHome() {
  const totalItems = Object.values(items || {}).reduce((s, a) => s + (Array.isArray(a) ? a.length : 0), 0);
  const allNewCardsTotal = ['sentences', 'words', 'tenses'].reduce((s, k) => s + (items[k] || []).filter(isCardNew).length, 0);
  const allNewCardsMatched = ['sentences', 'words', 'tenses'].reduce((s, k) => s + (items[k] || []).filter(it => isCardNew(it) && itemMatchesCefrFilter(it)).length, 0);
  const emptyStateHtml = totalItems === 0 ? `
      <div id="homeEmptyStateCard" class="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#131c2e] border border-teal-500/35 space-y-3">
        <div class="space-y-1">
          <div class="font-extrabold text-sm sm:text-base">مكتبتك فارغة حالياً (0 بطاقات)</div>
          <div class="text-xs text-slate-500 dark:text-[#94a3b8]">ابدأ باستيراد حزمة بطاقات من جهازك أو افتح «بطاقات جديدة» لتنزيل المحتوى المتاح.</div>
        </div>
        <div class="grid grid-cols-2 gap-2">
          <button type="button" onclick="archiveTab='import'; navigate('archive')" class="py-2.5 px-3 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold active:scale-95 transition">📤 استيراد محتوى</button>
          <button type="button" onclick="openNewCardsView()" class="py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-[#1c2840] border border-slate-200 dark:border-[#24324a] text-xs font-extrabold active:scale-95 transition">✨ بطاقات جديدة</button>
        </div>
      </div>
  ` : '';
  return `
    <div class="space-y-4 animate-fade">
      <div class="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] flex items-center justify-between gap-3">
        <div class="space-y-1">
          <div class="text-xs text-slate-500 dark:text-[#94a3b8] font-bold">مرحباً بك في قبس</div>
          <div class="text-xl sm:text-2xl font-extrabold">السلسلة: <span class="text-teal-500">${stats.streak} يوم</span></div>
          <div class="text-xs text-slate-500 dark:text-[#94a3b8]">${stats.newToday || 0} دُرست اليوم • ${stats.reviewedToday || 0} مراجعة اليوم • ${totalItems} عنصر محفوظ</div>
        </div>
        <div class="w-12 h-12 rounded-2xl bg-teal-500/15 border border-teal-500/30 text-2xl flex items-center justify-center shrink-0">🔥</div>
      </div>
      ${emptyStateHtml}
      ${renderCefrFilterStatusBarHtml(allNewCardsMatched, allNewCardsTotal, 'بطاقات جديدة')}

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        ${Object.entries(SECTION_META).map(([key, m]) => {
          const secList = (items[key] || []).filter(itemMatchesCefrFilter);
          const cnt = secList.length;
          const newCnt = key === 'dialogues' ? 0 : secList.filter(isCardNew).length;
          return `
            <button onclick="navigate('section','${key}')" class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] hover:border-teal-500/50 text-right transition flex items-center justify-between gap-3 active:scale-[0.99]">
              <div class="flex items-center gap-3 min-w-0">
                <div class="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-[#1c2840] text-2xl flex items-center justify-center shrink-0">${m.icon}</div>
                <div class="min-w-0">
                  <div class="font-extrabold text-sm sm:text-base truncate">${m.label}</div>
                  <div class="text-xs text-slate-500 dark:text-[#94a3b8] truncate">${m.subtitle}</div>
                </div>
              </div>
              <div class="text-left shrink-0 space-y-1">
                <div class="text-xs font-extrabold text-teal-600 dark:text-teal-400">${cnt} عنصر</div>
                ${newCnt > 0 ? `<div class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-400">${newCnt} جديدة</div>` : ''}
              </div>
            </button>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

function renderSectionSubTabs() {
  const favCount = (items[currentSection] || []).filter(x => x.favorite).length;
  return `
    <div class="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-200/70 dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-xs font-extrabold">
      <button type="button" onclick="setSectionSubTab('study')" class="py-2 rounded-xl transition ${currentSectionTab==='study'?'bg-white dark:bg-[#1c2840] text-teal-600 dark:text-teal-400 shadow-sm':'text-slate-500 dark:text-[#94a3b8]'}">📖 بطاقات الدراسة</button>
      <button type="button" onclick="setSectionSubTab('fav')" class="py-2 rounded-xl transition ${currentSectionTab==='fav'?'bg-white dark:bg-[#1c2840] text-teal-600 dark:text-teal-400 shadow-sm':'text-slate-500 dark:text-[#94a3b8]'}">⭐ المفضّلة (${favCount})</button>
    </div>
  `;
}

function renderSection() {
  if (currentSectionTab === 'fav') {
    const favs = (items[currentSection] || []).filter(x => x.favorite);
    const favBody = !favs.length
      ? `<div class="p-8 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-center text-sm text-slate-500 font-bold">لا توجد عناصر مفضّلة في هذا القسم بعد.</div>`
      : `<div class="space-y-3">${currentSection === 'dialogues' ? favs.map(renderDialogueSummaryCard).join('') : favs.map(it => renderStudyCard(currentSection, it)).join('')}</div>`;
    return `<div class="space-y-3.5 animate-fade">${renderSectionSubTabs()}${favBody}</div>`;
  }
  if (currentSection === 'dialogues') {
    return `<div class="space-y-3.5 animate-fade">${renderSectionSubTabs()}${renderDialoguesSection()}</div>`;
  }
  if (studySession.active && studySession.sec === currentSection) {
    return renderStudySessionView();
  }
  if (studyModeView === 'topics') {
    return `<div class="space-y-3.5 animate-fade">${renderSectionSubTabs()}${renderStudyTopicsView()}</div>`;
  }

  // Study view with cached shuffle, debounced search, and pagination
  const topics = currentSection === 'tenses'
    ? (items.tenses || []).map(x => x.en).filter(Boolean)
    : [...new Set((items[currentSection] || []).map(x => x.topic).filter(Boolean))];
  const filtered = getFilteredStudyItems();
  const visible = filtered.slice(0, studyRenderLimit);
  const remaining = Math.max(0, filtered.length - visible.length);

  return `
    <div class="space-y-3.5 animate-fade">
      ${renderSectionSubTabs()}
      <div id="inlineAudioNoticeSlot"></div>
      <div class="flex items-center gap-2 flex-wrap">
        <button onclick="navBack()" class="px-3 py-2 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 border border-teal-500/30 text-xs font-extrabold">📂 المواضيع</button>
        <button onclick="toggleSectionSearch()" class="px-3 py-2 rounded-xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-xs font-bold">🔍 بحث</button>
        <button onclick="toggleStudyShuffle()" class="px-3 py-2 rounded-xl text-xs font-bold border ${isShuffled ? 'bg-teal-500/15 text-teal-600 dark:text-teal-400 border-teal-500/30' : 'bg-white dark:bg-[#131c2e] border-slate-200 dark:border-[#24324a]'}">🔀 خلط عشوائي</button>
        ${currentSection === 'words' ? renderWordFilterToggleBtnHtml() : ''}
        <span id="studyCountBadge" class="mr-auto text-[11px] text-slate-400 font-bold">${filtered.length} عنصر</span>
      </div>
      ${searchOpen ? `<input id="sectionSearchInput" type="text" value="${escapeAttr(searchQuery)}" oninput="onStudySearchInput(this.value)" placeholder="ابحث بالإنجليزية أو العربية أو الموضوع..." class="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-sm focus:outline-none focus:border-teal-400" />` : ''}
      ${currentSection === 'words' && wordFiltersOpen ? renderWordFilterChipsHtml() : ''}
      <div data-hscroll-wrap="1" class="qabas-hscroll-wrap">
        <button type="button" data-hscroll-dir="prev" class="qabas-hscroll-btn is-hidden" aria-label="تمرير لليمين">›</button>
        <div id="studyTopicPills" class="qabas-hscroll-track flex items-center gap-2 no-scrollbar pb-1">
          <button data-topic-pill="ALL_RANDOM" onclick="selectStudyTopicFilter(this)" class="shrink-0 px-3.5 py-1.5 rounded-full text-xs font-bold border ${topicFilter === 'ALL_RANDOM' ? 'bg-teal-500 text-slate-950 border-teal-500' : 'bg-white dark:bg-[#131c2e] border-slate-200 dark:border-[#24324a]'}">الكل (عشوائي)</button>
          ${topics.map(t => `<button data-topic-pill="${escapeAttr(t)}" onclick="selectStudyTopicFilter(this)" class="shrink-0 px-3.5 py-1.5 rounded-full text-xs font-bold border ${topicFilter === t ? 'bg-teal-500 text-slate-950 border-teal-500' : 'bg-white dark:bg-[#131c2e] border-slate-200 dark:border-[#24324a]'}">${escapeHtml(t)}</button>`).join('')}
        </div>
        <button type="button" data-hscroll-dir="next" class="qabas-hscroll-btn is-hidden" aria-label="تمرير لليسار">‹</button>
      </div>
      <div id="studyCardsContainer" class="space-y-3">
        ${visible.map(it => renderStudyCard(currentSection, it)).join('')}
        ${remaining > 0 ? `<button onclick="studyRenderLimit+=${PAGE_SIZE}; updateStudyCardsOnly()" class="w-full py-3 rounded-2xl bg-white dark:bg-[#131c2e] border border-teal-500/35 text-teal-600 dark:text-teal-400 text-xs font-extrabold">تحميل المزيد (متبقي ${remaining})</button>` : ''}
      </div>
    </div>
  `;
}

function getSectionTopicsSummary(sec) {
  const list = (items[sec] || []).filter(itemMatchesCefrFilter);
  const map = new Map();
  list.forEach(it => {
    const t = String(it.topic || 'عام').trim() || 'عام';
    if (!map.has(t)) map.set(t, { topic: t, total: 0, newCount: 0, reviewCount: 0 });
    const entry = map.get(t);
    entry.total += 1;
    if (isCardNew(it)) entry.newCount += 1;
    else entry.reviewCount += 1;
  });
  return Array.from(map.values());
}

function getSentenceGroupsSummary() {
  const list = (items.sentences || []).filter(itemMatchesCefrFilter);
  const statsMap = new Map();
  SENTENCE_GROUPS.forEach(g => {
    statsMap.set(g.id, { id: g.id, label: g.label, icon: g.icon, total: 0, studiedCount: 0, newCount: 0 });
  });
  list.forEach(it => {
    const groups = getCardGroups(it);
    const isNew = isCardNew(it);
    groups.forEach(gName => {
      const key = SENTENCE_GROUP_SET.has(gName) ? gName : SENTENCE_FALLBACK_GROUP;
      if (!statsMap.has(key)) {
        statsMap.set(key, { id: key, label: key, icon: '📂', total: 0, studiedCount: 0, newCount: 0 });
      }
      const entry = statsMap.get(key);
      entry.total += 1;
      if (isNew) entry.newCount += 1;
      else entry.studiedCount += 1;
    });
  });
  return Array.from(statsMap.values());
}

function getSentenceGroupTopicsSummary(groupName) {
  const list = (items.sentences || []).filter(itemMatchesCefrFilter);
  const map = new Map();
  list.forEach(it => {
    const groups = getCardGroups(it).map(g => (SENTENCE_GROUP_SET.has(g) ? g : SENTENCE_FALLBACK_GROUP));
    if (!groups.includes(groupName)) return;
    const topics = groupName === SENTENCE_FALLBACK_GROUP
      ? [String(it.topic || 'عام').trim() || 'عام']
      : getCardTopicsInGroup(it, groupName);
    const isNew = isCardNew(it);
    (topics.length ? topics : [String(it.topic || 'عام').trim() || 'عام']).forEach(t => {
      if (!map.has(t)) map.set(t, { topic: t, total: 0, studiedCount: 0, newCount: 0 });
      const entry = map.get(t);
      entry.total += 1;
      if (isNew) entry.newCount += 1;
      else entry.studiedCount += 1;
    });
  });
  return Array.from(map.values());
}

function openSentenceGroupFromBtn(el) {
  if (!el) return;
  const grp = el.getAttribute('data-sentence-group') || '';
  if (!grp) return;
  activeSentenceGroup = grp;
  pushNavState();
  render();
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function renderSentenceSearchResultsHtml(qRaw) {
  const q = String(qRaw || '').trim().toLowerCase();
  if (!q) return '';
  const list = (items.sentences || []).filter(it => {
    if (!itemMatchesCefrFilter(it)) return false;
    if (
      String(it.en || '').toLowerCase().includes(q) ||
      String(it.msa || '').toLowerCase().includes(q) ||
      String(it.iraqi || '').toLowerCase().includes(q) ||
      String(it.topic || '').toLowerCase().includes(q) ||
      String(it.group || '').toLowerCase().includes(q)
    ) return true;
    if (Array.isArray(it.meanings)) {
      return it.meanings.some(m =>
        m && (
          String(m.msa || '').toLowerCase().includes(q) ||
          String(m.iraqi || '').toLowerCase().includes(q) ||
          String(m.topic || '').toLowerCase().includes(q) ||
          String(m.group || '').toLowerCase().includes(q)
        )
      );
    }
    return false;
  });
  if (!list.length) {
    return `<div class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-center text-xs text-slate-500 font-bold">لا توجد نتائج مطابقة لـ «${escapeHtml(qRaw)}».</div>`;
  }
  const visible = list.slice(0, 25);
  return `
    <div class="space-y-2.5">
      <div class="text-xs font-bold text-slate-500 dark:text-[#94a3b8]">نتائج البحث (${list.length}${list.length > 25 ? ' — أول 25' : ''})</div>
      ${visible.map(it => renderStudyCard('sentences', it)).join('')}
    </div>
  `;
}

function onSentenceGroupSearchInput(val) {
  sentenceGroupSearch = val;
  clearTimeout(searchDebounceTimer);
  searchDebounceTimer = setTimeout(() => {
    const slot = document.getElementById('sentenceGroupSearchResults');
    const body = document.getElementById('sentenceGroupsMainBody');
    if (slot) slot.innerHTML = renderSentenceSearchResultsHtml(sentenceGroupSearch);
    if (body) body.classList.toggle('hidden', !!sentenceGroupSearch.trim());
    updateCacheDotsOnly();
  }, 150);
}

function matchesWordFilters(card) {
  if (!card) return false;
  if (wordLevelFilter && wordLevelFilter !== 'ALL') {
    const lv = String(card.level || '').trim().toUpperCase();
    if (lv !== wordLevelFilter) return false;
  } else if (!itemMatchesCefrFilter(card)) {
    return false;
  }
  if (wordPosFilter && wordPosFilter !== 'ALL') {
    const p = normalizeWordPos(card.pos);
    if (p !== wordPosFilter) return false;
  }
  return true;
}

function setWordLevelFilter(val) {
  wordLevelFilter = val || 'ALL';
  cachedShuffleKey = '';
  studyRenderLimit = PAGE_SIZE;
  render();
}

function setWordPosFilter(val) {
  wordPosFilter = val || 'ALL';
  cachedShuffleKey = '';
  studyRenderLimit = PAGE_SIZE;
  render();
}

function getWordActiveFilterCount() {
  return (wordLevelFilter && wordLevelFilter !== 'ALL' ? 1 : 0) + (wordPosFilter && wordPosFilter !== 'ALL' ? 1 : 0);
}

function renderWordFilterToggleBtnHtml() {
  const cnt = getWordActiveFilterCount();
  const isActive = wordFiltersOpen || cnt > 0;
  return `<button type="button" onclick="wordFiltersOpen=!wordFiltersOpen; render()" class="px-3 py-2.5 rounded-xl text-xs font-extrabold border shrink-0 flex items-center gap-1.5 transition ${isActive ? 'bg-teal-500/15 text-teal-600 dark:text-teal-400 border-teal-500/35' : 'bg-white dark:bg-[#131c2e] border-slate-200 dark:border-[#24324a] text-slate-700 dark:text-slate-200'}"><span>تصفية</span>${cnt > 0 ? `<span class="en-text inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-teal-500 text-slate-950 text-[10px] font-black">${cnt}</span>` : ''}<span class="text-[10px]">${wordFiltersOpen ? '▴' : '▾'}</span></button>`;
}

function setWordViewMode(mode) {
  wordViewMode = mode === 'level' ? 'level' : 'group';
  activeWordGroup = null;
  activeWordLevel = null;
  render();
}

function renderWordFilterChipsHtml() {
  const cnt = getWordActiveFilterCount();
  return `
    <div class="p-3 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-2 animate-fade">
      <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        <span class="text-[11px] font-extrabold text-slate-400 shrink-0 pl-1">المستوى:</span>
        <button type="button" onclick="setWordLevelFilter('ALL')" class="qabas-filter-chip ${wordLevelFilter === 'ALL' ? 'is-active' : ''}">الكل</button>
        ${WORD_LEVELS.map(lv => `<button type="button" onclick="setWordLevelFilter('${lv}')" class="qabas-filter-chip en-text ${wordLevelFilter === lv ? 'is-active' : ''}">${lv}</button>`).join('')}
      </div>
      <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        <span class="text-[11px] font-extrabold text-slate-400 shrink-0 pl-1">النوع:</span>
        <button type="button" onclick="setWordPosFilter('ALL')" class="qabas-filter-chip ${wordPosFilter === 'ALL' ? 'is-active' : ''}">الكل</button>
        ${WORD_POS_OPTIONS.map(opt => `<button type="button" onclick="setWordPosFilter('${opt.id}')" class="qabas-filter-chip ${wordPosFilter === opt.id ? 'is-active' : ''}">${escapeHtml(opt.label)}</button>`).join('')}
      </div>
      ${cnt > 0 ? `<div class="flex justify-end"><button type="button" onclick="wordLevelFilter='ALL'; wordPosFilter='ALL'; cachedShuffleKey=''; render()" class="text-[11px] font-extrabold text-rose-500">مسح التصفية</button></div>` : ''}
    </div>
  `;
}

const WORD_LEVEL_META = {
  A1: { label: 'A1 — مبتدئ', icon: '🌱' },
  A2: { label: 'A2 — أساسي', icon: '🌿' },
  B1: { label: 'B1 — متوسط', icon: '📘' },
  B2: { label: 'B2 — فوق المتوسط', icon: '🚀' },
  C1: { label: 'C1 — متقدم', icon: '🏆' },
  UNLABELED: { label: 'غير مصنّف', icon: '📂' }
};

function getWordLevelsSummary() {
  const list = (items.words || []).filter(it => matchesWordFilters(it));
  const map = new Map();
  WORD_LEVELS.forEach(lv => {
    map.set(lv, { id: lv, label: WORD_LEVEL_META[lv].label, icon: WORD_LEVEL_META[lv].icon, total: 0, studiedCount: 0, newCount: 0 });
  });
  map.set('UNLABELED', { id: 'UNLABELED', label: WORD_LEVEL_META.UNLABELED.label, icon: WORD_LEVEL_META.UNLABELED.icon, total: 0, studiedCount: 0, newCount: 0 });
  list.forEach(it => {
    const lv = normalizeWordLevel(it.level);
    const key = lv && WORD_LEVELS.includes(lv) ? lv : 'UNLABELED';
    const entry = map.get(key);
    entry.total += 1;
    if (isCardNew(it)) entry.newCount += 1;
    else entry.studiedCount += 1;
  });
  return Array.from(map.values());
}

function getWordLevelTopicsSummary(levelKey) {
  const list = (items.words || []).filter(it => matchesWordFilters(it));
  const map = new Map();
  list.forEach(it => {
    const lv = normalizeWordLevel(it.level);
    const key = lv && WORD_LEVELS.includes(lv) ? lv : 'UNLABELED';
    if (key !== levelKey) return;
    const t = String(it.topic || 'عام').trim() || 'عام';
    if (!map.has(t)) map.set(t, { topic: t, total: 0, studiedCount: 0, newCount: 0 });
    const entry = map.get(t);
    entry.total += 1;
    if (isCardNew(it)) entry.newCount += 1;
    else entry.studiedCount += 1;
  });
  return Array.from(map.values());
}

function openWordLevelFromBtn(el) {
  if (!el) return;
  const lv = el.getAttribute('data-word-level') || '';
  if (!lv) return;
  activeWordLevel = lv;
  pushNavState();
  render();
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function getWordGroupsSummary(ignoreFilters = false) {
  const list = (items.words || []).filter(it => ignoreFilters || matchesWordFilters(it));
  const statsMap = new Map();
  WORD_GROUPS.forEach(g => {
    statsMap.set(g.id, { id: g.id, label: g.label, icon: g.icon, total: 0, studiedCount: 0, newCount: 0 });
  });
  list.forEach(it => {
    const resolved = resolveWordGroup(it);
    const key = WORD_GROUP_SET.has(resolved) ? resolved : WORD_FALLBACK_GROUP;
    if (!statsMap.has(key)) {
      statsMap.set(key, { id: key, label: key, icon: '📂', total: 0, studiedCount: 0, newCount: 0 });
    }
    const entry = statsMap.get(key);
    entry.total += 1;
    if (isCardNew(it)) entry.newCount += 1;
    else entry.studiedCount += 1;
  });
  return Array.from(statsMap.values());
}

function getWordGroupTopicsSummary(groupName, ignoreFilters = false) {
  const list = (items.words || []).filter(it => ignoreFilters || matchesWordFilters(it));
  const map = new Map();
  list.forEach(it => {
    const resolved = resolveWordGroup(it);
    const key = WORD_GROUP_SET.has(resolved) ? resolved : WORD_FALLBACK_GROUP;
    if (key !== groupName) return;
    const t = String(it.topic || 'عام').trim() || 'عام';
    if (!map.has(t)) map.set(t, { topic: t, total: 0, studiedCount: 0, newCount: 0 });
    const entry = map.get(t);
    entry.total += 1;
    if (isCardNew(it)) entry.newCount += 1;
    else entry.studiedCount += 1;
  });
  return Array.from(map.values());
}

function openWordGroupFromBtn(el) {
  if (!el) return;
  const grp = el.getAttribute('data-word-group') || '';
  if (!grp) return;
  activeWordGroup = grp;
  pushNavState();
  render();
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function renderWordSearchResultsHtml(qRaw) {
  const q = String(qRaw || '').trim().toLowerCase();
  if (!q) return '';
  const list = (items.words || []).filter(it => {
    if (!matchesWordFilters(it)) return false;
    return (
      String(it.en || '').toLowerCase().includes(q) ||
      String(it.msa || '').toLowerCase().includes(q) ||
      String(it.iraqi || '').toLowerCase().includes(q) ||
      String(it.topic || '').toLowerCase().includes(q) ||
      String(it.group || '').toLowerCase().includes(q) ||
      String(it.pos || '').toLowerCase().includes(q) ||
      String(it.level || '').toLowerCase().includes(q) ||
      String(it.example || '').toLowerCase().includes(q)
    );
  });
  if (!list.length) {
    return `<div class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-center text-xs text-slate-500 font-bold">لا توجد نتائج مطابقة لـ «${escapeHtml(qRaw)}».</div>`;
  }
  const visible = list.slice(0, 25);
  return `
    <div class="space-y-2.5">
      <div class="text-xs font-bold text-slate-500 dark:text-[#94a3b8]">نتائج البحث (${list.length}${list.length > 25 ? ' — أول 25' : ''})</div>
      ${visible.map(it => renderStudyCard('words', it)).join('')}
    </div>
  `;
}

function onWordGroupSearchInput(val) {
  wordGroupSearch = val;
  clearTimeout(searchDebounceTimer);
  searchDebounceTimer = setTimeout(() => {
    const slot = document.getElementById('wordGroupSearchResults');
    const body = document.getElementById('wordGroupsMainBody');
    if (slot) slot.innerHTML = renderWordSearchResultsHtml(wordGroupSearch);
    if (body) body.classList.toggle('hidden', !!wordGroupSearch.trim());
    updateCacheDotsOnly();
  }, 150);
}

function startStudySessionFromBtn(el, sec) {
  if (!el) return;
  const topic = el.getAttribute('data-study-topic') || '__ALL__';
  const group = el.getAttribute('data-study-group') || '';
  const level = el.getAttribute('data-study-level') || '';
  startStudySession(sec, topic, group, level);
}

function startStudySession(sec, topic, group = '', level = '') {
  TTSEngine.stop();
  const base = (items[sec] || []).filter(it => {
    if (sec === 'sentences' && group) {
      if (!itemMatchesCefrFilter(it)) return false;
      const groups = getCardGroups(it).map(g => (SENTENCE_GROUP_SET.has(g) ? g : SENTENCE_FALLBACK_GROUP));
      if (!groups.includes(group)) return false;
      if (!topic || topic === '__ALL__') return true;
      const topics = group === SENTENCE_FALLBACK_GROUP
        ? [String(it.topic || 'عام').trim() || 'عام']
        : getCardTopicsInGroup(it, group);
      return topics.includes(topic);
    }
    if (sec === 'words') {
      if (!matchesWordFilters(it)) return false;
      if (level) {
        const lv = normalizeWordLevel(it.level);
        const key = lv && WORD_LEVELS.includes(lv) ? lv : 'UNLABELED';
        if (key !== level) return false;
      }
      if (group) {
        const resolved = resolveWordGroup(it);
        const key = WORD_GROUP_SET.has(resolved) ? resolved : WORD_FALLBACK_GROUP;
        if (key !== group) return false;
      }
      if (!topic || topic === '__ALL__') return true;
      const t = String(it.topic || 'عام').trim() || 'عام';
      return t === topic;
    }
    if (!itemMatchesCefrFilter(it)) return false;
    if (!topic || topic === '__ALL__') return true;
    const t = String(it.topic || 'عام').trim() || 'عام';
    return t === topic;
  });
  if (!base.length) { showToast('لا توجد بطاقات في هذا الموضوع.'); return; }
  const ids = base.map(it => it.id);
  if (studyOrder === 'random') {
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
  }
  const levelLabel = level ? (WORD_LEVEL_META[level]?.label || level) : '';
  studySession = {
    active: true,
    sec,
    group: group || '',
    topic: topic === '__ALL__' ? (group || levelLabel || 'كل المواضيع') : topic,
    order: studyOrder,
    queueIds: ids,
    idx: 0
  };
  pushNavState();
  render();
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function exitStudySession() {
  if (typeof cleanupSpeechOnCardChange === 'function') cleanupSpeechOnCardChange();
  if (!isPoppingState && navStack.length > 1 && navStack[navStack.length - 1]?.params?.studySessionActive) {
    navBack();
    return;
  }
  TTSEngine.stop();
  studySession.active = false;
  render();
}

function prevStudyCard() {
  if (!studySession.active || studySession.idx <= 0) return;
  if (typeof cleanupSpeechOnCardChange === 'function') cleanupSpeechOnCardChange();
  TTSEngine.stop();
  studySession.idx -= 1;
  if (!tryUpdateStudySessionInPlace({ pulse: true })) render();
}

function nextStudyCard() {
  if (!studySession.active || studySession.idx >= studySession.queueIds.length - 1) return;
  if (typeof cleanupSpeechOnCardChange === 'function') cleanupSpeechOnCardChange();
  TTSEngine.stop();
  studySession.idx += 1;
  if (!tryUpdateStudySessionInPlace({ pulse: true })) render();
}

function selectStudyTopicFilter(el) {
  if (!el) return;
  const val = el.getAttribute('data-topic-pill') || 'ALL_RANDOM';
  topicFilter = val;
  if (val === 'ALL_RANDOM') isShuffled = true;
  cachedShuffleKey = '';
  studyRenderLimit = PAGE_SIZE;
  const pills = document.querySelectorAll('#studyTopicPills [data-topic-pill]');
  pills.forEach(btn => {
    const isActive = btn.getAttribute('data-topic-pill') === val;
    btn.className = `shrink-0 px-3.5 py-1.5 rounded-full text-xs font-bold border ${isActive ? 'bg-teal-500 text-slate-950 border-teal-500' : 'bg-white dark:bg-[#131c2e] border-slate-200 dark:border-[#24324a]'}`;
  });
  updateStudyCardsOnly();
}

function markCardStudied(sec, cardId) {
  const it = (items[sec] || []).find(x => x.id === cardId);
  if (!it || !isCardNew(it)) return;
  const nowMs = Date.now();
  const firstDue = tomorrowIso();
  it.status = 'review';
  it.inReview = true;
  it.updatedAt = nowMs;
  progressMap[cardId] = {
    reps: 0,
    interval: 1,
    ease: 2.5,
    due: firstDue,
    suspended: false,
    studiedAt: nowMs,
    updatedAt: nowMs
  };
  const t = todayIso();
  if (stats.lastStudyDate !== t) {
    stats.streak = stats.lastStudyDate === yesterdayIso() ? (stats.streak + 1) : 1;
    stats.lastStudyDate = t;
    stats.reviewedToday = 0;
    stats.newToday = 0;
  }
  stats.newToday = (stats.newToday || 0) + 1;
  persistItems();
  persistProgress();
  persistStats();
  if (currentView === 'section' && currentSectionTab === 'study' && studySession.active && studySession.sec === sec && tryUpdateStudySessionInPlace()) {
    updateHeaderAndNav();
  } else {
    render();
  }
  showToast(`أُضيفت للمراجعة — أول موعد: غداً (${firstDue}) ✓`);
}

function toggleEmptyGroupsSection(key) {
  if (key === 'sentences') sentenceEmptyGroupsOpen = !sentenceEmptyGroupsOpen;
  else if (key === 'words') wordEmptyGroupsOpen = !wordEmptyGroupsOpen;
  else if (key === 'dialogues') dialogueEmptyGroupsOpen = !dialogueEmptyGroupsOpen;
  render();
}

function isEmptyGroupsSectionOpen(key) {
  if (key === 'sentences') return !!sentenceEmptyGroupsOpen;
  if (key === 'words') return !!wordEmptyGroupsOpen;
  if (key === 'dialogues') return !!dialogueEmptyGroupsOpen;
  return false;
}

function renderGroupedCardsWithEmptyToggle(entries, renderCardFn, opts = {}) {
  const list = Array.isArray(entries) ? entries : [];
  const stateKey = String(opts.stateKey || 'sentences');
  const emptyFallbackText = opts.emptyFallbackText || 'لا توجد بطاقات بعد.';
  const gridClass = opts.gridClass || 'grid grid-cols-1 sm:grid-cols-2 gap-2.5';
  const pop = list.filter(x => (x?.total || 0) > 0);
  const empty = list.filter(x => (x?.total || 0) === 0);
  const isOpen = isEmptyGroupsSectionOpen(stateKey);
  return `
    ${pop.length
      ? `<div class="${gridClass}">${pop.map(renderCardFn).join('')}</div>`
      : `<div class="p-6 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-center text-xs text-slate-500 font-bold">${escapeHtml(emptyFallbackText)}</div>`}
    ${empty.length ? `
      <button type="button" data-empty-toggle="${escapeAttr(stateKey)}" onclick="toggleEmptyGroupsSection(this.dataset.emptyToggle)" class="w-full px-3.5 py-2.5 rounded-xl bg-slate-100/80 dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400">
        <span>فئات فارغة (${empty.length})</span>
        <span>${isOpen ? '▴' : '▾'}</span>
      </button>
      ${isOpen ? `<div class="${gridClass}">${empty.map(renderCardFn).join('')}</div>` : ''}
    ` : ''}
  `;
}

function renderStudyTopicsView() {
  const allRawList = items[currentSection] || [];
  const allList = allRawList.filter(itemMatchesCefrFilter);
  if (currentSection === 'sentences') {
    const hasSearch = !!sentenceGroupSearch.trim();
    const groupsSummary = getSentenceGroupsSummary();
    const renderSentenceGroupCard = (g) => {
      const pct = g.total > 0 ? Math.round((g.studiedCount / g.total) * 100) : 0;
      return `
        <button type="button" data-sentence-group="${escapeAttr(g.id)}" onclick="openSentenceGroupFromBtn(this)" class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] hover:border-teal-500/50 text-right transition space-y-2.5 active:scale-[0.99]">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2.5 min-w-0">
              <span class="w-10 h-10 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-xl flex items-center justify-center shrink-0">${g.icon}</span>
              <div class="min-w-0">
                <div class="font-extrabold text-sm truncate">${escapeHtml(g.label)}</div>
                <div class="text-[11px] text-slate-500 dark:text-[#94a3b8] font-bold">${g.total} بطاقة</div>
              </div>
            </div>
            <span class="en-text text-xs font-extrabold text-teal-600 dark:text-teal-400 shrink-0">${g.studiedCount} / ${g.total}</span>
          </div>
          <div class="qabas-progress-track"><div class="qabas-progress-fill" style="width:${pct}%"></div></div>
        </button>
      `;
    };
    let mainBodyHtml = '';
    if (activeSentenceGroup) {
      const grpMeta = groupsSummary.find(g => g.id === activeSentenceGroup) || { id: activeSentenceGroup, label: activeSentenceGroup, icon: '📂', total: 0, studiedCount: 0, newCount: 0 };
      const grpTopics = getSentenceGroupTopicsSummary(activeSentenceGroup);
      const grpPct = grpMeta.total > 0 ? Math.round((grpMeta.studiedCount / grpMeta.total) * 100) : 0;
      mainBodyHtml = `
        <div class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-teal-500/35 space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <button type="button" onclick="navBack()" class="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-xs font-extrabold">→ التصنيفات</button>
            <button type="button" data-study-group="${escapeAttr(activeSentenceGroup)}" data-study-topic="__ALL__" onclick="startStudySessionFromBtn(this,'sentences')" class="px-3.5 py-1.5 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold active:scale-95 transition">بدء الكل (${grpMeta.total})</button>
          </div>
          <div class="flex items-center justify-between gap-2">
            <div class="font-extrabold text-sm sm:text-base truncate">${grpMeta.icon} ${escapeHtml(grpMeta.label)}</div>
            <span class="en-text text-xs font-extrabold text-teal-600 dark:text-teal-400 shrink-0">${grpMeta.studiedCount} / ${grpMeta.total}</span>
          </div>
          <div class="qabas-progress-track"><div class="qabas-progress-fill" style="width:${grpPct}%"></div></div>
        </div>
        ${!grpTopics.length ? `
          <div class="p-8 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-center text-sm text-slate-500 font-bold">لا توجد بطاقات في هذا التصنيف بعد.</div>
        ` : `
          <div class="space-y-2.5">
            ${grpTopics.map(t => {
              const pct = t.total > 0 ? Math.round((t.studiedCount / t.total) * 100) : 0;
              return `
                <div class="cv-row p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-2.5">
                  <div class="flex items-center justify-between gap-3">
                    <div class="space-y-1 min-w-0">
                      <div class="font-extrabold text-sm sm:text-base truncate">${escapeHtml(t.topic)}</div>
                      <div class="flex items-center gap-1.5 flex-wrap text-[11px] font-bold">
                        <span class="en-text px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300">${t.studiedCount} / ${t.total}</span>
                        ${t.newCount > 0 ? `<span class="px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-400">${t.newCount} جديدة</span>` : `<span class="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500">✓ مكتمل</span>`}
                      </div>
                    </div>
                    <button type="button" data-study-group="${escapeAttr(activeSentenceGroup)}" data-study-topic="${escapeAttr(t.topic)}" onclick="startStudySessionFromBtn(this,'sentences')" class="px-4 py-2.5 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold shrink-0 active:scale-95 transition">بدء الدراسة</button>
                  </div>
                  <div class="qabas-progress-track"><div class="qabas-progress-fill" style="width:${pct}%"></div></div>
                </div>
              `;
            }).join('')}
          </div>
        `}
      `;
    } else {
      mainBodyHtml = renderGroupedCardsWithEmptyToggle(groupsSummary, renderSentenceGroupCard, {
        stateKey: 'sentences',
        emptyFallbackText: 'لا توجد جمل بعد.'
      });
    }

    return `
      <div class="space-y-3.5 animate-fade">
        <div class="p-3.5 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-1.5 text-xs font-extrabold">
            <span class="text-slate-400">الترتيب:</span>
            <button onclick="studyOrder='sequential'; render()" class="px-3 py-1.5 rounded-xl border ${studyOrder === 'sequential' ? 'bg-teal-500 text-slate-950 border-teal-500' : 'bg-slate-100 dark:bg-[#1c2840] border-slate-200 dark:border-[#24324a]'}">🔢 بالترتيب</button>
            <button onclick="studyOrder='random'; render()" class="px-3 py-1.5 rounded-xl border ${studyOrder === 'random' ? 'bg-teal-500 text-slate-950 border-teal-500' : 'bg-slate-100 dark:bg-[#1c2840] border-slate-200 dark:border-[#24324a]'}">🔀 عشوائي</button>
          </div>
          <button onclick="openStudyListView()" class="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-xs font-bold">📋 عرض القائمة (${allList.length})</button>
        </div>

        <input id="sentenceGroupSearchInput" type="text" value="${escapeAttr(sentenceGroupSearch)}" oninput="onSentenceGroupSearchInput(this.value)" placeholder="🔍 ابحث في الجمل (عربي / إنجليزي / موضوع)..." class="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-sm focus:outline-none focus:border-teal-400" />

        <div id="sentenceGroupSearchResults">${hasSearch ? renderSentenceSearchResultsHtml(sentenceGroupSearch) : ''}</div>
        <div id="sentenceGroupsMainBody" class="space-y-3 ${hasSearch ? 'hidden' : ''}">${mainBodyHtml}</div>
      </div>
    `;
  }

  if (currentSection === 'words') {
    const hasSearch = !!wordGroupSearch.trim();
    const renderWordGroupCard = (g) => {
      const pct = g.total > 0 ? Math.round((g.studiedCount / g.total) * 100) : 0;
      return `
        <button type="button" data-word-group="${escapeAttr(g.id)}" onclick="openWordGroupFromBtn(this)" class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] hover:border-teal-500/50 text-right transition space-y-2.5 active:scale-[0.99] ${g.total === 0 ? 'opacity-70' : ''}">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2.5 min-w-0">
              <span class="w-10 h-10 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-xl flex items-center justify-center shrink-0">${g.icon}</span>
              <div class="min-w-0">
                <div class="font-extrabold text-sm truncate">${escapeHtml(g.label)}</div>
                <div class="text-[11px] text-slate-500 dark:text-[#94a3b8] font-bold">${g.total} كلمة</div>
              </div>
            </div>
            <span class="en-text text-xs font-extrabold text-teal-600 dark:text-teal-400 shrink-0">${g.studiedCount} / ${g.total}</span>
          </div>
          <div class="qabas-progress-track"><div class="qabas-progress-fill" style="width:${pct}%"></div></div>
        </button>
      `;
    };
    const renderWordLevelCard = (lv) => {
      const pct = lv.total > 0 ? Math.round((lv.studiedCount / lv.total) * 100) : 0;
      return `
        <button type="button" data-word-level="${escapeAttr(lv.id)}" onclick="openWordLevelFromBtn(this)" class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] hover:border-teal-500/50 text-right transition space-y-2.5 active:scale-[0.99] ${lv.total === 0 ? 'opacity-70' : ''}">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2.5 min-w-0">
              <span class="w-10 h-10 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-xl flex items-center justify-center shrink-0">${lv.icon}</span>
              <div class="min-w-0">
                <div class="font-extrabold text-sm truncate">${escapeHtml(lv.label)}</div>
                <div class="text-[11px] text-slate-500 dark:text-[#94a3b8] font-bold">${lv.total} كلمة</div>
              </div>
            </div>
            <span class="en-text text-xs font-extrabold text-teal-600 dark:text-teal-400 shrink-0">${lv.studiedCount} / ${lv.total}</span>
          </div>
          <div class="qabas-progress-track"><div class="qabas-progress-fill" style="width:${pct}%"></div></div>
        </button>
      `;
    };

    let mainBodyHtml = '';
    if (wordViewMode === 'level') {
      const levelsSummary = getWordLevelsSummary();
      if (activeWordLevel) {
        const lvMeta = levelsSummary.find(l => l.id === activeWordLevel) || { id: activeWordLevel, label: activeWordLevel, icon: '📘', total: 0, studiedCount: 0, newCount: 0 };
        const lvTopics = getWordLevelTopicsSummary(activeWordLevel);
        const lvPct = lvMeta.total > 0 ? Math.round((lvMeta.studiedCount / lvMeta.total) * 100) : 0;
        mainBodyHtml = `
          <div class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-teal-500/35 space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <button type="button" onclick="navBack()" class="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-xs font-extrabold">→ المستويات</button>
              <button type="button" data-study-level="${escapeAttr(activeWordLevel)}" data-study-topic="__ALL__" onclick="startStudySessionFromBtn(this,'words')" class="px-3.5 py-1.5 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold active:scale-95 transition">بدء الكل (${lvMeta.total})</button>
            </div>
            <div class="flex items-center justify-between gap-2">
              <div class="font-extrabold text-sm sm:text-base truncate">${lvMeta.icon} ${escapeHtml(lvMeta.label)}</div>
              <span class="en-text text-xs font-extrabold text-teal-600 dark:text-teal-400 shrink-0">${lvMeta.studiedCount} / ${lvMeta.total}</span>
            </div>
            <div class="qabas-progress-track"><div class="qabas-progress-fill" style="width:${lvPct}%"></div></div>
          </div>
          ${!lvTopics.length ? `
            <div class="p-8 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-center text-sm text-slate-500 font-bold">لا توجد كلمات مطابقة في هذا المستوى.</div>
          ` : `
            <div class="space-y-2.5">
              ${lvTopics.map(t => {
                const pct = t.total > 0 ? Math.round((t.studiedCount / t.total) * 100) : 0;
                return `
                  <div class="cv-row p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-2.5">
                    <div class="flex items-center justify-between gap-3">
                      <div class="space-y-1 min-w-0">
                        <div class="font-extrabold text-sm sm:text-base truncate">${escapeHtml(t.topic)}</div>
                        <div class="flex items-center gap-1.5 flex-wrap text-[11px] font-bold">
                          <span class="en-text px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300">${t.studiedCount} / ${t.total}</span>
                          ${t.newCount > 0 ? `<span class="px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-400">${t.newCount} جديدة</span>` : `<span class="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500">✓ مكتمل</span>`}
                        </div>
                      </div>
                      <button type="button" data-study-level="${escapeAttr(activeWordLevel)}" data-study-topic="${escapeAttr(t.topic)}" onclick="startStudySessionFromBtn(this,'words')" class="px-4 py-2.5 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold shrink-0 active:scale-95 transition">بدء الدراسة</button>
                    </div>
                    <div class="qabas-progress-track"><div class="qabas-progress-fill" style="width:${pct}%"></div></div>
                  </div>
                `;
              }).join('')}
            </div>
          `}
        `;
      } else {
        mainBodyHtml = renderGroupedCardsWithEmptyToggle(levelsSummary, renderWordLevelCard, {
          stateKey: 'words',
          emptyFallbackText: 'لا توجد كلمات مطابقة للتصفية الحالية.'
        });
      }
    } else {
      const groupsSummary = getWordGroupsSummary();
      if (activeWordGroup) {
        const grpMeta = groupsSummary.find(g => g.id === activeWordGroup) || { id: activeWordGroup, label: activeWordGroup, icon: '📂', total: 0, studiedCount: 0, newCount: 0 };
        const grpTopics = getWordGroupTopicsSummary(activeWordGroup);
        const grpPct = grpMeta.total > 0 ? Math.round((grpMeta.studiedCount / grpMeta.total) * 100) : 0;
        mainBodyHtml = `
          <div class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-teal-500/35 space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <button type="button" onclick="navBack()" class="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-xs font-extrabold">→ التصنيفات</button>
              <button type="button" data-study-group="${escapeAttr(activeWordGroup)}" data-study-topic="__ALL__" onclick="startStudySessionFromBtn(this,'words')" class="px-3.5 py-1.5 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold active:scale-95 transition">بدء الكل (${grpMeta.total})</button>
            </div>
            <div class="flex items-center justify-between gap-2">
              <div class="font-extrabold text-sm sm:text-base truncate">${grpMeta.icon} ${escapeHtml(grpMeta.label)}</div>
              <span class="en-text text-xs font-extrabold text-teal-600 dark:text-teal-400 shrink-0">${grpMeta.studiedCount} / ${grpMeta.total}</span>
            </div>
            <div class="qabas-progress-track"><div class="qabas-progress-fill" style="width:${grpPct}%"></div></div>
          </div>
          ${!grpTopics.length ? `
            <div class="p-8 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-center text-sm text-slate-500 font-bold">لا توجد كلمات مطابقة في هذا التصنيف.</div>
          ` : `
            <div class="space-y-2.5">
              ${grpTopics.map(t => {
                const pct = t.total > 0 ? Math.round((t.studiedCount / t.total) * 100) : 0;
                return `
                  <div class="cv-row p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-2.5">
                    <div class="flex items-center justify-between gap-3">
                      <div class="space-y-1 min-w-0">
                        <div class="font-extrabold text-sm sm:text-base truncate">${escapeHtml(t.topic)}</div>
                        <div class="flex items-center gap-1.5 flex-wrap text-[11px] font-bold">
                          <span class="en-text px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300">${t.studiedCount} / ${t.total}</span>
                          ${t.newCount > 0 ? `<span class="px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-400">${t.newCount} جديدة</span>` : `<span class="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500">✓ مكتمل</span>`}
                        </div>
                      </div>
                      <button type="button" data-study-group="${escapeAttr(activeWordGroup)}" data-study-topic="${escapeAttr(t.topic)}" onclick="startStudySessionFromBtn(this,'words')" class="px-4 py-2.5 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold shrink-0 active:scale-95 transition">بدء الدراسة</button>
                    </div>
                    <div class="qabas-progress-track"><div class="qabas-progress-fill" style="width:${pct}%"></div></div>
                  </div>
                `;
              }).join('')}
            </div>
          `}
        `;
      } else {
        mainBodyHtml = renderGroupedCardsWithEmptyToggle(groupsSummary, renderWordGroupCard, {
          stateKey: 'words',
          emptyFallbackText: 'لا توجد كلمات مطابقة للتصفية الحالية.'
        });
      }
    }

    return `
      <div class="space-y-3 animate-fade">
        <div class="qabas-seg-toggle">
          <button type="button" onclick="setWordViewMode('group')" class="qabas-seg-btn ${wordViewMode === 'group' ? 'is-active' : ''}">حسب الموضوع</button>
          <button type="button" onclick="setWordViewMode('level')" class="qabas-seg-btn ${wordViewMode === 'level' ? 'is-active' : ''}">حسب المستوى (A1–C1)</button>
        </div>

        <div class="p-3 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-1.5 text-xs font-extrabold">
            <span class="text-slate-400">الترتيب:</span>
            <button onclick="studyOrder='sequential'; render()" class="px-3 py-1.5 rounded-xl border ${studyOrder === 'sequential' ? 'bg-teal-500 text-slate-950 border-teal-500' : 'bg-slate-100 dark:bg-[#1c2840] border-slate-200 dark:border-[#24324a]'}">🔢 بالترتيب</button>
            <button onclick="studyOrder='random'; render()" class="px-3 py-1.5 rounded-xl border ${studyOrder === 'random' ? 'bg-teal-500 text-slate-950 border-teal-500' : 'bg-slate-100 dark:bg-[#1c2840] border-slate-200 dark:border-[#24324a]'}">🔀 عشوائي</button>
          </div>
          <button onclick="openStudyListView()" class="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-xs font-bold">📋 عرض القائمة (${allList.length})</button>
        </div>

        <div class="flex items-center gap-2">
          <input id="wordGroupSearchInput" type="text" value="${escapeAttr(wordGroupSearch)}" oninput="onWordGroupSearchInput(this.value)" placeholder="🔍 ابحث في الكلمات (عربي / إنجليزي / موضوع / مثال)..." class="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-sm focus:outline-none focus:border-teal-400" />
          ${renderWordFilterToggleBtnHtml()}
        </div>

        ${wordFiltersOpen ? renderWordFilterChipsHtml() : ''}

        <div id="wordGroupSearchResults">${hasSearch ? renderWordSearchResultsHtml(wordGroupSearch) : ''}</div>
        <div id="wordGroupsMainBody" class="space-y-3 ${hasSearch ? 'hidden' : ''}">${mainBodyHtml}</div>
      </div>
    `;
  }

  if (currentSection === 'tenses' && typeof renderGrammarSection === 'function') {
    return renderGrammarSection(allList);
  }

  const topicsSummary = getSectionTopicsSummary(currentSection);
  const totalNew = allList.filter(isCardNew).length;
  return `
    <div class="space-y-3.5 animate-fade">
      <div class="p-3.5 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-1.5 text-xs font-extrabold">
          <span class="text-slate-400">الترتيب:</span>
          <button onclick="studyOrder='sequential'; render()" class="px-3 py-1.5 rounded-xl border ${studyOrder === 'sequential' ? 'bg-teal-500 text-slate-950 border-teal-500' : 'bg-slate-100 dark:bg-[#1c2840] border-slate-200 dark:border-[#24324a]'}">🔢 بالترتيب</button>
          <button onclick="studyOrder='random'; render()" class="px-3 py-1.5 rounded-xl border ${studyOrder === 'random' ? 'bg-teal-500 text-slate-950 border-teal-500' : 'bg-slate-100 dark:bg-[#1c2840] border-slate-200 dark:border-[#24324a]'}">🔀 عشوائي</button>
        </div>
        <button onclick="openStudyListView()" class="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-xs font-bold">📋 عرض القائمة (${allList.length})</button>
      </div>

      ${!allList.length ? `
        <div class="p-8 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-center text-sm text-slate-500 font-bold">لا توجد بطاقات في هذا القسم بعد.</div>
      ` : `
        ${topicsSummary.length > 1 ? `
          <div class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-teal-500/35 flex items-center justify-between gap-3">
            <div class="space-y-1 min-w-0">
              <div class="font-extrabold text-sm sm:text-base truncate">📚 كل المواضيع</div>
              <div class="flex items-center gap-1.5 flex-wrap text-[11px] font-bold">
                <span class="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300">${allList.length} بطاقة</span>
                ${totalNew > 0 ? `<span class="px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-400">${totalNew} جديدة</span>` : `<span class="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500">✓ الكل في المراجعة</span>`}
              </div>
            </div>
            <button data-study-topic="__ALL__" onclick="startStudySessionFromBtn(this,'${currentSection}')" class="px-4 py-2.5 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold shrink-0 active:scale-95 transition">بدء الدراسة</button>
          </div>
        ` : ''}

        <div class="space-y-2.5">
          ${topicsSummary.map(t => `
            <div class="cv-row p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] flex items-center justify-between gap-3">
              <div class="space-y-1 min-w-0">
                <div class="font-extrabold text-sm sm:text-base truncate">${escapeHtml(t.topic)}</div>
                <div class="flex items-center gap-1.5 flex-wrap text-[11px] font-bold">
                  <span class="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300">${t.total} بطاقة</span>
                  ${t.newCount > 0 ? `<span class="px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-400">${t.newCount} جديدة</span>` : ''}
                  ${t.reviewCount > 0 ? `<span class="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500">${t.reviewCount} للمراجعة</span>` : ''}
                </div>
              </div>
              <button data-study-topic="${escapeAttr(t.topic)}" onclick="startStudySessionFromBtn(this,'${currentSection}')" class="px-4 py-2.5 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold shrink-0 active:scale-95 transition">بدء الدراسة</button>
            </div>
          `).join('')}
        </div>
      `}
    </div>
  `;
}

function renderStudySessionView() {
  const sec = studySession.sec;
  const map = new Map((items[sec] || []).map(x => [x.id, x]));
  const validIds = studySession.queueIds.filter(id => map.has(id));
  studySession.queueIds = validIds;
  if (!validIds.length) {
    studySession.active = false;
    return renderStudyTopicsView();
  }
  if (studySession.idx >= validIds.length) studySession.idx = validIds.length - 1;
  const item = map.get(validIds[studySession.idx]);
  const p = progressMap[item.id];
  const isNew = isCardNew(item) || !hasSm2Schedule(item);
  const hasPrev = studySession.idx > 0;
  const hasNext = studySession.idx < validIds.length - 1;

  return `
    <div id="studySessionRoot" data-active-card-id="${escapeAttr(item.id)}" class="space-y-3.5">
      <div id="inlineAudioNoticeSlot"></div>
      <div class="flex items-center justify-between gap-2 text-xs font-bold">
        <button onclick="exitStudySession()" class="px-3 py-1.5 rounded-xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a]">→ المواضيع</button>
        <div class="flex items-center gap-1.5 min-w-0">
          <span id="studySessionTopicBadge" class="px-2.5 py-1 rounded-full bg-teal-500/15 text-teal-600 dark:text-teal-400 truncate max-w-[150px]">${escapeHtml(studySession.topic)}</span>
          <span id="studySessionOrderBadge" class="px-2 py-1 rounded-full bg-slate-200/70 dark:bg-[#1c2840] text-[10px]">${studySession.order === 'random' ? '🔀 عشوائي' : '🔢 بالترتيب'}</span>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <span id="studySessionCounter" class="en-text px-2.5 py-1 rounded-xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a]">${studySession.idx + 1} / ${validIds.length}</span>
        </div>
      </div>

      <div id="studySessionCardSlot">${renderStudyCard(sec, item, true)}</div>

      <div class="grid grid-cols-2 gap-2 text-xs font-extrabold">
        <button id="studySessionPrevBtn" onclick="prevStudyCard()" ${!hasPrev ? 'disabled' : ''} class="py-3 rounded-xl border ${hasPrev ? 'bg-white dark:bg-[#131c2e] border-slate-200 dark:border-[#24324a] active:scale-[0.99]' : 'bg-slate-100/60 dark:bg-[#131c2e]/40 border-slate-200/50 dark:border-[#24324a]/50 opacity-45 cursor-not-allowed'}">→ السابق</button>
        <button id="studySessionNextBtn" onclick="nextStudyCard()" ${!hasNext ? 'disabled' : ''} class="py-3 rounded-xl border ${hasNext ? 'bg-white dark:bg-[#131c2e] border-slate-200 dark:border-[#24324a] active:scale-[0.99]' : 'bg-slate-100/60 dark:bg-[#131c2e]/40 border-slate-200/50 dark:border-[#24324a]/50 opacity-45 cursor-not-allowed'}">التالي ←</button>
      </div>

      <div id="studySessionActionSlot">
      ${isNew ? `
        <button type="button" data-sec="${escapeAttr(sec)}" data-id="${escapeAttr(item.id)}" onclick="markStudiedFromBtn(this)" class="w-full py-3.5 rounded-2xl bg-teal-500 text-slate-950 font-extrabold text-sm active:scale-[0.99] transition">✅ درستُها (أضف للمراجعة)</button>
      ` : `
        <div class="w-full py-3 px-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 font-extrabold text-xs text-center">✓ مضافة للمراجعة${(p?.due || p?.dueAt) ? ` • الموعد: ${escapeHtml(formatProgressDue(p))}` : ''}</div>
      `}
      </div>
    </div>
  `;
}

function getFilteredStudyItems() {
  const base = items[currentSection] || [];
  let list = base.slice();
  if (currentSection === 'words') {
    list = list.filter(matchesWordFilters);
  } else {
    list = list.filter(itemMatchesCefrFilter);
  }
  if (topicFilter && topicFilter !== 'ALL_RANDOM') {
    list = list.filter(x => currentSection === 'tenses' ? x.en === topicFilter : x.topic === topicFilter);
  }
  const q = searchQuery.trim().toLowerCase();
  if (q) {
    list = list.filter(x => {
      if (
        String(x.en || '').toLowerCase().includes(q) ||
        String(x.msa || '').toLowerCase().includes(q) ||
        String(x.iraqi || '').toLowerCase().includes(q) ||
        String(x.topic || '').toLowerCase().includes(q) ||
        String(x.group || '').toLowerCase().includes(q)
      ) return true;
      if (Array.isArray(x.meanings)) {
        return x.meanings.some(m =>
          m && (
            String(m.msa || '').toLowerCase().includes(q) ||
            String(m.iraqi || '').toLowerCase().includes(q) ||
            String(m.topic || '').toLowerCase().includes(q) ||
            String(m.group || '').toLowerCase().includes(q)
          )
        );
      }
      return false;
    });
  }
  if (isShuffled) {
    const cefrKey = typeof getActiveCefrLevels === 'function' ? getActiveCefrLevels().join(',') : '';
    const key = `${currentSection}|${topicFilter}|${wordLevelFilter}|${wordPosFilter}|${cefrKey}|${q}|${list.length}`;
    if (cachedShuffleKey !== key) {
      cachedShuffleKey = key;
      const ids = list.map(x => x.id);
      for (let i = ids.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [ids[i], ids[j]] = [ids[j], ids[i]];
      }
      cachedShuffleIds = ids;
    }
    const map = new Map(list.map(x => [x.id, x]));
    list = cachedShuffleIds.map(id => map.get(id)).filter(Boolean);
  }
  return list;
}

function toggleStudyShuffle() {
  isShuffled = !isShuffled;
  cachedShuffleKey = '';
  studyRenderLimit = PAGE_SIZE;
  render();
  showToast(isShuffled ? 'تم تفعيل الخلط العشوائي 🔀' : 'تم إيقاف الخلط');
}

function onStudySearchInput(val) {
  searchQuery = val;
  studyRenderLimit = PAGE_SIZE;
  clearTimeout(searchDebounceTimer);
  searchDebounceTimer = setTimeout(() => { updateStudyCardsOnly(); }, 150);
}

function updateStudyCardsOnly() {
  const container = document.getElementById('studyCardsContainer');
  const badge = document.getElementById('studyCountBadge');
  if (!container) return;
  const filtered = getFilteredStudyItems();
  const visible = filtered.slice(0, studyRenderLimit);
  const remaining = Math.max(0, filtered.length - visible.length);
  if (badge) badge.textContent = `${filtered.length} عنصر`;
  container.innerHTML = visible.map(it => renderStudyCard(currentSection, it)).join('') +
    (remaining > 0 ? `<button onclick="studyRenderLimit+=${PAGE_SIZE}; updateStudyCardsOnly()" class="w-full py-3 rounded-2xl bg-white dark:bg-[#131c2e] border border-teal-500/35 text-teal-600 dark:text-teal-400 text-xs font-extrabold">تحميل المزيد (متبقي ${remaining})</button>` : '');
  updateCacheDotsOnly();
}

async function copyCardEnText(rawText) {
  const text = String(rawText ?? '').trim();
  if (!text) return;
  let copied = false;
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      copied = true;
    }
  } catch {}
  if (!copied) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      ta.setSelectionRange(0, text.length);
      copied = document.execCommand('copy');
      document.body.removeChild(ta);
    } catch {}
  }
  showToast(copied ? 'تم نسخ النص' : 'تعذّر نسخ النص في هذا المتصفح');
}

function toggleShowPronAr() {
  settings.showPronAr = settings.showPronAr === false;
  persistSettings();
  render();
  showToast(settings.showPronAr ? 'تم إظهار النطق المعرّب في بطاقات الدراسة ✓' : 'تم إخفاء النطق المعرّب');
}

function canUseShadowMic() {
  return (typeof isSpeechSupported === 'function' && isSpeechSupported()) ||
         (typeof isRecorderSupported === 'function' && isRecorderSupported());
}

function isDialogueAutoAdvanceEnabled() {
  return !!(typeof settings !== 'undefined' && settings && settings.dialogueAutoAdvance);
}

function isDialogueHandsFreeEnabled() {
  return !!(typeof settings !== 'undefined' && settings && settings.dialogueHandsFree);
}

(function migrateLegacyRoleplayFlags() {
  try {
    if (typeof settings === 'undefined' || !settings || typeof safeJsonGet !== 'function') return;
    const raw = safeJsonGet(LS_KEYS.settings, {}) || {};
    let changed = false;
    if (!Object.prototype.hasOwnProperty.call(raw, 'dialogueAutoAdvance')) {
      const k = (typeof LS_KEYS !== 'undefined' && LS_KEYS.roleplayAutoAdvance) || 'qabas_roleplay_auto_advance_v1';
      if (localStorage.getItem(k) === '1') {
        settings.dialogueAutoAdvance = true;
        changed = true;
      }
    }
    if (!Object.prototype.hasOwnProperty.call(raw, 'dialogueHandsFree')) {
      const k = (typeof LS_KEYS !== 'undefined' && LS_KEYS.roleplayHandsFree) || 'qabas_roleplay_hands_free_v1';
      if (localStorage.getItem(k) === '1') {
        settings.dialogueHandsFree = true;
        changed = true;
      }
    }
    if (changed && typeof persistSettings === 'function') persistSettings();
  } catch {}
})();

let roleplayAutoAdvanceTimer = null;
let roleplayAutoAdvanceMeta = null;
let roleplayHandsFreeTimer = null;

function cancelRoleplayTimers() {
  if (roleplayAutoAdvanceTimer) {
    clearTimeout(roleplayAutoAdvanceTimer);
    roleplayAutoAdvanceTimer = null;
  }
  roleplayAutoAdvanceMeta = null;
  if (roleplayHandsFreeTimer) {
    clearTimeout(roleplayHandsFreeTimer);
    roleplayHandsFreeTimer = null;
  }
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

function scheduleRoleplayAutoAdvance(dlgId, lineIdx, delayMs = 1350) {
  cancelRoleplayTimers();
  if (!isDialogueAutoAdvanceEnabled() || !dlgId || lineIdx < 0) return;
  roleplayAutoAdvanceMeta = { dlgId, lineIdx };
  roleplayAutoAdvanceTimer = setTimeout(() => {
    roleplayAutoAdvanceTimer = null;
    roleplayAutoAdvanceMeta = null;
    if (
      !isDialogueAutoAdvanceEnabled() ||
      currentView !== 'section' ||
      activeDialogueId !== dlgId ||
      activeDialogueTab !== 'lines' ||
      !dialogueSeqState.waitingForRoleplay ||
      dialogueSeqState.dlgId !== dlgId ||
      dialogueSeqState.lineIdx !== lineIdx ||
      speechEvalState.listening ||
      speechEvalState.recording
    ) {
      return;
    }
    resumeDialogueSequence();
  }, delayMs);
}

function scheduleHandsFreeListen(dlgId, lineIdx, delayMs = 450) {
  if (roleplayHandsFreeTimer) {
    clearTimeout(roleplayHandsFreeTimer);
    roleplayHandsFreeTimer = null;
  }
  if (!isDialogueHandsFreeEnabled() || !dlgId || lineIdx < 0) return;
  if (typeof isSpeechSupported !== 'function' || !isSpeechSupported()) return;
  roleplayHandsFreeTimer = setTimeout(() => {
    roleplayHandsFreeTimer = null;
    if (
      !isDialogueHandsFreeEnabled() ||
      currentView !== 'section' ||
      activeDialogueId !== dlgId ||
      activeDialogueTab !== 'lines' ||
      !dialogueSeqState.waitingForRoleplay ||
      dialogueSeqState.dlgId !== dlgId ||
      dialogueSeqState.lineIdx !== lineIdx ||
      speechEvalState.listening ||
      speechEvalState.recording
    ) {
      return;
    }
    const d = (items.dialogues || []).find(x => x.id === dlgId);
    const line = d?.lines?.[lineIdx];
    if (!d || !line || !line.en) return;
    startShadowSpeechAttempt(`dlg_${dlgId}_${lineIdx}`, line.en, {
      dialogueId: dlgId,
      dialogueLineIdx: lineIdx,
      handsFree: true
    });
  }, delayMs);
}

function stopShadowSpeechAttempt(shouldRender = true) {
  cancelRoleplayTimers();
  const wasActive = !!(speechEvalState.activeKey || speechEvalState.listening || speechEvalState.recording);
  if (typeof stopListening === 'function') stopListening(false);
  if (typeof stopRecording === 'function') stopRecording();
  speechEvalState.activeKey = '';
  speechEvalState.listening = false;
  speechEvalState.recording = false;
  if (shouldRender && wasActive) setTimeout(() => render(), 60);
}

function cleanupSpeechOnCardChange() {
  stopShadowSpeechAttempt(false);
  if (typeof clearLastRecording === 'function') clearLastRecording();
}

function finishShadowSpeechAttempt() {
  if (speechEvalState.listening && typeof stopListening === 'function') {
    stopListening(true);
    return;
  }
  stopShadowSpeechAttempt(true);
}

async function toggleShadowABRecording(evalKey) {
  if (!evalKey) return;
  if (speechEvalState.activeKey === evalKey && speechEvalState.recording) {
    stopShadowSpeechAttempt(true);
    return;
  }
  stopShadowSpeechAttempt(false);
  if (typeof TTSEngine !== 'undefined' && TTSEngine.stop) TTSEngine.stop();
  if (typeof isRecorderSupported !== 'function' || !isRecorderSupported()) {
    showToast('التسجيل الصوتي غير مدعوم في هذا المتصفح.');
    return;
  }
  speechEvalState.activeKey = evalKey;
  speechEvalState.listening = false;
  speechEvalState.recording = true;
  render();
  const ok = await startRecording(evalKey).catch(() => false);
  if (!ok && speechEvalState.activeKey === evalKey) {
    speechEvalState.activeKey = '';
    speechEvalState.recording = false;
    showToast('تعذّر بدء التسجيل — تحقّق من إذن الميكروفون.');
    render();
  }
}

async function startShadowSpeechAttempt(evalKey, targetText, opts = {}) {
  if (!evalKey || !targetText) return;
  if (speechEvalState.activeKey === evalKey && speechEvalState.listening) {
    finishShadowSpeechAttempt();
    return;
  }
  if (speechEvalState.activeKey === evalKey && speechEvalState.recording) {
    stopShadowSpeechAttempt(true);
    return;
  }
  stopShadowSpeechAttempt(false);
  if (typeof TTSEngine !== 'undefined' && TTSEngine.stop) TTSEngine.stop();

  const hasSpeech = typeof isSpeechSupported === 'function' && isSpeechSupported();
  const hasRec = typeof isRecorderSupported === 'function' && isRecorderSupported();
  if (!hasSpeech && !hasRec) {
    showToast('الميكروفون غير مدعوم في هذا المتصفح.');
    return;
  }

  // Run SpeechRecognition alone (never lock mic with MediaRecorder simultaneously on Android/mobile)
  if (hasSpeech) {
    speechEvalState.activeKey = evalKey;
    speechEvalState.listening = true;
    speechEvalState.recording = false;
    render();
    startListening({
      lang: (settings && settings.dialect) || 'en-US',
      targetText,
      silenceMs: opts.handsFree ? 2200 : 2500,
      onResult: (spokenText) => {
        const res = scorePronunciation(targetText, spokenText);
        speechEvalState.results[evalKey] = {
          score: res.score,
          words: res.words,
          spoken: res.spokenText || spokenText,
          error: '',
          errorCode: ''
        };
        if (opts.dialogueId && opts.dialogueLineIdx !== undefined) {
          if (roleplaySessionState.dlgId !== opts.dialogueId) {
            roleplaySessionState = { dlgId: opts.dialogueId, scores: {}, showSummary: false, weakQueue: null };
          }
          const missedWords = (res.words || []).filter(w => !w.matched).map(w => w.text);
          roleplaySessionState.scores[opts.dialogueLineIdx] = {
            lineIndex: opts.dialogueLineIdx,
            en: targetText,
            score: res.score,
            missedWords
          };
        }
        if (opts.dialogueLineIdx !== undefined && res.score >= 80) {
          revealedShadowLines.add(opts.dialogueLineIdx);
          if (
            isDialogueAutoAdvanceEnabled() &&
            opts.dialogueId &&
            dialogueSeqState.waitingForRoleplay &&
            dialogueSeqState.dlgId === opts.dialogueId &&
            dialogueSeqState.lineIdx === opts.dialogueLineIdx
          ) {
            scheduleRoleplayAutoAdvance(opts.dialogueId, opts.dialogueLineIdx, 1350);
          }
        }
      },
      onError: (code, msg) => {
        speechEvalState.results[evalKey] = {
          error: msg || 'تعذّر التقاط الصوت.',
          errorCode: code || ''
        };
      },
      onEnd: () => {
        if (speechEvalState.activeKey === evalKey) {
          speechEvalState.activeKey = '';
          speechEvalState.listening = false;
          speechEvalState.recording = false;
        }
        setTimeout(() => render(), 70);
      }
    });
  } else {
    // Fallback to MediaRecorder-only when SpeechRecognition is unsupported
    await toggleShadowABRecording(evalKey);
  }
}

function toggleCardShadowMicFromBtn(el) {
  if (!el) return;
  const key = el.getAttribute('data-mic-key') || '';
  const txt = el.getAttribute('data-mic-text') || '';
  if (key && txt) startShadowSpeechAttempt(key, txt);
}

function toggleDialogueRoleMicFromBtn(el) {
  if (!el) return;
  const dlgId = el.getAttribute('data-dlg-id') || '';
  const idx = parseInt(el.getAttribute('data-line-idx') || '-1', 10);
  const d = (items.dialogues || []).find(x => x.id === dlgId);
  const line = d?.lines?.[idx];
  if (!d || !line || !line.en) return;
  startShadowSpeechAttempt(`dlg_${dlgId}_${idx}`, line.en, { dialogueId: dlgId, dialogueLineIdx: idx });
}

function toggleDialogueABRecordFromBtn(el) {
  if (!el) return;
  const key = el.getAttribute('data-rec-key') || '';
  if (key) toggleShadowABRecording(key);
}

function playShadowRecordingFromBtn(el) {
  if (!el) return;
  const key = el.getAttribute('data-rec-key') || '';
  if (key && typeof playLastRecording === 'function') playLastRecording(key, speechRate);
}

function playDialogueABFromBtn(el) {
  if (!el) return;
  const dlgId = el.getAttribute('data-dlg-id') || '';
  const idx = parseInt(el.getAttribute('data-line-idx') || '-1', 10);
  const recKey = el.getAttribute('data-rec-key') || `dlg_${dlgId}_${idx}`;
  if (!dlgId || idx < 0 || typeof playABComparison !== 'function') return;
  playABComparison(() => playDialogueSingleLine(dlgId, idx, { triggerHandsFree: false }), speechRate, recKey);
}

function toggleRoleplayHideText(hide) {
  roleplayHideText = !!hide;
  revealedShadowLines.clear();
  render();
}

function renderShadowFeedbackStripHtml(evalKey, hideInlineReplay = false, abMeta = null) {
  const isListening = speechEvalState.activeKey === evalKey && speechEvalState.listening;
  const isRecording = speechEvalState.activeKey === evalKey && speechEvalState.recording;
  const res = speechEvalState.results[evalKey] || null;
  const hasAudio = typeof hasLastRecording === 'function' && hasLastRecording(evalKey);
  if (!isListening && !isRecording && !res && (!hasAudio || hideInlineReplay)) return '';

  if (isListening) {
    return `<div class="qabas-shadow-strip flex items-center justify-between gap-2 text-[11px] font-extrabold text-rose-500"><span>🎙️ جارٍ الاستماع... تكلّم الآن</span><button type="button" onclick="event.stopPropagation(); finishShadowSpeechAttempt()" class="px-2.5 py-0.5 rounded-lg bg-rose-500 text-white text-[10px]">⏹ إيقاف وتقييم</button></div>`;
  }
  if (isRecording) {
    return `<div class="qabas-shadow-strip flex items-center justify-between gap-2 text-[11px] font-extrabold text-rose-500"><span>● جارٍ تسجيل صوتك للمقارنة...</span><button type="button" onclick="event.stopPropagation(); stopShadowSpeechAttempt(true)" class="px-2.5 py-0.5 rounded-lg bg-rose-500 text-white text-[10px]">⏹ حفظ التسجيل</button></div>`;
  }
  const abBtn = (!hideInlineReplay && hasAudio && abMeta && abMeta.dlgId)
    ? `<button type="button" data-dlg-id="${escapeAttr(abMeta.dlgId)}" data-line-idx="${abMeta.lineIdx}" data-rec-key="${escapeAttr(evalKey)}" onclick="event.stopPropagation(); playDialogueABFromBtn(this)" class="qabas-ab-btn en-text px-2 py-0.5 rounded-lg bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border border-indigo-500/30 text-[10px] font-extrabold shrink-0" title="مقارنة الصوت الأصلي مع صوتك">A/B</button>`
    : '';
  const recTriggerBtn = (!hideInlineReplay && typeof isRecorderSupported === 'function' && isRecorderSupported())
    ? `<button type="button" data-rec-key="${escapeAttr(evalKey)}" onclick="event.stopPropagation(); toggleDialogueABRecordFromBtn(this)" class="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-[#1c2840] border border-slate-200 dark:border-[#24324a] text-slate-600 dark:text-slate-300 text-[10px] font-extrabold shrink-0" title="تسجيل صوتك منفصلاً للمقارنة">● تسجيل A/B</button>`
    : '';
  const replayBtn = (!hideInlineReplay && hasAudio)
    ? `<div class="inline-flex items-center gap-1 shrink-0"><button type="button" data-rec-key="${escapeAttr(evalKey)}" onclick="event.stopPropagation(); playShadowRecordingFromBtn(this)" class="px-2 py-0.5 rounded-lg bg-slate-200/80 dark:bg-[#1c2840] text-slate-700 dark:text-slate-200 text-[10px] font-extrabold">● سماع صوتي</button>${abBtn}</div>`
    : recTriggerBtn;
  if (res && Array.isArray(res.words) && res.words.length) {
    const score = Number(res.score) || 0;
    const badgeCls = score >= 80
      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
      : (score >= 50 ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30' : 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30');
    const heardHtml = res.spoken
      ? `<div class="qabas-heard-line text-[11px] text-slate-500 dark:text-slate-400">سمعت: <span dir="ltr" class="qabas-heard-ltr en-text font-semibold text-slate-700 dark:text-slate-200">"${escapeHtml(res.spoken)}"</span></div>`
      : '';
    return `
      <div class="qabas-shadow-strip space-y-1.5">
        <div class="flex items-center justify-between gap-2">
          <span class="en-text px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${badgeCls}">${score}%</span>
          ${replayBtn}
        </div>
        <div class="en-text text-xs leading-relaxed flex flex-wrap gap-x-1.5 gap-y-0.5">${res.words.map(w => `<span class="${w.matched ? 'qabas-word-ok' : 'qabas-word-miss'}">${escapeHtml(w.text)}</span>`).join('')}</div>
        ${heardHtml}
      </div>
    `;
  }
  if (res && res.error) {
    const codeHtml = res.errorCode ? ` <span class="en-text qabas-err-code">(${escapeHtml(res.errorCode)})</span>` : '';
    return `<div class="qabas-shadow-strip flex items-center justify-between gap-2 text-[11px] font-bold text-amber-600 dark:text-amber-300"><span>${escapeHtml(res.error)}${codeHtml}</span>${replayBtn}</div>`;
  }
  if (hasAudio && !hideInlineReplay) {
    return `<div class="qabas-shadow-strip flex items-center justify-between gap-2 text-[11px] font-bold text-slate-500 dark:text-slate-400"><span>تم حفظ تسجيلك محلياً</span>${replayBtn}</div>`;
  }
  return '';
}

function renderWordMicButtonHtml(evalKey, enText, extraCls = '') {
  if (!canUseShadowMic() || !evalKey || !enText) return '';
  const isActive = speechEvalState.activeKey === evalKey && (speechEvalState.listening || speechEvalState.recording);
  return `<button type="button" data-mic-key="${escapeAttr(evalKey)}" data-mic-text="${escapeAttr(enText)}" onclick="event.stopPropagation(); toggleCardShadowMicFromBtn(this)" class="qabas-mic-btn qabas-word-mic-btn inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-[#24324a] text-xs font-extrabold shrink-0 ${isActive ? 'is-listening' : ''} ${extraCls}" title="جرّب نطقك بالميكروفون">${isActive ? '⏹ إيقاف' : '🎤 جرّب نطقك'}</button>`;
}

function renderWordMicFeedbackHtml(evalKey) {
  if (!evalKey) return '';
  const hasAudio = typeof hasLastRecording === 'function' && hasLastRecording(evalKey);
  return renderShadowFeedbackStripHtml(evalKey, !hasAudio);
}

function renderStudyCard(sec, item, inSession = false) {
  const safeEn = escapeAttr(item.en).replace(/'/g, "\\'");
  const fontCls = settings.fontSize === 'large' ? 'text-xl sm:text-2xl' : 'text-lg sm:text-xl';
  const cached = isCardCached(item.id, item.en, settings.dialect);
  const kindLabel = getCardKindLabel(item);
  const isNew = isCardNew(item);
  const pronArText = (settings.showPronAr !== false && item.pronAr) ? String(item.pronAr).trim() : '';
  const meaningCtx = {
    group: inSession ? (studySession.group || '') : (sec === 'words' ? (activeWordGroup || '') : (activeSentenceGroup || '')),
    topic: inSession
      ? (studySession.topic && studySession.topic !== 'كل المواضيع' && studySession.topic !== studySession.group ? studySession.topic : '')
      : (topicFilter && topicFilter !== 'ALL_RANDOM' ? topicFilter : '')
  };
  const { primary: resolvedPrimary, others: resolvedOthers } = resolveCardMeanings(item, meaningCtx);
  const wordExample = String(item.example || '').trim();
  const wordExampleCardId = `${item.id}_wex`;
  return `
    <article class="cv-card ${inSession ? 'qabas-no-cv qabas-card-stable' : ''} p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-3">
      ${kindLabel ? `<div><span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/25">${escapeHtml(kindLabel)}</span></div>` : ''}
      <div class="flex items-start justify-between gap-2">
        <div class="flex items-center gap-1.5 flex-wrap">
          <span data-cache-dot-id="${escapeAttr(item.id)}" data-cache-dot-text="${escapeAttr(item.en)}" class="inline-block w-2 h-2 rounded-full ${cached?'bg-teal-400':'bg-slate-400/40 dark:bg-slate-600'}" title="${cached?'محفوظ محلياً':'غير محفوظ محلياً'}"></span>
          ${item.topic ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300">${escapeHtml(item.topic)}</span>` : ''}
          ${item.pos ? `<span class="en-text px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/15 text-indigo-500">${escapeHtml(item.pos)}</span>` : ''}
          ${item.level ? `<span class="en-text px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-teal-500/15 text-teal-600 dark:text-teal-400 border border-teal-500/25">${escapeHtml(item.level)}</span>` : ''}
          ${isNew ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/15 text-sky-600 dark:text-sky-400">جديدة</span>` : (inSession ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-500">في المراجعة</span>` : '')}
        </div>
        <div class="flex items-center gap-1 shrink-0">
          <button type="button" data-tts-id="${escapeAttr(item.id)}" data-tts-text="${escapeAttr(item.en)}" onclick="speakFromBtn(this)" class="w-9 h-9 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 text-sm font-bold" title="استماع">🔊</button>
          ${sec === 'sentences' && canUseShadowMic() ? `<button type="button" data-mic-key="card_${escapeAttr(item.id)}" data-mic-text="${escapeAttr(item.en)}" onclick="toggleCardShadowMicFromBtn(this)" class="qabas-mic-btn w-9 h-9 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-[#24324a] text-sm font-bold ${speechEvalState.activeKey === `card_${item.id}` && (speechEvalState.listening || speechEvalState.recording) ? 'is-listening' : ''}" title="تظليل ونطق بالميكروفون">${speechEvalState.activeKey === `card_${item.id}` && (speechEvalState.listening || speechEvalState.recording) ? '⏹' : '🎤'}</button>` : ''}
          <button type="button" onclick="toggleShadowSpeed()" class="qabas-speed-toggle en-text h-9 px-2 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-[#24324a] text-[11px] font-extrabold ${speechRate < 1 ? 'is-slow' : ''}" title="تبديل سرعة النطق (0.5x / 0.75x / 1x / 1.25x)">${speechRate}x</button>
          <button type="button" data-copy-text="${escapeAttr(item.en)}" onclick="copyEnFromBtn(this)" class="btn-copy-en w-9 h-9 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300 hover:text-teal-500 dark:hover:text-teal-400 active:scale-95 transition flex items-center justify-center" title="نسخ النص الإنجليزي" aria-label="نسخ النص الإنجليزي"><svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg></button>
          <button type="button" data-sec="${escapeAttr(sec)}" data-id="${escapeAttr(item.id)}" onclick="toggleFavFromBtn(this)" class="w-9 h-9 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-sm" title="مفضّلة">${item.favorite ? '⭐' : '☆'}</button>
        </div>
      </div>

      <div class="en-text ${fontCls} font-bold leading-snug text-slate-900 dark:text-white">${sec === 'sentences' && typeof renderInteractiveEnglishText === 'function' ? renderInteractiveEnglishText(item.en) : escapeHtml(item.en)}</div>
      ${sec === 'sentences' ? renderShadowFeedbackStripHtml(`card_${item.id}`) : ''}
      ${sec === 'words' && canUseShadowMic() ? `
        <div class="space-y-2">
          <div class="flex items-center gap-2 flex-wrap">
            ${renderWordMicButtonHtml(`word_${item.id}`, item.en)}
          </div>
          ${renderWordMicFeedbackHtml(`word_${item.id}`)}
        </div>
      ` : ''}
      ${item.formula ? `<div class="en-text text-xs font-semibold px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300">${escapeHtml(item.formula)}</div>` : ''}

      <div class="space-y-1 text-sm">
        <div class="font-bold text-slate-800 dark:text-slate-100">${escapeHtml(resolvedPrimary.msa)}</div>
        ${resolvedPrimary.iraqi ? `<div class="text-xs text-teal-600 dark:text-teal-400 font-semibold">العامية: ${escapeHtml(resolvedPrimary.iraqi)}</div>` : ''}
        ${pronArText ? `<div class="pron-ar-hint text-[11px] text-slate-400 dark:text-[#94a3b8]/85 font-normal leading-relaxed pt-0.5">النطق: ${escapeHtml(pronArText)}</div>` : ''}
        ${renderOtherMeaningsHtml(resolvedOthers)}
      </div>

      ${wordExample ? `
        <div class="qabas-word-example flex items-center justify-between gap-2">
          <div class="en-text text-xs font-medium text-slate-700 dark:text-slate-200 flex-1 leading-relaxed">${escapeHtml(wordExample)}</div>
          <button type="button" data-tts-id="${escapeAttr(wordExampleCardId)}" data-tts-text="${escapeAttr(wordExample)}" onclick="speakFromBtn(this)" class="w-8 h-8 rounded-lg bg-teal-500/15 text-teal-600 dark:text-teal-400 text-xs font-bold shrink-0" title="استماع للمثال">🔊</button>
        </div>
      ` : ''}

      ${sec === 'words' && typeof renderRelatedSentencesHtml === 'function' ? renderRelatedSentencesHtml(item, 3) : ''}

      ${item.examples && item.examples.length ? `
        <div class="p-3 rounded-xl bg-slate-50 dark:bg-[#1c2840] border border-slate-200 dark:border-[#24324a] space-y-2">
          ${item.examples.map((ex, exIdx) => {
            const safeEx = escapeAttr(ex).replace(/'/g, "\\'");
            const exCardId = `${item.id}_ex${exIdx}`;
            const exCached = isCardCached(exCardId, ex, settings.dialect);
            return `<div class="flex items-center justify-between gap-2">
              <div class="en-text text-xs font-medium text-slate-700 dark:text-slate-200 flex-1">• ${escapeHtml(ex)}</div>
              <div class="flex items-center gap-1.5 shrink-0">
                <span data-cache-dot-id="${escapeAttr(exCardId)}" data-cache-dot-text="${escapeAttr(ex)}" class="inline-block w-1.5 h-1.5 rounded-full ${exCached?'bg-teal-400':'bg-slate-400/40 dark:bg-slate-600'}"></span>
                <button type="button" data-tts-id="${escapeAttr(exCardId)}" data-tts-text="${escapeAttr(ex)}" onclick="speakFromBtn(this)" class="w-8 h-8 rounded-lg bg-teal-500/15 text-teal-600 dark:text-teal-400 text-xs font-bold" title="استماع للمثال">🔊</button>
              </div>
            </div>`;
          }).join('')}
        </div>
      ` : ''}

      ${item.note ? `<div class="text-[11px] text-slate-500 dark:text-[#94a3b8] pt-2 border-t border-slate-100 dark:border-[#24324a]">💡 ${escapeHtml(item.note)}</div>` : ''}
    </article>
  `;
}

function toggleFavorite(sec, id) {
  const it = (items[sec] || []).find(x => x.id === id);
  if (!it) return;
  it.favorite = !it.favorite;
  it.updatedAt = Date.now();
  persistItems();
  if (currentView === 'section' && currentSectionTab === 'study' && studySession.active && studySession.sec === sec && tryUpdateStudySessionInPlace()) {
    updateFavBadges();
  } else {
    render();
  }
  showToast(it.favorite ? 'أُضيف إلى المفضّلة ⭐' : 'أُزيل من المفضّلة');
}

/*************************************************************************
 * 11. CHAT-APP STYLE DIALOGUES (2, 3, OR ANY NUMBER OF SPEAKERS)
 *************************************************************************/
function getFilteredDialogues() {
  const q = dialogueGroupSearch.trim().toLowerCase();
  return (items.dialogues || []).filter(d => {
    if (!d) return false;
    if (dialogueLevelFilter && dialogueLevelFilter !== 'ALL') {
      const lv = String(d.level || '').trim().toUpperCase();
      if (lv !== dialogueLevelFilter) return false;
    } else if (!itemMatchesCefrFilter(d)) {
      return false;
    }
    if (!q) return true;
    return (
      String(d.title || '').toLowerCase().includes(q) ||
      String(d.arabicTitle || '').toLowerCase().includes(q) ||
      String(d.topic || '').toLowerCase().includes(q) ||
      String(resolveDialogueGroup(d) || '').toLowerCase().includes(q) ||
      (Array.isArray(d.lines) && d.lines.some(l => String(l.en || '').toLowerCase().includes(q) || String(l.msa || l.ar || '').toLowerCase().includes(q)))
    );
  });
}

function getDialogueGroupsSummary(filteredList) {
  const list = filteredList || getFilteredDialogues();
  const map = new Map();
  SENTENCE_GROUPS.forEach(g => {
    map.set(g.id, { id: g.id, label: g.label, icon: g.icon, total: 0, items: [] });
  });
  list.forEach(d => {
    const key = resolveDialogueGroup(d);
    if (!map.has(key)) map.set(key, { id: key, label: key, icon: '🗣️', total: 0, items: [] });
    const entry = map.get(key);
    entry.total += 1;
    entry.items.push(d);
  });
  return Array.from(map.values());
}

function openDialogueGroupFromBtn(el) {
  if (!el) return;
  const grp = el.getAttribute('data-dlg-group') || '';
  if (!grp) return;
  activeDialogueGroup = grp;
  pushNavState();
  render();
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function renderDialoguesBodyHtml() {
  const filtered = getFilteredDialogues();
  const hasFilter = !!dialogueGroupSearch.trim() || (dialogueLevelFilter && dialogueLevelFilter !== 'ALL');
  const groupsSummary = getDialogueGroupsSummary(filtered);
  const renderGroupCard = (g) => `
    <button type="button" data-dlg-group="${escapeAttr(g.id)}" onclick="openDialogueGroupFromBtn(this)" class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] hover:border-teal-500/50 text-right transition flex items-center justify-between gap-2 active:scale-[0.99] ${g.total === 0 ? 'opacity-70' : ''}">
      <div class="flex items-center gap-2.5 min-w-0">
        <span class="w-10 h-10 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-xl flex items-center justify-center shrink-0">${g.icon}</span>
        <div class="min-w-0">
          <div class="font-extrabold text-sm truncate">${escapeHtml(g.label)}</div>
          <div class="text-[11px] text-slate-500 dark:text-[#94a3b8] font-bold">${g.total} محادثة</div>
        </div>
      </div>
      <span class="en-text text-xs font-extrabold text-teal-600 dark:text-teal-400 shrink-0">${g.total}</span>
    </button>
  `;

  if (hasFilter) {
    return filtered.length
      ? `<div class="space-y-3">${filtered.map(renderDialogueSummaryCard).join('')}</div>`
      : `<div class="p-6 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-center text-xs text-slate-500 font-bold">لا توجد محادثات مطابقة.</div>`;
  }
  if (activeDialogueGroup) {
    const grpMeta = groupsSummary.find(g => g.id === activeDialogueGroup) || { id: activeDialogueGroup, label: activeDialogueGroup, icon: '🗣️', total: 0, items: [] };
    return `
      <div class="p-3.5 rounded-2xl bg-white dark:bg-[#131c2e] border border-teal-500/35 flex items-center justify-between gap-2">
        <button type="button" onclick="navBack()" class="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-xs font-extrabold">→ التصنيفات</button>
        <div class="font-extrabold text-sm truncate">${grpMeta.icon} ${escapeHtml(grpMeta.label)}</div>
        <span class="en-text text-xs font-extrabold text-teal-600 dark:text-teal-400 shrink-0">${grpMeta.total}</span>
      </div>
      ${grpMeta.items.length ? `<div class="space-y-3">${grpMeta.items.map(renderDialogueSummaryCard).join('')}</div>` : `<div class="p-6 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-center text-xs text-slate-500 font-bold">لا توجد محادثات في هذا التصنيف بعد.</div>`}
    `;
  }
  return renderGroupedCardsWithEmptyToggle(groupsSummary, renderGroupCard, {
    stateKey: 'dialogues',
    emptyFallbackText: 'لا توجد محادثات بعد.'
  });
}

function updateDialoguesSearchResults(val) {
  dialogueGroupSearch = val;
  const slot = document.getElementById('dialoguesListSlot');
  if (slot) slot.innerHTML = renderDialoguesBodyHtml();
  else render();
}

function renderDialoguesSection() {
  const bodyHtml = renderDialoguesBodyHtml();

  return `
    <div class="space-y-3">
      <input type="text" id="dialogueSearchInput" name="dialogueSearch" value="${escapeAttr(dialogueGroupSearch)}" oninput="updateDialoguesSearchResults(this.value)" placeholder="🔍 ابحث في المحادثات (عنوان / موضوع / نص)..." class="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-sm focus:outline-none focus:border-teal-400" />
      <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        <span class="text-[11px] font-extrabold text-slate-400 shrink-0 pl-1">المستوى:</span>
        <button type="button" onclick="dialogueLevelFilter='ALL'; render()" class="qabas-filter-chip ${dialogueLevelFilter === 'ALL' ? 'is-active' : ''}">الكل</button>
        ${WORD_LEVELS.map(lv => `<button type="button" onclick="dialogueLevelFilter='${lv}'; render()" class="qabas-filter-chip en-text ${dialogueLevelFilter === lv ? 'is-active' : ''}">${lv}</button>`).join('')}
      </div>
      <div id="dialoguesListSlot" class="space-y-3">${bodyHtml}</div>
    </div>
  `;
}

function renderDialogueSummaryCard(d) {
  const speakersCount = new Set((d.lines || []).map(l => getLineSpeakerKey(l))).size;
  const grp = resolveDialogueGroup(d);
  return `
    <div data-dlg-id="${escapeAttr(d.id)}" onclick="openDialogueFromEl(this)" class="cv-card cursor-pointer p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] hover:border-teal-500/50 transition space-y-2">
      <div class="flex items-start justify-between gap-2">
        <div class="min-w-0">
          <div class="en-text font-extrabold text-base truncate">${escapeHtml(d.title)}</div>
          ${d.arabicTitle ? `<div class="text-xs font-bold text-slate-500 dark:text-[#94a3b8]">${escapeHtml(d.arabicTitle)}</div>` : ''}
        </div>
        <button type="button" data-sec="dialogues" data-id="${escapeAttr(d.id)}" onclick="event.stopPropagation(); toggleFavFromBtn(this)" class="w-8 h-8 rounded-lg bg-slate-100 dark:bg-[#1c2840] text-sm shrink-0">${d.favorite?'⭐':'☆'}</button>
      </div>
      <div class="flex items-center gap-1.5 text-[11px] font-bold flex-wrap">
        ${d.level ? `<span class="en-text px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-600 dark:text-teal-400 border border-teal-500/25 font-extrabold">${escapeHtml(d.level)}</span>` : ''}
        <span class="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300">${escapeHtml(d.topic || grp || 'محادثة')}</span>
        <span class="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300">${speakersCount} متحدثين</span>
        <span class="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300">${(d.lines||[]).length} رسائل</span>
      </div>
    </div>
  `;
}

function toggleRevealShadowLine(lineIdx) {
  if (revealedShadowLines.has(lineIdx)) revealedShadowLines.delete(lineIdx);
  else revealedShadowLines.add(lineIdx);
  render();
}

function toggleRevealDialogueLine(lineIdx, isRoleHidden, isHintMasked) {
  const shadowRevealed = !isRoleHidden || revealedShadowLines.has(lineIdx);
  const hintRevealed = !isHintMasked || revealedDialogueHintLines.has(lineIdx);
  const currentlyFullyRevealed = shadowRevealed && hintRevealed;
  if (currentlyFullyRevealed) {
    if (isRoleHidden) revealedShadowLines.delete(lineIdx);
    if (isHintMasked) revealedDialogueHintLines.delete(lineIdx);
  } else {
    if (isRoleHidden) revealedShadowLines.add(lineIdx);
    if (isHintMasked) revealedDialogueHintLines.add(lineIdx);
  }
  render();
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

function toggleRevealDialogueHintLine(lineIdx) {
  if (revealedDialogueHintLines.has(lineIdx)) revealedDialogueHintLines.delete(lineIdx);
  else revealedDialogueHintLines.add(lineIdx);
  render();
}

function stopDialogueSequence(shouldRender = false) {
  cancelRoleplayTimers();
  const wasActive = dialogueSeqState.playing || dialogueSeqState.paused || dialogueSeqState.waitingForRoleplay;
  dialogueSeqState.runId += 1;
  dialogueSeqState.playing = false;
  dialogueSeqState.paused = false;
  dialogueSeqState.waitingForRoleplay = false;
  dialogueSeqState.dlgId = '';
  dialogueSeqState.lineIdx = -1;
  if (typeof stopShadowSpeechAttempt === 'function') stopShadowSpeechAttempt(false);
  if (wasActive) TTSEngine.stop();
  if (shouldRender && wasActive) render();
}

function pauseDialogueSequence() {
  cancelRoleplayTimers();
  if (!dialogueSeqState.playing) return;
  dialogueSeqState.runId += 1;
  dialogueSeqState.playing = false;
  dialogueSeqState.paused = true;
  dialogueSeqState.waitingForRoleplay = false;
  TTSEngine.stop();
  render();
}

async function resumeDialogueSequence() {
  cancelRoleplayTimers();
  const dlgId = dialogueSeqState.dlgId || activeDialogueId;
  if (!dlgId) return;
  const d = (items.dialogues || []).find(x => x.id === dlgId);
  const lines = d?.lines || [];
  if (!d || !lines.length) return;

  // Weak-lines replay queue mode
  if (roleplaySessionState.dlgId === dlgId && Array.isArray(roleplaySessionState.weakQueue) && roleplaySessionState.weakQueue.length) {
    const pos = roleplaySessionState.weakQueue.indexOf(dialogueSeqState.lineIdx);
    const nextWeak = pos >= 0 ? roleplaySessionState.weakQueue[pos + 1] : roleplaySessionState.weakQueue[0];
    if (nextWeak === undefined) {
      roleplaySessionState.weakQueue = null;
      roleplaySessionState.showSummary = true;
      stopDialogueSequence(true);
      return;
    }
    dialogueSeqState.playing = false;
    dialogueSeqState.paused = true;
    dialogueSeqState.waitingForRoleplay = true;
    dialogueSeqState.dlgId = dlgId;
    dialogueSeqState.lineIdx = nextWeak;
    render();
    const curBubble = document.querySelector(`[data-dlg-bubble-idx="${nextWeak}"]`);
    if (curBubble) { try { curBubble.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch {} }
    if (isDialogueHandsFreeEnabled()) scheduleHandsFreeListen(dlgId, nextWeak, 450);
    return;
  }

  const nextIdx = dialogueSeqState.waitingForRoleplay
    ? dialogueSeqState.lineIdx + 1
    : Math.max(0, dialogueSeqState.lineIdx);
  if (nextIdx >= lines.length) {
    if (roleplaySessionState.dlgId === dlgId && Object.keys(roleplaySessionState.scores).length > 0) {
      roleplaySessionState.showSummary = true;
    }
    stopDialogueSequence(true);
    return;
  }
  const myRunId = ++dialogueSeqState.runId;
  dialogueSeqState.playing = true;
  dialogueSeqState.paused = false;
  dialogueSeqState.waitingForRoleplay = false;
  dialogueSeqState.dlgId = dlgId;
  dialogueSeqState.lineIdx = nextIdx;
  render();
  await runDialogueSequenceFrom(dlgId, nextIdx, myRunId);
}

function updateDialogueActiveBubbleDom(dlgId, activeIdx, total) {
  const btn = document.getElementById('btnToggleDialogueSeq');
  if (btn && dialogueSeqState.playing && dialogueSeqState.dlgId === dlgId) {
    btn.textContent = `⏸ إيقاف مؤقت (${activeIdx + 1}/${total})`;
  }
  const bubbles = document.querySelectorAll('[data-dlg-bubble-idx]');
  bubbles.forEach(b => {
    const idx = parseInt(b.getAttribute('data-dlg-bubble-idx') || '-1', 10);
    const isCur = idx === activeIdx;
    b.classList.toggle('ring-2', isCur);
    b.classList.toggle('ring-teal-400', isCur && !dialogueSeqState.waitingForRoleplay);
    b.classList.toggle('ring-amber-400', isCur && dialogueSeqState.waitingForRoleplay);
    if (isCur) {
      try { b.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch {}
    }
  });
}

async function playDialogueSingleLine(dlgId, lineIdx, opts = {}) {
  const d = (items.dialogues || []).find(x => x.id === dlgId);
  const line = d?.lines?.[lineIdx];
  if (!d || !line || !String(line.en || '').trim()) return;
  cancelRoleplayTimers();
  if (speechEvalState.listening || speechEvalState.recording) stopShadowSpeechAttempt(false);
  if (dialogueSeqState.playing) stopDialogueSequence(true);

  await ensureWebVoices();
  const planMap = buildDialogueVoicePlan(d, settings.dialect);
  const code = getLineSpeakerKey(line);
  const spPlan = planMap.get(code) || null;
  const lineCardId = `${d.id}_L${lineIdx}`;
  const ok = await TTSEngine.speak(line.en, {
    cardId: lineCardId,
    audioUrl: line.audioUrl || '',
    edgeVoice: spPlan?.edgeVoice || '',
    speechProfile: spPlan
  });
  if (
    ok &&
    opts.triggerHandsFree !== false &&
    isDialogueHandsFreeEnabled() &&
    dialogueSeqState.waitingForRoleplay &&
    dialogueSeqState.dlgId === dlgId &&
    dialogueSeqState.lineIdx === lineIdx
  ) {
    scheduleHandsFreeListen(dlgId, lineIdx, 450);
  }
}

async function runDialogueSequenceFrom(dlgId, startIdx, myRunId) {
  const d = (items.dialogues || []).find(x => x.id === dlgId);
  const lines = d?.lines || [];
  if (!d || !lines.length) return;

  await ensureWebVoices();
  if (dialogueSeqState.runId !== myRunId) return;

  for (let i = startIdx; i < lines.length; i++) {
    if (dialogueSeqState.runId !== myRunId || !dialogueSeqState.playing) break;
    const line = lines[i];
    if (!line || !String(line.en || '').trim()) continue;
    dialogueSeqState.lineIdx = i;

    const code = getLineSpeakerKey(line);
    // Role-play auto-pause on user's chosen speaker turn
    if (shadowingTarget && shadowingTarget !== 'none' && code === shadowingTarget) {
      dialogueSeqState.playing = false;
      dialogueSeqState.paused = true;
      dialogueSeqState.waitingForRoleplay = true;
      if (currentView === 'section' && activeDialogueId === dlgId) {
        render();
        const curBubble = document.querySelector(`[data-dlg-bubble-idx="${i}"]`);
        if (curBubble) { try { curBubble.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch {} }
        if (isDialogueHandsFreeEnabled()) scheduleHandsFreeListen(dlgId, i, 450);
      }
      return;
    }

    updateDialogueActiveBubbleDom(dlgId, i, lines.length);
    const planMap = buildDialogueVoicePlan(d, settings.dialect);
    const spPlan = planMap.get(code) || null;
    const lineCardId = `${d.id}_L${i}`;

    const ok = await TTSEngine.speak(line.en, {
      cardId: lineCardId,
      audioUrl: line.audioUrl || '',
      edgeVoice: spPlan?.edgeVoice || '',
      speechProfile: spPlan
    });
    if (dialogueSeqState.runId !== myRunId || !dialogueSeqState.playing) break;
    if (!ok) break;
    await new Promise(r => setTimeout(r, 260));
  }

  if (dialogueSeqState.runId === myRunId) {
    dialogueSeqState.playing = false;
    dialogueSeqState.paused = false;
    dialogueSeqState.waitingForRoleplay = false;
    dialogueSeqState.dlgId = '';
    dialogueSeqState.lineIdx = -1;
    if (roleplaySessionState.dlgId === dlgId && Object.keys(roleplaySessionState.scores).length > 0) {
      roleplaySessionState.showSummary = true;
    }
    if (currentView === 'section' && activeDialogueId === dlgId) render();
  }
}

async function toggleDialogueSequence(dlgId) {
  if (dialogueSeqState.dlgId === dlgId && dialogueSeqState.playing) {
    pauseDialogueSequence();
    return;
  }
  if (dialogueSeqState.dlgId === dlgId && dialogueSeqState.paused) {
    await resumeDialogueSequence();
    return;
  }
  const d = (items.dialogues || []).find(x => x.id === dlgId);
  const lines = d?.lines || [];
  if (!d || !lines.length) return;

  stopDialogueSequence(false);
  roleplaySessionState.weakQueue = null;
  roleplaySessionState.showSummary = false;
  if (activeDialogueTab !== 'lines') activeDialogueTab = 'lines';
  const myRunId = ++dialogueSeqState.runId;
  dialogueSeqState.playing = true;
  dialogueSeqState.paused = false;
  dialogueSeqState.waitingForRoleplay = false;
  dialogueSeqState.dlgId = dlgId;
  dialogueSeqState.lineIdx = 0;
  render();

  await runDialogueSequenceFrom(dlgId, 0, myRunId);
}

function toggleRoleplaySummary(show = true) {
  roleplaySessionState.showSummary = !!show;
  render();
}

function replayWeakRoleplayLines(dlgId) {
  if (!dlgId || roleplaySessionState.dlgId !== dlgId) return;
  const weakIndices = Object.values(roleplaySessionState.scores)
    .filter(e => Number(e.score) < 80)
    .map(e => e.lineIndex)
    .sort((a, b) => a - b);
  if (!weakIndices.length) {
    showToast('جميع الأسطر بدرجة 80% فأعلى 👏');
    return;
  }
  stopDialogueSequence(false);
  roleplaySessionState.weakQueue = weakIndices.slice();
  roleplaySessionState.showSummary = false;
  dialogueSeqState.dlgId = dlgId;
  dialogueSeqState.lineIdx = weakIndices[0];
  dialogueSeqState.playing = false;
  dialogueSeqState.paused = true;
  dialogueSeqState.waitingForRoleplay = true;
  render();
  const curBubble = document.querySelector(`[data-dlg-bubble-idx="${weakIndices[0]}"]`);
  if (curBubble) { try { curBubble.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch {} }
  if (isDialogueHandsFreeEnabled()) scheduleHandsFreeListen(dlgId, weakIndices[0], 450);
}

function renderRoleplaySummaryCard(d) {
  if (!d || roleplaySessionState.dlgId !== d.id) return '';
  const entries = Object.values(roleplaySessionState.scores).sort((a, b) => a.lineIndex - b.lineIndex);
  if (!entries.length) return '';

  if (!roleplaySessionState.showSummary) {
    return `
      <div class="flex justify-center pt-1">
        <button type="button" onclick="toggleRoleplaySummary(true)" class="px-3.5 py-1.5 rounded-xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-xs font-extrabold text-teal-600 dark:text-teal-400">📊 ملخص جلسة النطق (${entries.length})</button>
      </div>
    `;
  }

  const avgScore = Math.round(entries.reduce((sum, e) => sum + (Number(e.score) || 0), 0) / entries.length);
  const badgeCls = avgScore >= 80
    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
    : (avgScore >= 50 ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30' : 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30');

  const missMap = new Map();
  entries.forEach(e => {
    (e.missedWords || []).forEach(w => {
      const clean = String(w || '').replace(/^[^a-zA-Z0-9']+|[^a-zA-Z0-9']+$/g, '');
      if (!clean) return;
      const k = clean.toLowerCase();
      const prev = missMap.get(k);
      if (prev) prev.count += 1;
      else missMap.set(k, { label: clean, count: 1 });
    });
  });
  const topMissed = Array.from(missMap.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);
  const weakCount = entries.filter(e => Number(e.score) < 80).length;

  return `
    <div class="p-3.5 rounded-2xl bg-white dark:bg-[#131c2e] border border-teal-500/35 space-y-2.5 animate-fade">
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <span class="text-xs font-extrabold">📊 ملخص جلسة النطق</span>
          <span class="en-text px-2 py-0.5 rounded-full text-xs font-extrabold border ${badgeCls}">${avgScore}%</span>
        </div>
        <button type="button" onclick="toggleRoleplaySummary(false)" class="text-xs font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 px-1.5">✕</button>
      </div>
      ${topMissed.length ? `
        <div class="space-y-1">
          <div class="text-[11px] font-bold text-slate-500 dark:text-slate-400">أكثر الكلمات التي تحتاج تدريباً:</div>
          <div class="flex flex-wrap gap-1.5">
            ${topMissed.map(m => `<span class="en-text px-2 py-0.5 rounded-lg bg-rose-500/10 border border-rose-500/25 text-rose-600 dark:text-rose-300 text-[11px] font-bold">${escapeHtml(m.label)}</span>`).join('')}
          </div>
        </div>
      ` : `<div class="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">أداء رائع! لا توجد كلمات ضائعة 👏</div>`}
      ${weakCount > 0 ? `
        <button type="button" data-dlg-id="${escapeAttr(d.id)}" onclick="replayWeakRoleplayLines(this.getAttribute('data-dlg-id'))" class="w-full py-2 rounded-xl bg-amber-500 text-slate-950 font-extrabold text-xs">🔁 إعادة الأسطر الأضعف (${weakCount})</button>
      ` : ''}
    </div>
  `;
}

function renderDialogueDetail(id) {
  const d = (items.dialogues || []).find(x => x.id === id);
  if (!d) return '';
  const tabs = [
    ['scene', 'المشهد'],
    ['lines', 'الحوار'],
    ['words', 'الكلمات الجديدة'],
    ['phrases', 'العبارات المهمة'],
    ['focus', 'التركيز اللغوي']
  ];

  let body = '';
  if (activeDialogueTab === 'scene') {
    body = `
      <div class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-3">
        ${d.setting ? `<div class="text-sm font-bold leading-relaxed">${escapeHtml(d.setting)}</div>` : ''}
        ${d.note ? `<div class="text-xs text-slate-500 dark:text-[#94a3b8] leading-relaxed">💡 ${escapeHtml(d.note)}</div>` : ''}
        ${d.audioId
          ? `<button type="button" data-audio-id="${escapeAttr(d.audioId)}" data-audio-title="${escapeAttr(d.title)}" onclick="playAudioFromBtn(this)" class="w-full py-3 rounded-xl bg-teal-500 text-slate-950 font-extrabold text-sm">▶ تشغيل الصوت المرتبط (MP3)</button>`
          : `<div class="p-3 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-xs text-slate-500 dark:text-[#94a3b8]">لا يوجد ملف MP3 مرتبط بهذه المحادثة بعد. يمكنك تشغيلها بتعدّد الأصوات التلقائي أدناه أو ربط MP3 من «الأرشيف ← الاستيراد».</div>`
        }
        ${(d.lines && d.lines.length) ? `<button type="button" data-dlg-id="${escapeAttr(d.id)}" onclick="toggleDialogueSeqFromBtn(this)" class="w-full py-3 rounded-xl bg-indigo-500 text-white font-extrabold text-xs">🗣️ شادوينغ بتعدّد الأصوات</button>` : ''}
      </div>
    `;
  } else if (activeDialogueTab === 'lines') {
    const lines = d.lines || [];
    const dlgHintMode = getDialogueHintMode();
    const isSeqPlaying = dialogueSeqState.playing && dialogueSeqState.dlgId === d.id;
    const isSeqPaused = dialogueSeqState.paused && dialogueSeqState.dlgId === d.id;
    const isWaitingRoleplay = dialogueSeqState.waitingForRoleplay && dialogueSeqState.dlgId === d.id;
    // Dynamically extract unique speakers in order of appearance (supports optional speaker & gender)
    const speakers = [];
    const speakerMap = {};
    lines.forEach(l => {
      const code = getLineSpeakerKey(l);
      const g = normalizeDialogueGender(l.gender);
      if (speakerMap[code] === undefined) {
        speakerMap[code] = speakers.length;
        speakers.push({ code, name: l.name || code, gender: g });
      } else if (g !== 'unknown' && speakers[speakerMap[code]].gender === 'unknown') {
        speakers[speakerMap[code]].gender = g;
      }
    });

    body = `
      <div id="inlineAudioNoticeSlot"></div>

      <!-- Speaker Legend + Play All / Pause / Stop Controls -->
      <div class="p-3 rounded-xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] flex items-center justify-between gap-2 flex-wrap">
        <div class="flex items-center gap-2 flex-wrap">
          <span class="text-[11px] font-bold text-slate-400">المتحدثون:</span>
          ${speakers.map(sp => {
            const p = SPEAKER_PALETTES[speakerMap[sp.code] % SPEAKER_PALETTES.length];
            const gIcon = sp.gender === 'female' ? '♀' : (sp.gender === 'male' ? '♂' : '');
            return `<span class="inline-flex items-center gap-1.5 text-xs font-bold"><span class="w-2.5 h-2.5 rounded-full ${p.dot}"></span><span class="${p.name}">${escapeHtml(sp.name)}${gIcon ? ` ${gIcon}` : ''}</span></span>`;
          }).join('')}
        </div>
        ${lines.length ? `
          <div class="flex items-center gap-1.5 shrink-0">
            <button type="button" id="btnToggleDialogueSeq" data-dlg-id="${escapeAttr(d.id)}" onclick="toggleDialogueSeqFromBtn(this)" class="px-3 py-1.5 rounded-xl text-xs font-extrabold transition ${isSeqPlaying ? 'bg-amber-500 text-slate-950' : 'bg-teal-500 text-slate-950'}">
              ${isSeqPlaying ? `⏸ إيقاف مؤقت (${Math.max(1, dialogueSeqState.lineIdx + 1)}/${lines.length})` : (isSeqPaused ? `▶ متابعة (${Math.min(lines.length, dialogueSeqState.lineIdx + 1)}/${lines.length})` : '▶ شادوينغ')}
            </button>
            ${(isSeqPlaying || isSeqPaused) ? `<button type="button" onclick="stopDialogueSequence(true)" class="px-2.5 py-1.5 rounded-xl text-xs font-extrabold bg-rose-500 text-white">⏹ إيقاف</button>` : ''}
          </div>
        ` : ''}
      </div>

      <!-- Role-play (تمثيل الدور) Controls + Visibility Toggle + Single Speed Toggle -->
      ${(() => {
        const autoAdvOn = isDialogueAutoAdvanceEnabled();
        const handsFreeOn = isDialogueHandsFreeEnabled();
        const activeFlagsBadge = (autoAdvOn || handsFreeOn)
          ? `<span id="roleplaySettingsBadge" class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-[#1c2840] border border-slate-200 dark:border-[#24324a] text-[10px] font-bold text-slate-500 dark:text-slate-300 shrink-0" title="${escapeAttr([autoAdvOn ? 'انتقال تلقائي مفعّل' : '', handsFreeOn ? 'بدون لمس مفعّل' : ''].filter(Boolean).join(' • '))}">${autoAdvOn ? '<span aria-label="انتقال تلقائي مفعّل">⚡</span>' : ''}${handsFreeOn ? '<span aria-label="بدون لمس مفعّل">🎙️</span>' : ''}</span>`
          : '';
        const speedBtn = `<button type="button" onclick="toggleShadowSpeed()" class="qabas-speed-toggle en-text mr-auto shrink-0 px-2.5 py-1 rounded-lg bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-[11px] font-extrabold ${speechRate < 1 ? 'is-slow' : ''}" title="تبديل سرعة النطق (0.5x / 0.75x / 1x / 1.25x)">${speechRate}x</button>`;
        return `
          <div id="roleplayControlsBar" class="space-y-1.5">
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="inline-flex items-center gap-1 text-[11px] font-bold text-slate-400">🎭 تمثيل الدور:${activeFlagsBadge}</span>
              <button type="button" onclick="shadowingTarget='none'; revealedShadowLines.clear(); render()" class="px-2.5 py-1 rounded-lg text-[11px] font-bold border ${shadowingTarget==='none'?'bg-teal-500 text-slate-950 border-teal-500':'bg-white dark:bg-[#131c2e] border-slate-200 dark:border-[#24324a]'}">إيقاف</button>
              ${speakers.map(sp => {
                const p = SPEAKER_PALETTES[speakerMap[sp.code] % SPEAKER_PALETTES.length];
                const isActive = shadowingTarget === sp.code;
                return `<button type="button" data-speaker="${escapeAttr(sp.code)}" onclick="setShadowTargetFromBtn(this)" class="px-2.5 py-1 rounded-lg text-[11px] font-bold border ${isActive ? p.btnActive : 'bg-white dark:bg-[#131c2e] border-slate-200 dark:border-[#24324a]'}">دور ${escapeHtml(sp.name)}</button>`;
              }).join('')}
              ${shadowingTarget === 'none' ? speedBtn : ''}
            </div>
            ${shadowingTarget !== 'none' ? `
              <div id="roleplayControlsRow2" class="flex items-center justify-between gap-2 flex-nowrap">
                <div class="inline-flex items-center rounded-lg border border-slate-200 dark:border-[#24324a] bg-slate-100 dark:bg-[#0f172a] p-0.5 text-[11px] font-bold shrink-0">
                  <button type="button" onclick="toggleRoleplayHideText(false)" class="px-2.5 py-0.5 rounded-md whitespace-nowrap ${!roleplayHideText ? 'bg-teal-500 text-slate-950' : 'text-slate-600 dark:text-slate-300'}">إظهار نصّي</button>
                  <button type="button" onclick="toggleRoleplayHideText(true)" class="px-2.5 py-0.5 rounded-md whitespace-nowrap ${roleplayHideText ? 'bg-teal-500 text-slate-950' : 'text-slate-600 dark:text-slate-300'}">إخفاء نصّي</button>
                </div>
                ${speedBtn}
              </div>
            ` : ''}
          </div>
        `;
      })()}

      <!-- Chat-App Message Bubbles (Alternating sides in RTL) -->
      <div class="space-y-3 py-1">
        ${lines.map((l, idx) => {
          const code = getLineSpeakerKey(l);
          const sIdx = speakerMap[code] || 0;
          const p = SPEAKER_PALETTES[sIdx % SPEAKER_PALETTES.length];
          const isLeftSide = sIdx % 2 === 1;
          const isRoleLine = shadowingTarget === code;
          const isRoleHidden = isRoleLine && roleplayHideText;
          const isHintMasked = dlgHintMode !== 'full';
          const isRoleUnrevealed = isRoleHidden && !revealedShadowLines.has(idx);
          const isHintRevealed = revealedDialogueHintLines.has(idx);
          const isBlurred = isRoleUnrevealed && dlgHintMode === 'full';
          const effectiveHintMode = (isRoleUnrevealed && isHintMasked)
            ? dlgHintMode
            : (isHintRevealed ? 'full' : dlgHintMode);
          const canToggleReveal = isRoleHidden || isHintMasked;
          const isLineRevealed = (!isRoleHidden || revealedShadowLines.has(idx)) && (!isHintMasked || isHintRevealed);
          const lineEnHtml = isBlurred
            ? escapeHtml(l.en)
            : (effectiveHintMode === 'full'
                ? (typeof renderInteractiveEnglishText === 'function' ? renderInteractiveEnglishText(l.en) : escapeHtml(l.en))
                : (typeof formatTextByHintMode === 'function' ? formatTextByHintMode(l.en, effectiveHintMode) : escapeHtml(l.en)));
          const isActiveLine = (isSeqPlaying || isSeqPaused) && dialogueSeqState.lineIdx === idx;
          const isRoleTurnNow = isWaitingRoleplay && dialogueSeqState.lineIdx === idx;
          const lineCardId = `${d.id}_L${idx}`;
          const roleMicKey = `dlg_${d.id}_${idx}`;
          const isRoleMicListening = speechEvalState.activeKey === roleMicKey && speechEvalState.listening;
          const isRoleRecActive = speechEvalState.activeKey === roleMicKey && speechEvalState.recording;
          const canRecAudio = typeof isRecorderSupported === 'function' && isRecorderSupported();
          const roleEvalRes = speechEvalState.results[roleMicKey] || null;
          const rolePassed = !!(roleEvalRes && typeof roleEvalRes.score === 'number' && roleEvalRes.score >= 80);
          const roleHasAudio = typeof hasLastRecording === 'function' && hasLastRecording(roleMicKey);
          const cached = isCardCached(lineCardId, l.en, settings.dialect);
          const initial = escapeHtml(String(l.name || code).trim().charAt(0).toUpperCase() || code);
          const mainAr = String(l.msa || l.ar || '').trim();
          const iraqiTxt = String(l.iraqi || '').trim();
          const pronArTxt = (settings.showPronAr !== false && l.pronAr) ? String(l.pronAr).trim() : '';

          return `
            <div class="flex items-end gap-2 ${isLeftSide ? 'flex-row-reverse' : 'flex-row'}">
              <div class="w-8 h-8 rounded-full ${p.avatar} text-xs font-extrabold flex items-center justify-center shrink-0 mb-0.5">${initial}</div>
              <div data-dlg-bubble-idx="${idx}" ${isRoleHidden ? `onclick="toggleRevealDialogueLine(${idx}, true, ${isHintMasked ? 'true' : 'false'})"` : ''} class="max-w-[85%] p-3.5 rounded-2xl border ${p.bubble} ${isLeftSide ? 'rounded-tl-sm' : 'rounded-tr-sm'} space-y-1.5 transition ${isRoleHidden ? 'cursor-pointer' : ''} ${isRoleTurnNow ? 'ring-2 ring-amber-400' : (isActiveLine ? 'ring-2 ring-teal-400' : '')}">
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-1.5 min-w-0">
                    <span class="en-text text-[11px] font-extrabold ${p.name} truncate">${escapeHtml(l.name || code)}</span>
                    ${isRoleLine ? `<span class="px-1.5 py-0.5 rounded-md bg-amber-500/20 text-amber-600 dark:text-amber-300 text-[10px] font-extrabold">دورك</span>` : ''}
                    <span data-cache-dot-id="${escapeAttr(lineCardId)}" data-cache-dot-text="${escapeAttr(l.en)}" class="inline-block w-2 h-2 rounded-full shrink-0 ${cached?'bg-teal-400':'bg-slate-400/40 dark:bg-slate-600'}"></span>
                  </div>
                  <div class="flex items-center gap-1 shrink-0">
                    ${canToggleReveal ? `<button type="button" onclick="event.stopPropagation(); toggleRevealDialogueLine(${idx}, ${isRoleHidden ? 'true' : 'false'}, ${isHintMasked ? 'true' : 'false'})" class="qabas-hint-reveal-btn" title="${isLineRevealed ? 'إخفاء السطر مجدداً' : 'كشف السطر مؤقتاً'}">${isLineRevealed ? '🙈 إخفاء' : '👁 كشف'}</button>` : ''}
                    <button type="button" data-dlg-id="${escapeAttr(d.id)}" data-line-idx="${idx}" onclick="event.stopPropagation(); speakDialogueLineFromBtn(this)" class="px-2 py-0.5 rounded-lg bg-white/70 dark:bg-[#0b1220]/70 text-teal-600 dark:text-teal-400 text-xs shrink-0" title="استماع بصوت الشخصية">🔊</button>
                  </div>
                </div>
                <div class="en-text text-sm font-semibold leading-relaxed text-slate-900 dark:text-white ${isBlurred ? 'shadow-blur' : ''}">${lineEnHtml}</div>
                ${mainAr ? `<div class="border-t border-slate-300/40 dark:border-white/10 pt-1.5 text-xs text-slate-700 dark:text-slate-200 ${isBlurred ? 'shadow-blur' : ''}">${escapeHtml(mainAr)}</div>` : ''}
                ${iraqiTxt ? `<div class="text-[11px] text-teal-600 dark:text-teal-400 font-semibold ${isBlurred ? 'shadow-blur' : ''}">العامية: ${escapeHtml(iraqiTxt)}</div>` : ''}
                ${pronArTxt ? `<div class="pron-ar-hint text-[11px] text-slate-400 dark:text-[#94a3b8]/85 ${isBlurred || (isRoleUnrevealed && !isLineRevealed) ? 'shadow-blur' : ''}">النطق: ${escapeHtml(pronArTxt)}</div>` : ''}
                ${isRoleUnrevealed ? `<div class="text-[10px] font-bold text-slate-500 dark:text-slate-400">انقر على الفقاعة لإظهار السطر</div>` : ''}
                ${(isRoleTurnNow && !isRoleMicListening && !isRoleRecActive) || (!isRoleTurnNow && roleEvalRes) ? renderShadowFeedbackStripHtml(roleMicKey, false, { dlgId: d.id, lineIdx: idx }) : ''}
                ${isRoleTurnNow ? (() => {
                  const isAutoAdvancing = !!(roleplayAutoAdvanceMeta && roleplayAutoAdvanceMeta.dlgId === d.id && roleplayAutoAdvanceMeta.lineIdx === idx);
                  const hasMic = canUseShadowMic();
                  if (isRoleMicListening) {
                    return `
                      <div class="pt-1.5">
                        <div class="qabas-action-pill qabas-action-pill--active" role="group" aria-label="التحكم في السطر">
                          <button type="button" onclick="event.stopPropagation(); finishShadowSpeechAttempt()" class="qabas-pill-btn qabas-pill-btn--danger flex-1">⏹ إيقاف وتقييم</button>
                        </div>
                      </div>
                    `;
                  }
                  if (isRoleRecActive) {
                    return `
                      <div class="pt-1.5">
                        <div class="qabas-action-pill qabas-action-pill--active" role="group" aria-label="التحكم في السطر">
                          <button type="button" onclick="event.stopPropagation(); stopShadowSpeechAttempt(true)" class="qabas-pill-btn qabas-pill-btn--danger flex-1">⏹ حفظ التسجيل</button>
                        </div>
                      </div>
                    `;
                  }
                  const listenSeg = `<button type="button" data-dlg-id="${escapeAttr(d.id)}" data-line-idx="${idx}" onclick="event.stopPropagation(); speakDialogueLineFromBtn(this)" class="qabas-pill-btn qabas-pill-btn--ghost">🔊 استمع</button>`;
                  const micSeg = hasMic
                    ? (rolePassed
                        ? `<button type="button" data-dlg-id="${escapeAttr(d.id)}" data-line-idx="${idx}" onclick="event.stopPropagation(); toggleDialogueRoleMicFromBtn(this)" class="qabas-pill-btn qabas-pill-btn--ghost">🔁 أعد</button>`
                        : (roleEvalRes
                            ? `<button type="button" data-dlg-id="${escapeAttr(d.id)}" data-line-idx="${idx}" onclick="event.stopPropagation(); toggleDialogueRoleMicFromBtn(this)" class="qabas-pill-btn qabas-pill-btn--retry flex-1">🔁 أعد</button>`
                            : `<button type="button" data-dlg-id="${escapeAttr(d.id)}" data-line-idx="${idx}" onclick="event.stopPropagation(); toggleDialogueRoleMicFromBtn(this)" class="qabas-pill-btn qabas-pill-btn--primary flex-1">🎤 تحدّث</button>`))
                    : '';
                  const nextLabel = isAutoAdvancing ? 'التالي ←' : 'التالي ←';
                  const nextSeg = `<button type="button" onclick="event.stopPropagation(); resumeDialogueSequence()" class="qabas-pill-btn ${rolePassed || !hasMic ? 'qabas-pill-btn--next flex-1' : 'qabas-pill-btn--ghost'}">${nextLabel}</button>`;
                  return `
                    <div class="pt-1.5 space-y-1">
                      <div class="qabas-action-pill" role="group" aria-label="التحكم في السطر">
                        ${listenSeg}
                        ${micSeg}
                        ${nextSeg}
                      </div>
                      ${isAutoAdvancing ? `<div class="text-[10px] font-extrabold text-emerald-600 dark:text-emerald-400 text-center">⚡ انتقال تلقائي للسطر التالي...</div>` : ''}
                    </div>
                  `;
                })() : ''}
              </div>
            </div>
          `;
        }).join('')}
      </div>
      ${renderRoleplaySummaryCard(d)}
      ${d.note ? `<div class="p-3 rounded-xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-xs text-slate-500 dark:text-[#94a3b8]">💡 ${escapeHtml(d.note)}</div>` : ''}
    `;
  } else if (activeDialogueTab === 'words') {
    const nw = d.newWords || [];
    body = `<div class="space-y-2.5">${nw.map((w, idx) => `
      <div class="p-3.5 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] flex items-center justify-between gap-2">
        <div>
          <div class="en-text font-extrabold text-sm">${escapeHtml(w.en)} <span class="text-[10px] text-indigo-400">${escapeHtml(w.pos || '')}</span></div>
          <div class="text-xs font-bold text-slate-700 dark:text-slate-200">${escapeHtml(w.msa)}</div>
          ${w.iraqi ? `<div class="text-[11px] text-teal-500">${escapeHtml(w.iraqi)}</div>` : ''}
        </div>
        <button type="button" data-dlg-id="${escapeAttr(d.id)}" data-word-idx="${idx}" onclick="addDlgWordFromBtn(this)" class="px-3 py-1.5 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 text-xs font-extrabold shrink-0">+ أضف</button>
      </div>
    `).join('') || `<div class="p-4 text-center text-xs text-slate-400">لا توجد كلمات إضافية.</div>`}</div>`;
  } else if (activeDialogueTab === 'phrases') {
    body = `<div class="space-y-2.5">${(d.phrases || []).map(ph => `
      <div class="p-3.5 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-1">
        <div class="en-text font-extrabold text-sm">${escapeHtml(ph.en)}</div>
        <div class="text-xs text-slate-600 dark:text-slate-300">${escapeHtml(ph.msa)}</div>
      </div>
    `).join('') || `<div class="p-4 text-center text-xs text-slate-400">لا توجد عبارات إضافية.</div>`}</div>`;
  } else if (activeDialogueTab === 'focus') {
    body = `<div class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-sm leading-relaxed font-semibold">${escapeHtml(d.languageFocus || 'لا توجد ملاحظة تركيز لغوي.')}</div>`;
  }

  return `
    <div class="space-y-3.5 animate-fade">
      <div class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a]">
        <div class="en-text font-extrabold text-lg">${escapeHtml(d.title)}</div>
        <div class="text-xs text-slate-500 dark:text-[#94a3b8] font-bold">${escapeHtml(d.arabicTitle || '')}</div>
      </div>
      <div class="flex flex-wrap gap-1.5 pb-1">
        ${tabs.map(([k, lbl]) => `<button onclick="if('${k}'!=='lines'){ stopDialogueSequence(false); if(typeof clearLastRecording==='function') clearLastRecording(); } activeDialogueTab='${k}'; render()" class="shrink-0 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl text-xs font-extrabold border ${activeDialogueTab===k?'bg-teal-500 text-slate-950 border-teal-500':'bg-white dark:bg-[#131c2e] border-slate-200 dark:border-[#24324a]'}">${lbl}</button>`).join('')}
      </div>
      ${body}
    </div>
  `;
}

function addDialogueWordToVocab(dlgId, wordIdx) {
  const d = (items.dialogues || []).find(x => x.id === dlgId);
  const w = d?.newWords?.[wordIdx];
  if (!w) return;
  if ((items.words || []).some(x => normalizeEnKey(x.en) === normalizeEnKey(w.en))) {
    showToast('الكلمة موجودة بالفعل في قسم الكلمات'); return;
  }
  const nowTs = Date.now();
  items.words.unshift({
    id: 'w_' + nowTs,
    en: w.en, pos: w.pos || '', msa: w.msa, iraqi: w.iraqi || '',
    topic: d.topic || 'محادثات', note: `من محادثة: ${d.title}`, favorite: false, status: 'new', inReview: false, updatedAt: nowTs
  });
  persistItems();
  showToast('تمت إضافة الكلمة إلى قسم الكلمات ✓');
}


/*************************************************************************
 * 14. PHONE-STYLE SETTINGS, READ-ONLY STATS, OFFLINE STORAGE & MODALS
 *************************************************************************/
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

let drawerNewCardsBusy = false;
let dialectAudioDownloading = false;
let dialectAudioMissingCount = 0;
const PACK_LEVEL_META_LS_KEY = 'qabas_pack_level_meta_v1';
let packLevelMetaCache = safeJsonGet(PACK_LEVEL_META_LS_KEY, {});
if (!packLevelMetaCache || typeof packLevelMetaCache !== 'object' || Array.isArray(packLevelMetaCache)) {
  packLevelMetaCache = {};
}
let packLevelMetaFetching = new Set();

function persistPackLevelMetaCache() {
  safeJsonSet(PACK_LEVEL_META_LS_KEY, packLevelMetaCache);
}

function computeLevelCountsFromPackJson(packJson) {
  const counts = { A1: 0, A2: 0, B1: 0, B2: 0, C1: 0, unlabeled: 0, total: 0 };
  const root = (packJson && typeof packJson === 'object' && packJson.items && typeof packJson.items === 'object')
    ? packJson.items
    : packJson;
  const secs = (typeof PUBLIC_ARCHIVE_SECTIONS !== 'undefined' && Array.isArray(PUBLIC_ARCHIVE_SECTIONS))
    ? PUBLIC_ARCHIVE_SECTIONS
    : ['sentences', 'words', 'tenses', 'dialogues'];
  secs.forEach(s => {
    const arr = Array.isArray(root?.[s]) ? root[s] : [];
    arr.forEach(it => {
      if (!it || typeof it !== 'object') return;
      counts.total += 1;
      const lv = typeof getCardCefrLevel === 'function' ? getCardCefrLevel(it) : '';
      if (lv && Object.prototype.hasOwnProperty.call(counts, lv)) counts[lv] += 1;
      else counts.unlabeled += 1;
    });
  });
  return counts;
}

function prefetchPendingPackLevelCounts(packs) {
  if (!navigator.onLine || !Array.isArray(packs)) return;
  packs.forEach(p => {
    if (!p || !p.id || !p.url) return;
    const st = getPackInstallState(p);
    if (st.code === 'up_to_date') return;
    const cached = packLevelMetaCache[p.id];
    if (cached && cached.version === p.version && cached.counts) return;
    if (packLevelMetaFetching.has(p.id)) return;
    const safeUrl = sanitizePackFetchUrl(p.url);
    if (!safeUrl) return;
    packLevelMetaFetching.add(p.id);
    fetch(`${safeUrl}${safeUrl.includes('?') ? '&' : '?'}t=${Date.now()}`, { cache: 'no-store' })
      .then(r => (r.ok ? r.json() : null))
      .then(json => {
        if (!json || typeof json !== 'object') return;
        packLevelMetaCache[p.id] = {
          version: p.version || '1.0.0',
          counts: computeLevelCountsFromPackJson(json)
        };
        persistPackLevelMetaCache();
        updateDrawerNewCardsBadge();
      })
      .catch(() => {})
      .finally(() => {
        packLevelMetaFetching.delete(p.id);
      });
  });
}

function countMatchedInLevelCounts(counts, activeLevels) {
  if (!counts || typeof counts !== 'object') return null;
  if (!Array.isArray(activeLevels) || !activeLevels.length) return Number(counts.total) || 0;
  let sum = Number(counts.unlabeled) || 0;
  activeLevels.forEach(lv => {
    sum += Number(counts[lv]) || 0;
  });
  return sum;
}

function getPendingNewCardsInfo() {
  const splitPacks = Array.isArray(updatesState?.catalog?.splitPacks) ? updatesState.catalog.splitPacks : [];
  const packs = Array.isArray(updatesState?.catalog?.packs) ? updatesState.catalog.packs : [];
  const secs = (typeof PUBLIC_ARCHIVE_SECTIONS !== 'undefined' && Array.isArray(PUBLIC_ARCHIVE_SECTIONS))
    ? PUBLIC_ARCHIVE_SECTIONS
    : ['sentences', 'words', 'tenses', 'dialogues'];
  const activeLevels = typeof getActiveCefrLevels === 'function' ? getActiveCefrLevels() : [];
  const cefrActive = activeLevels.length > 0;

  if (splitPacks.length > 0) {
    let pendingPacks = 0;
    let pendingItemsAll = 0;
    let pendingItemsMatched = 0;

    splitPacks.forEach(sp => {
      if (!sp || !sp.id) return;
      const st = getPackInstallState(sp);
      if (st.code === 'up_to_date') return;
      const remoteCount = Math.max(0, Number(sp.itemCount) || 0);
      let diffAll = remoteCount;
      if (st.code === 'update_available') {
        const entry = installedPacks && installedPacks[sp.id];
        const prevCount = (entry && typeof entry === 'object') ? Math.max(0, Number(entry.itemCount) || 0) : 0;
        diffAll = Math.max(0, remoteCount - prevCount);
      }
      pendingPacks += 1;
      pendingItemsAll += diffAll;
      const spLevel = String(sp.level || '').trim().toUpperCase();
      if (!cefrActive || !spLevel || activeLevels.includes(spLevel)) {
        pendingItemsMatched += diffAll;
      }
    });

    return {
      totalPacks: splitPacks.length,
      pendingPacks,
      pendingItems: cefrActive ? pendingItemsMatched : pendingItemsAll,
      pendingItemsAll,
      hasLevelBreakdown: true,
      hasUpdate: pendingPacks > 0,
      usingSplitPacks: true
    };
  }

  const localTotal = secs.reduce((acc, s) => acc + ((items?.[s] || []).length), 0);
  const localMatched = cefrActive
    ? secs.reduce((acc, s) => acc + ((items?.[s] || []).filter(itemMatchesCefrFilter).length), 0)
    : localTotal;
  let pendingPacks = 0;
  let pendingItemsAll = 0;
  let pendingItemsMatched = 0;
  let hasLevelBreakdown = false;

  packs.forEach(p => {
    const st = getPackInstallState(p);
    if (st.code === 'up_to_date') return;
    const remoteCount = Math.max(0, Number(p.itemCount) || 0);
    const cached = packLevelMetaCache[p.id];
    const levelCounts = (cached && cached.version === p.version && cached.counts) ? cached.counts : null;
    const remoteMatched = (cefrActive && levelCounts) ? countMatchedInLevelCounts(levelCounts, activeLevels) : null;
    if (remoteMatched !== null) hasLevelBreakdown = true;

    if (st.code === 'update_available') {
      const entry = installedPacks && installedPacks[p.id];
      const prevCount = (entry && typeof entry === 'object') ? Math.max(0, Number(entry.itemCount) || 0) : 0;
      const baseline = Math.max(prevCount, p.id === 'public-pack' ? localTotal : 0);
      const diffAll = Math.max(0, remoteCount - baseline);
      pendingPacks += 1;
      pendingItemsAll += diffAll;
      if (remoteMatched !== null) {
        const baselineMatched = p.id === 'public-pack' ? localMatched : 0;
        pendingItemsMatched += Math.max(0, Math.min(diffAll, remoteMatched - baselineMatched));
      } else {
        pendingItemsMatched += diffAll;
      }
      return;
    }
    if (p.id === 'public-pack' && remoteCount > 0 && localTotal >= remoteCount) {
      return;
    }
    const diffAll = (p.id === 'public-pack' && localTotal > 0)
      ? Math.max(0, remoteCount - localTotal)
      : remoteCount;
    pendingPacks += 1;
    pendingItemsAll += diffAll;
    if (remoteMatched !== null) {
      pendingItemsMatched += (p.id === 'public-pack' && localMatched > 0)
        ? Math.max(0, remoteMatched - localMatched)
        : remoteMatched;
    } else {
      pendingItemsMatched += diffAll;
    }
  });
  return {
    totalPacks: packs.length,
    pendingPacks,
    pendingItems: cefrActive ? pendingItemsMatched : pendingItemsAll,
    pendingItemsAll,
    hasLevelBreakdown,
    hasUpdate: pendingPacks > 0,
    usingSplitPacks: false
  };
}

async function refreshDialectAudioMissingStatus(reloadIdb = true) {
  if (typeof checkMissingAudioForAccent === 'function') {
    const res = await checkMissingAudioForAccent(settings.dialect, reloadIdb);
    dialectAudioMissingCount = Math.max(0, Number(res?.missing) || 0);
  } else {
    dialectAudioMissingCount = 0;
  }
  updateDrawerNewCardsBadge();
  return dialectAudioMissingCount;
}

async function setAppDialect(accent) {
  const clean = (accent === 'en-GB' || accent === 'en-US') ? accent : 'en-GB';
  settings.dialect = clean;
  persistSettings();
  updateCacheDotsOnly();
  render();
  await refreshDialectAudioMissingStatus(true);
}

function updateDrawerNewCardsBadge() {
  const btn = document.getElementById('drawerNewCardsBtn');
  const icon = document.getElementById('drawerNewCardsIcon');
  const badge = document.getElementById('drawerNewCardsBadge');
  const dialectBtn = document.getElementById('drawerDownloadDialectBtn');
  const filterMeta = document.getElementById('drawerNewCardsFilterMeta');

  if (dialectBtn) {
    const showDialectBtn = dialectAudioDownloading || dialectAudioMissingCount > 0;
    dialectBtn.classList.toggle('hidden', !showDialectBtn);
    dialectBtn.disabled = dialectAudioDownloading || drawerNewCardsBusy;
    dialectBtn.classList.toggle('opacity-70', dialectAudioDownloading);
    dialectBtn.textContent = dialectAudioDownloading ? '⏳ جارٍ...' : '⬇️ تنزيل اللهجة';
  }

  if (!btn || !icon || !badge) return;

  btn.disabled = drawerNewCardsBusy;
  btn.classList.toggle('opacity-70', drawerNewCardsBusy);
  if (drawerNewCardsBusy) {
    icon.innerHTML = '<span class="qabas-spinner text-teal-500" aria-hidden="true"></span>';
    badge.textContent = 'جارٍ الفحص...';
    badge.className = 'px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 bg-teal-500/15 text-teal-600 dark:text-teal-400';
    return;
  }

  icon.textContent = '✨';
  const info = getPendingNewCardsInfo();
  const cefrActive = typeof isCefrFilterActive === 'function' && isCefrFilterActive();
  if (!info.usingSplitPacks && info.hasUpdate && cefrActive && !info.hasLevelBreakdown && Array.isArray(updatesState?.catalog?.packs)) {
    prefetchPendingPackLevelCounts(updatesState.catalog.packs);
  }
  if (info.hasUpdate) {
    badge.textContent = info.pendingItems > 0 ? `+${info.pendingItems}` : (cefrActive ? '0' : 'جديد');
    badge.className = 'px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 bg-teal-500 text-slate-950';
  } else if (info.totalPacks > 0 && updatesState.lastCheckedAt) {
    badge.textContent = 'محدّث';
    badge.className = 'px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400';
  } else {
    badge.textContent = '';
    badge.className = 'hidden px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0';
  }

  if (filterMeta) {
    if (cefrActive) {
      const label = typeof getCefrFilterLabel === 'function' ? getCefrFilterLabel() : '';
      let matchedCnt = 0;
      let totalCnt = 0;
      if (info.hasUpdate && info.pendingItemsAll > 0) {
        matchedCnt = info.pendingItems;
        totalCnt = info.pendingItemsAll;
      } else {
        ['sentences', 'words', 'tenses'].forEach(k => {
          (items[k] || []).forEach(it => {
            if (!isCardNew(it)) return;
            totalCnt += 1;
            if (itemMatchesCefrFilter(it)) matchedCnt += 1;
          });
        });
      }
      filterMeta.innerHTML = `<span class="truncate">المستوى: <span class="en-text font-extrabold text-teal-600 dark:text-teal-400">${escapeHtml(label)}</span> <span class="en-text">(${matchedCnt} / ${totalCnt})</span></span><button type="button" id="btnDrawerCefrShowAll" onclick="clearCefrLevelFilter()" class="text-teal-600 dark:text-teal-400 font-extrabold hover:underline shrink-0">إظهار الكل</button>`;
      filterMeta.classList.remove('hidden');
    } else {
      filterMeta.innerHTML = '';
      filterMeta.classList.add('hidden');
    }
  }
}

async function downloadCurrentDialectAudio() {
  if (dialectAudioDownloading || drawerNewCardsBusy) return;
  if (!navigator.onLine) {
    showToast('لا يوجد اتصال لتنزيل صوتيات اللهجة');
    return;
  }
  const activeAccent = (settings.dialect === 'en-GB' || settings.dialect === 'en-US') ? settings.dialect : 'en-GB';
  dialectAudioDownloading = true;
  updateDrawerNewCardsBadge();

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const manifestUrl = `./packs/manifest.json?t=${Date.now()}`;
    const res = await fetch(manifestUrl, { cache: 'no-store', signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    clearTimeout(timer);

    const audioPacks = (typeof sanitizeAudioPacksMeta === 'function')
      ? sanitizeAudioPacksMeta(data?.audioPacks, data?.audioPack)
      : null;

    if (!audioPacks || !audioPacks[activeAccent] || !(audioPacks[activeAccent].count > 0)) {
      showToast(`لا توجد حزمة صوتية جاهزة للهجة (${activeAccent}) حالياً`, 3600);
      return;
    }

    const audioRes = await syncMissingAudioFromPack(audioPacks, { accent: activeAccent });
    await refreshDialectAudioMissingStatus(true);
    if (audioRes?.added > 0) {
      showToast(`تم تنزيل ${audioRes.added} ملف صوتي (${activeAccent}) ✓`, 3600);
      if (currentView === 'settings') render();
    } else if (audioRes?.available === 0) {
      showToast(`لا توجد ملفات صوتية جاهزة للهجة (${activeAccent}) حالياً`, 3400);
    } else if (audioRes?.failed > 0) {
      showToast(`تعذّر تنزيل ${audioRes.failed} ملف صوتي (${activeAccent})`, 3600);
    } else {
      showToast(`صوتيات اللهجة (${activeAccent}) مكتملة بالفعل ✓`);
    }
  } catch {
    showToast('تعذّر تنزيل صوتيات اللهجة — تحقق من الاتصال');
  } finally {
    clearTimeout(timer);
    dialectAudioDownloading = false;
    updateDrawerNewCardsBadge();
  }
}

async function fetchNewCardsFromDrawer() {
  if (drawerNewCardsBusy) return;
  if (!navigator.onLine) {
    showToast('لا يوجد اتصال للفحص');
    return;
  }

  drawerNewCardsBusy = true;
  updateDrawerNewCardsBadge();

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const manifestUrl = `./packs/manifest.json?t=${Date.now()}`;
    const res = await fetch(manifestUrl, { cache: 'no-store', signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('invalid_manifest');

    const audioPacks = (typeof sanitizeAudioPacksMeta === 'function')
      ? sanitizeAudioPacksMeta(data.audioPacks, data.audioPack)
      : null;
    const catalog = {
      appVersion: String(data.appVersion || '').trim(),
      updatedAt: String(data.updatedAt || '').trim(),
      releaseNotes: Array.isArray(data.releaseNotes)
        ? data.releaseNotes.map(n => String(n ?? '').trim()).filter(Boolean)
        : [],
      packs: Array.isArray(data.packs)
        ? data.packs
            .filter(p => p && p.id && p.title && p.url)
            .map(p => ({
              id: sanitizeId(p.id, 'pack'),
              title: String(p.title).trim(),
              description: String(p.description || '').trim(),
              version: String(p.version || '1.0.0').trim(),
              itemCount: Math.max(0, parseInt(p.itemCount, 10) || 0),
              url: String(p.url).trim()
            }))
        : [],
      audioPacks,
      audioPack: (audioPacks && audioPacks[settings.dialect]) || ((typeof sanitizeAudioPackMeta === 'function') ? sanitizeAudioPackMeta(data.audioPack) : null)
    };
    updatesState.catalog = catalog;
    try { localStorage.setItem(LS_KEYS.packsCatalogCache, JSON.stringify(catalog)); } catch {}
    updatesState.lastCheckedAt = new Date().toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' });

    const pending = catalog.packs.filter(p => getPackInstallState(p).code !== 'up_to_date');
    let totalAdded = 0;
    let totalUpdated = 0;
    let installedAny = false;
    let failedAny = false;

    for (const pack of pending) {
      const safeUrl = sanitizePackFetchUrl(pack.url);
      if (!safeUrl) { failedAny = true; continue; }
      try {
        const bustUrl = `${safeUrl}${safeUrl.includes('?') ? '&' : '?'}t=${Date.now()}`;
        const pRes = await fetch(bustUrl, { cache: 'no-store', signal: ctrl.signal });
        if (!pRes.ok) throw new Error(`HTTP ${pRes.status}`);
        const packJson = await pRes.json();
        const mergeRes = mergeContentPackPayload(packJson, `${pack.title} (v${pack.version})`, { silentToast: true });
        if (!mergeRes || !mergeRes.ok) throw new Error('merge_failed');
        totalAdded += Number(mergeRes.added) || 0;
        totalUpdated += Number(mergeRes.updated) || 0;
        installedPacks[pack.id] = {
          version: pack.version,
          title: pack.title,
          itemCount: Math.max(0, Number(pack.itemCount) || 0),
          installedAt: new Date().toISOString()
        };
        installedAny = true;
      } catch {
        failedAny = true;
      }
    }

    if (installedAny) persistInstalledPacks();
    clearTimeout(timer);

    // Sync only missing MP3 files for the currently selected dialect without deleting the other dialect
    let audioAdded = 0;
    let audioFailed = 0;
    const activeAccent = (settings.dialect === 'en-GB' || settings.dialect === 'en-US') ? settings.dialect : 'en-GB';
    if ((catalog.audioPacks || catalog.audioPack) && typeof syncMissingAudioFromPack === 'function') {
      const audioRes = await syncMissingAudioFromPack(catalog.audioPacks || catalog.audioPack, { accent: activeAccent });
      if (audioRes) {
        audioAdded = Number(audioRes.added) || 0;
        audioFailed = Number(audioRes.failed) || 0;
      }
    }
    await refreshDialectAudioMissingStatus(true);

    if (totalAdded > 0 && audioAdded > 0) {
      showToast(`أُضيفت ${totalAdded} بطاقة و${audioAdded} صوت ✓`, 3800);
      render();
    } else if (totalAdded > 0) {
      showToast(`أُضيفت ${totalAdded} بطاقة جديدة ✓`, 3400);
      render();
    } else if (totalUpdated > 0 && audioAdded > 0) {
      showToast(`تم تحديث ${totalUpdated} بطاقة وأُضيف ${audioAdded} صوت ✓`, 3600);
      render();
    } else if (totalUpdated > 0) {
      showToast(`تم تحديث ${totalUpdated} بطاقة ✓`, 3200);
      render();
    } else if (audioAdded > 0) {
      showToast(`أُضيف ${audioAdded} صوت جديد ✓`, 3400);
    } else if (failedAny && !installedAny && !audioAdded) {
      showToast('لا يوجد اتصال للفحص');
    } else if (audioFailed > 0) {
      showToast(`تعذّر تنزيل ${audioFailed} ملف صوتي — سيعمل صوت الجهاز مؤقتاً`, 3800);
    } else {
      showToast('لديك أحدث البطاقات والصوتيات بالفعل ✓');
    }
  } catch {
    showToast('لا يوجد اتصال للفحص');
  } finally {
    clearTimeout(timer);
    drawerNewCardsBusy = false;
    updateDrawerNewCardsBadge();
  }
}

function openUpdatesFromDrawer() {
  openNewCardsView();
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

function normalizeVerStr(v) {
  return String(v ?? '').trim().replace(/^[vV]/, '');
}

function compareVersions(vA, vB) {
  const a = normalizeVerStr(vA);
  const b = normalizeVerStr(vB);
  if (!a && !b) return 0;
  if (a === b) return 0;
  const pa = a.split('.').map(x => parseInt(x, 10));
  const pb = b.split('.').map(x => parseInt(x, 10));
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const na = Number.isFinite(pa[i]) ? pa[i] : 0;
    const nb = Number.isFinite(pb[i]) ? pb[i] : 0;
    if (na > nb) return 1;
    if (na < nb) return -1;
  }
  return a > b ? 1 : (a < b ? -1 : 0);
}

function getInstalledPackVersion(packId) {
  const entry = installedPacks && installedPacks[packId];
  if (!entry) return '';
  if (typeof entry === 'string') return entry.trim();
  if (typeof entry === 'object' && entry.version) return String(entry.version).trim();
  return '';
}

function getPackInstallState(pack) {
  const instVer = getInstalledPackVersion(pack.id);
  const remoteVer = String(pack.version || '1.0.0').trim();
  if (!instVer) return { code: 'not_installed', label: 'جديدة', installedVer: '', remoteVer };
  if (compareVersions(remoteVer, instVer) > 0) {
    return { code: 'update_available', label: 'تحديث متاح', installedVer: instVer, remoteVer };
  }
  return { code: 'up_to_date', label: 'منزّلة', installedVer: instVer, remoteVer };
}

function sanitizePackFetchUrl(rawUrl) {
  const u = String(rawUrl ?? '').trim();
  if (!u || u.includes('..') || u.includes('\\')) return '';
  try {
    const resolved = new URL(u, window.location.href);
    if (resolved.origin !== window.location.origin) return '';
    if (!resolved.pathname.toLowerCase().endsWith('.json')) return '';
    return resolved.href;
  } catch {
    return '';
  }
}

function sanitizeAudioBaseUrl(rawUrl) {
  const u = String(rawUrl ?? '').trim();
  if (!u) return '';
  if (u.includes('..') || u.includes('\\')) return '';
  try {
    const resolved = new URL(u);
    if (resolved.protocol !== 'https:' && resolved.protocol !== 'http:') return '';
    return resolved.href.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

function parseManifestCatalog(data) {
  const allowedSecs = new Set(['sentences', 'words', 'tenses', 'dialogues']);
  const allowedLvls = new Set(['A1', 'A2', 'B1', 'B2', 'C1']);
  const audioPacks = (typeof sanitizeAudioPacksMeta === 'function')
    ? sanitizeAudioPacksMeta(data.audioPacks, data.audioPack)
    : null;
  const splitPacks = Array.isArray(data.splitPacks)
    ? data.splitPacks
        .filter(sp => sp && sp.id && sp.file && allowedSecs.has(String(sp.section || '').trim()) && allowedLvls.has(String(sp.level || '').trim().toUpperCase()))
        .map(sp => ({
          id: sanitizeId(sp.id, 'split'),
          section: String(sp.section).trim(),
          level: String(sp.level).trim().toUpperCase(),
          file: String(sp.file).trim(),
          itemCount: Math.max(0, parseInt(sp.itemCount, 10) || 0),
          sizeBytes: Math.max(0, parseInt(sp.sizeBytes, 10) || 0),
          version: String(sp.version || '1.0.0').trim()
        }))
    : [];

  return {
    schemaVersion: Math.max(1, parseInt(data.schemaVersion, 10) || 1),
    audioBaseUrl: sanitizeAudioBaseUrl(data.audioBaseUrl || ''),
    appVersion: String(data.appVersion || '').trim(),
    updatedAt: String(data.updatedAt || '').trim(),
    releaseNotes: Array.isArray(data.releaseNotes)
      ? data.releaseNotes.map(n => String(n ?? '').trim()).filter(Boolean)
      : [],
    splitPacks,
    packs: Array.isArray(data.packs)
      ? data.packs
          .filter(p => p && p.id && p.title && p.url)
          .map(p => ({
            id: sanitizeId(p.id, 'pack'),
            title: String(p.title).trim(),
            description: String(p.description || '').trim(),
            version: String(p.version || '1.0.0').trim(),
            itemCount: Math.max(0, parseInt(p.itemCount, 10) || 0),
            url: String(p.url).trim()
          }))
      : [],
    audioPacks,
    audioPack: (audioPacks && audioPacks[settings.dialect]) || ((typeof sanitizeAudioPackMeta === 'function') ? sanitizeAudioPackMeta(data.audioPack) : null)
  };
}

function updateAboutUpdateControlsDom() {
  const cat = (updatesState.catalog && typeof updatesState.catalog === 'object') ? updatesState.catalog : null;
  const hasRemoteNewer = !!(cat?.appVersion && compareVersions(cat.appVersion, APP_VERSION) > 0);
  const hasWaitingSw = !!(swWaitingWorker || (swRegistrationRef && swRegistrationRef.waiting));
  const hasUpdate = hasWaitingSw || hasRemoteNewer;

  const statusLine = document.getElementById('appUpdateStatusLine');
  if (statusLine) {
    statusLine.textContent = updatesState.statusText
      || (hasUpdate
        ? '✨ يتوفر تحديث جديد للتطبيق — اضغط «تحديث» للتثبيت.'
        : (updatesState.lastCheckedAt ? `✓ لديك أحدث إصدار (آخر فحص: ${updatesState.lastCheckedAt})` : 'اضغط «فحص» للتحقق من وجود إصدار أحدث.'));
    statusLine.className = `min-h-[1.25rem] text-[11px] font-bold leading-relaxed ${
      updatesState.errorNotice ? 'text-rose-500'
      : updatesState.offlineNotice ? 'text-amber-600 dark:text-amber-400'
      : hasUpdate ? 'text-teal-600 dark:text-teal-400'
      : 'text-slate-500 dark:text-[#94a3b8]'
    }`;
  }

  const applyBtn = document.getElementById('btnApplyAppUpdate');
  if (applyBtn) {
    applyBtn.disabled = !hasUpdate;
    applyBtn.className = hasUpdate
      ? 'py-3 px-3 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold active:scale-[0.99] transition'
      : 'py-3 px-3 rounded-xl bg-slate-200 dark:bg-[#1c2840] text-slate-500 dark:text-slate-400 text-xs font-extrabold opacity-50 cursor-not-allowed transition';
  }

  const badge = document.getElementById('appVersionStatusBadge');
  if (badge) {
    badge.textContent = hasUpdate ? '● يتوفر تحديث' : '● محدّث';
    badge.className = `px-2.5 py-1 rounded-full text-[11px] font-extrabold ${hasUpdate ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30' : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'}`;
  }
}

async function checkUpdatesAndPacks(silentAuto = false) {
  if (updatesState.checking) return;
  updatesState.checking = true;
  updatesState.offlineNotice = '';
  updatesState.errorNotice = '';
  updatesState.statusText = '⏳ جارٍ فحص التحديثات...';
  updateAboutUpdateControlsDom();
  if (currentView === 'newCards') render();

  try {
    if (swRegistrationRef && typeof swRegistrationRef.update === 'function') {
      swRegistrationRef.update().catch(() => {});
    }
  } catch {}

  if (!navigator.onLine) {
    updatesState.checking = false;
    updatesState.offlineNotice = 'أنت تعمل حالياً بدون إنترنت — تعذّر فحص التحديثات الآن.';
    updatesState.statusText = '📡 أنت بدون إنترنت — تعذّر الفحص حالياً.';
    if (!silentAuto) showToast('أنت في وضع عدم الاتصال (أوفلاين)');
    updateAboutUpdateControlsDom();
    if (currentView === 'newCards') render();
    return;
  }

  try {
    const manifestUrl = `./packs/manifest.json?t=${Date.now()}`;
    const res = await fetchWithTimeout(manifestUrl, { cache: 'no-store' }, 8000);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('invalid_manifest');

    const catalog = parseManifestCatalog(data);
    updatesState.catalog = catalog;
    try { localStorage.setItem(LS_KEYS.packsCatalogCache, JSON.stringify(catalog)); } catch {}
    updatesState.lastCheckedAt = new Date().toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' });
    if (!catalog.splitPacks.length) {
      prefetchPendingPackLevelCounts(catalog.packs);
    }

    const hasNewerApp = !!(swWaitingWorker || (swRegistrationRef && swRegistrationRef.waiting) || (catalog.appVersion && compareVersions(catalog.appVersion, APP_VERSION) > 0));
    updatesState.statusText = hasNewerApp
      ? `✨ يتوفر تحديث جديد (${catalog.appVersion ? 'v' + normalizeVerStr(catalog.appVersion) : 'جديد'}) — اضغط «تحديث» للتثبيت.`
      : `✓ لديك أحدث إصدار بالفعل (آخر فحص: ${updatesState.lastCheckedAt})`;
    if (!silentAuto) {
      showToast(hasNewerApp ? 'يتوفر تحديث جديد للتطبيق! اضغط «تحديث» ✨' : 'تم تحديث الفهرس ✓');
    }
  } catch {
    updatesState.offlineNotice = 'تعذّر الوصول إلى فهرس التحديثات حالياً — تحقق من الاتصال بالإنترنت.';
    updatesState.statusText = '⚠️ تعذّر الوصول إلى الخادم للفحص حالياً.';
    if (!silentAuto) showToast('تعذّر الاتصال بفهرس التحديثات — التطبيق يعمل محلياً');
  } finally {
    updatesState.checking = false;
    updateDrawerNewCardsBadge();
    updateAboutUpdateControlsDom();
    if (currentView === 'newCards') render();
  }
}

let newCardsSectionFilter = 'all';
let downloadingSplitAudioPackId = '';
let bulkSplitDownloadState = {
  active: false,
  current: 0,
  total: 0,
  succeeded: 0,
  failed: 0,
  currentTitle: ''
};

function openNewCardsView() {
  if (typeof closeDrawer === 'function') closeDrawer();
  openedSubPageFromDrawer = false;
  returnToSettings = false;
  navigate('newCards');
  const hasSplit = Array.isArray(updatesState?.catalog?.splitPacks) && updatesState.catalog.splitPacks.length > 0;
  if (!updatesState.checking && (!hasSplit || !updatesState.lastCheckedAt) && navigator.onLine) {
    checkUpdatesAndPacks(true);
  }
}

function setNewCardsSectionFilter(sec) {
  if (bulkSplitDownloadState.active) return;
  const valid = ['all', 'sentences', 'words', 'tenses', 'dialogues'];
  newCardsSectionFilter = valid.includes(sec) ? sec : 'all';
  if (currentView === 'newCards') render();
}

function getSplitPackDisplayTitle(pack) {
  const secLabel = SECTION_META?.[pack.section]?.label || pack.section;
  return `${secLabel} — ${pack.level}`;
}

function formatPackSizeKb(bytes) {
  const b = Math.max(0, Number(bytes) || 0);
  if (!b) return '0 KB';
  const kb = b / 1024;
  return kb >= 100 ? `${Math.round(kb)} KB` : `${kb.toFixed(1)} KB`;
}

function getVisibleSplitPacks() {
  const splitPacks = Array.isArray(updatesState.catalog?.splitPacks) ? updatesState.catalog.splitPacks : [];
  const activeLevels = typeof getActiveCefrLevels === 'function' ? getActiveCefrLevels() : [];
  const cefrActive = activeLevels.length > 0;
  const sectionOrder = ['sentences', 'words', 'tenses', 'dialogues'];
  const levelOrder = ['A1', 'A2', 'B1', 'B2', 'C1'];

  return splitPacks
    .filter(sp => (newCardsSectionFilter === 'all' || sp.section === newCardsSectionFilter))
    .filter(sp => (!cefrActive || activeLevels.includes(sp.level)))
    .slice()
    .sort((a, b) => {
      const sDiff = sectionOrder.indexOf(a.section) - sectionOrder.indexOf(b.section);
      if (sDiff !== 0) return sDiff;
      return levelOrder.indexOf(a.level) - levelOrder.indexOf(b.level);
    });
}

async function installSingleSplitPack(pack) {
  const safeUrl = sanitizePackFetchUrl(pack?.file);
  if (!safeUrl) throw new Error('invalid_url');
  const displayTitle = getSplitPackDisplayTitle(pack);
  const bustUrl = `${safeUrl}${safeUrl.includes('?') ? '&' : '?'}t=${Date.now()}`;
  const res = await fetchWithTimeout(bustUrl, { cache: 'no-store' }, 12000);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const packJson = await res.json();
  const mergeRes = mergeContentPackPayload(packJson, `${displayTitle} (v${pack.version})`, { silentToast: true });
  if (!mergeRes || !mergeRes.ok) throw new Error('merge_failed');

  installedPacks[pack.id] = {
    version: pack.version,
    section: pack.section,
    level: pack.level,
    title: displayTitle,
    itemCount: Math.max(0, Number(pack.itemCount) || 0),
    installedAt: new Date().toISOString()
  };
  persistInstalledPacks();
  updatesState.packFeedback[pack.id] = `أُضيف ${mergeRes.added} جديد${mergeRes.updated ? ` • حُدِّث ${mergeRes.updated}` : ''}${mergeRes.skipped ? ` • تخطّي ${mergeRes.skipped}` : ''} ✓`;
  return { mergeRes, displayTitle };
}

async function downloadAndInstallSplitPack(packId) {
  if (!packId || updatesState.downloadingPackId || bulkSplitDownloadState.active) return;
  const splitPacks = Array.isArray(updatesState.catalog?.splitPacks) ? updatesState.catalog.splitPacks : [];
  const pack = splitPacks.find(p => p.id === packId);
  if (!pack) {
    showToast('اضغط «تحديث الفهرس» أولاً لتحميل قائمة الحزم.');
    return;
  }
  if (!sanitizePackFetchUrl(pack.file)) {
    showToast('رابط الحزمة غير صالح.');
    return;
  }
  if (!navigator.onLine) {
    updatesState.offlineNotice = 'أنت بدون إنترنت حالياً — اتصل بالإنترنت لتنزيل هذه الحزمة.';
    if (currentView === 'newCards') render();
    showToast('تنزيل الحزمة يحتاج اتصالاً بالإنترنت');
    return;
  }

  updatesState.downloadingPackId = pack.id;
  updatesState.offlineNotice = '';
  updatesState.errorNotice = '';
  if (currentView === 'newCards') render();

  const displayTitle = getSplitPackDisplayTitle(pack);
  try {
    const { mergeRes } = await installSingleSplitPack(pack);
    showToast(`تم تنزيل «${displayTitle}»: +${mergeRes.added} بطاقة ✓`, 3800);
    refreshDialectAudioMissingStatus(false);
  } catch {
    updatesState.errorNotice = `تعذّر تنزيل الحزمة «${displayTitle}» — تحقق من الاتصال وحاول مجدداً.`;
    showToast('تعذّر تنزيل الحزمة — حاول مجدداً عند توفر الاتصال');
  } finally {
    updatesState.downloadingPackId = '';
    updateDrawerNewCardsBadge();
    if (currentView === 'newCards') render();
  }
}

async function downloadVisibleSplitPacks() {
  if (bulkSplitDownloadState.active || updatesState.downloadingPackId || updatesState.checking) return;
  const targets = getVisibleSplitPacks().filter(sp => getPackInstallState(sp).code !== 'up_to_date');
  if (!targets.length) return;

  if (!navigator.onLine) {
    updatesState.offlineNotice = 'أنت بدون إنترنت حالياً — اتصل بالإنترنت لتنزيل الحزم.';
    if (currentView === 'newCards') render();
    showToast('تنزيل الحزم يحتاج اتصالاً بالإنترنت');
    return;
  }

  bulkSplitDownloadState = {
    active: true,
    current: 0,
    total: targets.length,
    succeeded: 0,
    failed: 0,
    currentTitle: ''
  };
  updatesState.offlineNotice = '';
  updatesState.errorNotice = '';

  try {
    for (let i = 0; i < targets.length; i++) {
      const pack = targets[i];
      bulkSplitDownloadState.current = i + 1;
      bulkSplitDownloadState.currentTitle = getSplitPackDisplayTitle(pack);
      updatesState.downloadingPackId = pack.id;
      if (currentView === 'newCards') render();

      try {
        await installSingleSplitPack(pack);
        bulkSplitDownloadState.succeeded += 1;
        updateDrawerNewCardsBadge();
      } catch {
        bulkSplitDownloadState.failed += 1;
      }
    }
  } finally {
    const { succeeded, failed, total } = bulkSplitDownloadState;
    bulkSplitDownloadState = {
      active: false,
      current: 0,
      total: 0,
      succeeded: 0,
      failed: 0,
      currentTitle: ''
    };
    updatesState.downloadingPackId = '';

    if (succeeded > 0) refreshDialectAudioMissingStatus(false);
    if (failed > 0) {
      updatesState.errorNotice = succeeded > 0
        ? `تم تنزيل ${succeeded} من ${total} حزمة، وتعذّر تنزيل ${failed} حزمة — حاول مجدداً عند استقرار الاتصال.`
        : `تعذّر تنزيل ${failed} حزمة — تحقق من الاتصال بالإنترنت وحاول مجدداً.`;
    }
    updateDrawerNewCardsBadge();
    if (currentView === 'newCards') render();

    if (failed === 0 && succeeded > 0) {
      showToast(`تم تنزيل ${succeeded} حزمة بنجاح ✓`, 4200);
    } else if (succeeded > 0 && failed > 0) {
      showToast(`تم تنزيل ${succeeded} من ${total} حزمة • فشل ${failed}`, 4800);
    } else if (failed > 0) {
      showToast(`تعذّر تنزيل ${failed} حزمة — حاول مجدداً`, 4500);
    }
  }
}

async function downloadAudioForSplitPack(packId) {
  if (!packId || downloadingSplitAudioPackId || dialectAudioDownloading) return;
  const splitPacks = Array.isArray(updatesState.catalog?.splitPacks) ? updatesState.catalog.splitPacks : [];
  const pack = splitPacks.find(p => p.id === packId);
  if (!pack) return;
  if (!navigator.onLine) {
    showToast('لا يوجد اتصال لتنزيل صوتيات الحزمة');
    return;
  }
  const activeAccent = (settings.dialect === 'en-GB' || settings.dialect === 'en-US') ? settings.dialect : 'en-GB';
  const audioPacks = updatesState.catalog?.audioPacks || updatesState.catalog?.audioPack;
  if (!audioPacks || typeof syncMissingAudioFromPack !== 'function') {
    showToast('لا توجد حزمة صوتية متاحة حالياً');
    return;
  }

  downloadingSplitAudioPackId = pack.id;
  if (currentView === 'newCards') render();
  try {
    const audioRes = await syncMissingAudioFromPack(audioPacks, {
      accent: activeAccent,
      section: pack.section,
      level: pack.level
    });
    await refreshDialectAudioMissingStatus(true);
    if (audioRes?.added > 0) {
      showToast(`تم حفظ ${audioRes.added} صوت أوفلاين لـ ${getSplitPackDisplayTitle(pack)} (${activeAccent}) ✓`, 3800);
    } else if (audioRes?.failed > 0) {
      showToast(`تعذّر تنزيل ${audioRes.failed} ملف صوتي`, 3400);
    } else {
      showToast(`صوتيات ${getSplitPackDisplayTitle(pack)} محفوظة بالفعل ✓`);
    }
  } catch {
    showToast('تعذّر تنزيل صوتيات الحزمة');
  } finally {
    downloadingSplitAudioPackId = '';
    if (currentView === 'newCards') render();
  }
}

async function downloadAndInstallPack(packId) {
  if (!packId || updatesState.downloadingPackId) return;
  const packs = Array.isArray(updatesState.catalog?.packs) ? updatesState.catalog.packs : [];
  const pack = packs.find(p => p.id === packId);
  if (!pack) {
    showToast('اضغط «فحص التحديثات» أولاً لتحميل فهرس الحزم.');
    return;
  }
  const safeUrl = sanitizePackFetchUrl(pack.url);
  if (!safeUrl) {
    showToast('رابط الحزمة غير صالح.');
    return;
  }
  if (!navigator.onLine) {
    updatesState.offlineNotice = 'أنت بدون إنترنت حالياً — اتصل بالإنترنت لتنزيل هذه الحزمة.';
    if (currentView === 'settings' || currentView === 'newCards') render();
    showToast('تنزيل الحزمة يحتاج اتصالاً بالإنترنت');
    return;
  }

  updatesState.downloadingPackId = pack.id;
  updatesState.offlineNotice = '';
  updatesState.errorNotice = '';
  if (currentView === 'settings' || currentView === 'newCards') render();

  try {
    const bustUrl = `${safeUrl}${safeUrl.includes('?') ? '&' : '?'}t=${Date.now()}`;
    const res = await fetchWithTimeout(bustUrl, { cache: 'no-store' }, 12000);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const packJson = await res.json();
    const mergeRes = mergeContentPackPayload(packJson, `${pack.title} (v${pack.version})`, { silentToast: true });
    if (!mergeRes || !mergeRes.ok) throw new Error('merge_failed');

    installedPacks[pack.id] = {
      version: pack.version,
      title: pack.title,
      itemCount: Math.max(0, Number(pack.itemCount) || 0),
      installedAt: new Date().toISOString()
    };
    persistInstalledPacks();
    updatesState.packFeedback[pack.id] = `تم الدمج بنجاح (v${pack.version}): أُضيف ${mergeRes.added} جديد${mergeRes.updated ? ` • حُدِّث ${mergeRes.updated} ناقص` : ''} • تخطّي ${mergeRes.skipped} مكرر ✓`;
    showToast(`تم تثبيت «${pack.title}»: أُضيف ${mergeRes.added} جديد${mergeRes.updated ? ` • حُدِّث ${mergeRes.updated} ناقص` : ''} ✓`, 4500);
  } catch {
    updatesState.errorNotice = `تعذّر تنزيل الحزمة «${pack.title}» — تحقق من الاتصال بالإنترنت وحاول مرة أخرى.`;
    showToast('تعذّر تنزيل الحزمة — حاول مجدداً عند توفر الاتصال');
  } finally {
    updatesState.downloadingPackId = '';
    updateDrawerNewCardsBadge();
    if (currentView === 'settings' || currentView === 'newCards') render();
  }
}

function renderNewCardsView() {
  const cat = (updatesState.catalog && typeof updatesState.catalog === 'object') ? updatesState.catalog : null;
  const splitPacks = Array.isArray(cat?.splitPacks) ? cat.splitPacks : [];
  const legacyPacks = Array.isArray(cat?.packs) ? cat.packs : [];
  const useSplit = splitPacks.length > 0;
  const activeLevels = typeof getActiveCefrLevels === 'function' ? getActiveCefrLevels() : [];
  const cefrActive = activeLevels.length > 0;
  const info = getPendingNewCardsInfo();
  const activeAccent = (settings.dialect === 'en-GB' || settings.dialect === 'en-US') ? settings.dialect : 'en-GB';
  const isBulkActive = !!bulkSplitDownloadState.active;

  const filterChips = [
    { key: 'all', label: 'الكل' },
    { key: 'sentences', label: 'الجمل' },
    { key: 'words', label: 'الكلمات' },
    { key: 'tenses', label: 'القواعد' },
    { key: 'dialogues', label: 'المحادثات' }
  ];

  const filtered = useSplit ? getVisibleSplitPacks() : [];
  const pendingVisiblePacks = filtered.filter(sp => getPackInstallState(sp).code !== 'up_to_date');
  const pendingTotalBytes = pendingVisiblePacks.reduce((acc, sp) => acc + Math.max(0, Number(sp.sizeBytes) || 0), 0);
  const pendingApproxKb = pendingTotalBytes > 0 ? Math.max(1, Math.round(pendingTotalBytes / 1024)) : 0;
  const bulkBtnLabel = (cefrActive || newCardsSectionFilter !== 'all') ? 'تنزيل المطابق' : 'تنزيل الكل';
  const bulkPct = bulkSplitDownloadState.total > 0
    ? Math.min(100, Math.round((bulkSplitDownloadState.current / bulkSplitDownloadState.total) * 100))
    : 0;

  let bulkActionHtml = '';
  if (useSplit) {
    if (isBulkActive) {
      bulkActionHtml = `
        <div id="bulkDownloadProgress" class="pt-1 space-y-1.5">
          <div class="flex items-center justify-between gap-2 text-[11px] font-extrabold text-teal-600 dark:text-teal-400">
            <span class="shrink-0">⏳ جارٍ التنزيل: ${bulkSplitDownloadState.current} / ${bulkSplitDownloadState.total}</span>
            <span class="truncate text-slate-500 dark:text-[#94a3b8]">${escapeHtml(bulkSplitDownloadState.currentTitle)}</span>
          </div>
          <div class="w-full rounded-full bg-slate-200 dark:bg-[#1c2840] overflow-hidden" style="height:6px">
            <div class="h-full rounded-full bg-teal-500 transition-all duration-200" style="width:${bulkPct}%"></div>
          </div>
        </div>
      `;
    } else if (pendingVisiblePacks.length > 0) {
      const bulkDisabled = !!(updatesState.checking || updatesState.downloadingPackId);
      bulkActionHtml = `
        <button type="button" id="btnBulkDownloadPacks" onclick="downloadVisibleSplitPacks()" ${bulkDisabled ? 'disabled' : ''} class="w-full py-2.5 px-3 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold active:scale-[0.99] transition ${bulkDisabled ? 'opacity-70' : ''}">
          ⬇️ ${bulkBtnLabel} (${pendingVisiblePacks.length} حزمة • ~${pendingApproxKb} KB)
        </button>
      `;
    } else if (filtered.length > 0) {
      bulkActionHtml = `
        <div id="bulkDownloadAllUpToDate" class="py-1.5 px-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-[11px] font-extrabold text-emerald-600 dark:text-emerald-400 text-center">
          ✓ كل الحزم محدّثة
        </div>
      `;
    }
  }

  let listHtml = '';
  if (updatesState.checking && !useSplit && !legacyPacks.length) {
    listHtml = `
      <div class="p-6 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-center space-y-2">
        <div class="inline-flex items-center justify-center"><span class="qabas-spinner text-teal-500" aria-hidden="true"></span></div>
        <div class="text-xs font-bold text-slate-500 dark:text-[#94a3b8]">جارٍ تحميل فهرس الحزم...</div>
      </div>
    `;
  } else if (useSplit) {
    if (!filtered.length) {
      listHtml = `
        <div class="p-5 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-center text-xs font-bold text-slate-500 dark:text-[#94a3b8]">
          لا توجد حزم مطابقة للفلتر الحالي.
        </div>
      `;
    } else {
      listHtml = `
        <div id="splitPacksList" class="space-y-2.5">
          ${filtered.map(sp => {
            const st = getPackInstallState(sp);
            const meta = SECTION_META?.[sp.section] || { icon: '📦', label: sp.section };
            const isBusy = updatesState.downloadingPackId === sp.id;
            const isAudioBusy = downloadingSplitAudioPackId === sp.id;
            const statusCls = st.code === 'up_to_date'
              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
              : st.code === 'update_available'
                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30'
                : 'bg-teal-500/15 text-teal-600 dark:text-teal-400 border border-teal-500/30';
            const btnLabel = isBusy
              ? '⏳ جارٍ التنزيل...'
              : st.code === 'up_to_date'
                ? '✓ منزّلة'
                : st.code === 'update_available'
                  ? '🔄 تحديث الحزمة'
                  : '⬇️ تنزيل الحزمة';
            const btnCls = st.code === 'up_to_date'
              ? 'py-2 px-3 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-emerald-600 dark:text-emerald-400 text-xs font-extrabold border border-emerald-500/25'
              : 'py-2 px-3 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold active:scale-[0.98] transition';
            const feedback = updatesState.packFeedback[sp.id] || '';
            const packBtnDisabled = isBusy || isBulkActive || st.code === 'up_to_date';
            return `
              <article data-split-pack-id="${escapeAttr(sp.id)}" data-pack-state="${escapeAttr(st.code)}" class="p-3.5 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-2.5">
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-2.5 min-w-0">
                    <div class="w-9 h-9 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-base flex items-center justify-center shrink-0">${meta.icon}</div>
                    <div class="min-w-0">
                      <div class="flex items-center gap-1.5 flex-wrap">
                        <span class="font-extrabold text-sm truncate">${escapeHtml(meta.label)}</span>
                        <span class="en-text px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-[#1c2840] text-[11px] font-extrabold text-teal-600 dark:text-teal-400">${escapeHtml(sp.level)}</span>
                      </div>
                      <div class="text-[11px] font-bold text-slate-500 dark:text-[#94a3b8] mt-0.5">
                        <span>${sp.itemCount} بطاقة</span>
                        <span class="mx-1">•</span>
                        <span class="en-text">${escapeHtml(formatPackSizeKb(sp.sizeBytes))}</span>
                      </div>
                    </div>
                  </div>
                  <span data-pack-status-badge="${escapeAttr(sp.id)}" class="px-2.5 py-1 rounded-full text-[10px] font-extrabold shrink-0 ${statusCls}">${escapeHtml(st.label)}</span>
                </div>

                <div class="flex items-center gap-2">
                  <button type="button" data-download-pack="${escapeAttr(sp.id)}" onclick="downloadAndInstallSplitPack('${escapeAttr(sp.id)}')" ${packBtnDisabled ? 'disabled' : ''} class="flex-1 ${btnCls} ${isBusy || (isBulkActive && st.code !== 'up_to_date') ? 'opacity-70' : ''}">
                    ${btnLabel}
                  </button>
                  ${st.code === 'up_to_date' ? `
                    <button type="button" data-download-pack-audio="${escapeAttr(sp.id)}" onclick="downloadAudioForSplitPack('${escapeAttr(sp.id)}')" ${isAudioBusy || dialectAudioDownloading ? 'disabled' : ''} class="py-2 px-3 rounded-xl bg-slate-100 dark:bg-[#1c2840] border border-slate-200 dark:border-[#24324a] text-[11px] font-extrabold text-slate-700 dark:text-slate-200 shrink-0 active:scale-[0.98] transition ${isAudioBusy ? 'opacity-70' : ''}" title="تنزيل صوتيات هذه الحزمة للأوفلاين (${escapeAttr(activeAccent)})">
                      ${isAudioBusy ? '⏳ صوت...' : '🔊 صوت أوفلاين'}
                    </button>
                  ` : ''}
                </div>

                ${feedback ? `<div class="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">${escapeHtml(feedback)}</div>` : ''}
              </article>
            `;
          }).join('')}
        </div>
      `;
    }
  } else if (legacyPacks.length) {
    listHtml = `
      <div id="legacyPacksList" class="space-y-2.5">
        ${legacyPacks.map(p => {
          const st = getPackInstallState(p);
          const isBusy = updatesState.downloadingPackId === p.id;
          const statusCls = st.code === 'up_to_date'
            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
            : st.code === 'update_available'
              ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30'
              : 'bg-teal-500/15 text-teal-600 dark:text-teal-400 border border-teal-500/30';
          return `
            <article class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-2.5">
              <div class="flex items-center justify-between gap-2">
                <div class="min-w-0">
                  <div class="font-extrabold text-sm truncate">${escapeHtml(p.title)}</div>
                  <div class="text-[11px] font-bold text-slate-500 dark:text-[#94a3b8]">${p.itemCount} بطاقة • <span class="en-text">v${escapeHtml(p.version)}</span></div>
                </div>
                <span class="px-2.5 py-1 rounded-full text-[10px] font-extrabold shrink-0 ${statusCls}">${escapeHtml(st.label)}</span>
              </div>
              <button type="button" onclick="downloadAndInstallPack('${escapeAttr(p.id)}')" ${isBusy || st.code === 'up_to_date' ? 'disabled' : ''} class="w-full py-2.5 px-3 rounded-xl ${st.code === 'up_to_date' ? 'bg-slate-100 dark:bg-[#1c2840] text-emerald-600 dark:text-emerald-400' : 'bg-teal-500 text-slate-950'} text-xs font-extrabold active:scale-[0.99] transition">
                ${isBusy ? '⏳ جارٍ التنزيل...' : (st.code === 'up_to_date' ? '✓ منزّلة' : '⬇️ تنزيل الحزمة')}
              </button>
            </article>
          `;
        }).join('')}
      </div>
    `;
  } else {
    listHtml = `
      <div class="p-5 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-center space-y-2">
        <div class="text-xs font-bold text-slate-500 dark:text-[#94a3b8]">اضغط «تحديث الفهرس» لعرض الحزم المتاحة.</div>
      </div>
    `;
  }

  return `
    <div id="newCardsView" class="space-y-3.5 animate-fade">
      <section class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-2.5">
        <div class="flex items-center justify-between gap-2">
          <div class="min-w-0">
            <div class="font-extrabold text-sm">✨ مكتبة الحزم المقسّمة</div>
            <div class="text-[11px] font-bold text-slate-500 dark:text-[#94a3b8] mt-0.5">
              ${useSplit
                ? `${splitPacks.length} حزمة حسب القسم والمستوى • تُحمّل عند الضغط فقط`
                : 'فهرس الحزم المتاحة للتنزيل عند الطلب'}
            </div>
          </div>
          <button type="button" id="btnRefreshNewCardsCatalog" onclick="checkUpdatesAndPacks(false)" ${updatesState.checking || isBulkActive ? 'disabled' : ''} class="py-2 px-3 rounded-xl bg-slate-100 dark:bg-[#1c2840] border border-slate-200 dark:border-[#24324a] text-[11px] font-extrabold shrink-0 active:scale-95 transition ${isBulkActive ? 'opacity-60' : ''}">
            ${updatesState.checking ? '⏳ فحص...' : '🔍 تحديث الفهرس'}
          </button>
        </div>
        ${bulkActionHtml}
        ${updatesState.offlineNotice ? `<div class="text-[11px] font-bold text-amber-600 dark:text-amber-400">${escapeHtml(updatesState.offlineNotice)}</div>` : ''}
        ${updatesState.errorNotice ? `<div class="text-[11px] font-bold text-rose-500">${escapeHtml(updatesState.errorNotice)}</div>` : ''}
      </section>

      ${cefrActive ? renderCefrFilterStatusBarHtml(info.pendingItems, info.pendingItemsAll, 'بطاقات جديدة') : ''}

      ${useSplit ? `
        <div class="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          ${filterChips.map(c => {
            const active = newCardsSectionFilter === c.key;
            return `<button type="button" onclick="setNewCardsSectionFilter('${c.key}')" ${isBulkActive ? 'disabled' : ''} class="px-3 py-1.5 rounded-xl text-xs font-extrabold shrink-0 transition ${isBulkActive ? 'opacity-60' : ''} ${active ? 'bg-teal-500 text-slate-950' : 'bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-slate-600 dark:text-slate-300'}">${c.label}</button>`;
          }).join('')}
        </div>
      ` : ''}

      ${listHtml}
    </div>
  `;
}


function renderAppVersionAndNotesCards() {
  const cat = (updatesState.catalog && typeof updatesState.catalog === 'object') ? updatesState.catalog : null;
  const remoteVer = cat?.appVersion ? `v${normalizeVerStr(cat.appVersion)}` : '';
  const hasRemoteNewer = !!(cat?.appVersion && compareVersions(cat.appVersion, APP_VERSION) > 0);
  const hasWaitingSw = !!(swWaitingWorker || (swRegistrationRef && swRegistrationRef.waiting));
  const hasUpdate = hasWaitingSw || hasRemoteNewer;
  const notes = (Array.isArray(cat?.releaseNotes) && cat.releaseNotes.length)
    ? cat.releaseNotes
    : DEFAULT_RELEASE_NOTES;
  const statusText = updatesState.statusText
    || (hasUpdate
      ? '✨ يتوفر تحديث جديد للتطبيق — اضغط «تحديث» للتثبيت.'
      : (updatesState.lastCheckedAt ? `✓ لديك أحدث إصدار (آخر فحص: ${updatesState.lastCheckedAt})` : 'اضغط «فحص» للتحقق من وجود إصدار أحدث.'));

  return `
    <!-- App Version & Check/Update Card -->
    <section class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-3">
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <div class="space-y-0.5">
          <div class="font-extrabold text-sm">🚀 حالة إصدار التطبيق</div>
          <div class="text-xs text-slate-500 dark:text-[#94a3b8]">
            الإصدار الحالي: <span id="aboutAppVersionTap" onclick="handleDevVersionTap()" class="en-text font-extrabold text-teal-600 dark:text-teal-400 cursor-pointer select-none">${escapeHtml(APP_VERSION)}</span>
            ${remoteVer ? ` • أحدث إصدار متاح: <span class="en-text font-extrabold ${hasRemoteNewer ? 'text-amber-500' : 'text-emerald-500'}">${escapeHtml(remoteVer)}</span>` : ''}
          </div>
        </div>
        <span id="appVersionStatusBadge" class="px-2.5 py-1 rounded-full text-[11px] font-extrabold ${hasUpdate ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30' : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'}">
          ${hasUpdate ? '● يتوفر تحديث' : '● محدّث'}
        </span>
      </div>

      <div class="grid grid-cols-2 gap-2">
        <button type="button" id="btnCheckUpdates" onclick="checkUpdatesAndPacks(false)" class="py-3 px-3 rounded-xl bg-slate-100 dark:bg-[#1c2840] border border-slate-200 dark:border-[#24324a] text-xs font-extrabold active:scale-[0.99] transition">
          🔍 فحص
        </button>
        <button type="button" id="btnApplyAppUpdate" onclick="applyWaitingServiceWorker()" ${hasUpdate ? '' : 'disabled'} class="${hasUpdate ? 'py-3 px-3 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold active:scale-[0.99] transition' : 'py-3 px-3 rounded-xl bg-slate-200 dark:bg-[#1c2840] text-slate-500 dark:text-slate-400 text-xs font-extrabold opacity-50 cursor-not-allowed transition'}">
          ⬇️ تحديث
        </button>
      </div>

      <div id="appUpdateStatusLine" class="min-h-[1.25rem] text-[11px] font-bold leading-relaxed ${updatesState.errorNotice ? 'text-rose-500' : updatesState.offlineNotice ? 'text-amber-600 dark:text-amber-400' : hasUpdate ? 'text-teal-600 dark:text-teal-400' : 'text-slate-500 dark:text-[#94a3b8]'}">${escapeHtml(statusText)}</div>
    </section>

    <!-- What's New / Release Notes -->
    <section class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-2.5">
      <div class="flex items-center justify-between gap-2">
        <h2 class="font-extrabold text-sm">📋 ما الجديد؟</h2>
        <span class="en-text text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[#1c2840] text-slate-500 dark:text-[#94a3b8]">${escapeHtml(remoteVer || APP_VERSION)}</span>
      </div>
      <ul class="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
        ${notes.map(note => `
          <li class="flex items-start gap-2">
            <span class="text-teal-500 font-extrabold shrink-0">•</span>
            <span>${escapeHtml(note)}</span>
          </li>
        `).join('')}
      </ul>
    </section>
  `;
}

function renderUpdatesSettingsSubPage() {
  return `
    <div id="updatesSettingsView" class="space-y-4 animate-fade">
      ${renderAppVersionAndNotesCards()}
    </div>
  `;
}

let includePersonalProgressExport = false;

function toggleIncludeProgressExport(forceVal) {
  includePersonalProgressExport = (typeof forceVal === 'boolean') ? forceVal : !includePersonalProgressExport;
  const cb = document.getElementById('toggleIncludeProgress');
  if (cb && cb.checked !== includePersonalProgressExport) cb.checked = includePersonalProgressExport;
  const hint = document.getElementById('unifiedExportModeHint');
  if (hint) {
    hint.textContent = includePersonalProgressExport ? 'نسخة احتياطية كاملة' : 'محتوى فقط للمشاركة';
    hint.className = `text-[11px] font-bold ${includePersonalProgressExport ? 'text-indigo-500 dark:text-indigo-400' : 'text-teal-600 dark:text-teal-400'}`;
  }
}

function handleUnifiedExportJson() {
  if (includePersonalProgressExport) {
    if (typeof exportBackupJson === 'function') exportBackupJson();
  } else {
    if (typeof exportContentPackJson === 'function') exportContentPackJson();
  }
}

function renderContentPackSettingsCard() {
  const checked = !!includePersonalProgressExport;
  const rpt = lastImportReport;
  return `
    <div id="unifiedJsonCard" class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-3.5">
      <div class="font-extrabold text-sm">تصدير واستيراد (JSON)</div>

      <label for="toggleIncludeProgress" class="flex items-center justify-between gap-3 py-1 cursor-pointer select-none">
        <div class="min-w-0">
          <div class="text-xs font-extrabold">تضمين التقدّم الشخصي</div>
          <div id="unifiedExportModeHint" class="text-[11px] font-bold ${checked ? 'text-indigo-500 dark:text-indigo-400' : 'text-teal-600 dark:text-teal-400'}">${checked ? 'نسخة احتياطية كاملة' : 'محتوى فقط للمشاركة'}</div>
        </div>
        <span class="qabas-toggle">
          <input id="toggleIncludeProgress" type="checkbox" class="sr-only" ${checked ? 'checked' : ''} onchange="toggleIncludeProgressExport(this.checked)" />
          <span class="qabas-toggle-track" aria-hidden="true"></span>
        </span>
      </label>

      <div class="grid grid-cols-2 gap-2">
        <button type="button" id="btnUnifiedExportJson" onclick="handleUnifiedExportJson()" class="py-3 px-3 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold active:scale-[0.99] transition">تصدير</button>
        <label id="btnUnifiedImportJson" class="py-3 px-3 rounded-xl bg-indigo-500 text-white text-xs font-extrabold text-center cursor-pointer active:scale-[0.99] transition">استيراد<input id="inputUnifiedImportJson" type="file" accept=".json,application/json" onchange="handleImportBackupJson(event)" class="hidden" /></label>
      </div>
      <div class="text-[11px] text-slate-500 dark:text-[#94a3b8] font-semibold">على أندرويد: لاستيراد ملف JSON اضغط مشاركة (Share) ← قبس (وليس «فتح باستخدام»).</div>

      ${rpt ? `
        <div id="lastImportResultLine" class="px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-teal-500/30 text-[11px] font-bold truncate">
          آخر استيراد (${escapeHtml(rpt.fileName)}): أُضيف <span class="text-emerald-500">${rpt.added}</span>${rpt.updated ? ` • دُمج <span class="text-teal-500">${rpt.updated}</span>` : ''} • تخطّي <span class="text-amber-500">${rpt.skipped}</span>
        </div>
      ` : ''}
    </div>
  `;
}

function copyCustomCardsPrompt() {
  const promptText = [
    'أنتج ملف JSON خام فقط (بدون أي شرح أو نص أو علامات Markdown خارج JSON) متوافق مع تطبيق «قبس» بالبنية التالية:',
    '{"type":"qabas_content_pack","sentences":[],"words":[],"dialogues":[],"tenses":[]}',
    '',
    '1) الجمل (sentences):',
    '- الحقول: en, msa, iraqi, pronAr, group (من الـ 10 الثابتة), topic (مفتوح), level ("A1".."C1"), register ("formal"|"neutral"|"informal"), note, اختياري meanings:[{"msa":"","iraqi":"","topic":"","group":""}]',
    '- فئات group الـ 10 الثابتة للجمل والمحادثات: التعارف والتواصل الأساسي | الحياة اليومية والمنزل | السفر والمواصلات | الطعام والمطاعم والتسوّق | العمل والدراسة والمال | الصحة والطوارئ والسلامة | المشاعر والعلاقات والمجتمع | التقنية والإنترنت والإعلام | الترفيه والرياضة والهوايات | الآراء والنقاش والمواقف',
    '',
    '2) الكلمات (words):',
    '- الحقول: en, msa, iraqi, pronAr, group (من الـ 10 الثابتة), topic (مفتوح), pos ("noun"|"verb"|"adj"|"adv"|...), level ("A1".."C1"), example, note',
    '- فئات group الـ 10 الثابتة للكلمات: الأشخاص والعائلة والمجتمع | الجسم والصحة والملابس | المنزل والأثاث والأدوات | الطعام والشراب والمطاعم | الطبيعة والحيوانات والطقس | الجغرافيا والأماكن والسفر | العمل والدراسة والمال | التقنية والإعلام والأشياء اليومية | الوقت والأرقام والقياس | المشاعر والأفعال والصفات المجردة',
    '',
    '3) المحادثات (dialogues):',
    '- الحقول: title, group (نفس فئات الجمل الـ 10), topic, level ("A1".."C1"), lines:[{"speaker":"","gender":"M"|"F"|"unknown","en":"","msa":"","iraqi":"","pronAr":""}]',
    '',
    '4) القواعد (tenses):',
    '- الحقول: title, en, msa, group (من الـ 6 الثابتة), level ("A1".."C1"), formula, explanation, examples:[""], note, drill',
    '- فئات group الـ 6 الثابتة للقواعد: الأزمنة | تكوين الجملة والنفي والسؤال | أقسام الكلام | الأفعال الناقصة والمشروطة | حروف الجر وأدوات الربط | التراكيب المتقدمة',
    '',
    'المطلوب: [اكتب القسم والموضوع والعدد أو أرفق النص/الصورة هنا]'
  ].join('\n');

  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    navigator.clipboard.writeText(promptText)
      .then(() => showToast('تم نسخ البرومبت ✓'))
      .catch(() => showToast('تعذّر النسخ التلقائي — حاول مجدداً'));
    return;
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = promptText;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    showToast('تم نسخ البرومبت ✓');
  } catch {
    showToast('تعذّر النسخ التلقائي — حاول مجدداً');
  }
}

function renderCreateCustomJsonGuideCard() {
  return `
    <details id="createCustomJsonGuide" class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-xs space-y-2.5">
      <summary class="font-extrabold cursor-pointer">✨ كيف تنشئ بطاقاتك الخاصة (JSON)؟</summary>
      <div class="pt-2 space-y-2.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
        <div>1. انسخ البرومبت أدناه وأرسله مع صورة أو نص من دراستك لأي ذكاء اصطناعي، وحدّد نوع المحتوى والتصنيف (<span class="en-text font-bold">topic</span>).</div>
        <div>2. احفظ الناتج كملف <span class="en-text font-bold">.json</span> ثم استورده من زر <b>استيراد</b> أعلاه، وسيُضاف التصنيف الجديد تلقائياً.</div>
        <button type="button" id="btnCopyCustomCardsPrompt" onclick="copyCustomCardsPrompt()" class="w-full py-2.5 px-3 rounded-xl bg-teal-500/15 hover:bg-teal-500/25 border border-teal-500/35 text-teal-600 dark:text-teal-400 text-xs font-extrabold active:scale-[0.99] transition">📋 نسخ البرومبت</button>
      </div>
    </details>
  `;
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
          <span id="cefrActiveSummaryBadge" class="en-text px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-teal-500/15 text-teal-600 dark:text-teal-400">${escapeHtml(cefrLabel)}</span>
        </div>
        <div id="cefrFilterButtons" class="grid grid-cols-6 gap-1.5" role="group" aria-label="مستويات اللغة CEFR">
          <button type="button" data-cefr="ALL" onclick="toggleCefrLevelFilter('ALL')" aria-pressed="${cefrAllSelected ? 'true' : 'false'}" class="py-2 px-1 rounded-xl text-[11px] font-extrabold transition ${cefrAllSelected ? 'bg-teal-500 text-slate-950' : 'bg-slate-100 dark:bg-[#1c2840] text-slate-700 dark:text-slate-200'}">الكل</button>
          ${(typeof CEFR_LEVELS !== 'undefined' ? CEFR_LEVELS : ['A1', 'A2', 'B1', 'B2', 'C1']).map(lv => {
            const isAct = activeCefr.includes(lv);
            return `<button type="button" data-cefr="${lv}" onclick="toggleCefrLevelFilter('${lv}')" aria-pressed="${isAct ? 'true' : 'false'}" class="en-text py-2 px-1 rounded-xl text-[11px] font-extrabold transition ${isAct ? 'bg-teal-500 text-slate-950' : 'bg-slate-100 dark:bg-[#1c2840] text-slate-700 dark:text-slate-200'}">${lv}</button>`;
          }).join('')}
        </div>
        <div class="qabas-setting-micro">يخصّ هذا الفلتر البطاقات الجديدة والمحتوى الافتراضي فقط، ولا يوقف مراجعة البطاقات المستحقة في FSRS.</div>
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
                  <span class="en-text text-[10px] opacity-80">${p.dailyGoal} / ${p.dailyReviewCap} · ${Math.round(p.fsrsRetention * 100)}%</span>
                </button>
              `;
            }).join('')}
          </div>
        </div>

        <!-- كثافة الاسترجاع (fsrsRetention) -->
        <div class="qabas-setting-row space-y-2">
          <div class="flex items-center justify-between gap-2">
            <span>كثافة الاسترجاع</span>
            <span class="en-text text-[11px] font-extrabold text-teal-500">${Math.round(retVal * 100)}%</span>
          </div>
          <div class="qabas-setting-micro">يحدّد مدى تكرار البطاقات؛ النسبة الأعلى تعني مراجعة أكثر وثباتاً أقوى.</div>
          <div class="grid grid-cols-4 gap-1.5">
            ${[0.85, 0.90, 0.92, 0.95].map(v => {
              const active = Math.abs(retVal - v) < 0.005;
              return `<button type="button" onclick="setFsrsRetention(${v})" class="en-text py-1.5 px-2 rounded-xl text-[11px] font-extrabold transition ${active ? 'bg-teal-500 text-slate-950' : 'bg-slate-100 dark:bg-[#1c2840] text-slate-700 dark:text-slate-200'}">${Math.round(v * 100)}%</button>`;
            }).join('')}
          </div>
        </div>

        <!-- الهدف اليومي (dailyGoal) -->
        <div class="qabas-setting-row space-y-2">
          <div class="flex items-center justify-between gap-2">
            <span>الهدف اليومي</span>
            <span class="en-text text-[11px] font-extrabold text-teal-500">${goalVal}</span>
          </div>
          <div class="qabas-setting-micro">عدد البطاقات التي تطمح لمراجعتها يومياً.</div>
          <div class="flex gap-1.5 flex-wrap">
            ${[5, 10, 20, 30, 50].map(g => {
              const active = goalVal === g;
              return `<button type="button" onclick="setDailyGoal(${g})" class="en-text flex-1 min-w-[44px] py-1.5 px-2 rounded-xl text-[11px] font-extrabold transition ${active ? 'bg-teal-500 text-slate-950' : 'bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300'}">${g}</button>`;
            }).join('')}
          </div>
        </div>

        <!-- الحد الأقصى للمراجعة اليومية (dailyReviewCap) -->
        <div class="qabas-setting-row space-y-2">
          <div class="flex items-center justify-between gap-2">
            <span>الحد الأقصى للمراجعة اليومية</span>
            <span class="en-text text-[11px] font-extrabold text-teal-500">${capVal}</span>
          </div>
          <div class="qabas-setting-micro">سقف بطاقات الجلسة الواحدة لمنع التراكم والإرهاق.</div>
          <div class="flex gap-1.5 flex-wrap">
            ${[20, 40, 60, 100].map(c => {
              const active = capVal === c;
              return `<button type="button" onclick="setDailyReviewCap(${c})" class="en-text flex-1 min-w-[52px] py-1.5 px-2 rounded-xl text-[11px] font-extrabold transition ${active ? 'bg-teal-500 text-slate-950' : 'bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300'}">${c}</button>`;
            }).join('')}
          </div>
        </div>

        <!-- إدراج القواعد في المراجعة (includeGrammarInReview) -->
        <div class="qabas-setting-row flex items-center justify-between gap-3">
          <div class="space-y-0.5 min-w-0">
            <div>إدراج القواعد في المراجعة</div>
            <div class="qabas-setting-micro">يضيف دروس القواعد المستحقة مع بطاقاتك اليومية تلقائياً.</div>
          </div>
          <button type="button" id="btnLearnToggleGrammar" onclick="toggleIncludeGrammarInReview()" aria-pressed="${grammarOn ? 'true' : 'false'}" class="px-3.5 py-2 rounded-xl text-xs font-extrabold shrink-0 transition ${grammarOn ? 'bg-teal-500 text-slate-950' : 'bg-slate-200 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300'}">${grammarOn ? 'مفعّل ✓' : 'مطفأ'}</button>
        </div>

        <!-- المزج الذكي (smartInterleaving) -->
        <div class="qabas-setting-row flex items-center justify-between gap-3">
          <div class="space-y-0.5 min-w-0">
            <div>المزج الذكي</div>
            <div class="qabas-setting-micro">يخلط الأقسام والفئات داخل الجلسة لمنع تكرار بطاقات متشابهة متتالية.</div>
          </div>
          <button type="button" id="btnLearnToggleInterleaving" onclick="toggleSmartInterleaving()" aria-pressed="${interleaveOn ? 'true' : 'false'}" class="px-3.5 py-2 rounded-xl text-xs font-extrabold shrink-0 transition ${interleaveOn ? 'bg-teal-500 text-slate-950' : 'bg-slate-200 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300'}">${interleaveOn ? 'مفعّل ✓' : 'مطفأ'}</button>
        </div>
      </section>

      <!-- المجموعة 2 — أسلوب التذكّر والمراجعة -->
      <section class="qabas-learning-group p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-4 text-xs font-bold">
        <div class="qabas-learning-group-title">🧠 أسلوب التذكّر والمراجعة</div>

        <!-- الاستماع أولاً (audioFirstReview) -->
        <div class="qabas-setting-row flex items-center justify-between gap-3">
          <div class="space-y-0.5 min-w-0">
            <div>الاستماع أولاً</div>
            <div class="qabas-setting-micro">يخفي النص الإنجليزي قبل الكشف لتعتمد على أذنك أولاً (يعمل في اتجاه EN ← AR فقط).</div>
          </div>
          <button type="button" id="btnLearnToggleAudioFirst" onclick="toggleAudioFirstReview()" aria-pressed="${audioFirstOn ? 'true' : 'false'}" class="px-3.5 py-2 rounded-xl text-xs font-extrabold shrink-0 transition ${audioFirstOn ? 'bg-teal-500 text-slate-950' : 'bg-slate-200 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300'}">${audioFirstOn ? 'مفعّل ✓' : 'مطفأ'}</button>
        </div>

        <!-- الكلمات داخل جمل (contextualCloze) -->
        <div class="qabas-setting-row space-y-2">
          <div class="flex items-center justify-between gap-3">
            <div class="space-y-0.5 min-w-0">
              <div>الكلمات داخل جمل</div>
              <div class="qabas-setting-micro">يعرض الكلمة داخل جملة من أرشيفك مع فراغ لتثبيت معناها بالسياق.</div>
            </div>
            <button type="button" id="btnLearnToggleCloze" onclick="toggleContextualCloze()" aria-pressed="${clozeOn ? 'true' : 'false'}" class="px-3.5 py-2 rounded-xl text-xs font-extrabold shrink-0 transition ${clozeOn ? 'bg-teal-500 text-slate-950' : 'bg-slate-200 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300'}">${clozeOn ? 'مفعّل ✓' : 'مطفأ'}</button>
          </div>
          ${audioFirstOn ? `<div class="qabas-setting-note">ملاحظة: عند تفعيل الاستماع أولاً، يُخفى نص الجملة أيضاً حتى تكشف الإجابة.</div>` : ''}
        </div>

        <!-- عيادة البطاقات الصعبة (leechesClinic) -->
        <div class="qabas-setting-row flex items-center justify-between gap-3">
          <div class="space-y-0.5 min-w-0">
            <div>عيادة البطاقات الصعبة</div>
            <div class="qabas-setting-micro">تفتح مساعداً للبطاقات التي تنساها كثيراً لتسجيل رابط ذهني أو مقارنتها ببطاقة مشابهة.</div>
          </div>
          <button type="button" id="btnLearnToggleLeeches" onclick="toggleLeechesClinic()" aria-pressed="${leechesOn ? 'true' : 'false'}" class="px-3.5 py-2 rounded-xl text-xs font-extrabold shrink-0 transition ${leechesOn ? 'bg-teal-500 text-slate-950' : 'bg-slate-200 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300'}">${leechesOn ? 'مفعّل ✓' : 'مطفأ'}</button>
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
          <button type="button" id="btnToggleShowPronAr" onclick="toggleShowPronAr()" aria-pressed="${pronOn ? 'true' : 'false'}" class="px-3.5 py-2 rounded-xl text-xs font-extrabold shrink-0 transition ${pronOn ? 'bg-teal-500 text-slate-950' : 'bg-slate-200 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300'}">${pronOn ? 'مفعّل ✓' : 'مخفي'}</button>
        </div>

        <!-- تجاهل علامات الترقيم في الإملاء (dictationIgnorePunctuation) -->
        <div class="qabas-setting-row flex items-center justify-between gap-3">
          <div class="space-y-0.5 min-w-0">
            <div>تجاهل علامات الترقيم في الإملاء</div>
            <div class="qabas-setting-micro">يقبل إجابتك في الإملاء حتى لو نسيت النقطة أو الفاصلة.</div>
          </div>
          <button type="button" id="btnToggleDictationPunct" onclick="toggleDictationPunctuation()" aria-pressed="${punctOn ? 'true' : 'false'}" class="px-3.5 py-2 rounded-xl text-xs font-extrabold shrink-0 transition ${punctOn ? 'bg-teal-500 text-slate-950' : 'bg-slate-200 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300'}">${punctOn ? 'مفعّل ✓' : 'صارم'}</button>
        </div>

        <!-- تلميح المحادثات الافتراضي (dialogueHintMode) -->
        <div class="qabas-setting-row space-y-2">
          <div>تلميح المحادثات الافتراضي</div>
          <div class="qabas-setting-micro">يتحكّم بمستوى إخفاء سطور المحادثة للتدرّب على التذكّر.</div>
          <div class="grid grid-cols-3 gap-1.5">
            <button type="button" onclick="setDialogueHintMode('full')" class="py-2 px-2 rounded-xl text-[11px] font-extrabold transition ${dlgHint === 'full' ? 'bg-teal-500 text-slate-950' : 'bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300'}">كامل</button>
            <button type="button" onclick="setDialogueHintMode('first_word')" class="py-2 px-2 rounded-xl text-[11px] font-extrabold transition ${dlgHint === 'first_word' ? 'bg-teal-500 text-slate-950' : 'bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300'}">الكلمة الأولى</button>
            <button type="button" onclick="setDialogueHintMode('hidden')" class="py-2 px-2 rounded-xl text-[11px] font-extrabold transition ${dlgHint === 'hidden' ? 'bg-teal-500 text-slate-950' : 'bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300'}">مخفي</button>
          </div>
        </div>

        <!-- انتقال تلقائي في تمثيل الدور (dialogueAutoAdvance) -->
        <div class="qabas-setting-row flex items-center justify-between gap-3">
          <div class="space-y-0.5 min-w-0">
            <div>⚡ انتقال تلقائي في تمثيل الدور</div>
            <div class="qabas-setting-micro">ينتقل تلقائياً للسطر التالي عند تحقيق 80% فأعلى في تقييم النطق.</div>
          </div>
          <button type="button" id="btnToggleDialogueAutoAdvance" onclick="toggleRoleplayAutoAdvance()" aria-pressed="${dlgAutoAdvOn ? 'true' : 'false'}" class="px-3.5 py-2 rounded-xl text-xs font-extrabold shrink-0 transition ${dlgAutoAdvOn ? 'bg-teal-500 text-slate-950' : 'bg-slate-200 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300'}">${dlgAutoAdvOn ? 'مفعّل ✓' : 'متوقف'}</button>
        </div>

        <!-- بدون لمس في تمثيل الدور (dialogueHandsFree) -->
        <div class="qabas-setting-row flex items-center justify-between gap-3">
          <div class="space-y-0.5 min-w-0">
            <div>🎙️ بدون لمس في تمثيل الدور</div>
            <div class="qabas-setting-micro">يبدأ الاستماع تلقائياً عند دورك مع مؤقّت صمت داخلي (يتطلّب دعم التعرّف الصوتي).</div>
          </div>
          <button type="button" id="btnToggleDialogueHandsFree" onclick="toggleRoleplayHandsFree()" aria-pressed="${dlgHandsFreeOn ? 'true' : 'false'}" class="px-3.5 py-2 rounded-xl text-xs font-extrabold shrink-0 transition ${dlgHandsFreeOn ? 'bg-teal-500 text-slate-950' : 'bg-slate-200 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300'}">${dlgHandsFreeOn ? 'مفعّل ✓' : 'متوقف'}</button>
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
    const rateSteps = (typeof SPEECH_RATE_STEPS !== 'undefined' && Array.isArray(SPEECH_RATE_STEPS)) ? SPEECH_RATE_STEPS : [0.5, 0.75, 1, 1.25];
    return `
      <div class="space-y-4 animate-fade">
        <div class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] flex items-center justify-between text-xs font-bold">
          <span>اللهجة</span>
          <div class="flex gap-1">
            <button type="button" onclick="setAppDialect('en-US')" class="px-3 py-1.5 rounded-lg ${settings.dialect==='en-US'?'bg-teal-500 text-slate-950':'bg-slate-100 dark:bg-[#1c2840]'}">أمريكية (US)</button>
            <button type="button" onclick="setAppDialect('en-GB')" class="px-3 py-1.5 rounded-lg ${settings.dialect==='en-GB'?'bg-teal-500 text-slate-950':'bg-slate-100 dark:bg-[#1c2840]'}">بريطانية (UK)</button>
          </div>
        </div>

        <div class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] flex items-center justify-between gap-2 text-xs font-bold">
          <span>سرعة النطق</span>
          <div class="flex gap-1">
            ${rateSteps.map(r => `
              <button type="button" onclick="setSpeechRate(${r})" class="en-text px-2.5 py-1.5 rounded-lg ${speechRate===r?'bg-teal-500 text-slate-950':'bg-slate-100 dark:bg-[#1c2840]'}">${r}x</button>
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
    return `
      <div class="space-y-4 animate-fade">
        <div class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-4 text-xs font-bold">
          <div class="font-extrabold text-sm">🎨 المظهر وحجم الخط</div>
          <div class="flex items-center justify-between">
            <span>وضع المظهر</span>
            <div class="flex gap-1.5">
              <button type="button" onclick="if(settings.theme==='light') toggleTheme(); else render();" class="px-3.5 py-2 rounded-xl ${settings.theme!=='light'?'bg-teal-500 text-slate-950':'bg-slate-100 dark:bg-[#1c2840]'}">الداكن 🌙</button>
              <button type="button" onclick="if(settings.theme!=='light') toggleTheme(); else render();" class="px-3.5 py-2 rounded-xl ${settings.theme==='light'?'bg-teal-500 text-slate-950':'bg-slate-100 dark:bg-[#1c2840]'}">الفاتح ☀️</button>
            </div>
          </div>
          <div class="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-[#24324a]">
            <span>حجم الخط الإنجليزي</span>
            <div class="flex gap-1.5">
              <button type="button" onclick="settings.fontSize='normal'; persistSettings(); render()" class="px-3.5 py-2 rounded-xl ${settings.fontSize==='normal'?'bg-teal-500 text-slate-950':'bg-slate-100 dark:bg-[#1c2840]'}">عادي</button>
              <button type="button" onclick="settings.fontSize='large'; persistSettings(); render()" class="px-3.5 py-2 rounded-xl ${settings.fontSize==='large'?'bg-teal-500 text-slate-950':'bg-slate-100 dark:bg-[#1c2840]'}">كبير</button>
            </div>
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
                <input id="settingsApiKeyInput" type="${showApiKeyPlain?'text':'password'}" value="${escapeAttr(apiKey)}" oninput="apiKey=this.value.trim(); try{localStorage.setItem(LS_KEYS.apiKey, apiKey);}catch{}" placeholder="AQ... أو AIzaSy..." class="en-text flex-1 px-3 py-2.5 rounded-xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-xs" />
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
  const themeBadge = settings.theme === 'light' ? 'فاتح' : 'داكن';
  const aboutBadge = hasSwWaiting ? 'تحديث' : APP_VERSION;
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


function renderOffline() {
  const textBytes = estimateLocalStorageBytes();
  const audioBytes = audioList.reduce((s, a) => s + (a.size || 0), 0);
  const pct = storageStatus.quota > 0 ? Math.min(100, Math.round((storageStatus.usage / storageStatus.quota) * 100)) : 0;

  return `
    <div class="space-y-4 animate-fade">
      <div class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-3">
        <div class="flex items-center justify-between gap-2 text-xs">
          <span class="font-bold">حماية التخزين من الحذف التلقائي</span>
          <span class="font-bold px-2.5 py-0.5 rounded-full ${storageStatus.persisted?'bg-emerald-500/15 text-emerald-500':'bg-amber-500/15 text-amber-500'}">${storageStatus.persisted?'● محمي من الحذف التلقائي':'● غير محمي بعد'}</span>
        </div>
        ${!storageStatus.persisted ? `<button onclick="checkStorageStatus(true)" class="w-full py-2 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 text-xs font-extrabold">طلب حماية التخزين الدائم</button>` : ''}
        ${storageStatus.supported ? `
          <div class="space-y-1">
            <div class="flex justify-between text-[11px] text-slate-500"><span>المستخدم / الحصة التقديرية</span><span class="en-text font-bold">${formatBytes(storageStatus.usage)} / ${formatBytes(storageStatus.quota)} (${pct}%)</span></div>
            <div class="w-full h-2.5 rounded-full bg-slate-200 dark:bg-[#1c2840] overflow-hidden"><div class="h-full bg-teal-500" style="width:${pct}%"></div></div>
          </div>
        ` : `<div class="text-[11px] text-slate-400">ميزة تقدير المساحة غير مدعومة في هذا المتصفح.</div>`}
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-center">
        <div class="p-3.5 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a]">
          <div class="text-[11px] text-slate-400 font-bold">البيانات النصية</div>
          <div class="en-text text-lg font-extrabold text-teal-400 mt-1">${formatBytes(textBytes)}</div>
        </div>
        <div class="p-3.5 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a]">
          <div class="text-[11px] text-slate-400 font-bold">الصوتيات المرفوعة</div>
          <div class="en-text text-lg font-extrabold text-indigo-400 mt-1">${audioList.length} • ${formatBytes(audioBytes)}</div>
        </div>
        <div class="p-3.5 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a]">
          <div class="text-[11px] text-slate-400 font-bold">كاش النطق الصوتي</div>
          <div class="en-text text-lg font-extrabold text-emerald-400 mt-1">${ttsCacheStats.count} • ${formatBytes(ttsCacheStats.bytes)}</div>
        </div>
      </div>

      <div class="space-y-2">
        <button onclick="refreshAudioList(); refreshTtsCacheIndex(); checkStorageStatus(false); showToast('تم تحديث القياسات ✓')" class="w-full py-3 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 text-xs font-extrabold">تحديث القياسات</button>
        <button onclick="clearTtsCacheOnly()" class="w-full py-3 rounded-xl bg-rose-500/10 text-rose-500 text-xs font-extrabold">مسح كاش النطق الصوتي فقط</button>
        <button onclick="clearUploadedAudioOnly()" class="w-full py-3 rounded-xl bg-rose-500/10 text-rose-500 text-xs font-extrabold">مسح الصوتيات المرفوعة فقط</button>
      </div>
    </div>
  `;
}

function syncCardsToNewState(targetIdSet = null) {
  ['sentences', 'words', 'tenses'].forEach(sec => {
    (items[sec] || []).forEach(it => {
      if (!targetIdSet || targetIdSet.has(it.id)) {
        it.status = 'new';
        it.inReview = false;
      }
    });
  });
  persistItems();
}

function executeResetStudyCardsOnly() {
  progressMap = {};
  syncCardsToNewState(null);
  statsSelectedCards.clear();
  studySession.active = false;
  reviewQueue = [];
  reviewIdx = 0;
  reviewFlipped = false;
  reviewUndoStack = [];
  if (typeof dictState === 'object' && dictState) { dictState.queue = []; dictState.idx = 0; }
  scheduleNextDueRefresh();
  persistProgress();
  closeModal();
  render();
  showToast('تم تصفير بطاقات الدراسة فقط مع الحفاظ على الأرشيف والصوتيات ✓');
  return true;
}

function executeResetAllProgress() {
  progressMap = {};
  syncCardsToNewState(null);
  stats = { streak: 0, lastStudyDate: '', reviewedToday: 0, newToday: 0, totalReviews: 0, history: {} };
  statsSelectedCards.clear();
  studySession.active = false;
  reviewQueue = [];
  reviewIdx = 0;
  reviewFlipped = false;
  reviewUndoStack = [];
  if (typeof dictState === 'object' && dictState) { dictState.queue = []; dictState.idx = 0; }
  scheduleNextDueRefresh();
  persistProgress();
  persistStats();
  closeModal();
  render();
  showToast('تم تصفير التقدّم والإحصاءات بالكامل دون حذف الأرشيف أو الصوتيات ✓');
  return true;
}

function openResetConfirmModal(mode) {
  const isAll = mode === 'all';
  const box = document.getElementById('modalBox');
  if (!box) return;
  box.innerHTML = `
    <div id="resetConfirmModal" class="space-y-4">
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <span class="w-9 h-9 rounded-xl ${isAll ? 'bg-rose-500/15 text-rose-500' : 'bg-amber-500/15 text-amber-500'} flex items-center justify-center text-lg">⚠️</span>
          <h3 class="font-extrabold text-sm sm:text-base ${isAll ? 'text-rose-600 dark:text-rose-400' : 'text-amber-600 dark:text-amber-300'}">${isAll ? 'تأكيد تصفير التقدّم بالكامل' : 'تأكيد تصفير بطاقات الدراسة فقط'}</h3>
        </div>
        <button type="button" id="btnCloseResetModal" onclick="closeModal()" class="w-8 h-8 rounded-lg bg-slate-100 dark:bg-[#1c2840] font-bold text-xs">✕</button>
      </div>
      <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200 dark:border-[#24324a] text-xs leading-relaxed space-y-1.5">
        ${isAll ? `
          <div class="font-bold text-rose-600 dark:text-rose-400">سيتم تنفيذ الآتي:</div>
          <div>• إعادة جميع بطاقات الدراسة إلى حالة جديدة (<span class="en-text">new</span>).</div>
          <div>• مسح جميع جداول ومواعيد المراجعة (<span class="en-text">progressMap</span>).</div>
          <div>• تصفير جميع عدّادات الإحصاءات والسلسلة اليومية بالكامل.</div>
        ` : `
          <div class="font-bold text-amber-600 dark:text-amber-300">سيتم تنفيذ الآتي:</div>
          <div>• إعادة جميع بطاقات الدراسة إلى حالة جديدة (<span class="en-text">new</span>).</div>
          <div>• مسح جداول ومواعيد المراجعة (<span class="en-text">progressMap</span>) مع بقاء عدّادات الإحصاءات العامة.</div>
        `}
        <div class="pt-1.5 border-t border-slate-200/70 dark:border-[#24324a] text-emerald-600 dark:text-emerald-400 font-bold">✓ لن يُحذف أي نص أو جملة أو محادثة أو ملف صوتي في IndexedDB.</div>
      </div>
      <div class="grid grid-cols-2 gap-2 text-xs font-extrabold">
        <button type="button" id="btnConfirmResetExec" onclick="${isAll ? 'executeResetAllProgress()' : 'executeResetStudyCardsOnly()'}" class="py-3 rounded-xl ${isAll ? 'bg-rose-500 text-white' : 'bg-amber-500 text-slate-950'}">نعم، نفّذ التصفير</button>
        <button type="button" id="btnCancelResetModal" onclick="closeModal()" class="py-3 rounded-xl bg-slate-200 dark:bg-[#1c2840]">إلغاء</button>
      </div>
    </div>
  `;
  document.getElementById('modalOverlay')?.classList.remove('hidden');
  pushNavOverlayHistory();
}

function resetStudyCardsOnly() {
  if (!confirm('هل تريد تصفير بطاقات الدراسة فقط؟\nسيتم إرجاع جميع البطاقات إلى حالة جديدة (status: new) وحذف جداول مراجعتها من progressMap، مع إبقاء النصوص والأرشيف والإحصاءات والصوتيات كما هي.')) return false;
  return executeResetStudyCardsOnly();
}

function resetAllProgress() {
  if (!confirm('هل تريد تصفير التقدّم والإحصاءات بالكامل؟\nسيتم تصفير حالة جميع البطاقات وجداول المراجعة وعدّادات الإحصاءات بالكامل، دون حذف الجمل أو الأرشيف أو الصوتيات.')) return false;
  return executeResetAllProgress();
}

function resetProgressByWindow(hours, label) {
  const cutoff = Date.now() - (hours * 3600 * 1000);
  const removedIds = new Set();
  Object.keys(progressMap).forEach(id => {
    const ts = progressMap[id]?.lastReviewed || progressMap[id]?.studiedAt;
    if (ts && ts >= cutoff) {
      delete progressMap[id];
      statsSelectedCards.delete(id);
      removedIds.add(id);
    }
  });
  if (!removedIds.size) {
    showToast(`لا توجد بطاقات مسجّلة وقت مراجعتها أو دراستها خلال ${label}.`, 3500);
    return;
  }
  syncCardsToNewState(removedIds);
  scheduleNextDueRefresh();
  persistProgress();
  render();
  showToast(`تمت إعادة ${removedIds.size} بطاقة من ${label} للدراسة ✓`);
}

function toggleStatsCardSelect(id) {
  if (statsSelectedCards.has(id)) statsSelectedCards.delete(id);
  else statsSelectedCards.add(id);
  render();
}

function resetSelectedStatsCards() {
  if (!statsSelectedCards.size) { showToast('حدّد بطاقة واحدة على الأقل أولاً.'); return; }
  const removedIds = new Set(statsSelectedCards);
  removedIds.forEach(id => delete progressMap[id]);
  statsSelectedCards.clear();
  syncCardsToNewState(removedIds);
  scheduleNextDueRefresh();
  persistProgress();
  render();
  showToast(`تم إرجاع ${removedIds.size} بطاقة للدراسة ✓`);
}

function renderStatsResetListHtml() {
  const studySections = ['sentences', 'words', 'tenses'];
  const reviewedEntries = [];
  studySections.forEach(sec => {
    (items[sec] || []).forEach(it => {
      if (progressMap[it.id]) reviewedEntries.push({ sec, item: it, p: progressMap[it.id] });
    });
  });
  const fq = statsResetFilter.trim().toLowerCase();
  const filteredReviewed = fq
    ? reviewedEntries.filter(x =>
        String(x.item.en || '').toLowerCase().includes(fq) ||
        String(x.item.msa || '').toLowerCase().includes(fq)
      )
    : reviewedEntries;

  return filteredReviewed.map(({ sec, item, p }) => {
    const checked = statsSelectedCards.has(item.id);
    return `
      <label class="flex items-center gap-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-[#131c2e] cursor-pointer text-xs">
        <input type="checkbox" ${checked?'checked':''} data-card-id="${escapeAttr(item.id)}" onchange="toggleStatsSelectFromEl(this)" class="accent-teal-500 w-4 h-4 shrink-0" />
        <div class="min-w-0 flex-1">
          <div class="en-text font-bold truncate">${escapeHtml(item.en)}</div>
          <div class="text-[10px] text-slate-400 truncate">${SECTION_META[sec]?.label || sec} • الاستحقاق: ${escapeHtml(formatProgressDue(p))}</div>
        </div>
      </label>
    `;
  }).join('') || `<div class="p-4 text-center text-xs text-slate-400">لا توجد بطاقات مُراجَعة حالياً.</div>`;
}

function updateStatsResetSearchResults(val) {
  statsResetFilter = val;
  const slot = document.getElementById('statsResetListSlot');
  if (slot) slot.innerHTML = renderStatsResetListHtml();
  else render();
}

function renderStats() {
  const studySections = ['sentences', 'words', 'tenses'];
  const totalItems = Object.values(items).reduce((s, a) => s + (a?.length || 0), 0);
  let totalStudyCards = 0;
  let newCardsCount = 0;
  let inReviewCount = 0;
  const perSectionStats = [];
  studySections.forEach(sec => {
    const list = items[sec] || [];
    let secStudied = 0;
    list.forEach(it => {
      totalStudyCards += 1;
      if (isCardNew(it)) newCardsCount += 1;
      else { inReviewCount += 1; secStudied += 1; }
    });
    perSectionStats.push({
      sec,
      label: SECTION_META[sec]?.label || sec,
      icon: SECTION_META[sec]?.icon || '📘',
      total: list.length,
      studied: secStudied
    });
  });
  const dueNowCount = getDueItems('all').length;
  const dialoguesCount = (items.dialogues || []).length;

  const reviewedEntriesCount = studySections.reduce((cnt, sec) => cnt + (items[sec] || []).filter(it => !!progressMap[it.id]).length, 0);

  return `
    <div id="statsReadOnlyView" class="space-y-4 animate-fade">
      <!-- Section 1: Today & Archive Summary (Read-Only) -->
      <section class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-3">
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <h2 class="font-extrabold text-sm">📅 ملخص اليوم والأرشيف</h2>
          <span class="en-text text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-teal-500/15 text-teal-600 dark:text-teal-400">${todayIso()}</span>
        </div>
        <div class="grid grid-cols-2 gap-2 text-xs font-bold">
          <div class="p-3 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200/70 dark:border-[#24324a] flex items-center justify-between">
            <span class="text-slate-500 dark:text-[#94a3b8]">بطاقات دُرست اليوم</span>
            <span class="text-base font-extrabold text-teal-500">${stats.newToday || 0}</span>
          </div>
          <div class="p-3 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200/70 dark:border-[#24324a] flex items-center justify-between">
            <span class="text-slate-500 dark:text-[#94a3b8]">مراجعات اليوم</span>
            <span class="text-base font-extrabold text-indigo-400">${stats.reviewedToday || 0}</span>
          </div>
        </div>
        <div class="grid grid-cols-3 gap-2 text-center">
          <div class="p-3 rounded-xl bg-sky-500/10 border border-sky-500/25">
            <div class="text-[11px] font-bold text-sky-600 dark:text-sky-300">الجديدة</div>
            <div id="statsNewCount" class="text-xl font-extrabold text-sky-600 dark:text-sky-400 mt-0.5">${newCardsCount}</div>
          </div>
          <div class="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25">
            <div class="text-[11px] font-bold text-emerald-600 dark:text-emerald-300">قيد المراجعة</div>
            <div id="statsInReviewCount" class="text-xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5">${inReviewCount}</div>
          </div>
          <div class="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25">
            <div class="text-[11px] font-bold text-rose-600 dark:text-rose-300">المستحقة</div>
            <div id="statsDueCount" class="text-xl font-extrabold text-rose-600 dark:text-rose-400 mt-0.5">${dueNowCount}</div>
          </div>
        </div>
        ${renderTrueRetentionBadgeHtml()}
        <div class="text-[11px] font-bold text-slate-500 dark:text-[#94a3b8] flex items-center justify-between pt-1 border-t border-slate-100 dark:border-[#24324a]">
          <span>إجمالي بطاقات الدراسة: ${totalStudyCards}</span>
          <span>المحادثات: ${dialoguesCount}</span>
        </div>
      </section>

      <!-- Section 2: General Statistics (Read-Only) -->
      <section class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-3">
        <h2 class="font-extrabold text-sm">📊 الإحصاءات العامة</h2>
        <div class="grid grid-cols-2 gap-3">
          <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200/70 dark:border-[#24324a]"><div class="text-xs text-slate-400">السلسلة اليومية</div><div id="statsStreakVal" class="text-2xl font-extrabold text-teal-400 mt-1">${stats.streak} يوم</div></div>
          <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200/70 dark:border-[#24324a]"><div class="text-xs text-slate-400">مراجعات اليوم</div><div id="statsReviewedTodayVal" class="text-2xl font-extrabold text-indigo-400 mt-1">${stats.reviewedToday}</div></div>
          <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200/70 dark:border-[#24324a]"><div class="text-xs text-slate-400">إجمالي المراجعات</div><div id="statsTotalReviewsVal" class="text-2xl font-extrabold text-emerald-400 mt-1">${stats.totalReviews}</div></div>
          <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-slate-200/70 dark:border-[#24324a]"><div class="text-xs text-slate-400">إجمالي المحتوى</div><div id="statsTotalItemsVal" class="text-2xl font-extrabold text-amber-400 mt-1">${totalItems}</div></div>
        </div>
      </section>

      <!-- Section 3: Read-Only Section Breakdown -->
      <section class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-2.5">
        <h2 class="font-extrabold text-sm">📚 تقدّم الأقسام</h2>
        ${perSectionStats.map(s => {
          const pct = s.total > 0 ? Math.round((s.studied / s.total) * 100) : 0;
          return `
            <div class="space-y-1 text-xs">
              <div class="flex items-center justify-between font-bold">
                <span>${s.icon} ${escapeHtml(s.label)}</span>
                <span class="en-text text-[11px] text-slate-500 dark:text-[#94a3b8]">${s.studied} / ${s.total} (${pct}%)</span>
              </div>
              <div class="w-full h-2 rounded-full bg-slate-100 dark:bg-[#1c2840] overflow-hidden">
                <div class="h-full bg-teal-500" style="width:${pct}%"></div>
              </div>
            </div>
          `;
        }).join('')}
      </section>

      <!-- Collapsed-by-default Reset Progress Section -->
      <details id="statsResetAccordion" class="rounded-2xl bg-rose-500/5 dark:bg-rose-950/20 border border-rose-500/35 overflow-hidden">
        <summary class="p-4 flex items-center justify-between gap-2 cursor-pointer font-extrabold text-sm text-rose-600 dark:text-rose-400">
          <span>⚠️ إعادة ضبط التقدّم</span>
          <span class="text-[11px] font-bold text-slate-400">عرض</span>
        </summary>
        <div class="px-4 pb-4 space-y-2.5 border-t border-rose-500/20 pt-3">
          <button type="button" id="btnResetStudyOnly" onclick="openResetConfirmModal('study')" class="w-full p-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-right transition text-xs font-extrabold text-amber-700 dark:text-amber-300">
            🔄 تصفير بطاقات الدراسة
          </button>

          <button type="button" id="btnResetAllProgress" onclick="openResetConfirmModal('all')" class="w-full p-3 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-right transition text-xs font-extrabold text-rose-600 dark:text-rose-400">
            🗑️ تصفير التقدّم بالكامل
          </button>

          <details class="rounded-xl bg-white/80 dark:bg-[#0b1220] border border-rose-500/25 p-3 space-y-3">
            <summary class="text-xs font-extrabold cursor-pointer text-slate-700 dark:text-slate-200">🎯 إرجاع جزئي (${reviewedEntriesCount})</summary>
            <div class="pt-2 space-y-3">
              <div class="grid grid-cols-3 gap-2 text-xs font-extrabold">
                <button type="button" onclick="resetProgressByWindow(1,'آخر ساعة')" class="py-2 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">آخر ساعة</button>
                <button type="button" onclick="resetProgressByWindow(24,'آخر يوم')" class="py-2 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">آخر يوم</button>
                <button type="button" onclick="resetProgressByWindow(168,'آخر أسبوع')" class="py-2 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">آخر أسبوع</button>
              </div>
              <div class="space-y-2">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-xs font-bold text-slate-500">تحديد بطاقات</span>
                  <button type="button" onclick="resetSelectedStatsCards()" class="px-3 py-1.5 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold">إرجاع (${statsSelectedCards.size})</button>
                </div>
                <input type="text" id="statsResetSearchInput" name="statsResetSearch" value="${escapeAttr(statsResetFilter)}" oninput="updateStatsResetSearchResults(this.value)" placeholder="ابحث عن بطاقة مُراجَعة..." class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-xs font-bold" />
                <div id="statsResetListSlot" class="max-h-52 overflow-y-auto space-y-1.5">
                  ${renderStatsResetListHtml()}
                </div>
              </div>
            </div>
          </details>
        </div>
      </details>
    </div>
  `;
}

function renderGlobalFavorites() {
  const all = [];
  Object.entries(items).forEach(([sec, arr]) => {
    (arr || []).filter(x => x.favorite).forEach(item => all.push({ sec, item }));
  });
  if (!all.length) return `<div class="p-8 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-center text-sm text-slate-500 font-bold">لا توجد عناصر في المفضّلة الشاملة بعد.</div>`;
  return `<div class="space-y-3 animate-fade">${all.map(({ sec, item }) => sec === 'dialogues' ? renderDialogueSummaryCard(item) : renderStudyCard(sec, item)).join('')}</div>`;
}

function renderPrivacy() {
  return `
    <div class="p-5 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-3 text-sm leading-relaxed animate-fade">
      <div class="font-extrabold text-base">🔒 الخصوصية والأمان</div>
      <p class="text-xs text-slate-600 dark:text-slate-300">تُحفظ جميع بياناتك التعليمية وتقدّمك في المراجعة والملفات الصوتية محلياً داخل متصفحك (localStorage و IndexedDB) ولا تُرسل إلى أي خادم خارجي.</p>
      <p class="text-xs text-slate-600 dark:text-slate-300">مفتاح Gemini API يُحفظ بشكل منفصل محلياً في <code>qabas_gemini_api_key</code> ويُستثنى تلقائياً من ملفات النسخ الاحتياطي JSON.</p>
    </div>
  `;
}


/*************************************************************************
 * 15. INIT & EVENT LISTENERS
 *************************************************************************/
/*************************************************************************
 * 14c. PWA INSTALL PROMPT (Android / Desktop Chrome-Edge + iOS Safari Hint)
 *************************************************************************/
function isAppRunningStandalone() {
  if (pwaInstalledConfirmed) return true;
  try {
    if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) return true;
    if (window.matchMedia && window.matchMedia('(display-mode: window-controls-overlay)').matches) return true;
    if (window.navigator && window.navigator.standalone === true) return true;
  } catch {}
  return false;
}

function isIosDevice() {
  try {
    const ua = navigator.userAgent || '';
    if (/iPad|iPhone|iPod/i.test(ua) && !window.MSStream) return true;
    if (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) return true;
  } catch {}
  return false;
}

function isInstallBannerDismissed() {
  try {
    return localStorage.getItem(LS_KEYS.installBannerDismissed) === '1';
  } catch {
    return false;
  }
}

function dismissPwaInstallBanner() {
  try { localStorage.setItem(LS_KEYS.installBannerDismissed, '1'); } catch {}
  renderPwaInstallBanner();
}

function renderPwaInstallBanner() {
  const slot = document.getElementById('pwaInstallBannerSlot');
  if (!slot) return;
  const isAllowedBannerView = currentView === 'home' || (currentView === 'settings' && !settingsSubPage);
  const canPromptOrIos = !!deferredInstallPrompt || isIosDevice();

  if (isAppRunningStandalone() || isInstallBannerDismissed() || !canPromptOrIos || !isAllowedBannerView) {
    slot.classList.add('hidden');
    slot.innerHTML = '';
    return;
  }

  slot.classList.remove('hidden');
  slot.innerHTML = `
    <div class="pwa-install-banner">
      <div class="flex items-center gap-2.5 min-w-0">
        <div class="w-9 h-9 rounded-xl bg-teal-500 text-slate-950 font-extrabold text-base flex items-center justify-center shrink-0">ق</div>
        <div class="min-w-0">
          <div class="text-xs font-extrabold truncate">ثبّت «قبس» على الشاشة الرئيسية</div>
          <div class="pwa-install-sub text-[11px] font-semibold truncate">وصول سريع وعمل كامل بدون إنترنت</div>
        </div>
      </div>
      <div class="flex items-center gap-1.5 shrink-0">
        <button type="button" id="btnBannerInstallPwa" onclick="triggerPwaInstall()" class="px-3 py-1.5 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold active:scale-95 transition">تثبيت التطبيق</button>
        <button type="button" onclick="dismissPwaInstallBanner()" aria-label="إغلاق شريط التثبيت" title="إغلاق" class="pwa-install-dismiss">✕</button>
      </div>
    </div>
  `;
}

function openIosInstallHintModal() {
  const box = document.getElementById('modalBox');
  if (!box) {
    showToast('اضغط زر المشاركة (Share) ثم اختر إضافة إلى الشاشة الرئيسية', 4500);
    return;
  }
  pushNavOverlayHistory();
  box.innerHTML = `
    <div id="iosInstallHintModal" class="space-y-4">
      <div class="flex items-center justify-between gap-2">
        <h3 class="font-extrabold text-sm sm:text-base">📲 تثبيت «قبس» على iPhone / iPad</h3>
        <button type="button" onclick="closeModal()" class="w-8 h-8 rounded-lg bg-slate-100 dark:bg-[#1c2840] font-bold text-xs">✕</button>
      </div>
      <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0b1220] border border-teal-500/35 text-xs font-bold leading-relaxed space-y-2">
        <div class="text-teal-600 dark:text-teal-400 text-sm font-extrabold">اضغط زر المشاركة (Share) ثم اختر إضافة إلى الشاشة الرئيسية</div>
        <div class="text-[11px] font-normal text-slate-500 dark:text-[#94a3b8]">١) اضغط أيقونة المشاركة <span class="en-text font-bold">[↑]</span> في شريط متصفح <span class="en-text">Safari</span>.</div>
        <div class="text-[11px] font-normal text-slate-500 dark:text-[#94a3b8]">٢) اختر <b>«إضافة إلى الشاشة الرئيسية»</b> (<span class="en-text">Add to Home Screen</span>) ثم اضغط <b>إضافة</b>.</div>
      </div>
      <button type="button" onclick="closeModal()" class="w-full py-3 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold">حسناً، فهمت</button>
    </div>
  `;
  document.getElementById('modalOverlay')?.classList.remove('hidden');
}

async function triggerPwaInstall() {
  if (isAppRunningStandalone()) {
    renderPwaInstallBanner();
    if (currentView === 'settings') render();
    showToast('التطبيق مثبّت بالفعل ✓');
    return;
  }

  if (deferredInstallPrompt) {
    const promptEvent = deferredInstallPrompt;
    deferredInstallPrompt = null;
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice && choice.outcome === 'accepted') {
        pwaInstalledConfirmed = true;
        try { localStorage.setItem(LS_KEYS.installBannerDismissed, '1'); } catch {}
      }
    } catch {}
    renderPwaInstallBanner();
    if (currentView === 'settings') render();
    return;
  }

  if (isIosDevice()) {
    openIosInstallHintModal();
    return;
  }

  showToast('من قائمة المتصفح (⋮) اختر «تثبيت التطبيق» أو «الإضافة إلى الشاشة الرئيسية»', 4200);
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  renderPwaInstallBanner();
  if (currentView === 'settings' && !settingsSubPage) {
    const activeTag = document.activeElement?.tagName;
    if (!['INPUT', 'TEXTAREA', 'SELECT'].includes(activeTag)) render();
  }
});

window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  pwaInstalledConfirmed = true;
  try { localStorage.setItem(LS_KEYS.installBannerDismissed, '1'); } catch {}
  renderPwaInstallBanner();
  if (currentView === 'settings') render();
  showToast('تم تثبيت «قبس» على الشاشة الرئيسية بنجاح ✓');
});

try {
  const standaloneMql = window.matchMedia && window.matchMedia('(display-mode: standalone)');
  if (standaloneMql && typeof standaloneMql.addEventListener === 'function') {
    standaloneMql.addEventListener('change', () => {
      renderPwaInstallBanner();
      if (currentView === 'settings') render();
    });
  }
} catch {}

function renderSwUpdateBanner() {
  const slot = document.getElementById('swUpdateBannerSlot');
  if (!slot) return;
  const waiting = swWaitingWorker || (swRegistrationRef && swRegistrationRef.waiting);
  const inActiveDrill = (currentView === 'globalReview' && reviewSessionActive) ||
    (currentView === 'section' && studySession && studySession.active) ||
    currentView === 'dictation';
  if (!waiting || swBannerDismissed || inActiveDrill) {
    slot.classList.add('hidden');
    slot.innerHTML = '';
    return;
  }
  slot.classList.remove('hidden');
  slot.innerHTML = `
    <div class="p-3 rounded-2xl bg-white dark:bg-[#131c2e] border border-teal-500/45 shadow-sm flex items-center justify-between gap-2 text-xs">
      <button type="button" id="btnBannerApplySwUpdate" onclick="applyWaitingServiceWorker()" class="flex-1 text-right font-extrabold text-teal-700 dark:text-teal-300 hover:underline">
        ✨ يتوفر تحديث جديد للتطبيق — تحديث الآن
      </button>
      <button type="button" onclick="dismissSwUpdateBanner()" aria-label="إخفاء التنبيه مؤقتاً" class="w-7 h-7 rounded-lg bg-slate-100 dark:bg-[#1c2840] text-slate-500 font-bold shrink-0">✕</button>
    </div>
  `;
}

function dismissSwUpdateBanner() {
  swBannerDismissed = true;
  renderSwUpdateBanner();
}

function onNewServiceWorkerWaiting(worker) {
  if (!worker) return;
  swWaitingWorker = worker;
  swBannerDismissed = false;
  renderSwUpdateBanner();
  updateAboutUpdateControlsDom();
  if (currentView === 'settings' && !settingsSubPage) {
    const activeTag = document.activeElement?.tagName;
    if (!['INPUT', 'TEXTAREA', 'SELECT'].includes(activeTag)) render();
  }
}

function applyWaitingServiceWorker() {
  const worker = swWaitingWorker || (swRegistrationRef && swRegistrationRef.waiting);
  if (!worker) {
    window.location.reload();
    return;
  }
  if (swUpdateReloading) return;
  swUpdateReloading = true;
  try {
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      window.location.reload();
    }, { once: true });
    worker.postMessage({ type: 'SKIP_WAITING' });
  } catch {
    swUpdateReloading = false;
  }
}

function trackServiceWorkerRegistration(reg) {
  if (!reg) return;
  swRegistrationRef = reg;
  if (reg.waiting && navigator.serviceWorker.controller) {
    onNewServiceWorkerWaiting(reg.waiting);
  }
  reg.addEventListener('updatefound', () => {
    const installing = reg.installing;
    if (!installing) return;
    installing.addEventListener('statechange', () => {
      if (installing.state === 'installed' && navigator.serviceWorker.controller) {
        onNewServiceWorkerWaiting(reg.waiting || installing);
      }
    });
  });
}

function registerServiceWorker() {
  try {
    if (!('serviceWorker' in navigator)) return;
    if (location.protocol !== 'http:' && location.protocol !== 'https:') return;
    const doRegister = () => {
      try {
        navigator.serviceWorker
          .register('./service-worker.js')
          .then(trackServiceWorkerRegistration)
          .catch(() => {});
      } catch {}
    };
    if (document.readyState === 'complete') doRegister();
    else window.addEventListener('load', doRegister, { once: true });
  } catch {}
}

function hideAppSplash() {
  const splash = document.getElementById('appSplash');
  if (!splash || splash.dataset.hiding === '1') return;
  splash.dataset.hiding = '1';
  const fadeOut = () => {
    splash.classList.add('splash-hide');
    setTimeout(() => { try { splash.remove(); } catch {} }, 230);
  };
  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(fadeOut);
  } else {
    fadeOut();
  }
}
setTimeout(hideAppSplash, 1200);

function initFileLaunchHandler() {
  try {
    if (!window.launchQueue || typeof window.launchQueue.setConsumer !== 'function') return;
    window.launchQueue.setConsumer(async (launchParams) => {
      const files = launchParams && Array.isArray(launchParams.files) ? launchParams.files : [];
      if (!files.length) return;
      for (const handle of files) {
        try {
          if (!handle || typeof handle.getFile !== 'function') continue;
          const file = await handle.getFile();
          if (!file) continue;
          const name = String(file.name || 'imported.json');
          const text = await file.text();
          if (typeof importBackupJsonText === 'function') {
            importBackupJsonText(text, name);
          } else {
            showToast('تعذّر تشغيل مستورد JSON حالياً.');
          }
        } catch {
          showToast('تعذّر فتح ملف JSON المحدّد.');
        }
      }
    });
  } catch {}
}

async function checkPendingSharedJson() {
  try {
    const params = new URLSearchParams(window.location.search || '');
    const isSharedFlag = params.get('shared') === '1';
    if (!isSharedFlag || typeof caches === 'undefined') return;

    const cleanUrl = `${window.location.pathname}${window.location.hash || ''}`;
    try { history.replaceState(null, '', cleanUrl); } catch {}

    const cache = await caches.open('qabas-share-target-v1');
    const cachedRes = await cache.match('./__qabas_shared_json__');
    if (!cachedRes) return;
    await cache.delete('./__qabas_shared_json__');

    const rawName = cachedRes.headers.get('X-Qabas-Share-Filename') || 'shared.json';
    let fileName = 'shared.json';
    try { fileName = decodeURIComponent(rawName); } catch { fileName = rawName; }
    const text = await cachedRes.text();
    if (text && typeof importBackupJsonText === 'function') {
      importBackupJsonText(text, fileName);
    }
  } catch {
    showToast('تعذّر استيراد الملف المُشارك.');
  }
}

window.addEventListener('DOMContentLoaded', () => {
  registerServiceWorker();
  initBackHistoryGuard();
  initOverlayInertObserver();
  applyTheme();
  updateDrawerProfileUi();
  TTSEngine.init();
  if ('speechSynthesis' in window) {
    ensureWebVoices();
    try { window.speechSynthesis.addEventListener('voiceschanged', () => { refreshWebVoices(); updateVoicePanel(); }); } catch {}
  }
  initIndexedDB();
  loadPregenAudioMap();
  checkStorageStatus(true);
  updateOnlinePill();
  window.addEventListener('online', updateOnlinePill);
  window.addEventListener('offline', updateOnlinePill);

  const gAudio = document.getElementById('globalAudioEl');
  if (gAudio) {
    gAudio.ontimeupdate = () => {
      const curEl = document.getElementById('miniCurTime');
      const durEl = document.getElementById('miniDurTime');
      const seekEl = document.getElementById('miniSeekBar');
      if (curEl) curEl.textContent = formatTime(gAudio.currentTime);
      if (durEl) durEl.textContent = formatTime(gAudio.duration);
      if (seekEl && gAudio.duration > 0) seekEl.value = Math.round((gAudio.currentTime / gAudio.duration) * 100);
    };
    gAudio.onended = () => {
      miniAudioRepeatCount += 1;
      if (miniAudioRepeatCount < 10) {
        const repEl = document.getElementById('miniAudioRepeat');
        if (repEl) repEl.textContent = `تكرار: ${miniAudioRepeatCount} / 10`;
        gAudio.currentTime = 0;
        gAudio.play().catch(() => {});
      } else {
        const playBtn = document.getElementById('miniPlayBtn');
        if (playBtn) playBtn.textContent = '▶';
      }
    };
  }

  document.addEventListener('keydown', (e) => {
    if (typeof isWordPopoverOpen === 'function' && isWordPopoverOpen()) return;
    if (document.activeElement && document.activeElement.classList && document.activeElement.classList.contains('qabas-linked-word')) return;
    if (currentView !== 'globalReview' && !(currentView === 'section' && currentSectionTab === 'review')) return;
    if (currentView === 'globalReview' && !reviewSessionActive) return;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
    const entry = reviewQueue[reviewIdx];
    if (!entry) return;
    if (e.code === 'Space') { e.preventDefault(); if (!reviewFlipped) flipReviewCard(true); else { reviewFlipped = false; render(); } }
    else if (e.key === 'z' || e.key === 'Z') { undoLastReview(); }
    else if (reviewFlipped && ['1', '2', '3', '4'].includes(e.key)) { applySm2(entry.item.id, Number(e.key)); }
  });

  initLinkedWordDelegation();
  scheduleNextDueRefresh();
  render();
  hideAppSplash();
  initFileLaunchHandler();
  checkPendingSharedJson();
  if (typeof canAutoProbeLocalServer === 'function' && canAutoProbeLocalServer({ startup: true })) {
    checkLocalTts(false, { startup: true }).then((ok) => {
      if (ok) checkAutoImports({ startup: true });
    });
  }
  if (navigator.onLine) checkUpdatesAndPacks(true);
});

/*************************************************************************
 * LIVE CARD LINKING (Phase 2) — QUICK WORD POPOVER & EVENT DELEGATION
 *************************************************************************/
let _linkedWordDelegationBound = false;

function isWordPopoverOpen() {
  const el = document.getElementById('qabasWordPopoverBackdrop');
  return !!(el && !el.classList.contains('hidden'));
}

function closeWordPopover() {
  const el = document.getElementById('qabasWordPopoverBackdrop');
  if (!el || el.classList.contains('hidden')) return false;
  el.classList.add('hidden');
  el.innerHTML = '';
  return true;
}

function openWordQuickPopover(wordId) {
  const wordItem = (typeof getWordItemById === 'function')
    ? getWordItemById(wordId)
    : (items?.words || []).find(w => w && String(w.id) === String(wordId));
  if (!wordItem) return;

  let backdrop = document.getElementById('qabasWordPopoverBackdrop');
  if (!backdrop) {
    backdrop = document.createElement('div');
    backdrop.id = 'qabasWordPopoverBackdrop';
    backdrop.className = 'qabas-word-popover-backdrop hidden';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-label', 'معاينة الكلمة');
    backdrop.addEventListener('click', (ev) => {
      if (ev.target === backdrop) closeWordPopover();
    });
    document.body.appendChild(backdrop);
  }

  const { primary } = resolveCardMeanings(wordItem);
  const msaText = String(primary.msa || wordItem.msa || '').trim();
  const iraqiText = String(primary.iraqi || wordItem.iraqi || '').trim();
  const pronArText = (settings.showPronAr !== false && wordItem.pronAr) ? String(wordItem.pronAr).trim() : '';

  backdrop.innerHTML = `
    <div class="qabas-word-popover-sheet animate-fade" dir="rtl">
      <div class="flex items-start justify-between gap-2">
        <div class="min-w-0 flex-1 space-y-1">
          <div class="en-text text-xl font-extrabold text-slate-900 dark:text-white text-left break-words" dir="ltr">${escapeHtml(wordItem.en)}</div>
          <div class="flex items-center gap-1.5 flex-wrap">
            ${wordItem.pos ? `<span class="en-text px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/15 text-indigo-500">${escapeHtml(wordItem.pos)}</span>` : ''}
            ${wordItem.level ? `<span class="en-text px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-teal-500/15 text-teal-600 dark:text-teal-400 border border-teal-500/25">${escapeHtml(wordItem.level)}</span>` : ''}
          </div>
        </div>
        <button type="button" onclick="closeWordPopover()" class="w-8 h-8 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-slate-600 dark:text-slate-300 font-extrabold text-sm shrink-0" aria-label="إغلاق">×</button>
      </div>

      <div class="space-y-1 text-sm pt-1">
        ${msaText ? `<div class="font-bold text-slate-800 dark:text-slate-100 leading-snug">${escapeHtml(msaText)}</div>` : ''}
        ${iraqiText ? `<div class="text-xs text-teal-600 dark:text-teal-400 font-semibold leading-snug">العامية: ${escapeHtml(iraqiText)}</div>` : ''}
        ${pronArText ? `<div class="pron-ar-hint text-[11px] text-slate-400 dark:text-[#94a3b8]/85 leading-relaxed pt-0.5">النطق: ${escapeHtml(pronArText)}</div>` : ''}
      </div>

      <div class="grid grid-cols-2 gap-2 pt-2">
        <button type="button" data-tts-id="${escapeAttr(wordItem.id)}" data-tts-text="${escapeAttr(wordItem.en)}" onclick="speakFromBtn(this)" class="min-h-[42px] px-3 py-2 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 text-xs font-extrabold active:scale-[0.98] transition">🔊 استماع</button>
        <button type="button" data-open-word-id="${escapeAttr(wordItem.id)}" onclick="openLinkedWordCard(this.getAttribute('data-open-word-id'))" class="min-h-[42px] px-3 py-2 rounded-xl bg-teal-500 text-slate-950 text-xs font-extrabold active:scale-[0.98] transition">📖 فتح بطاقة الكلمة</button>
      </div>
    </div>
  `;

  backdrop.classList.remove('hidden');
}

function openLinkedWordCard(wordId) {
  closeWordPopover();
  const wordItem = (typeof getWordItemById === 'function')
    ? getWordItemById(wordId)
    : (items?.words || []).find(w => w && String(w.id) === String(wordId));
  if (!wordItem) {
    showToast('تعذّر العثور على بطاقة الكلمة.');
    return;
  }

  // Keep current studySession index fresh on top of navStack before navigating away
  if (navStack.length && studySession && studySession.active) {
    const top = navStack[navStack.length - 1];
    if (top && top.view === 'section' && top.params && top.params.studySessionActive) {
      top.params.studySessionIdx = Number(studySession.idx) || 0;
      top.params.studySessionQueueIds = Array.isArray(studySession.queueIds) ? studySession.queueIds.slice() : null;
      top.params.studySessionOrder = studySession.order || studyOrder;
    }
  }

  stopAutoListen();
  stopDialogueSequence(false);
  if (typeof cleanupSpeechOnCardChange === 'function') cleanupSpeechOnCardChange();
  if (typeof TTSEngine !== 'undefined' && TTSEngine && typeof TTSEngine.stop === 'function') {
    TTSEngine.stop();
  }

  const resolvedGroup = (typeof resolveWordGroup === 'function') ? resolveWordGroup(wordItem) : (wordItem.group || '');
  const wordTopic = String(wordItem.topic || 'عام').trim() || 'عام';

  currentView = 'section';
  currentSection = 'words';
  currentSectionTab = 'study';
  studyModeView = 'topics';
  activeWordGroup = resolvedGroup || null;
  activeWordLevel = null;
  settingsSubPage = null;
  returnToSettings = false;
  studySession = {
    active: true,
    sec: 'words',
    group: resolvedGroup || '',
    topic: wordTopic,
    order: studyOrder,
    queueIds: [wordItem.id],
    idx: 0
  };

  pushNavState();
  render();
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function openLinkedArchiveCard(sec, itemId) {
  if (!itemId) return;
  if (sec === 'words') {
    openLinkedWordCard(itemId);
    return;
  }
  const found = (typeof getArchiveItemById === 'function') ? getArchiveItemById(itemId) : null;
  const targetSec = (found && found.sec) ? found.sec : sec;
  const item = found ? found.item : (Array.isArray(items?.[targetSec]) ? items[targetSec].find(x => x && String(x.id) === String(itemId)) : null);
  if (!item) {
    showToast('تعذّر العثور على البطاقة المرتبطة.');
    return;
  }
  if (targetSec === 'words') {
    openLinkedWordCard(item.id);
    return;
  }

  closeWordPopover();
  stopAutoListen();
  stopDialogueSequence(false);
  if (typeof cleanupSpeechOnCardChange === 'function') cleanupSpeechOnCardChange();
  if (typeof TTSEngine !== 'undefined' && TTSEngine && typeof TTSEngine.stop === 'function') {
    TTSEngine.stop();
  }

  settingsSubPage = null;
  returnToSettings = false;

  if (targetSec === 'dialogues') {
    currentView = 'section';
    currentSection = 'dialogues';
    currentSectionTab = 'study';
    activeDialogueGroup = (typeof resolveDialogueGroup === 'function') ? resolveDialogueGroup(item) : (item.group || null);
    activeDialogueId = item.id;
    studySession = { active: false, sec: 'dialogues', group: '', topic: '', order: studyOrder, queueIds: [], idx: 0 };
  } else {
    const resolvedGroup = (typeof resolveSentenceGroup === 'function') ? resolveSentenceGroup(item) : (item.group || '');
    const sentTopic = String(item.topic || 'عام').trim() || 'عام';
    currentView = 'section';
    currentSection = 'sentences';
    currentSectionTab = 'study';
    studyModeView = 'topics';
    activeDialogueId = null;
    studySession = {
      active: true,
      sec: 'sentences',
      group: resolvedGroup || '',
      topic: sentTopic,
      order: studyOrder,
      queueIds: [item.id],
      idx: 0
    };
  }

  pushNavState();
  render();
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function initLinkedWordDelegation() {
  if (_linkedWordDelegationBound) return;
  _linkedWordDelegationBound = true;

  document.addEventListener('click', (e) => {
    const target = e.target;
    const linked = target && target.closest ? target.closest('.qabas-linked-word') : null;
    if (!linked) return;
    if (linked.closest('.shadow-blur')) return;
    e.preventDefault();
    e.stopPropagation();
    const wid = linked.getAttribute('data-word-id');
    if (wid) openWordQuickPopover(wid);
  }, true);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isWordPopoverOpen()) {
      e.preventDefault();
      e.stopPropagation();
      closeWordPopover();
      return;
    }
    if (e.key === 'Enter' || e.key === ' ' || e.code === 'Space') {
      const target = e.target;
      const linked = target && target.closest ? target.closest('.qabas-linked-word') : null;
      if (!linked || linked.closest('.shadow-blur')) return;
      e.preventDefault();
      e.stopPropagation();
      const wid = linked.getAttribute('data-word-id');
      if (wid) openWordQuickPopover(wid);
    }
  });
}
