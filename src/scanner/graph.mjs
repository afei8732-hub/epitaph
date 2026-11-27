// Epitaph — module graph construction and reachability analysis.
//
// DESIGN RULE: This module is READ-ONLY. No writeFile, unlink, rename, mkdir.

import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { SOURCE_EXTENSIONS, IGNORED_DIRECTORIES } from './index.mjs';

/**
 * @typedef {Object} ModuleGraph
 * @property {Map<string, {exports: string[], imports: Array<{specifier: string, names: string[], isNamespace: boolean, isDynamic: boolean, resolvedPath: string|null}>, bytes: number, hasParseError: boolean}>} nodes
 * @property {Array<{from: string, to: string, names: string[], isNamespace: boolean}>} edges
 * @property {Set<string>} external  bare specifiers that resolved to external packages
 * @property {string[]} unresolved  relative specifiers that couldn't be resolved
 */

/**
 * Build the module graph from parsed file records.
 *
 * @param {string} absoluteRoot
 * @param {import('./parse.mjs').FileRecord[]} fileRecords
 * @param {string[]} warnings  mutable array to push warnings into
 * @returns {ModuleGraph}
 */
export function buildModuleGraph(absoluteRoot, fileRecords, warnings) {
  const nodes = new Map();
  const edges = [];
  const external = new Set();
  const unresolved = new Set();

  // Build node map
  for (const record of fileRecords) {
    nodes.set(record.path, {
      exports: record.exports,
      imports: record.imports,
      bytes: record.bytes,
      hasParseError: record.hasParseError,
    });
  }

  const fileSet = new Set(nodes.keys());

  // Build edges
  for (const record of fileRecords) {
    for (const imp of record.imports) {
      const { specifier, names, isNamespace, resolvedPath } = imp;

      if (resolvedPath !== null) {
        // Already resolved by ts-morph
        const normalised = normalisePosix(resolvedPath);
        if (fileSet.has(normalised)) {
          edges.push({ from: record.path, to: normalised, names, isNamespace });
        } else {
          // Resolved outside the project (e.g. node_modules type declaration)
          if (!specifier.startsWith('.')) external.add(specifier);
        }
        continue;
      }

      // Bare specifier → external
      if (!specifier.startsWith('.') && !specifier.startsWith('/')) {
        external.add(specifier);
        continue;
      }

      // Relative specifier — try to resolve manually
      const resolved = resolveRelative(record.path, specifier, fileSet);
      if (resolved) {
        edges.push({ from: record.path, to: resolved, names, isNamespace });
      } else {
        if (!unresolved.has(specifier)) {
          warnings.push(`unresolvedImport: '${specifier}' in ${record.path}`);
          unresolved.add(specifier);
        }
      }
    }
  }

  // Deduplicate edges (keep first occurrence), sort by (from, to)
  const edgeKey = (e) => `${e.from}\0${e.to}`;
  const seen = new Set();
  const dedupedEdges = [];
  for (const edge of edges) {
    const key = edgeKey(edge);
    if (!seen.has(key)) {
      seen.add(key);
      dedupedEdges.push(edge);
    }
  }
  dedupedEdges.sort((a, b) => {
    const fc = a.from.localeCompare(b.from);
    return fc !== 0 ? fc : a.to.localeCompare(b.to);
  });

  return { nodes, edges: dedupedEdges, external, unresolved: [...unresolved] };
}

/**
 * Normalise a POSIX path (remove leading ./).
 * @param {string} p
 * @returns {string}
 */
function normalisePosix(p) {
  return p.startsWith('./') ? p.slice(2) : p;
}

/**
 * Try to resolve a relative specifier from a source file.
 * Handles: extensionless, .js→.ts, index.*, common aliases.
 *
 * @param {string} fromPosix  source file POSIX-relative path
 * @param {string} specifier  the import specifier (must start with . or /)
 * @param {Set<string>} fileSet  all known source file POSIX paths
 * @returns {string|null}
 */
