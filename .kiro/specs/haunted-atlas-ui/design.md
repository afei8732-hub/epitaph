# Design — Haunted Atlas UI

## 1. Overview

A single-page, build-free atlas. The haunted layer is CSS and deterministic layout; the data
layer is one JSON report. Removing the atmosphere (`?plain=1`) leaves a fully working dead-code
browser, which is the accessibility escape hatch *and* the proof that the costume enhances
function instead of replacing it.

```text
GET /                → public/index.html
GET /api/report      → Report            (engine spec)
POST /api/scan       → Report            (engine spec)
POST /api/burial     → { patch, files }  (this spec, read-only)

public/app.js            orchestrator: fetch → state → render → events
public/state.mjs         state shape, reducers, URL-hash <-> state
public/filter.mjs        pure filter + search index
public/views/graveyard-view.mjs   renderRows(report, state) -> HTML string
public/views/tombstone-view.mjs   tombstoneTemplate(finding) -> HTML string
public/views/detail-view.mjs      DOM dialog, focus trap
public/views/burial-view.mjs      selection + patch preview + download
public/lib/escape.mjs    escapeHtml(), hashToUnit() — the only string-safety helpers
public/lib/dom.mjs       el(), on(), announce()
```

No module may exceed ~200 lines. Nothing imports from `src/scanner/*`; the API is the seam.

## 2. State

```js
{
  report: Report | null,
  status: 'loading' | 'ready' | 'scanning' | 'offline' | 'error',
  error: string | null,
  filters: { q: '', kinds: Set<string>, uncertainOnly: false },
  page: 0,                 // 0-based, 120 tombstones per page
  selected: Set<string>,   // finding ids for burial
  detailId: string | null,
  seance: boolean,
  plain: boolean
}
```

Rules: state is mutated only through `setState(patch)`; render is a pure function of state plus
report; URL hash persists `q`, `kinds`, `page`, `seance`, `plain` (never `selected`). A new report
resets `page` and `selected`, keeps filters.

## 3. Rendering strategy

- Rows and tombstones are produced by **pure functions returning escaped HTML strings**, then
  inserted in one `innerHTML` assignment per page. This is the single templated path allowed by
  tech steering; every interpolation goes through `escapeHtml` and a test asserts `<script>` and
  attribute-breaking payloads are neutralised.
- The detail dialog, selection toolbar, and toasts are built with `document.createElement` +
  `textContent` (no HTML strings).
- Rendering is scheduled with `requestAnimationFrame` and is skipped when state is unchanged.

## 4. Visual system

| Token | Value | Use |
|---|---|---|
| `--ink` | `#0a0910` | page ground |
| `--ink-raised` | `#14111d` | panels |
| `--bone` | `#e9e3d6` | primary text |
| `--bone-dim` | `#b7ae9f` | secondary text (≥ 4.5:1 on ink) |
| `--moss` | `#8fb99b` | alive/positive accents |
| `--ember` | `#ff8a4c` | warnings, uncertain |
| `--ectoplasm` | `#86f0c6` | links, focus-adjacent accents |
| `--focus` | `#ffd166` | focus ring (≥ 3:1 on all surfaces) |

Type: display serif (`Iowan Old Style`, `Palatino`, `Georgia`) for headings + epitaphs; system sans
for body; system mono for paths and IDs. Nothing is downloaded.

Tombstone: a rounded-top stone (`border-radius: 50% 50% 4px 4px / 28% 28% 4px 4px`) on a soil
mound, with a thin moss line. Height = `112px + hashToUnit(id) * 28px` (deterministic ±12%),
rendered as an inline CSS custom property. Kind is encoded by silhouette + engraved glyph:
unreferenced export = cross, orphan module = broken arch, unused dependency = leaning stone.
Hover raises the stone 2 px; focus draws the ring; no looping animation except the optional
candle glow.

Atmosphere: one `body::before` fog gradient (very low opacity, 60 s drift), one `body::after`
vignette, a `.candle` element in the header with a 3 s flicker. All are `aria-hidden`,
`pointer-events:none`, and disabled under `prefers-reduced-motion` or `?plain=1`.

## 5. Interaction specification

| Action | Result |
|---|---|
| Load | fetch health + report, render, focus stays at top |
| `/` | focus search |
| `j` / `k` | move focus to next/previous tombstone (roving tabindex) |
| `Enter` / `Space` on stone | open detail dialog |
| `Esc` | close dialog, restore focus; second `Esc` clears search |
| `s` | toggle séance |
| `?` | open keyboard/help panel |
| Type in search | 120 ms debounce, filter, announce "N graves" |
| Click kind chip | toggle kind, OR semantics, update hash |
| Show more | `page += 1`, append next 120, keep scroll |
| Select checkbox on stone | add id to `selected`, show burial toolbar |
| Prepare burial | POST `/api/burial` with `{ids}` → preview dialog |

