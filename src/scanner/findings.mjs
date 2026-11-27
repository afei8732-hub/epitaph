// Epitaph — finding classification, confidence scoring, and ID generation.
//
// DESIGN RULE: This module is READ-ONLY. No writeFile, unlink, rename, mkdir.

import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

// Framework lifecycle names that may be called by tooling rather than imports
const FRAMEWORK_LIFECYCLE_RE = /^(default|loader|action|meta|Component|use[A-Z]|on[A-Z]|_)/;

// Dependency exemptions — these are tooling-only, never imported at runtime
const DEP_EXEMPTIONS = new Set([
  'typescript', 'tsx', 'vitest', 'jest', '@types',
  'eslint', 'prettier', 'ts-node', '@jest', '@typescript-eslint',
  'fast-check',
]);

/**
 * @typedef {import('./index.mjs').Finding} Finding
 */

/**
 * Generate a stable 12-hex-char ID for a finding.
 * id = first12Hex(sha256(kind + '\0' + file + '\0' + (symbol ?? '')))
 *
 * @param {string} kind
 * @param {string} file
 * @param {string|null} symbol
 * @returns {string}
 */
export function makeFindingId(kind, file, symbol) {
  const input = `${kind}\0${file}\0${symbol ?? ''}`;
  return createHash('sha256').update(input, 'utf8').digest('hex').slice(0, 12);
}

/**
 * Classify findings from the module graph + reachability data.
 *
 * @param {{
 *   graph: import('./graph.mjs').ModuleGraph,
 *   reachable: Set<string>,
 *   entryPoints: string[],
 *   fileRecords: import('./parse.mjs').FileRecord[],
 *   pkg: any,
 *   statCache: Map<string, number>,
 *   warnings: string[],
 * }} opts
 * @returns {Finding[]}
 */
