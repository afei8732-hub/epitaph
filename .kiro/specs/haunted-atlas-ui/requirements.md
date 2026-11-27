# Requirements — Haunted Atlas UI

## Introduction

The atlas is the part judges see first: a graveyard where every tombstone is one dead
symbol. It must be **unforgettable as a costume** and **boringly reliable as a tool** — the
spooky layer decorates real scan data, never replaces it. The UI is dependency-free, served
from `public/`, and consumes only the report JSON defined by the `graveyard-engine` spec.

## Glossary

- **Report** — scan output (`schemaVersion 1.0.0`) from `/api/report` or `/api/scan`.
- **Plot** — the visual slot for one finding.
- **Tombstone** — the card rendering a finding: symbol, kind, file, epitaph, confidence.
- **Séance mode** — a toggle that dims living chrome and lights only the graves (cosmetic; data unchanged).
- **Burial plan** — a human-readable `git apply`-able patch *text* proposing removals; never auto-applied.

## Requirement 1: Load and render a report

**User Story:** As a developer, I want the graveyard to appear from a real scan, so that the tool is immediately useful.

### Acceptance Criteria

1. WHEN the page loads, THE SYSTEM SHALL fetch `/api/health` and `/api/report` and render the
   report without requiring a click.
2. WHEN the report has zero findings, THE SYSTEM SHALL show an empty state that explains why the
   yard is empty and how to scan a repo.
3. IF the report is missing, malformed, or `schemaVersion` is unknown, THEN THE SYSTEM SHALL show
   a recoverable error panel with the reason and keep the scan form usable.
4. WHEN a scan is in progress, THE SYSTEM SHALL disable the submit control and announce progress
   through an `aria-live="polite"` status region.
5. THE SYSTEM SHALL NOT crash on unknown `kind` values; it SHALL render them with a neutral
   headstone and a "curious remains" label.
6. WHEN the report contains `warnings`, THE SYSTEM SHALL list them in a collapsed, labelled
   disclosure — warnings never block the graveyard.

## Requirement 2: The graveyard

**User Story:** As a developer, I want dead code laid out spatially, so that I can scan a large result set at a glance.

### Acceptance Criteria

1. THE SYSTEM SHALL render one tombstone per finding, grouped by file (a file is a row of plots).
2. THE SYSTEM SHALL show on each tombstone: symbol (or file name for orphan modules), kind label,
   file path, line when known, confidence, and the epitaph.
3. THE SYSTEM SHALL order rows by kind (`orphan-module` first), then file path; within a row by line.
4. WHEN findings exceed 120, THE SYSTEM SHALL paginate or window so that no more than 120
   tombstones are in the DOM at once, with visible "show more" controls.
5. WHEN two findings share a file, THE SYSTEM SHALL group them under one visible file heading.
6. THE SYSTEM SHALL encode kind redundantly — label text plus a distinct headstone silhouette —
   so colour is never the only signal.
7. WHEN a finding has `confidence: 'medium'`, THE SYSTEM SHALL mark it visibly as "uncertain"
   and explain why in the detail view.

## Requirement 3: Filter and search

**User Story:** As a developer with 400 findings, I want to narrow the yard to what I can act on today.

### Acceptance Criteria

1. WHEN the user types in the search field, THE SYSTEM SHALL filter by symbol, file, epitaph, and
   cause, case-insensitively, debounced by 120 ms.
2. WHEN the user selects a kind filter, THE SYSTEM SHALL show only that kind; multiple selections
   OR together, and "all" resets.
3. WHEN the user toggles "uncertain only", THE SYSTEM SHALL show only `confidence: 'medium'` findings.
4. WHEN filters hide every finding, THE SYSTEM SHALL show a distinct "nothing in these plots" state
   with a one-click reset.
5. THE SYSTEM SHALL reflect the active filter count in the results heading and in the URL hash
   query (`#kind=orphan-module&q=attic`) so a view can be shared by copying the URL.
6. THE SYSTEM SHALL keep filter state when a new scan completes, and re-apply it.
7. WHEN the user presses `/`, THE SYSTEM SHALL focus the search field unless a text input is focused.

## Requirement 4: Tombstone detail

**User Story:** As a developer, I want the evidence behind a grave, so that I can decide whether to act.

### Acceptance Criteria

1. WHEN a tombstone is activated (click, `Enter`, or `Space`), THE SYSTEM SHALL open a detail panel
   with: full path, line, bytes, confidence, `cause`, `lastTouched`, the stable `id`, and the epitaph.
2. THE SYSTEM SHALL display the evidence sentence without truncation and let the user copy the path
   with a button that reports success via `aria-live`.
3. WHEN the detail panel is open, THE SYSTEM SHALL trap focus inside it, close on `Escape`, and
   restore focus to the originating tombstone.
4. THE SYSTEM SHALL label the panel as a modal dialog (`role="dialog"`, `aria-modal="true"`,
   `aria-labelledby`).
5. THE SYSTEM SHALL offer "copy symbol name" and "copy file:line" actions with visible feedback.

## Requirement 5: Camera and séance mode

**User Story:** As a viewer, I want the graveyard to feel haunted without losing the information.

