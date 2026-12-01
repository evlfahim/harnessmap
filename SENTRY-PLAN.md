# HarnessMap

> A local-first, read-only map of your AI coding-agent harness (models, tools, prompts, permissions, costs) that explains why each setting exists, shows diffs between configs, and rolls back — instead of dumping raw settings files.

Task: HarnessMap: local-first map of AI coding-agent harnesses showing models, tools, prompts, permissions and costs with diffs and rollback, better than settings dumps by explaining why each setting exists, later a VS Code plugin #devtools #vscode #web _(idea from Jarvis)_

## Why it is better than what exists
- Raw settings dumps (no explanation of why a setting exists)
- Settings UI that shows values but not diffs or history
- Cost dashboards that don't tie spend back to specific tools/prompts
- VS Code extensions that only chat, without exposing the harness's internal configuration

## Features
- Harness snapshot: parses the harness config/state into a typed model (models, tools, prompts, permissions, costs)
- 'Why this exists' annotations: each setting carries a human-readable rationale (from docs, comments, or heuristics)
- Diff view: compare two snapshots (e.g. before/after a change or across profiles) with line-level explanations
- Rollback: restore a previous snapshot/profile version with one command, keeping an audit trail
- Cost attribution: per-tool/per-prompt spend breakdown with trend over time
- Local-first: everything stored in a local SQLite/JSON store, no network or paid services required
- CLI + local web UI (read-only dashboard) with search, filters and drill-down
- VS Code plugin later: same core logic wrapped as a webview/sidebar panel

## Stack
TypeScript/Node (CLI + local web UI via a small static frontend), SQLite (better-sqlite3) for local storage, no paid services

## Becoming a plugin
Core logic (snapshot parser, diff engine, rollback, cost attribution) lives in a framework-free TypeScript package (src/core) with no UI imports; the web UI and CLI are thin wrappers. Later, a VS Code extension imports the same core package and renders the map in a webview sidebar, reusing the identical snapshot/diff/rollback APIs.

## Steps
- [x] 1. Set up the project: npm init, TypeScript, vitest, SQLite dependency, directory layout (src/core, src/cli, src/web)
- [x] 2. Define the typed harness snapshot schema (models, tools, prompts, permissions, costs) and a JSON fixture of a sample harness
- [x] 3. Implement the snapshot parser: load a harness config/state file into the typed model and validate it
- [x] 4. Add the 'why this exists' annotation layer: a rationale lookup (docs/comments/heuristics) attached to each setting
- [x] 5. Implement the local store: save snapshots, diffs and rollback history in SQLite
- [x] 6. Implement the diff engine: compare two snapshots and produce a structured, explainable diff
- [x] 7. Implement rollback: restore a prior snapshot version, record the rollback event, and verify state
- [x] 8. Implement cost attribution: aggregate per-tool/per-prompt spend and expose a trend query
- [x] 9. Build the CLI: `harnessmap snapshot`, `diff`, `rollback`, `costs` commands with JSON output
- [x] 10. Build the local web UI: read-only dashboard showing the map, rationale, diffs and cost breakdown
- [x] 11. Add tests for parser, diff, rollback and cost aggregation; wire CI
- [x] 12. Write the README: how to run the CLI/web UI locally and how to turn it into a VS Code plugin (core package reused in a webview)
- [x] 13. Fix costTrend to exclude the 'total' kind (or otherwise reconcile it with costSummary.total) so trend and summary totals agree
- [x] 14. Add search/filter/drill-down controls to the web dashboard (and wire them to the existing API)
- [x] 15. Make `harnessmap costs` work with no argument (default to latest snapshot) and update help/README to match
- [x] 16. Handle EADDRINUSE with a clean error message and pick a free/non-conflicting default port
