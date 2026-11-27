// Epitaph — burial plan generator.
//
// Reads the scanned project with ts-morph to locate declaration ranges, then
// emits a unified diff text. Never writes to disk.
//
// DESIGN RULE: This module is READ-ONLY. No writeFile, unlink, rename, mkdir.

import { readFile } from 'node:fs/promises';
import path from 'node:path';

/**
 * @typedef {import('../src/scanner/index.mjs').Finding} Finding
 */

/**
 * Build a unified diff (patch text) for the given findings.
 * Returns a plain string with the patch, or null if nothing to patch.
 *
 * @param {string} absoluteRoot
 * @param {Finding[]} findings
 * @param {{acknowledgeUncertain?: boolean}} options
 * @returns {Promise<{patch: string, files: string[], skipped: string[]}>}
 */
export async function buildPatch(absoluteRoot, findings, options = {}) {
  const { acknowledgeUncertain = false } = options;

  // Group findings by file
  /** @type {Map<string, Finding[]>} */
  const byFile = new Map();
  for (const finding of findings) {
    const existing = byFile.get(finding.file) ?? [];
    existing.push(finding);
    byFile.set(finding.file, existing);
  }

  const patchParts = [];
  const files = [];
  const skipped = [];

  const header = [
    '# Epitaph burial plan',
    `# Generated: ${new Date().toISOString()}`,
    `# Findings: ${findings.length}`,
    '# REVIEW BEFORE APPLYING. This patch does not apply itself.',
    '# Apply with: git apply --check <file>  then  git apply <file>',
    '',
  ].join('\n');

  for (const [relFile, fileFindings] of byFile) {
    const absPath = path.join(absoluteRoot, ...relFile.split('/'));

    // Orphan modules: whole-file deletion
    const orphans = fileFindings.filter(f => f.kind === 'orphan-module');
    if (orphans.length > 0) {
      try {
        const content = await readFile(absPath, 'utf8');
        const patch = buildFileDeletion(relFile, content);
        patchParts.push(patch);
        files.push(relFile);
      } catch (err) {
        skipped.push(`${relFile}: ${err.message}`);
      }
      continue;
    }

    // Unreferenced exports: use ts-morph to find declaration ranges
    const exportFindings = fileFindings.filter(f => f.kind === 'unreferenced-export');
    if (exportFindings.length === 0) continue;

    try {
      const { Project } = await import('ts-morph');
      const project = new Project({
        skipAddingFilesFromTsConfig: true,
        compilerOptions: {
          allowJs: true,
          noEmit: true,
        },
      });

      const sf = project.addSourceFileAtPath(absPath);
      const content = await readFile(absPath, 'utf8');
      const lines = content.split('\n');

      // Build removal ranges
      const removals = [];
      for (const finding of exportFindings) {
        const symbol = finding.symbol;
        if (!symbol) continue;

        const decls = sf.getExportedDeclarations().get(symbol);
        if (!decls || decls.length === 0) {
          skipped.push(`${relFile}:${symbol}: declaration not found`);
          continue;
        }

        for (const decl of decls) {
          // Get the parent node (the full declaration including modifiers)
          const parent = decl.getParent?.();
          const targetNode = parent ?? decl;

          const startLine = targetNode.getStartLineNumber();
          const endLine = targetNode.getEndLineNumber();
          removals.push({ startLine, endLine });
        }
      }

      if (removals.length === 0) continue;

      // Sort and merge overlapping ranges
      removals.sort((a, b) => a.startLine - b.startLine);
      const merged = [removals[0]];
      for (let i = 1; i < removals.length; i++) {
        const last = merged[merged.length - 1];
        if (removals[i].startLine <= last.endLine + 1) {
          last.endLine = Math.max(last.endLine, removals[i].endLine);
        } else {
          merged.push({ ...removals[i] });
        }
      }

      const patch = buildLineDeletion(relFile, lines, merged);
      if (patch) {
        patchParts.push(patch);
        files.push(relFile);
      }
    } catch (err) {
      skipped.push(`${relFile}: ${err.message}`);
    }
  }

  const patch = patchParts.length > 0 ? header + patchParts.join('\n') : header + '# No changes to apply.\n';

  return { patch, files: [...new Set(files)], skipped };
}

/**
 * Build a unified diff for a whole-file deletion.
 * @param {string} relFile
 * @param {string} content
 * @returns {string}
 */
function buildFileDeletion(relFile, content) {
  const lines = content.split('\n');
  const hunks = lines.map((line, i) => `-${line}`).join('\n');
  return [
    `diff --git a/${relFile} b/${relFile}`,
    `deleted file mode 100644`,
    `--- a/${relFile}`,
    `+++ /dev/null`,
    `@@ -1,${lines.length} +0,0 @@`,
    hunks,
    '',
  ].join('\n');
}

/**
 * Build a unified diff removing specific line ranges from a file.
 * @param {string} relFile
 * @param {string[]} lines
 * @param {{startLine: number, endLine: number}[]} removals  1-based line ranges
 * @returns {string}
 */
function buildLineDeletion(relFile, lines, removals) {
  if (removals.length === 0) return '';

  const hunks = [];
  const CONTEXT = 3;

  for (const { startLine, endLine } of removals) {
    const ctxStart = Math.max(1, startLine - CONTEXT);
    const ctxEnd = Math.min(lines.length, endLine + CONTEXT);
    const removedCount = endLine - startLine + 1;
    const contextBefore = startLine - ctxStart;
    const contextAfter = ctxEnd - endLine;

    const hunkLines = [];
    // Context before
    for (let i = ctxStart; i < startLine; i++) {
      hunkLines.push(` ${lines[i - 1]}`);
    }
    // Removed lines
    for (let i = startLine; i <= endLine; i++) {
      hunkLines.push(`-${lines[i - 1]}`);
    }
    // Context after
    for (let i = endLine + 1; i <= ctxEnd; i++) {
      hunkLines.push(` ${lines[i - 1]}`);
    }

    const oldStart = ctxStart;
    const oldCount = contextBefore + removedCount + contextAfter;
    const newStart = ctxStart;
    const newCount = contextBefore + contextAfter;

    hunks.push(`@@ -${oldStart},${oldCount} +${newStart},${newCount} @@\n${hunkLines.join('\n')}`);
  }

  return [
    `diff --git a/${relFile} b/${relFile}`,
    `--- a/${relFile}`,
    `+++ b/${relFile}`,
    hunks.join('\n'),
    '',
  ].join('\n');
}