### Acceptance Criteria

1. THE SYSTEM SHALL provide a "Séance" toggle that dims non-grave chrome and raises a soft
   candlelight vignette; the toggle state SHALL be announced and persisted in `localStorage`.
2. WHEN `prefers-reduced-motion: reduce` is set, THE SYSTEM SHALL disable fog drift, candle flicker,
   and tombstone rise animations; the séance toggle SHALL still change lighting instantly.
3. THE SYSTEM SHALL animate tombstones on first paint only (staggered ≤ 400 ms total), never on filter.
4. THE SYSTEM SHALL keep text contrast ≥ 4.5:1 and large-text contrast ≥ 3:1 in every mode,
   verified by computed styles in a test.
5. THE SYSTEM SHALL allow the atmosphere layer to be removed entirely (`?plain=1`) and remain fully
   functional.

## Requirement 6: Burial plan (read-only safety)

**User Story:** As a developer, I want a reviewable patch instead of a delete button, so that the tool can never break my repo.

### Acceptance Criteria

1. WHEN the user selects findings and clicks "Prepare burial", THE SYSTEM SHALL generate a unified
   diff **text** proposing removal of only those exported declarations (or whole orphan files),
   plus a header comment naming Epitaph and the scan id.
2. THE SYSTEM SHALL present the plan in a scrollable `<pre>` with a "Download .patch" action that
   creates a Blob — no server write, no repository mutation.
3. THE SYSTEM SHALL state, in the plan header and in the UI, that Epitaph never applies changes and
   the user must review and `git apply` themselves.
4. WHEN a selected finding is `confidence: 'medium'`, THE SYSTEM SHALL require an explicit
   confirmation checkbox before including it.
5. IF patch generation fails, THEN THE SYSTEM SHALL show the error, keep the selection, and never
   fall back to deleting or rewriting files.
6. WHEN the UI requests a plan from `POST /api/burial`, THE SYSTEM SHALL accept only finding ids
   present in the latest in-memory report, at most 200 of them, and SHALL reject unknown ids,
   cross-origin requests, and non-JSON bodies with a 4xx JSON error.
7. WHEN a requested finding has `confidence: 'medium'`, THE SYSTEM SHALL reject the request unless
   the client explicitly acknowledges the uncertainty.

## Requirement 7: Accessibility and keyboard

**User Story:** As a keyboard or screen-reader user, I want the whole graveyard usable, because "spooky" is not an excuse.

### Acceptance Criteria

1. THE SYSTEM SHALL be fully operable with keyboard only: skip link, scan form, filters, tombstone
   grid (roving tabindex or real buttons), dialog, and download.
2. THE SYSTEM SHALL expose landmarks (`header`, `main`, `footer`), one `h1`, and heading order
   without skips.
3. THE SYSTEM SHALL give every tombstone an accessible name of the form
   `<symbol|file>, <kind>, <confidence>` and hide purely decorative SVG from the a11y tree.
4. WHEN focus moves, THE SYSTEM SHALL keep a visible focus indicator with ≥ 3:1 contrast.
5. THE SYSTEM SHALL announce result counts and filter changes via `aria-live="polite"` exactly once
   per change (no chatter).
6. THE SYSTEM SHALL support `?plain=1` (no atmosphere) and browser zoom to 200% without clipping
   data or losing controls.
7. THE SYSTEM SHALL respect `prefers-contrast: more` by disabling translucency on text surfaces.

## Requirement 8: Performance and state

**User Story:** As a judge on a laptop, I want it to feel instant, so that the demo never stalls.

### Acceptance Criteria

1. WHEN the report contains 500 findings, THE SYSTEM SHALL render the first screen in < 300 ms and
   keep filter keystrokes under 50 ms.
2. THE SYSTEM SHALL perform filtering in a pure function over a precomputed index (no DOM reads per item).
3. THE SYSTEM SHALL show a skeleton/loading state rather than a blank page during scan or fetch.
4. THE SYSTEM SHALL make zero network requests after initial load except same-origin `/api/*`.
5. THE SYSTEM SHALL log no uncaught errors or unhandled rejections during the fixture demo.
6. WHEN the server is unreachable, THE SYSTEM SHALL keep the last rendered report (if any) and show
   a non-blocking offline banner.

## Requirement 9: Visual system

**User Story:** As a judge, I want a coherent, memorable look, so that the Design criterion is earned, not hoped for.

### Acceptance Criteria

1. THE SYSTEM SHALL use the documented token set (ink, bone, moss, ember, ectoplasm) and a single
   display serif + system sans pairing; no external font or CDN requests.
2. THE SYSTEM SHALL render each tombstone with a stone silhouette whose height varies deterministically
   from `finding.id` (stable across reloads), within ±12% of the base height.
3. THE SYSTEM SHALL show fog and candlelight as CSS-only layers with `pointer-events: none` and
   `aria-hidden="true"`.
4. THE SYSTEM SHALL remain legible and navigable at 360 px width (single column) and 1440 px width.
5. THE SYSTEM SHALL include an in-app "About this graveyard" panel stating: read-only, local-only, no
   telemetry, MIT licence, and how the epitaphs are generated.
