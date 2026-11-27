# haunted-sample

A deliberately small TypeScript repository used as Epitaph's ground truth.

It is **not** meant to run. It exists so the engine, the UI, and the MCP server
can be tested against a known set of dead symbols. The expected result lives in
[`EXPECTED.json`](./EXPECTED.json); update that file first if you change the
fixture, then make the tests pass again.

Import graph:

```text
src/index.ts ──> src/ritual.ts ──> src/lib/graves.ts
      │
      └── (nothing else)
src/attic.ts   (imported by nobody — an orphan module)
```
