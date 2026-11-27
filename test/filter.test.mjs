// Tests for the filter module.

import assert from 'node:assert/strict';
import test from 'node:test';
import { buildIndex, applyFilters, matchesQuery } from '../public/filter.mjs';

function makeFinding(overrides = {}) {
  return {
    id: overrides.id ?? 'abc123def456',
    kind: overrides.kind ?? 'unreferenced-export',
    file: overrides.file ?? 'src/foo.ts',
    symbol: overrides.symbol ?? 'myFunc',
    confidence: overrides.confidence ?? 'high',
    cause: overrides.cause ?? 'Exported but never imported.',
    epitaph: { seed: 'abc', text: overrides.epitaphText ?? 'Here lies myFunc, forgotten.' },
    line: null,
    bytes: 100,
    lastTouched: null,
  };
}

function makeReport(findings) {
  return { findings, schemaVersion: '1.0.0' };
}

test('buildIndex: creates haystack per finding', () => {
  const f = makeFinding({ symbol: 'FooBar', epitaphText: 'eerie epitaph' });
  const index = buildIndex(makeReport([f]));
  assert.equal(index.length, 1);
  assert.ok(index[0].haystack.includes('foobar'));
  assert.ok(index[0].haystack.includes('eerie epitaph'));
});

test('applyFilters: empty filters returns all', () => {
  const findings = [makeFinding(), makeFinding({ id: 'xyz', symbol: 'bar' })];
  const index = buildIndex(makeReport(findings));
  const { items } = applyFilters(index, { q: '', kinds: new Set(), uncertainOnly: false });
  assert.equal(items.length, 2);
});

test('applyFilters: query is case-insensitive', () => {
  const findings = [makeFinding({ symbol: 'FooBar' }), makeFinding({ id: '2', symbol: 'baz' })];
  const index = buildIndex(makeReport(findings));
  const { items } = applyFilters(index, { q: 'foobar', kinds: new Set(), uncertainOnly: false });
  assert.equal(items.length, 1);
  assert.equal(items[0].symbol, 'FooBar');
});

test('applyFilters: kind chip is OR semantics', () => {
  const findings = [
    makeFinding({ id: '1', kind: 'unreferenced-export' }),
    makeFinding({ id: '2', kind: 'orphan-module' }),
    makeFinding({ id: '3', kind: 'unused-dependency' }),
  ];
  const index = buildIndex(makeReport(findings));
  const { items } = applyFilters(index, {
    q: '',
    kinds: new Set(['unreferenced-export', 'orphan-module']),
    uncertainOnly: false,
  });
  assert.equal(items.length, 2);
  assert.ok(items.every(f => f.kind !== 'unused-dependency'));
});

test('applyFilters: uncertainOnly filter works', () => {
  const findings = [
    makeFinding({ id: '1', confidence: 'high' }),
    makeFinding({ id: '2', confidence: 'medium' }),
    makeFinding({ id: '3', confidence: 'medium' }),
  ];
  const index = buildIndex(makeReport(findings));
  const { items } = applyFilters(index, { q: '', kinds: new Set(), uncertainOnly: true });
  assert.equal(items.length, 2);
  assert.ok(items.every(f => f.confidence === 'medium'));
});

test('applyFilters: matches epitaph text', () => {
  const findings = [
    makeFinding({ id: '1', epitaphText: 'unique phrase here' }),
    makeFinding({ id: '2', epitaphText: 'something else entirely' }),
  ];
  const index = buildIndex(makeReport(findings));
  const { items } = applyFilters(index, { q: 'unique phrase', kinds: new Set(), uncertainOnly: false });
  assert.equal(items.length, 1);
  assert.equal(items[0].epitaph.text, 'unique phrase here');
});

test('applyFilters: matches cause text', () => {
  const findings = [
    makeFinding({ id: '1', cause: 'unreachable from entry point' }),
    makeFinding({ id: '2', cause: 'exported but never imported' }),
  ];
  const index = buildIndex(makeReport(findings));
  const { items } = applyFilters(index, { q: 'unreachable', kinds: new Set(), uncertainOnly: false });
  assert.equal(items.length, 1);
});

test('applyFilters: empty result', () => {
  const findings = [makeFinding()];
  const index = buildIndex(makeReport(findings));
  const { items } = applyFilters(index, { q: 'nomatchXYZ123', kinds: new Set(), uncertainOnly: false });
  assert.equal(items.length, 0);
});

test('applyFilters: 500-item timing sanity < 50 ms', () => {
  const findings = Array.from({ length: 500 }, (_, i) => makeFinding({
    id: String(i),
    symbol: `func${i}`,
    file: `src/module${i % 20}.ts`,
    kind: ['unreferenced-export', 'orphan-module', 'unused-dependency'][i % 3],
    confidence: i % 3 === 0 ? 'medium' : 'high',
  }));
  const index = buildIndex(makeReport(findings));
  const start = Date.now();
  for (let run = 0; run < 10; run++) {
    applyFilters(index, { q: 'func10', kinds: new Set(['unreferenced-export']), uncertainOnly: false });
  }
  const elapsed = Date.now() - start;
  assert.ok(elapsed < 500, `10 filter runs took ${elapsed}ms, expected < 500ms`);
});

test('matchesQuery: multi-word AND semantics', () => {
  assert.ok(matchesQuery('the quick brown fox', 'quick fox'));
  assert.ok(!matchesQuery('the quick brown fox', 'quick cat'));
});
