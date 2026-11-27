// Tests for the HTTP server: health, report, scan, confinement.

import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { createServer } from '../src/server.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function startServer() {
  return new Promise((resolve) => {
    const server = createServer();
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, port });
    });
  });
}

async function stopServer(server) {
  return new Promise(resolve => server.close(resolve));
}

async function json(port, path_, opts = {}) {
  const url = `http://127.0.0.1:${port}${path_}`;
  const res = await fetch(url, opts);
  const body = await res.json();
  return { status: res.status, body };
}

test('/api/health returns ok', async () => {
  const { server, port } = await startServer();
  try {
    const { status, body } = await json(port, '/api/health');
    assert.equal(status, 200);
    assert.ok(body.ok === true);
    assert.ok(typeof body.app === 'string');
    assert.ok(typeof body.schemaVersion === 'string');
  } finally {
    await stopServer(server);
  }
});

test('/api/report GET returns a valid report', async () => {
  const { server, port } = await startServer();
  try {
    const { status, body } = await json(port, '/api/report');
    assert.equal(status, 200);
    assert.ok(typeof body.schemaVersion === 'string', 'missing schemaVersion');
    assert.ok(Array.isArray(body.findings), 'missing findings');
  } finally {
    await stopServer(server);
  }
});

test('/api/scan POST with valid fixture root', async () => {
  const { server, port } = await startServer();
  try {
    const { status, body } = await json(port, '/api/scan', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ root: 'fixtures/haunted-sample' }),
    });
    assert.equal(status, 200, `expected 200, got ${status}: ${JSON.stringify(body)}`);
    assert.ok(Array.isArray(body.findings));
    assert.ok(['complete', 'partial', 'scaffold'].includes(body.status));
  } finally {
    await stopServer(server);
  }
});

test('/api/scan POST rejects out-of-root path', async () => {
  const { server, port } = await startServer();
  try {
    const { status, body } = await json(port, '/api/scan', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ root: '/etc' }),
    });
    assert.equal(status, 400, `expected 400, got ${status}: ${JSON.stringify(body)}`);
    assert.ok(typeof body.error === 'string');
  } finally {
    await stopServer(server);
  }
});

test('/api/scan POST with wrong content-type returns 415', async () => {
  const { server, port } = await startServer();
  try {
    const { status } = await json(port, '/api/scan', {
      method: 'POST',
      headers: { 'content-type': 'text/plain' },
      body: 'root=.',
    });
    assert.equal(status, 415);
  } finally {
    await stopServer(server);
  }
});

test('static file serving: GET / returns HTML', async () => {
  const { server, port } = await startServer();
  try {
    const res = await fetch(`http://127.0.0.1:${port}/`);
    assert.equal(res.status, 200);
    const ct = res.headers.get('content-type') ?? '';
    assert.ok(ct.includes('text/html'), `expected HTML, got ${ct}`);
  } finally {
    await stopServer(server);
  }
});

test('path traversal is blocked', async () => {
  const { server, port } = await startServer();
  try {
    const res = await fetch(`http://127.0.0.1:${port}/../package.json`);
    // Should return 404 or 403, not 200 with package.json contents
    assert.ok(res.status === 404 || res.status === 403, `expected 403/404, got ${res.status}`);
  } finally {
    await stopServer(server);
  }
});
