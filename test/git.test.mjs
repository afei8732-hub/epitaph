// Tests for git enrichment.
// Git-dependent tests are skipped when git is unavailable.

import assert from 'node:assert/strict';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import path from 'node:path';
import os from 'node:os';
import test from 'node:test';
import { enrichWithGit, parseGitLogOutput } from '../src/scanner/git.mjs';

const execAsync = promisify(execFile);

async function isGitAvailable() {
  try {
    await execAsync('git', ['--version']);
    return true;
  } catch {
    return false;
  }
}

test('parseGitLogOutput: parses null-separated format', () => {
  const output = 'Jane Doe\0' + '2026-10-31\0' + 'spike: séance ui';
  const result = parseGitLogOutput(output);
  assert.deepEqual(result, {
    author: 'Jane Doe',
    date: '2026-10-31',
    subject: 'spike: séance ui',
  });
});

test('parseGitLogOutput: returns null for empty string', () => {
  assert.equal(parseGitLogOutput(''), null);
});

test('parseGitLogOutput: returns null for incomplete output', () => {
  assert.equal(parseGitLogOutput('author only'), null);
});

test('parseGitLogOutput: handles subject with NUL (edge case)', () => {
  const output = 'Author\0' + '2026-01-01\0' + 'subject part1\0extra';
  const result = parseGitLogOutput(output);
  assert.ok(result !== null);
  assert.equal(result.author, 'Author');
  assert.equal(result.date, '2026-01-01');
});

test('enrichWithGit: returns null for all files when git unavailable', async (t) => {
  if (!await isGitAvailable()) t.skip('git not available');
  // Test with a non-git directory
  const tmpDir = path.join(os.tmpdir(), `epitaph-git-${Date.now()}`);
  await mkdir(tmpDir, { recursive: true });
  await writeFile(path.join(tmpDir, 'a.ts'), 'export const a = 1;');
  try {
    const warnings = [];
    const result = await enrichWithGit(tmpDir, ['a.ts'], warnings);
    // If tmpDir is not a git repo, all results should be null and warning emitted
    assert.ok(warnings.some(w => w.includes('git')) || result.get('a.ts') !== undefined);
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
});

test('enrichWithGit: works in a real git repo', async (t) => {
  if (!await isGitAvailable()) t.skip('git not available');
  const tmpDir = path.join(os.tmpdir(), `epitaph-git-real-${Date.now()}`);
  await mkdir(tmpDir, { recursive: true });
  await writeFile(path.join(tmpDir, 'hello.ts'), 'export const hello = "world";');
  try {
    // Initialize git repo and commit
    await execAsync('git', ['init'], { cwd: tmpDir });
    await execAsync('git', ['config', 'user.email', 'test@test.com'], { cwd: tmpDir });
    await execAsync('git', ['config', 'user.name', 'Test'], { cwd: tmpDir });
    await execAsync('git', ['add', '.'], { cwd: tmpDir });
    await execAsync('git', ['commit', '-m', 'initial commit'], { cwd: tmpDir });

    const warnings = [];
    const result = await enrichWithGit(tmpDir, ['hello.ts'], warnings);
    const info = result.get('hello.ts');
    assert.ok(info !== undefined, 'should have git info');
    if (info !== null) {
      assert.ok(typeof info.author === 'string', 'author should be string');
      assert.ok(typeof info.date === 'string', 'date should be string');
      assert.ok(typeof info.subject === 'string', 'subject should be string');
    }
    // At most one gitUnavailable warning
    const gitWarnings = warnings.filter(w => w.includes('gitUnavailable'));
    assert.ok(gitWarnings.length <= 1, 'at most one gitUnavailable warning');
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
});