function resolveRelative(fromPosix, specifier, fileSet) {
  const fromDir = fromPosix.includes('/') ? fromPosix.split('/').slice(0, -1).join('/') : '';
  const joined = fromDir ? `${fromDir}/${specifier}` : specifier;
  const normalised = normalisePosix(joined.replace(/\/\.\//g, '/').replace(/\/[^/]+\/\.\.\//g, '/'));

  // Candidates to try
  const candidates = [
    normalised,
    ...SOURCE_EXTENSIONS.map(ext => normalised + ext),
    // .js → .ts substitution
    ...(normalised.endsWith('.js') ? [normalised.slice(0, -3) + '.ts', normalised.slice(0, -3) + '.tsx'] : []),
    ...(normalised.endsWith('.mjs') ? [normalised.slice(0, -4) + '.mts'] : []),
    // index.*
    ...SOURCE_EXTENSIONS.map(ext => `${normalised}/index${ext}`),
  ];

  for (const candidate of candidates) {
    if (fileSet.has(candidate)) return candidate;
  }
  return null;
}

/**
 * Discover entry points for the project.
 * Precedence: explicit > package.json fields > conventional paths.
 *
 * @param {string} absoluteRoot
 * @param {Set<string>} fileSet  POSIX-relative paths
 * @param {{explicit?: string[], includeTests?: boolean}} options
 * @param {string[]} warnings
 * @returns {Promise<string[]>}  POSIX-relative paths
 */
export async function discoverEntryPoints(absoluteRoot, fileSet, options, warnings) {
  const explicit = (options.explicit ?? []).map(p => {
    // Normalise explicit path to POSIX relative
    const abs = path.resolve(absoluteRoot, p);
    return normalisePosix(path.relative(absoluteRoot, abs).split(path.sep).join('/'));
  });

  if (explicit.length > 0) {
    // Validate explicit entries exist
    const valid = [];
    for (const e of explicit) {
      if (fileSet.has(e)) {
        valid.push(e);
      } else {
        // Try with extensions
        const resolved = [...SOURCE_EXTENSIONS].map(ext => e + ext).find(c => fileSet.has(c));
        if (resolved) {
          valid.push(resolved);
        } else {
          warnings.push(`missingEntry: '${e}' not found in source files`);
        }
      }
    }
    return valid;
  }

  // Try package.json fields
  let pkg = null;
  try {
    const pkgText = await readFile(path.join(absoluteRoot, 'package.json'), 'utf8');
    pkg = JSON.parse(pkgText);
  } catch {
    // no package.json
  }

  if (pkg) {
    const candidates = new Set();

    // Collect entry points from package.json fields
    const addCandidate = (p) => {
      if (typeof p !== 'string') return;
      // Strip leading ./
      const normalised = normalisePosix(p.replace(/^\.\//, ''));
      candidates.add(normalised);
    };

    if (pkg.main) addCandidate(pkg.main);
    if (pkg.module) addCandidate(pkg.module);
    if (pkg.browser) {
      if (typeof pkg.browser === 'string') addCandidate(pkg.browser);
      else if (typeof pkg.browser === 'object') Object.values(pkg.browser).forEach(addCandidate);
    }
    if (pkg.types) addCandidate(pkg.types);
    if (pkg.exports) collectExportsField(pkg.exports, addCandidate);
    if (pkg.bin) {
      if (typeof pkg.bin === 'string') addCandidate(pkg.bin);
      else if (typeof pkg.bin === 'object') Object.values(pkg.bin).forEach(addCandidate);
    }

    const resolved = [];
    for (const candidate of candidates) {
      if (fileSet.has(candidate)) {
        resolved.push(candidate);
        continue;
      }
      // Try resolving (extensionless, .js→.ts, index)
      const r = resolveRelative('', './' + candidate, fileSet);
      if (r) {
        resolved.push(r);
      } else {
        warnings.push(`missingEntry: '${candidate}' (from package.json) not found`);
      }
    }

    if (resolved.length > 0) {
      return [...new Set(resolved)].sort();
    }
  }

  // Conventional fallback paths
  const conventions = [
    'src/index.ts', 'src/index.tsx', 'src/index.mts',
    'src/index.js', 'src/index.mjs',
    'src/main.ts', 'src/main.tsx', 'src/main.js',
    'index.ts', 'index.tsx', 'index.js', 'index.mjs',
    'server.ts', 'server.mts', 'server.mjs',
  ];
  for (const conv of conventions) {
    if (fileSet.has(conv)) return [conv];
  }

  // Check bin/*
  for (const f of fileSet) {
    if (f.startsWith('bin/')) return [f];
  }

  warnings.push('noEntryPoints: no entry point found; treating all files as roots');
  return [];
}

/**
 * Recursively collect entry values from the exports field.
 * @param {any} exports
 * @param {(p: string) => void} addCandidate
 */
function collectExportsField(exports, addCandidate) {
  if (typeof exports === 'string') {
    addCandidate(exports);
  } else if (Array.isArray(exports)) {
    exports.forEach(e => collectExportsField(e, addCandidate));
  } else if (typeof exports === 'object' && exports !== null) {
    for (const val of Object.values(exports)) {
      collectExportsField(val, addCandidate);
    }
  }
}

/**
 * Find all reachable files from given entry points using BFS.
 *
 * @param {ModuleGraph} graph
 * @param {string[]} entryPoints  POSIX-relative paths
 * @param {{includeTests?: boolean}} options
 * @returns {Set<string>}  reachable POSIX-relative paths
 */
export function findReachable(graph, entryPoints, options = {}) {
  const { nodes, edges } = graph;

  // Build adjacency list (outgoing edges per node)
  /** @type {Map<string, string[]>} */
  const adj = new Map();
  for (const [nodePath] of nodes) {
    adj.set(nodePath, []);
  }
  for (const edge of edges) {
    const targets = adj.get(edge.from) ?? [];
    targets.push(edge.to);
    adj.set(edge.from, targets);
  }

  // Sort adjacency lists for determinism
  for (const [, targets] of adj) {
    targets.sort();
  }

  const reachable = new Set();

  // If no entry points, all files are roots (no-entry mode)
  const roots = entryPoints.length > 0 ? entryPoints : [...nodes.keys()].sort();

  const queue = [...roots];

  while (queue.length > 0) {
    const file = queue.shift();
    if (reachable.has(file)) continue;
    reachable.add(file);

    const targets = adj.get(file) ?? [];
    for (const target of targets) {
      if (!reachable.has(target)) {
        queue.push(target);
      }
    }
  }

  return reachable;
}
