// Fixture contract test: scanProject must produce exactly the findings in EXPECTED.json.

import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { scanProject, isValidReport } from '../src/scanner/index.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FIXTURE_DIR = path.join(ROOT, 'fixtures', 'haunted-sample');
const EXPECTED_PATH = path.join(FIXTURE_DIR, 'EXPECTED.json');

test('fixture scan produces exactly the expected findings', async () => {
  const expected = JSON.parse(await readFile(EXPECTED_PATH, 'utf8'));

  const report = await scanProject(FIXTURE_DIR);
  assert.ok(isValidReport(report), 'report should be valid');
  assert.equal(report.status, 'complete', `expected status 'complete', got '${report.status}'`);

  // Build sets for comparison
  const toKey = (f) => `${f.kind}:${f.file}:${f.symbol ?? ''}`;
  const expectedSet = new Set(expected.findings.map(toKey));
  const actualSet = new Set(report.findings.map(toKey));

  // Check all expected findings are present
  for (const key of expectedSet) {
    assert.ok(actualSet.has(key), `Missing expected finding: ${key}\nActual findings: ${[...actualSet].join(', ')}`);
  }

  // Check no extra findings beyond what's expected
  for (const key of actualSet) {
    assert.ok(expectedSet.has(key), `Extra unexpected finding: ${key}\nExpected: ${[...expectedSet].join(', ')}`);
  }

  assert.equal(report.findings.length, expected.findings.length,
    `expected ${expected.findings.length} findings, got ${report.findings.length}`);
});

test('fixture entry points match expected', async () => {
  const expected = JSON.parse(await readFile(EXPECTED_PATH, 'utf8'));
  const report = await scanProject(FIXTURE_DIR);
  // Expected entry points
  for (const ep of expected.entryPoints) {
    assert.ok(report.stats.entryPoints.includes(ep),
      `missing entry point ${ep}; got: ${report.stats.entryPoints}`);
  }
});

test('fixture scan: epitaphs are non-empty strings on all findings', async () => {
  const report = await scanProject(FIXTURE_DIR);
  for (const finding of report.findings) {
    assert.ok(typeof finding.epitaph.text === 'string' && finding.epitaph.text.length > 0,
      `finding ${finding.id} has empty epitaph`);
  }
});
