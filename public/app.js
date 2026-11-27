// Epitaph atlas — scaffold client.
// Deliberately dependency-free and build-free: Kiro extends this module while
// executing .kiro/specs/haunted-atlas-ui/tasks.md.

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
};

function setStatus(text, tone = 'ok') {
  els.status.textContent = text;
  els.status.dataset.tone = tone;
}

function renderWarnings(warnings = []) {
  els.warnings.replaceChildren(
    ...warnings.map((warning) => {
      const item = document.createElement('li');
      item.textContent = warning;
      return item;
    }),
  );
}

function renderSummary(report) {
  const findings = report.findings ?? [];
  els.dead.textContent = String(findings.length);
  els.files.textContent = String(report.stats?.sourceFiles ?? 0);
  els.score.textContent = `${report.summary?.graveyardScore ?? 100}/100`;
  renderWarnings(report.warnings);

  if (findings.length > 0) {
    // Task 12 replaces this with real tombstones.
    els.plots.textContent = `${findings.length} graves await their headstones.`;
  }
}

async function loadReport() {
  try {
    const health = await fetch('/api/health').then((r) => r.json());
    const report = await fetch('/api/report').then((r) => r.json());
    renderSummary(report);
    setStatus(
      report.status === 'complete' ? 'groundskeeper ready' : `engine: ${health.engine}`,
      report.status === 'complete' ? 'ok' : 'idle',
    );
  } catch (error) {
    setStatus('the groundskeeper is missing', 'error');
    renderWarnings([`Could not reach the local server: ${error.message}`]);
  }
}

els.form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const root = els.root.value.trim() || '.';
  els.button.disabled = true;
  setStatus('digging…');
  try {
    const response = await fetch('/api/scan', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ root }),
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error ?? `HTTP ${response.status}`);
    renderSummary(payload);
    setStatus(payload.status === 'complete' ? 'the dead have risen' : 'engine not yet implemented');
  } catch (error) {
    setStatus('the séance failed', 'error');
    renderWarnings([error.message]);
  } finally {
    els.button.disabled = false;
  }
});

loadReport();