export function classifyFindings({ graph, reachable, entryPoints, fileRecords, pkg, statCache, warnings }) {
  const findings = [];
  const entrySet = new Set(entryPoints);

  // Build a map: file → {exports, imports}
  const recordMap = new Map();
  for (const record of fileRecords) {
    recordMap.set(record.path, record);
  }

  // Build importedNames: for each file, what names does each reachable importer import?
  // importedByFile: file → Set<string>  (names imported from that file, by reachable importers)
  /** @type {Map<string, {names: Set<string>, hasNamespace: boolean, hasExportStar: boolean}>} */
  const importedByFile = new Map();
  for (const [filePath] of graph.nodes) {
    importedByFile.set(filePath, { names: new Set(), hasNamespace: false, hasExportStar: false });
  }

  for (const edge of graph.edges) {
    // Only count edges FROM reachable files
    if (!reachable.has(edge.from)) continue;

    const info = importedByFile.get(edge.to);
    if (!info) continue;

    if (edge.isNamespace) {
      info.hasNamespace = true;
      info.names.add('*');
    }
    for (const name of edge.names) {
      if (name === '*') {
        info.hasNamespace = true;
      } else {
        info.names.add(name);
      }
    }
  }

  // Also track export-star re-exports: if file A does `export * from './B'`,
  // then all of B's exports are "opaquely" covered
  for (const record of fileRecords) {
    if (!reachable.has(record.path)) continue;
    for (const imp of record.imports) {
      // export * from '...' — imp.names includes '*' and imp.isNamespace
      if (imp.isNamespace && imp.resolvedPath) {
        const info = importedByFile.get(normalisePosix(imp.resolvedPath));
        if (info) {
          info.hasExportStar = true;
        }
      }
    }
  }

  // Classify unreferenced exports (only from reachable files)
  for (const [filePath, node] of graph.nodes) {
    if (entrySet.has(filePath)) continue; // entry points are always "used"
    if (!reachable.has(filePath)) {
      // Orphan module — handled below
      continue;
    }

    const imported = importedByFile.get(filePath) ?? { names: new Set(), hasNamespace: false, hasExportStar: false };
    const record = recordMap.get(filePath);

    for (const exportName of node.exports) {
      if (exportName === '*') continue; // namespace re-export, not a named symbol

      // Check if this export is imported by any reachable module
      const isImported = imported.names.has(exportName) ||
        imported.names.has('default') && exportName === 'default' ||
        imported.hasNamespace ||
        imported.hasExportStar;

      if (isImported) continue;

      // Not imported — classify
      let confidence = 'high';
      let cause = 'Exported from a reachable file, but no reachable module imports it.';

      if (imported.hasExportStar) {
        confidence = 'medium';
        cause = 'Only reachable through a namespace or export-star import, so usage cannot be proven.';
      } else if (FRAMEWORK_LIFECYCLE_RE.test(exportName)) {
        confidence = 'medium';
        cause = 'Name matches a framework lifecycle convention; it may be called by tooling, not imports.';
      }

      const line = getExportLine(record, exportName);
      findings.push({
        id: makeFindingId('unreferenced-export', filePath, exportName),
        kind: 'unreferenced-export',
        file: filePath,
        symbol: exportName,
        line,
        bytes: statCache.get(filePath) ?? node.bytes,
        confidence,
        cause,
        lastTouched: null, // filled in by git enrichment
        epitaph: { seed: makeFindingId('unreferenced-export', filePath, exportName), text: '' }, // filled by epitaph generator
      });
    }
  }

  // Classify orphan modules (unreachable files)
  for (const [filePath, node] of graph.nodes) {
    if (reachable.has(filePath)) continue;
    if (entrySet.has(filePath)) continue;

    const entryList = entryPoints.length > 0
      ? entryPoints.slice(0, 3).join(', ')
      : 'any entry point';

    findings.push({
      id: makeFindingId('orphan-module', filePath, null),
      kind: 'orphan-module',
      file: filePath,
      symbol: null,
      line: null,
      bytes: statCache.get(filePath) ?? node.bytes,
      confidence: 'high',
      cause: `This module is not reachable from any entry point (${entryList}).`,
      lastTouched: null,
      epitaph: { seed: makeFindingId('orphan-module', filePath, null), text: '' },
    });
  }

  // Classify unused dependencies
  if (pkg && typeof pkg.dependencies === 'object') {
    // Collect all bare specifiers imported across all source files
    const importedSpecifiers = new Set();
    for (const [, node] of graph.nodes) {
      // We need file records for this
    }
    // Use fileRecords to get all import specifiers
    for (const record of fileRecords) {
      for (const imp of record.imports) {
        if (!imp.specifier.startsWith('.') && !imp.specifier.startsWith('/')) {
          // Bare specifier — get the package name
          const pkgName = getPackageName(imp.specifier);
          importedSpecifiers.add(pkgName);
        }
      }
    }

    for (const depName of Object.keys(pkg.dependencies ?? {})) {
      if (isExemptDependency(depName)) continue;
      if (!importedSpecifiers.has(depName)) {
        findings.push({
          id: makeFindingId('unused-dependency', depName, null),
          kind: 'unused-dependency',
          file: 'package.json',
          symbol: depName,
          line: null,
          bytes: 0,
          confidence: 'medium',
          cause: 'Listed in package.json dependencies, but no source file imports it.',
          lastTouched: null,
          epitaph: { seed: makeFindingId('unused-dependency', depName, null), text: '' },
        });
      }
    }
  }

  // Deduplicate by (kind, file, symbol)
  const seen = new Set();
  const deduped = [];
  for (const finding of findings) {
    const key = `${finding.kind}\0${finding.file}\0${finding.symbol ?? ''}`;
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push(finding);
    }
  }

  // Sort by (kind, file, line ?? 0, symbol ?? '')
  deduped.sort((a, b) => {
    const kc = a.kind.localeCompare(b.kind);
    if (kc !== 0) return kc;
    const fc = a.file.localeCompare(b.file);
    if (fc !== 0) return fc;
    const lc = (a.line ?? 0) - (b.line ?? 0);
    if (lc !== 0) return lc;
    return (a.symbol ?? '').localeCompare(b.symbol ?? '');
  });

  return deduped;
}

/**
 * Get the 1-based line number of an export declaration.
 * Returns null if not found.
 *
 * @param {import('./parse.mjs').FileRecord|undefined} record
 * @param {string} exportName
 * @returns {number|null}
 */
function getExportLine(record, exportName) {
  // We don't store line info in FileRecord currently.
  // Line info will be populated by the full parse in the orchestrator.
  return null;
}

/**
 * Extract the package name from a specifier (handles scoped packages).
 * @param {string} specifier
 * @returns {string}
 */
function getPackageName(specifier) {
  if (specifier.startsWith('@')) {
    const parts = specifier.split('/');
    return parts.slice(0, 2).join('/');
  }
  return specifier.split('/')[0];
}

/**
 * Check if a dependency name is exempt from unused-dependency reporting.
 * @param {string} name
 * @returns {boolean}
 */
function isExemptDependency(name) {
  for (const exempt of DEP_EXEMPTIONS) {
    if (name === exempt || name.startsWith(exempt + '/') || name.startsWith(exempt + '-')) {
      return true;
    }
  }
  return false;
}

/**
 * Normalise a POSIX path.
 * @param {string} p
 * @returns {string}
 */
function normalisePosix(p) {
  return p.startsWith('./') ? p.slice(2) : p;
}
