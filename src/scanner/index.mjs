// Epitaph — scan report contract and pipeline orchestration.
//
// This module defines the ONLY shape the UI and the CLI are allowed to rely on.
// All other scanner modules are internal; consumers must not import them directly.
//
// Design rule: scanning is READ-ONLY. Nothing in this package may write to,
// move, or delete files inside the scanned project.

import { readdir, stat, realpath } from 'node:fs/promises';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';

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
 * @param {{maxFiles?: number, ignore?: string[]}} [options]
 * @returns {Promise<{files: string[], filesScanned: number, truncated: boolean, warnings: string[]}>}
 */
export async function listSourceFiles(root, options = {}) {
  const maxFiles = options.maxFiles ?? 20_000;
  const ignorePatterns = options.ignore ?? [];
  const absoluteRoot = path.resolve(root);
  const files = [];
  const warnings = [];
  let filesScanned = 0;
  let truncated = false;

  // Import glob matcher lazily to avoid circular deps at startup
  const { matchGlob } = await import('./glob.mjs');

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
        if (!truncated) {
          warnings.push(`File limit (${maxFiles}) reached; scan is partial.`);
          truncated = true;
        }
        return;
      }
      const full = path.join(dir, entry.name);
      const relativePosix = path.relative(absoluteRoot, full).split(path.sep).join('/');

      // Check ignore patterns
      if (ignorePatterns.some(pat => matchGlob(pat, relativePosix))) continue;

      if (entry.isSymbolicLink()) {
        try {
          const real = await stat(full);
          if (!real.isFile()) continue;
          // Only accept symlinks that stay inside the scan root.
          const resolvedReal = await realpath(full);
          if (resolvedReal !== absoluteRoot && !resolvedReal.startsWith(absoluteRoot + path.sep)) continue;
        } catch {
          continue;
        }
      }
      if (entry.isDirectory()) {
        if (IGNORED_DIRECTORIES.includes(entry.name) || entry.name.startsWith('.')) continue;
        // Check if entire directory is ignored
        if (ignorePatterns.some(pat => matchGlob(pat, relativePosix + '/**'))) continue;
        await walk(full);
        continue;
      }
      if (!entry.isFile() && !entry.isSymbolicLink()) continue;
      filesScanned += 1;
      if (SOURCE_EXTENSIONS.includes(path.extname(entry.name).toLowerCase())) {
        files.push(relativePosix);
      }
    }
  }

  await walk(absoluteRoot);
  return { files, filesScanned, truncated, warnings };
}

/**
 * Build a complete report from scan results.
 *
 * @param {{
 *   root: string,
 *   status: Report['status'],
 *   filesScanned: number,
 *   sourceFiles: number,
 *   entryPoints: string[],
 *   findings: Finding[],
 *   warnings: string[],
 *   allFiles: string[],
 *   graph: import('./graph.mjs').ModuleGraph | null,
 *   reachable: Set<string> | null,
 *   statCache: Map<string, number>,
 * }} opts
 * @returns {Report}
 */
export function buildReport({ root, status, filesScanned, sourceFiles, entryPoints, findings, warnings, allFiles, graph, reachable, statCache }) {
  // Compute deadSymbols: count unique non-orphan findings + orphan modules
  const deadSymbols = findings.filter(f => f.kind !== 'unused-dependency').length;

  // Compute deadBytes: sum of bytes of dead files (unique files)
  const deadFileSet = new Set(findings.map(f => f.file));
  const deadBytes = [...deadFileSet].reduce((acc, file) => acc + (statCache.get(file) ?? 0), 0);

  // Compute graveyardScore: based on reachable bytes vs total source bytes
  let graveyardScore = 100;
  if (graph && reachable) {
    let totalBytes = 0;
    let reachableBytes = 0;
    for (const [filePath, node] of graph.nodes) {
      const bytes = statCache.get(filePath) ?? node.bytes;
      totalBytes += bytes;
      if (reachable.has(filePath)) reachableBytes += bytes;
    }
    if (totalBytes > 0) {
      graveyardScore = Math.round((reachableBytes / totalBytes) * 100);
      graveyardScore = Math.max(0, Math.min(100, graveyardScore));
    }
  }

  return {
    schemaVersion: SCHEMA_VERSION,
    root,
    generatedAt: new Date().toISOString(),
    status,
    stats: {
      filesScanned,
      sourceFiles,
      entryPoints,
    },
    findings,
    summary: {
      deadSymbols,
      deadBytes,
      graveyardScore,
    },
    warnings,
  };
}

/**
 * Scan a project and return a full dead-code report.
 * This is the ONLY public engine entry point.
 *
 * @param {string} root
 * @param {{
 *   maxFiles?: number,
 *   ignore?: string[],
 *   entry?: string[],
 *   includeTests?: boolean,
 *   allowHome?: boolean,
 * }} [options]
 * @returns {Promise<Report>}
 */
