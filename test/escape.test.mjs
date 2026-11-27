// Tests for escapeHtml and hashToUnit.

import assert from 'node:assert/strict';
import test from 'node:test';
import fc from 'fast-check';

// We test the module as pure functions — no DOM required.
// Import from the public/ path directly (Node can resolve .mjs).
import { escapeHtml, hashToUnit } from '../public/lib/escape.mjs';

test('escapeHtml: escapes < > & " \'', () => {
  assert.equal(escapeHtml('<script>'), '&lt;script&gt;');
  assert.equal(escapeHtml('"hello"'), '&quot;hello&quot;');
  assert.equal(escapeHtml("it's"), 'it&#x27;s');
  assert.equal(escapeHtml('a & b'), 'a &amp; b');
  assert.equal(escapeHtml('>'), '&gt;');
});

test('escapeHtml: null and undefined produce empty string', () => {
  assert.equal(escapeHtml(null), '');
  assert.equal(escapeHtml(undefined), '');
});

test('escapeHtml: onerror attribute injection neutralised', () => {
  const result = escapeHtml('"><img onerror="alert(1)"');
  assert.ok(!result.includes('"'), `should not contain raw quote: ${result}`);
  assert.ok(!result.includes('>'), `should not contain raw >: ${result}`);
});

test('escapeHtml: unicode passes through', () => {
  const val = '日本語 🕷️';
  const result = escapeHtml(val);
  assert.ok(result.includes('日本語'));
});

test('hashToUnit: returns [0,1)', () => {
  for (const id of ['abc', '', '9f2c1a77b0d4', 'a'.repeat(100)]) {
    const v = hashToUnit(id);
    assert.ok(v >= 0 && v < 1, `expected [0,1), got ${v} for "${id}"`);
  }
});

test('hashToUnit: deterministic', () => {
  assert.equal(hashToUnit('test'), hashToUnit('test'));
});

test('hashToUnit: different ids produce different values (high probability)', () => {
  const vals = new Set(['abc', 'def', 'xyz', '123', 'foo', 'bar'].map(hashToUnit));
  assert.ok(vals.size > 1, 'different ids should produce different hash values');
});

test('escapeHtml: fast-check — output never contains raw < > " \'', () => {
  fc.assert(
    fc.property(
      fc.string(),
      (str) => {
        const result = escapeHtml(str);
        return !result.includes('<') && !result.includes('>') &&
               !result.includes('"') && !result.includes("'");
      }
    ),
    { numRuns: 500 }
  );
});
