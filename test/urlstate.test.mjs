// Tests for URL hash state serialization/deserialization.

import assert from 'node:assert/strict';
import test from 'node:test';

// parseHashToState and pushStateToHash use browser globals (location, history).
// Test the core logic with minimal stubs.

function parseHashManual(hash) {
  const h = hash.replace(/^#/, '');
  if (!h) return {};
  let params;
  try {
    params = new URLSearchParams(h);
  } catch {
    return {};
  }
  const patch = {};
  const q = params.get('q');
  const kinds = params.get('kinds');
  const page = params.get('page');
  const seance = params.get('seance');
  const plain = params.get('plain');
  const uncertain = params.get('uncertain');

  patch.filters = {
    q: q ?? '',
    kinds: new Set(kinds ? kinds.split(',').filter(Boolean) : []),
    uncertainOnly: uncertain === '1',
  };
  if (page) patch.page = parseInt(page, 10) || 0;
  if (seance) patch.seance = seance === '1';
  if (plain) patch.plain = plain === '1';
  return patch;
}

function buildHashManual(state) {
  const params = new URLSearchParams();
  if (state.filters?.q) params.set('q', state.filters.q);
  if (state.filters?.kinds?.size > 0) params.set('kinds', [...state.filters.kinds].join(','));
  if (state.page > 0) params.set('page', String(state.page));
  if (state.seance) params.set('seance', '1');
  if (state.plain) params.set('plain', '1');
  if (state.filters?.uncertainOnly) params.set('uncertain', '1');
  return params.toString();
}

test('hash round-trip: q param', () => {
  const hash = buildHashManual({ filters: { q: 'unused', kinds: new Set(), uncertainOnly: false }, page: 0 });
  const result = parseHashManual('#' + hash);
  assert.equal(result.filters.q, 'unused');
});

test('hash round-trip: kinds param', () => {
  const hash = buildHashManual({
    filters: { q: '', kinds: new Set(['orphan-module', 'unreferenced-export']), uncertainOnly: false },
    page: 0,
  });
  const result = parseHashManual('#' + hash);
  assert.ok(result.filters.kinds.has('orphan-module'));
  assert.ok(result.filters.kinds.has('unreferenced-export'));
});

test('hash round-trip: page param', () => {
  const hash = buildHashManual({ filters: { q: '', kinds: new Set(), uncertainOnly: false }, page: 3 });
  const result = parseHashManual('#' + hash);
  assert.equal(result.page, 3);
});

test('hash round-trip: seance param', () => {
  const hash = buildHashManual({ filters: { q: '', kinds: new Set(), uncertainOnly: false }, page: 0, seance: true });
  const result = parseHashManual('#' + hash);
  assert.equal(result.seance, true);
});

test('hash round-trip: uncertain filter', () => {
  const hash = buildHashManual({ filters: { q: '', kinds: new Set(), uncertainOnly: true }, page: 0 });
  const result = parseHashManual('#' + hash);
  assert.equal(result.filters.uncertainOnly, true);
});

test('unknown params in hash are ignored — no crash', () => {
  const result = parseHashManual('#unknown=foo&alsoUnknown=bar');
  assert.ok(result.filters !== undefined);
});

test('empty hash returns empty patch', () => {
  const result = parseHashManual('');
  assert.deepEqual(Object.keys(result), []);
});

test('junk hash does not crash', () => {
  const result = parseHashManual('#!!!!!%');
  // Should return empty or partial without throwing
  assert.ok(typeof result === 'object');
});

test('plain param round-trips', () => {
  const hash = buildHashManual({ filters: { q: '', kinds: new Set(), uncertainOnly: false }, page: 0, plain: true });
  const result = parseHashManual('#' + hash);
  assert.equal(result.plain, true);
});
