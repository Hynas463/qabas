/*************************************************************************
 * QABAS DIALOGUES, ROLEPLAY & SHADOWING UI (v55)
 * Standalone Vanilla JS module extracted from js/app.js:
 * - Dialogues list, search, groups & CEFR filter
 * - Dialogue detail screen, speaker bubbles & reveal/hint controls
 * - Roleplay (تمثيل الدور), shadowing playback, mic scoring & A/B recording
 *************************************************************************/

function canUseShadowMic() {
  return (typeof isSpeechSupported === 'function' && isSpeechSupported()) ||
         (typeof isRecorderSupported === 'function' && isRecorderSupported());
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

function attachActiveShadowWaveform(evalKey) {
  if (!evalKey || typeof startWaveform !== 'function') return;
  const run = () => {
    if (speechEvalState.activeKey !== evalKey || (!speechEvalState.listening && !speechEvalState.recording)) return;
    const canvases = document.querySelectorAll('.qabas-wave-canvas');
    for (let i = 0; i < canvases.length; i++) {
      if (canvases[i].getAttribute('data-wave-key') === evalKey) {
        startWaveform(canvases[i]);
        return;
      }
    }
  };
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(run);
  else setTimeout(run, 16);
}

function stopShadowSpeechAttempt(shouldRender = true) {
  cancelRoleplayTimers();
  const wasActive = !!(speechEvalState.activeKey || speechEvalState.listening || speechEvalState.recording);
  if (typeof stopWaveform === 'function') stopWaveform();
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
  if (typeof stopWaveform === 'function') stopWaveform();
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
  if (ok && speechEvalState.activeKey === evalKey && speechEvalState.recording) {
    attachActiveShadowWaveform(evalKey);
  } else if (!ok && speechEvalState.activeKey === evalKey) {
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
    const started = startListening({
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
        if (typeof stopWaveform === 'function') stopWaveform();
        if (speechEvalState.activeKey === evalKey) {
          speechEvalState.activeKey = '';
          speechEvalState.listening = false;
          speechEvalState.recording = false;
        }
        setTimeout(() => render(), 70);
      }
    });
    if (started) attachActiveShadowWaveform(evalKey);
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
    return `<div class="qabas-shadow-strip flex items-center justify-between gap-2 flex-wrap text-[11px] font-extrabold text-rose-500"><div class="flex items-center gap-2 min-w-0"><span>🎙️ جارٍ الاستماع... تكلّم الآن</span><canvas class="qabas-wave-canvas hidden" data-wave-key="${escapeAttr(evalKey)}" width="112" height="24" aria-hidden="true"></canvas></div><button type="button" onclick="event.stopPropagation(); finishShadowSpeechAttempt()" class="min-h-[36px] px-3 py-1 rounded-lg bg-rose-500 text-white text-[11px] shrink-0">⏹ إيقاف وتقييم</button></div>`;
  }
  if (isRecording) {
    return `<div class="qabas-shadow-strip flex items-center justify-between gap-2 flex-wrap text-[11px] font-extrabold text-rose-500"><div class="flex items-center gap-2 min-w-0"><span>● جارٍ تسجيل صوتك للمقارنة...</span><canvas class="qabas-wave-canvas hidden" data-wave-key="${escapeAttr(evalKey)}" width="112" height="24" aria-hidden="true"></canvas></div><button type="button" onclick="event.stopPropagation(); stopShadowSpeechAttempt(true)" class="min-h-[36px] px-3 py-1 rounded-lg bg-rose-500 text-white text-[11px] shrink-0">⏹ حفظ التسجيل</button></div>`;
  }
  const micDenied = (typeof isMicPermissionDenied === 'function' && isMicPermissionDenied())
    || !!(res && (res.errorCode === 'not-allowed' || res.errorCode === 'service-not-allowed'));
  const abBtn = (!hideInlineReplay && hasAudio && abMeta && abMeta.dlgId)
    ? `<button type="button" data-dlg-id="${escapeAttr(abMeta.dlgId)}" data-line-idx="${abMeta.lineIdx}" data-rec-key="${escapeAttr(evalKey)}" onclick="event.stopPropagation(); playDialogueABFromBtn(this)" class="qabas-ab-btn en-text px-2 py-0.5 rounded-lg bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border border-indigo-500/30 text-[10px] font-extrabold shrink-0" title="مقارنة الصوت الأصلي مع صوتك">A/B</button>`
    : '';
  const recTriggerBtn = (!hideInlineReplay && !micDenied && typeof isRecorderSupported === 'function' && isRecorderSupported())
    ? `<button type="button" data-rec-key="${escapeAttr(evalKey)}" onclick="event.stopPropagation(); toggleDialogueABRecordFromBtn(this)" class="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-[#1c2840] border border-slate-200 dark:border-[#24324a] text-slate-600 dark:text-slate-300 text-[10px] font-extrabold shrink-0" title="تسجيل صوتك منفصلاً للمقارنة">تسجيل ومقارنة</button>`
    : '';
  const replayBtn = (!hideInlineReplay && hasAudio)
    ? `<div class="inline-flex items-center gap-1 shrink-0"><button type="button" data-rec-key="${escapeAttr(evalKey)}" onclick="event.stopPropagation(); playShadowRecordingFromBtn(this)" class="px-2 py-0.5 rounded-lg bg-slate-200/80 dark:bg-[#1c2840] text-slate-700 dark:text-slate-200 text-[10px] font-extrabold">● سماع صوتي</button>${abBtn}</div>`
    : recTriggerBtn;
  if (res && Array.isArray(res.words) && res.words.length) {
    const score = Number(res.score) || 0;
    const badgeCls = score >= 80
      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
      : (score >= 50 ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30' : 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30');
    const diffHtml = res.words.map(w => {
      const st = w.status || (w.matched ? 'matched' : (w.close ? 'close' : 'missed'));
      const cls = st === 'matched' ? 'qabas-word-ok' : (st === 'close' ? 'qabas-word-close' : 'qabas-word-miss');
      const tip = st === 'matched' ? 'نطق صحيح' : (st === 'close' ? 'قريبة نطقياً (نصف درجة)' : 'كلمة مفقودة أو غير مطابقة');
      return `<span class="qabas-word-token ${cls}" title="${tip}">${escapeHtml(w.text)}</span>`;
    }).join('');
    const heardHtml = res.spoken
      ? `<div class="qabas-heard-line text-[11px] text-slate-500 dark:text-slate-400">سمعت: <span dir="ltr" class="qabas-heard-ltr en-text font-semibold text-slate-700 dark:text-slate-200">"${escapeHtml(res.spoken)}"</span></div>`
      : '';
    return `
      <div class="qabas-shadow-strip space-y-1.5">
        <div class="flex items-center justify-between gap-2">
          <span class="en-text px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${badgeCls}">${score}%</span>
          ${replayBtn}
        </div>
        <div dir="ltr" class="qabas-word-diff-ltr en-text text-xs leading-relaxed flex flex-wrap gap-x-1.5 gap-y-1" aria-label="مقارنة النطق كلمة بكلمة">${diffHtml}</div>
        ${heardHtml}
      </div>
    `;
  }
  if (res && res.error) {
    return `<div class="qabas-shadow-strip flex items-center justify-between gap-2 text-[11px] font-bold text-amber-600 dark:text-amber-300"><span>${escapeHtml(res.error)}</span>${replayBtn}</div>`;
  }
  if (hasAudio && !hideInlineReplay) {
    return `<div class="qabas-shadow-strip flex items-center justify-between gap-2 text-[11px] font-bold text-slate-500 dark:text-slate-400"><span>تم حفظ تسجيلك محلياً</span>${replayBtn}</div>`;
  }
  return '';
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
  dialogueRenderLimit = 20;
  pushNavState();
  render();
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function renderPaginatedDialogueListHtml(list) {
  const visible = list.slice(0, dialogueRenderLimit);
  const remaining = Math.max(0, list.length - visible.length);
  return `
    <div class="space-y-3">
      ${visible.map(renderDialogueSummaryCard).join('')}
      ${remaining > 0 ? `<button type="button" onclick="loadMoreDialogues()" class="w-full py-3 rounded-2xl bg-white dark:bg-[#131c2e] border border-teal-500/35 text-teal-600 dark:text-teal-400 text-xs font-extrabold">تحميل المزيد (متبقي ${remaining})</button>` : ''}
    </div>
  `;
}

function loadMoreDialogues() {
  dialogueRenderLimit += 20;
  const slot = document.getElementById('dialoguesListSlot');
  if (slot) slot.innerHTML = renderDialoguesBodyHtml();
  else render();
}

function setDialogueLevelFilter(lv) {
  dialogueLevelFilter = lv || 'ALL';
  dialogueRenderLimit = 20;
  const slot = document.getElementById('dialoguesListSlot');
  if (slot) slot.innerHTML = renderDialoguesBodyHtml();
  else render();
  if (typeof refreshStudyFilterSheetIfOpen === 'function') refreshStudyFilterSheetIfOpen();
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
      ? renderPaginatedDialogueListHtml(filtered)
      : `
        <div class="p-6 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-center space-y-2.5">
          <div class="text-xs text-slate-500 font-bold">لا توجد محادثات مطابقة.</div>
          ${dialogueGroupSearch.trim() ? `<button type="button" onclick="clearDialogueGroupSearch()" class="inline-flex items-center justify-center min-h-[36px] px-3.5 py-1.5 rounded-xl bg-teal-500/15 text-teal-700 dark:text-teal-300 border border-teal-500/30 text-xs font-extrabold active:scale-95 transition">✕ مسح البحث</button>` : ''}
        </div>
      `;
  }
  if (activeDialogueGroup) {
    const grpMeta = groupsSummary.find(g => g.id === activeDialogueGroup) || { id: activeDialogueGroup, label: activeDialogueGroup, icon: '🗣️', total: 0, items: [] };
    return `
      <div class="px-3.5 py-2.5 rounded-2xl bg-white dark:bg-[#131c2e] border border-teal-500/35 flex items-center justify-between gap-2">
        <div class="font-extrabold text-sm truncate">${grpMeta.icon} ${escapeHtml(grpMeta.label)}</div>
        <span class="en-text text-xs font-extrabold text-teal-600 dark:text-teal-400 shrink-0">${grpMeta.total} محادثة</span>
      </div>
      ${grpMeta.items.length ? renderPaginatedDialogueListHtml(grpMeta.items) : `<div class="p-6 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-center text-xs text-slate-500 font-bold">لا توجد محادثات في هذا التصنيف بعد.</div>`}
    `;
  }
  return renderGroupedCardsWithEmptyToggle(groupsSummary, renderGroupCard, {
    stateKey: 'dialogues',
    emptyFallbackText: 'لا توجد محادثات بعد.'
  });
}

