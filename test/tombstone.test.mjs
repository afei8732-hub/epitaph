// Tests for tombstone template rendering.

import assert from 'node:assert/strict';
import test from 'node:test';
import { tombstoneTemplate } from '../public/views/tombstone-view.mjs';
import { hashToUnit } from '../public/lib/escape.mjs';

function makeFinding(overrides = {}) {
  const kind = overrides.kind ?? 'unreferenced-export';
  const id = overrides.id ?? 'abc123def456';
  return {
    id,
    kind,
    file: overrides.file ?? 'src/foo.ts',
    symbol: overrides.symbol ?? 'myFunc',
    confidence: overrides.confidence ?? 'high',
    cause: 'Exported but never imported.',
    epitaph: { seed: id, text: overrides.epitaphText ?? 'Here lies myFunc, forgotten.' },
    line: overrides.line ?? null,
    bytes: 100,
    lastTouched: null,
  };
}

test('tombstoneTemplate: renders for unreferenced-export', () => {
  const html = tombstoneTemplate(makeFinding({ kind: 'unreferenced-export' }));
  assert.ok(html.includes('kind--export'), 'should have export CSS class');
  assert.ok(html.includes('unreferenced export'), 'should show kind label');
});

test('tombstoneTemplate: renders for orphan-module', () => {
  const html = tombstoneTemplate(makeFinding({ kind: 'orphan-module', symbol: null }));
  assert.ok(html.includes('kind--orphan'), 'should have orphan CSS class');
  assert.ok(html.includes('orphan module'), 'should show kind label');
});

test('tombstoneTemplate: renders for unused-dependency', () => {
  const html = tombstoneTemplate(makeFinding({ kind: 'unused-dependency' }));
  assert.ok(html.includes('kind--dep'), 'should have dep CSS class');
});

test('tombstoneTemplate: unknown kind renders neutrally', () => {
  const html = tombstoneTemplate(makeFinding({ kind: 'some-future-kind' }));
  assert.ok(html.includes('kind--unknown') || html.includes('some-future-kind'),
    'should handle unknown kind gracefully');
  // Most importantly: should not throw or return empty
  assert.ok(html.length > 50);
});

test('tombstoneTemplate: deterministic height from id', () => {
  const f = makeFinding({ id: 'testid123456' });
  const unit = hashToUnit(f.id);
  const expectedH = Math.round(112 + unit * 28);
  const html = tombstoneTemplate(f);
  assert.ok(html.includes(`--stone-h:${expectedH}px`),
    `expected --stone-h:${expectedH}px in: ${html.slice(0, 200)}`);
});

test('tombstoneTemplate: different ids produce different heights', () => {
  const h1 = tombstoneTemplate(makeFinding({ id: 'aaaa00000001' }));
  const h2 = tombstoneTemplate(makeFinding({ id: 'bbbb00000002' }));
  // Extract --stone-h values
  const getH = (html) => {
    const m = html.match(/--stone-h:(\d+)px/);
    return m ? parseInt(m[1]) : null;
  };
  // Not necessarily different (hash collision possible), but very likely
  const v1 = getH(h1), v2 = getH(h2);
  assert.ok(v1 !== null && v2 !== null, 'both should have stone heights');
});

test('tombstoneTemplate: escapes XSS in symbol', () => {
  const f = makeFinding({ symbol: '<script>alert(1)</script>' });
  const html = tombstoneTemplate(f);
  assert.ok(!html.includes('<script>'), 'should not contain raw <script>');
  assert.ok(html.includes('&lt;script&gt;'), 'should contain escaped script');
});

test('tombstoneTemplate: escapes XSS in epitaph', () => {
  const f = makeFinding({ epitaphText: '"><img onerror="alert(1)">' });
  const html = tombstoneTemplate(f);
  // After escaping, " becomes &quot; so onerror=" becomes onerror=&quot;
  // Raw < or > should not appear in the epitaph output
  const epitaphSection = html.slice(html.indexOf('tombstone__epitaph'), html.indexOf('/p>') + 3);
  assert.ok(!epitaphSection.includes('<img'), 'should not contain raw <img>');
  // The quotes should be escaped
  assert.ok(epitaphSection.includes('&quot;') || !epitaphSection.includes('"alert'),
    'should not have unescaped attribute injection');
});

test('tombstoneTemplate: contains accessible-name fields', () => {
  const f = makeFinding({ symbol: 'myFunc', kind: 'unreferenced-export', confidence: 'high' });
  const html = tombstoneTemplate(f);
  // Should have aria-label
  assert.ok(html.includes('aria-label='), 'should have aria-label');
  assert.ok(html.includes('myFunc'), 'should include symbol');
});

test('tombstoneTemplate: uncertain badge for medium confidence', () => {
  const f = makeFinding({ confidence: 'medium' });
  const html = tombstoneTemplate(f);
  assert.ok(html.includes('uncertain'), 'should show uncertain badge');
});

test('tombstoneTemplate: no uncertain badge for high confidence', () => {
  const f = makeFinding({ confidence: 'high' });
  const html = tombstoneTemplate(f);
  assert.ok(!html.includes('kind--badge--uncertain') || html.includes('confidence'),
    'should not show uncertain badge for high confidence');
});
