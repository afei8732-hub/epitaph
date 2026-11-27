// Epitaph — scan report contract.
//
// This module defines the ONLY shape the UI and the CLI are allowed to rely on.
// The scaffold returns an empty-but-valid report; Kiro fills in the analysis
// engine by executing .kiro/specs/graveyard-engine/tasks.md.
//
// Design rule: scanning is READ-ONLY. Nothing in this package may write to,
// move, or delete files inside the scanned project.

import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';

export const SCHEMA_VERSION = '1.0.0';

/** File extensions the engine is allowed to parse. */
export const SOURCE_EXTENSIONS = Object.freeze([
  '.ts',
  '.tsx',
  '.mts',
  '.cts',
  '.js',
  '.jsx',
  '.mjs',
  '.cjs',
]);

/** Directories that are never part of the user's live module graph. */
export const IGNORED_DIRECTORIES = Object.freeze([
  'node_modules',
  '.git',
  'dist',
  'build',
  'out',
  'coverage',
  '.next',
  '.nuxt',
  '.svelte-kit',
  '.turbo',
  '.cache',
  'vendor',
]);

/**
 * @typedef {'unreferenced-export' | 'orphan-module' | 'unused-dependency'} FindingKind
 */

/**
 * @typedef {Object} Finding
 * @property {string} id            Stable hash derived from file + symbol + kind.
 * @property {FindingKind} kind
 * @property {string} file          POSIX path relative to the scan root.
 * @property {string|null} symbol   Exported name, or null for whole modules.
 * @property {number|null} line     1-based line of the declaration, if known.
 * @property {number} bytes         Size of the enclosing file (approximate weight).
 * @property {'high'|'medium'} confidence
 * @property {string} cause         Human sentence describing why it looks dead.
 * @property {{author: string, date: string, subject: string}|null} lastTouched
 * @property {{seed: string, text: string}} epitaph
 */

/**
 * @typedef {Object} Report
 * @property {string} schemaVersion
 * @property {string} root
 * @property {string} generatedAt
 * @property {'scaffold'|'complete'|'partial'} status
 * @property {{filesScanned: number, sourceFiles: number, entryPoints: string[]}} stats
 * @property {Finding[]} findings
 * @property {{deadSymbols: number, deadBytes: number, graveyardScore: number}} summary
 * @property {string[]} warnings
 */

/**
 * Build a valid, empty report. Used by the scaffold, by tests, and as the
 * fallback whenever a scan is impossible (bad path, unreadable tree, etc.).
 *
 * @param {string} root Absolute path that was scanned.
 * @param {{status?: Report['status'], warnings?: string[]}} [options]
 * @returns {Report}
 */
export function emptyReport(root, options = {}) {
  return {
    schemaVersion: SCHEMA_VERSION,
    root,
    generatedAt: new Date().toISOString(),
    status: options.status ?? 'scaffold',
    stats: { filesScanned: 0, sourceFiles: 0, entryPoints: [] },
    findings: [],
    summary: { deadSymbols: 0, deadBytes: 0, graveyardScore: 100 },
    warnings: options.warnings ?? [],
  };
}

/**
 * True when a report has every field the UI reads. Cheap contract guard so a
 * malformed scan cannot crash the atlas.
 *
 * @param {unknown} value
 * @returns {value is Report}
 */
export function isValidReport(value) {
  if (!value || typeof value !== 'object') return false;
  const r = /** @type {Record<string, any>} */ (value);
  return (
    r.schemaVersion === SCHEMA_VERSION &&
    typeof r.root === 'string' &&
    Array.isArray(r.findings) &&
    r.findings.every(isValidFinding) &&
    typeof r.summary?.graveyardScore === 'number' &&
    typeof r.stats?.filesScanned === 'number'
  );
}

/**
 * @param {unknown} value
 * @returns {value is Finding}
 */
export function isValidFinding(value) {
  if (!value || typeof value !== 'object') return false;
  const f = /** @type {Record<string, any>} */ (value);
  return (
    typeof f.id === 'string' &&
    typeof f.kind === 'string' &&
    typeof f.file === 'string' &&
    typeof f.confidence === 'string' &&
    typeof f.cause === 'string' &&
    typeof f.epitaph?.text === 'string' &&
    f.epitaph.text.length > 0
  );
}

/**
 * Recursively list candidate source files, honouring ignore rules and refusing
 * to follow symlinks that escape the scan root.
 *
 * @param {string} root
 * @param {{maxFiles?: number}} [options]
 * @returns {Promise<{files: string[], filesScanned: number, warnings: string[]}>}
 */
export async function listSourceFiles(root, options = {}) {
  const maxFiles = options.maxFiles ?? 20_000;
  const absoluteRoot = path.resolve(root);
  const files = [];
  const warnings = [];
  let filesScanned = 0;

  /** @param {string} dir */
  async function walk(dir) {
    /** @type {import('node:fs').Dirent[]} */
    let entries;
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch (error) {
      warnings.push(`Could not read ${path.relative(absoluteRoot, dir) || '.'}: ${error.message}`);
      return;
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (files.length >= maxFiles) {
        warnings.push(`File limit (${maxFiles}) reached; scan is partial.`);
        return;
      }
      const full = path.join(dir, entry.name);
      if (entry.isSymbolicLink()) {
        try {
          const real = await stat(full);
          if (!real.isFile()) continue;
          // Only accept symlinks that stay inside the scan root.
          const resolved = path.resolve(full);
          if (resolved !== absoluteRoot && !resolved.startsWith(absoluteRoot + path.sep)) continue;
        } catch {
          continue;
        }
      }
      if (entry.isDirectory()) {
        if (IGNORED_DIRECTORIES.includes(entry.name) || entry.name.startsWith('.')) continue;
        await walk(full);
        continue;
      }
      if (!entry.isFile() && !entry.isSymbolicLink()) continue;
      filesScanned += 1;
      if (SOURCE_EXTENSIONS.includes(path.extname(entry.name).toLowerCase())) {
        files.push(path.relative(absoluteRoot, full).split(path.sep).join('/'));
      }
    }
  }

  await walk(absoluteRoot);
  return { files, filesScanned, warnings };
}

/**
 * Scaffold scan: validates the root, counts source files, returns an empty
 * report. Kiro replaces the body with the module-graph pipeline described in
 * .kiro/specs/graveyard-engine/design.md — the signature must not change.
 *
 * @param {string} root
 * @param {{maxFiles?: number}} [options]
 * @returns {Promise<Report>}
 */
export async function scanProject(root, options = {}) {
  const absoluteRoot = path.resolve(root);
  let info;
  try {
    info = await stat(absoluteRoot);
  } catch {
    return emptyReport(absoluteRoot, {
      status: 'partial',
      warnings: [`Scan root does not exist: ${absoluteRoot}`],
    });
  }
  if (!info.isDirectory()) {
    return emptyReport(absoluteRoot, {
      status: 'partial',
      warnings: [`Scan root is not a directory: ${absoluteRoot}`],
    });
  }

  const { files, filesScanned, warnings } = await listSourceFiles(absoluteRoot, options);
  const report = emptyReport(absoluteRoot, { status: 'scaffold', warnings });
  report.stats.filesScanned = filesScanned;
  report.stats.sourceFiles = files.length;
  return report;
}
