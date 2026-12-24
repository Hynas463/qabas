/*************************************************************************
 * QABAS SPEECH & LOCAL SHADOWING RECORDER MODULE (v1.8.1)
 * Isolated, swappable browser SpeechRecognition + in-memory MediaRecorder
 *************************************************************************/
(function (global) {
  'use strict';

  const SpeechRecCtor = global.SpeechRecognition || global.webkitSpeechRecognition || null;
  let activeRec = null;

  // In-memory local recorder state (Blob URLs only, never uploaded)
  let mediaRecorder = null;
  let mediaStream = null;
  let mediaChunks = [];
  let activeRecKey = '';
  let replayAudio = null;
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
    "mustn't": 'must not'
  };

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
      .replace(/[’‘`]/g, "'")
      .replace(/[^a-z0-9'\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleaned) return [];
    const out = [];
    cleaned.split(' ').forEach(tok => {
      const bare = tok.replace(/^'+|'+$/g, '');
      if (!bare) return;
      const expanded = CONTRACTIONS[bare];
      if (expanded) expanded.split(' ').forEach(w => out.push(w));
      else out.push(bare.replace(/'/g, ''));
    });
    return out;
  }

  function scorePronunciation(targetText, spokenText) {
    const rawTokens = String(targetText || '').trim().split(/\s+/).filter(Boolean);
    const spokenTokens = normalizeForScore(spokenText);
    if (!rawTokens.length) return { score: 0, words: [] };

    const words = [];
    let sIdx = 0;
    let totalUnits = 0;
    let matchedUnits = 0;

    for (let i = 0; i < rawTokens.length; i++) {
      const display = rawTokens[i];
      const normUnits = normalizeForScore(display);
      if (!normUnits.length) {
        words.push({ text: display, matched: true });
        continue;
      }
      totalUnits += normUnits.length;
      let tokenMatchedCount = 0;
      for (let u = 0; u < normUnits.length; u++) {
        const want = normUnits[u];
        // Look ahead up to 3 tokens in spokenTokens to handle minor insertions/skips
        let foundAt = -1;
        const limit = Math.min(spokenTokens.length, sIdx + 4);
        for (let k = sIdx; k < limit; k++) {
          if (spokenTokens[k] === want) { foundAt = k; break; }
        }
        if (foundAt !== -1) {
          tokenMatchedCount += 1;
          sIdx = foundAt + 1;
        }
      }
      matchedUnits += tokenMatchedCount;
      words.push({ text: display, matched: tokenMatchedCount === normUnits.length });
    }

    const score = totalUnits > 0 ? Math.round((matchedUnits / totalUnits) * 100) : 0;
    return { score, words };
  }

  function stopListening() {
    if (!activeRec) return;
    const rec = activeRec;
    activeRec = null;
    try { rec.onresult = null; rec.onerror = null; rec.onend = null; rec.abort(); } catch {}
  }

  function startListening(opts = {}) {
    if (!isSpeechSupported()) {
      if (typeof opts.onError === 'function') opts.onError('unsupported', 'المتصفح لا يدعم التعرّف الصوتي.');
      return false;
    }
    stopListening();
    try {
      const rec = new SpeechRecCtor();
      rec.lang = opts.lang || 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.continuous = false;

      let gotResult = false;
      rec.onresult = (event) => {
        gotResult = true;
        const transcript = event?.results?.[0]?.[0]?.transcript || '';
        if (typeof opts.onResult === 'function') opts.onResult(String(transcript).trim());
      };
      rec.onerror = (event) => {
        const code = String(event?.error || 'error');
        const msgMap = {
          'not-allowed': 'يرجى السماح بالوصول إلى الميكروفون.',
          'service-not-allowed': 'خدمة التعرّف الصوتي غير مسموحة.',
          'no-speech': 'لم يُلتقط صوت — حاول التحدث بوضوح.',
          'network': 'التعرّف الصوتي يحتاج اتصالاً بالإنترنت في هذا المتصفح.'
        };
        if (typeof opts.onError === 'function') opts.onError(code, msgMap[code] || 'تعذّر التقاط الصوت.');
      };
      rec.onend = () => {
        if (activeRec === rec) activeRec = null;
        if (typeof opts.onEnd === 'function') opts.onEnd(gotResult);
      };
      activeRec = rec;
      rec.start();
      return true;
    } catch {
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
    stopRecording();
    try {
      const stream = await global.navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStream = stream;
      mediaChunks = [];
      activeRecKey = key || '__default__';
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

  function playLastRecording(key = '__default__') {
    const url = recordingUrls.get(key || '__default__');
    if (!url) return false;
    if (replayAudio) {
      try { replayAudio.pause(); replayAudio.currentTime = 0; } catch {}
      replayAudio = null;
    }
    try {
      const a = new Audio(url);
      replayAudio = a;
      a.onended = () => { if (replayAudio === a) replayAudio = null; };
      a.play().catch(() => {});
      return true;
    } catch {
      return false;
    }
  }

  const api = {
    isSpeechSupported,
    isRecorderSupported,
    startListening,
    stopListening,
    scorePronunciation,
    startRecording,
    stopRecording,
    hasLastRecording,
    playLastRecording,
    clearLastRecording
  };

  global.QabasSpeech = api;
  global.isSpeechSupported = isSpeechSupported;
  global.isRecorderSupported = isRecorderSupported;
  global.startListening = startListening;
  global.stopListening = stopListening;
  global.scorePronunciation = scorePronunciation;
  global.startRecording = startRecording;
  global.stopRecording = stopRecording;
  global.hasLastRecording = hasLastRecording;
  global.playLastRecording = playLastRecording;
  global.clearLastRecording = clearLastRecording;
})(window);
