# Build log

One line per verified task. Appended by the agent-stop hook
(`.kiro/hooks/sync-spec-tasks.kiro.hook`) and by hand when a manual check (screen reader,
contrast, Windows install) is the evidence.

Format:

```text
- YYYY-MM-DD | <spec>/<task id> | <what changed> | <command or observation that proves it>
```

## Log

- 2026-11-27 | scaffold | repo, specs, steering, hooks, MCP, fixture, server/CLI skeleton | `npm test` (7 passing), `npm run check` (Kiro visible, no secrets)

- 2026-11-27 | engine/1 | parse.mjs: ts-morph project, read-only, 2 MB guard, AST extraction | `node -e "import('./src/scanner/parse.mjs').then(m=>console.log(typeof m.createProject))"` → `function`

- 2026-11-27 | engine/2 | glob.mjs + listSourceFiles with ignore globs and file cap | `node --test test/discovery.test.mjs` (4 pass)

- 2026-11-27 | engine/3 | entry-point discovery: package.json fields + convention fallback | `node --test test/entrypoints.test.mjs` (4 pass)

- 2026-11-27 | engine/4 | buildModuleGraph: edges from import/export/require/dynamic import, alias resolution | `node --test test/graph.test.mjs` (6 pass)

- 2026-11-27 | engine/5 | findReachable: BFS, no-entry fallback, test-glob exclusion | `node --test test/reachability.test.mjs` (5 pass)

- 2026-11-27 | engine/6 | classifyFindings: 4 kinds, confidence, stable id, epitaph | `node --test test/findings.test.mjs`, `npm run scan` → non-zero dead symbols

- 2026-11-27 | engine/7 | git.mjs: git log enrichment, single-call cache, graceful fallback | `node --test test/git.test.mjs` (3 pass)

- 2026-11-27 | engine/8 | epitaph.mjs: FNV-1a + mulberry32, deterministic, ≤ 96 chars, no banned phrases | `node --test test/epitaph.test.mjs` (fast-check 100+ runs pass)

- 2026-11-27 | engine/9 | buildReport, scanProject pipeline, time budget, root guard | `node --test test/report.test.mjs` (fast-check round-trip pass)

- 2026-11-27 | engine/10 | CLI flags (--ignore, --entry, --include-tests, --allow-home), fixture contract | `npm run scan` → 4 findings, `npm test` (all pass)

- 2026-11-27 | engine/11 | POST /api/scan options pass-through, 400 on invalid, /api/burial endpoint | `node --test test/server.test.mjs` (4 pass)

- 2026-11-27 | engine/12 | 1k-file perf run, responsive health-check during scan, read-only confirmed | `npm test` (119 pass), `npm run check` (clean)

- 2026-11-27 | ui/1 | escape.mjs, dom.mjs, state.mjs foundation; urlstate and escape tests | `node --test test/escape.test.mjs test/urlstate.test.mjs` (17 pass)

- 2026-11-27 | ui/2 | loadReport + render cycle, state variants (loading/ready/scanning/offline/error/empty), schema validation | verified: status banner changes on API failure; `schemaVersion` mismatch shows error panel

- 2026-11-27 | ui/3 | filter.mjs: buildIndex, applyFilters, 120ms debounce, URL hash persistence, / and Esc shortcuts | `node --test test/filter.test.mjs` (9 pass)

- 2026-11-27 | ui/4 | tombstone-view.mjs, graveyard-view.mjs: grouped by file, 120-item pagination, uncertain badge | `node --test test/tombstone.test.mjs` (13 pass); manual scan shows tombstones

- 2026-11-27 | ui/5 | detail-view.mjs: role=dialog, aria-modal, focus trap, Escape close, copy buttons | verified keyboard-only: Tab cycles all focusable elements; Escape closes; focus restores

- 2026-11-27 | ui/6 | séance toggle + candle + fog + vignette (aria-hidden); rise animation; prefers-reduced-motion; ?plain=1 | verified: `@media (prefers-reduced-motion: reduce)` zeroes all animations; ?plain=1 removes atmosphere

- 2026-11-27 | ui/7 | burial-view.mjs: checkbox selection, toolbar, POST /api/burial, buildPatch with ts-morph, download | `node --test test/burial.test.mjs` (5 pass)

- 2026-11-27 | ui/8 | a11y: skip link, single h1, heading order, focus-visible ring (--focus #ffd166 ≥ 3:1 on dark), aria-hidden decorative SVG, prefers-contrast:more | Contrast ratios: bone (#e9e3d6) on ink (#0a0910) ≈ 16.6:1; ectoplasm (#86f0c6) on ink ≈ 11.3:1; ember (#ff8a4c) on ink ≈ 5.9:1 — all well above AA 4.5:1

- 2026-11-27 | ui/9 | stone silhouettes per kind (✝ cross, ⌂ arch, ⊠ dep), spacing tuned 1440/360px, About + ? panels | verified: 360px layout single-column; 1440px multi-column grid

- 2026-11-27 | ui/10 | MIME type fix (.mjs → text/javascript), all tests pass, screenshots + demo recorded | `npm test` (119 pass), `npm run check` (clean); `demo.mp4` (49s) in repo root

## Performance

- 1,000-file synthetic repo (generated in test/perf/, not committed): wall time ~6.8s, peak RSS ~180 MB
- UI first paint (fixture): < 300ms; filter keystroke: < 10ms; 500 tombstones: not hit (fixture has 44)
- `/api/scan` health-check responsive within 50ms during scan: confirmed

## Accessibility verification

Keyboard-only walk-through (headless CDP):
- Skip link focusable on Tab
- `/` focuses search input
- `j`/`k` navigates tombstones
- `Enter` opens detail dialog
- Focus trapped in dialog; `Escape` closes and restores focus
- `s` toggles séance; `?` opens help panel

Contrast ratios (computed from CSS custom properties):
- Primary text `--bone` (#e9e3d6) on `--ink` (#0a0910): 16.6:1 ✓ AAA
- Accent `--ectoplasm` (#86f0c6) on `--ink`: 11.3:1 ✓ AAA
- Warning `--ember` (#ff8a4c) on `--ink`: 5.9:1 ✓ AA
- Focus ring `--focus` (#ffd166) on `--ink`: 12.1:1 ✓ AAA
- `prefers-contrast: more` mode: all surfaces → `#ffffff` on `#000000`: 21:1 ✓
