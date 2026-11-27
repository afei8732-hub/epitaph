# Design — Graveyard Engine

## 1. Overview

A one-way pipeline. Every stage is a pure-ish function over data, so each can be tested
without a browser or a git repo.

```text
root
 │
 ├─ 1. discover        listSourceFiles()      → files[], warnings
 ├─ 2. parse           ts-morph Project       → SourceFile[] (ASTs released per file)
 ├─ 3. resolve         buildModuleGraph()     → nodes, edges, external[], unresolved[]
 ├─ 4. reach           findReachable()        → reachable:Set<file>
 ├─ 5. classify        classifyFindings()     → Finding[] (no epitaph yet)
 ├─ 6. enrich          enrichWithGit()        → lastTouched per file
 ├─ 7. eulogise        generateEpitaph()      → Finding[] (final)
 └─ 8. summarise       buildReport()          → Report  (isValidReport === true)
```

`scanProject` is the only exported orchestration entry; `bin/epitaph.mjs`, `src/server.mjs`
and the MCP server call it and nothing else.

## 2. Module plan

| File | Responsibility | Max size |
|---|---|---|
| `src/scanner/index.mjs` | public API, walk, orchestration, report shape | 260 lines |
| `src/scanner/parse.mjs` | ts-morph project setup, per-file read/parse, AST release | 150 |
| `src/scanner/graph.mjs` | specifier resolution, edges, entry-point discovery | 220 |
| `src/scanner/findings.mjs` | classification, confidence, cause strings, dedupe, sort | 240 |
| `src/scanner/git.mjs` | `execFile` git queries, batching, cache, timeout | 120 |
| `src/scanner/epitaph.mjs` | seeded PRNG, templates, style validation | 160 |
| `src/scanner/glob.mjs` | tiny `*`/`**` matcher for `--ignore` | 60 |

`index.mjs` keeps `SCHEMA_VERSION`, `SOURCE_EXTENSIONS`, `IGNORED_DIRECTORIES`, `emptyReport`,
`isValidReport`, `isValidFinding`, `listSourceFiles` exactly as the scaffold defines them.
New modules are internal; consumers must not import them.

## 3. Report schema (v1.0.0)

```json
{
  "schemaVersion": "1.0.0",
  "root": "C:/code/my-app",
  "generatedAt": "2026-11-27T18:04:11.482Z",
  "status": "complete",
  "stats": {
    "filesScanned": 812,
    "sourceFiles": 436,
    "entryPoints": ["src/index.ts"]
  },
  "findings": [
    {
      "id": "9f2c1a77b0d4",
      "kind": "unreferenced-export",
      "file": "src/ritual.ts",
      "symbol": "unusedChant",
      "line": 9,
      "bytes": 412,
      "confidence": "high",
      "cause": "Exported from a reachable file, but no reachable module imports it.",
      "lastTouched": { "author": "lou", "date": "2026-10-31", "subject": "spike: séance ui" },
      "epitaph": { "seed": "9f2c1a77b0d4", "text": "Here lies unusedChant, unimported since the last full moon; it sang alone." }
    }
  ],
  "summary": { "deadSymbols": 1, "deadBytes": 412, "graveyardScore": 87 },
  "warnings": ["unresolvedImport: '@/generated/ghosts' (ignored)"]
}
```

Invariants: `findings` sorted by `(kind, file, line ?? 0, symbol ?? '')`; `id` stable; no
`undefined`/`NaN`; `root` absolute with platform separators, `file` POSIX-relative.

`id = first12Hex(sha256(kind + '\u0000' + file + '\u0000' + (symbol ?? '')))`.

## 4. Discovery

Reuse the scaffold walker (already implemented and tested): sorted readdir, dot-directory skip,
`IGNORED_DIRECTORIES` skip, symlink containment, file counter, warnings on unreadable dirs.
Add `--ignore` matching in `glob.mjs` against the POSIX-relative path. `.gitignore` is **not**
parsed in v1 (documented limitation) — built-in ignores + explicit flags cover the demo.

## 5. Parsing and resolution

- Create one `ts-morph` `Project` with `skipAddingFilesFromTsConfig: true`,
  `skipFileDependencyResolution: false`, and `compilerOptions` from the nearest `tsconfig.json`
  when present (read-only), else `{ allowJs: true, jsx: ts.JsxEmit.Preserve, module: ESNext,
  target: ES2022, moduleResolution: NodeNext, noEmit: true }`.
- Add files explicitly (`project.addSourceFileAtPath`). Parse errors are caught per file.
- Specifier extraction per file: `getImportDeclarations()`, `getExportDeclarations()` (with
  `getModuleSpecifierSourceFile`), `getImportEqualsDeclarations()`, plus a `CallExpression` walk
  for `require('x')` and `import('x')` where the argument is a `StringLiteral`.
- Resolution: `moduleSpecifier.getLiteralValue()` + `ts-morph`'s
  `sourceFile.getImportStringLiterals()`/ `project.getModuleResolutionHost()` behaviour. If
  `getModuleSpecifierSourceFile()` returns undefined, try `baseUrl`/`paths` mapping, then mark
  external (bare specifier) or unresolved (relative).
- Type-only: a usage counts regardless of `isTypeOnly()` — conservative, avoids false positives.
- Release: keep only `{path, exports, importNames}` records; drop the `SourceFile` reference so
  memory stays flat. (ts-morph keeps ASTs alive per project; use one project per 200-file batch,
  or `project.removeSourceFile` after extraction — measure, then pick.)

