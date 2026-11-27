# Epitaph style guide (canonical)

The epitaph generator is **deterministic**: same finding id → same epitaph, forever.
No network calls, no LLM, no randomness at runtime. These rules are enforced by
tests and served to Kiro agents through the `epitaph_style_guide` MCP tool.

## Voice

- Dry, affectionate, a little theatrical. A coroner with a sense of humour, not a
  haunted-house soundboard.
- Address the code, never the developer. **Never** imply the author is bad at their job.
- Second person is fine ("Here lies…"); first person is not ("I died…").
- Punch down at nobody; no references to real people, companies, or coworkers.

## Shape

| Rule | Value |
|---|---|
| Length | 1–2 lines, **≤ 96 characters** total |
| Line breaks | none (single line) |
| Character set | printable ASCII + `—` and `…` only |
| Ending | no trailing punctuation soup; no exclamation marks |
| Structure | `Here lies <symbol>, <cause>; <last words>` is the default shape |

## Required content

Every epitaph must reference at least one **real** fact from the finding:

- the symbol name, the file name, the finding kind (unreferenced export / orphan
  module / unused dependency), the line count, or the last-touched date.

Never invent a cause of death that contradicts `finding.cause`.

## Banned

- "RIP", "rest in peace", "gone but not forgotten", "you will be missed", "F"
- Emoji, ALL-CAPS shouting, `!!!`
- Anything that reads as a threat, gore, or self-harm reference
- Claims about the user's code being "bad", "stupid", or "legacy garbage"
- Copyrighted epitaphs, song lyrics, or film quotes

## Accessibility

- Epitaphs are read aloud by screen readers: no `l33t`, no stretched words
  (`sooooo`), no visual-only jokes.
- A tombstone's accessible name is `<symbol>, <kind>, <epitaph>`; the epitaph is
  decorative flavour, not the only carrier of information.

## Examples (approved)

```text
Here lies unusedChant, an export no import ever loved; it sang alone.
Here lies src/attic.ts, an orphan module; last touched by nobody at all.
Here lies shovel, unreferenced since the last full moon; still in the shed.
```

## Examples (rejected)

```text
RIP shovel!!! nobody used you lol
Here lies a stupid function written by an idiot
💀💀💀 dead code 💀💀💀
```
