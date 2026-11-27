// Tests for finding classification.

import assert from 'node:assert/strict';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import test from 'node:test';
import { buildModuleGraph, discoverEntryPoints, findReachable } from '../src/scanner/graph.mjs';
import { createProject, readSourceFiles } from '../src/scanner/parse.mjs';
import { classifyFindings, makeFindingId } from '../src/scanner/findings.mjs';

async function makeProject(files) {
  const tmpDir = path.join(os.tmpdir(), `epitaph-findings-${Date.now()}`);
  await mkdir(tmpDir, { recursive: true });
  for (const [relPath, content] of Object.entries(files)) {
    const full = path.join(tmpDir, ...relPath.split('/'));
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, content, 'utf8');
  }
  return tmpDir;
}

async function classify(tmpDir, filePaths, entryPts, pkgJson = null) {
  const warnings = [];
  const statCache = new Map();
  const { project } = await createProject(tmpDir);
  const fileRecords = await readSourceFiles(project, filePaths, tmpDir, warnings);
  for (const r of fileRecords) statCache.set(r.path, r.bytes);
  const graph = buildModuleGraph(tmpDir, fileRecords, warnings);
  const fileSet = new Set(graph.nodes.keys());
  const entryPoints = entryPts ?? await discoverEntryPoints(tmpDir, fileSet, {}, warnings);
  const reachable = findReachable(graph, entryPoints);
  const findings = classifyFindings({ graph, reachable, entryPoints, fileRecords, pkg: pkgJson, statCache, warnings });
  return { findings, warnings };
}

test('unreferenced-export: high confidence for plain unused export', async () => {
  const tmpDir = await makeProject({
    'src/index.ts': "import { used } from './lib'; used();",
    'src/lib.ts': 'export function used() {} export function unused() {}',
  });
  try {
    const { findings } = await classify(tmpDir, ['src/index.ts', 'src/lib.ts'], ['src/index.ts']);
    const f = findings.find(f => f.kind === 'unreferenced-export' && f.symbol === 'unused');
    assert.ok(f, 'should find unused export');
    assert.equal(f.confidence, 'high');
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
});

test('orphan-module: unreachable file classified as orphan', async () => {
  const tmpDir = await makeProject({
    'src/index.ts': 'export const x = 1;',
    'src/orphan.ts': 'export const y = 2;',
  });
  try {
    const { findings } = await classify(tmpDir, ['src/index.ts', 'src/orphan.ts'], ['src/index.ts']);
    const f = findings.find(f => f.kind === 'orphan-module' && f.file === 'src/orphan.ts');
    assert.ok(f, 'should find orphan module');
    assert.equal(f.symbol, null);
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
});

test('orphan-module exports NOT re-reported as unreferenced-export', async () => {
  const tmpDir = await makeProject({
    'src/index.ts': 'export const x = 1;',
    'src/orphan.ts': 'export const y = 2; export const z = 3;',
  });
  try {
    const { findings } = await classify(tmpDir, ['src/index.ts', 'src/orphan.ts'], ['src/index.ts']);
    const orphanExportFindings = findings.filter(f => f.kind === 'unreferenced-export' && f.file === 'src/orphan.ts');
    assert.equal(orphanExportFindings.length, 0, 'orphan module exports should not appear as unreferenced-export');
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
});

test('framework lifecycle: medium confidence for use* hook', async () => {
  const tmpDir = await makeProject({
    'src/index.ts': "import { x } from './hooks';",
    'src/hooks.ts': 'export const x = 1; export function useMyHook() {} export function onLoad() {}',
  });
  try {
    const { findings } = await classify(tmpDir, ['src/index.ts', 'src/hooks.ts'], ['src/index.ts']);
    const hookFinding = findings.find(f => f.symbol === 'useMyHook');
    if (hookFinding) {
      assert.equal(hookFinding.confidence, 'medium', 'use* hooks should be medium confidence');
    }
    const onLoad = findings.find(f => f.symbol === 'onLoad');
    if (onLoad) {
      assert.equal(onLoad.confidence, 'medium', 'on* hooks should be medium confidence');
    }
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
});

test('unused-dependency classification', async () => {
  const tmpDir = await makeProject({
    'src/index.ts': "import { x } from 'used-pkg';",
  });
  const pkg = {
    dependencies: { 'used-pkg': '1.0.0', 'unused-pkg': '2.0.0' },
  };
  try {
    const { findings } = await classify(tmpDir, ['src/index.ts'], ['src/index.ts'], pkg);
    const f = findings.find(f => f.kind === 'unused-dependency' && f.symbol === 'unused-pkg');
    assert.ok(f, 'should find unused dependency');
    assert.equal(f.confidence, 'medium');
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
});

test('makeFindingId is stable and 12 hex chars', () => {
  const id = makeFindingId('unreferenced-export', 'src/foo.ts', 'bar');
  assert.equal(id.length, 12);
  assert.match(id, /^[0-9a-f]{12}$/);
  // Deterministic
  assert.equal(id, makeFindingId('unreferenced-export', 'src/foo.ts', 'bar'));
  // Different for different inputs
  const id2 = makeFindingId('unreferenced-export', 'src/foo.ts', 'baz');
  assert.notEqual(id, id2);
});

test('findings are deduplicated', async () => {
  const tmpDir = await makeProject({
    'src/index.ts': 'export const x = 1;',
    'src/orphan.ts': 'export const y = 2;',
  });
  try {
    const { findings } = await classify(tmpDir, ['src/index.ts', 'src/orphan.ts'], ['src/index.ts']);
    const keys = findings.map(f => `${f.kind}:${f.file}:${f.symbol}`);
    const unique = new Set(keys);
    assert.equal(keys.length, unique.size, 'findings should be deduplicated');
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
});

test('findings are sorted by (kind, file, line, symbol)', async () => {
  const tmpDir = await makeProject({
    'src/index.ts': "import { a } from './lib';",
    'src/lib.ts': 'export const a = 1; export const b = 2; export const c = 3;',
    'src/orphan.ts': 'export const z = 9;',
  });
  try {
    const { findings } = await classify(tmpDir, ['src/index.ts', 'src/lib.ts', 'src/orphan.ts'], ['src/index.ts']);
    for (let i = 1; i < findings.length; i++) {
      const a = findings[i - 1];
      const b = findings[i];
      const ka = `${a.kind}:${a.file}:${a.line ?? 0}:${a.symbol ?? ''}`;
      const kb = `${b.kind}:${b.file}:${b.line ?? 0}:${b.symbol ?? ''}`;
      assert.ok(ka <= kb, `findings not sorted at index ${i}: ${ka} > ${kb}`);
    }
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
});
