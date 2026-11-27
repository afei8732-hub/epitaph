// Epitaph local server.
//
// Binds to 127.0.0.1 only: the app never exposes a public port. It serves the
// static atlas from public/ and a tiny JSON API in front of the scanner.
//
// Security posture:
//   - read-only scanner (never writes into the scanned project)
//   - POST /api/scan is same-origin checked and restricted to EPITAPH_SCAN_ROOT
//   - request bodies are capped at 8 KiB
//   - no telemetry, no external network calls, no CDN assets

import http from 'node:http';
import path from 'node:path';
import process from 'node:process';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { isValidReport, scanProject } from './scanner/index.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const PUBLIC_DIR = path.resolve(HERE, '..', 'public');
export const SCAN_ROOT = path.resolve(process.env.EPITAPH_SCAN_ROOT ?? process.cwd());
const HOST = process.env.EPITAPH_HOST ?? '127.0.0.1';
const PORT = Number(process.env.EPITAPH_PORT ?? 4318);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

/** Last successful report, kept in memory only. */
let latestReport = null;

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(body),
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  });
  res.end(body);
}

function isSameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true; // curl / CLI use
  try {
    const { hostname } = new URL(origin);
    return hostname === '127.0.0.1' || hostname === 'localhost' || hostname === '[::1]';
  } catch {
    return false;
  }
}

async function readJsonBody(req, limit = 8 * 1024) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new Error('Request body too large');
    chunks.push(chunk);
  }
  if (size === 0) return {};
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

async function serveStatic(req, res, pathname) {
  const relative = pathname === '/' ? 'index.html' : decodeURIComponent(pathname).replace(/^\/+/, '');
  const target = path.resolve(PUBLIC_DIR, relative);
  if (target !== PUBLIC_DIR && !target.startsWith(PUBLIC_DIR + path.sep)) {
    sendJson(res, 403, { error: 'Forbidden' });
    return;
  }
  try {
    const file = await readFile(target);
    const type = MIME[path.extname(target).toLowerCase()] ?? 'application/octet-stream';
    res.writeHead(200, {
      'content-type': type,
      'content-length': file.length,
      'cache-control': 'no-cache',
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'no-referrer',
    });
    if (req.method === 'HEAD') res.end();
    else res.end(file);
  } catch {
    if (path.extname(target) === '') {
      // SPA-ish fallback for unknown extensionless routes.
      try {
        const index = await readFile(path.join(PUBLIC_DIR, 'index.html'));
        res.writeHead(200, { 'content-type': MIME['.html'], 'content-length': index.length });
        res.end(index);
        return;
      } catch {
        /* fall through */
      }
    }
    sendJson(res, 404, { error: 'Not found' });
  }
}

export function createServer() {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', `http://${req.headers.host ?? '127.0.0.1'}`);
    const pathname = url.pathname;

    if (pathname === '/api/health') {
      sendJson(res, 200, {
        ok: true,
        app: 'epitaph',
        version: '0.1.0',
        schemaVersion: '1.0.0',
        engine: latestReport?.status ?? 'idle',
        scanRoot: SCAN_ROOT,
      });
      return;
    }

    if (pathname === '/api/report' && req.method === 'GET') {
      if (latestReport) sendJson(res, 200, latestReport);
      else sendJson(res, 200, await scanProject(SCAN_ROOT));
      return;
    }

    if (pathname === '/api/scan' && req.method === 'POST') {
      if (!isSameOrigin(req)) {
        sendJson(res, 403, { error: 'Cross-origin scan requests are not allowed' });
        return;
      }
      if (!String(req.headers['content-type'] ?? '').includes('application/json')) {
        sendJson(res, 415, { error: 'Expected application/json' });
        return;
      }
      try {
        const body = await readJsonBody(req);
        const requested = path.resolve(SCAN_ROOT, String(body.root ?? '.'));
        if (requested !== SCAN_ROOT && !requested.startsWith(SCAN_ROOT + path.sep)) {
          sendJson(res, 400, { error: 'Scan root must be inside EPITAPH_SCAN_ROOT' });
          return;
        }

        // Validate options
        const maxFiles = body.maxFiles !== undefined ? Number(body.maxFiles) : undefined;
        if (maxFiles !== undefined && (!Number.isInteger(maxFiles) || maxFiles <= 0)) {
          sendJson(res, 400, { error: 'maxFiles must be a positive integer' });
          return;
        }

        const ignore = Array.isArray(body.ignore) ? body.ignore.map(String) : undefined;
        const entry = Array.isArray(body.entry) ? body.entry.map(String) : undefined;
        const includeTests = body.includeTests === true;

        const report = await scanProject(requested, {
          maxFiles: maxFiles || undefined,
          ignore,
          entry,
          includeTests,
        });
        if (!isValidReport(report)) {
          sendJson(res, 500, { error: 'Scanner produced an invalid report' });
          return;
        }
        latestReport = report;
        sendJson(res, 200, report);
      } catch (error) {
        sendJson(res, 400, { error: error.message });
      }
      return;
    }

    if (pathname === '/api/burial' && req.method === 'POST') {
      if (!isSameOrigin(req)) {
        sendJson(res, 403, { error: 'Cross-origin requests are not allowed' });
        return;
      }
      if (!String(req.headers['content-type'] ?? '').includes('application/json')) {
        sendJson(res, 415, { error: 'Expected application/json' });
        return;
      }
      try {
        const body = await readJsonBody(req, 16 * 1024);
        const ids = body.ids;
        if (!Array.isArray(ids)) {
          sendJson(res, 400, { error: 'ids must be an array' });
          return;
        }
        if (ids.length > 200) {
          sendJson(res, 400, { error: 'Maximum 200 ids per request' });
          return;
        }

        // Resolve ids against latest report only
        if (!latestReport) {
          sendJson(res, 400, { error: 'No scan report available; run a scan first' });
          return;
        }

        const findingMap = new Map(latestReport.findings.map(f => [f.id, f]));
        const resolved = [];
        const unknown = [];

        for (const id of ids) {
          const finding = findingMap.get(String(id));
          if (!finding) {
            unknown.push(id);
          } else {
            resolved.push(finding);
          }
        }

        if (unknown.length > 0) {
          sendJson(res, 400, { error: `Unknown finding ids: ${unknown.join(', ')}` });
          return;
        }

        // Check medium-confidence acknowledgement
        const hasUncertain = resolved.some(f => f.confidence === 'medium');
        if (hasUncertain && !body.acknowledgeUncertain) {
          sendJson(res, 400, { error: 'Some selected findings are medium confidence. Set acknowledgeUncertain: true to proceed.' });
          return;
        }

        const { buildPatch } = await import('./burial.mjs');
        const { patch, files, skipped } = await buildPatch(latestReport.root, resolved, {
          acknowledgeUncertain: body.acknowledgeUncertain === true,
        });

        sendJson(res, 200, { patch, files, skipped });
      } catch (error) {
        sendJson(res, 400, { error: error.message });
      }
      return;
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      sendJson(res, 405, { error: 'Method not allowed' });
      return;
    }
    await serveStatic(req, res, pathname);
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = createServer();
  server.listen(PORT, HOST, () => {
    console.log(`Epitaph is listening at http://${HOST}:${PORT}  (local only)`);
    console.log(`Scan root: ${SCAN_ROOT}`);
  });
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => {
      server.close(() => process.exit(0));
    });
  }
}
