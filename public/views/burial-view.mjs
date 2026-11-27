// Epitaph — burial plan UI: selection, patch preview, download.

import { el, announce } from '../lib/dom.mjs';

/** Currently open burial preview dialog. */
let currentPreview = null;

/**
 * Render the burial toolbar HTML string.
 * This is inserted via innerHTML; content is safe (count is a number).
 *
 * @param {number} count
 * @returns {string}
 */
export function burialToolbarHtml(count) {
  if (count === 0) return '';
  return `<div class="burial-toolbar" role="toolbar" aria-label="Burial plan">
    <span class="burial-toolbar__count">${count} selected</span>
    <button type="button" id="burial-prepare-btn" class="burial-toolbar__btn">
      Prepare burial plan
    </button>
    <button type="button" id="burial-clear-btn" class="burial-toolbar__btn burial-toolbar__btn--secondary">
      Clear selection
    </button>
  </div>`;
}

/**
 * Open the burial preview dialog.
 *
 * @param {{ patch: string, files: string[], skipped: string[] }} result
 * @param {HTMLElement} container
 * @param {boolean} hasUncertain
 */
export function openBurialPreview(result, container, hasUncertain) {
  closeBurialPreview();

  const dialog = document.createElement('div');
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-labelledby', 'burial-title');
  dialog.className = 'detail-dialog burial-dialog';

  const title = el('h2', { id: 'burial-title', className: 'detail-dialog__title' }, ['Burial Plan']);

  const body = document.createElement('div');
  body.className = 'detail-dialog__body';

  const disclaimer = el('p', { className: 'burial-dialog__disclaimer' },
    ['This patch is for review only. It has not been applied. Use git apply to apply it manually.']);

  const fileList = el('p', { className: 'burial-dialog__files' },
    [`Files affected: ${result.files.join(', ') || 'none'}`]);

  const pre = document.createElement('pre');
  pre.className = 'burial-dialog__patch';
  pre.textContent = result.patch;
  pre.setAttribute('aria-label', 'Burial patch');

  const downloadBtn = el('button', {
    type: 'button',
    className: 'burial-toolbar__btn',
    'aria-label': 'Download burial.patch file',
  }, ['Download .patch']);

  downloadBtn.addEventListener('click', () => {
    const blob = new Blob([result.patch], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'burial.patch';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    announce('Patch file downloaded');
  });

  const closeBtn = el('button', {
    className: 'detail-dialog__close',
    type: 'button',
    'aria-label': 'Close burial plan',
  }, ['×']);

  closeBtn.addEventListener('click', closeBurialPreview);

  body.appendChild(title);
  body.appendChild(disclaimer);
  body.appendChild(fileList);
  body.appendChild(pre);
  body.appendChild(downloadBtn);

  if (result.skipped.length > 0) {
    const skippedEl = el('p', { className: 'burial-dialog__skipped' },
      [`Skipped: ${result.skipped.join('; ')}`]);
    body.appendChild(skippedEl);
  }

  const backdrop = document.createElement('div');
  backdrop.className = 'detail-backdrop';
  backdrop.setAttribute('aria-hidden', 'true');
  backdrop.addEventListener('click', closeBurialPreview);

  dialog.appendChild(closeBtn);
  dialog.appendChild(body);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && currentPreview) closeBurialPreview();
  }, { once: true });

  container.appendChild(backdrop);
  container.appendChild(dialog);
  currentPreview = { dialog, backdrop };

  closeBtn.focus();
}

/**
 * Close the burial preview dialog.
 */
export function closeBurialPreview() {
  if (!currentPreview) return;
  currentPreview.dialog.remove();
  currentPreview.backdrop.remove();
  currentPreview = null;
}
