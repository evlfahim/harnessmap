# HarnessMap

A local-first, read-only map of your AI coding-agent harness — models, tools, prompts, permissions and costs — that explains **why each setting exists**, shows **diffs** between configs, and **rolls back**, instead of dumping raw settings files.

![HarnessMap dashboard — desktop](docs/screenshots/desktop.png)

![HarnessMap dashboard — mobile](docs/screenshots/mobile.png)

Everything is stored locally in SQLite (`better-sqlite3`). No network or paid services required.

## Why HarnessMap?

| Alternative | What it gives you | What it misses |
| --- | --- | --- |
| Raw settings dumps | The raw config file | Why each setting exists |
| Settings UI | Current values | Diffs, history, rollback |
| Cost dashboards | Spend totals | Per-tool/per-prompt attribution tied back to the harness |
| Chat-only VS Code extensions | Conversation | The harness's internal configuration |

HarnessMap combines all four: a typed snapshot of the harness, per-setting rationale, structured diffs, one-command rollback, and cost attribution — all local.

## Features

- **Harness snapshot** — parses a harness config/state file into a typed model (models, tools, prompts, permissions, costs) with validation
- **"Why this exists" annotations** — every setting carries a human-readable rationale (from docs, comments, or heuristics)
- **Diff view** — compare two snapshots with line-level explanations
- **Rollback** — restore a prior snapshot with an audit trail
- **Cost attribution** — per-tool/per-prompt spend breakdown with trend over time
- **Local-first** — SQLite store, no network or paid services
- **CLI + local web UI** — read-only dashboard with search, filters and drill-down

## Requirements

- Node.js >= 20
- npm

## Install & build

```sh
npm install
npm run build      # compiles TypeScript to dist/ and copies the web UI
```

## CLI

```sh
npm run cli -- snapshot fixtures/sample-harness.json   # load + save a snapshot
npm run cli -- list                                     # list saved snapshots
npm run cli -- diff <id|file> <id|file>                 # structured diff
npm run cli -- rollback <id> [--note "reason"]          # restore a prior snapshot
npm run cli -- costs [id|file] [--trend]                # cost summary + breakdown (default: latest snapshot)
```

All commands print JSON. The store defaults to `./harnessmap.db`; override with `--db <path>` or the `HARNESSMAP_DB` env var. After `npm install -g .` (or `npm link`) the `harnessmap` bin is available directly.

## Web UI

```sh
npm run build
npm run web                 # http://localhost:4173 (auto-picks next free port if taken)
npm run web -- 8080         # custom port
HARNESSMAP_DB=path/to.db npm run web
```

The dashboard is read-only and shows the harness map (with per-setting rationale), cost attribution (totals by kind, trend bars, per-tool/per-prompt breakdown), diffs between two snapshots, and rollback history — with search, chip filters and click-to-expand drill-down. It requires snapshots in the store — run `harnessmap snapshot <file>` first.

### JSON API

- `GET /api/snapshots` — list snapshots
- `GET /api/snapshot/:id` — full snapshot + annotations + cost summary/trend/breakdown
- `GET /api/diff?from=<id>&to=<id>` — structured diff
- `GET /api/rollbacks` — rollback history

## Project layout

```
src/core/    Framework-free core: schema, parser, rationale, store, diff, rollback, costs
src/cli/     Thin CLI wrapper (JSON output)
src/web/     Local read-only dashboard (static frontend + tiny JSON API)
fixtures/    Sample harness config
test/        Vitest suite
```

## Tests

```sh
npm test           # vitest
npm run typecheck  # tsc --noEmit
npm run build
```

CI runs typecheck, build and tests on Node 20/22 (`.github/workflows/ci.yml`).

## Turning this into a VS Code plugin

The core logic in `src/core` is framework-free TypeScript with no UI imports — the CLI and web UI are thin wrappers around it. A VS Code extension can reuse it directly:

1. Add `src/core` (or publish it as a small package) as a dependency of the extension.
2. In `activate()`, open the local store (`openStore`) and load the harness snapshot (`loadHarnessSnapshotFile`).
3. Render the map in a webview sidebar: reuse the same snapshot/diff/rollback/cost APIs (`diffSnapshots`, `rollback`, `costSummary`, `costTrend`, `toolPromptBreakdown`, `annotateSnapshot`) and feed the JSON to a webview HTML page — the same data the web UI serves.
4. Expose commands (`harnessmap.snapshot`, `harnessmap.diff`, `harnessmap.rollback`) that call the same core functions and update the sidebar.

Because the core has no DOM/Node-web dependencies beyond `better-sqlite3`, the identical snapshot/diff/rollback/cost logic runs unchanged in the extension host.

## License

MIT
