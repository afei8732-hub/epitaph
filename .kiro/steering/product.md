---
inclusion: always
---

# Product steering — Epitaph

## One line

**Epitaph is a dead-code séance:** it reads a JavaScript/TypeScript repository, finds
exports nobody imports and modules nobody reaches, and lays each one out as a tombstone
in a haunted graveyard with a deterministic epitaph.

## The problem (credible, specific)

Every codebase accumulates code that nothing calls. `knip`, `ts-prune` and IDE greys
already *report* it, but reports are easy to ignore: a list of 74 symbols is homework,
not a decision. Meanwhile deleting code feels risky, so the pile grows and every
refactor drags it along.

Epitaph's bet: **make dead code a place you can walk through.** Spatial memory, a
physical metaphor (tombstone = symbol, plot = file, row = module) and a memorable one-line
epitaph turn an abstract list into something a team can review together and act on.

## Who it is for

1. **Primary — a developer doing cleanup** on a TypeScript/JS repo (solo or on a small team),
   who wants a short, defensible list of things they can safely remove.
2. **Secondary — a reviewer/tech lead** who needs to share "here is what's dead" without
   accusing anyone; the graveyard is a shared artefact, not a blame tool.
3. **Tertiary — a curious judge** who runs it on a public repo in under two minutes and
   sees their own dead code wearing a headstone.

## Jobs to be done

- "Show me what's dead, ranked by confidence, with the evidence, so I can decide."
- "Let me filter to one folder/module so the list is actionable today."
- "Give me a diff-like burial plan I can review, not a delete button that fires immediately."
- "Don't touch my working tree. Don't phone home. Don't make me create an account."

## What "spooky" means here (and what it must never mean)

Spooky is **information design**, not decoration:

- a tombstone is the unit of dead code; epitaphs encode cause of death, age, last touch;
- a graveyard score (0–100) says how much of the repo is actually alive;
- a "séance" toggle dims the living world so only the dead are lit;
- candle-flicker, fog and serif type are atmosphere *around* readable data.

Hard limits:

- **Read-only.** Epitaph never deletes, moves, or rewrites the target repo. "Bury" produces a
  reviewable patch *text*; applying it is the human's job, in their own git.
- **No shame.** Copy targets the code, never the coder. No "legacy garbage", no "who wrote this".
- **Accessible by default.** Keyboard-complete, screen-reader-labelled, `prefers-reduced-motion`
  respected, AA contrast for all data; the spooky layer is removable without losing function.
- **Seasonal costume, year-round function.** Nothing in the product depends on it being October.

## Category fit — Costume Contest

The category demands "any app with a haunting UI that is polished and unforgettable…
spooky design elements that *enhance* the app's function." Epitaph is exactly that: the
haunting *is* the data model. We are not a to-do app wearing a sheet.

## Demo narrative (drives the 3-minute video)

1. Open on a real, messy repo → click **Hold the séance** → tombstones rise.
2. Filter to `src/scanner` → **exhume** one symbol → show its real usage evidence (zero references).
3. Toggle **candlelight** → confirm the data is still readable (a11y proof).
4. Download the **burial plan** → show it is a patch, not a deletion.
5. Cut to the spec/hooks/MCP panel: Kiro built this from `tasks.md`; the hook that ran tests.

## Non-goals (v1)

- No runtime LLM calls, no API keys, no accounts, no cloud, no telemetry, no upload.
- No auto-deletion, no auto-PR, no codemod engine.
- No Python/Go/Java parsing in v1 (the report schema is language-agnostic; the parser is not).
- No multi-repo dashboards, no historical trends database.

## Success metrics (self-check before submission)

- A cold clone runs `npm ci && npm start` and shows the graveyard in < 90 seconds on Windows.
- Fixture repo produces exactly the findings in `EXPECTED.json`.
- UI holds 500 tombstones without dropping below 50 fps on a laptop; filter response < 50 ms.
- Zero network requests after page load (verifiable in devtools).
- Every product claim in the video is reproducible from the repo.
