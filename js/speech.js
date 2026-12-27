/*************************************************************************
 * QABAS SPEECH & LOCAL SHADOWING RECORDER MODULE (v1.8.3)
 * Isolated, swappable browser SpeechRecognition + in-memory MediaRecorder
 *************************************************************************/
(function (global) {
  'use strict';

  const SpeechRecCtor = global.SpeechRecognition || global.webkitSpeechRecognition || null;
  const EMPTY_SPEECH_MSG = 'لم يُلتقط كلام — جرّب التحدث بوضوح أو الاقتراب من الميكروفون';

  let activeRec = null;
  let activeRecSilenceTimer = null;
  let activeRecMaxTimer = null;
  let activeRecCommitFallback = null;

  // In-memory local recorder state (Blob URLs only, never uploaded)
  let mediaRecorder = null;
  let mediaStream = null;
  let mediaChunks = [];
  let activeRecKey = '';
  let lastRecordedKey = '';
  let replayAudio = null;
  let abRunId = 0;
  let micPermissionDenied = false;
  const recordingUrls = new Map(); // key -> blobUrl

  // Live waveform visualizer state (Web Audio API AnalyserNode + Canvas)
  let waveRafId = 0;
  let waveAudioCtx = null;
  let waveAnalyser = null;
  let waveSource = null;
  let waveOwnStream = null;
  let waveSessionId = 0;

  const CONTRACTIONS = {
    "i'm": 'i am', "im": 'i am',
    "you're": 'you are', "youre": 'you are',
    "he's": 'he is', "hes": 'he is',
    "she's": 'she is', "shes": 'she is',
    "it's": 'it is',
    "we're": 'we are',
    "they're": 'they are', "theyre": 'they are',
    "that's": 'that is', "thats": 'that is',
    "there's": 'there is', "theres": 'there is',
    "here's": 'here is', "heres": 'here is',
    "what's": 'what is', "whats": 'what is',
    "who's": 'who is', "whos": 'who is',
    "how's": 'how is', "hows": 'how is',
    "where's": 'where is', "wheres": 'where is',
    "let's": 'let us', "lets": 'let us',
    "i've": 'i have', "ive": 'i have',
    "you've": 'you have', "youve": 'you have',
    "we've": 'we have', "weve": 'we have',
    "they've": 'they have', "theyve": 'they have',
    "who've": 'who have', "could've": 'could have', "couldve": 'could have',
    "would've": 'would have', "wouldve": 'would have',
    "should've": 'should have', "shouldve": 'should have',
    "might've": 'might have', "must've": 'must have',
    "i'll": 'i will', "you'll": 'you will', "youll": 'you will',
    "he'll": 'he will', "she'll": 'she will', "we'll": 'we will',
    "they'll": 'they will', "theyll": 'they will', "it'll": 'it will',
    "that'll": 'that will', "there'll": 'there will',
    "i'd": 'i would', "you'd": 'you would', "youd": 'you would',
    "he'd": 'he would', "she'd": 'she would', "we'd": 'we would',
    "they'd": 'they would', "theyd": 'they would', "it'd": 'it would',
    "don't": 'do not', "dont": 'do not',
    "doesn't": 'does not', "doesnt": 'does not',
    "didn't": 'did not', "didnt": 'did not',
    "can't": 'can not', "cant": 'can not', "cannot": 'can not',
    "won't": 'will not', "wont": 'will not',
    "isn't": 'is not', "isnt": 'is not',
    "aren't": 'are not', "arent": 'are not',
    "wasn't": 'was not', "wasnt": 'was not',
    "weren't": 'were not', "werent": 'were not',
    "haven't": 'have not', "havent": 'have not',
    "hasn't": 'has not', "hasnt": 'has not',
    "hadn't": 'had not', "hadnt": 'had not',
    "wouldn't": 'would not', "wouldnt": 'would not',
    "couldn't": 'could not', "couldnt": 'could not',
    "shouldn't": 'should not', "shouldnt": 'should not',
    "mustn't": 'must not', "mustnt": 'must not',
    "needn't": 'need not', "shan't": 'shall not',
    "ain't": 'am not', "aint": 'am not',
    "gonna": 'going to', "wanna": 'want to', "gotta": 'got to',
    "kinda": 'kind of', "sorta": 'sort of', "outta": 'out of',
    "lemme": 'let me', "gimme": 'give me', "dunno": 'do not know',
    "cuz": 'because', "coz": 'because', "y'all": 'you all', "yall": 'you all',
    "ma'am": 'madam'
  };

  const ORDINAL_WORDS = {
    '1st': ['first'], '2nd': ['second'], '3rd': ['third'], '4th': ['fourth'],
    '5th': ['fifth'], '6th': ['sixth'], '7th': ['seventh'], '8th': ['eighth'],
    '9th': ['ninth'], '10th': ['tenth'], '11th': ['eleventh'], '12th': ['twelfth'],
    '13th': ['thirteenth'], '14th': ['fourteenth'], '15th': ['fifteenth'],
    '16th': ['sixteenth'], '17th': ['seventeenth'], '18th': ['eighteenth'],
    '19th': ['nineteenth'], '20th': ['twentieth'],
    '21st': ['twenty', 'first'], '22nd': ['twenty', 'second'], '23rd': ['twenty', 'third'],
    '30th': ['thirtieth'], '31st': ['thirty', 'first'], '100th': ['hundredth']
  };

  const PROPER_NAME_ALIASES = {
    haider: ['haidar', 'hayder', 'haydar', 'hyder', 'heider', 'hider', 'header', 'haedr', 'hydar', 'hader', 'hi there', 'hide her'],
    hussein: ['hussain', 'husein', 'husain', 'hussien', 'hosein', 'hossein', 'hossain', 'husayn', 'hussayn', 'who saying', 'who sane'],
    hassan: ['hasan', 'hassen', 'hussan', 'hason', 'hasaan', 'hassaan'],
    abbas: ['abas', 'abbass', 'abbus', 'a bus', 'a boss'],
    karrar: ['karar', 'qarrar', 'qarar', 'carar', 'corrar', 'kerrar', 'kurrar', 'car are'],
    ali: ['ally', 'alee', 'alley', 'ollie', 'allie'],
    mustafa: ['mostafa', 'mustapha', 'mostapha', 'moustafa', 'moustapha', 'mustaffa', 'mustofa'],
    sadiq: ['sadeq', 'sadik', 'sadek', 'saddiq', 'saddik', 'sadique', 'sadeek', 'sadic', 'sadick'],
    zainab: ['zaynab', 'zeinab', 'zenab', 'zaineb', 'zayneb', 'zinab', 'zeynab'],
    fatima: ['fatimah', 'fatma', 'fatema', 'fatemah', 'fateema', 'fatimeh'],
    zahraa: ['zahra', 'zara', 'zahrah', 'zohra', 'zohraa', 'sarah'],
    maryam: ['mariam', 'miriam', 'miryam', 'marium', 'maryum', 'meriam', 'mary am'],
    ruqayya: ['ruqaya', 'roqaya', 'roqayya', 'rukaya', 'rukayya', 'ruqaiya', 'ruqaiyah', 'ruqayyah', 'rokaya', 'rukiya'],
    basrah: ['basra', 'basraa', 'bosra', 'basora', 'bussra', 'busra'],
    baghdad: ['bagdad', 'baghdadi', 'bag dad', 'back dad'],
    najaf: ['najef', 'nejef', 'najaff', 'najf', 'najav', 'najeff'],
    karbala: ['kerbala', 'karbalaa', 'kerbalaa', 'karbalah', 'carballa', 'carbala'],
    karrada: ['karada', 'karradah', 'karadah', 'corada', 'carada', 'karata', 'karrata']
  };

  // Single-word alias -> canonical name, and canonical name -> Set of 2-word spoken aliases
  const PROPER_NAME_CANONICAL = new Map();
  const PROPER_NAME_MULTI_ALIASES = new Map();
  Object.keys(PROPER_NAME_ALIASES).forEach(canonical => {
    PROPER_NAME_CANONICAL.set(canonical, canonical);
    const multiSet = new Set();
    PROPER_NAME_ALIASES[canonical].forEach(alias => {
      const clean = String(alias || '').toLowerCase().trim();
      if (!clean) return;
      if (clean.includes(' ')) {
        multiSet.add(clean);
      } else {
        PROPER_NAME_CANONICAL.set(clean, canonical);
      }
    });
    if (multiSet.size) PROPER_NAME_MULTI_ALIASES.set(canonical, multiSet);
  });

  const ONES_WORDS = [
    'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
    'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen',
    'seventeen', 'eighteen', 'nineteen'
  ];
  const TENS_WORDS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

  function numberToWords(tok) {
    if (!/^\d+$/.test(tok)) return null;
    const n = parseInt(tok, 10);
    if (!Number.isFinite(n) || n < 0 || n > 1000) return null;
    if (n < 20) return [ONES_WORDS[n]];
    if (n === 1000) return ['one', 'thousand'];
    if (n >= 100) {
      const hundreds = Math.floor(n / 100);
      const rem = n % 100;
      const out = [ONES_WORDS[hundreds], 'hundred'];
      if (rem > 0) {
        const tail = numberToWords(String(rem));
        if (tail) tail.forEach(w => out.push(w));
      }
      return out;
    }
    const tens = Math.floor(n / 10);
    const ones = n % 10;
    return ones ? [TENS_WORDS[tens], ONES_WORDS[ones]] : [TENS_WORDS[tens]];
  }

  function isAndroidOrMobile() {
    const ua = String((global.navigator && global.navigator.userAgent) || '');
    return /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  }

  function isSpeechSupported() {
    return typeof SpeechRecCtor === 'function';
  }

  function isRecorderSupported() {
    return !!(
      global.navigator &&
      global.navigator.mediaDevices &&
      typeof global.navigator.mediaDevices.getUserMedia === 'function' &&
      typeof global.MediaRecorder !== 'undefined'
    );
  }

  // Lightweight phonetic key (Soundex-inspired + Arabic-to-English transliteration normalization)
  function toPhoneticKey(word) {
    let s = String(word || '').toLowerCase().replace(/[^a-z]/g, '');
    if (!s) return '';
    // Normalize common Arabic transliteration & English digraphs
    s = s
      .replace(/ph/g, 'f')
      .replace(/kh/g, 'h')
      .replace(/gh/g, 'g')
      .replace(/ck/g, 'k')
      .replace(/q/g, 'k')
      .replace(/c(?=[eiy])/g, 's')
      .replace(/c/g, 'k')
      .replace(/dg/g, 'j')
      .replace(/x/g, 'ks')
      .replace(/aa+/g, 'a')
      .replace(/ee+/g, 'i')
      .replace(/oo+/g, 'u')
      .replace(/h+$/g, '')
      .replace(/[ae]+$/g, '');
    if (!s) return '';
    // Preserve leading letter (normalized), strip internal vowels/y/w/h, collapse repeats
    const first = s[0] === 'y' ? 'i' : s[0];
    const rest = s.slice(1).replace(/[aeiouyw]/g, '');
    const merged = (first + rest).replace(/(.)\1+/g, '$1');
    return merged;
  }

  function levenshteinDistance(a, b, maxDist = 3) {
    if (a === b) return 0;
    const la = a.length;
    const lb = b.length;
    if (Math.abs(la - lb) > maxDist) return maxDist + 1;
    const prev = new Int16Array(lb + 1);
    const curr = new Int16Array(lb + 1);
    for (let j = 0; j <= lb; j++) prev[j] = j;
    for (let i = 1; i <= la; i++) {
      curr[0] = i;
      let rowMin = curr[0];
      const ca = a.charCodeAt(i - 1);
      for (let j = 1; j <= lb; j++) {
        const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
        let v = prev[j] + 1;
        const ins = curr[j - 1] + 1;
        const sub = prev[j - 1] + cost;
        if (ins < v) v = ins;
        if (sub < v) v = sub;
        curr[j] = v;
        if (v < rowMin) rowMin = v;
      }
      if (rowMin > maxDist) return maxDist + 1;
      for (let j = 0; j <= lb; j++) prev[j] = curr[j];
    }
    return prev[lb];
  }

  function normalizeForScore(text) {
    const cleaned = String(text || '')
      .toLowerCase()
      .replace(/[\u2018\u2019\u201B`]/g, "'")
      .replace(/[-—–\/\\]/g, ' ')
      .replace(/[^a-z0-9'\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleaned) return [];
    const out = [];
    cleaned.split(' ').forEach(tok => {
      const bare = tok.replace(/^'+|'+$/g, '');
      if (!bare) return;
      const expanded = CONTRACTIONS[bare];
      if (expanded) {
        expanded.split(' ').forEach(w => out.push(w));
        return;
      }
      const noApos = bare.replace(/'/g, '');
      if (!noApos) return;
      const expandedNoApos = CONTRACTIONS[noApos];
      if (expandedNoApos) {
        expandedNoApos.split(' ').forEach(w => out.push(w));
        return;
      }
      const ordWords = ORDINAL_WORDS[noApos];
      if (ordWords) {
        ordWords.forEach(w => out.push(w));
        return;
      }
      const numWords = numberToWords(noApos);
      if (numWords) {
        numWords.forEach(w => out.push(w));
      } else {
        out.push(noApos);
      }
    });
    return out;
  }

  function isKnownProperName(word) {
    return PROPER_NAME_CANONICAL.has(word);
  }

  function isProperNameMatch(targetWord, spokenWord, isLikelyProper = false) {
    if (!targetWord || !spokenWord) return false;
    const tCanon = PROPER_NAME_CANONICAL.get(targetWord);
    const sCanon = PROPER_NAME_CANONICAL.get(spokenWord);
    if (tCanon && sCanon && tCanon === sCanon) return true;
    if (!tCanon && !isLikelyProper) return false;

    const tk = toPhoneticKey(targetWord);
    const sk = toPhoneticKey(spokenWord);
    if (tk.length >= 2 && tk === sk) return true;

    const minLen = Math.min(targetWord.length, spokenWord.length);
    if (minLen >= 4 && tk && sk && tk[0] === sk[0]) {
      const maxD = minLen >= 5 ? 2 : 1;
      if (levenshteinDistance(targetWord, spokenWord, maxD) <= maxD) return true;
    }
    return false;
  }

  function isProperNameMultiMatch(targetWord, spokenWord1, spokenWord2) {
    const tCanon = PROPER_NAME_CANONICAL.get(targetWord);
    if (!tCanon) return false;
    const multiSet = PROPER_NAME_MULTI_ALIASES.get(tCanon);
    if (!multiSet) return false;
    return multiSet.has(`${spokenWord1} ${spokenWord2}`);
  }

  // Exact match, Levenshtein <= 1 for length >= 4, or strict phonetic near-match for long words
  function isFuzzyWordMatch(a, b, isProper = false) {
    if (a === b) return true;
    if (isProper && isProperNameMatch(a, b, true)) return true;
    if (PROPER_NAME_CANONICAL.has(a) && isProperNameMatch(a, b, false)) return true;
    const la = a.length;
    const lb = b.length;
    if (la < 4 || lb < 4) return false;
    if (levenshteinDistance(a, b, 1) <= 1) return true;
    // Auxiliary phonetic near-match only for longer words with identical consonant skeleton
    if (la >= 6 && lb >= 6) {
      const ka = toPhoneticKey(a);
      const kb = toPhoneticKey(b);
      if (ka.length >= 3 && ka === kb && levenshteinDistance(a, b, 2) <= 2) {
        return true;
      }
    }
    return false;
  }

  // Phonetic or orthographic near-match (scored with partial 0.5 weight in word-level diff)
  function isCloseWordMatch(a, b) {
    if (!a || !b || a === b) return false;
    const la = a.length;
    const lb = b.length;
    if (la < 3 || lb < 3) return false;
    if (levenshteinDistance(a, b, 1) <= 1) return true;
    if (la >= 5 && lb >= 5 && levenshteinDistance(a, b, 2) <= 2) return true;
    const ka = toPhoneticKey(a);
    const kb = toPhoneticKey(b);
    if (ka.length >= 2 && ka === kb) return true;
    return false;
  }

  function scorePronunciation(targetText, spokenText) {
    const cleanSpoken = String(spokenText || '').trim();
    const rawTokens = String(targetText || '').trim().split(/\s+/).filter(Boolean);
    const spokenTokens = normalizeForScore(cleanSpoken);
    if (!rawTokens.length) return { score: 0, spokenText: cleanSpoken, words: [] };

    const tokenUnits = rawTokens.map(tok => normalizeForScore(tok));
    const targetUnits = [];
    for (let tIdx = 0; tIdx < tokenUnits.length; tIdx++) {
      const rawTok = rawTokens[tIdx];
      const prevTok = tIdx > 0 ? rawTokens[tIdx - 1] : '';
      const startsSentence = tIdx === 0 || /[.!?؟:]$/.test(prevTok);
      const strippedRaw = rawTok.replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, '');
      const isCapMidSentence = !startsSentence && /^[A-Z][a-z]{2,}$/.test(strippedRaw);
      const units = tokenUnits[tIdx];
      for (let u = 0; u < units.length; u++) {
        const w = units[u];
        const knownProper = isKnownProperName(w);
        targetUnits.push({
          word: w,
          tokenIdx: tIdx,
          isKnownProper: knownProper,
          isProper: knownProper || isCapMidSentence
        });
      }
    }

    const m = targetUnits.length;
    const n = spokenTokens.length;
    const unitStatuses = new Array(m).fill('missed');

    const isExactOrProperMatch = (unit, sw) => {
      const tw = unit.word;
      if (tw === sw) return true;
      if (unit.isProper && isProperNameMatch(tw, sw, true)) return true;
      if (PROPER_NAME_CANONICAL.has(tw) && isProperNameMatch(tw, sw, false)) return true;
      return false;
    };

    if (m > 0 && n > 0) {
      const cols = n + 1;
      const dp = new Int32Array((m + 1) * cols);
      for (let i = 1; i <= m; i++) {
        const unit = targetUnits[i - 1];
        const tw = unit.word;
        const rowOff = i * cols;
        const prevOff = (i - 1) * cols;
        for (let j = 1; j <= n; j++) {
          const sw = spokenTokens[j - 1];
          let best = dp[prevOff + j] >= dp[rowOff + j - 1] ? dp[prevOff + j] : dp[rowOff + j - 1];
          if (tw === sw) {
            const cand = dp[prevOff + j - 1] + 1000;
            if (cand > best) best = cand;
          } else if (isExactOrProperMatch(unit, sw)) {
            const cand = dp[prevOff + j - 1] + 999;
            if (cand > best) best = cand;
          } else if (isCloseWordMatch(tw, sw) || isFuzzyWordMatch(tw, sw, false)) {
            const cand = dp[prevOff + j - 1] + 500;
            if (cand > best) best = cand;
          }
          // Support 2-word SpeechRecognition split for known proper names (e.g. "hide her" / "hi there" -> "haider")
          if (j >= 2 && unit.isKnownProper && isProperNameMultiMatch(tw, spokenTokens[j - 2], sw)) {
            const cand = dp[prevOff + j - 2] + 998;
            if (cand > best) best = cand;
          }
          dp[rowOff + j] = best;
        }
      }

      let i = m;
      let j = n;
      while (i > 0 && j > 0) {
        const cur = dp[i * cols + j];
        const unit = targetUnits[i - 1];
        const tw = unit.word;
        const sw = spokenTokens[j - 1];
        const diag = dp[(i - 1) * cols + (j - 1)];
        if (tw === sw && cur === diag + 1000) {
          unitStatuses[i - 1] = 'matched';
          i -= 1;
          j -= 1;
        } else if (tw !== sw && isExactOrProperMatch(unit, sw) && cur === diag + 999) {
          unitStatuses[i - 1] = 'matched';
          i -= 1;
          j -= 1;
        } else if (
          j >= 2 &&
          unit.isKnownProper &&
          isProperNameMultiMatch(tw, spokenTokens[j - 2], sw) &&
          cur === dp[(i - 1) * cols + (j - 2)] + 998
        ) {
          unitStatuses[i - 1] = 'matched';
          i -= 1;
          j -= 2;
        } else if ((isCloseWordMatch(tw, sw) || isFuzzyWordMatch(tw, sw, false)) && cur === diag + 500) {
          unitStatuses[i - 1] = 'close';
          i -= 1;
          j -= 1;
        } else if (dp[(i - 1) * cols + j] >= dp[i * cols + (j - 1)]) {
          i -= 1;
        } else {
          j -= 1;
        }
      }
    }

    const tokenMatchedCounts = new Array(rawTokens.length).fill(0);
    const tokenCloseCounts = new Array(rawTokens.length).fill(0);
    let earnedWeight = 0;
    let totalWeight = 0;
    for (let uIdx = 0; uIdx < m; uIdx++) {
      const unit = targetUnits[uIdx];
      const st = unitStatuses[uIdx];
      if (st === 'matched') {
        earnedWeight += 1;
        totalWeight += 1;
        tokenMatchedCounts[unit.tokenIdx] += 1;
      } else if (st === 'close') {
        earnedWeight += 0.5;
        totalWeight += 1;
        tokenCloseCounts[unit.tokenIdx] += 1;
      } else {
        // Soften penalty for known Arabic/Iraqi proper names when browser transcription is unclear
        totalWeight += unit.isKnownProper ? 0.35 : 1;
      }
    }

    const words = rawTokens.map((display, idx) => {
      const totalForTok = tokenUnits[idx].length;
      let status = 'missed';
      if (totalForTok === 0 || tokenMatchedCounts[idx] === totalForTok) {
        status = 'matched';
      } else if (tokenMatchedCounts[idx] > 0 || tokenCloseCounts[idx] > 0) {
        status = 'close';
      }
      return {
        text: display,
        matched: status === 'matched',
        close: status === 'close',
        status
      };
    });

    const score = totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 100) : 0;
    return { score, spokenText: cleanSpoken, words };
  }

  function pickBestAlternative(alternatives, targetText) {
    const cleanTarget = String(targetText || '').trim();
    const list = Array.isArray(alternatives)
      ? alternatives.map(s => String(s || '').replace(/\s+/g, ' ').trim()).filter(Boolean)
      : [];
    if (!list.length) return '';
    if (!cleanTarget || list.length === 1) return list[0];
    let bestText = list[0];
    let bestScore = scorePronunciation(cleanTarget, bestText).score;
    for (let i = 1; i < list.length; i++) {
      const cand = list[i];
      const sc = scorePronunciation(cleanTarget, cand).score;
      if (sc > bestScore) {
        bestScore = sc;
        bestText = cand;
      }
    }
    return bestText;
  }

  function clearRecTimers() {
    if (activeRecSilenceTimer) { clearTimeout(activeRecSilenceTimer); activeRecSilenceTimer = null; }
    if (activeRecMaxTimer) { clearTimeout(activeRecMaxTimer); activeRecMaxTimer = null; }
    if (activeRecCommitFallback) { clearTimeout(activeRecCommitFallback); activeRecCommitFallback = null; }
  }

  function stopListening(commit = false) {
    clearRecTimers();
    stopWaveform();
    if (!activeRec) return;
    const rec = activeRec;
    if (commit) {
      // Graceful stop so onend finalizes and evaluates accumulated transcript
      try { rec.stop(); } catch {
        activeRec = null;
        try { if (typeof rec.onend === 'function') rec.onend(); } catch {}
        return;
      }
      activeRecCommitFallback = setTimeout(() => {
        if (activeRec === rec) {
          const endFn = rec.onend;
          activeRec = null;
          try { rec.abort(); } catch {}
          if (typeof endFn === 'function') { try { endFn(); } catch {} }
        }
      }, 700);
      return;
    }
    activeRec = null;
    try { rec.onresult = null; rec.onerror = null; rec.onend = null; rec.abort(); } catch {}
  }

  function startListening(opts = {}) {
    if (!isSpeechSupported()) {
      if (typeof opts.onError === 'function') opts.onError('unsupported', 'المتصفح لا يدعم التعرّف الصوتي.');
      return false;
    }
    // Always release MediaRecorder / mic stream tracks before starting SpeechRecognition
    // to prevent Android audio hardware contention
    stopRecording();
    releaseStream();
    stopListening(false);

    try {
      const rec = new SpeechRecCtor();
      rec.lang = opts.lang || 'en-US';
      rec.interimResults = true;
      rec.maxAlternatives = Number(opts.maxAlternatives) > 0 ? Number(opts.maxAlternatives) : 5;
      rec.continuous = true;

      const targetText = String(opts.targetText || '').trim();
      const silenceMs = Number(opts.silenceMs) > 0 ? Number(opts.silenceMs) : 2500;
      const maxMs = Number(opts.maxMs) > 0 ? Number(opts.maxMs) : 15000;

      let finalTranscript = '';
      let interimTranscript = '';
      let lastTranscript = '';
      let emittedFinal = false;
      let hadError = false;
      let lastErrorCode = '';

      const resetSilenceTimer = () => {
        if (activeRecSilenceTimer) clearTimeout(activeRecSilenceTimer);
        activeRecSilenceTimer = setTimeout(() => {
          if (activeRec === rec) {
            try { rec.stop(); } catch {}
          }
        }, silenceMs);
      };

      const pickSegmentChunk = (item, prefix) => {
        if (!item || !item.length) return '';
        const alts = [];
        const seen = new Set();
        const limit = Math.min(item.length, 5);
        for (let k = 0; k < limit; k++) {
          const t = item[k] && item[k].transcript ? String(item[k].transcript).replace(/\s+/g, ' ').trim() : '';
          if (!t) continue;
          const low = t.toLowerCase();
          if (seen.has(low)) continue;
          seen.add(low);
          alts.push(t);
        }
        if (!alts.length) return '';
        if (!targetText || alts.length === 1) return alts[0];
        if (!prefix) return pickBestAlternative(alts, targetText);
        let bestAlt = alts[0];
        let bestScore = scorePronunciation(targetText, `${prefix} ${bestAlt}`).score;
        for (let k = 1; k < alts.length; k++) {
          const sc = scorePronunciation(targetText, `${prefix} ${alts[k]}`).score;
          if (sc > bestScore) {
            bestScore = sc;
            bestAlt = alts[k];
          }
        }
        return bestAlt;
      };

      rec.onresult = (event) => {
        const results = event && event.results;
        if (!results || !results.length) return;

        const finalParts = [];
        const interimParts = [];
        for (let i = 0; i < results.length; i++) {
          const item = results[i];
          const prefix = item && item.isFinal
            ? finalParts.join(' ')
            : (finalParts.length ? `${finalParts.join(' ')} ${interimParts.join(' ')}`.trim() : interimParts.join(' '));
          const chunk = pickSegmentChunk(item, prefix);
          if (!chunk) continue;
          if (item.isFinal) {
            // Avoid Android Chrome duplicate consecutive final segments
            if (!finalParts.length || finalParts[finalParts.length - 1].toLowerCase() !== chunk.toLowerCase()) {
              finalParts.push(chunk);
            }
          } else {
            interimParts.push(chunk);
          }
        }

        finalTranscript = finalParts.join(' ').trim();
        interimTranscript = interimParts.join(' ').trim();

        let combined = '';
        if (finalTranscript && interimTranscript) {
          combined = interimTranscript.toLowerCase().startsWith(finalTranscript.toLowerCase())
            ? interimTranscript
            : `${finalTranscript} ${interimTranscript}`;
        } else {
          combined = finalTranscript || interimTranscript;
        }
        combined = combined.replace(/\s+/g, ' ').trim();

        if (combined) {
          lastTranscript = combined;
          resetSilenceTimer();
          if (typeof opts.onInterim === 'function') opts.onInterim(lastTranscript);
        }
      };

      rec.onerror = (event) => {
        const code = String(event?.error || 'error');
        lastErrorCode = code;
        // If user stopped or browser aborted after capturing speech, let onend evaluate lastTranscript
        if (code === 'aborted' && lastTranscript) return;
        hadError = true;
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          micPermissionDenied = true;
        }
        const msgMap = {
          'not-allowed': 'تم رفض إذن الميكروفون — افتح أيقونة القفل أو إعدادات الموقع بجانب شريط العنوان في المتصفح واسمح بالميكروفون ثم أعد المحاولة.',
          'service-not-allowed': 'خدمة التعرّف الصوتي غير مسموحة في هذا المتصفح — فعّل إذن الميكروفون من إعدادات الموقع ثم أعد المحاولة.',
          'audio-capture': 'تعذّر التقاط الصوت من الميكروفون.',
          'no-speech': EMPTY_SPEECH_MSG,
          'network': 'التعرّف الصوتي يحتاج اتصالاً بالإنترنت في هذا المتصفح.',
          'aborted': 'تم إيقاف التعرّف الصوتي.'
        };
        if (typeof opts.onError === 'function') opts.onError(code, msgMap[code] || 'تعذّر التقاط الصوت.');
      };

      rec.onend = () => {
        clearRecTimers();
        stopWaveform();
        if (activeRec === rec) activeRec = null;
        if (!emittedFinal) {
          if (lastTranscript) {
            emittedFinal = true;
            if (typeof opts.onResult === 'function') opts.onResult(lastTranscript);
          } else if (!hadError) {
            if (typeof opts.onError === 'function') opts.onError(lastErrorCode || 'no-speech', EMPTY_SPEECH_MSG);
          }
        }
        if (typeof opts.onEnd === 'function') opts.onEnd(emittedFinal);
      };

      activeRec = rec;
      activeRecMaxTimer = setTimeout(() => {
        if (activeRec === rec) {
          try { rec.stop(); } catch {}
        }
      }, maxMs);
      rec.start();
      return true;
    } catch {
      clearRecTimers();
      stopWaveform();
      activeRec = null;
      if (typeof opts.onError === 'function') opts.onError('start-failed', 'تعذّر تشغيل الميكروفون.');
      return false;
    }
  }

  function stopWaveform() {
    waveSessionId += 1;
    if (waveRafId) {
      try { global.cancelAnimationFrame(waveRafId); } catch {}
      waveRafId = 0;
    }
    if (waveSource) {
      try { waveSource.disconnect(); } catch {}
      waveSource = null;
    }
    if (waveAnalyser) {
      try { waveAnalyser.disconnect(); } catch {}
      waveAnalyser = null;
    }
    if (waveOwnStream) {
      try { waveOwnStream.getTracks().forEach(t => t.stop()); } catch {}
      waveOwnStream = null;
    }
    if (waveAudioCtx) {
      const ctx = waveAudioCtx;
      waveAudioCtx = null;
      try { if (ctx.state !== 'closed' && typeof ctx.close === 'function') ctx.close().catch(() => {}); } catch {}
    }
  }

  async function startWaveform(canvas) {
    stopWaveform();
    const mySession = waveSessionId;
    if (!canvas || !canvas.getContext) return false;
    const AudioCtxCtor = global.AudioContext || global.webkitAudioContext;
    if (!AudioCtxCtor) {
      try { canvas.classList.add('hidden'); } catch {}
      return false;
    }

    let stream = null;
    let ownsStream = false;
    try {
      const hasLiveMediaStream = !!(
        mediaStream &&
        typeof mediaStream.getAudioTracks === 'function' &&
        mediaStream.getAudioTracks().some(t => t.readyState === 'live')
      );
      if (hasLiveMediaStream) {
        stream = mediaStream;
      } else if (global.navigator && global.navigator.mediaDevices && typeof global.navigator.mediaDevices.getUserMedia === 'function') {
        stream = await global.navigator.mediaDevices.getUserMedia({ audio: true });
        ownsStream = true;
      } else {
        try { canvas.classList.add('hidden'); } catch {}
        return false;
      }
    } catch {
      // Silent fallback to the default listening/recording text indicator
      try { canvas.classList.add('hidden'); } catch {}
      return false;
    }

    if (waveSessionId !== mySession || !canvas.isConnected) {
      if (ownsStream && stream) {
        try { stream.getTracks().forEach(t => t.stop()); } catch {}
      }
      return false;
    }

    try {
      const ctx = new AudioCtxCtor();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.78;
      const source = ctx.createMediaStreamSource(stream);
      source.connect(analyser);

      waveAudioCtx = ctx;
      waveAnalyser = analyser;
      waveSource = source;
      if (ownsStream) waveOwnStream = stream;

      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        ctx.resume().catch(() => {});
      }

      const drawCtx = canvas.getContext('2d');
      if (!drawCtx) {
        stopWaveform();
        return false;
      }
      const data = new Uint8Array(analyser.fftSize);
      const bars = 20;

      const drawFrame = () => {
        if (waveSessionId !== mySession || !canvas.isConnected || !waveAnalyser) {
          stopWaveform();
          return;
        }
        waveAnalyser.getByteTimeDomainData(data);
        const w = canvas.width || 120;
        const h = canvas.height || 24;
        drawCtx.clearRect(0, 0, w, h);

        let barColor = '#f43f5e';
        try {
          const cs = global.getComputedStyle(canvas);
          if (cs && cs.color) barColor = cs.color;
        } catch {}
        drawCtx.fillStyle = barColor;

        const step = Math.max(1, Math.floor(data.length / bars));
        const slotW = w / bars;
        const barW = Math.max(2, Math.floor(slotW * 0.55));
        const midY = h / 2;

        for (let i = 0; i < bars; i++) {
          let peak = 0;
          const start = i * step;
          const end = Math.min(data.length, start + step);
          for (let j = start; j < end; j++) {
            const amp = Math.abs(data[j] - 128) / 128;
            if (amp > peak) peak = amp;
          }
          const barH = Math.max(3, Math.min(h - 2, Math.round(peak * h * 2.1) + 3));
          const x = Math.round(i * slotW + (slotW - barW) / 2);
          const y = Math.round(midY - barH / 2);
          drawCtx.fillRect(x, y, barW, barH);
        }

        waveRafId = global.requestAnimationFrame(drawFrame);
      };

      canvas.classList.remove('hidden');
      waveRafId = global.requestAnimationFrame(drawFrame);
      return true;
    } catch {
      if (ownsStream && stream) {
        try { stream.getTracks().forEach(t => t.stop()); } catch {}
      }
      stopWaveform();
      try { canvas.classList.add('hidden'); } catch {}
      return false;
    }
  }

  function releaseStream() {
    stopWaveform();
    if (mediaStream) {
      try { mediaStream.getTracks().forEach(t => t.stop()); } catch {}
      mediaStream = null;
    }
  }

  function clearLastRecording(key) {
    if (key) {
      const old = recordingUrls.get(key);
      if (old) { try { URL.revokeObjectURL(old); } catch {} recordingUrls.delete(key); }
      return;
    }
    recordingUrls.forEach(url => { try { URL.revokeObjectURL(url); } catch {} });
    recordingUrls.clear();
  }

  async function startRecording(key = '__default__') {
    if (!isRecorderSupported()) return false;
    // Never run MediaRecorder alongside SpeechRecognition
    stopListening(false);
    stopRecording();
    try {
      const stream = await global.navigator.mediaDevices.getUserMedia({ audio: true });
      micPermissionDenied = false;
      mediaStream = stream;
      mediaChunks = [];
      activeRecKey = key || '__default__';
      clearLastRecording(activeRecKey);
      const rec = new global.MediaRecorder(stream);
      rec.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) mediaChunks.push(e.data);
      };
      rec.onstop = () => {
        const k = activeRecKey;
        const chunks = mediaChunks.slice();
        mediaChunks = [];
        releaseStream();
        if (chunks.length) {
          clearLastRecording(k);
          try {
            const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
            recordingUrls.set(k, URL.createObjectURL(blob));
            lastRecordedKey = k;
          } catch {}
        }
      };
      mediaRecorder = rec;
      rec.start();
      return true;
    } catch (err) {
      const errName = String(err?.name || '');
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError' || errName === 'SecurityError') {
        micPermissionDenied = true;
      }
      releaseStream();
      mediaRecorder = null;
      return false;
    }
  }

  function stopRecording() {
    if (mediaRecorder) {
      const rec = mediaRecorder;
      mediaRecorder = null;
      try { if (rec.state !== 'inactive') rec.stop(); } catch { releaseStream(); }
    } else {
      releaseStream();
    }
  }

  function hasLastRecording(key = '__default__') {
    return recordingUrls.has(key || '__default__');
  }

  function clampPlaybackRate(rate) {
    const n = Number(rate);
    return (Number.isFinite(n) && n >= 0.5 && n <= 2) ? n : 1;
  }

  function playLastRecording(key = '__default__', rate = 1) {
    const url = recordingUrls.get(key || lastRecordedKey || '__default__');
    if (!url) return false;
    if (replayAudio) {
      try { replayAudio.pause(); replayAudio.currentTime = 0; } catch {}
      replayAudio = null;
    }
    try {
      const a = new Audio(url);
      a.playbackRate = clampPlaybackRate(rate);
      replayAudio = a;
      a.onended = () => { if (replayAudio === a) replayAudio = null; };
      a.play().catch(() => {});
      return true;
    } catch {
      return false;
    }
  }

  async function playABComparison(playOriginalFn, rate = 1, key = '') {
    const myRunId = ++abRunId;
    const safeRate = clampPlaybackRate(rate);
    const targetKey = key || lastRecordedKey || '__default__';
    if (replayAudio) {
      try { replayAudio.pause(); replayAudio.currentTime = 0; } catch {}
      replayAudio = null;
    }
    if (typeof playOriginalFn === 'function') {
      try { await Promise.resolve(playOriginalFn(safeRate)); } catch {}
    }
    if (abRunId !== myRunId) return false;
    await new Promise(r => setTimeout(r, 220));
    if (abRunId !== myRunId) return false;
    return playLastRecording(targetKey, safeRate);
  }

  function isMicPermissionDenied() {
    return micPermissionDenied;
  }

  function isActive() {
    return !!(
      activeRec ||
      (mediaRecorder && mediaRecorder.state !== 'inactive') ||
      (replayAudio && !replayAudio.paused && !replayAudio.ended)
    );
  }

  const api = {
    isAndroidOrMobile,
    isSpeechSupported,
    isRecorderSupported,
    isMicPermissionDenied,
    isActive,
    startListening,
    stopListening,
    startWaveform,
    stopWaveform,
    scorePronunciation,
    toPhoneticKey,
    pickBestAlternative,
    startRecording,
    stopRecording,
    hasLastRecording,
    playLastRecording,
    playABComparison,
    clearLastRecording
  };

  global.QabasSpeech = api;
  global.isAndroidOrMobile = isAndroidOrMobile;
  global.isSpeechSupported = isSpeechSupported;
  global.isRecorderSupported = isRecorderSupported;
  global.isMicPermissionDenied = isMicPermissionDenied;
  global.startListening = startListening;
  global.stopListening = stopListening;
  global.startWaveform = startWaveform;
  global.stopWaveform = stopWaveform;
  global.scorePronunciation = scorePronunciation;
  global.startRecording = startRecording;
  global.stopRecording = stopRecording;
  global.hasLastRecording = hasLastRecording;
  global.playLastRecording = playLastRecording;
  global.playABComparison = playABComparison;
  global.clearLastRecording = clearLastRecording;

  try {
    const cleanupAll = () => {
      stopWaveform();
      stopListening(false);
      stopRecording();
      clearLastRecording();
    };
    global.addEventListener('pagehide', cleanupAll);
    if (global.document && typeof global.document.addEventListener === 'function') {
      global.document.addEventListener('visibilitychange', () => {
        if (global.document.visibilityState === 'hidden') {
          stopWaveform();
        }
      });
    }
  } catch {}
})(window);