export async function scanProject(root, options = {}) {
  const absoluteRoot = path.resolve(root);

  // Refuse filesystem root and home directory unless allowHome is set
  if (!options.allowHome) {
    const homeDir = os.homedir();
    if (absoluteRoot === '/' || absoluteRoot === homeDir) {
      return emptyReport(absoluteRoot, {
        status: 'partial',
        warnings: [`Refusing to scan sensitive directory: ${absoluteRoot}. Pass allowHome option to override.`],
      });
    }
  }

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

  const warnings = [];
  const startTime = Date.now();
  const TIME_BUDGET_MS = 60_000;

  // 1. Discover
  const { files, filesScanned, truncated, warnings: discoverWarnings } = await listSourceFiles(absoluteRoot, {
    maxFiles: options.maxFiles,
    ignore: options.ignore,
  });
  warnings.push(...discoverWarnings);

  const status_initial = truncated ? 'partial' : 'complete';

  if (files.length === 0) {
    return buildReport({
      root: absoluteRoot,
      status: status_initial,
      filesScanned,
      sourceFiles: 0,
      entryPoints: [],
      findings: [],
      warnings,
      allFiles: [],
      graph: null,
      reachable: null,
      statCache: new Map(),
    });
  }

  // Stat cache (populated during parse)
  const statCache = new Map();

  // 2. Parse — import internal modules dynamically to keep index.mjs clean
  const { createProject, readSourceFiles } = await import('./parse.mjs');
  const { buildModuleGraph, discoverEntryPoints, findReachable } = await import('./graph.mjs');
  const { classifyFindings } = await import('./findings.mjs');
  const { enrichWithGit } = await import('./git.mjs');
  const { generateEpitaph } = await import('./epitaph.mjs');

  let project;
  try {
    const result = await createProject(absoluteRoot);
    project = result.project;
  } catch (err) {
    warnings.push(`badTsconfig: ${err.message}; using default compiler options`);
    const { Project, ts } = await import('ts-morph');
    project = new Project({
      skipAddingFilesFromTsConfig: true,
      compilerOptions: {
        allowJs: true,
        jsx: ts.JsxEmit.Preserve,
        module: ts.ModuleKind.ESNext,
        target: ts.ScriptTarget.ES2022,
        moduleResolution: ts.ModuleResolutionKind.Bundler,
        noEmit: true,
      },
    });
  }

  // Check time budget every 25 files
  let timeExceeded = false;
  const fileRecords = [];
  const BATCH = 200;

  for (let i = 0; i < files.length; i += BATCH) {
    if (Date.now() - startTime > TIME_BUDGET_MS) {
      warnings.push('timeBudget: scan time exceeded 60 s; results are partial');
      timeExceeded = true;
      break;
    }
    const batch = files.slice(i, i + BATCH);
    const records = await readSourceFiles(project, batch, absoluteRoot, warnings);
    fileRecords.push(...records);

    // Populate stat cache from records
    for (const record of records) {
      statCache.set(record.path, record.bytes);
    }

    // Yield to keep server responsive
    await new Promise(r => setImmediate(r));
  }

  const finalStatus = timeExceeded ? 'partial' : status_initial;

  // 3. Build module graph
  const graph = buildModuleGraph(absoluteRoot, fileRecords, warnings);

  // 4. Discover entry points
  let pkg = null;
  try {
    const pkgText = await readFile(path.join(absoluteRoot, 'package.json'), 'utf8');
    pkg = JSON.parse(pkgText);
  } catch {
    // no package.json
  }

  const fileSet = new Set(graph.nodes.keys());
  const entryPoints = await discoverEntryPoints(absoluteRoot, fileSet, {
    explicit: options.entry,
    includeTests: options.includeTests,
  }, warnings);

  // 5. Find reachable
  const reachable = findReachable(graph, entryPoints, { includeTests: options.includeTests });

  // 6. Classify findings
  const rawFindings = classifyFindings({
    graph,
    reachable,
    entryPoints,
    fileRecords,
    pkg,
    statCache,
    warnings,
  });

  // 7. Enrich with git
  const uniqueFiles = [...new Set(rawFindings.map(f => f.file))];
  const gitMap = await enrichWithGit(absoluteRoot, uniqueFiles, warnings);

  for (const finding of rawFindings) {
    finding.lastTouched = gitMap.get(finding.file) ?? null;
  }

  // 8. Generate epitaphs
  for (const finding of rawFindings) {
    const text = generateEpitaph(finding);
    finding.epitaph = { seed: finding.id, text };
  }

  // 9. Build report
  const report = buildReport({
    root: absoluteRoot,
    status: finalStatus,
    filesScanned,
    sourceFiles: files.length,
    entryPoints,
    findings: rawFindings,
    warnings,
    allFiles: files,
    graph,
    reachable,
    statCache,
  });

  return report;
}
