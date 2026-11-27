---
inclusion: always
---

# Structure steering — Epitaph

## Tree (current scaffold)

```text
epitaph/
├── .kiro/                       # MUST stay committed (Kiroween rule)
│   ├── hooks/                   # 4 *.kiro.hook automations
│   ├── settings/mcp.json        # launches the Epitaph MCP server
│   ├── specs/
│   │   ├── graveyard-engine/    # requirements.md · design.md · tasks.md
│   │   └── haunted-atlas-ui/    # requirements.md · design.md · tasks.md
│   └── steering/                # product.md · tech.md · structure.md (this file)
├── bin/epitaph.mjs              # CLI: `epitaph scan [path] [--json file]`
├── docs/
│   ├── EPITAPH_STYLE.md         # canonical copy rules (served via MCP)
│   └── BUILD_LOG.md             # hook-appended evidence trail
├── fixtures/haunted-sample/     # known-dead-code repo + EXPECTED.json
├── mcp/graveyard-mcp.mjs        # stdio MCP server (3 tools, no deps)
├── public/                      # index.html · styles.css · app.js · favicon.svg
├── scripts/
│   ├── check-kiro-tracking.mjs  # rule guard: .kiro present, tracked, not ignored
│   └── check-secrets.mjs        # tracked-file secret screen
├── src/
│   ├── scanner/                 # engine: parsing, graph, findings, epitaphs
│   └── server.mjs               # static server + JSON API
├── test/                        # node:test suites (unit + fast-check PBT)
├── README.md · LICENSE · SUBMISSION.md · VIDEO_SCRIPT.md · RULES_NOTES.md
└── package.json
```

## Ownership boundaries

| Area | Owner | Rule |
|---|---|---|
| `src/scanner/**` | `graveyard-engine` spec | No UI knowledge, no HTML, no writes. |
| `public/**` | `haunted-atlas-ui` spec | No scanner imports; consume report JSON only. |
| `src/server.mjs` | engine spec (API) + UI spec (assets) | Keep routing table at the top of the file. |
| `.kiro/**` | spec author (human) | Kiro may tick checkboxes in `tasks.md`, never rewrite requirements silently. |
| `fixtures/**` | tests | Change fixture ⇒ update `EXPECTED.json` in the same commit. |

## Where new code goes

- A new finding kind → `src/scanner/findings.mjs` + schema docs in the engine `design.md` + fixture.
- A new epitaph template → `src/scanner/epitaph.mjs` only, and it must satisfy `docs/EPITAPH_STYLE.md`.
- A new UI view → `public/views/<name>.mjs`, exporting `render(state) -> string` plus a
  `mount(root, state)` only if interaction is needed.
- A new endpoint → `src/server.mjs`, same-origin + JSON-only + explicit cap, documented in README.
- A new hook → `.kiro/hooks/<verb>-<subject>.kiro.hook`, and it must call a script that exists
  and exits non-zero on failure. No decorative hooks.

## Naming and style

- Files: kebab-case; scanner modules `noun.mjs` (`graph.mjs`, `epitaph.mjs`), views `noun-view.mjs`.
- Functions: verbs (`scanProject`, `buildModuleGraph`, `classifyFindings`, `renderTombstone`).
- Findings: `kind` strings are kebab-case and part of the public schema — never rename without a
  `SCHEMA_VERSION` bump.
- CSS: custom properties in `:root`, BEM-ish class names (`tombstone__epitaph`), no inline styles
  except CSS custom properties for per-item variation (tilt, plot position).
- Comments explain *why*; no commented-out code; no TODOs without a task id (`TODO(engine-4.2)`).

## Guard rails for Kiro

- Do not create a bundler, framework, or TypeScript build for the front end. It is intentionally
  dependency-free so the demo cannot fail to compile.
- Do not add `/.kiro` to `.gitignore`, ever. `.kiro/hooks/guard-kiro-visibility.kiro.hook` enforces it.
- Do not edit `EXPECTED.json` to make a failing scanner pass; fix the scanner or the fixture.
- Do not implement the whole product in one pass: follow `tasks.md` order, tick boxes, keep
  `docs/BUILD_LOG.md` current (the agent-stop hook appends the entry).
- Keep files under ~400 lines; split before adding a fourth responsibility to one module.
