// Tests for file discovery: dot-dirs, node_modules, ignore globs, symlinks, cap.

import assert from 'node:assert/strict';
import { mkdir, writeFile, symlink, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import test from 'node:test';
import { listSourceFiles } from '../src/scanner/index.mjs';

async function makeFixture(dir, files) {
  await mkdir(dir, { recursive: true });
  for (const [relPath, content] of Object.entries(files)) {
    const full = path.join(dir, ...relPath.split('/'));
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, content, 'utf8');
  }
}

test('dot-directories are skipped', async () => {
  const tmpDir = path.join(os.tmpdir(), `epitaph-discovery-${Date.now()}`);
  await makeFixture(tmpDir, {
    'src/index.ts': 'export const a = 1;',
    '.hidden/secret.ts': 'export const b = 2;',
  });
  try {
    const { files } = await listSourceFiles(tmpDir);
    assert.deepEqual(files, ['src/index.ts']);
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
});

test('node_modules is skipped', async () => {
  const tmpDir = path.join(os.tmpdir(), `epitaph-discovery-${Date.now()}`);
  await makeFixture(tmpDir, {
    'src/index.ts': 'export const a = 1;',
    'node_modules/pkg/index.ts': 'export const b = 2;',
  });
  try {
    const { files } = await listSourceFiles(tmpDir);
    assert.deepEqual(files, ['src/index.ts']);
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
});

test('**/*.spec.ts ignore pattern works', async () => {
  const tmpDir = path.join(os.tmpdir(), `epitaph-discovery-${Date.now()}`);
  await makeFixture(tmpDir, {
    'src/index.ts': 'export const a = 1;',
    'src/index.spec.ts': 'test("x", () => {})',
    'test/unit.spec.ts': 'test("y", () => {})',
  });
  try {
    const { files } = await listSourceFiles(tmpDir, { ignore: ['**/*.spec.ts'] });
    assert.deepEqual(files, ['src/index.ts']);
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
});

test('cap warning present when file limit hit', async () => {
  const tmpDir = path.join(os.tmpdir(), `epitaph-discovery-${Date.now()}`);
  await mkdir(tmpDir, { recursive: true });
  for (let i = 0; i < 5; i++) {
    await writeFile(path.join(tmpDir, `file${i}.ts`), `export const x${i} = ${i};`);
  }
  try {
    const { files, truncated, warnings } = await listSourceFiles(tmpDir, { maxFiles: 3 });
    assert.ok(truncated, 'should be truncated');
    assert.ok(warnings.some(w => w.includes('limit')), 'should have limit warning');
    assert.ok(files.length <= 3);
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
});

test('symlink outside root is not followed', async () => {
  const tmpDir = path.join(os.tmpdir(), `epitaph-discovery-${Date.now()}`);
  const outsideDir = path.join(os.tmpdir(), `epitaph-outside-${Date.now()}`);
  await mkdir(tmpDir, { recursive: true });
  await mkdir(outsideDir, { recursive: true });
  await writeFile(path.join(outsideDir, 'secret.ts'), 'export const secret = true;');
  await writeFile(path.join(tmpDir, 'index.ts'), 'export const a = 1;');
  try {
    // Create symlink inside tmpDir pointing outside
    await symlink(path.join(outsideDir, 'secret.ts'), path.join(tmpDir, 'link.ts'));
    const { files } = await listSourceFiles(tmpDir);
    // Should only find index.ts, not the symlinked secret.ts
    assert.ok(!files.includes('link.ts'), 'symlink outside root should not be included');
  } catch (e) {
    // symlink may not work on all systems; skip gracefully
    if (e.code !== 'EPERM' && e.code !== 'ENOTSUP') throw e;
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
    await rm(outsideDir, { recursive: true, force: true });
  }
});

test('truncated flag causes partial status', async () => {
  const tmpDir = path.join(os.tmpdir(), `epitaph-discovery-${Date.now()}`);
  await mkdir(tmpDir, { recursive: true });
  for (let i = 0; i < 5; i++) {
    await writeFile(path.join(tmpDir, `file${i}.ts`), `export const x${i} = ${i};`);
  }
  try {
    const { truncated } = await listSourceFiles(tmpDir, { maxFiles: 2 });
    assert.ok(truncated);
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
});
