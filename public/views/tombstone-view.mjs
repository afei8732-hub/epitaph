// Epitaph — tombstone HTML template.
// Returns escaped HTML string for one finding. Pure function, no DOM writes.

import { escapeHtml, hashToUnit } from '../lib/escape.mjs';

/** Glyph and CSS class per finding kind. */
const KIND_META = {
  'unreferenced-export': { label: 'unreferenced export', glyph: '✝', css: 'kind--export' },
  'orphan-module':       { label: 'orphan module',       glyph: '⌂', css: 'kind--orphan' },
  'unused-dependency':   { label: 'unused dependency',   glyph: '⊠', css: 'kind--dep'    },
};

/**
 * Render one tombstone as an escaped HTML string.
 *
 * @param {any} finding
 * @returns {string}
 */
export function tombstoneTemplate(finding) {
  const meta = KIND_META[finding.kind] ?? { label: finding.kind, glyph: '?', css: 'kind--unknown' };
  const unit = hashToUnit(finding.id);
  const stoneH = Math.round(112 + unit * 28); // px: 112–140

  const sym = finding.symbol ?? finding.file.split('/').pop();
  const filename = finding.file.split('/').pop();
  const dirpart = finding.file.includes('/')
    ? finding.file.split('/').slice(0, -1).join('/') + '/'
    : '';

  const badge = finding.confidence === 'medium'
    ? `<span class="tombstone__badge tombstone__badge--uncertain" aria-label="medium confidence">uncertain</span>`
    : '';

  const lineInfo = finding.line ? `:${finding.line}` : '';
  const epitaphId = `ep-${escapeHtml(finding.id)}`;

  // Accessible name: "symbol, kind, confidence"
  const accessibleName = `${escapeHtml(sym)}, ${escapeHtml(meta.label)}, ${escapeHtml(finding.confidence)} confidence`;

  return `<article
  class="tombstone ${escapeHtml(meta.css)}"
  style="--stone-h:${stoneH}px"
  data-id="${escapeHtml(finding.id)}"
  data-kind="${escapeHtml(finding.kind)}"
  data-confidence="${escapeHtml(finding.confidence)}"
  tabindex="0"
  role="button"
  aria-label="${accessibleName}"
  aria-describedby="${epitaphId}"
>
  <div class="tombstone__stone" aria-hidden="true">
    <span class="tombstone__glyph">${escapeHtml(meta.glyph)}</span>
  </div>
  <div class="tombstone__body">
    <div class="tombstone__kind-row">
      <span class="tombstone__kind-label">${escapeHtml(meta.label)}</span>
      ${badge}
    </div>
    <p class="tombstone__symbol" title="${escapeHtml(finding.file + lineInfo)}">${escapeHtml(sym)}</p>
    <p class="tombstone__path">
      <span class="tombstone__dir">${escapeHtml(dirpart)}</span><span class="tombstone__file">${escapeHtml(filename)}</span>${escapeHtml(lineInfo)}
    </p>
    <p class="tombstone__epitaph" id="${epitaphId}">${escapeHtml(finding.epitaph?.text ?? '')}</p>
  </div>
  <label class="tombstone__select" title="Select for burial plan">
    <input type="checkbox" class="tombstone__checkbox" data-id="${escapeHtml(finding.id)}" aria-label="Select ${escapeHtml(sym)} for burial plan" />
  </label>
</article>`;
}
