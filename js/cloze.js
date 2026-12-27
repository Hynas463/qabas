/*************************************************************************
 * QABAS — OFFLINE CLOZE FILL-IN-THE-BLANK ACTIVITY (Isolated Practice Sub-Mode)
 *         Does not touch SM-2 (ts-fsrs), progressMap, or Supabase sync.
 *************************************************************************/
(function () {
  const CLOZE_ROUND_SIZE = 5;
  const MIN_WORDS = 4;
  const MAX_WORDS = 12;
  const MAX_OPTIONS = 4;

  const STOP_WORDS = new Set([
    'the', 'a', 'an', 'is', 'are', 'was', 'were', 'am', 'be', 'been', 'being',
    'to', 'of', 'in', 'on', 'at', 'and', 'or', 'but', 'for', 'with', 'from',
    'by', 'as', 'if', 'so', 'up', 'no', 'not', 'do', 'does', 'did',
    'i', 'you', 'he', 'she', 'it', 'we', 'they',
    'me', 'him', 'her', 'us', 'them',
    'my', 'your', 'his', 'its', 'our', 'their',
    'this', 'that', 'these', 'those'
  ]);

  const clozeState = {
    initialized: false,
    questions: [], // [{ id, en, ar, before, answer, after, options }]
    index: 0,
    selectedIndex: null,
    answered: false,
    correctCount: 0,
    mistakes: 0,
    completed: false
  };

  function shuffleArray(arr) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  function extractArabicClue(item) {
    if (!item) return '';
    if (typeof resolveCardMeanings === 'function') {
      try {
        const res = resolveCardMeanings(item, {});
        const msa = String(res?.primary?.msa || '').trim();
        if (msa) return msa;
        const iraqi = String(res?.primary?.iraqi || '').trim();
        if (iraqi) return iraqi;
      } catch {}
    }
    return String(item.ar || item.msa || item.meaning || '').trim();
  }

  function tokenizeEnglishWords(sentence) {
    const tokens = [];
    const regex = /[A-Za-z]+(?:'[A-Za-z]+)?/g;
    let match;
    while ((match = regex.exec(sentence)) !== null) {
      tokens.push({
        word: match[0],
        lower: match[0].toLowerCase(),
        start: match.index,
        end: match.index + match[0].length
      });
    }
    return tokens;
  }

  function matchWordCasing(candidate, template) {
    if (!candidate) return '';
    if (template.length > 1 && template === template.toUpperCase() && template !== template.toLowerCase()) {
      return candidate.toUpperCase();
    }
    const first = template.charAt(0);
    const rest = template.slice(1);
    if (first === first.toUpperCase() && first !== first.toLowerCase() && rest === rest.toLowerCase()) {
      return candidate.charAt(0).toUpperCase() + candidate.slice(1).toLowerCase();
    }
    return candidate.toLowerCase();
  }

  function collectLocalSentences(applyPracticeFilters = true) {
    if (typeof items === 'undefined' || !items) return [];
    const sources = ['sentences', 'tenses'];
    const seenEn = new Set();
    const list = [];

    for (let s = 0; s < sources.length; s++) {
      const arr = Array.isArray(items[sources[s]]) ? items[sources[s]] : [];
      for (let i = 0; i < arr.length; i++) {
        const it = arr[i];
        if (!it || !it.id) continue;
        if (typeof progressMap !== 'undefined' && progressMap[it.id]?.suspended) continue;
        if (applyPracticeFilters && typeof itemMatchesPracticeFilters === 'function' && !itemMatchesPracticeFilters(it)) continue;
        const en = String(it.en || '').replace(/\s+/g, ' ').trim();
        const ar = extractArabicClue(it);
        if (!en || !ar) continue;
        const tokens = tokenizeEnglishWords(en);
        if (tokens.length < MIN_WORDS || tokens.length > MAX_WORDS) continue;
        const key = en.toLowerCase();
        if (seenEn.has(key)) continue;
        seenEn.add(key);
        list.push({ id: String(it.id), en, ar, tokens });
      }
    }
    return list;
  }

  function pickTargetToken(tokens) {
    const strong = tokens.filter(t => t.word.length >= 4 && !STOP_WORDS.has(t.lower));
    if (strong.length > 0) {
      return strong[Math.floor(Math.random() * strong.length)];
    }
    const fallback = tokens.filter(t => t.word.length >= 3 && !STOP_WORDS.has(t.lower));
    if (fallback.length > 0) {
      return fallback[Math.floor(Math.random() * fallback.length)];
    }
    return null;
  }

  function buildWordBank(sentences) {
    const bank = new Map(); // lower -> lower
    for (let i = 0; i < sentences.length; i++) {
      const tokens = sentences[i].tokens;
      for (let j = 0; j < tokens.length; j++) {
        const t = tokens[j];
        if (t.word.length < 3 || STOP_WORDS.has(t.lower)) continue;
        if (!bank.has(t.lower)) {
          bank.set(t.lower, t.lower);
        }
      }
    }
    return Array.from(bank.values());
  }

  function pickDistractors(targetWord, sentenceTokens, wordBank) {
    const targetLower = targetWord.toLowerCase();
    const targetLen = targetWord.length;
    const excluded = new Set(sentenceTokens.map(t => t.lower));
    excluded.add(targetLower);

    const needed = MAX_OPTIONS - 1;
    const chosen = [];
    const chosenLower = new Set([targetLower]);

    const addFromBucket = (predicate) => {
      if (chosen.length >= needed) return;
      const bucket = shuffleArray(wordBank.filter(w => !excluded.has(w) && !chosenLower.has(w) && predicate(w)));
      for (let i = 0; i < bucket.length && chosen.length < needed; i++) {
        const w = bucket[i];
        chosenLower.add(w);
        chosen.push(matchWordCasing(w, targetWord));
      }
    };

    // Prefer distractors with close character length for natural options
    addFromBucket(w => Math.abs(w.length - targetLen) <= 2);
    addFromBucket(w => Math.abs(w.length - targetLen) <= 4);
    addFromBucket(() => true);

    return chosen;
  }

  function startClozeRound(shouldRender = true) {
    const sentences = collectLocalSentences(true);
    const allSentences = sentences.length >= 10 ? sentences : collectLocalSentences(false);
    const wordBank = buildWordBank(allSentences);
    const roundSize = typeof getPracticeRoundSize === 'function' ? getPracticeRoundSize() : CLOZE_ROUND_SIZE;
    const shuffled = shuffleArray(sentences);
    const questions = [];

    for (let i = 0; i < shuffled.length && questions.length < roundSize; i++) {
      const entry = shuffled[i];
      const target = pickTargetToken(entry.tokens);
      if (!target) continue;
      const distractors = pickDistractors(target.word, entry.tokens, wordBank);
      if (distractors.length < 2) continue;

      const options = shuffleArray([target.word, ...distractors]);
      questions.push({
        id: entry.id,
        en: entry.en,
        ar: entry.ar,
        before: entry.en.slice(0, target.start),
        answer: target.word,
        after: entry.en.slice(target.end),
        options
      });
    }

    clozeState.initialized = true;
    clozeState.questions = questions;
    clozeState.index = 0;
    clozeState.selectedIndex = null;
    clozeState.answered = false;
    clozeState.correctCount = 0;
    clozeState.mistakes = 0;
    clozeState.completed = false;

    if (shouldRender && typeof render === 'function') {
      render();
    }
  }

  function ensureClozeRound() {
    if (!clozeState.initialized || clozeState.questions.length === 0) {
      startClozeRound(false);
    }
  }

  function selectClozeOption(optIndex) {
    if (clozeState.completed || clozeState.answered) return;
    const q = clozeState.questions[clozeState.index];
    if (!q || !Array.isArray(q.options)) return;
    const idx = Number(optIndex);
    if (!Number.isInteger(idx) || idx < 0 || idx >= q.options.length) return;

    const picked = q.options[idx];
    const isCorrect = picked.toLowerCase() === q.answer.toLowerCase();

    clozeState.selectedIndex = idx;
    clozeState.answered = true;
    if (isCorrect) {
      clozeState.correctCount += 1;
      if (window.QabasSfx) window.QabasSfx.success();
    } else {
      clozeState.mistakes += 1;
      if (window.QabasSfx) window.QabasSfx.error();
    }

    if (typeof render === 'function') render();
  }

  function handleClozeOptionBtn(btn) {
    if (!btn) return;
    const raw = btn.getAttribute('data-cloze-opt');
    if (raw === null) return;
    selectClozeOption(Number(raw));
  }

  function nextClozeQuestion() {
    if (!clozeState.answered || clozeState.completed) return;
    if (clozeState.index + 1 >= clozeState.questions.length) {
      clozeState.completed = true;
      if (typeof recordDailyActivity === 'function') recordDailyActivity(1);
      if (window.QabasSfx) window.QabasSfx.complete();
    } else {
      clozeState.index += 1;
      clozeState.selectedIndex = null;
      clozeState.answered = false;
      if (window.QabasSfx) window.QabasSfx.tap();
    }
    if (typeof render === 'function') render();
  }

  function renderClozeTab() {
    ensureClozeRound();

    const switcherHtml = typeof renderPracticeModeSwitcher === 'function' ? renderPracticeModeSwitcher() : '';
    const total = clozeState.questions.length;

    if (total === 0) {
      return `
        <div class="animate-fade space-y-4">
          ${switcherHtml}
          <section class="qabas-cloze-surface p-6 rounded-2xl text-center space-y-3">
            <div class="text-3xl" aria-hidden="true">🧩</div>
            <div class="text-sm font-extrabold">لا توجد جمل كافية لنشاط أكمل الفراغ</div>
            <div class="text-xs qabas-cloze-muted">تحتاج إلى بضع جمل إنجليزية قصيرة (4–12 كلمة) مع ترجمتها العربية لتبدأ الجولة.</div>
            <button type="button" onclick="navigate('home')" class="qabas-match-secondary px-4 py-2.5 rounded-xl text-xs font-extrabold">📖 الذهاب لتبويب الدراسة</button>
          </section>
        </div>
      `;
    }

    if (clozeState.completed) {
      const perfect = clozeState.mistakes === 0;
      return `
        <div class="animate-fade space-y-4">
          ${switcherHtml}
          <section class="qabas-cloze-surface p-7 rounded-2xl text-center space-y-3.5">
            <div class="text-4xl" aria-hidden="true">🎉</div>
            <div class="text-base font-black">أحسنت! أنهيت جولة أكمل الفراغ</div>
            <div class="text-xs qabas-cloze-muted">
              النتيجة: ${clozeState.correctCount} من ${total}${perfect ? ' • إجابات كاملة بدون أخطاء!' : ` • أخطاء: ${clozeState.mistakes}`}
            </div>
            <div class="pt-1 flex items-center justify-center gap-2 flex-wrap">
              <button type="button" id="clozeNewRoundBtn" onclick="startClozeRound(true)" class="qabas-match-primary px-5 py-2.5 rounded-xl text-xs font-extrabold">
                🔄 جولة جديدة
              </button>
            </div>
          </section>
        </div>
      `;
    }

    const q = clozeState.questions[clozeState.index];
    const stepNum = clozeState.index + 1;
    const isLast = stepNum >= total;
    const canSpeak = typeof TTSEngine !== 'undefined' && TTSEngine && typeof TTSEngine.speak === 'function';

    const sentenceHtml = clozeState.answered
      ? `${escapeHtml(q.before)}<span class="qabas-cloze-reveal">${escapeHtml(q.answer)}</span>${escapeHtml(q.after)}`
      : `${escapeHtml(q.before)}<span class="qabas-cloze-blank" aria-label="فراغ">_____</span>${escapeHtml(q.after)}`;

    const optionsHtml = q.options.map((opt, idx) => {
      const isCorrectOpt = opt.toLowerCase() === q.answer.toLowerCase();
      const isSelected = clozeState.selectedIndex === idx;
      let stateClass = '';
      if (clozeState.answered) {
        if (isCorrectOpt) stateClass = ' is-correct';
        else if (isSelected) stateClass = ' is-wrong';
        else stateClass = ' is-dimmed';
      }
      return `
        <button type="button"
                data-cloze-opt="${idx}"
                onclick="handleClozeOptionBtn(this)"
                ${clozeState.answered ? 'disabled' : ''}
                aria-pressed="${isSelected ? 'true' : 'false'}"
                class="qabas-cloze-option rounded-xl${stateClass}">
          <span dir="ltr" class="qabas-cloze-opt-text en-text">${escapeHtml(opt)}</span>
        </button>
      `;
    }).join('');

    const isPickedCorrect = clozeState.answered && clozeState.selectedIndex !== null &&
      q.options[clozeState.selectedIndex].toLowerCase() === q.answer.toLowerCase();

    const feedbackHtml = clozeState.answered ? `
      <div class="qabas-cloze-feedback ${isPickedCorrect ? 'is-correct' : 'is-wrong'} rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 flex-wrap">
        <span class="text-xs font-extrabold">
          ${isPickedCorrect ? '✓ إجابة صحيحة!' : `✕ الإجابة الصحيحة: <span dir="ltr" class="en-text">${escapeHtml(q.answer)}</span>`}
        </span>
        ${canSpeak ? `
          <button type="button"
                  id="clozeSpeakBtn"
                  data-tts-id="${escapeAttr(q.id)}"
                  data-tts-text="${escapeAttr(q.en)}"
                  onclick="speakFromBtn(this)"
                  class="qabas-match-secondary px-3 py-1.5 rounded-xl text-[11px] font-extrabold min-h-[36px]">
            🔊 استماع
          </button>
        ` : ''}
      </div>
      <div class="pt-1 flex justify-end">
        <button type="button"
                id="clozeNextBtn"
                onclick="nextClozeQuestion()"
                class="qabas-match-primary px-5 py-2.5 rounded-xl text-xs font-extrabold w-full sm:w-auto">
          ${isLast ? 'إنهاء الجولة ✓' : 'التالي ←'}
        </button>
      </div>
    ` : '';

    return `
      <div class="animate-fade space-y-3.5">
        ${switcherHtml}

        <div class="flex items-center justify-between gap-2 text-xs font-bold qabas-cloze-muted">
          <span>أكمل الفراغ • <span class="qabas-match-accent">${stepNum} / ${total}</span></span>
          <button type="button" onclick="startClozeRound(true)" class="qabas-match-secondary px-3 py-1.5 rounded-xl text-[11px] font-extrabold min-h-[36px]">
            🔄 جولة جديدة
          </button>
        </div>

        <section class="qabas-cloze-surface p-4 sm:p-5 rounded-2xl space-y-4">
          <div class="space-y-2 text-center">
            <div class="text-[11px] font-bold qabas-cloze-muted">المعنى العربي (دليل)</div>
            <div class="text-sm sm:text-base font-extrabold leading-relaxed">${escapeHtml(q.ar)}</div>
          </div>

          <div dir="ltr" class="qabas-cloze-sentence en-text rounded-xl px-3.5 py-3.5 text-center">
            ${sentenceHtml}
          </div>

          <div dir="ltr" class="qabas-cloze-options" role="group" aria-label="خيارات إكمال الفراغ">
            ${optionsHtml}
          </div>

          ${feedbackHtml}
        </section>
      </div>
    `;
  }

  window.startClozeRound = startClozeRound;
  window.ensureClozeRound = ensureClozeRound;
  window.selectClozeOption = selectClozeOption;
  window.handleClozeOptionBtn = handleClozeOptionBtn;
  window.nextClozeQuestion = nextClozeQuestion;
  window.renderClozeTab = renderClozeTab;
})();
