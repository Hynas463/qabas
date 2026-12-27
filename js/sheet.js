/*************************************************************************
 * QABAS REUSABLE ACCESSIBLE BOTTOM SHEET (v76)
 * Lightweight Vanilla JS bottom sheet with:
 * - No drag handle, no touch/swipe handlers
 * - Close via × button, scrim click, Escape key, or Back (popstate/navStack)
 * - Background inert sync + focus restoration to trigger element
 *************************************************************************/

(function initQabasBottomSheet() {
  const state = {
    open: false,
    id: '',
    triggerEl: null,
    triggerId: '',
    onClose: null,
    keydownBound: false
  };

  function getEls() {
    return {
      scrim: document.getElementById('qabasSheetScrim'),
      sheet: document.getElementById('qabasBottomSheet'),
      title: document.getElementById('qabasSheetTitle'),
      body: document.getElementById('qabasSheetBody'),
      footer: document.getElementById('qabasSheetFooter'),
      doneBtn: document.getElementById('qabasSheetDoneBtn'),
      closeBtn: document.getElementById('qabasSheetCloseBtn')
    };
  }

  function isOpen() {
    return !!state.open;
  }

  function getActiveId() {
    return state.open ? state.id : '';
  }

  function bindGlobalKeydown() {
    if (state.keydownBound) return;
    state.keydownBound = true;
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && state.open) {
        e.preventDefault();
        close();
      }
    });
  }

  function open(opts = {}) {
    const els = getEls();
    if (!els.sheet || !els.scrim) return false;
    bindGlobalKeydown();

    const wasOpen = state.open;
    state.id = String(opts.id || 'default');
    state.onClose = typeof opts.onClose === 'function' ? opts.onClose : null;

    if (!wasOpen) {
      const trig = opts.triggerEl || document.activeElement;
      state.triggerEl = (trig && trig instanceof HTMLElement) ? trig : null;
      state.triggerId = String(opts.triggerId || (state.triggerEl && state.triggerEl.id) || '');
    }

    if (els.title) els.title.textContent = String(opts.title || 'تخصيص وبحث');
    if (els.body && typeof opts.bodyHtml === 'string') {
      els.body.innerHTML = opts.bodyHtml;
      if (!wasOpen) els.body.scrollTop = 0;
    }
    if (els.doneBtn) {
      els.doneBtn.textContent = String(opts.doneLabel || 'تم');
    }

    if (!wasOpen) {
      state.open = true;
      els.sheet.inert = false;
      els.sheet.removeAttribute('aria-hidden');
      els.sheet.setAttribute('aria-modal', 'true');
      els.scrim.removeAttribute('aria-hidden');
      els.scrim.classList.add('is-open');
      els.sheet.classList.add('is-open');
      document.body.classList.add('qabas-sheet-open');

      if (typeof syncOverlayInert === 'function') syncOverlayInert();
      if (typeof pushNavOverlayHistory === 'function') pushNavOverlayHistory();

      if (opts.focusSelector) {
        const target = els.sheet.querySelector(opts.focusSelector);
        if (target && typeof target.focus === 'function') {
          try { target.focus({ preventScroll: true }); } catch {}
        }
      } else if (els.closeBtn && typeof els.closeBtn.focus === 'function') {
        try { els.closeBtn.focus({ preventScroll: true }); } catch {}
      }
    }
    return true;
  }

  function updateBody(bodyHtml, opts = {}) {
    const els = getEls();
    if (!state.open || !els.body) return;
    const prevScroll = els.body.scrollTop;
    els.body.innerHTML = bodyHtml;
    els.body.scrollTop = prevScroll;
    if (opts.title && els.title) els.title.textContent = String(opts.title);
    if (opts.doneLabel && els.doneBtn) els.doneBtn.textContent = String(opts.doneLabel);
  }

  function close(opts = {}) {
    const els = getEls();
    const wasOpen = state.open;
    state.open = false;

    if (els.sheet) {
      els.sheet.classList.remove('is-open');
      els.sheet.setAttribute('aria-hidden', 'true');
      els.sheet.removeAttribute('aria-modal');
      els.sheet.inert = true;
    }
    if (els.scrim) {
      els.scrim.classList.remove('is-open');
      els.scrim.setAttribute('aria-hidden', 'true');
    }
    document.body.classList.remove('qabas-sheet-open');

    if (typeof syncOverlayInert === 'function') syncOverlayInert();

    const cb = state.onClose;
    const savedEl = state.triggerEl;
    const savedId = state.triggerId;
    state.id = '';
    state.onClose = null;
    state.triggerEl = null;
    state.triggerId = '';

    if (wasOpen) {
      if (cb) {
        try { cb(); } catch {}
      }
      if (opts.restoreFocus !== false) {
        let target = (savedEl && savedEl.isConnected) ? savedEl : null;
        if (!target && savedId) target = document.getElementById(savedId);
        if (target && typeof target.focus === 'function' && !target.inert) {
          try { target.focus({ preventScroll: true }); } catch {}
        }
      }
      if (!opts.fromPopState && typeof history !== 'undefined' && history.state && history.state.qabasOverlay === true) {
        if (typeof navHistoryDepth === 'number' && navHistoryDepth > 1 && typeof silentHistoryBack === 'function') {
          silentHistoryBack();
        } else if (history.replaceState) {
          try { history.replaceState({ qabasGuard: true }, ''); } catch {}
        }
      }
    }
    return wasOpen;
  }

  window.QabasSheet = {
    open,
    close,
    updateBody,
    isOpen,
    getActiveId
  };
  window.isQabasSheetOpen = isOpen;
  window.closeQabasSheet = close;
})();
