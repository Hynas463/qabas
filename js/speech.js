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
  const recordingUrls = new Map(); // key -> blobUrl

  const CONTRACTIONS = {
    "i'm": 'i am', "you're": 'you are', "he's": 'he is', "she's": 'she is',
    "it's": 'it is', "we're": 'we are', "they're": 'they are', "that's": 'that is',
    "there's": 'there is', "what's": 'what is', "who's": 'who is', "how's": 'how is',
    "where's": 'where is', "let's": 'let us',
    "i've": 'i have', "you've": 'you have', "we've": 'we have', "they've": 'they have',
    "i'll": 'i will', "you'll": 'you will', "he'll": 'he will', "she'll": 'she will',
    "we'll": 'we will', "they'll": 'they will', "it'll": 'it will',
    "i'd": 'i would', "you'd": 'you would', "he'd": 'he would', "she'd": 'she would',
    "we'd": 'we would', "they'd": 'they would',
    "don't": 'do not', "doesn't": 'does not', "didn't": 'did not',
    "can't": 'can not', "cannot": 'can not', "won't": 'will not',
    "isn't": 'is not', "aren't": 'are not', "wasn't": 'was not', "weren't": 'were not',
    "haven't": 'have not', "hasn't": 'has not', "hadn't": 'had not',
    "wouldn't": 'would not', "couldn't": 'could not', "shouldn't": 'should not',
    "mustn't": 'must not', "ain't": 'am not',
    "gonna": 'going to', "wanna": 'want to', "gotta": 'got to'
  };

  const ONES_WORDS = [
    'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
    'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen',
    'seventeen', 'eighteen', 'nineteen'
  ];
  const TENS_WORDS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

  function numberToWords(tok) {
    if (!/^\d+$/.test(tok)) return null;
    const n = parseInt(tok, 10);
    if (!Number.isFinite(n) || n < 0 || n > 100) return null;
    if (n < 20) return [ONES_WORDS[n]];
    if (n === 100) return ['one', 'hundred'];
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
      const numWords = numberToWords(noApos);
      if (numWords) {
        numWords.forEach(w => out.push(w));
      } else {
        out.push(noApos);
      }
    });
    return out;
  }

  // Exact match or Levenshtein edit distance <= 1 for words with length >= 4
  function isFuzzyWordMatch(a, b) {
    if (a === b) return true;
    const la = a.length;
    const lb = b.length;
    if (la < 4 || lb < 4) return false;
    if (Math.abs(la - lb) > 1) return false;
    if (la === lb) {
      let diff = 0;
      for (let i = 0; i < la; i++) {
        if (a.charCodeAt(i) !== b.charCodeAt(i)) {
          diff += 1;
          if (diff > 1) return false;
        }
      }
      return diff <= 1;
    }
    const shorter = la < lb ? a : b;
    const longer = la < lb ? b : a;
    let i = 0;
    let j = 0;
    let edits = 0;
    while (i < shorter.length && j < longer.length) {
      if (shorter.charCodeAt(i) === longer.charCodeAt(j)) {
        i += 1;
        j += 1;
      } else {
        edits += 1;
        if (edits > 1) return false;
        j += 1;
      }
    }
    return true;
  }

  function scorePronunciation(targetText, spokenText) {
    const cleanSpoken = String(spokenText || '').trim();
    const rawTokens = String(targetText || '').trim().split(/\s+/).filter(Boolean);
    const spokenTokens = normalizeForScore(cleanSpoken);
    if (!rawTokens.length) return { score: 0, spokenText: cleanSpoken, words: [] };

    const tokenUnits = rawTokens.map(tok => normalizeForScore(tok));
    const targetUnits = [];
    for (let tIdx = 0; tIdx < tokenUnits.length; tIdx++) {
      const units = tokenUnits[tIdx];
      for (let u = 0; u < units.length; u++) {
        targetUnits.push({ word: units[u], tokenIdx: tIdx });
      }
    }

    const m = targetUnits.length;
    const n = spokenTokens.length;
    const matchedUnitFlags = new Array(m).fill(false);

    if (m > 0 && n > 0) {
      const cols = n + 1;
      const dp = new Int32Array((m + 1) * cols);
      for (let i = 1; i <= m; i++) {
        const tw = targetUnits[i - 1].word;
        const rowOff = i * cols;
        const prevOff = (i - 1) * cols;
        for (let j = 1; j <= n; j++) {
          const sw = spokenTokens[j - 1];
          let best = dp[prevOff + j] >= dp[rowOff + j - 1] ? dp[prevOff + j] : dp[rowOff + j - 1];
          if (tw === sw) {
            const cand = dp[prevOff + j - 1] + 1000;
            if (cand > best) best = cand;
          } else if (isFuzzyWordMatch(tw, sw)) {
            const cand = dp[prevOff + j - 1] + 999;
            if (cand > best) best = cand;
          }
          dp[rowOff + j] = best;
        }
      }

      let i = m;
      let j = n;
      while (i > 0 && j > 0) {
        const cur = dp[i * cols + j];
        const tw = targetUnits[i - 1].word;
        const sw = spokenTokens[j - 1];
        const diag = dp[(i - 1) * cols + (j - 1)];
        if (tw === sw && cur === diag + 1000) {
          matchedUnitFlags[i - 1] = true;
          i -= 1;
          j -= 1;
        } else if (tw !== sw && isFuzzyWordMatch(tw, sw) && cur === diag + 999) {
          matchedUnitFlags[i - 1] = true;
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
    let matchedUnits = 0;
    for (let uIdx = 0; uIdx < m; uIdx++) {
      if (matchedUnitFlags[uIdx]) {
        matchedUnits += 1;
        tokenMatchedCounts[targetUnits[uIdx].tokenIdx] += 1;
      }
    }

    const words = rawTokens.map((display, idx) => {
      const totalForTok = tokenUnits[idx].length;
      const isMatched = totalForTok === 0 ? true : tokenMatchedCounts[idx] === totalForTok;
      return {
        text: display,
        matched: isMatched,
        status: isMatched ? 'matched' : 'missed'
      };
    });

    const score = m > 0 ? Math.round((matchedUnits / m) * 100) : 0;
    return { score, spokenText: cleanSpoken, words };
  }

  function clearRecTimers() {
    if (activeRecSilenceTimer) { clearTimeout(activeRecSilenceTimer); activeRecSilenceTimer = null; }
    if (activeRecMaxTimer) { clearTimeout(activeRecMaxTimer); activeRecMaxTimer = null; }
    if (activeRecCommitFallback) { clearTimeout(activeRecCommitFallback); activeRecCommitFallback = null; }
  }

  function stopListening(commit = false) {
    clearRecTimers();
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
      rec.maxAlternatives = 1;
      rec.continuous = true;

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

      rec.onresult = (event) => {
        const results = event && event.results;
        if (!results || !results.length) return;

        const finalParts = [];
        const interimParts = [];
        for (let i = 0; i < results.length; i++) {
          const item = results[i];
          const chunk = item && item[0] && item[0].transcript ? String(item[0].transcript).replace(/\s+/g, ' ').trim() : '';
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
        const msgMap = {
          'not-allowed': 'يرجى السماح بالوصول إلى الميكروفون.',
          'service-not-allowed': 'خدمة التعرّف الصوتي غير مسموحة.',
          'audio-capture': 'تعذّر التقاط الصوت من الميكروفون.',
          'no-speech': EMPTY_SPEECH_MSG,
          'network': 'التعرّف الصوتي يحتاج اتصالاً بالإنترنت في هذا المتصفح.',
          'aborted': 'تم إيقاف التعرّف الصوتي.'
        };
        if (typeof opts.onError === 'function') opts.onError(code, msgMap[code] || 'تعذّر التقاط الصوت.');
      };

      rec.onend = () => {
        clearRecTimers();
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
      activeRec = null;
      if (typeof opts.onError === 'function') opts.onError('start-failed', 'تعذّر تشغيل الميكروفون.');
      return false;
    }
  }

  function releaseStream() {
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
    } catch {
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

  const api = {
    isAndroidOrMobile,
    isSpeechSupported,
    isRecorderSupported,
    startListening,
    stopListening,
    scorePronunciation,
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
  global.startListening = startListening;
  global.stopListening = stopListening;
  global.scorePronunciation = scorePronunciation;
  global.startRecording = startRecording;
  global.stopRecording = stopRecording;
  global.hasLastRecording = hasLastRecording;
  global.playLastRecording = playLastRecording;
  global.playABComparison = playABComparison;
  global.clearLastRecording = clearLastRecording;

  try {
    global.addEventListener('pagehide', () => {
      stopListening(false);
      stopRecording();
      clearLastRecording();
    });
  } catch {}
})(window);
