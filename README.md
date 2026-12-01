# HarnessMap

A local-first, read-only map of your AI coding-agent harness — models, tools, prompts, permissions and costs — that explains **why each setting exists**, shows **diffs** between configs, and **rolls back**, instead of dumping raw settings files.

Everything is stored locally in SQLite (`better-sqlite3`). No network or paid services required.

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

Example:

```sh
node dist/cli/index.js snapshot fixtures/sample-harness.json
node dist/cli/index.js costs 1 --trend
node dist/cli/index.js costs                            # latest snapshot
```

## Web UI

```sh
npm run build
npm run web                 # http://localhost:4173 (auto-picks next free port if taken)
npm run web -- 8080         # custom port
HARNESSMAP_DB=path/to.db npm run web
```

The dashboard is read-only and shows: the harness map (models/tools/prompts/permissions with per-setting "why this exists" rationale), cost attribution (totals by kind, trend bars, per-tool/per-prompt breakdown), diffs between two snapshots, and rollback history. It requires snapshots in the store — run `harnessmap snapshot <file>` first.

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

## Development

```sh
npm test           # vitest
npm run typecheck  # tsc --noEmit
npm run build
```

CI runs typecheck, build and tests on Node 20/22 (`.github/workflows/ci.yml`).

## Turning this into a VS Code plugin

The core logic in `src/core` is framework-free TypeScript with no UI imports — the CLI and web UI are thin wrappers around it. A VS Code extension can reuse it directly:

1. Add `src/core` (or publish it as a small package) as a dependency of the extension.
2. In the extension's `activate()`, open the local store (`openStore`) and load the harness snapshot (`loadHarnessSnapshotFile`).
3. Render the map in a webview sidebar: reuse the same snapshot/diff/rollback/cost APIs (`diffSnapshots`, `rollback`, `costSummary`, `costTrend`, `toolPromptBreakdown`, `annotateSnapshot`) and feed the JSON to a webview HTML page — the same data the web UI serves.
4. Expose commands (`harnessmap.snapshot`, `harnessmap.diff`, `harnessmap.rollback`) that call the same core functions and update the sidebar.

Because the core has no DOM/Node-web dependencies beyond `better-sqlite3`, the identical snapshot/diff/rollback/cost logic runs unchanged in the extension host.