function clearDialogueGroupSearch() {
  dialogueGroupSearch = '';
  dialogueRenderLimit = 20;
  clearTimeout(dialogueSearchDebounceTimer);
  const inp = document.getElementById('dialogueSearchInput');
  if (inp) {
    inp.value = '';
    inp.focus();
  }
  const clearBtn = document.getElementById('btnClearDialogueSearch');
  if (clearBtn) {
    clearBtn.classList.add('hidden');
    clearBtn.classList.remove('flex');
  }
  const slot = document.getElementById('dialoguesListSlot');
  if (slot) slot.innerHTML = renderDialoguesBodyHtml();
  else render();
  if (typeof updateStudySheetTriggerBadge === 'function') updateStudySheetTriggerBadge();
  if (typeof updateStudySheetLiveCounts === 'function') updateStudySheetLiveCounts();
}

function updateDialoguesSearchResults(val) {
  dialogueGroupSearch = val;
  dialogueRenderLimit = 20;
  const clearBtn = document.getElementById('btnClearDialogueSearch');
  const hasVal = !!String(val || '').trim();
  if (clearBtn) {
    clearBtn.classList.toggle('hidden', !hasVal);
    clearBtn.classList.toggle('flex', hasVal);
  }
  if (typeof updateStudySheetTriggerBadge === 'function') updateStudySheetTriggerBadge();
  if (typeof updateStudySheetLiveCounts === 'function') updateStudySheetLiveCounts();
  clearTimeout(dialogueSearchDebounceTimer);
  dialogueSearchDebounceTimer = setTimeout(() => {
    const slot = document.getElementById('dialoguesListSlot');
    if (slot) slot.innerHTML = renderDialoguesBodyHtml();
    else render();
  }, 150);
}

