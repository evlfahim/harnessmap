# src/cli

Thin CLI wrapper around `src/core`. All output is JSON.

```
harnessmap snapshot <file>            Load + save a snapshot, print counts/annotations
harnessmap diff <id|file> <id|file>   Diff two snapshots (ids or file paths)
harnessmap rollback <id> [--note N]   Restore a prior snapshot (verified)
harnessmap costs [id|file] [--trend]  Cost summary + tool/prompt breakdown (+ trend); default: latest snapshot
harnessmap list                       List saved snapshots
```

Options: `--db <path>` (default `$HARNESSMAP_DB` or `./harnessmap.db`), `--note`, `--trend`, `--help`.

Run via `npm run build && node dist/cli/index.js <command>` or the `harnessmap` bin.
