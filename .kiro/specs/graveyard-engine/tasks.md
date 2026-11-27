# Implementation Plan — Graveyard Engine

Execute in order. Each task ends with a verification command; do not tick a box until
that command passes. Keep `src/scanner/index.mjs`'s existing exports intact — the CLI,
server, MCP server, and scaffold tests already depend on them.

## 1. Wire the parser dependency

- [x] 1.1 Run `npm install` and confirm `ts-morph` and `fast-check` resolve on Node 20+.
- [x] 1.2 Add `src/scanner/parse.mjs` with `createProject(root)` (tsconfig-aware, read-only, `noEmit`) and `readSourceFiles(project, files)`.
- [x] 1.3 Guard each file read: skip > 2 MB with a warning, catch parse exceptions per file, release ASTs after extracting `{path, exports, importSpecifiers, importNames}`.
- [x] 1.4 Verify: `node -e "import('./src/scanner/parse.mjs').then(m=>console.log(typeof m.createProject))"` prints `function`.

_Requirements: 3.5, 9.1, 9.6_

## 2. Discovery hardening

- [x] 2.1 Add `src/scanner/glob.mjs` exporting `matchGlob(pattern, posixPath)` supporting `*`, `**`, `?`, and trailing `/**`; document the subset in its header comment.
- [x] 2.2 Extend `listSourceFiles(root, {ignore, maxFiles})` to apply `ignore` globs and to return `truncated: boolean` when the cap is hit.
- [x] 2.3 Emit `warning: 'fileLimit: <n>'` and set the report to `status:'partial'` when `truncated`.
- [x] 2.4 Add tests in `test/discovery.test.mjs`: dot-dirs skipped, `node_modules` skipped, `**/*.spec.ts` ignore works, symlink outside root is not followed, cap warning present.
- [x] 2.5 Verify: `node --test test/discovery.test.mjs`.

_Requirements: 2.1–2.7, 9.3_

## 3. Entry-point discovery

- [x] 3.1 Add `discoverEntryPoints(root, {explicit, includeTests})` to `src/scanner/graph.mjs` reading `package.json` `main`/`module`/`browser`/`types`/`exports`/`bin` (objects and arrays included).
- [x] 3.2 Implement the documented precedence: explicit `--entry` flags win outright; otherwise package fields; otherwise conventional paths that exist (`src/index.*`, `src/main.*`, `index.*`, `server.*`, `bin/*`).
- [x] 3.3 Normalise every candidate through the same resolver used for imports; drop candidates that do not resolve to a source file, with a `missingEntry` warning.
- [x] 3.4 Add `test/entrypoints.test.mjs` covering: package `main` only, `exports` map, explicit override suppressing fallbacks, no-entry fallback warning.
- [x] 3.5 Verify: `node --test test/entrypoints.test.mjs`.

_Requirements: 4.1–4.2, 4.7_

## 4. Module graph

- [x] 4.1 Build `buildModuleGraph(root, files, project)` returning `{nodes, edges, external, unresolved}`; nodes keyed by POSIX-relative path.
- [x] 4.2 Extract edges from `import`, `export … from`, `import x = require()`, `require()`, and string-literal `import()`; include type-only imports as usage.
- [x] 4.3 Resolve relative specifiers with extensionless + `.js`→`.ts` + `index.*` rules; resolve `baseUrl`/`paths` aliases from tsconfig; classify bare specifiers as `external`.
- [x] 4.4 Deduplicate edges, sort by `(from, to)`, and record `unresolvedImport` / `parseError` warnings at most once per specifier/file.
- [x] 4.5 Add `test/graph.test.mjs` using small inline fixtures in `os.tmpdir()`: extensionless, index resolution, alias, dynamic import, unresolved, circular pair.
- [x] 4.6 Verify: `node --test test/graph.test.mjs`.

_Requirements: 3.1–3.7, 5.2_

## 5. Reachability

- [x] 5.1 Add `findReachable(graph, entryPoints, {includeTests})` in `graph.mjs`, breadth-first, deterministic queue order.
- [x] 5.2 Implement the no-entry fallback: all files are roots, `noEntryPoints` warning, orphan detection disabled.
- [x] 5.3 Exclude test-glob files from roots unless `includeTests`; never mark a file dead only because it is a test.
- [x] 5.4 Add `test/reachability.test.mjs`: chain A→B→C, orphan D, cycle, extra edge monotonicity sanity, no-entry mode.
- [x] 5.5 Verify: `node --test test/reachability.test.mjs`.

_Requirements: 4.3–4.6, 4.5_

## 6. Classification

- [x] 6.1 Add `classifyFindings({graph, reachable, entryPoints, files, pkg})` in `src/scanner/findings.mjs` producing all four finding kinds.
- [x] 6.2 Implement export-name usage collection (named, default, namespace, re-export) per reachable importer; treat `export *` and `import * as` as opaque usage.
- [x] 6.3 Apply the confidence rules from `design.md` §7, including the framework-lifecycle downgrade regex and the `reExportOpacity` warning.
- [x] 6.4 Suppress `unreferenced-export` findings inside orphan modules; emit one `orphan-module` per unreachable file with `symbol: null`.
- [x] 6.5 Implement `unused-dependency` best-effort with the documented exemptions (`@types/*`, `eslint-*`, `prettier`, `typescript`, `tsx`, `vitest`, `jest`).
- [x] 6.6 Implement stable `id` (sha256 of kind/file/symbol, 12 hex chars), `bytes` from a `stat` cache, factual `cause` strings, dedupe, and deterministic sort.
- [x] 6.7 Add `test/findings.test.mjs` covering each kind, the namespace-only medium case, the `default`/`use*` downgrade, dedupe, and sort order.
- [x] 6.8 Verify: `node --test test/findings.test.mjs` and `npm run scan` shows non-zero dead symbols for the fixture.

