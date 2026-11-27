// Epitaph — graveyard layout: grouped by file, paginated.

import { escapeHtml } from '../lib/escape.mjs';
import { tombstoneTemplate } from './tombstone-view.mjs';

const PAGE_SIZE = 120;

/**
 * Render the full graveyard HTML from a filtered list.
 *
 * @param {any[]} items  filtered findings
 * @param {{ page: number, totalFiltered: number, totalAll: number, plain: boolean }} opts
 * @returns {string}  HTML to set via innerHTML
 */
export function renderGraveyard(items, opts) {
  const { page = 0, totalFiltered = 0, totalAll = 0, plain = false } = opts;

  if (items.length === 0) {
    return `<div class="empty-state" role="status">
      <svg viewBox="0 0 120 150" aria-hidden="true" focusable="false" class="empty-tomb">
        <path d="M10 145V55a50 50 0 0 1 100 0v90" fill="none" stroke="currentColor" stroke-width="3" />
        <path d="M60 20v45M38 43h44" fill="none" stroke="currentColor" stroke-width="3" />
      </svg>
      <h3>No graves found</h3>
      <p>${totalAll === 0 ? 'Scan a repository to populate the yard.' : 'No findings match the current filters.'}</p>
    </div>`;
  }

  // Show first (page+1)*PAGE_SIZE items
  const visibleCount = (page + 1) * PAGE_SIZE;
  const visible = items.slice(0, visibleCount);
  const hasMore = items.length > visibleCount;

  // Group by file
  /** @type {Map<string, any[]>} */
  const byFile = new Map();
  for (const finding of visible) {
    const existing = byFile.get(finding.file) ?? [];
    existing.push(finding);
    byFile.set(finding.file, existing);
  }

  let html = '';
  for (const [file, fileFindings] of byFile) {
    html += `<section class="file-group" aria-label="${escapeHtml(file)}">`;
    html += `<h3 class="file-group__heading">
      <span class="file-group__path">${escapeHtml(file)}</span>
      <span class="file-group__count">${fileFindings.length} grave${fileFindings.length !== 1 ? 's' : ''}</span>
    </h3>`;
    html += `<div class="file-group__row">`;
    for (const finding of fileFindings) {
      html += tombstoneTemplate(finding);
    }
    html += `</div></section>`;
  }

  if (hasMore) {
    const remaining = items.length - visibleCount;
    html += `<div class="show-more">
      <button class="show-more__btn" id="show-more-btn" aria-label="Show ${remaining} more graves">
        Show more (${remaining} remaining)
      </button>
    </div>`;
  }

  return html;
}

/**
 * Render the results count line.
 * @param {number} shown
 * @param {number} total
 * @returns {string}
 */
export function renderCount(shown, total) {
  if (shown === total) {
    return `${total} grave${total !== 1 ? 's' : ''}`;
  }
  return `${shown} of ${total} graves`;
}
