# Kiroween 2026 — Rules, Categories, Prizes, Judging (source of truth)

Extracted from the official pages on **2026-11-27**:

- Overview: <https://kiroween.devpost.com/>
- Official Rules: <https://kiroween.devpost.com/rules> (marked “Updated November 16, 2026, to include residents of Australia”)
- Sponsor: Amazon Web Services · Administrator: Devpost, Inc. · Total prize pool: **$100,000+**

> This file is a working digest for the build. The Official Rules always win. Nothing here is legal advice.

---

## 1. Dates (all Pacific Time)

| Milestone | When |
|---|---|
| Registration Period | Oct 13, 2026, 8:30 am – **Dec 4, 2026, 2:00 pm** |
| Submission Period | **Oct 30, 2026, 9:00 am – Dec 4, 2026, 2:00 pm** |
| Judging Period | Dec 16, 2026, 1:00 pm – Jan 29, 2027, 1:00 pm |
| Winners announced | on/around **Feb 3, 2027, 9:00 am** |

**No extensions. Late submissions are not accepted.** Devpost shows the deadline as “Dec 4, 2026 @ 2:00pm PST”; the site countdown says 5:00 pm EST, i.e. the same instant. Build to **Dec 3** for safety.

## 2. Eligibility (summary)

- Individuals at or above the age of majority where they reside; teams of **max 3**; organizations.
- Void where prohibited, including residents of Quebec, Argentina, Brazil, Italy, Philippines, Russia, Cuba, Iran, North Korea, Syria, Belarus, and other sanctioned/embargoed regions.
- One person may join multiple teams and also enter solo.
- **New projects only**: must be created **after Oct 30, 2026** (start of Submission Period). Kiroween 2025 projects are **not** eligible. Standard frameworks, libraries, and starter templates are allowed, but **any other pre-existing code/work must be disclosed**.
- Registration: click “Join Hackathon” on the Devpost site (Devpost account required). Registered participants can request Kiro credits on the Resources tab (one-time allotment mentioned in the rules, 4,000 credits).
- Regional restrictions on Kiro models/features are the entrant’s responsibility.

## 3. What to build (Project Requirements)

Build a **working software application using Kiro** (IDE, CLI, Web and/or Kiro Crew) and submit it into **one** of four categories.

> “Insufficient use of Kiro will result in disqualification at the Judges’ sole discretion.”

- **Functionality**: installable, runs consistently on the stated platform, behaves as shown in the video and described in text.
- **Platforms**: must run on the platform it is intended for and that is declared in the submission.
- **Third-party integrations**: entrant must be authorized to use them under their terms/licenses.
- **Submission ownership / originality**: the work must be the entrant’s original work; no infringement; Sponsor may require proof of authorship.

### The four categories

1. **Resurrection** — bring a favorite dead technology back to life; reimagine obsolete tech with today’s innovations or to solve tomorrow’s problems.
2. **Frankenstein** — stitch together a chimera of technologies; combine seemingly incompatible elements into something unexpectedly powerful.
3. **Skeleton Crew** — a skeleton-code template lean enough to be clear but flexible enough for many use cases; prove versatility with **two distinct applications** built from the foundation.
4. **Costume Contest** — build any app, but show **a haunting UI that is polished and unforgettable**; spooky design elements must **enhance the app’s function**.

### Hard submission requirements (verbatim intent)

1. **Public GitHub repo** (not GitLab/Bitbucket) containing **all** source, assets, and instructions needed to run the project.
2. Repo must be **public and open source**, with an **open-source license file** that is detectable and visible at the top of the repo page (GitHub “About” section).
3. Repo **must contain `/.kiro` at the root** to show usage of **specs, hooks, and steering**.
   **Do NOT add `/.kiro` or its sub-folders to `.gitignore` — this can disqualify the submission.**
