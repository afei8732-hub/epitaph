# Devpost submission — working draft

> **Submitted to Kiroween 2026 on 2026-11-28** (before the **Dec 4, 2026, 2:00 pm PT** deadline).
> Devpost entry: <https://devpost.com/software/epitaph-uy8o0b> · Category: **Costume Contest** ·
> Video: <https://youtu.be/WbWVCQZSUbk> (public, 2:02). Links below are the live ones; the app
> itself runs locally by design.

## Form fields

| Field | Value |
|---|---|
| Project name | **Epitaph** |
| Tagline (≤ 120 chars) | A dead-code séance: it finds the code nobody visits and gives every dead export a proper funeral. |
| Category | **Costume Contest** |
| Bonus categories | **Best Demo** (automatic — no extra step). Optional: Bonus Blog, Social Blitz — only if the human actually publishes during the Submission Period. |
| GitHub repo (public) | <https://github.com/afei8732-hub/epitaph> — MIT license visible in the About panel |
| Demo / app URL | <https://afei8732-hub.github.io/epitaph/> (static overview + screenshots) · full app: `npm ci && npm start` → `http://127.0.0.1:4318` (local by design) |
| Video | <https://youtu.be/WbWVCQZSUbk> — public, **2:02**, real Chromium screen recording with English narration + captions |
| Built with | Node.js, TypeScript compiler API (ts-morph), fast-check, vanilla ES modules, CSS, Kiro |
| Team | lou (solo) |

**Judges: how to run it in 60 seconds**

```powershell
git clone https://github.com/afei8732-hub/epitaph.git; cd epitaph
npm ci
npm start          # opens http://127.0.0.1:4318
# in the UI, scan: fixtures/haunted-sample
```

No login, no API key, no network access after install. The fixture is a tiny TypeScript repo with a
known body count (`fixtures/haunted-sample/EXPECTED.json`), so the result is reproducible.

## Inspiration

Every repo has a graveyard: exports nobody imports, modules nobody reaches. The tools that find them
print a list, and a list of 74 dead symbols is homework, not a decision. We wanted the cleanup
artefact to be *a place you can walk through* — because spatial memory and one good line of cemetery
wit do more for a team review than a CSV.

## What it does

Epitaph scans a JavaScript/TypeScript repository and builds a graveyard:

- **Tombstones** for unreferenced exports, orphan modules, and unused dependencies — each with the
  file, line, cause of death, confidence, and a deterministic epitaph.
- **A graveyard score** (0–100) that says how much of the repo is actually alive, weighted by bytes.
- **Filters and search** so a 400-grave yard becomes "just this folder, just the certain ones".
- **Séance mode**: candlelight dims the living chrome and lights the graves — cosmetic only, and
  removable with `?plain=1` so the tool stays fully usable and accessible.
- **Burial plan**: a unified diff proposing removals that you review and `git apply` yourself.
  Epitaph never deletes, moves, or rewrites your code. Read-only by construction.

## How we built it

Kiro wrote the code against a spec we wrote for Kiro. Two specs — `graveyard-engine` (11 EARS
requirements) and `haunted-atlas-ui` (9 EARS requirements) — each with a design document and a
numbered task list; three steering docs that fix the voice, the stack, and the file boundaries; four
hooks that run real checks; and a stdio MCP server that lets the agent query the scanner, the fixture
ground truth, and the canonical epitaph style guide mid-task.

The engine uses the TypeScript compiler API (via ts-morph), not regex: entry-point discovery,
import-graph BFS, conservative confidence for namespace/re-export opacity and framework conventions,
plus git enrichment for age. Property-based tests (fast-check) cover determinism, sort idempotence,
report validity, and reachability monotonicity.

## Challenges

- **False positives are fatal to trust.** A dead-code tool that names live code gets uninstalled. We
  made type-only imports count as usage, downgraded namespace-only and lifecycle-looking names to
  “uncertain”, and never report exports inside orphan modules twice.
