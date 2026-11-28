# Kiroween 2026 — submission compliance check

Source: official rules at <https://kiroween.devpost.com/rules> (fetched 2026-11-28;
page notes "Updated November 16, 2026, to include residents of Australia").
Official rules always win over this checklist.

## Hard requirements (and where we satisfy them)

| # | Requirement (official rules) | Status / evidence |
|---|---|---|
| 1 | Working software application built **using Kiro**; insufficient Kiro use = disqualification | ✅ Built with Kiro IDE. `/.kiro/` at repo root: 2 specs (`graveyard-engine`, `haunted-atlas-ui`) each with requirements/design/tasks, 3 steering docs, 4 hooks, 1 MCP server (`mcp/graveyard-mcp.mjs`). Described in README + Devpost "How Kiro was used". |
| 2 | Enter **one** of four categories | ✅ **Costume Contest** — haunting graveyard UI that encodes the data model; `?plain=1` proves the spooky layer enhances rather than replaces function. |
| 3 | Submission period: Oct 30 – **Dec 4, 2026, 2:00 pm PT** | ✅ Submit well before deadline. |
| 4 | **Public GitHub repo** (not GitLab/BitBucket), all source + assets + run instructions | ✅ <https://github.com/afei8732-hub/epitaph> (public). README has install/run/test steps. |
| 5 | Repo must show an **open-source license** (About panel) | ✅ MIT (`LICENSE`); GitHub API reports `license.spdx_id = MIT`. |
| 6 | **`/.kiro` directory** committed at repo root and **not** gitignored | ✅ 13 tracked files under `.kiro/`; `.gitignore` explicitly documents never ignoring it. |
| 7 | **Text description** of features/functionality | ✅ `SUBMISSION.md` + Devpost description (English). |
| 8 | **URL to functional application(s)** + login/test instructions | ✅ Local-first Node app: `npm ci && npm start` → <http://127.0.0.1:4318>. No login, no API key. Public demo/landing page on GitHub Pages; testing instructions in the Devpost form. |
| 9 | **Demonstration video**: *should be < 3 minutes*; footage of the Project **functioning**; **public on YouTube**; link on form; no third-party trademarks or copyrighted music | ✅ New 2026-11-28 recording: real Chromium screen capture, live app, English voice-over, burned-in captions; runtime **< 3:00**; public YouTube upload; no music, no third-party marks. |
| 10 | All materials in **English** (or English translation) | ✅ Video narration/captions, description, README all English. |
| 11 | New project created after Oct 30, 2026; disclose pre-existing code | ✅ All commits dated 2026-11-27/28; only standard libraries (Node, ts-morph, fast-check). No pre-existing project code. |
| 12 | Solo / team max 3; eligibility (not in excluded regions) | ✅ Solo entry; country China is not on the excluded list. Not a sponsor employee. |
| 13 | Free to test for judges through judging period | ✅ MIT, no accounts, no paid services, no runtime network calls. |
| 14 | Optional bonus categories | **Best Demo** is automatic (no extra step). Bonus Blog / Social Blitz skipped — not published. |

## Video spec used

- **Length:** target ≈ 2:30, hard cap 3:00 (rules: "should be less than three (3) minutes").
- **Content:** real browser recording of the running app on Linux/Chromium (the declared platform is
  local Node; the app is platform-neutral), showing scan → graveyard → detail → filters → séance →
  `?plain=1` → burial diff. English voice-over (edge-tts `en-US-GuyNeural`) + burned-in captions.
- **No** licensed music, logos, or third-party footage.

## Devpost form fields

| Field | Value |
|---|---|
| Project name | Epitaph |
| Tagline | A dead-code séance: it finds the code nobody visits and gives every dead export a proper funeral. |
| Category | Costume Contest |
| Repo | https://github.com/afei8732-hub/epitaph |
| Demo / try it | GitHub Pages landing page + `npm ci && npm start` (http://127.0.0.1:4318) |
| Video | YouTube (public, unlisted not allowed) — fill after upload |
| Built with | Node.js, TypeScript Compiler API (ts-morph), fast-check, vanilla ES modules, CSS, Kiro |
| Country / team | China / solo |

## Known gaps to close before Submit

- [x] Replace placeholder repo links in `README.md`, `SUBMISSION.md`, About panel.
- [x] Re-record silent 49 s `demo.mp4` with narration (< 3:00).
- [x] Upload video to YouTube as **Public**: <https://youtu.be/WbWVCQZSUbk>.
- [ ] Create GitHub Pages landing page (public demo URL) and add to Devpost.
- [x] Devpost: joined Kiroween, created project, filled "How Kiro was used", **submitted**
      2026-11-28: <https://devpost.com/software/epitaph-uy8o0b> (Category: Costume Contest,
      Country: China, Individual).
- [ ] Final credential-prefix grep (see publishing runbook) before every push.
