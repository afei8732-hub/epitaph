// Epitaph — HTML escaping and ID-to-unit helpers.
// These are the ONLY string safety helpers for the templated HTML path.

/**
 * Escape a value for safe HTML interpolation.
 * Covers & < > " '
 *
 * @param {unknown} value
 * @returns {string}
 */
export function escapeHtml(value) {
  const str = value === null || value === undefined ? '' : String(value);
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}

/**
 * FNV-1a hash of a string → deterministic value in [0, 1).
 * Used for deterministic stone heights from finding IDs.
 *
 * @param {string} id
 * @returns {number}  value in [0, 1)
 */
export function hashToUnit(id) {
  if (!id) return 0;
  let hash = 2166136261;
  for (let i = 0; i < id.length; i++) {
    hash ^= id.charCodeAt(i);
    hash = (hash * 16777619) >>> 0;
  }
  return hash / 4294967296;
}
