// Epitaph — detail dialog for a single finding.
// Built with DOM nodes (not HTML strings) since it involves focus management.

import { el, announce } from '../lib/dom.mjs';
import { escapeHtml } from '../lib/escape.mjs';

/** Currently open dialog element, if any. */
let currentDialog = null;
/** Element that had focus before the dialog opened. */
let focusRestoreTarget = null;

/**
 * Open the detail dialog for a finding.
 *
 * @param {any} finding
 * @param {HTMLElement} container  where the dialog is appended
 */
export function openDetail(finding, container) {
  closeDetail();

  focusRestoreTarget = document.activeElement;

  const dialog = document.createElement('div');
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-labelledby', 'detail-title');
  dialog.className = 'detail-dialog';

  const sym = finding.symbol ?? finding.file.split('/').pop();

  // Build dialog content
  const title = el('h2', { id: 'detail-title', className: 'detail-dialog__title' }, [sym]);

  const body = document.createElement('div');
  body.className = 'detail-dialog__body';

  // Info rows
  const rows = [
    ['Kind', finding.kind],
    ['File', finding.file],
    ...(finding.line ? [['Line', String(finding.line)]] : []),
    ['Confidence', finding.confidence],
    ['Bytes', finding.bytes != null ? String(finding.bytes) : '—'],
    ...(finding.lastTouched ? [
      ['Last touched', `${finding.lastTouched.author} on ${finding.lastTouched.date}`],
      ['Commit', finding.lastTouched.subject || '—'],
    ] : []),
  ];

  const table = document.createElement('dl');
  table.className = 'detail-dialog__meta';
  for (const [label, value] of rows) {
    const dt = el('dt', {}, [label]);
    const dd = el('dd', {}, [value]);
    table.appendChild(dt);
    table.appendChild(dd);
  }

  const causeEl = el('p', { className: 'detail-dialog__cause' });
  causeEl.textContent = finding.cause;

  const epitaphEl = el('blockquote', { className: 'detail-dialog__epitaph' });
  epitaphEl.textContent = finding.epitaph?.text ?? '';

  // Copy buttons
  const copySection = document.createElement('div');
  copySection.className = 'detail-dialog__copies';

  const makeCopyBtn = (label, getValue) => {
    const btn = el('button', { className: 'detail-dialog__copy-btn', type: 'button' }, [label]);
    btn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(getValue());
        const original = btn.textContent;
        btn.textContent = 'Copied!';
        setTimeout(() => { btn.textContent = original; }, 1500);
        announce('Copied to clipboard');
      } catch {
        // clipboard may not be available
      }
    });
    return btn;
  };

  copySection.appendChild(makeCopyBtn('Copy path', () => finding.file));
  copySection.appendChild(makeCopyBtn('Copy file:line', () =>
    finding.line ? `${finding.file}:${finding.line}` : finding.file));
  if (finding.symbol) {
    copySection.appendChild(makeCopyBtn('Copy symbol', () => finding.symbol));
  }

  // ID row (small)
  const idEl = el('p', { className: 'detail-dialog__id' });
  idEl.textContent = `id: ${finding.id}`;

  body.appendChild(title);
  body.appendChild(table);
  body.appendChild(causeEl);
  body.appendChild(epitaphEl);
  body.appendChild(copySection);
  body.appendChild(idEl);

  // Close button
  const closeBtn = el('button', {
    className: 'detail-dialog__close',
    type: 'button',
    'aria-label': 'Close detail',
  }, ['×']);

  dialog.appendChild(closeBtn);
  dialog.appendChild(body);

  // Backdrop
  const backdrop = document.createElement('div');
  backdrop.className = 'detail-backdrop';
  backdrop.setAttribute('aria-hidden', 'true');

  backdrop.addEventListener('click', closeDetail);
  closeBtn.addEventListener('click', closeDetail);

  document.addEventListener('keydown', handleDialogKeydown);

  container.appendChild(backdrop);
  container.appendChild(dialog);
  currentDialog = { dialog, backdrop };

  // Focus close button
  closeBtn.focus();

  // Trap focus inside dialog
  dialog.addEventListener('keydown', trapFocus);
}

/**
 * Close the currently open dialog.
 */
export function closeDetail() {
  if (!currentDialog) return;
  const { dialog, backdrop } = currentDialog;
  dialog.remove();
  backdrop.remove();
  currentDialog = null;
  document.removeEventListener('keydown', handleDialogKeydown);
  if (focusRestoreTarget && typeof focusRestoreTarget.focus === 'function') {
    focusRestoreTarget.focus();
  }
  focusRestoreTarget = null;
}

/**
 * Handle Escape to close dialog.
 * @param {KeyboardEvent} e
 */
function handleDialogKeydown(e) {
  if (e.key === 'Escape') {
    e.preventDefault();
    closeDetail();
  }
}

/**
 * Focus trap: keep Tab/Shift+Tab within the dialog.
 * @param {KeyboardEvent} e
 */
function trapFocus(e) {
  if (e.key !== 'Tab') return;
  if (!currentDialog) return;

  const { dialog } = currentDialog;
  const focusable = [...dialog.querySelectorAll(
    'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
  )].filter(el => !el.disabled);

  if (focusable.length === 0) { e.preventDefault(); return; }

  const first = focusable[0];
  const last = focusable[focusable.length - 1];

  if (e.shiftKey) {
    if (document.activeElement === first) {
      e.preventDefault();
      last.focus();
    }
  } else {
    if (document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
}
