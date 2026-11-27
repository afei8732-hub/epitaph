// Tests for the epitaph generator: determinism, length, charset, banned phrases.

import assert from 'node:assert/strict';
import test from 'node:test';
import fc from 'fast-check';
import { generateEpitaph, validateEpitaph, fnv1a, mulberry32, MAX_EPITAPH_LENGTH, BANNED_PHRASES } from '../src/scanner/epitaph.mjs';
import { makeFindingId } from '../src/scanner/findings.mjs';

function makeFinding(overrides = {}) {
  const kind = overrides.kind ?? 'unreferenced-export';
  const file = overrides.file ?? 'src/foo.ts';
  const symbol = overrides.symbol ?? 'myFunction';
  return {
    id: makeFindingId(kind, file, symbol),
    kind,
    file,
    symbol: overrides.symbol ?? symbol,
    line: overrides.line ?? null,
    bytes: overrides.bytes ?? 100,
    confidence: overrides.confidence ?? 'high',
    cause: 'Exported from a reachable file, but no reachable module imports it.',
    lastTouched: overrides.lastTouched ?? null,
    epitaph: { seed: '', text: '' },
  };
}

test('fnv1a: deterministic hash', () => {
  assert.equal(fnv1a('hello'), fnv1a('hello'));
  assert.notEqual(fnv1a('hello'), fnv1a('world'));
  assert.equal(typeof fnv1a(''), 'number');
});

test('mulberry32: produces numbers in [0,1)', () => {
  const rng = mulberry32(42);
  for (let i = 0; i < 100; i++) {
    const v = rng();
    assert.ok(v >= 0 && v < 1, `expected [0,1), got ${v}`);
  }
});

test('generateEpitaph: deterministic for same finding', () => {
  const f = makeFinding();
  assert.equal(generateEpitaph(f), generateEpitaph(f));
});

test('generateEpitaph: within 96 chars', () => {
  for (const kind of ['unreferenced-export', 'orphan-module', 'unused-dependency']) {
    const text = generateEpitaph(makeFinding({ kind, symbol: kind === 'orphan-module' ? null : 'foo' }));
    assert.ok(text.length <= MAX_EPITAPH_LENGTH, `epitaph too long (${text.length}): "${text}"`);
  }
});

test('generateEpitaph: no banned phrases', () => {
  const f = makeFinding();
  const text = generateEpitaph(f);
  const lower = text.toLowerCase();
  for (const phrase of BANNED_PHRASES) {
    assert.ok(!lower.includes(phrase.toLowerCase()), `banned phrase "${phrase}" in epitaph: "${text}"`);
  }
});

test('generateEpitaph: allowed charset only', () => {
  const f = makeFinding();
  const text = generateEpitaph(f);
  assert.ok(validateEpitaph(text), `invalid charset in: "${text}"`);
});

test('generateEpitaph: handles adversarial symbol names', () => {
  const cases = [
    { symbol: '<script>alert(1)</script>', kind: 'unreferenced-export' },
    { symbol: 'a'.repeat(500), kind: 'unreferenced-export' },
    { symbol: null, kind: 'orphan-module' },
    { symbol: '🕷️🦇👻', kind: 'unreferenced-export' },
  ];
  for (const overrides of cases) {
    const f = makeFinding(overrides);
    let text;
    assert.doesNotThrow(() => {
      text = generateEpitaph(f);
    }, `should not throw for ${JSON.stringify(overrides)}`);
    assert.ok(typeof text === 'string' && text.length > 0, 'should return non-empty string');
    assert.ok(text.length <= MAX_EPITAPH_LENGTH, `too long: ${text.length}`);
  }
});

test('generateEpitaph: fast-check determinism', () => {
  fc.assert(
    fc.property(
      fc.record({
        kind: fc.constantFrom('unreferenced-export', 'orphan-module', 'unused-dependency'),
        file: fc.stringMatching(/^[a-z][a-z/.-]*\.ts$/),
        symbol: fc.option(fc.string({ minLength: 1, maxLength: 30 }), { nil: null }),
        confidence: fc.constantFrom('high', 'medium'),
        lastTouched: fc.option(fc.record({
          author: fc.string(),
          date: fc.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
          subject: fc.string(),
        }), { nil: null }),
      }),
      (overrides) => {
        const f = makeFinding(overrides);
        const a = generateEpitaph(f);
        const b = generateEpitaph(f);
        return a === b;
      }
    ),
    { numRuns: 100 }
  );
});

test('generateEpitaph: fast-check style properties', () => {
  fc.assert(
    fc.property(
      fc.record({
        kind: fc.constantFrom('unreferenced-export', 'orphan-module', 'unused-dependency'),
        file: fc.stringMatching(/^[a-z][a-z/.-]*\.ts$/),
        symbol: fc.option(fc.string({ minLength: 1, maxLength: 20 }), { nil: null }),
        confidence: fc.constantFrom('high', 'medium'),
        lastTouched: fc.option(fc.record({
          author: fc.string(),
          date: fc.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
          subject: fc.string(),
        }), { nil: null }),
      }),
      (overrides) => {
        const f = makeFinding(overrides);
        const text = generateEpitaph(f);
        // Length constraint
        if (text.length > MAX_EPITAPH_LENGTH) return false;
        // No newlines
        if (text.includes('\n') || text.includes('\r')) return false;
        // Charset
        if (!validateEpitaph(text)) return false;
        // No banned phrases
        const lower = text.toLowerCase();
        for (const phrase of BANNED_PHRASES) {
          if (lower.includes(phrase.toLowerCase())) return false;
        }
        return true;
      }
    ),
    { numRuns: 500 }
  );
});

test('validateEpitaph: rejects empty string', () => {
  assert.equal(validateEpitaph(''), false);
});

test('validateEpitaph: rejects multiline', () => {
  assert.equal(validateEpitaph('Here lies foo\nbar'), false);
});

test('validateEpitaph: rejects too-long string', () => {
  assert.equal(validateEpitaph('a'.repeat(97)), false);
});

test('validateEpitaph: accepts em-dash and ellipsis', () => {
  assert.ok(validateEpitaph('Here lies foo — an orphan; gone…'));
});
