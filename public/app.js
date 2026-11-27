// Epitaph atlas — full client orchestrator.
// Dependency-free, build-free. Single-page application driven by state.

import { getState, setState, subscribe, parseHashToState, pushStateToHash } from './state.mjs';
import { buildIndex, applyFilters } from './filter.mjs';
import { renderGraveyard, renderCount } from './views/graveyard-view.mjs';
import { openDetail, closeDetail } from './views/detail-view.mjs';
import { burialToolbarHtml, openBurialPreview } from './views/burial-view.mjs';
import { announce } from './lib/dom.mjs';

// ── Plain mode ────────────────────────────────────────────────────────────────
const urlParams = new URLSearchParams(location.search);
const plainMode = urlParams.has('plain') || location.hash.includes('plain=1');
if (plainMode) {
  document.documentElement.classList.add('plain');
}

// ── DOM refs ─────────────────────────────────────────────────────────────────
const els = {
  status: document.getElementById('status'),
  form: document.getElementById('scan-form'),
  root: document.getElementById('scan-root'),
  button: document.getElementById('scan-button'),
  plots: document.getElementById('plots'),
  dead: document.getElementById('stat-dead'),
  files: document.getElementById('stat-files'),
  score: document.getElementById('stat-score'),
  warnings: document.getElementById('warnings'),
  graveyard: document.getElementById('graveyard'),
  filters: document.getElementById('filters'),
  searchInput: document.getElementById('search-input'),
  kindChips: document.getElementById('kind-chips'),
  uncertainToggle: document.getElementById('uncertain-toggle'),
  resultCount: document.getElementById('result-count'),
  seanceToggle: document.getElementById('seance-toggle'),
  burialToolbar: document.getElementById('burial-toolbar'),
  liveRegion: document.getElementById('live-region'),
  helpPanel: document.getElementById('help-panel'),
  aboutPanel: document.getElementById('about-panel'),
};

// ── Filter index ─────────────────────────────────────────────────────────────
let filterIndex = [];

// ── Render debounce ───────────────────────────────────────────────────────────
let renderToken = 0;
let searchDebounce = null;

// ── Init state from URL hash ──────────────────────────────────────────────────
{
  const patch = parseHashToState();
  setState(patch);
  if (getState().seance && !plainMode) {
    document.body.classList.add('seance');
  }
}

// ── Render cycle ─────────────────────────────────────────────────────────────

function render(state) {
  const token = ++renderToken;

  requestAnimationFrame(() => {
    if (token !== renderToken) return; // stale render
    doRender(state);
  });
}