- **Spooky without breaking accessibility.** Atmosphere is CSS-only, `aria-hidden`, and disabled
  under `prefers-reduced-motion`; every mode keeps AA contrast; `?plain=1` removes the costume
  entirely. The costume had to *enhance* the data, per the category brief.
- **A demo that cannot fail to build.** No bundler, no front-end framework, system fonts only: the
  app is `node src/server.mjs` plus static files.

## Accomplishments we're proud of

- Findings are byte-stable: same repo → same ids → same epitaphs → same screenshots.
- The fixture contract (`EXPECTED.json`) makes the core claim testable by anyone in one command.
- Burial is a patch, not a button. Safety is the product.
- A real, readable UI that is also a costume — not a proof of concept wearing a sheet.

## What we learned

Spec-driven work front-loads the thinking: writing 20 EARS requirements forced us to decide
confidence semantics *before* code, which is exactly where dead-code tools usually go wrong. Hooks
turned “remember to run the tests” into a property of the editor. MCP was the difference between an
agent guessing the fixture’s expected output and asking for it.

## What's next

`.gitignore` semantics, per-folder scoring, a “resurrection” view for code that is only used in
tests, and a VS Code-style inline gutter once the report is stable. Python/Go parsers behind the same
report schema.


# How Kiro was used

Judges score this explicitly (Technological Implementation, 20%).

## 1. Surface: Kiro IDE — non-interactive (headless) session

This build ran as a **non-interactive Kiro IDE session** (`sess_209a01cc-6f1f-4474-a2c9-5c7e73453f4e`)
on Linux, with the workspace rooted at `/root/hackathons/kiroween-2026`. Kiro read the steering and
specs at session start and executed every task group in order, committing after each milestone.

The session was headless: no human watched the terminal; Kiro decided when each task was verified,
ticked the checkbox, and moved on. This is the Kiro CLI/IDE non-interactive mode — the same surface
used for CI-style agent runs and Kiro Crew worker agents.

## 2. Specs: requirements, design, tasks

Two specs drove every code decision:

- **`graveyard-engine`** — 11 EARS requirements, a design document with the graph algorithm,
  confidence rules, epitaph constraints, and a schema contract, and 12 numbered task groups.
- **`haunted-atlas-ui`** — 9 EARS requirements, a design document with state machine, filter
  semantics, and a11y acceptance criteria, and 10 numbered task groups.

Each task group ends with a `Verify:` command. Kiro ran the command, checked the output, and only
ticked `[x]` on passing. No task was ticked without passing its verification.

The specs settled decisions that agents typically re-litigate at every task: the confidence
downgrade regex (`loader|action|use[A-Z]`), id stability (SHA-256 of kind+file+symbol, no
timestamps), the `reExportOpacity` warning, and the `?plain=1` accessibility escape hatch.

## 3. Steering docs (`.kiro/steering/`)

Three steering files were loaded at session start and enforced throughout:

- **`product.md`** — audience, the "no shame" copy rule (epitaphs mock code, never coders), the
  demo narrative, and the hard limits (read-only, no LLM at runtime, no telemetry).
- **`tech.md`** — `localhost:127.0.0.1` only, no build step for the front end, read-only scanner
  (no `writeFile` in `src/scanner/**`), `node:test` + fast-check PBT, 60 s wall budget.
- **`structure.md`** — ownership boundaries (`src/scanner/**` has no UI knowledge; `public/**`
  imports no scanner internals), file naming conventions, and the explicit "never add `/.kiro` to
  `.gitignore`" rule.

