# Epitaph 🪦

**A dead-code séance.** Epitaph scans a JavaScript/TypeScript repository, finds exports nobody
imports and modules nobody reaches, and lays each one out as a tombstone in a haunted graveyard —
with a deterministic epitaph, the evidence that killed it, and a burial plan you review before
anything changes.

Local-only. Read-only. No accounts, no telemetry, no LLM calls at runtime.

▶ **[Watch the 2-minute demo](https://youtu.be/WbWVCQZSUbk)** · **[Static overview](https://afei8732-hub.github.io/epitaph/)** · **[Devpost entry](https://devpost.com/software/epitaph-uy8o0b)**

> Built for **Kiroween 2026** (Category: **Costume Contest**) with Kiro: specs, steering, hooks and
> an MCP server live in [`.kiro/`](./.kiro). See [`SUBMISSION.md`](./SUBMISSION.md) for how.

## Why

Dead-code reports already exist (`knip`, `ts-prune`, IDE greys), but a 74-row list is homework, not
a decision. Epitaph turns the list into a place: a plot per symbol, a row per file, a cause of death,
an age pulled from git, and one line of cemetery wit. The costume is the data model — which is why
removing the atmosphere (`?plain=1`) leaves a fully working tool.

**The tool never deletes anything.** "Prepare burial" returns a unified diff you can read, download,
and `git apply` yourself.

## Status

**Complete.** All engine tasks (1–12) and UI tasks (1–10) are done. 119 tests pass. The app scans
a TypeScript repository, finds dead code, and renders it as a haunted graveyard with deterministic
epitaphs, a burial-plan diff, séance mode, and full keyboard/screen-reader accessibility.

```bash
npm ci        # installs ts-morph + fast-check (~30s)
npm start     # http://127.0.0.1:4318
npm run scan  # scan fixtures/haunted-sample and print top findings
npm test      # 119 tests (unit + property-based)
npm run check # Kiro visibility + secret screen + syntax
```

```
  haunted-sample/
  4 source files · 4 dead symbols · score 74/100

  Top findings:
    · attic.ts · src/attic.ts
      "Here lies attic; it existed since November 2026, yet no one came to call."
    · shovel · src/lib/graves.ts
      "Here lies shovel; every import passed it by."
    · pentagram · src/ritual.ts
      "Here lies pentagram, unreferenced and forgotten since November 2026."
    · unusedChant · src/ritual.ts
      "Here lies unusedChant, unreferenced and forgotten since November 2026."
  report: complete
```

## Screenshots

| Graveyard (normal) | Séance mode |
|---|---|
| ![Graveyard](./screenshots/1-graveyard.png) | ![Séance](./screenshots/2-seance.png) |

| Plain mode (`?plain=1`) | Mobile (390px) |
|---|---|
| ![Plain](./screenshots/3-plain.png) | ![Mobile](./screenshots/4-mobile.png) |

## Quickstart (Windows, PowerShell)

```powershell
git clone https://github.com/afei8732-hub/epitaph.git epitaph
cd epitaph
npm ci
npm start
# open http://127.0.0.1:4318
```

Then, in the page, scan `fixtures/haunted-sample` (a tiny TS repo with a known body count — see
`fixtures/haunted-sample/EXPECTED.json`). The server binds loopback only; nothing is exposed.

CLI:

```bash
node bin/epitaph.mjs scan fixtures/haunted-sample
node bin/epitaph.mjs scan fixtures/haunted-sample --json report.json --quiet
```

MCP (Kiro launches this automatically from `.kiro/settings/mcp.json`):

```bash
npm run mcp   # stdio JSON-RPC: epitaph_scan, epitaph_fixture_expected, epitaph_style_guide
```

## How it works

```text
discover → parse (ts-morph) → resolve imports → reachability BFS from entry points
        → classify (unreferenced export / orphan module / unused dependency)
        → git age → deterministic epitaph → report JSON → graveyard UI
```

- **Not regex.** Real TypeScript ASTs, so `export { a as b }`, re-exports and type-only imports
  behave correctly.
- **Conservative confidence.** Namespace/re-export opacity and framework conventions
  (`loader`, `action`, `use*`) downgrade to *uncertain* instead of guessing.
- **Deterministic.** Same repo → same finding ids → same epitaphs → same screenshots.
- **Bounded.** 20k files, 2 MB per file, 60 s budget, symlink confinement; partial results are a
  first-class state, not a crash.

Full contract: [`graveyard-engine/design.md`](./.kiro/specs/graveyard-engine/design.md).

## The Kiro way (what is in `.kiro/`)

| Artifact | What it does |
|---|---|
| `.kiro/steering/product.md` | Voice, audience, read-only/no-shame constraints, demo narrative |
| `.kiro/steering/tech.md` | Stack, localhost-only, read-only scanner, PBT, performance budgets |
| `.kiro/steering/structure.md` | Ownership boundaries, file placement, "never gitignore `.kiro`" |
| `.kiro/specs/graveyard-engine/` | 11 EARS requirements, design, 12 numbered task groups |
| `.kiro/specs/haunted-atlas-ui/` | 9 EARS requirements, design, 10 numbered task groups |
| `.kiro/hooks/` | Kiro-visibility guard, scanner test runner, secret screen, agent-stop task sync |
| `.kiro/settings/mcp.json` | Starts `mcp/graveyard-mcp.mjs` so agents can query the scanner, the fixture ground truth, and the epitaph style guide |

Hooks call real scripts (`scripts/check-kiro-tracking.mjs`, `npm test`, `scripts/check-secrets.mjs`)
and fail loudly — they are not decorative.

## Accessibility

Keyboard-complete (skip link, roving grid focus, modal focus trap, `/`, `j`/`k`, `Esc`), AA contrast
in every mode, `prefers-reduced-motion` and `prefers-contrast` honoured, decorative layers
`aria-hidden`, and `?plain=1` as a no-atmosphere escape hatch. A11y is a scored criterion, so it is
in the spec as acceptance criteria, not a footnote.

## Privacy and safety

- Reads only inside the folder you point it at; never executes scanned code.
- Writes only to the paths you explicitly pass to `--json` (and to `public/`-served Blob downloads
  in the browser).
- No network calls after page load except same-origin `/api/*`.
- No `.env`, tokens, or credentials in this repo; `npm run check:secrets` enforces it.
- `.kiro/` is intentionally **not** gitignored (Kiroween rule, and good practice anyway).

## Project layout

```text
bin/            CLI
docs/           epitaph style guide + build log
fixtures/       haunted-sample repo + EXPECTED.json ground truth
mcp/            stdio MCP server (no deps)
public/         dependency-free atlas
scripts/        compliance + secret guards
src/scanner/    the engine
src/server.mjs  localhost server + JSON API
test/           node:test suites
.kiro/          steering, specs, hooks, MCP config
```

## Built with

Node.js 20+, [ts-morph](https://ts-morph.com/), [fast-check](https://fast-check.dev/), and
[Kiro](https://kiro.dev/) (specs, steering, hooks, MCP). No front-end framework, no CDN, no fonts
fetched at runtime.

## License

MIT — see [LICENSE](./LICENSE). Original work created for Kiroween 2026; third-party libraries
retain their own licenses.
