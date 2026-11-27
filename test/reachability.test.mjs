// Tests for reachability analysis.

import assert from 'node:assert/strict';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import test from 'node:test';
import { buildModuleGraph, findReachable } from '../src/scanner/graph.mjs';
import { createProject, readSourceFiles } from '../src/scanner/parse.mjs';

async function makeProject(files) {
  const tmpDir = path.join(os.tmpdir(), `epitaph-reach-${Date.now()}`);
  await mkdir(tmpDir, { recursive: true });
  for (const [relPath, content] of Object.entries(files)) {
    const full = path.join(tmpDir, ...relPath.split('/'));
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, content, 'utf8');
  }
  return tmpDir;
}

async function buildGraph(tmpDir, filePaths) {
  const warnings = [];
  const { project } = await createProject(tmpDir);
  const records = await readSourceFiles(project, filePaths, tmpDir, warnings);
  const graph = buildModuleGraph(tmpDir, records, warnings);
  return graph;
}

test('chain A→B→C: all reachable from A', async () => {
  const tmpDir = await makeProject({
    'a.ts': "import { b } from './b'; export const a = b;",
    'b.ts': "import { c } from './c'; export const b = c;",
    'c.ts': 'export const c = 1;',
    'd.ts': 'export const d = 2;', // orphan
  });
  try {
    const graph = await buildGraph(tmpDir, ['a.ts', 'b.ts', 'c.ts', 'd.ts']);
    const reachable = findReachable(graph, ['a.ts']);
    assert.ok(reachable.has('a.ts'), 'a reachable');
    assert.ok(reachable.has('b.ts'), 'b reachable');
    assert.ok(reachable.has('c.ts'), 'c reachable');
    assert.ok(!reachable.has('d.ts'), 'd orphan');
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
});

test('cycle: both sides reachable', async () => {
  const tmpDir = await makeProject({
    'a.ts': "import { b } from './b'; export const a = 1;",
    'b.ts': "import { a } from './a'; export const b = 1;",
  });
  try {
    const graph = await buildGraph(tmpDir, ['a.ts', 'b.ts']);
    const reachable = findReachable(graph, ['a.ts']);
    assert.ok(reachable.has('a.ts'));
    assert.ok(reachable.has('b.ts'));
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
});

test('no-entry mode: all files are roots', async () => {
  const tmpDir = await makeProject({
    'a.ts': 'export const a = 1;',
    'b.ts': 'export const b = 2;',
    'c.ts': 'export const c = 3;',
  });
  try {
    const graph = await buildGraph(tmpDir, ['a.ts', 'b.ts', 'c.ts']);
    const reachable = findReachable(graph, []);
    assert.ok(reachable.has('a.ts'));
    assert.ok(reachable.has('b.ts'));
    assert.ok(reachable.has('c.ts'));
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
});

test('monotonicity: adding an import edge never grows the dead set', async () => {
  // Start: a.ts → b.ts, c.ts is orphan
  // Add: a.ts also imports c.ts → c.ts becomes reachable, dead set shrinks
  const tmpDir = await makeProject({
    'a.ts': "import { b } from './b'; export const a = b;",
    'b.ts': 'export const b = 1;',
    'c.ts': 'export const c = 2;',
  });
  try {
    const graph1 = await buildGraph(tmpDir, ['a.ts', 'b.ts', 'c.ts']);
    const reachable1 = findReachable(graph1, ['a.ts']);
    const dead1 = new Set([...graph1.nodes.keys()].filter(f => !reachable1.has(f)));

    // Now add edge a→c by modifying the file
    await writeFile(path.join(tmpDir, 'a.ts'), "import { b } from './b'; import { c } from './c'; export const a = b + c;");
    const graph2 = await buildGraph(tmpDir, ['a.ts', 'b.ts', 'c.ts']);
    const reachable2 = findReachable(graph2, ['a.ts']);
    const dead2 = new Set([...graph2.nodes.keys()].filter(f => !reachable2.has(f)));

    // Adding an edge must not grow the dead set
    for (const file of dead2) {
      assert.ok(dead1.has(file), `${file} was not dead before but is dead after adding an edge`);
    }
    // c.ts should now be reachable
    assert.ok(reachable2.has('c.ts'), 'c should be reachable after adding import');
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
});
