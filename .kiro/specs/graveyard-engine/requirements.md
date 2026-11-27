# Requirements — Graveyard Engine

## Introduction

The engine is Epitaph's core: it turns a JavaScript/TypeScript repository into a
deterministic, read-only **scan report** describing which exports and modules nothing
reaches. The UI, CLI, and MCP server are all thin consumers of this report, so the
contract here is the most important thing in the project.

Nothing in this spec deletes, moves, formats, or writes into the scanned repository.

## Glossary

- **Scan root** — absolute, resolved directory passed to `scanProject`.
- **Source file** — a file with one of the extensions in `SOURCE_EXTENSIONS`.
- **Entry point** — a module the runtime/tooling can start from (package.json `main`,
  `module`, `exports`, `bin`, or an explicit `--entry`, or a conventional fallback).
- **Reachable** — a module reachable from at least one entry point by following imports.
- **Orphan module** — a source file that is not reachable and is not an entry point.
- **Unreferenced export** — an exported binding in a reachable file that no reachable
  module imports or re-exports.
- **Finding** — one dead thing, with a stable `id`, evidence, confidence, and epitaph.
- **Report** — the JSON object described by `design.md` §3 and guarded by `isValidReport`.

## Requirement 1: Scan invocation

**User Story:** As a developer, I want one command that scans a folder and tells me what is dead, so that I can start cleanup without wiring a build.

### Acceptance Criteria

1. WHEN the user runs `epitaph scan <path>`, THE SYSTEM SHALL resolve `<path>` against the
   current working directory and scan that directory.
2. WHEN `<path>` is omitted, THE SYSTEM SHALL scan the current working directory.
3. WHEN `--json <file>` is provided, THE SYSTEM SHALL write the full report as UTF-8 JSON and
   still print the human summary.
4. WHEN `--quiet` is provided, THE SYSTEM SHALL suppress the human summary but not warnings.
5. IF the scan root does not exist or is not a directory, THEN THE SYSTEM SHALL exit non-zero
   with a single actionable error line and SHALL NOT create files.
6. THE SYSTEM SHALL exit `0` when a report was produced, even if findings exist or warnings occurred.
7. WHEN `--help` or `--version` is passed, THE SYSTEM SHALL print usage/version and exit `0`.

## Requirement 2: Source discovery

**User Story:** As a developer, I want the scan to look at my source and ignore build noise, so that the graveyard reflects my code and not `node_modules`.

### Acceptance Criteria

1. THE SYSTEM SHALL include only files whose extension is in `SOURCE_EXTENSIONS`
   (`.ts .tsx .mts .cts .js .jsx .mjs .cjs`), case-insensitively.
2. THE SYSTEM SHALL skip directories named in `IGNORED_DIRECTORIES` and all dot-directories.
3. WHERE `--ignore <glob>` is supplied one or more times, THE SYSTEM SHALL exclude matching
   POSIX-relative paths using a documented `*`/`**` glob subset.
4. THE SYSTEM SHALL NOT follow a symlink that resolves outside the scan root.
5. WHEN the file cap (default 20,000) is reached, THE SYSTEM SHALL stop discovery, set
   `status: 'partial'`, and add a warning naming the cap.
6. IF a directory cannot be read, THEN THE SYSTEM SHALL record a warning and continue with the rest.
7. THE SYSTEM SHALL report paths as POSIX-style paths relative to the scan root.

## Requirement 3: Module graph

**User Story:** As a developer, I want the tool to understand real imports, so that "dead" means dead by the same rules my bundler uses.

### Acceptance Criteria

1. THE SYSTEM SHALL build a directed graph of source files, with an edge for every static
   `import`, `export … from`, `require(...)`, and string-literal dynamic `import(...)` that
   resolves to another source file.
2. THE SYSTEM SHALL resolve relative specifiers with the TypeScript resolution rules used by
   `ts-morph`, including extensionless imports, `.js`→`.ts` mapping, and `index` files.
3. WHERE `tsconfig.json` defines `compilerOptions.paths`/`baseUrl`, THE SYSTEM SHALL resolve
   matching non-relative specifiers to workspace files.
4. WHEN a specifier resolves to a package in `node_modules` or an unresolved path, THE SYSTEM
   SHALL treat it as external, SHALL NOT guess, and SHALL record an `unresolvedImport` warning
   at most once per specifier.
5. WHEN a file fails to parse, THE SYSTEM SHALL emit a `parseError` warning naming the file and
   continue scanning.