Empty states are distinct: no report yet, zero findings, filters hide everything, server offline.
Each has one primary action.

## 6. Burial plan endpoint (read-only)

`POST /api/burial` body `{ids: string[]}` (≤ 200 ids, 16 KiB):

1. Same-origin + JSON checks as `/api/scan`.
2. Resolve ids against the **latest in-memory report only**; unknown ids → 400. This prevents
   arbitrary path input.
3. For each finding, read the file and locate the exported declaration's line range with
   `ts-morph`. Orphan modules become whole-file deletions.
4. Emit a standard unified diff (`--- a/<path>`, `+++ b/<path>`, `@@` hunks, `-` lines) with a
   leading comment block: tool name, scan timestamp, finding count, and "review before applying".
5. `confidence: 'medium'` ids must carry `{acknowledgeUncertain: true}` or the request is rejected.
6. Return `{patch, files, skipped[]}`; never write to disk.

Verification test: copy `fixtures/haunted-sample` to `os.tmpdir()`, init a git repo, commit,
generate a patch for the expected findings, write it to the temp repo, run
`git apply --check` → must succeed; the original fixture must be byte-identical afterwards.

## 7. Accessibility checklist (must pass before ticking tasks)

- [ ] Tab order: skip link → brand → scan form → filters → grid → dialog → footer.
- [ ] One `h1`; heading levels never skip; each file group is an `h3` under the graveyard `h2`.
- [ ] Tombstone accessible name: `"<symbol|file>, <kind>, <confidence>"`; epitaph is `aria-describedby`.
- [ ] Decorative SVG/atmosphere `aria-hidden="true"`; no `aria-label` on non-interactive divs.
- [ ] Focus trap in dialog; `Escape` closes; focus restored; no focus loss on re-render.
- [ ] Live regions: one for scan status, one for result count, one for copy confirmations.
- [ ] Contrast verified in séance + plain + `prefers-contrast: more`.
- [ ] Zoom 200% at 360 px width: no horizontal scroll for content, controls reachable.
- [ ] Reduced motion: no drift/flicker/rise; state changes still visible.
- [ ] Screen-reader pass (NVDA on Windows) over: scan → filter → open detail → copy path → close.

## 8. Performance

- Precompute a lowercase `haystack` per finding (symbol + file + cause + epitaph) once per report.
- Filter is a single `Array.filter` over the precomputed index; 500 findings → < 5 ms expected.
- Cap DOM at 120 tombstones per page; "show more" appends.
- Debounce 120 ms; cancel stale renders by comparing a render token.
- No layout thrash: no reads of `offsetHeight` in render; use CSS custom properties only.

## 9. Tests (node:test, no browser required)

| Test | What it proves |
|---|---|
| `test/escape.test.mjs` | `<script>`, `"` `'` `&` payloads cannot break out of attributes/text |
| `test/filter.test.mjs` | kind OR semantics, case-insensitivity, uncertain filter, empty result |
| `test/urlstate.test.mjs` | hash round-trip, unknown params ignored, no crash on junk hash |
| `test/tombstone.test.mjs` | deterministic height from id, all four kinds render, unknown kind neutral |
| `test/burial.test.mjs` | patch applies in temp repo, original untouched, medium-confidence rejected |
| `test/server.test.mjs` | endpoint auth/confinement reused from engine spec |
| Manual | a11y checklist §7 + screen reader + 200% zoom |

## 10. Decisions

- **HTML strings for the grid, DOM nodes for interaction** — the grid is 500 rows of static data;
  string building is fast and unit-testable. Interaction needs events and focus, so it uses DOM.
- **Deterministic stone height from `id`** — visual variety that is stable across reloads, screenshots,
  and the video; no `Math.random`.
- **Burial as a patch, not a command** — the product's trust story. A server endpoint is acceptable
  because it still writes nothing; the browser cannot read the repo directly.
- **No framework** — a demo that cannot fail to build is worth more than ergonomics; the whole client
  is ~600 lines.

## 11. Definition of done

`npm start` + fixture scan renders a populated, keyboard-navigable graveyard; `?plain=1` still works;
`npm test` green; WCAG AA contrast checked; burial patch applies in a temp repo; no console errors;
zero network calls beyond same-origin `/api/*`.