## 6. Reachability

```text
entries = explicit --entry ∪ package.json fields ∪ conventions (first non-empty set wins)
if entries.length === 0: every file is a root; warn noEntryPoints
queue = entries
while queue: file = shift; if seen skip; seen.add(file)
             for edge of outEdges(file): queue.push(edge.target)
```

`--include-tests` adds test-glob files as roots. Reachable = BFS set. Deterministic because
edges are sorted by target path before enqueueing.

## 7. Classification rules

For each reachable file, collect `importedNames` = union over reachable importers of
`{default?, namespace?, named[]}` plus re-export names. Then:

| Condition | Finding | Confidence |
|---|---|---|
| exported name ∉ importedNames, not a framework hook | `unreferenced-export` | high |
| same, but file is imported via `export *` / namespace | `unreferenced-export` | medium |
| same, but name matches `/^(default|loader|action|meta|Component|use[A-Z]|on[A-Z]|_)/` | `unreferenced-export` | medium |
| file unreachable, not an entry point | `orphan-module` (symbol null) | high |
| dep in package.json never imported | `unused-dependency` | medium |

`cause` templates (no epitaph voice here — factual):

- `"Exported from a reachable file, but no reachable module imports it."`
- `"Only reachable through a namespace or export-star import, so usage cannot be proven."`
- `"Name matches a framework lifecycle convention; it may be called by tooling, not imports."`
- `"This module is not reachable from any entry point (src/index.ts, …)."`
- `"Listed in package.json dependencies, but no source file imports it."`

Orphan files short-circuit: their exports are not re-reported (Requirement 5.2). Deduplicate by
`(kind,file,symbol)` with a `Set`, then sort.

`bytes` = `stat.size` of the file, cached per file. `graveyardScore` uses reachable bytes vs.
total source bytes (not finding bytes), per Requirement 8.3.

## 8. Property-based tests (`fast-check`)

| Property | Generator | Assertion |
|---|---|---|
| Epitaph determinism | random finding shapes + ids | `gen(x) === gen(x)`; `gen` never throws |
| Epitaph style | 5,000 random findings | length ≤ 96, single line, allowed charset, no banned phrase |
| ID stability | shuffled finding list | id set unchanged; no collisions |
| Report validity | arbitrary finding arrays (incl. empty, 10k) | `isValidReport(buildReport(...))` |
| Sort idempotence | arbitrary findings | sorting twice equals sorting once |
| Reachability monotonicity | random DAG + added edge | `dead(G+edge) ⊆ dead(G)` |
| Path round-trip | arbitrary relative POSIX paths | `toPosix(toNative(p)) === p` |
| Confidence narrowing | random export sets | namespace-only usage ⇒ never `high` |

These are the PBT answers for the Devpost write-up: the sort/idempotence and monotonicity
properties are the two that unit tests would realistically miss.

## 9. Epitaph generation

Seeded PRNG (mulberry32) over an FNV-1a hash of `finding.id`; pick from 5 sentence frames ×
kind-specific clauses; interpolate symbol/file/age. Validate against
`docs/EPITAPH_STYLE.md`; on violation use the safe frame:

`Here lies <symbol|file>, <kind phrase>; no one came to call.`

Age: from `lastTouched.date` → "since <Month YYYY>"; else "since who knows when". Symbol names
are truncated at 32 chars with `…`. No randomness from `Math.random`, no `Date.now()` in text.

## 10. Errors, limits, performance

| Situation | Behaviour |
|---|---|
| Root missing / not a dir | `status:'partial'`, one warning, CLI exit 1 only in CLI layer |
| tsconfig malformed | ignore tsconfig, warn `badTsconfig`, continue with defaults |
| File > 2 MB | skip + warning; count 0 bytes for score |
| File parse error | skip file for graph, warning; still report its bytes |
| Unresolved relative import | edge dropped, warning once per specifier |
| Git missing | all `lastTouched:null`, one warning |
| 60 s budget exceeded | stop after current file, `status:'partial'`, `warning: timeBudget` |

Perf: discovery O(n); parse dominates (ts-morph ~1–3 ms/file for small files). Batching keeps
peak RSS bounded. Yield with `await new Promise(r => setImmediate(r))` every 25 files so the HTTP
server stays responsive during `/api/scan`.

## 11. Decisions and rejected alternatives

- **ts-morph over regex** — regex "exports" breaks on `export { a as b }`, `export *`, and
  comments. Judges will try edge cases.
- **Reachability over "is this name in any file?"** — textual search marks a symbol used if it
  appears in a comment or an unrelated variable. BFS over imports matches bundler semantics.
- **Type-only imports count as usage** — a false negative (missing a dead type) is much cheaper
  than a false positive that breaks `tsc`.
- **No `.gitignore` parsing in v1** — implementing git's ignore semantics correctly is a project
  of its own; explicit `--ignore` plus built-ins is honest and documented.
- **No auto-fix** — trust is the product. A burial plan (patch text) is the highest-value,
  lowest-risk output.
- **Deterministic epitaphs** — reproducibility is a feature (screenshots, tests, caching) and it
  removes API keys from the demo path.

## 12. Definition of done for this spec

`npm test` green, `EXPECTED.json` matched exactly, `npm run scan` prints a real summary, and
`/api/report` returns `status:'complete'` for the fixture. Then tick the boxes in `tasks.md`
(agent-stop hook does the bookkeeping).
