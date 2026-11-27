# Build log

One line per verified task. Appended by the agent-stop hook
(`.kiro/hooks/sync-spec-tasks.kiro.hook`) and by hand when a manual check (screen reader,
contrast, Windows install) is the evidence.

Format:

```text
- YYYY-MM-DD | <spec>/<task id> | <what changed> | <command or observation that proves it>
```

## Log

- 2026-11-27 | scaffold | repo, specs, steering, hooks, MCP, fixture, server/CLI skeleton | `npm test` (7 passing), `npm run check` (Kiro visible, no secrets)
