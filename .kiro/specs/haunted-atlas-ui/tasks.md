# Implementation Plan — Haunted Atlas UI

Prerequisite: `graveyard-engine/tasks.md` tasks 1–10 are done, so `/api/report` returns
`status:'complete'` for the fixture. Tasks below keep the page usable at every step.

## 1. Foundations

- [ ] 1.1 Create `public/lib/escape.mjs` with `escapeHtml(value)` (covers `& < > " '`) and `hashToUnit(id)` (FNV-1a → [0,1)).
- [ ] 1.2 Create `public/lib/dom.mjs` with `el(tag, props, children)`, `on(target, type, fn)`, and `announce(message, region)`.
- [ ] 1.3 Extract the current inline handlers from `public/app.js` into `public/state.mjs` (`initialState`, `setState`, `subscribe`) and keep the scaffold behaviour working.
- [ ] 1.4 Add `test/escape.test.mjs` (payloads `<script>`, `"><img onerror>`, quotes, unicode) and `test/urlstate.test.mjs`.
- [ ] 1.5 Verify: `node --test test/escape.test.mjs test/urlstate.test.mjs`.

_Requirements: 7.3, 9.1, 8.2_

## 2. Report ingestion and states

- [ ] 2.1 Replace `loadReport()` with a `loadReport()` + `render()` cycle driven by state; keep `/api/health` + `/api/report` fetches.
- [ ] 2.2 Implement state panel variants: loading skeleton, ready, scanning, empty (zero findings), filtered-empty, offline banner, malformed-report error.
- [ ] 2.3 Validate `schemaVersion === '1.0.0'` and `Array.isArray(findings)` before render; on mismatch show the error panel and keep the form enabled.
- [ ] 2.4 Announce load/scan/filter results exactly once through the polite live region.
- [ ] 2.5 Verify: manual — stop the server mid-load, reload (offline banner, last report kept), then restore.

_Requirements: 1.1–1.6, 8.3, 8.6_

## 3. Filtering and search

- [ ] 3.1 Create `public/filter.mjs`: `buildIndex(report)`, `applyFilters(index, filters)` (pure, returns `{items,total}`), `matchesQuery`.
- [ ] 3.2 Implement the 120 ms debounce, kind chips (OR semantics), "uncertain only" toggle, and reset control.
- [ ] 3.3 Persist `q`, `kinds`, `page`, `seance`, `plain` in `location.hash`; parse on load; ignore unknown keys.
- [ ] 3.4 Implement `/` shortcut and `Escape`-to-clear behaviour without hijacking text inputs.
- [ ] 3.5 Add `test/filter.test.mjs`: case-insensitivity, multi-kind OR, uncertain filter, epitaph/cause matching, empty result, 500-item timing sanity (< 50 ms).
- [ ] 3.6 Verify: `node --test test/filter.test.mjs`.

_Requirements: 3.1–3.7, 8.2_

## 4. Tombstone grid

- [ ] 4.1 Create `public/views/tombstone-view.mjs` with `tombstoneTemplate(finding)` returning escaped HTML: stone, glyph per kind, symbol/file, file path, line, confidence badge, epitaph.
- [ ] 4.2 Create `public/views/graveyard-view.mjs` with `renderGraveyard(items, state)` grouping by file, `h3` per file, one row per file, deterministic height via `--stone-h`.
- [ ] 4.3 Implement the 120-item page window with "Show more" (append, keep scroll) and a results count.
- [ ] 4.4 Add neutral rendering for unknown `kind` values and a visible "uncertain" marker for medium confidence.
- [ ] 4.5 Add `test/tombstone.test.mjs`: all four kinds, unknown kind, deterministic height, escaping, accessible-name fields present.
- [ ] 4.6 Verify: `node --test test/tombstone.test.mjs` and a manual scan of the fixture.

_Requirements: 2.1–2.7, 9.2_

## 5. Detail dialog

- [ ] 5.1 Create `public/views/detail-view.mjs`: `role="dialog"`, `aria-modal`, labelled heading, focus trap, `Escape` closes, focus restore.
- [ ] 5.2 Render id, path, line, bytes, confidence, `cause`, `lastTouched`, epitaph, and copy buttons ("path", "file:line", "symbol").
- [ ] 5.3 Wire roving tabindex + `j`/`k`/`Enter`/`Space` navigation in the grid without breaking native button semantics.
- [ ] 5.4 Verify: keyboard-only pass (no mouse), then NVDA smoke test on Windows; record both in `docs/BUILD_LOG.md`.

