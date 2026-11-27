#!/usr/bin/env node
// Kiroween compliance guard.
//
// Kiroween 2026 rules: the repo MUST contain /.kiro at the root (specs, hooks,
// steering) and it MUST NOT be gitignored. This script fails loudly if someone
// adds it to .gitignore, deletes a required folder, or leaves a spec without
// the three files Kiro needs.

import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const ROOT = process.cwd();
const failures = [];
const notes = [];

function exists(relative) {
  return existsSync(path.join(ROOT, relative));
}

function isTracked(relative) {
  try {
    execFileSync('git', ['ls-files', '--error-unmatch', relative], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

function isIgnored(relative) {
  try {
    execFileSync('git', ['check-ignore', '-q', relative], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

if (!exists('.kiro')) {
  failures.push('.kiro/ is missing from the repo root (required by the rules).');
} else {
  if (isIgnored('.kiro') || isIgnored('.kiro/steering/product.md')) {
    failures.push('.kiro/ is gitignored. Remove it from .gitignore — this can disqualify the entry.');
  }
  for (const dir of ['steering', 'specs', 'hooks']) {
    if (!exists(path.join('.kiro', dir))) failures.push(`.kiro/${dir}/ is missing.`);
  }
  const steeringDir = path.join(ROOT, '.kiro', 'steering');
  if (exists('.kiro/steering') && statSync(steeringDir).isDirectory()) {
    const steering = readdirSync(steeringDir).filter((f) => f.endsWith('.md'));
    if (steering.length < 2) notes.push('Only one steering doc found; product/tech/structure is the plan.');
  }
  const specsDir = path.join(ROOT, '.kiro', 'specs');
  if (exists('.kiro/specs')) {
    for (const entry of readdirSync(specsDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      for (const file of ['requirements.md', 'design.md', 'tasks.md']) {
        if (!exists(path.join('.kiro/specs', entry.name, file))) {
          failures.push(`.kiro/specs/${entry.name}/${file} is missing.`);
        }
      }
    }
  }
  if (exists('.kiro/hooks')) {
    const hooks = readdirSync(path.join(ROOT, '.kiro', 'hooks')).filter((f) => f.endsWith('.kiro.hook'));
    if (hooks.length === 0) failures.push('.kiro/hooks contains no *.kiro.hook files.');
    else notes.push(`${hooks.length} Kiro hook(s) wired.`);
  }
  if (!isTracked('.kiro')) {
    failures.push('.kiro/ is not tracked by git yet. Run: git add .kiro');
  }
}

if (exists('scripts/check-kiro-tracking.mjs') && !exists('.kiro/settings/mcp.json')) {
  notes.push('No .kiro/settings/mcp.json — MCP is optional, but this project uses it.');
}

for (const note of notes) console.log(`  · ${note}`);

if (failures.length > 0) {
  console.error('\nKiro visibility check failed:');
  for (const failure of failures) console.error(`  ✗ ${failure}`);
  process.exit(1);
}

console.log('Kiro visibility check passed: .kiro/ is present, tracked, and not ignored.\n');