function renderDialoguesSection() {
  const bodyHtml = renderDialoguesBodyHtml();
  return `
    <div class="space-y-3">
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
    speechProfile: spPlan,
    mediaTitle: line.en,
    mediaArtist: `${line.name || code} — ${d.arabicTitle || d.title || 'محادثة'}`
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

const SHADOW_PAUSE_LS_KEY = 'qabas_shadow_pause_ms';
const SHADOW_PAUSE_OPTIONS = [
  { ms: 300, label: '0.3 ث' },
  { ms: 1000, label: '1 ث' },
  { ms: 2000, label: '2 ث' },
  { ms: 3000, label: '3 ث' },
  { ms: 5000, label: '5 ث' }
];
let shadowingPauseMs = (() => {
  try {
    const v = Number(localStorage.getItem(SHADOW_PAUSE_LS_KEY));
    if (SHADOW_PAUSE_OPTIONS.some(o => o.ms === v)) return v;
  } catch {}
  return 1000;
})();

function getShadowingPauseMs() {
  return shadowingPauseMs;
}

function setShadowingPauseMs(ms) {
  const num = Number(ms);
  const found = SHADOW_PAUSE_OPTIONS.find(o => o.ms === num);
  shadowingPauseMs = found ? found.ms : 1000;
  try { localStorage.setItem(SHADOW_PAUSE_LS_KEY, String(shadowingPauseMs)); } catch {}
  if (typeof showToast === 'function') {
    const lbl = (SHADOW_PAUSE_OPTIONS.find(o => o.ms === shadowingPauseMs) || {}).label || `${shadowingPauseMs}ms`;
    showToast(`توقّف الترديد: ${lbl}`);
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
      speechProfile: spPlan,
      mediaTitle: line.en,
      mediaArtist: `${line.name || code} — ${d.arabicTitle || d.title || 'محادثة'}`
    });
    if (dialogueSeqState.runId !== myRunId || !dialogueSeqState.playing) break;
    if (!ok) break;
    const pauseMs = getShadowingPauseMs();
    let waited = 0;
    while (waited < pauseMs && dialogueSeqState.runId === myRunId && dialogueSeqState.playing) {
      const chunk = Math.min(100, pauseMs - waited);
      await new Promise(r => setTimeout(r, chunk));
      waited += chunk;
    }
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
        <button type="button" onclick="toggleRoleplaySummary(false)" aria-label="إغلاق" class="text-xs font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 px-1.5">✕</button>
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
    ['words', 'كلمات'],
    ['phrases', 'عبارات'],
    ['focus', 'التركيز']
  ];

  let body = '';
  if (activeDialogueTab === 'scene') {
    const hasLineAudio = Array.isArray(d.lines) && d.lines.some((l, idx) => {
      if (!l) return false;
      if (String(l.audioUrl || '').trim()) return true;
      if (typeof isCardCached === 'function' && isCardCached(`${d.id}_L${idx}`, l.en, settings.dialect)) return true;
      return false;
    });
    body = `
      <div class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-3">
        ${d.setting ? `<div class="text-sm font-bold leading-relaxed">${escapeHtml(d.setting)}</div>` : ''}
        ${d.note ? `<div class="text-xs text-slate-500 dark:text-[#94a3b8] leading-relaxed">💡 ${escapeHtml(d.note)}</div>` : ''}
        ${d.audioId
          ? `<button type="button" data-audio-id="${escapeAttr(d.audioId)}" data-audio-title="${escapeAttr(d.title)}" onclick="playAudioFromBtn(this)" class="w-full py-3 rounded-xl bg-teal-500 text-slate-950 font-extrabold text-sm">▶ تشغيل الصوت المرتبط (MP3)</button>`
          : (!hasLineAudio ? `<div class="p-3 rounded-xl bg-slate-100 dark:bg-[#1c2840] text-xs text-slate-500 dark:text-[#94a3b8]">لا يوجد ملف MP3 مرتبط بهذه المحادثة بعد. يمكنك تشغيلها بتعدّد الأصوات التلقائي أدناه أو ربط MP3 من «الأرشيف ← الاستيراد».</div>` : '')
        }
        ${(d.lines && d.lines.length) ? `<button type="button" data-dlg-id="${escapeAttr(d.id)}" onclick="toggleDialogueSeqFromBtn(this)" title="الترديد الفوري خلف المتحدث (Shadowing)" class="w-full py-3 rounded-xl bg-indigo-500 text-white font-extrabold text-xs">🗣️ ترديد بتعدّد الأصوات</button>` : ''}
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
    const speakerAvatarMap = {};
    (() => {
      const firstCharCounts = {};
      const cleaned = speakers.map(sp => {
        const raw = String(sp.name || sp.code || '').trim();
        const first = raw.charAt(0).toUpperCase();
        if (first) firstCharCounts[first] = (firstCharCounts[first] || 0) + 1;
        return { code: sp.code, raw, first };
      });
      cleaned.forEach(sp => {
        if (!sp.raw) {
          speakerAvatarMap[sp.code] = String(sp.code || '?').slice(0, 2);
          return;
        }
        if (firstCharCounts[sp.first] > 1 && sp.raw.length >= 2) {
          const second = sp.raw.charAt(1).toLowerCase();
          speakerAvatarMap[sp.code] = sp.first + second;
        } else {
          speakerAvatarMap[sp.code] = sp.first;
        }
      });
    })();

    body = `
      <div id="inlineAudioNoticeSlot"></div>

      <!-- Unified Shadowing + Role-play Controls (compact, 40px touch targets) -->
      ${(() => {
        const autoAdvOn = isDialogueAutoAdvanceEnabled();
        const handsFreeOn = isDialogueHandsFreeEnabled();
        const activeFlagsBadge = (autoAdvOn || handsFreeOn)
          ? `<span id="roleplaySettingsBadge" class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-[#1c2840] border border-slate-200 dark:border-[#24324a] text-[10px] font-bold text-slate-500 dark:text-slate-300 shrink-0" title="${escapeAttr([autoAdvOn ? 'انتقال تلقائي مفعّل' : '', handsFreeOn ? 'بدون لمس مفعّل' : ''].filter(Boolean).join(' • '))}">${autoAdvOn ? '<span aria-label="انتقال تلقائي مفعّل">⚡</span>' : ''}${handsFreeOn ? '<span aria-label="بدون لمس مفعّل">🎙️</span>' : ''}</span>`
          : '';
        const curPauseMs = getShadowingPauseMs();
        const pauseSelect = lines.length
          ? `<select id="shadowPauseSelect" aria-label="مدة التوقف للترديد" title="مدة التوقف بين الجمل للترديد" onchange="setShadowingPauseMs(this.value)" class="min-h-[40px] px-2 py-1.5 rounded-xl bg-slate-100 dark:bg-[#1c2840] border border-slate-200 dark:border-[#24324a] text-[11px] font-extrabold shrink-0 focus:outline-none focus:border-teal-400">${SHADOW_PAUSE_OPTIONS.map(o => `<option value="${o.ms}" ${curPauseMs === o.ms ? 'selected' : ''}>⏱ ${o.label}</option>`).join('')}</select>`
          : '';
        const slow06Btn = `<button type="button" onclick="toggleSlow06Speed()" aria-pressed="${speechRate === 0.6 ? 'true' : 'false'}" dir="ltr" class="qabas-slow06-btn en-text min-h-[40px] min-w-[44px] px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-[#1c2840] border border-slate-200 dark:border-[#24324a] text-xs font-extrabold shrink-0 ${speechRate === 0.6 ? 'is-active' : ''}" title="نطق بطيء جداً 0.6×">🐢 0.6×</button>`;
        const speedBtn = `<button type="button" onclick="toggleShadowSpeed()" aria-pressed="${speechRate < 1 ? 'true' : 'false'}" dir="ltr" class="qabas-speed-toggle en-text min-h-[40px] min-w-[44px] px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-[#1c2840] border border-slate-200 dark:border-[#24324a] text-xs font-extrabold shrink-0 ${speechRate < 1 ? 'is-slow' : ''}" title="تبديل سرعة النطق (0.5x / 0.6x / 0.75x / 1x / 1.25x)">${speechRate}x</button>`;
        return `
          <div id="roleplayControlsBar" class="p-2.5 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] space-y-2">
            <div class="flex items-center justify-between gap-1.5 flex-wrap">
              <div class="flex items-center gap-1.5 flex-wrap">
                ${lines.length ? `
                  <button type="button" id="btnToggleDialogueSeq" data-dlg-id="${escapeAttr(d.id)}" onclick="toggleDialogueSeqFromBtn(this)" title="الترديد الفوري خلف المتحدث (Shadowing)" class="min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-extrabold transition ${isSeqPlaying ? 'bg-amber-500 text-slate-950' : 'bg-teal-500 text-slate-950'}">
                    ${isSeqPlaying ? `⏸ إيقاف مؤقت (${Math.max(1, dialogueSeqState.lineIdx + 1)}/${lines.length})` : (isSeqPaused ? `▶ متابعة (${Math.min(lines.length, dialogueSeqState.lineIdx + 1)}/${lines.length})` : '▶ ترديد')}
                  </button>
                  ${(isSeqPlaying || isSeqPaused) ? `<button type="button" onclick="stopDialogueSequence(true)" class="min-h-[40px] px-2.5 py-1.5 rounded-xl text-xs font-extrabold bg-rose-500 text-white">⏹ إيقاف الترديد</button>` : ''}
                ` : ''}
                ${activeFlagsBadge}
              </div>
              <div class="flex items-center gap-1.5 shrink-0 flex-wrap">
                ${pauseSelect}
                ${slow06Btn}
                ${speedBtn}
              </div>
            </div>
            <div class="flex items-center gap-1.5 flex-wrap">
              <span class="text-[11px] font-bold text-slate-400 shrink-0">🎭 الدور:</span>
              <button type="button" onclick="shadowingTarget='none'; revealedShadowLines.clear(); render()" class="min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold border ${shadowingTarget==='none'?'bg-teal-500 text-slate-950 border-teal-500':'bg-slate-50 dark:bg-[#0f172a] border-slate-200 dark:border-[#24324a]'}">إلغاء الدور</button>
              ${speakers.map(sp => {
                const p = SPEAKER_PALETTES[speakerMap[sp.code] % SPEAKER_PALETTES.length];
                const isActive = shadowingTarget === sp.code;
                const gIcon = sp.gender === 'female' ? '♀' : (sp.gender === 'male' ? '♂' : '');
                return `<button type="button" data-speaker="${escapeAttr(sp.code)}" onclick="setShadowTargetFromBtn(this)" class="min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 ${isActive ? p.btnActive : 'bg-slate-50 dark:bg-[#0f172a] border-slate-200 dark:border-[#24324a]'}"><span class="w-2 h-2 rounded-full ${p.dot} shrink-0"></span><span>${escapeHtml(sp.name)}${gIcon ? ` ${gIcon}` : ''}</span></button>`;
              }).join('')}
              ${shadowingTarget !== 'none' ? `
                <div id="roleplayControlsRow2" class="inline-flex items-center rounded-xl border border-slate-200 dark:border-[#24324a] bg-slate-100 dark:bg-[#0f172a] p-0.5 text-xs font-bold shrink-0">
                  <button type="button" onclick="toggleRoleplayHideText(false)" class="min-h-[40px] px-3 py-1.5 rounded-lg whitespace-nowrap ${!roleplayHideText ? 'bg-teal-500 text-slate-950' : 'text-slate-600 dark:text-slate-300'}">إظهار نصّي</button>
                  <button type="button" onclick="toggleRoleplayHideText(true)" class="min-h-[40px] px-3 py-1.5 rounded-lg whitespace-nowrap ${roleplayHideText ? 'bg-teal-500 text-slate-950' : 'text-slate-600 dark:text-slate-300'}">إخفاء نصّي</button>
                </div>
              ` : ''}
            </div>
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
          const initial = escapeHtml(speakerAvatarMap[code] || String(l.name || code).trim().charAt(0).toUpperCase() || code);
          const mainAr = String(l.msa || l.ar || '').trim();
          const iraqiTxt = (settings.showIraqi !== false && l.iraqi) ? String(l.iraqi).trim() : '';
          const pronArTxt = (settings.showPronAr !== false && l.pronAr) ? String(l.pronAr).trim() : '';

          return `
            <div class="flex items-end gap-2 ${isLeftSide ? 'flex-row-reverse' : 'flex-row'}">
              <div dir="ltr" class="en-text w-8 h-8 rounded-full ${p.avatar} text-xs font-extrabold flex items-center justify-center shrink-0 mb-0.5">${initial}</div>
              <div data-dlg-bubble-idx="${idx}" ${isRoleHidden ? `onclick="toggleRevealDialogueLine(${idx}, true, ${isHintMasked ? 'true' : 'false'})"` : ''} class="max-w-[85%] p-3.5 rounded-2xl border ${p.bubble} ${isLeftSide ? 'rounded-tl-sm' : 'rounded-tr-sm'} space-y-1.5 transition ${isRoleHidden ? 'cursor-pointer' : ''} ${isRoleTurnNow ? 'ring-2 ring-amber-400' : (isActiveLine ? 'ring-2 ring-teal-400' : '')}">
                <div class="flex items-center justify-between gap-2">
                  <div class="flex items-center gap-1.5 min-w-0">
                    <span class="en-text text-[11px] font-extrabold ${p.name} truncate">${escapeHtml(l.name || code)}</span>
                    ${isRoleLine ? `<span class="px-1.5 py-0.5 rounded-md bg-amber-500/20 text-amber-600 dark:text-amber-300 text-[10px] font-extrabold">دورك</span>` : ''}
                    <span data-cache-dot-id="${escapeAttr(lineCardId)}" data-cache-dot-text="${escapeAttr(l.en)}" class="inline-block w-2 h-2 rounded-full shrink-0 ${cached?'bg-teal-400':'bg-slate-400/40 dark:bg-slate-600'}"></span>
                  </div>
                  <div class="flex items-center gap-1.5 shrink-0">
                    ${canToggleReveal ? `<button type="button" onclick="event.stopPropagation(); toggleRevealDialogueLine(${idx}, ${isRoleHidden ? 'true' : 'false'}, ${isHintMasked ? 'true' : 'false'})" class="qabas-hint-reveal-btn" title="${isLineRevealed ? 'إخفاء السطر مجدداً' : 'كشف السطر مؤقتاً'}">${isLineRevealed ? '🙈 إخفاء' : '👁 كشف'}</button>` : ''}
                    <button type="button" data-dlg-id="${escapeAttr(d.id)}" data-line-idx="${idx}" onclick="event.stopPropagation(); speakDialogueLineFromBtn(this)" class="min-w-[40px] min-h-[40px] px-2 rounded-xl bg-white/80 dark:bg-[#0b1220]/80 text-teal-600 dark:text-teal-400 text-sm inline-flex items-center justify-center shrink-0" title="استماع بصوت الشخصية" aria-label="استماع بصوت الشخصية">🔊</button>
                  </div>
                </div>
                <div class="en-text text-sm font-semibold leading-relaxed text-slate-900 dark:text-white ${isBlurred ? 'shadow-blur' : ''}">${lineEnHtml}</div>
                ${mainAr ? `<div class="border-t border-slate-300/40 dark:border-white/10 pt-1.5 text-xs text-slate-700 dark:text-slate-200">${escapeHtml(mainAr)}</div>` : ''}
                ${iraqiTxt ? `<div class="text-[11px] text-teal-600 dark:text-teal-400 font-semibold">العامية: ${escapeHtml(iraqiTxt)}</div>` : ''}
                ${pronArTxt ? `<div class="pron-ar-hint text-[11px] text-slate-400 dark:text-[#94a3b8]/85 ${isBlurred || (isRoleUnrevealed && !isLineRevealed) ? 'shadow-blur' : ''}">النطق: ${escapeHtml(pronArTxt)}</div>` : ''}
                ${isRoleUnrevealed ? `<div class="text-[10px] font-bold text-slate-500 dark:text-slate-400">انقر على الفقاعة لإظهار النص الإنجليزي</div>` : ''}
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
          ${settings.showIraqi !== false && w.iraqi ? `<div class="text-[11px] text-teal-500">${escapeHtml(w.iraqi)}</div>` : ''}
        </div>
        <button type="button" data-dlg-id="${escapeAttr(d.id)}" data-word-idx="${idx}" onclick="addDlgWordFromBtn(this)" class="px-3 py-1.5 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 text-xs font-extrabold shrink-0">+ أضف</button>
      </div>
    `).join('') || `<div class="p-4 text-center text-xs text-slate-400">لا توجد كلمات إضافية.</div>`}</div>`;
  } else if (activeDialogueTab === 'phrases') {
    body = `<div class="space-y-2.5">${(d.phrases || []).map((ph, idx) => {
      const existingSent = (items.sentences || []).find(x => normalizeEnKey(x.en) === normalizeEnKey(ph.en));
      const inReview = !!(existingSent && !isCardNew(existingSent));
      const ttsId = `${d.id}_ph_${idx}`;
      return `
      <div class="p-3.5 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] flex items-center justify-between gap-2.5">
        <div class="min-w-0 flex-1 space-y-1">
          <div class="en-text font-extrabold text-sm">${escapeHtml(ph.en)}</div>
          <div class="text-xs text-slate-600 dark:text-slate-300">${escapeHtml(ph.msa)}</div>
          ${settings.showIraqi !== false && ph.iraqi ? `<div class="text-[11px] text-teal-600 dark:text-teal-400 font-semibold">${escapeHtml(ph.iraqi)}</div>` : ''}
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <button type="button" data-tts-id="${escapeAttr(ttsId)}" data-tts-text="${escapeAttr(ph.en || '')}" onclick="speakFromBtn(this)" class="min-w-[40px] min-h-[40px] px-2.5 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 text-sm font-bold inline-flex items-center justify-center shrink-0" title="استماع للعبارة" aria-label="استماع للعبارة">🔊</button>
          ${inReview
            ? `<span class="min-h-[40px] px-3 py-1.5 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 text-xs font-extrabold inline-flex items-center justify-center shrink-0">✓ في المراجعة</span>`
            : `<button type="button" data-dlg-id="${escapeAttr(d.id)}" data-phrase-idx="${idx}" onclick="addDlgPhraseFromBtn(this)" class="min-h-[40px] px-3 py-1.5 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 text-xs font-extrabold inline-flex items-center justify-center shrink-0">+ أضف</button>`}
        </div>
      </div>
    `;
    }).join('') || `<div class="p-4 text-center text-xs text-slate-400">لا توجد عبارات إضافية.</div>`}</div>`;
  } else if (activeDialogueTab === 'focus') {
    body = `<div class="p-4 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a] text-sm leading-relaxed font-semibold">${escapeHtml(d.languageFocus || 'لا توجد ملاحظة تركيز لغوي.')}</div>`;
  }

  return `
    <div class="space-y-2.5 animate-fade">
      <div class="px-3.5 py-2.5 rounded-2xl bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-[#24324a]">
        <div class="en-text font-extrabold text-base sm:text-lg leading-snug">${escapeHtml(d.title)}</div>
        ${d.arabicTitle ? `<div class="text-xs text-slate-500 dark:text-[#94a3b8] font-bold">${escapeHtml(d.arabicTitle)}</div>` : ''}
      </div>
      <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        ${tabs.map(([k, lbl]) => `<button type="button" onclick="if('${k}'!=='lines'){ stopDialogueSequence(false); if(typeof clearLastRecording==='function') clearLastRecording(); } activeDialogueTab='${k}'; render()" class="shrink-0 min-h-[40px] px-2.5 py-1.5 rounded-xl text-xs font-extrabold border whitespace-nowrap ${activeDialogueTab===k?'bg-teal-500 text-slate-950 border-teal-500':'bg-white dark:bg-[#131c2e] border-slate-200 dark:border-[#24324a]'}">${lbl}</button>`).join('')}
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

function addDialoguePhraseToReview(dlgId, phraseIdx) {
  const d = (items.dialogues || []).find(x => x.id === dlgId);
  const ph = d?.phrases?.[phraseIdx];
  if (!ph || !String(ph.en || '').trim()) return;
  const key = normalizeEnKey(ph.en);
  const existing = (items.sentences || []).find(x => normalizeEnKey(x.en) === key);
  if (existing) {
    if (!isCardNew(existing)) {
      showToast('العبارة مضافة للمراجعة مسبقاً ✓');
      return;
    }
    if (typeof markCardStudied === 'function') {
      markCardStudied('sentences', existing.id);
    }
    return;
  }
  const nowTs = Date.now();
  const newId = 's_ph_' + nowTs + '_' + phraseIdx;
  const newCard = {
    id: newId,
    en: String(ph.en || '').trim(),
    msa: String(ph.msa || '').trim(),
    iraqi: String(ph.iraqi || '').trim(),
    level: String(d.level || '').trim(),
    group: d.group || 'محادثات',
    topic: d.topic || d.arabicTitle || 'محادثات',
    note: `من محادثة: ${d.title}`,
    favorite: false,
    status: 'new',
    inReview: false,
    updatedAt: nowTs
  };
  if (!Array.isArray(items.sentences)) items.sentences = [];
  items.sentences.unshift(newCard);
  if (typeof markCardStudied === 'function') {
    markCardStudied('sentences', newId);
  } else {
    newCard.status = 'review';
    newCard.inReview = true;
    persistItems();
    render();
    showToast('تمت إضافة العبارة إلى المراجعة ✓');
  }
}
