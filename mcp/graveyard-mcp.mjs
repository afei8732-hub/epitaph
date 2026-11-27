#!/usr/bin/env node
// Epitaph MCP server (stdio, no network, no extra dependencies).
//
// Why this exists: while Kiro builds Epitaph, the agent needs three things that
// are awkward to get right by reading the repo:
//   1. the *current* scan output for the fixture (so UI work targets real data),
//   2. the canonical epitaph style rules (so generated copy stays in voice),
//   3. the fixture's expected findings (so the engine can be verified against a
//      known body count instead of vibes).
// MCP exposes them as tools, so any Kiro agent can call them mid-task.
//
// Kiro config: .kiro/settings/mcp.json  →  npm run mcp

import { readFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { createInterface } from 'node:readline';
import { scanProject } from '../src/scanner/index.mjs';

const SERVER_INFO = { name: 'epitaph-graveyard', version: '0.1.0' };
const PROTOCOL_VERSION = '2024-11-05';
const ROOT = process.cwd();

const TOOLS = [
  {
    name: 'epitaph_scan',
    description:
      'Run the Epitaph scanner against a folder inside the workspace and return a compact report (status, stats, findings with id/kind/file/symbol/confidence). Read-only.',
    inputSchema: {
      type: 'object',
      properties: {
        root: {
          type: 'string',
          description: 'Path relative to the workspace root. Defaults to fixtures/haunted-sample.',
        },
        maxFiles: { type: 'number', description: 'Optional scan cap (default 20000).' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'epitaph_fixture_expected',
    description:
      'Return fixtures/haunted-sample/EXPECTED.json: the ground-truth dead symbols the engine must find. Use it to verify scanner changes.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'epitaph_style_guide',
    description:
      'Return the canonical epitaph writing rules (tone, length, banned phrases, accessibility constraints) used by the deterministic epitaph generator.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
];

function ok(id, result) {
  return { jsonrpc: '2.0', id, result };
}

function fail(id, code, message) {
  return { jsonrpc: '2.0', id, error: { code, message } };
}

function textResult(payload) {
  return {
    content: [
      {
        type: 'text',
        text: typeof payload === 'string' ? payload : JSON.stringify(payload, null, 2),
      },
    ],
  };
}

function resolveInsideRoot(input) {
  const requested = path.resolve(ROOT, input ?? 'fixtures/haunted-sample');
  if (requested !== ROOT && !requested.startsWith(ROOT + path.sep)) {
    throw new Error('Path must stay inside the workspace root');
  }
  return requested;
}

async function callTool(name, args) {
  switch (name) {
    case 'epitaph_scan': {
      const root = resolveInsideRoot(args?.root);
      const report = await scanProject(root, { maxFiles: Number(args?.maxFiles) || undefined });
      return textResult({
        schemaVersion: report.schemaVersion,
        root: path.relative(ROOT, report.root) || '.',
        status: report.status,
        stats: report.stats,
        summary: report.summary,
        warnings: report.warnings,
        findings: report.findings.map((finding) => ({
          id: finding.id,
          kind: finding.kind,
          file: finding.file,
          symbol: finding.symbol,
          line: finding.line,
          confidence: finding.confidence,
          epitaph: finding.epitaph.text,
        })),
      });
    }
    case 'epitaph_fixture_expected': {
      const raw = await readFile(path.join(ROOT, 'fixtures', 'haunted-sample', 'EXPECTED.json'), 'utf8');
      return textResult(JSON.parse(raw));
    }
    case 'epitaph_style_guide': {
      const raw = await readFile(path.join(ROOT, 'docs', 'EPITAPH_STYLE.md'), 'utf8');
      return textResult(raw);
    }
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

async function handle(message) {
  const { id, method, params } = message;
  if (method === 'initialize') {
    return ok(id, {
      protocolVersion: PROTOCOL_VERSION,
      capabilities: { tools: { listChanged: false } },
      serverInfo: SERVER_INFO,
      instructions:
        'Epitaph tools are read-only. epitaph_scan returns the current report, epitaph_fixture_expected the ground truth, epitaph_style_guide the copy rules.',
    });
  }
  if (method === 'notifications/initialized' || method === 'notifications/cancelled') return null;
  if (method === 'ping') return ok(id, {});
  if (method === 'tools/list') return ok(id, { tools: TOOLS });
  if (method === 'tools/call') {
    const name = params?.name;
    if (!TOOLS.some((tool) => tool.name === name)) return fail(id, -32602, `Unknown tool: ${name}`);
    try {
      return ok(id, await callTool(name, params?.arguments ?? {}));
    } catch (error) {
      return ok(id, { content: [{ type: 'text', text: error.message }], isError: true });
    }
  }
  return fail(id, -32601, `Method not found: ${method}`);
}

const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });

// Serialise handling so responses keep request order, and keep the process
// alive until the queue drains (readline 'close' can fire before async work).
let queue = Promise.resolve();

rl.on('line', (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  queue = queue.then(async () => {
    let message;
    try {
      message = JSON.parse(trimmed);
    } catch {
      process.stdout.write(JSON.stringify(fail(null, -32700, 'Parse error')) + '\n');
      return;
    }
    const response = await handle(message);
    if (response) process.stdout.write(JSON.stringify(response) + '\n');
  });
});

rl.on('close', () => {
  queue.finally(() => process.exit(0));
});
process.stderr.write(`[epitaph-graveyard] MCP ready (stdio) root=${ROOT}\n`);
