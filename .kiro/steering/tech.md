---
inclusion: always
---

# Tech steering — Epitaph

## Non-negotiables

1. **Local only.** Server binds `127.0.0.1` (default port `4318`). No public ports, no tunnels,
   no outbound requests from app code or tests.
2. **No build step for the front end.** Plain ES modules + CSS served straight from `public/`.
   The app must run with `node src/server.mjs` and nothing else.
3. **Read-only analysis.** `src/scanner/**` may open files with `fs.readFile`/`readdir` only.
   A lint-level rule: no `writeFile`, `rm`, `rename`, `unlink`, `mkdir` under `src/scanner/`.
4. **No secrets.** Never add `.env` values, tokens, or credentials. `npm run check:secrets`
   must pass; it runs on every newly created key-like file via a Kiro hook.
5. **Node 20.11+** (dev machine uses Node 22/26). ESM only (`.mjs`, `"type": "module"`).

## Stack and why

| Choice | Reason |
|---|---|
| Node `http` (stdlib) | Zero server framework; 200 lines we fully understand; easy for judges to audit. |
| `ts-morph` (^24) | Real TypeScript compiler API with a friendly wrapper: exports, imports, symbol resolution, no regex parsing. Installed lazily for the engine only. |
| Vanilla ES modules + CSS | No bundler means no build failures during a 3-minute demo; DOM code stays small and testable via pure view-model functions. |
| `node:test` | Built in, no config; runs on the judge's machine without Playwright browsers. |
| `fast-check` | Property-based tests for the invariants that matter (epitaph determinism, id stability, report validity). |
| System fonts only | No webfont downloads, no CDN, no FOUT; serif display via `Iowan Old Style/Palatino/Georgia`. |

Adding a runtime dependency requires: a one-line justification in `docs/BUILD_LOG.md`, MIT/Apache-2.0/ISC
license, and no network calls at runtime.

## Commands (must all work from repo root)

```bash
npm ci                # install (ts-morph, fast-check)
npm start             # serve http://127.0.0.1:4318
npm run dev           # same, with --watch
npm run scan          # CLI scan of fixtures/haunted-sample
npm test              # node:test suites (unit + PBT)
npm run check         # .kiro visibility + secret screen + syntax check
npm run mcp           # start the MCP server on stdio (Kiro launches it)
```

Windows-first: no `&&`-chained shell features inside package scripts beyond npm's own,
no POSIX-only paths in code (`path.join`/`path.resolve` only), no symlink assumptions,
no `NODE_OPTIONS` requirements.

## Architecture rules

- `src/scanner/index.mjs` is the **only** public engine entry: `scanProject(root, options)`,
  `emptyReport`, `isValidReport`, `listSourceFiles`, `SCHEMA_VERSION`.
- Findings are plain JSON, stable across runs. `id = sha256(kind + '\0' + file + '\0' + symbol)`
  truncated to 12 hex chars. No timestamps inside `id`.
- All engine work is synchronous inside an async wrapper, chunked with `await` yield points so a
  large repo cannot block the HTTP server for more than ~50 ms at a time.
- UI reads the report only. No UI module imports scanner internals; the JSON contract is the seam.
- Errors are data: scanner returns `status: 'partial'` + `warnings[]` instead of throwing for
  unreadable folders, syntax errors, or missing git. Only programmer errors throw.
- Caps: 20,000 files, 2 MB max per parsed file, 60 s wall clock. On cap, finish with a warning.

## Testing strategy

- Unit: classification, reachability, path handling, epitaph templates.
- **Property-based (fast-check)**, minimum 100 runs each:
  - epitaph length ≤ 96 chars, no banned phrases, deterministic for a fixed seed;
  - `id` is stable and collision-free across shuffled input order;
  - `isValidReport` holds for every report the engine emits (generator: arbitrary finding lists);
  - reachability is monotone: adding an import edge never grows the dead set;
  - path normalisation: any relative POSIX path round-trips through the report.
- Contract: `fixtures/haunted-sample/EXPECTED.json` must match findings exactly (set equality).
- Accessibility: manual checklist in the UI spec (focus order, names, contrast, reduced motion),
  plus DOM-string tests for landmarks/aria attributes.

## Performance budget

- Scan of 1,000 files < 8 s on the dev laptop; UI first paint < 300 ms; filter keystroke < 50 ms;
  500 tombstone DOM nodes max rendered at once (windowed list; rest paginated).
- Memory < 300 MB for the fixture and < 700 MB for a 5k-file repo.

## Security posture

- Static file server normalises and confines paths to `public/`; `POST /api/scan` is same-origin
  checked, JSON-only, 8 KiB body cap, and restricted to `EPITAPH_SCAN_ROOT`.
- No `eval`, no dynamic `Function`, no `innerHTML` with scanner-provided strings (use
  `textContent`/`createElement`; the one templated HTML path must escape).
- User code is never executed: analysis is AST-only. No `import()` of scanned files.
