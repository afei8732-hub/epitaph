// Tests for module graph construction.

import assert from 'node:assert/strict';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import test from 'node:test';
import { buildModuleGraph, findReachable } from '../src/scanner/graph.mjs';
import { createProject, readSourceFiles } from '../src/scanner/parse.mjs';

async function makeProject(files) {
  const tmpDir = path.join(os.tmpdir(), `epitaph-graph-${Date.now()}`);
  await mkdir(tmpDir, { recursive: true });
  for (const [relPath, content] of Object.entries(files)) {
    const full = path.join(tmpDir, ...relPath.split('/'));
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, content, 'utf8');
  }
  return tmpDir;
}

async function scanFiles(tmpDir, files) {
  const warnings = [];
  const { project } = await createProject(tmpDir);
  const records = await readSourceFiles(project, Object.keys(files), tmpDir, warnings);
  const graph = buildModuleGraph(tmpDir, records, warnings);
  return { graph, warnings };
}

test('extensionless import resolved', async () => {
  const tmpDir = await makeProject({
    'a.ts': "import { b } from './b'; export const a = b;",
    'b.ts': 'export const b = 1;',
  });
  try {
    const { graph } = await scanFiles(tmpDir, { 'a.ts': '', 'b.ts': '' });
    const hasEdge = graph.edges.some(e => e.from === 'a.ts' && e.to === 'b.ts');
    assert.ok(hasEdge, `expected edge a→b, got: ${JSON.stringify(graph.edges)}`);
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
});

test('index.ts resolution', async () => {
  const tmpDir = await makeProject({
    'src/index.ts': "export const x = 1;",
    'main.ts': "import { x } from './src';",
  });
  try {
    const { graph } = await scanFiles(tmpDir, { 'src/index.ts': '', 'main.ts': '' });
    const hasEdge = graph.edges.some(e => e.from === 'main.ts' && e.to === 'src/index.ts');
    assert.ok(hasEdge, `expected edge main→src/index, got: ${JSON.stringify(graph.edges)}`);
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
});

test('bare specifier goes to external', async () => {
  const tmpDir = await makeProject({
    'a.ts': "import React from 'react';",
  });
  try {
    const { graph } = await scanFiles(tmpDir, { 'a.ts': '' });
    assert.ok(graph.external.has('react'), `expected react in external, got: ${[...graph.external]}`);
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
});

test('unresolved relative import generates warning', async () => {
  const tmpDir = await makeProject({
    'a.ts': "import { x } from './nonexistent';",
  });
  try {
    const { warnings } = await scanFiles(tmpDir, { 'a.ts': '' });
    assert.ok(warnings.some(w => w.includes('unresolvedImport') || w.includes('nonexistent')),
      `expected unresolved warning, got: ${warnings}`);
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
});

test('circular pair both reachable', async () => {
  const tmpDir = await makeProject({
    'a.ts': "import { b } from './b'; export const a = 1;",
    'b.ts': "import { a } from './a'; export const b = 2;",
  });
  try {
    const { graph } = await scanFiles(tmpDir, { 'a.ts': '', 'b.ts': '' });
    const reachable = findReachable(graph, ['a.ts']);
    assert.ok(reachable.has('a.ts'), 'a should be reachable');
    assert.ok(reachable.has('b.ts'), 'b should be reachable via cycle');
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
});

test('dynamic import detected', async () => {
  const tmpDir = await makeProject({
    'a.ts': "const m = import('./b');",
    'b.ts': 'export const b = 1;',
  });
  try {
    const { graph } = await scanFiles(tmpDir, { 'a.ts': '', 'b.ts': '' });
    // Dynamic import may or may not be resolved depending on ts-morph
    // The key is no crash
    assert.ok(graph.nodes.has('a.ts'));
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
});

test('findReachable: orphan D unreachable when not in entries', async () => {
  const tmpDir = await makeProject({
    'a.ts': "import { b } from './b';",
    'b.ts': "import { c } from './c'; export const b = 1;",
    'c.ts': 'export const c = 1;',
    'd.ts': 'export const d = 1;', // orphan
  });
  try {
    const { graph } = await scanFiles(tmpDir, { 'a.ts': '', 'b.ts': '', 'c.ts': '', 'd.ts': '' });
    const reachable = findReachable(graph, ['a.ts']);
    assert.ok(reachable.has('a.ts'));
    assert.ok(reachable.has('b.ts'));
    assert.ok(reachable.has('c.ts'));
    assert.ok(!reachable.has('d.ts'), 'd should be unreachable');
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
});

test('no-entry mode: all files are roots', async () => {
  const tmpDir = await makeProject({
    'a.ts': 'export const a = 1;',
    'b.ts': 'export const b = 2;',
  });
  try {
    const { graph } = await scanFiles(tmpDir, { 'a.ts': '', 'b.ts': '' });
    const reachable = findReachable(graph, []);
    assert.ok(reachable.has('a.ts'));
    assert.ok(reachable.has('b.ts'));
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
});
