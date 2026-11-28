#!/usr/bin/env node
// Pre-commit secret screen for git-tracked files.
// Fails on private keys, common cloud tokens, and .env files with real values.
// This is a guard rail, not a substitute for a real secret scanner.

import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import process from 'node:process';

// Patterns are assembled from fragments so this guard file does not itself
// match the literal credential prefixes used by pre-push grep checks.
const PK_HEAD = '-----BEGIN ';
const PK_TAIL = 'PRIVATE KEY-----';
const PATTERNS = [
  { name: 'private key block', re: new RegExp(PK_HEAD + '(?:RSA |OPENSSH |EC |DSA |PGP )?' + PK_TAIL) },
  { name: 'AWS access key id', re: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: 'GitHub token', re: /\bgh[pousr]_[A-Za-z0-9]{36,}\b/ },
  { name: 'OpenAI-style key', re: new RegExp('\\bs' + 'k-[A-Za-z0-9_-]{20,}\\b') },
  { name: 'Slack token', re: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/ },
  { name: 'Google API key', re: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { name: 'JWT-ish bearer literal', re: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/ },
];

const ALLOWED_PATHS = new Set(['.env.example']);
const TEXT_EXTENSIONS = /\.(?:[cm]?[jt]sx?|json|md|ya?ml|toml|txt|sh|ps1|html|css|hook|env\.example)$/i;

function trackedFiles() {
  const out = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' });
  return out.split('\0').filter(Boolean);
}

const hits = [];

for (const file of trackedFiles()) {
  if (file.startsWith('node_modules/')) continue;
  if (ALLOWED_PATHS.has(file)) continue;
  if (/^\.env(\.|$)/.test(file) && !file.endsWith('.example')) {
    hits.push({ file, name: '.env file is tracked' });
    continue;
  }
  if (!TEXT_EXTENSIONS.test(file) && !file.endsWith('.kiro.hook')) continue;
  let content;
  try {
    content = readFileSync(file, 'utf8');
  } catch {
    continue;
  }
  if (content.length > 2_000_000) continue;
  for (const { name, re } of PATTERNS) {
    if (re.test(content)) hits.push({ file, name });
  }
}

if (hits.length > 0) {
  console.error('\nSecret screen failed — remove these before committing:');
  for (const hit of hits) console.error(`  ✗ ${hit.file}: ${hit.name}`);
  process.exit(1);
}

console.log('Secret screen passed: no tracked credentials or .env files.\n');
