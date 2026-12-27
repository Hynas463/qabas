/*************************************************************************
 * QABAS — SECURITY & SAFE DOM EVENT DELEGATORS (XSS Protection)
 *************************************************************************/
function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeAttr(str) {
  return escapeHtml(str);
}

function sanitizeId(raw, fallbackPrefix = 'c') {
  const cleaned = String(raw ?? '').trim().replace(/[^A-Za-z0-9_.:-]/g, '_');
  return cleaned || `${fallbackPrefix}_${Date.now()}`;
}

function speakFromBtn(el) {
  if (!el) return;
  const text = el.getAttribute('data-tts-text') || '';
  const cardId = el.getAttribute('data-tts-id') || '';
  if (text) TTSEngine.speak(text, { cardId });
}

function regenerateFromBtn(el) {
  if (!el) return;
  const cardId = el.getAttribute('data-regen-id') || '';
  const text = el.getAttribute('data-tts-text') || '';
  if (cardId && text) regenerateItemAudio(cardId, text);
}

function playAudioFromBtn(el) {
  if (!el) return;
  const audioId = el.getAttribute('data-audio-id') || '';
  const title = el.getAttribute('data-audio-title') || '';
  if (audioId) playLinkedDialogueAudio(audioId, title);
}

function deleteAudioFromBtn(el) {
  if (!el) return;
  const audioId = el.getAttribute('data-audio-id') || '';
  if (audioId) deleteAudioRecord(audioId);
}

function toggleFavFromBtn(el) {
  if (!el) return;
  const sec = el.getAttribute('data-sec') || '';
  const id = el.getAttribute('data-id') || '';
  if (sec && id) toggleFavorite(sec, id);
}

function markStudiedFromBtn(el) {
  if (!el) return;
  const sec = el.getAttribute('data-sec') || '';
  const id = el.getAttribute('data-id') || '';
  if (sec && id) markCardStudied(sec, id);
}

function openItemModalFromBtn(el) {
  if (!el) return;
  const sec = el.getAttribute('data-sec') || 'sentences';
  const id = el.getAttribute('data-id') || null;
  openItemModal(sec, id);
}

function saveItemModalFromBtn(el) {
  if (!el) return;
  const sec = el.getAttribute('data-sec') || 'sentences';
  const id = el.getAttribute('data-id') || '';
  saveItemModal(sec, id);
}

function deleteItemFromBtn(el) {
  if (!el) return;
  const sec = el.getAttribute('data-sec') || '';
  const id = el.getAttribute('data-id') || '';
  if (sec && id) deleteItem(sec, id);
}

function applySm2FromBtn(el, quality) {
  if (!el) return;
  const id = el.getAttribute('data-card-id') || '';
  if (id) applySm2(id, quality);
}

function toggleSuspendFromBtn(el) {
  if (!el) return;
  const id = el.getAttribute('data-card-id') || '';
  if (id) toggleSuspendCard(id);
}

function openDialogueFromEl(el) {
  if (!el) return;
  const id = el.getAttribute('data-dlg-id') || '';
  if (!id) return;
  if (typeof stopDialogueSequence === 'function') stopDialogueSequence(false);
  if (typeof pushNavHistoryStep === 'function') pushNavHistoryStep();
  activeDialogueId = id;
  activeDialogueTab = 'lines';
  shadowingTarget = 'none';
  revealedShadowLines.clear();
  render();
}

function setShadowTargetFromBtn(el) {
  if (!el) return;
  shadowingTarget = el.getAttribute('data-speaker') || 'none';
  revealedShadowLines.clear();
  render();
}

function addDlgWordFromBtn(el) {
  if (!el) return;
  const dlgId = el.getAttribute('data-dlg-id') || '';
  const idx = Number(el.getAttribute('data-word-idx') || 0);
  if (dlgId) addDialogueWordToVocab(dlgId, idx);
}

function addDlgPhraseFromBtn(el) {
  if (!el) return;
  const dlgId = el.getAttribute('data-dlg-id') || '';
  const idx = Number(el.getAttribute('data-phrase-idx') || 0);
  if (dlgId) addDialoguePhraseToReview(dlgId, idx);
}

function toggleStatsSelectFromEl(el) {
  if (!el) return;
  const id = el.getAttribute('data-card-id') || '';
  if (id) toggleStatsCardSelect(id);
}


function startSectionReviewFromBtn(el) {
  if (!el) return;
  const sec = el.getAttribute('data-sec') || '';
  if (sec) startSectionReview(sec);
}

function startCustomSessionFromBtn(el) {
  if (!el) return;
  const id = el.getAttribute('data-session-id') || '';
  if (id) startCustomSession(id);
}

function deleteCustomSessionFromBtn(el) {
  if (!el) return;
  const id = el.getAttribute('data-session-id') || '';
  if (id) deleteCustomSession(id);
}

function renameCustomSessionFromBtn(el) {
  if (!el) return;
  const id = el.getAttribute('data-session-id') || '';
  if (id) openRenameCustomSessionModal(id);
}

function togglePinCustomSessionFromBtn(el) {
  if (!el) return;
  const id = el.getAttribute('data-session-id') || '';
  if (id) togglePinCustomSession(id);
}

function copyEnFromBtn(el) {
  if (!el) return;
  const text = el.getAttribute('data-copy-text') || '';
  if (text) copyCardEnText(text);
}

function selectDictFilterFromBtn(el) {
  if (!el) return;
  const filter = el.getAttribute('data-dict-filter') || 'all';
  startDictationSession(filter, dictState.level, false);
}

function selectDictLevelFromBtn(el) {
  if (!el) return;
  const level = el.getAttribute('data-dict-level') || 'easy';
  startDictationSession(dictState.filter, level, false);
}

function selectDictScopeModeFromBtn(el) {
  if (!el) return;
  const mode = el.getAttribute('data-dict-scope') || 'all';
  setDictationScopeMode(mode);
}

function downloadPackFromBtn(el) {
  if (!el) return;
  const packId = el.getAttribute('data-pack-id') || '';
  if (packId) downloadAndInstallPack(packId);
}

function speakDialogueLineFromBtn(el) {
  if (!el) return;
  const dlgId = el.getAttribute('data-dlg-id') || '';
  const lineIdx = parseInt(el.getAttribute('data-line-idx') || '-1', 10);
  if (dlgId && lineIdx >= 0) playDialogueSingleLine(dlgId, lineIdx);
}

function toggleDialogueSeqFromBtn(el) {
  if (!el) return;
  const dlgId = el.getAttribute('data-dlg-id') || '';
  if (dlgId) toggleDialogueSequence(dlgId);
}