_Requirements: 4.1–4.5, 7.1–7.4_

## 6. Séance mode and atmosphere

- [ ] 6.1 Add the séance toggle (persisted), candle element, fog gradient, and vignette layers with `aria-hidden` + `pointer-events:none`.
- [ ] 6.2 Implement first-paint rise animation (≤ 400 ms total stagger) and disable all motion under `prefers-reduced-motion` and `?plain=1`.
- [ ] 6.3 Implement `?plain=1` so atmosphere is removed but the graveyard, filters, dialog, and burial plan all still work.
- [ ] 6.4 Verify: toggle OS reduced-motion, reload, confirm no transform animations; check `?plain=1` end-to-end.

_Requirements: 5.1–5.5, 9.3_

## 7. Burial plan

- [ ] 7.1 Create `public/views/burial-view.mjs`: per-stone selection checkbox, toolbar with count, "Prepare burial", preview dialog with `<pre>`, "Download .patch" via Blob, and the never-applied disclaimer.
- [ ] 7.2 Add `POST /api/burial` to `src/server.mjs`: same-origin + JSON + 16 KiB cap, ids resolved against the latest report only, ≤ 200 ids, reject medium-confidence without `acknowledgeUncertain`.
- [ ] 7.3 Add `src/burial.mjs` with `buildPatch(root, findings, {acknowledgeUncertain})` using `ts-morph` to locate declaration ranges and emit unified diff text; orphan modules become whole-file deletions. No writes anywhere.
- [ ] 7.4 Trigger the "uncertain" confirmation checkbox when any selected finding is medium confidence; disable submit until acknowledged.
- [ ] 7.5 Add `test/burial.test.mjs`: copy fixture to a temp git repo, commit, request a patch, `git apply --check` succeeds, original fixture hash unchanged, unknown id → 400, medium id without ack → 400.
- [ ] 7.6 Verify: `node --test test/burial.test.mjs`.

_Requirements: 6.1–6.7, 8.4_

## 8. Accessibility hardening

- [ ] 8.1 Confirm landmarks, single `h1`, heading order, skip link, and focus-visible ring (`--focus`, ≥ 3:1) across all states.
- [ ] 8.2 Give every interactive element an accessible name; hide decorative SVG/atmosphere from the a11y tree.
- [ ] 8.3 Implement `prefers-contrast: more` (opaque text surfaces) and test 200% zoom at 360 px width.
- [ ] 8.4 Verify contrast programmatically (compute styles or a one-off script) for séance, plain, and high-contrast; record ratios in `docs/BUILD_LOG.md`.
- [ ] 8.5 Verify with keyboard only and NVDA: scan → filter → open detail → copy path → close → prepare burial → download.

_Requirements: 7.1–7.7, 9.4_

## 9. Visual polish

- [ ] 9.1 Finish the stone silhouettes per kind (cross, broken arch, leaning stone) with engraved glyphs; keep them CSS/SVG only.
- [ ] 9.2 Tune spacing, row rhythm, and the file-group headings so a 1440 px and a 360 px layout both read well.
- [ ] 9.3 Add the "About this graveyard" panel (read-only, local-only, no telemetry, MIT, epitaph generation explanation) and a `?` help panel with the keyboard map.
- [ ] 9.4 Verify: screenshot at 360/768/1440 px; ensure no external requests (devtools network tab).

_Requirements: 9.1–9.5_

## 10. End-to-end pass and handoff

- [ ] 10.1 Run the full fixture demo on Windows: `npm ci`, `npm start`, scan `fixtures/haunted-sample`, exercise every control.
- [ ] 10.2 Confirm zero console errors and zero non-`/api` network requests.
- [ ] 10.3 Paste the verification transcript into `docs/BUILD_LOG.md` and tick the UI spec boxes.
- [ ] 10.4 Update `README.md` screenshots section with two captures (séance on, `?plain=1`).
- [ ] 10.5 Verify: `npm test` and `npm run check` both pass.

_Requirements: 1.1–9.5, 11.1_
