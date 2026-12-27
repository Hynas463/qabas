/*************************************************************************
 * QABAS DAILY ACTIVITY HEATMAP (v75)
 * Pure Vanilla JS + CSS Grid, 100% offline, zero external libraries.
 * Tracks local daily activity in localStorage (qabas_activity_log_v1,
 * max 120 days) without altering ts-fsrs, progressMap, or Supabase schema.
 *************************************************************************/
(function () {
  const ACTIVITY_LOG_KEY = 'qabas_activity_log_v1';
  const MAX_RETENTION_DAYS = 120;
  const HEATMAP_WEEKS = 12;
  const HEATMAP_DAYS = HEATMAP_WEEKS * 7; // 84 days
  const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  const WEEKDAY_LABELS = ['أحد', '', 'ثلا', '', 'خمي', '', 'سبت'];

  function pad2(n) {
    return n < 10 ? `0${n}` : String(n);
  }

  function toLocalIso(date) {
    if (typeof localDateIso === 'function') return localDateIso(date);
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
  }

  function getTodayIso() {
    if (typeof todayIso === 'function') return todayIso();
    return toLocalIso(new Date());
  }

  function shiftDate(baseDate, offsetDays) {
    const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
    d.setDate(d.getDate() + offsetDays);
    return d;
  }

  function pruneActivityLog(rawMap) {
    const out = {};
    if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) return out;
    const cutoffIso = toLocalIso(shiftDate(new Date(), -(MAX_RETENTION_DAYS - 1)));
    const keys = Object.keys(rawMap);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      if (!ISO_DATE_RE.test(k) || k < cutoffIso) continue;
      const val = Math.floor(Number(rawMap[k]) || 0);
      if (val > 0) out[k] = val;
    }
    return out;
  }

  function loadActivityLog() {
    try {
      const raw = localStorage.getItem(ACTIVITY_LOG_KEY);
      if (!raw) return {};
      return pruneActivityLog(JSON.parse(raw));
    } catch {
      return {};
    }
  }

  function saveActivityLog(map) {
    try {
      localStorage.setItem(ACTIVITY_LOG_KEY, JSON.stringify(pruneActivityLog(map)));
    } catch {}
  }

  function recordDailyActivity(delta = 1, dateIso) {
    const step = Math.floor(Number(delta) || 0);
    if (!step) return;
    const key = (typeof dateIso === 'string' && ISO_DATE_RE.test(dateIso)) ? dateIso : getTodayIso();
    const map = loadActivityLog();
    const next = Math.max(0, (Number(map[key]) || 0) + step);
    if (next > 0) map[key] = next;
    else delete map[key];
    saveActivityLog(map);
  }

  function revertDailyActivity(delta = 1, dateIso) {
    recordDailyActivity(-Math.abs(Math.floor(Number(delta) || 1)), dateIso);
  }

  function getMergedActivityMap() {
    const merged = loadActivityLog();
    if (typeof stats !== 'undefined' && stats && stats.history && typeof stats.history === 'object') {
      const cutoffIso = toLocalIso(shiftDate(new Date(), -(MAX_RETENTION_DAYS - 1)));
      const hKeys = Object.keys(stats.history);
      for (let i = 0; i < hKeys.length; i++) {
        const k = hKeys[i];
        if (!ISO_DATE_RE.test(k) || k < cutoffIso) continue;
        const hVal = Math.floor(Number(stats.history[k]) || 0);
        if (hVal > (merged[k] || 0)) merged[k] = hVal;
      }
    }
    return merged;
  }

  function getIntensityLevel(count) {
    if (count >= 15) return 3;
    if (count >= 5) return 2;
    if (count >= 1) return 1;
    return 0;
  }

  function formatActivityCountAr(count) {
    if (count === 0) return 'لا نشاط';
    if (count === 1) return 'نشاط واحد';
    if (count === 2) return 'نشاطان';
    if (count <= 10) return `${count} أنشطة`;
    return `${count} نشاطاً`;
  }

  function escAttr(str) {
    if (typeof escapeAttr === 'function') return escapeAttr(str);
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function renderActivityHeatmapCardHtml() {
    const activityMap = getMergedActivityMap();
    const today = new Date();
    const todayKey = toLocalIso(today);
    // Align grid columns to Sunday (row 0) through Saturday (row 6)
    const todayDow = today.getDay(); // 0=Sun..6=Sat
    const endOfWeek = shiftDate(today, 6 - todayDow);
    const startDate = shiftDate(endOfWeek, -(HEATMAP_DAYS - 1));

    let totalActions = 0;
    let activeDays = 0;
    const cellsHtml = [];

    for (let i = 0; i < HEATMAP_DAYS; i++) {
      const d = shiftDate(startDate, i);
      const iso = toLocalIso(d);
      const isFuture = iso > todayKey;
      const count = isFuture ? 0 : (activityMap[iso] || 0);
      const level = isFuture ? -1 : getIntensityLevel(count);

      if (!isFuture && count > 0) {
        totalActions += count;
        activeDays += 1;
      }

      if (isFuture) {
        cellsHtml.push('<span class="qabas-heatmap-cell is-future" aria-hidden="true"></span>');
        continue;
      }

      const isToday = iso === todayKey;
      const countLabel = formatActivityCountAr(count);
      const tooltipText = `${iso} • ${countLabel}`;
      const cls = `qabas-heatmap-cell is-l${level}${isToday ? ' is-today' : ''}`;
      cellsHtml.push(
        `<span class="${cls}" role="gridcell" tabindex="0" data-date="${escAttr(iso)}" data-count="${count}" title="${escAttr(tooltipText)}" aria-label="${escAttr(tooltipText)}" onclick="window.QabasHeatmap&&window.QabasHeatmap.selectCell(this)" onfocus="window.QabasHeatmap&&window.QabasHeatmap.selectCell(this)"></span>`
      );
    }

    const dayLabelsHtml = WEEKDAY_LABELS.map((lbl) =>
      `<span class="qabas-heatmap-day-label">${lbl}</span>`
    ).join('');

    const rangeStartIso = toLocalIso(shiftDate(today, -(HEATMAP_DAYS - 1)));
    const todayCount = activityMap[todayKey] || 0;

    return `
      <details id="statsActivityHeatmap" class="qabas-heatmap-card rounded-2xl overflow-hidden">
        <summary class="qabas-heatmap-summary p-4 flex items-center justify-between gap-2 cursor-pointer select-none">
          <div class="flex items-center gap-2 min-w-0">
            <span aria-hidden="true">🗓️</span>
            <span class="font-extrabold text-sm truncate">خريطة النشاط اليومي</span>
          </div>
          <div class="flex items-center gap-2 shrink-0 text-[11px] font-bold qabas-heatmap-muted">
            <span dir="ltr" class="en-text">${activeDays} / ${HEATMAP_DAYS}</span>
            <span aria-hidden="true">▾</span>
          </div>
        </summary>
        <div class="qabas-heatmap-body px-4 pb-4 pt-3 space-y-2.5">
          <div class="flex items-center justify-between gap-2 text-[11px] font-bold qabas-heatmap-muted flex-wrap">
            <span>آخر <span dir="ltr" class="en-text">12</span> أسبوعاً (<span dir="ltr" class="en-text">${totalActions}</span> نشاط)</span>
            <span id="qabasHeatmapReadout" class="qabas-heatmap-readout" aria-live="polite">
              <span dir="ltr" class="en-text">${escAttr(todayKey)}</span> · ${formatActivityCountAr(todayCount)}
            </span>
          </div>
          <div class="qabas-heatmap-wrap" role="grid" aria-label="خريطة حرارة النشاط اليومي لآخر 12 أسبوعاً">
            <div class="qabas-heatmap-days" aria-hidden="true">${dayLabelsHtml}</div>
            <div class="qabas-heatmap-grid">${cellsHtml.join('')}</div>
          </div>
          <div class="flex items-center justify-between gap-2 pt-1 text-[11px] font-bold qabas-heatmap-muted">
            <span dir="ltr" class="en-text text-[10px]">${escAttr(rangeStartIso)} → ${escAttr(todayKey)}</span>
            <div class="qabas-heatmap-legend flex items-center gap-1" aria-label="مستويات شدة النشاط من أقل إلى أكثر">
              <span>أقل</span>
              <span class="qabas-heatmap-swatch is-l0" title="0"></span>
              <span class="qabas-heatmap-swatch is-l1" title="1–4"></span>
              <span class="qabas-heatmap-swatch is-l2" title="5–14"></span>
              <span class="qabas-heatmap-swatch is-l3" title="15+"></span>
              <span>أكثر</span>
            </div>
          </div>
        </div>
      </details>
    `;
  }

  function selectCell(el) {
    if (!el) return;
    const readout = document.getElementById('qabasHeatmapReadout');
    if (!readout) return;
    const date = el.getAttribute('data-date') || '';
    const count = Math.max(0, Math.floor(Number(el.getAttribute('data-count')) || 0));
    readout.innerHTML = `<span dir="ltr" class="en-text">${escAttr(date)}</span> · ${formatActivityCountAr(count)}`;
  }

  window.recordDailyActivity = recordDailyActivity;
  window.revertDailyActivity = revertDailyActivity;
  window.renderActivityHeatmapCardHtml = renderActivityHeatmapCardHtml;
  window.QabasHeatmap = {
    STORAGE_KEY: ACTIVITY_LOG_KEY,
    recordActivity: recordDailyActivity,
    revertActivity: revertDailyActivity,
    getActivityMap: getMergedActivityMap,
    renderCardHtml: renderActivityHeatmapCardHtml,
    selectCell
  };
})();
