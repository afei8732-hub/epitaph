// Scaffold contract tests. These must keep passing as Kiro implements the
// engine and the atlas; add new suites, do not weaken these.

import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  SCHEMA_VERSION,
  emptyReport,
  isValidReport,
  listSourceFiles,
  scanProject,
} from '../src/scanner/index.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FIXTURE = path.join(ROOT, 'fixtures', 'haunted-sample');

test('emptyReport satisfies the report contract', () => {
  const report = emptyReport('/tmp/example');
  assert.equal(report.schemaVersion, SCHEMA_VERSION);
  assert.equal(report.findings.length, 0);
  assert.equal(report.summary.graveyardScore, 100);
  assert.ok(isValidReport(report));
});

test('invalid reports are rejected', () => {
  assert.equal(isValidReport(null), false);
  assert.equal(isValidReport({}), false);
  assert.equal(isValidReport({ ...emptyReport('/x'), findings: [{ id: 1 }] }), false);
});

test('fixture source files are discovered, node_modules is not', async () => {
  const { files } = await listSourceFiles(FIXTURE);
  assert.deepEqual(files.sort(), [
    'src/attic.ts',
    'src/index.ts',
    'src/lib/graves.ts',
    'src/ritual.ts',
  ]);
});

test('scanProject returns a valid report for the fixture root', async () => {
  const report = await scanProject(FIXTURE);
  assert.ok(isValidReport(report));
  assert.equal(report.stats.sourceFiles, 4);
  // Status is 'complete' when the engine is wired; 'scaffold' before.
  assert.ok(['scaffold', 'complete', 'partial'].includes(report.status));
});

test('scanProject degrades gracefully on a missing root', async () => {
  const report = await scanProject(path.join(ROOT, 'does-not-exist'));
  assert.equal(report.status, 'partial');
  assert.match(report.warnings.join(' '), /does not exist/);
});