function doRender(state) {
  const { report, status, error, filters, page, selected, seance, plain } = state;

  // Status line
  if (els.status) {
    switch (status) {
      case 'loading':
        els.status.textContent = 'Waking the groundskeeper…';
        els.status.dataset.tone = 'idle';
        break;
      case 'ready':
        els.status.textContent = report?.status === 'complete'
          ? 'The dead have risen'
          : `Engine: ${report?.status ?? 'unknown'}`;
        els.status.dataset.tone = 'ok';
        break;
      case 'scanning':
        els.status.textContent = 'Digging…';
        els.status.dataset.tone = 'idle';
        break;
      case 'offline':
        els.status.textContent = 'The groundskeeper is missing';
        els.status.dataset.tone = 'error';
        break;
      case 'error':
        els.status.textContent = error ? `Error: ${error}` : 'The séance failed';
        els.status.dataset.tone = 'error';
        break;
    }
  }

  // Summary stats
  if (report) {
    if (els.dead) els.dead.textContent = String(report.summary?.deadSymbols ?? 0);
    if (els.files) els.files.textContent = String(report.stats?.sourceFiles ?? 0);
    if (els.score) els.score.textContent = `${report.summary?.graveyardScore ?? 100}/100`;
  }

  // Warnings
  if (els.warnings) {
    const warnings = report?.warnings ?? (error ? [error] : []);
    els.warnings.replaceChildren(
      ...warnings.map(w => {
        const li = document.createElement('li');
        li.textContent = w;
        return li;
      })
    );
  }

  // Filter UI state
  if (els.searchInput) {
    if (els.searchInput.value !== filters.q) {
      els.searchInput.value = filters.q;
    }
  }

  if (els.uncertainToggle) {
    els.uncertainToggle.checked = filters.uncertainOnly;
  }

  // Kind chip states
  if (els.kindChips) {
    for (const btn of els.kindChips.querySelectorAll('[data-kind]')) {
      const kind = btn.dataset.kind;
      const active = filters.kinds.has(kind);
      btn.setAttribute('aria-pressed', String(active));
      btn.classList.toggle('kind-chip--active', active);
    }
  }

  // Séance toggle
  if (els.seanceToggle) {
    els.seanceToggle.setAttribute('aria-pressed', String(seance));
  }
  if (seance && !plain) {
    document.body.classList.add('seance');
  } else {
    document.body.classList.remove('seance');
  }

  // Graveyard
  if (els.plots && report && Array.isArray(report.findings)) {
    const { items } = applyFilters(filterIndex, filters);
    const html = renderGraveyard(items, {
      page,
      totalFiltered: items.length,
      totalAll: report.findings.length,
      plain,
    });

    // Only update if changed
    const newHtml = html;
    if (els.plots.dataset.lastHtml !== newHtml) {
      els.plots.innerHTML = newHtml;
      els.plots.dataset.lastHtml = newHtml;

      // Wire tombstone interactions
      wireTombstones(els.plots, state);

      // Wire show-more
      const showMore = document.getElementById('show-more-btn');
      if (showMore) {
        showMore.addEventListener('click', () => {
          setState({ page: getState().page + 1 });
        });
      }
    }

    // Result count
    if (els.resultCount) {
      els.resultCount.textContent = renderCount(items.length, report.findings.length);
    }
  } else if (els.plots && status !== 'loading' && !report) {
    // No report yet
    els.plots.innerHTML = `<div class="empty-state" role="status">
      <svg viewBox="0 0 120 150" aria-hidden="true" focusable="false" class="empty-tomb">
        <path d="M10 145V55a50 50 0 0 1 100 0v90" fill="none" stroke="currentColor" stroke-width="3" />
        <path d="M60 20v45M38 43h44" fill="none" stroke="currentColor" stroke-width="3" />
      </svg>
      <h3>No graves have been dug</h3>
      <p>Scan a repository to populate the yard.</p>
    </div>`;
  }

  // Burial toolbar
  if (els.burialToolbar) {
    const count = selected.size;
    const html = burialToolbarHtml(count);
    if (els.burialToolbar.dataset.lastHtml !== html) {
      els.burialToolbar.innerHTML = html;
      els.burialToolbar.dataset.lastHtml = html;
      if (count > 0) {
        wireBurialToolbar();
      }
    }
  }

  // Update checkboxes to match selection
  for (const cb of document.querySelectorAll('.tombstone__checkbox')) {
    cb.checked = selected.has(cb.dataset.id);
  }

  // Push to URL hash
  pushStateToHash(state);
}

// ── Wire tombstone events ─────────────────────────────────────────────────────

function wireTombstones(container, state) {
  // Open detail on click/Enter/Space
  container.addEventListener('click', (e) => {
    const tombstone = e.target.closest('.tombstone');
    if (!tombstone) return;
    if (e.target.closest('.tombstone__checkbox') || e.target.closest('label')) return;
    const id = tombstone.dataset.id;
    const finding = state.report?.findings?.find(f => f.id === id);
    if (finding) {
      openDetail(finding, document.body);
    }
  });

  container.addEventListener('keydown', (e) => {
    const tombstone = e.target.closest('.tombstone');
    if (!tombstone) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const id = tombstone.dataset.id;
      const finding = getState().report?.findings?.find(f => f.id === id);
      if (finding) {
        openDetail(finding, document.body);
      }
    }
    // j/k navigation
    if (e.key === 'j' || e.key === 'k') {
      e.preventDefault();
      const stones = [...container.querySelectorAll('.tombstone')];
      const idx = stones.indexOf(tombstone);
      const next = e.key === 'j' ? stones[idx + 1] : stones[idx - 1];
      if (next) next.focus();
    }
  });

  // Checkbox selection
  container.addEventListener('change', (e) => {
    if (!e.target.classList.contains('tombstone__checkbox')) return;
    const id = e.target.dataset.id;
    const current = new Set(getState().selected);
    if (e.target.checked) {
      current.add(id);
    } else {
      current.delete(id);
    }
    setState({ selected: current });
  });
}

// ── Wire burial toolbar ───────────────────────────────────────────────────────

function wireBurialToolbar() {
  const prepareBtn = document.getElementById('burial-prepare-btn');
  const clearBtn = document.getElementById('burial-clear-btn');

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      setState({ selected: new Set() });
    });
  }

  if (prepareBtn) {
    prepareBtn.addEventListener('click', async () => {
      const { selected, report } = getState();
      if (!report || selected.size === 0) return;

      const ids = [...selected];
      const hasUncertain = ids.some(id =>
        report.findings.find(f => f.id === id)?.confidence === 'medium'
      );

      let acknowledgeUncertain = false;
      if (hasUncertain) {
        acknowledgeUncertain = confirm(
          'Some selected findings are medium confidence (uncertain). They may be called by tooling. Do you acknowledge this?'
        );
        if (!acknowledgeUncertain) return;
      }

      prepareBtn.disabled = true;
      prepareBtn.textContent = 'Preparing…';
      try {
        const res = await fetch('/api/burial', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ ids, acknowledgeUncertain }),
        });
        const payload = await res.json();
        if (!res.ok) {
          alert(`Burial plan failed: ${payload.error}`);
          return;
        }
        openBurialPreview(payload, document.body, hasUncertain);
      } catch (err) {
        alert(`Burial plan error: ${err.message}`);
      } finally {
        prepareBtn.disabled = false;
        prepareBtn.textContent = 'Prepare burial plan';
      }
    });
  }
}