Steering prevented several natural agent drifts: adding an `esbuild` bundler step (blocked by
tech.md), generating a `type: "commonjs"` package (blocked), and writing back-end logic into
`app.js` (blocked by structure.md's ownership table).

## 4. Hooks (`.kiro/hooks/`)

| Hook | Trigger | Script | Concrete effect |
|---|---|---|---|
| `guard-kiro-visibility.kiro.hook` | `.gitignore` edited | `scripts/check-kiro-tracking.mjs` | Prevented `.kiro/` from being added to `.gitignore` — a Kiroween disqualifier |
| `scanner-contract-tests.kiro.hook` | scanner or test file saved | `npm test` (node:test suite) | Ran the full test suite on every scanner edit; caught an id-stability regression during task 6 |
| `secret-screen.kiro.hook` | key-like file created | `scripts/check-secrets.mjs` | Screened every new file with a credential pattern before it could be committed |
| `sync-spec-tasks.kiro.hook` | agent session ends | Kiro prompt to tick verified tasks + append `BUILD_LOG.md` | Kept `tasks.md` checkboxes truthful and produced the build evidence log |

The hooks call scripts that exit non-zero on failure — they are not decorative banners.

## 5. MCP server (`mcp/graveyard-mcp.mjs`)

A stdio MCP server configured in `.kiro/settings/mcp.json` exposed three tools:

| Tool | What it returns |
|---|---|
| `epitaph_scan` | The current scan report from the running server |
| `epitaph_fixture_expected` | `fixtures/haunted-sample/EXPECTED.json` ground truth |
| `epitaph_style_guide` | `docs/EPITAPH_STYLE.md` canonical copy rules |

The fixture contract tool was essential during task 10: Kiro asked "what does the fixture expect?"
and got the exact set of `(kind, file, symbol)` tuples, then fixed the scanner until `npm run scan`
matched them exactly — without reading five files and guessing.

The style guide tool kept every generated epitaph inside the ≤ 96-char, no-banned-phrase
constraint without Kiro re-reading `EPITAPH_STYLE.md` from scratch every iteration.

## 6. Property-based testing (fast-check)

Properties specified in `graveyard-engine/design.md` §8 and enforced in `test/`:

- **Epitaph determinism**: same finding id → same text, 100 runs (found a `Math.random` left in
  a template during development).
- **Id stability**: shuffled input order → identical id set (caught a sort-before-hash bug).
- **`isValidReport` over arbitrary finding lists**: JSON round-trip deep equality (caught a
  `Set`→`Array` serialization gap).
- **Reachability monotonicity**: adding an import edge never grows the dead set.
- **Path normalisation round-trip**: any relative POSIX path survives `report → parse → report`.

Unit tests would have missed the shuffle bug because they always pass findings in creation order.

## 7. What differed from vibe coding

Working from specs:
- Confidence semantics (high vs medium) were decided in `design.md` §7 before any classifier code
  existed. No mid-task refactor when the UI started showing too many "uncertain" badges.
- The JSON contract (`isValidReport`, `SCHEMA_VERSION`, finding schema) was fixed in the engine spec
  before the UI spec referenced it. No negotiation between modules.
- The "never report an unreferenced-export inside an orphan module" rule (task 6.4) came from the
  spec; without it, every orphan would have generated spurious duplicate findings.

The build took one pass: 22 task groups, 119 tests, zero spec rewrites after engine task 1.

# Originality and disclosure

- All application code, specs, hooks, MCP server, UI, and fixture were written during the Kiroween
  2026 Submission Period for this project.
- Third-party libraries: `ts-morph` (MIT), `fast-check` (MIT), Node.js standard library. No starter
  template, no pre-existing project code, no copied UI kit.
- Assets: all visuals are CSS/SVG authored here; system fonts only; no trademarks, no third-party
  images, no music (the video uses narration and, if desired, an original ambient tone).
- No secrets, no API keys, no telemetry, no public ports.

# Compliance checklist

See [`RULES_NOTES.md`](./RULES_NOTES.md) §8. The short version:

- [ ] Repo public, MIT visible in About, `/.kiro` committed and **not** ignored (`npm run check:kiro`).
- [ ] Clean-clone install verified on Windows (`npm ci && npm start`, CLI, MCP).
- [ ] Video < 3:00, public on YouTube, shows the app working on Windows, no unlicensed assets.
- [ ] Category = Costume Contest; Best Demo considered automatically; Blog/Social only if actually posted.
- [ ] “How Kiro was used” above filled in with real evidence, not adjectives.
- [ ] Human has personally reviewed every claim and pressed Submit.