4. **Working app URL(s)**. If login is needed, put credentials + instructions in the Devpost form (private, judges only).
5. **Text description** of features and functionality.
6. **Demo video**:
   - **under 3 minutes**; judges are not required to watch past 3:00;
   - shows the project **working on the device it was built for**;
   - uploaded to **YouTube, public**, link on the submission form;
   - **no third-party trademarks, copyrighted music, or other copyrighted material** without permission.
7. **Category + bonus categories** identified.
8. **Write-up on how Kiro was used** — judges must understand how effectively Kiro was used (see §7).
9. Skeleton Crew only: repo contains **2 separate folders** for the 2 apps.
10. Bonus-specific fields: Startup profile + founder LinkedIn + startup website; Student: LinkedIn, student email, year/degree, school; Kiro Crew: separate repo URL + feature description; Social: post URL with `#KiroweenHackathon26` **at the start** of the post; Blog: public post URL that **mentions Kiroween 2026** and was published during the Submission Period.

Multiple submissions are allowed but each must be **unique and substantially different**.

## 4. Prizes

### Overall (across all categories)

| Prize | Amount | Winners |
|---|---|---|
| 1st Place | $30,000 | 1 |
| 2nd Place | $20,000 | 1 |
| 3rd Place | $10,000 | 1 |

### Category prizes ($5,000 each, 1 winner each)

Best Resurrection · Best Frankenstein · Best Skeleton Crew · **Best Costume Contest**

### Bonus prizes

| Bonus | Prize | Winners | Who qualifies |
|---|---|---|---|
| Best Startup Project | $10,000 | 1 | Eligible Startup Profile + founder LinkedIn + startup site |
| Best Ghost of Kiroween Past | $2,000 | 1 | Registered for Kiroween 2025 (verified against records) |
| Best Kiro Crew App | $1,000 | 1 | Separate Kiro Crew app repo (same GitHub account), evaluated by Kiro team from top 50 |
| Best Student Project (per category) | $1,500 + 1-yr Kiro Pro Max | 4 | All members students, proof of enrollment |
| Best Demo | $1,000 | 1 | Highest Presentation score and top 10% overall |
| Bonus Blog Prize | 2,000 Kiro credits | 100 | Public blog post about Kiro mentioning Kiroween 2026, published during the period |
| Social Blitz Prize | 3-month Kiro Pro+ | 5 | Public social post starting with `#KiroweenHackathon26` |

**Multiple-prize rule:** an eligible project can win **one Overall Prize OR one Category Prize**, **plus any number of Bonus Prizes**. Overall and category prizes do not stack; bonuses do.

## 5. Judging

- **Stage One — pass/fail viability screen:** does the project reasonably fit the theme and reasonably apply the required tools (Kiro)?
- **Stage Two — five equally weighted criteria (20% / 10 points each):**

| Criterion | What judges ask | Build implications |
|---|---|---|
| **Potential Impact (20%)** | Credible case for a real problem, real audience; does the demo address it; useful, intuitive, **accessible**; would anyone actually use it? | Name a concrete user + workflow; ship a real end-to-end path; a11y is scored, not optional |
| **Technological Implementation (20%)** | How thoroughly/skillfully Kiro was used; thoughtful AI-development strategy; variety of Kiro tools used impactfully; deep understanding; experimentation | Show IDE **and** CLI, specs, steering, hooks, MCP, PBT; keep evidence in-repo |
| **Design (20%)** | Complete, coherent product experience — not a tech demo; intuitive, polished, intentional | Finish every state (empty/loading/error), coherent visual system, real interaction design |
| **Innovation / Idea (20%)** | Creative, novel, differs from existing concepts; unusual tech or public resources combined uniquely | Original metaphor + non-obvious technical combination |
| **Presentation (20%)** | Video shows the project working end-to-end; pitch states problem, audience, why it matters; easy to follow; creative and memorable | Script the 3 minutes, show real runs, no filler |

Tie-breaking details are in the rules; scores determine winners, subject to verification (identity, qualifications, role) and winner affidavits.

## 6. Category strategy for this entry — **Costume Contest**

