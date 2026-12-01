# src/web

Local-first, read-only web dashboard for HarnessMap.

## Run

```sh
npm run build
npm run web                 # serves on http://localhost:4173 (auto-picks next free port if taken)
npm run web -- 8080         # custom port
HARNESSMAP_DB=path/to.db npm run web
```

Requires snapshots in the SQLite store (run `harnessmap snapshot <file>` first).

## What it shows

- Snapshot list (left sidebar) — click to load a snapshot
- Overview: counts of models/tools/prompts/permissions + total spend
- Cost attribution: totals by kind, date-grouped trend bars, per-tool/per-prompt breakdown
- Harness map: models, tools, prompts, permissions — each with its "why this exists" rationale (explicit / docs / heuristic)
- Diff: compare any two saved snapshots with per-change explanations
- Rollback history

## API

- `GET /api/snapshots` — list
- `GET /api/snapshot/:id` — full snapshot + annotations + cost summary/trend/breakdown
- `GET /api/diff?from=<id>&to=<id>` — structured diff
- `GET /api/rollbacks` — rollback history

No build step beyond `npm run build`; the frontend is a single static `index.html`.
