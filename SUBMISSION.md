# Devpost submission — working draft

> **Human-only actions:** registering on Devpost, creating the public repo, uploading the video,
> and pressing “Submit” are deliberately **not** automated by this repository. Fill the `<>`
> placeholders, verify every claim, then submit before **Dec 4, 2026, 2:00 pm PT**.

## Form fields

| Field | Value |
|---|---|
| Project name | **Epitaph** |
| Tagline (≤ 120 chars) | A dead-code séance: it finds the code nobody visits and gives every dead export a proper funeral. |
| Category | **Costume Contest** |
| Bonus categories | **Best Demo** (automatic — no extra step). Optional: Bonus Blog, Social Blitz — only if the human actually publishes during the Submission Period. |
| GitHub repo (public) | `<https://github.com/lou/epitaph>` — must show the MIT license in the About panel |
| Demo / app URL | `http://127.0.0.1:4318` after `npm ci && npm start` (runs locally; no public host by design) |
| Video | `<YouTube URL>` — public, **< 3:00**, recorded on Windows |
| Built with | Node.js, TypeScript compiler API (ts-morph), fast-check, vanilla ES modules, CSS, Kiro |
| Team | lou (solo) |

**Judges: how to run it in 60 seconds**

```powershell
git clone <repo-url>; cd epitaph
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

---

# How Kiro was used

Judges score this explicitly (Technological Implementation, 20%). Replace each `<>` with the real
detail after the build; keep it specific and verifiable.

## 1. Surfaces: IDE, CLI, and Kiro Crew

- **Kiro IDE** — primary surface: spec authoring, task execution, hook testing, UI iteration with the
  preview.
- **Kiro CLI** — batch/verification runs: `<e.g. “kiro-cli chat --agent engine-builder”>` to run the
  scanner suite without leaving the terminal.
- **Kiro Crew** — `<used for / not used for: e.g. parallel spec review by two agents>`.
- What differed: `<one or two sentences of real observation — context handling, speed, where each
  surface was better>`.

## 2. Custom agents

- `<Agent name>` — scope: `src/scanner/**` only; reads `graveyard-engine` spec + tech steering;
  `<impact: e.g. kept the engine free of UI drift across N tasks>`.
- `<Agent name>` — scope: `public/**`; refuses to import scanner internals; `<impact>`.
- Impact: `<quantify: tasks completed, rework avoided, review comments>`.

## 3. Agent hooks (`.kiro/hooks/`)

| Hook | Trigger | What it actually does | Why it mattered |
|---|---|---|---|
| `guard-kiro-visibility.kiro.hook` | `.gitignore` edited | runs `scripts/check-kiro-tracking.mjs` | Kiroween disqualifies entries that gitignore `.kiro`; this makes that mistake impossible |
| `scanner-contract-tests.kiro.hook` | scanner/test edit | runs `npm test` (unit + fast-check) | caught `<real regression>` before it reached the UI |
| `secret-screen.kiro.hook` | key-like file created | runs `scripts/check-secrets.mjs` | no credentials can drift into the public repo |
| `sync-spec-tasks.kiro.hook` | agent stops | asks the agent to tick only verified tasks and append to `docs/BUILD_LOG.md` | kept `tasks.md` honest and produced the build evidence judges can read |

Fill in: `<a concrete moment a hook changed the outcome>`.

## 4. Spec-driven development

- Structure: `requirements.md` in EARS (event/state/unwanted/optional), `design.md` with data model,
  algorithms, rejected alternatives, and property list, `tasks.md` with numbered checkbox groups and
  `_Requirements:_` traceability.
- Flow: requirements → design → tasks → **one task group at a time** → hook runs tests → tick boxes.
- Compared with vibe coding: `<what it changed — e.g. fewer rewrites, confidence semantics settled up
  front, UI and engine never fought over the JSON contract>`.
- `<a spec line that saved a bad decision>`.

## 5. Steering docs

- `product.md` — audience, read-only/no-shame limits, demo narrative; kept generated copy in voice.
- `tech.md` — localhost-only, no build step, read-only scanner, PBT requirements; prevented framework
  creep `<example>`.
- `structure.md` — ownership boundaries and the explicit “never gitignore `.kiro`” rule.
- Biggest difference: `<e.g. “the read-only rule in tech.md stopped an auto-fix feature that would
  have broken the trust story”>`.

## 6. MCP

- Server: `mcp/graveyard-mcp.mjs` (stdio, zero dependencies), configured in
  `.kiro/settings/mcp.json`.
- Tools: `epitaph_scan` (current report), `epitaph_fixture_expected` (ground truth),
  `epitaph_style_guide` (canonical copy rules from `docs/EPITAPH_STYLE.md`).
- Enabled: the agent could ask “what does the scanner currently return for the fixture?” and
  “which epitaphs are legal?” instead of reading five files and guessing. `<one concrete example>`
- Otherwise difficult/impossible: keeping generated copy inside style constraints while iterating on
  templates, and verifying UI work against live scan output rather than mock JSON.

## 7. Property-based testing

- Library: fast-check; properties in `graveyard-engine/design.md` §8.
- `<which property caught which bug — e.g. sort idempotence under duplicate symbols, or
  reachability monotonicity when adding an alias edge>`.
- Why unit tests missed it: the bugs live in *combinations* (duplicate ids, shuffled order, alias +
  cycle), not in single examples.

## 8. Kiro powers

- `<Power name>` — `<what best practice/tooling it bundled, and what it enabled>`.
- `<Power name>` — `<impact>`.
- If none were used, say so plainly; do not invent usage.

---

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
