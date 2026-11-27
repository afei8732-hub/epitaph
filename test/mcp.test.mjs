// The MCP server is part of the Kiro workflow, so it gets a contract test.
// Kiro calls these tools mid-task; a broken server would silently degrade the build.

import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Send newline-delimited JSON-RPC to the server and resolve with parsed responses. */
function runRpc(messages, timeoutMs = 8000) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(ROOT, 'mcp', 'graveyard-mcp.mjs')], {
      cwd: ROOT,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    let out = '';
    let err = '';
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`MCP server timed out. stderr: ${err}`));
    }, timeoutMs);
    child.stdout.on('data', (chunk) => {
      out += chunk;
    });
    child.stderr.on('data', (chunk) => {
      err += chunk;
    });
    child.on('error', reject);
    child.on('close', () => {
      clearTimeout(timer);
      const responses = out
        .split('\n')
        .filter((line) => line.trim())
        .map((line) => JSON.parse(line));
      resolve({ responses, stderr: err });
    });
    for (const message of messages) child.stdin.write(JSON.stringify(message) + '\n');
    child.stdin.end();
  });
}

test('MCP handshake, tool list, and fixture tool work', async () => {
  const { responses, stderr } = await runRpc([
    { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05' } },
    { jsonrpc: '2.0', method: 'notifications/initialized' },
    { jsonrpc: '2.0', id: 2, method: 'tools/list' },
    { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'epitaph_fixture_expected', arguments: {} } },
  ]);

  assert.match(stderr, /MCP ready/);
  const byId = new Map(responses.map((response) => [response.id, response]));

  assert.equal(byId.get(1).result.serverInfo.name, 'epitaph-graveyard');
  const toolNames = byId.get(2).result.tools.map((tool) => tool.name);
  assert.deepEqual(toolNames, ['epitaph_scan', 'epitaph_fixture_expected', 'epitaph_style_guide']);

  const payload = JSON.parse(byId.get(3).result.content[0].text);
  assert.equal(payload.findings.length, 4);
  assert.ok(payload.findings.some((finding) => finding.symbol === 'unusedChant'));
});

test('MCP rejects unknown tools without crashing', async () => {
  const { responses } = await runRpc([
    { jsonrpc: '2.0', id: 1, method: 'initialize', params: {} },
    { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'nope', arguments: {} } },
  ]);
  const byId = new Map(responses.map((response) => [response.id, response]));
  assert.equal(byId.get(2).error.code, -32602);
});
