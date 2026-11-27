// Epitaph — Git enrichment.
//
// Uses execFile (no shell injection) to query git for per-file last-touch info.
// All errors are soft: failure returns null for that file, never changes classification.
//
// DESIGN RULE: This module is READ-ONLY. No writeFile, unlink, rename, mkdir.

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import path from 'node:path';

const execFileAsync = promisify(execFile);
const GIT_TIMEOUT_MS = 5000;

/**
 * @typedef {{author: string, date: string, subject: string}} GitInfo
 */

/**
 * Enrich findings (or any file list) with last-touch git metadata.
 * Returns a Map from POSIX-relative path to GitInfo | null.
 *
 * @param {string} absoluteRoot
 * @param {string[]} posixPaths
 * @param {string[]} warnings  mutable array; at most one gitUnavailable warning
 * @returns {Promise<Map<string, GitInfo|null>>}
 */
export async function enrichWithGit(absoluteRoot, posixPaths, warnings) {
  const result = new Map();

  // Check git is available
  if (!await isGitAvailable(absoluteRoot)) {
    warnings.push('gitUnavailable: git not found or not a git repository');
    for (const p of posixPaths) result.set(p, null);
    return result;
  }

  // Query each file individually (batch would be harder to parse correctly)
  for (const posixPath of posixPaths) {
    const info = await queryGitLog(absoluteRoot, posixPath);
    result.set(posixPath, info);
  }

  return result;
}

/**
 * Check if git is available and the root is a git repo.
 * @param {string} absoluteRoot
 * @returns {Promise<boolean>}
 */
async function isGitAvailable(absoluteRoot) {
  try {
    await execFileAsync('git', ['rev-parse', '--git-dir'], {
      cwd: absoluteRoot,
      timeout: GIT_TIMEOUT_MS,
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Query git log for a single file.
 * Format: author NUL date NUL subject
 *
 * @param {string} absoluteRoot
 * @param {string} posixPath
 * @returns {Promise<GitInfo|null>}
 */
async function queryGitLog(absoluteRoot, posixPath) {
  try {
    const { stdout } = await execFileAsync(
      'git',
      ['log', '-1', '--format=%an%x00%ad%x00%s', '--date=short', '--', posixPath],
      { cwd: absoluteRoot, timeout: GIT_TIMEOUT_MS },
    );
    return parseGitLogOutput(stdout.trim());
  } catch {
    return null;
  }
}

/**
 * Parse the null-separated git log output.
 * @param {string} output
 * @returns {GitInfo|null}
 */
export function parseGitLogOutput(output) {
  if (!output) return null;
  const parts = output.split('\0');
  if (parts.length < 3) return null;
  const [author, date, ...subjectParts] = parts;
  const subject = subjectParts.join('\0'); // subject may contain NUL (unlikely but safe)
  if (!author && !date) return null;
  return {
    author: author.trim() || 'unknown',
    date: date.trim() || 'unknown',
    subject: subject.trim() || '',
  };
}
