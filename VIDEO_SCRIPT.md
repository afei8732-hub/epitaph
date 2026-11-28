# Demo video script — Epitaph (final cut 2:01, hard cap 3:00)

**Format:** real Chromium screen recording (1920×1080, 30 fps) + English voice-over
(edge-tts `en-US-GuyNeural`). No music, no licensed tracks. Burned-in captions for accessibility.
Show the real app; no mockups. The recorded platform is Linux/Chromium; the app itself is a
local Node server and is platform-neutral.

**Final cut:** `demo.mp4` — 121.2 s, H.264 1080p30 + AAC mono, burned-in captions.

**Before recording:** `npm ci && npm start`, fixture scanned once, browser zoom 100%,
`http://127.0.0.1:4318` in a clean window, terminal font ≥ 16px, notifications off, no personal
paths, no other tabs.

---

## 0:00–0:15 — Cold open

**Visual:** Close on the graveyard, one tombstone rising. Slow 4 px drift. Empty state behind it.
**On-screen:** `Epitaph — a dead-code séance` / `Kiroween 2026 · Costume Contest`
**Narration:**
> Every codebase has a graveyard. Exports nobody imports. Files nobody opens. We just built the cemetery.

## 0:15–0:45 — The problem, with evidence

**Visual:** Cut to `knip`-style wall of text (or Epitaph's own finding list in `?plain=1`): 74 rows,
then a terminal `grep` showing one "dead" symbol actually used in a comment. Overlay a 74-row list
shrinking into a graveyard grid.
**On-screen:** `A list is homework. A place is a decision.`
**Narration:**
> Existing tools find dead code, then hand you a list of seventy-four symbols. A list is homework.
> And naive tools lie: a name in a comment looks like a usage. Epitaph builds a real module graph from
> the TypeScript compiler API — entry points, imports, reachability — then lays what's left to rest.

## 0:45–1:35 — The séance (core demo)

**Visual:** Terminal: `npm run scan` → summary. Browser: type `fixtures/haunted-sample`, click
**Hold the séance**. Tombstones rise in a staggered wave. Hover one. Filter chip `Orphan module`.
**Narration:**
> One command, or one click. Epitaph reads the repo, never writes to it. Here's a tiny fixture with a
> known body count: three unreferenced exports and one orphan module. Each grave carries the file,
> the line, the cause of death, its confidence, and an epitaph generated deterministically from the
> finding's id — same repo, same words, forever.

**Visual:** Click `unusedChant` → detail dialog. Show `lastTouched` ("since Oct 2026"), copy path.
Toggle **Séance**; candle brightens, chrome dims, text stays crisp.
**Narration:**
> The spooky part is the data model, not a skin. A tombstone is a symbol. A row is a file. Age comes
> from git. Séance mode dims the living world so you can walk the yard — and the information stays
> exactly as readable.

## 1:35–2:00 — Burial, safely

**Visual:** Select two graves → **Prepare burial** → diff preview. Scroll the `--- a/` / `+++ b/`
hunks. Click **Download .patch**. Cut to terminal: `git apply --check plan.patch` → clean. Show
`git status` in the original fixture: unchanged.
**On-screen:** `Epitaph never deletes your code.`
**Narration:**
> No delete button. Epitaph proposes a unified diff; you review it, you apply it, in your git. Here's
> the plan applying cleanly to a scratch copy — and the original repo, untouched. Trust is the feature.

## 2:00–2:35 — How Kiro built it

**Visual:** Kiro IDE: `.kiro/specs/graveyard-engine/requirements.md` (EARS lines highlighted) →
`tasks.md` with ticked boxes → terminal `npm test` (fast-check properties) → `.kiro/hooks/` list →
MCP tool call returning fixture ground truth.
**On-screen:** `2 specs · 20 EARS requirements · 4 hooks · 3 steering docs · 1 MCP server`
**Narration:**
> Kiro wrote this against a spec we wrote for Kiro. Twenty EARS requirements across engine and UI,
> each with a design and a numbered task list. A hook runs the scanner's unit and property-based
> tests on every edit, another stops us from ever gitignoring `.kiro`, a third screens new files for
> secrets, and an agent-stop hook ticks only verified tasks. A small MCP server lets the agent ask
> the scanner what it currently finds — and ask the style guide which epitaphs are legal — instead of
> guessing.

## 2:35–2:50 — Accessibility and close

**Visual:** `?plain=1` — atmosphere gone, same graveyard, filter still works. Tab focus ring visible.
Then keyboard: `/`, `j`, `Enter`, `Esc`. End card.
**On-screen:** `Local-only · read-only · MIT · no telemetry` / `github.com/<you>/epitaph`
**Narration:**
> The whole yard is keyboard-navigable, AA contrast, reduced-motion aware — and `?plain=1` removes the
> costume entirely without removing a single feature. Local-only, read-only, MIT. Epitaph: because
> dead code deserves a proper funeral.

---

## Shot list (check off while recording)

- [ ] Graveyard first paint with rise animation (5 s)
- [ ] Terminal: `npm run scan` summary (4 s)
- [ ] Empty state → scan fixture → populated yard (8 s)
- [ ] Filter by kind + search `attic` (6 s)
- [ ] Tombstone detail, copy path, last-touched (8 s)
- [ ] Séance toggle, contrast still readable (6 s)
- [ ] Select → prepare burial → diff → download (10 s)
- [ ] Terminal: `git apply --check` + `git status` clean (8 s)
- [ ] Kiro: requirements, tasks, hooks, MCP call (20 s)
- [ ] `npm test` with fast-check output (6 s)
- [ ] `?plain=1` + keyboard navigation (8 s)
- [ ] End card (4 s)

## Delivery notes

- Speak ~135 words/min; the narration above is ≈ 390 words → ~2:50 with pauses.
- Say **localhost** out loud; judges must not expect a hosted URL.
- If you show a real repo, use a public one and hide personal paths.
- Keep the cursor still during narration; cut rather than speed-ramp.
- Upload unlisted first, check captions, then set **Public** before submitting the link.