6. THE SYSTEM SHALL NOT execute, evaluate, or `import()` any file from the scanned repository.
7. THE SYSTEM SHALL treat type-only imports (`import type`, `export type`) as usage, so dead-code
   findings never break type builds.

## Requirement 4: Entry points and reachability

**User Story:** As a developer, I want accuracy about what is reachable, so that I don't delete something my app actually loads.

### Acceptance Criteria

1. THE SYSTEM SHALL collect entry points from, in order: explicit `--entry` flags; `package.json`
   `main`, `module`, `browser`, `types`, `exports` values, and `bin` values; then conventional
   paths that exist (`src/index.*`, `src/main.*`, `index.*`, `server.*`, `bin/*`).
2. WHEN at least one explicit entry point is supplied, THE SYSTEM SHALL NOT add conventional
   fallbacks (explicit wins, so users can ask a narrower question).
3. THE SYSTEM SHALL compute reachability as a breadth-first traversal from every entry point.
4. WHEN no entry point can be determined, THE SYSTEM SHALL fall back to "every file is an entry
   point", emit a `noEntryPoints` warning, and report only `unreferenced-export` findings for
   symbols imported by no file (never `orphan-module`).
5. THE SYSTEM SHALL treat files matched only by test globs (`*.test.*`, `*.spec.*`, `__tests__/**`)
   as reachable roots only when `--include-tests` is passed; by default they are ordinary files.
6. WHEN a file is reachable, THE SYSTEM SHALL NOT report it as an `orphan-module`.
7. THE SYSTEM SHALL keep entry points in `stats.entryPoints` as sorted POSIX-relative paths.

## Requirement 5: Classification

**User Story:** As a developer, I want dead code classified with honest confidence, so that I can trust the shortlist and review the rest.

### Acceptance Criteria

1. THE SYSTEM SHALL emit an `unreferenced-export` finding for each exported binding that is
   declared in a reachable file and whose name appears in no reachable module's import/re-export
   specifier set.
2. THE SYSTEM SHALL emit exactly one `orphan-module` finding per unreachable non-entry source file,
   with `symbol: null`, and SHALL NOT additionally emit `unreferenced-export` findings for that
   file's exports.
3. WHEN a reachable file is imported only through `export * from` or namespace (`import * as ns`)
   usage, THE SYSTEM SHALL classify its exports as `confidence: 'medium'` and add a
   `reExportOpacity` warning, rather than reporting them as certainly dead.
4. WHEN a symbol name looks like a framework or lifecycle contract (`default`, `loader`,
   `action`, `meta`, `Component`, `use*`, `on*`, `_*`), THE SYSTEM SHALL downgrade it to
   `confidence: 'medium'` and explain why in `cause`.
5. WHEN `package.json` lists a dependency that no source file imports, THE SYSTEM SHALL emit an
   `unused-dependency` finding with `symbol` = package name and `file` = `package.json`
   (best-effort; never for `@types/*`, `eslint-*`, `prettier`, `typescript`, or scripts-only tools).
6. THE SYSTEM SHALL include a human-readable `cause` sentence for every finding and SHALL include
   the declaration `line` when known.
7. THE SYSTEM SHALL sort findings by `kind`, then `file`, then `line`, then `symbol`, so output is
   byte-stable for identical input.
8. IF the same `(kind, file, symbol)` triple would be emitted twice, THEN THE SYSTEM SHALL emit it once.

## Requirement 6: Git enrichment

**User Story:** As a developer, I want "last touched" dates on tombstones, so that age is part of the story.

### Acceptance Criteria

1. WHERE the scan root is inside a git work tree, THE SYSTEM SHALL enrich each finding with
   `lastTouched: {author, date, subject}` from the file's most recent commit.
2. THE SYSTEM SHALL invoke git with `execFile` (argument array, no shell) and a timeout of 5 s
   per file, batching per directory to stay under 100 git processes for a 1,000-file repo.
3. IF git is unavailable, slow, or the folder is not a repository, THEN THE SYSTEM SHALL set
   `lastTouched: null` and continue without warnings per file (at most one warning overall).
4. THE SYSTEM SHALL NOT treat a missing or shallow history as a dead-code signal.

## Requirement 7: Deterministic epitaphs

**User Story:** As a developer, I want a memorable one-liner per grave, so that the graveyard is reviewable and shareable.

### Acceptance Criteria

1. THE SYSTEM SHALL generate each epitaph from `finding.id` as the only seed, so re-running the
   scan on unchanged code yields identical text.