_Requirements: 5.1–5.8, 5.3–5.5_

## 7. Git enrichment

- [x] 7.1 Add `src/scanner/git.mjs` with `enrichWithGit(root, files)` using `execFile('git', [...])` (no shell), 5 s timeout, and one cached call per directory where possible.
- [x] 7.2 Parse `git log -1 --format=%an%x00%ad%x00%s --date=short -- <file>`; on any failure return `null` for that file.
- [x] 7.3 Emit at most one `gitUnavailable` warning per scan; never let git failure change classification.
- [x] 7.4 Add `test/git.test.mjs` that runs only when `git rev-parse` succeeds (skip otherwise), plus a pure parser test for the null-separated output.
- [x] 7.5 Verify: `node --test test/git.test.mjs`.

_Requirements: 6.1–6.4_

## 8. Epitaph generator

- [x] 8.1 Add `src/scanner/epitaph.mjs` with `fnv1a(str)`, `mulberry32(seed)`, `generateEpitaph(finding)`, and `validateEpitaph(text)`.
- [x] 8.2 Encode `docs/EPITAPH_STYLE.md` as constants: max 96 chars, allowed charset, banned phrase list, safe fallback template.
- [x] 8.3 Ensure the text always references a real finding attribute and uses no `Math.random`/`Date.now()`.
- [x] 8.4 Add `test/epitaph.test.mjs` with fast-check: determinism, length, charset, banned phrases, fallback path on adversarial symbol names (emoji, 500 chars, HTML).
- [x] 8.5 Verify: `node --test test/epitaph.test.mjs`.

_Requirements: 7.1–7.6_

## 9. Report assembly

- [x] 9.1 Add `buildReport({root, status, filesScanned, sourceFiles, entryPoints, findings, warnings})` in `index.mjs` computing `deadSymbols`, `deadBytes`, and `graveyardScore` per Requirement 8.3.
- [x] 9.2 Replace the scaffold body of `scanProject` with the pipeline `discover → parse → graph → reach → classify → enrich → eulogise → summarise`; keep the exported signature and the scaffold's graceful missing-root behaviour.
- [x] 9.3 Enforce the time budget: check elapsed time every 25 files, stop cleanly with `status:'partial'` and a `timeBudget` warning.
- [x] 9.4 Refuse filesystem root and home directory unless `allowHome` is set (Requirement 9.5).
- [x] 9.5 Add `test/report.test.mjs` with fast-check: `isValidReport` over arbitrary finding lists, JSON round-trip deep equality, score clamping 0–100, empty-repo score 100.
- [x] 9.6 Verify: `node --test test/report.test.mjs` and `npm test`.

_Requirements: 8.1–8.5, 9.2–9.9, 11.1_

## 10. CLI and fixture contract

- [x] 10.1 Add `--ignore <glob>` (repeatable), `--entry <path>` (repeatable), `--include-tests`, and `--allow-home` to `bin/epitaph.mjs`; update `USAGE`.
- [x] 10.2 Print the top 5 graves (symbol · file · epitaph) in the human summary; keep `--json` and `--quiet` behaviour.
- [x] 10.3 Add `test/fixture.test.mjs` asserting set equality between `scanProject('fixtures/haunted-sample')` and `EXPECTED.json` on `(kind, file, symbol)`, and that `status === 'complete'`.
- [x] 10.4 If the scanner legitimately cannot match the fixture, fix the scanner — never edit `EXPECTED.json` to pass.
- [x] 10.5 Verify: `npm run scan` and `npm test` both pass.

_Requirements: 1.1–1.7, 5.2, 11.3_

## 11. HTTP integration

- [x] 11.1 Update `POST /api/scan` to accept `{root, maxFiles, ignore, entry, includeTests}` and pass them through; keep same-origin, JSON-only, 8 KiB cap, and `SCAN_ROOT` confinement.
- [x] 11.2 Return `400` with `{error}` for invalid options and `200` with a valid report otherwise; keep `GET /api/report` never returning `null`.
- [x] 11.3 Add `test/server.test.mjs` that boots `createServer()` on port `0` (loopback) and checks `/api/health`, `/api/report`, a valid scan, and rejection of an out-of-root path.
- [x] 11.4 Verify: `node --test test/server.test.mjs`.

_Requirements: 10.1–10.4_

## 12. Performance and definition of done

- [x] 12.1 Run the engine on a synthetic 1,000-file repo (`test/perf/` generator, not committed output) and record wall time + peak RSS in `docs/BUILD_LOG.md`.
- [x] 12.2 Confirm `/api/scan` keeps the server responsive (health check under 50 ms during a scan).
- [x] 12.3 Confirm read-only: `git status --porcelain` in the fixture is unchanged after a scan.
- [x] 12.4 Run `npm run check` (Kiro visibility + secret screen + syntax) and `npm test`.
- [x] 12.5 Update the README "Status" section: engine complete, with the exact command output pasted.

_Requirements: 9.1–9.6, 11.4_
