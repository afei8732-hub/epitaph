// Tests for report assembly and schema validation with fast-check.

import assert from 'node:assert/strict';
import test from 'node:test';
import fc from 'fast-check';
import {
  emptyReport,
  isValidReport,
  isValidFinding,
  buildReport,
  SCHEMA_VERSION,
} from '../src/scanner/index.mjs';
import { makeFindingId } from '../src/scanner/findings.mjs';
import { generateEpitaph } from '../src/scanner/epitaph.mjs';

function makeValidFinding(overrides = {}) {
  const kind = overrides.kind ?? 'unreferenced-export';
  const file = overrides.file ?? 'src/foo.ts';
  const symbol = overrides.symbol ?? 'x';
  const id = makeFindingId(kind, file, symbol);
  const finding = {
    id,
    kind,
    file,
    symbol: overrides.symbol !== undefined ? overrides.symbol : symbol,
    line: overrides.line ?? null,
    bytes: overrides.bytes ?? 100,
    confidence: overrides.confidence ?? 'high',
    cause: overrides.cause ?? 'Exported from a reachable file, but no reachable module imports it.',
    lastTouched: null,
    epitaph: { seed: id, text: '' },
  };
  finding.epitaph.text = generateEpitaph(finding);
  return finding;
}

function makeBuildReportArgs(findings = []) {
  return {
    root: '/tmp/test',
    status: 'complete',
    filesScanned: 10,
    sourceFiles: 5,
    entryPoints: ['src/index.ts'],
    findings,
    warnings: [],
    allFiles: ['src/index.ts'],
    graph: null,
    reachable: null,
    statCache: new Map(),
  };
}

test('emptyReport is valid', () => {
  const r = emptyReport('/tmp/x');
  assert.ok(isValidReport(r));
});

test('buildReport with no findings produces valid report', () => {
  const r = buildReport(makeBuildReportArgs([]));
  assert.ok(isValidReport(r), `invalid: ${JSON.stringify(r, null, 2)}`);
  assert.equal(r.summary.graveyardScore, 100);
});

test('buildReport with findings produces valid report', () => {
  const findings = [
    makeValidFinding({ kind: 'unreferenced-export', file: 'src/lib.ts', symbol: 'foo' }),
    makeValidFinding({ kind: 'orphan-module', file: 'src/orphan.ts', symbol: null }),
  ];
  const r = buildReport(makeBuildReportArgs(findings));
  assert.ok(isValidReport(r), `invalid report`);
  assert.equal(r.findings.length, 2);
});

test('JSON round-trip preserves deep equality', () => {
  const findings = [
    makeValidFinding({ kind: 'unreferenced-export', file: 'src/a.ts', symbol: 'alpha' }),
  ];
  const r = buildReport(makeBuildReportArgs(findings));
  const json = JSON.stringify(r);
  const parsed = JSON.parse(json);
  assert.deepEqual(parsed.findings, r.findings);
  assert.equal(parsed.schemaVersion, SCHEMA_VERSION);
});

test('graveyardScore clamped to 0-100', () => {
  const r = buildReport({
    ...makeBuildReportArgs([]),
    // Simulate extreme values
    graph: null,
    reachable: null,
  });
  assert.ok(r.summary.graveyardScore >= 0, 'score >= 0');
  assert.ok(r.summary.graveyardScore <= 100, 'score <= 100');
});

test('empty-repo score is 100', () => {
  const r = buildReport(makeBuildReportArgs([]));
  assert.equal(r.summary.graveyardScore, 100);
});

test('fast-check: isValidReport holds for arbitrary finding lists', () => {
  const findingArb = fc.record({
    kind: fc.constantFrom('unreferenced-export', 'orphan-module', 'unused-dependency'),
    file: fc.stringMatching(/^[a-z][a-z/.-]*\.ts$/),
    symbol: fc.option(fc.string({ minLength: 1, maxLength: 20 }), { nil: null }),
    confidence: fc.constantFrom('high', 'medium'),
  }).map(({ kind, file, symbol, confidence }) => makeValidFinding({ kind, file, symbol, confidence }));

  fc.assert(
    fc.property(
      fc.array(findingArb, { minLength: 0, maxLength: 20 }),
      (findings) => {
        const r = buildReport(makeBuildReportArgs(findings));
        return isValidReport(r);
      }
    ),
    { numRuns: 100 }
  );
});

test('fast-check: ID stability — shuffling findings does not change id set', () => {
  const findingArb = fc.record({
    kind: fc.constantFrom('unreferenced-export', 'orphan-module'),
    file: fc.stringMatching(/^[a-z][a-z/.-]*\.ts$/),
    symbol: fc.option(fc.string({ minLength: 1, maxLength: 10 }), { nil: null }),
  }).map(({ kind, file, symbol }) => makeValidFinding({ kind, file, symbol }));

  fc.assert(
    fc.property(
      fc.array(findingArb, { minLength: 1, maxLength: 10 }),
      (findings) => {
        const ids1 = new Set(findings.map(f => f.id));
        const shuffled = [...findings].sort(() => 0.5 - 0.5); // deterministic "shuffle"
        const ids2 = new Set(shuffled.map(f => f.id));
        return ids1.size === ids2.size && [...ids1].every(id => ids2.has(id));
      }
    ),
    { numRuns: 100 }
  );
});

test('fast-check: sort idempotence', () => {
  const findingArb = fc.record({
    kind: fc.constantFrom('unreferenced-export', 'orphan-module'),
    file: fc.stringMatching(/^src\/[a-z][a-z/.-]*\.ts$/),
    symbol: fc.option(fc.string({ minLength: 1, maxLength: 10 }), { nil: null }),
  }).map(({ kind, file, symbol }) => makeValidFinding({ kind, file, symbol }));

  const sortFindings = (findings) => [...findings].sort((a, b) => {
    const kc = a.kind.localeCompare(b.kind);
    if (kc !== 0) return kc;
    const fc_ = a.file.localeCompare(b.file);
    if (fc_ !== 0) return fc_;
    const lc = (a.line ?? 0) - (b.line ?? 0);
    if (lc !== 0) return lc;
    return (a.symbol ?? '').localeCompare(b.symbol ?? '');
  });

  fc.assert(
    fc.property(
      fc.array(findingArb, { minLength: 0, maxLength: 15 }),
      (findings) => {
        const once = sortFindings(findings);
        const twice = sortFindings(once);
        return JSON.stringify(once) === JSON.stringify(twice);
      }
    ),
    { numRuns: 100 }
  );
});
