#!/usr/bin/env node
// Epitaph CLI — the same engine the UI uses, for people who live in a terminal.
//
// Usage:
//   epitaph scan [path] [--json <file>] [--max-files <n>] [--quiet]

import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { scanProject } from '../src/scanner/index.mjs';

const USAGE = `epitaph — a dead-code seance

Usage:
  epitaph scan [path] [--json <file>] [--max-files <n>] [--quiet]
  epitaph --help
  epitaph --version

Options:
  --json <file>    Write the full JSON report to <file>
  --max-files <n>  Stop after n files (default 20000)
  --quiet          Only print the summary line
`;

function parseArgs(argv) {
  const args = { command: null, target: '.', json: null, maxFiles: undefined, quiet: false };
  const rest = [...argv];
  while (rest.length > 0) {
    const arg = rest.shift();
    if (arg === '--help' || arg === '-h') return { help: true };
    if (arg === '--version' || arg === '-v') return { version: true };
    if (arg === '--json') {
      args.json = rest.shift() ?? null;
      if (!args.json) throw new Error('--json requires a file path');
      continue;
    }
    if (arg === '--max-files') {
      const value = Number(rest.shift());
      if (!Number.isInteger(value) || value <= 0) throw new Error('--max-files requires a positive integer');
      args.maxFiles = value;
      continue;
    }
    if (arg === '--quiet') {
      args.quiet = true;
      continue;
    }
    if (arg.startsWith('-')) throw new Error(`Unknown option: ${arg}`);
    if (args.command === null) args.command = arg;
    else args.target = arg;
  }
  return args;
}

async function main() {
  let args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(`epitaph: ${error.message}\n`);
    console.error(USAGE);
    process.exitCode = 2;
    return;
  }
  if (args.help) {
    console.log(USAGE);
    return;
  }
  if (args.version) {
    console.log('epitaph 0.1.0');
    return;
  }
  if (args.command !== 'scan') {
    console.error(args.command ? `Unknown command: ${args.command}\n` : USAGE);
    process.exitCode = args.command ? 2 : 1;
    return;
  }

  const report = await scanProject(path.resolve(args.target), { maxFiles: args.maxFiles });
  if (args.json) {
    await writeFile(path.resolve(args.json), JSON.stringify(report, null, 2) + '\n', 'utf8');
  }

  const { summary, stats, warnings } = report;
  if (!args.quiet) {
    console.log(`\n  ${path.basename(report.root)}/`);
    console.log(`  ${stats.sourceFiles} source files · ${summary.deadSymbols} dead symbols · score ${summary.graveyardScore}/100`);
    if (report.status !== 'complete') {
      console.log(`  engine status: ${report.status} (see .kiro/specs/graveyard-engine/tasks.md)`);
    }
  }
  for (const warning of warnings) console.error(`  ! ${warning}`);
  console.log(`  report: ${report.status}\n`);
}

await main();
