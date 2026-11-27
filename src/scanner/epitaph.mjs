// Epitaph — deterministic epitaph generator.
//
// Seeded PRNG (mulberry32) over FNV-1a hash of finding.id.
// No Math.random, no Date.now() in generated text.
// Validates against docs/EPITAPH_STYLE.md rules.
//
// DESIGN RULE: This module is READ-ONLY. No writeFile, unlink, rename, mkdir.

/** Max epitaph length in characters. */
export const MAX_EPITAPH_LENGTH = 96;

/** Allowed characters: printable ASCII + em-dash and ellipsis. */
const ALLOWED_EXTRA = new Set(['—', '…']);

/** Banned phrases (case-insensitive match). */
export const BANNED_PHRASES = [
  'rip', 'rest in peace', 'gone but not forgotten', 'you will be missed',
  ' f ', '\nf\n', 'legacy garbage', "who wrote this", 'bad code', 'stupid',
  'idiot',
];

/**
 * FNV-1a hash (32-bit).
 * @param {string} str
 * @returns {number}
 */
export function fnv1a(str) {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = (hash * 16777619) >>> 0;
  }
  return hash;
}

/**
 * Mulberry32 seeded PRNG. Returns a function that generates [0,1).
 * @param {number} seed  32-bit unsigned integer
 * @returns {() => number}
 */
export function mulberry32(seed) {
  let s = seed >>> 0;
  return function () {
    s += 0x6d2b79f5;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Pick a random element from an array using the PRNG.
 * @template T
 * @param {T[]} arr
 * @param {() => number} rng
 * @returns {T}
 */
function pick(arr, rng) {
  return arr[Math.floor(rng() * arr.length)];
}

/** Sentence frames per finding kind. */
const FRAMES = {
  'unreferenced-export': [
    (sym, file, age) => `Here lies ${sym}, exported but never called; ${age}.`,
    (sym, file, age) => `Here lies ${sym}, an export that outlived its welcome; it rested in ${file}.`,
    (sym, file, age) => `Here lies ${sym}; called by no one, ${age}.`,
    (sym, file, age) => `Here lies ${sym}, unreferenced and forgotten ${age}.`,
    (sym, file, age) => `Here lies ${sym}; every import passed it by.`,
  ],
  'orphan-module': [
    (sym, file, age) => `Here lies ${file}, an orphan module; no path led here.`,
    (sym, file, age) => `Here lies ${file}; it existed ${age}, yet no one came to call.`,
    (sym, file, age) => `Here lies ${file}, unreachable from every entry point.`,
    (sym, file, age) => `Here lies ${file}; the import graph never found it.`,
    (sym, file, age) => `Here lies ${file}, an island module; ${age}.`,
  ],
  'unused-dependency': [
    (sym, file, age) => `Here lies ${sym}, installed but never imported; a dependency in name only.`,
    (sym, file, age) => `Here lies ${sym}; listed in package.json, never called upon.`,
    (sym, file, age) => `Here lies ${sym}, a dependency no source file ever used.`,
    (sym, file, age) => `Here lies ${sym}; added once, forgotten since.`,
    (sym, file, age) => `Here lies ${sym}, paid for but never summoned.`,
  ],
};

/** Safe fallback template. */
function safeFrame(finding) {
  const sym = finding.symbol
    ? truncate(finding.symbol, 32)
    : shortFile(finding.file);
  const kindPhrase = {
    'unreferenced-export': 'an unreferenced export',
    'orphan-module': 'an orphan module',
    'unused-dependency': 'an unused dependency',
  }[finding.kind] ?? 'dead code';
  return `Here lies ${sym}, ${kindPhrase}; no one came to call.`;
}

/**
 * Truncate a name to max chars with ellipsis.
 * @param {string} name
 * @param {number} max
 * @returns {string}
 */
function truncate(name, max) {
  if (name.length <= max) return name;
  return name.slice(0, max - 1) + '…';
}

/**
 * Get the basename of a file path (no extension).
 * @param {string} filePath
 * @returns {string}
 */
function shortFile(filePath) {
  const base = filePath.split('/').pop() ?? filePath;
  const noExt = base.replace(/\.[^.]+$/, '');
  return truncate(noExt, 24);
}

/**
 * Format age from lastTouched.date.
 * @param {import('./index.mjs').Finding['lastTouched']} lastTouched
 * @returns {string}
 */
function formatAge(lastTouched) {
  if (!lastTouched || !lastTouched.date || lastTouched.date === 'unknown') {
    return 'since who knows when';
  }
  // Parse YYYY-MM-DD
  const match = lastTouched.date.match(/^(\d{4})-(\d{2})-/);
  if (!match) return 'since who knows when';
  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const year = match[1];
  const month = months[parseInt(match[2], 10) - 1] ?? '';
  return `since ${month} ${year}`;
}

/**
 * Generate a deterministic epitaph for a finding.
 *
 * @param {import('./index.mjs').Finding} finding
 * @returns {string}
 */
export function generateEpitaph(finding) {
  const seed = fnv1a(finding.id);
  const rng = mulberry32(seed);

  const sym = finding.symbol ? truncate(finding.symbol, 32) : shortFile(finding.file);
  const file = shortFile(finding.file);
  const age = formatAge(finding.lastTouched);

  const frames = FRAMES[finding.kind] ?? FRAMES['unreferenced-export'];
  const frame = pick(frames, rng);

  let text;
  try {
    text = frame(sym, file, age);
  } catch {
    text = safeFrame(finding);
  }

  // Validate; fall back to safe frame on violation
  if (!validateEpitaph(text)) {
    text = safeFrame(finding);
  }

  // Final length clamp (should not be needed with well-formed templates)
  if (text.length > MAX_EPITAPH_LENGTH) {
    text = text.slice(0, MAX_EPITAPH_LENGTH - 1) + '…';
  }

  return text;
}

/**
 * Validate an epitaph text against the style guide rules.
 *
 * @param {string} text
 * @returns {boolean}
 */
export function validateEpitaph(text) {
  if (!text || typeof text !== 'string') return false;
  if (text.length > MAX_EPITAPH_LENGTH) return false;
  if (text.includes('\n') || text.includes('\r')) return false;

  // Check character set: printable ASCII (32–126) + em-dash + ellipsis
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    if (code >= 32 && code <= 126) continue; // printable ASCII
    if (ALLOWED_EXTRA.has(ch)) continue;
    return false;
  }

  // Check banned phrases
  const lower = text.toLowerCase();
  for (const phrase of BANNED_PHRASES) {
    if (lower.includes(phrase.toLowerCase())) return false;
  }

  return true;
}
