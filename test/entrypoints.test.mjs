// Tests for entry-point discovery.

import assert from 'node:assert/strict';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import test from 'node:test';
import { discoverEntryPoints } from '../src/scanner/graph.mjs';

async function makeProject(files) {
  const tmpDir = path.join(os.tmpdir(), `epitaph-entry-${Date.now()}`);
  await mkdir(tmpDir, { recursive: true });
  for (const [relPath, content] of Object.entries(files)) {
    const full = path.join(tmpDir, ...relPath.split('/'));
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, content, 'utf8');
  }
  return tmpDir;
}

test('package.json main field resolved', async () => {
  const tmpDir = await makeProject({
    'package.json': JSON.stringify({ main: 'src/index.js' }),
    'src/index.ts': 'export const a = 1;',
  });
  const fileSet = new Set(['src/index.ts']);
  const warnings = [];
  try {
    const entries = await discoverEntryPoints(tmpDir, fileSet, {}, warnings);
    assert.ok(entries.includes('src/index.ts'), `expected src/index.ts, got ${entries}`);
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
});

test('package.json exports map resolved', async () => {
  const tmpDir = await makeProject({
    'package.json': JSON.stringify({
      exports: { '.': './src/index.ts', './utils': './src/utils.ts' }
    }),
    'src/index.ts': 'export const a = 1;',
    'src/utils.ts': 'export const b = 2;',
  });
  const fileSet = new Set(['src/index.ts', 'src/utils.ts']);
  const warnings = [];
  try {
    const entries = await discoverEntryPoints(tmpDir, fileSet, {}, warnings);
    assert.ok(entries.includes('src/index.ts'), 'should include index');
    assert.ok(entries.includes('src/utils.ts'), 'should include utils');
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
});

test('explicit override suppresses fallbacks', async () => {
  const tmpDir = await makeProject({
    'package.json': JSON.stringify({ main: 'src/index.ts' }),
    'src/index.ts': 'export const a = 1;',
    'src/custom.ts': 'export const b = 2;',
  });
  const fileSet = new Set(['src/index.ts', 'src/custom.ts']);
  const warnings = [];
  try {
    const entries = await discoverEntryPoints(tmpDir, fileSet, { explicit: ['src/custom.ts'] }, warnings);
    assert.deepEqual(entries, ['src/custom.ts']);
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
});

test('no-entry fallback emits warning', async () => {
  const tmpDir = await makeProject({
    'lib/helper.ts': 'export const x = 1;',
  });
  const fileSet = new Set(['lib/helper.ts']);
  const warnings = [];
  try {
    const entries = await discoverEntryPoints(tmpDir, fileSet, {}, warnings);
    assert.ok(warnings.some(w => w.includes('noEntryPoints')), 'should warn noEntryPoints');
    assert.deepEqual(entries, []);
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
});

test('missing explicit entry produces warning', async () => {
  const tmpDir = await makeProject({
    'src/index.ts': 'export const a = 1;',
  });
  const fileSet = new Set(['src/index.ts']);
  const warnings = [];
  try {
    await discoverEntryPoints(tmpDir, fileSet, { explicit: ['src/nonexistent.ts'] }, warnings);
    assert.ok(warnings.some(w => w.includes('missingEntry')), 'should warn missingEntry');
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
});