// ── API helpers ───────────────────────────────────────────────────────────────

async function loadReport() {
  setState({ status: 'loading' });
  try {
    const [healthRes, reportRes] = await Promise.all([
      fetch('/api/health'),
      fetch('/api/report'),
    ]);
    const report = await reportRes.json();

    if (report && report.schemaVersion === '1.0.0' && Array.isArray(report.findings)) {
      filterIndex = buildIndex(report);
      setState({ report, status: 'ready', error: null });
      announce(`${report.findings.length} graves loaded`);
    } else {
      setState({ status: 'error', error: 'Invalid report schema' });
    }
  } catch (err) {
    setState({ status: 'offline', error: err.message });
  }
}

// ── Form submission ───────────────────────────────────────────────────────────

if (els.form) {
  els.form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const root = els.root?.value.trim() || '.';
    if (els.button) els.button.disabled = true;
    setState({ status: 'scanning', page: 0, selected: new Set() });
    try {
      const res = await fetch('/api/scan', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ root }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error ?? `HTTP ${res.status}`);
      if (payload.schemaVersion === '1.0.0' && Array.isArray(payload.findings)) {
        filterIndex = buildIndex(payload);
        setState({ report: payload, status: 'ready', error: null });
        announce(`${payload.findings.length} graves found`);
      } else {
        setState({ status: 'error', error: 'Scanner returned invalid report' });
      }
    } catch (err) {
      setState({ status: 'error', error: err.message });
    } finally {
      if (els.button) els.button.disabled = false;
    }
  });
}

// ── Filter controls ───────────────────────────────────────────────────────────

if (els.searchInput) {
  els.searchInput.addEventListener('input', () => {
    clearTimeout(searchDebounce);
    searchDebounce = setTimeout(() => {
      setState({ filters: { ...getState().filters, q: els.searchInput.value }, page: 0 });
    }, 120);
  });
}

if (els.kindChips) {
  els.kindChips.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-kind]');
    if (!btn) return;
    const kind = btn.dataset.kind;
    const current = new Set(getState().filters.kinds);
    if (current.has(kind)) current.delete(kind);
    else current.add(kind);
    setState({ filters: { ...getState().filters, kinds: current }, page: 0 });
  });
}

if (els.uncertainToggle) {
  els.uncertainToggle.addEventListener('change', () => {
    setState({ filters: { ...getState().filters, uncertainOnly: els.uncertainToggle.checked }, page: 0 });
  });
}

// ── Séance toggle ─────────────────────────────────────────────────────────────

if (els.seanceToggle) {
  els.seanceToggle.addEventListener('click', () => {
    const newSeance = !getState().seance;
    setState({ seance: newSeance });
  });
}

// ── Keyboard shortcuts ────────────────────────────────────────────────────────

document.addEventListener('keydown', (e) => {
  // Don't hijack text inputs
  if (e.target.matches('input, textarea, select, [contenteditable]')) {
    if (e.key === 'Escape') {
      e.target.blur();
      setState({ filters: { ...getState().filters, q: '' }, page: 0 });
      if (els.searchInput) els.searchInput.value = '';
    }
    return;
  }

  if (e.key === '/') {
    e.preventDefault();
    els.searchInput?.focus();
  }

  if (e.key === 's') {
    setState({ seance: !getState().seance });
  }

  if (e.key === '?') {
    const help = document.getElementById('help-panel');
    if (help) help.hidden = !help.hidden;
  }

  if (e.key === 'Escape') {
    closeDetail();
  }
});

// ── Help/about panel toggles ──────────────────────────────────────────────────

const helpBtn = document.getElementById('help-btn');
if (helpBtn) {
  helpBtn.addEventListener('click', () => {
    const help = document.getElementById('help-panel');
    if (help) {
      help.hidden = !help.hidden;
      help.setAttribute('aria-hidden', String(help.hidden));
    }
  });
}

const aboutBtn = document.getElementById('about-btn');
if (aboutBtn) {
  aboutBtn.addEventListener('click', () => {
    const about = document.getElementById('about-panel');
    if (about) {
      about.hidden = !about.hidden;
      about.setAttribute('aria-hidden', String(about.hidden));
    }
  });
}

// ── Subscribe and kick off ─────────────────────────────────────────────────────

subscribe(render);
loadReport();
