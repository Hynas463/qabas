/* Qabas UI Sound Effects — pure offline Web Audio API (no external audio assets) */
(function () {
  'use strict';

  let audioCtx = null;

  function isEnabled() {
    try {
      if (typeof settings !== 'undefined' && settings && settings.sfxEnabled === false) return false;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return false;
      return true;
    } catch {
      return false;
    }
  }

  function isBusy() {
    try {
      const ttsEl = typeof document !== 'undefined' ? document.getElementById('ttsAudioEl') : null;
      if (ttsEl && !ttsEl.paused && !ttsEl.ended && ttsEl.currentTime > 0) return true;
      const globalEl = typeof document !== 'undefined' ? document.getElementById('globalAudioEl') : null;
      if (globalEl && !globalEl.paused && !globalEl.ended && globalEl.currentTime > 0) return true;
      if (typeof window !== 'undefined' && window.speechSynthesis && window.speechSynthesis.speaking) return true;
      if (typeof window !== 'undefined' && window.QabasSpeech && typeof window.QabasSpeech.isActive === 'function' && window.QabasSpeech.isActive()) return true;
      if (typeof speechEvalState !== 'undefined' && speechEvalState && (speechEvalState.listening || speechEvalState.recording)) return true;
      if (typeof autoListenActive !== 'undefined' && autoListenActive) return true;
      return false;
    } catch {
      return false;
    }
  }

  function ensureContext() {
    try {
      const Ctx = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
      if (!Ctx) return null;
      if (!audioCtx || audioCtx.state === 'closed') {
        audioCtx = new Ctx();
      }
      if (audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') {
        audioCtx.resume().catch(() => {});
      }
      return audioCtx;
    } catch {
      return null;
    }
  }

  function scheduleTone(ctx, opts) {
    const now = ctx.currentTime;
    const t0 = now + (opts.offset || 0);
    const dur = Math.max(0.05, Math.min(0.25, opts.duration || 0.08));
    const peak = Math.max(0.005, Math.min(0.1, opts.gain || 0.04));

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = opts.type || 'sine';
    osc.frequency.setValueAtTime(opts.freq || 440, t0);
    if (opts.endFreq && opts.endFreq !== opts.freq) {
      osc.frequency.exponentialRampToValueAtTime(opts.endFreq, t0 + dur);
    }

    const attack = Math.min(0.012, dur * 0.25);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(peak, t0 + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function play(notes) {
    if (!isEnabled() || isBusy()) return;
    const ctx = ensureContext();
    if (!ctx) return;
    try {
      for (let i = 0; i < notes.length; i++) {
        scheduleTone(ctx, notes[i]);
      }
    } catch {
      // Never throw if AudioContext is locked or unavailable
    }
  }

  function tap() {
    play([
      { type: 'triangle', freq: 620, endFreq: 460, duration: 0.065, gain: 0.035 }
    ]);
  }

  function success() {
    play([
      { type: 'sine', freq: 523.25, duration: 0.09, offset: 0, gain: 0.048 },
      { type: 'sine', freq: 659.25, duration: 0.13, offset: 0.065, gain: 0.052 }
    ]);
  }

  function error() {
    play([
      { type: 'triangle', freq: 300, endFreq: 220, duration: 0.15, offset: 0, gain: 0.045 }
    ]);
  }

  function complete() {
    play([
      { type: 'sine', freq: 523.25, duration: 0.11, offset: 0, gain: 0.048 },
      { type: 'sine', freq: 659.25, duration: 0.12, offset: 0.07, gain: 0.052 },
      { type: 'sine', freq: 783.99, duration: 0.20, offset: 0.14, gain: 0.055 }
    ]);
  }

  window.QabasSfx = {
    tap,
    success,
    error,
    complete,
    isEnabled,
    isBusy
  };
})();