2. THE SYSTEM SHALL comply with `docs/EPITAPH_STYLE.md`: single line, ≤ 96 characters, printable
   ASCII plus `—` and `…`, no banned phrases, no emoji, no blame directed at people.
3. THE SYSTEM SHALL mention at least one real attribute of the finding (symbol, file, kind, or age).
4. WHEN a generated candidate violates a style rule, THE SYSTEM SHALL fall back to a fixed
   safe template rather than emitting invalid copy.
5. THE SYSTEM SHALL expose `epitaph.seed` equal to `finding.id` so the UI can reproduce or
   re-seed visuals deterministically.
6. THE SYSTEM SHALL NOT call a network service or an LLM to produce epitaphs.

## Requirement 8: Report contract

**User Story:** As a UI/CLI consumer, I want one stable schema, so that engine changes don't break the interface.

### Acceptance Criteria

1. THE SYSTEM SHALL return a report with `schemaVersion`, `root`, `generatedAt`, `status`,
   `stats`, `findings`, `summary`, and `warnings`, as defined in `design.md` §3.
2. THE SYSTEM SHALL set `status` to `'complete'` on a full scan, `'partial'` when a cap or
   unreadable subtree truncated it, and `'scaffold'` only for the unimplemented baseline.
3. THE SYSTEM SHALL compute `summary.deadSymbols` = findings count, `summary.deadBytes` = sum of
   `bytes`, and `summary.graveyardScore` = `round(100 × reachableBytes / totalSourceBytes)`
   clamped to 0–100, where a repo with no source files scores 100.
4. THE SYSTEM SHALL guarantee `isValidReport(report) === true` for every emitted report.
5. WHEN the report is serialized and parsed again, THE SYSTEM SHALL produce a deep-equal object
   (no `undefined`, `NaN`, `Infinity`, `Date`, or `Map` values).

## Requirement 9: Limits and safety

**User Story:** As a developer, I want to run this on a big unfamiliar repo without fear, so that the tool is safe by construction.

### Acceptance Criteria

1. THE SYSTEM SHALL parse at most 2 MB per file; larger files SHALL be skipped with a warning.
2. THE SYSTEM SHALL stop the scan at 60 s wall clock, mark `status: 'partial'`, and return the
   findings gathered so far.
3. THE SYSTEM SHALL only read within the resolved scan root and SHALL reject paths escaping it
   via symlink or `..`.
4. THE SYSTEM SHALL NOT write to the scan root under any code path reachable from `scanProject`.
5. IF the scan root is the filesystem root or the user's home directory and `--allow-home` is not
   passed, THEN THE SYSTEM SHALL refuse with a clear error.
6. THE SYSTEM SHALL bound memory by streaming file reads and releasing ASTs after each file.

## Requirement 10: HTTP integration

**User Story:** As the atlas UI, I want to trigger a scan over localhost, so that the haunted interface shows fresh graves.

### Acceptance Criteria

1. WHEN the UI posts `{root, maxFiles?}` to `/api/scan`, THE SYSTEM SHALL validate same-origin,
   JSON content type, body ≤ 8 KiB, and a root inside `EPITAPH_SCAN_ROOT`, then return the report.
2. WHEN `/api/scan` receives an invalid request, THE SYSTEM SHALL respond with a 4xx JSON error
   and SHALL NOT start a scan.
3. WHEN `GET /api/report` is called before any scan, THE SYSTEM SHALL return a valid report for
   `EPITAPH_SCAN_ROOT` (never `null`).
4. THE SYSTEM SHALL never bind to an address other than `127.0.0.1` unless `EPITAPH_HOST` is
   explicitly set by the user.

## Requirement 11: Verification

**User Story:** As the builder, I want the engine proven against known ground truth and properties, so that judges can trust the demo.

### Acceptance Criteria

1. THE SYSTEM SHALL include unit tests for discovery, resolution, reachability, classification,
   epitaph style, and report validity.
2. THE SYSTEM SHALL include property-based tests with `fast-check` (≥ 100 runs) for the
   invariants listed in `design.md` §8.
3. WHEN run against `fixtures/haunted-sample`, THE SYSTEM SHALL produce exactly the findings in
   `EXPECTED.json` (set equality on `kind`, `file`, `symbol`).
4. THE SYSTEM SHALL run the full suite with `npm test` and pass on Node 20.11+ and Node 22+.
5. THE SYSTEM SHALL NOT require network access for any test.