**Chosen: Costume Contest ($5,000, 1 winner).**

Why this category gives the best odds for a solo builder with a real, useful tool:

- The brief is **open** (“build any app”), so the entry can be a genuinely useful developer tool instead of a costume-only toy — Impact and Innovation stay winnable.
- Costume entries are usually **visual demos**; a tool with a real engine behind the haunted UI stands out on Technological Implementation and Design simultaneously.
- **No extra deliverable** (unlike Skeleton Crew’s two apps, which doubles scope) and no dependency on resurrecting/validating legacy tech (Resurrection) or a gimmick integration (Frankenstein).
- Design (20%) is the criterion most controllable by a solo builder, and it is where the “haunting UI” mandate maps directly to points.
- The same build is also eligible for **Overall**, **Best Demo** (auto-considered), **Blog** and **Social** bonuses. Student/Startup/Crew bonuses are out of scope for this entrant.

**Product chosen: `Epitaph` — a dead-code séance.** It scans a JavaScript/TypeScript repo, finds unreferenced exports and orphan modules, and lays each one out as a tombstone in a haunted graveyard UI with a deterministic, procedurally generated epitaph. Spooky elements are *functional*: a tombstone is the data visualization of a dead symbol; “cause of death”, “age” and “last words” are scan metadata. Read-only by design — it never deletes user code.

## 7. Required “How Kiro was used” write-up — cover all of these

Judges explicitly want next-level understanding, with examples:

- **Kiro surfaces**: IDE vs CLI vs Web vs Crew — what differed, what each was used for.
- **Custom agents**: created/used? in which Kiro app? impact?
- **Agent hooks**: which workflows were automated, and how it improved the process.
- **Spec-driven development**: how the spec was structured for Kiro; how it compared to vibe coding.
- **Steering docs**: how steering shaped responses; strategy that made the biggest difference.
- **MCP**: what MCP enabled that would otherwise be difficult/impossible.
- **Property-based testing (PBT)**: issues caught that unit tests missed; which requirements were PBT-enabled.
- **Kiro powers**: which powers were used, and third-party tooling enabled by them.

**Repo evidence plan (must exist and be visible in git):**

| Evidence | Path |
|---|---|
| Steering (product/tech/structure) | `.kiro/steering/*.md` |
| Specs (requirements in EARS, design, tasks) | `.kiro/specs/*/` |
| Hooks actually wired to project scripts | `.kiro/hooks/*.kiro.hook` |
| MCP server used during development | `.kiro/settings/mcp.json` + `mcp/` |
| PBT suite and documented properties | `test/` (fast-check), spec design docs |
| Build log (hook-appended) | `docs/BUILD_LOG.md` |

## 8. Compliance checklist (tick before submitting)

- [ ] Project created after **Oct 30, 2026**; no pre-existing app code beyond disclosed libraries/templates.
- [ ] Public GitHub repo, MIT license visible in About; no secrets, no `.env`, no credentials in history.
- [ ] `/.kiro` committed at repo root; **not** gitignored; `node scripts/check-kiro-tracking.mjs` passes.
- [ ] Install + run instructions verified from a clean clone (`npm ci`, `npm start`, CLI, MCP) on the demo OS (Windows).
- [ ] App runs on localhost only (no public ports); screenshots/video recorded from that run.
- [ ] Video < 3:00, public on YouTube, shows real working software, no trademarked/copyrighted assets, no music you don’t own.
- [ ] Devpost form: category = **Costume Contest**, bonus categories selected, text description, repo URL, app URL, video URL.
- [ ] “How Kiro was used” write-up covers all eight bullets in §7 with concrete examples.
- [ ] Kiro usage is real, not decorative: specs drove implementation; hooks fire on real edits; MCP server is launched by Kiro.
- [ ] Third-party licenses acknowledged (`ts-morph`, `fast-check`, fonts intentionally system-only).
- [ ] Nothing registered/posted on the entrant’s behalf by tooling — submission actions are the human’s.
