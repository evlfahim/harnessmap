# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [0.1.0] - 2026-12-01

First public release.

### Added
- Typed harness snapshot schema (models, tools, prompts, permissions, costs) with JSON fixture and validation
- Snapshot parser: load a harness config/state file into the typed model
- "Why this exists" rationale annotations per setting (docs/comments/heuristics)
- Local SQLite store (`better-sqlite3`) for snapshots, diffs and rollback history
- Structured, explainable diff engine for comparing two snapshots
- Rollback: restore a prior snapshot with an audit trail
- Cost attribution: per-tool/per-prompt spend breakdown and trend over time
- CLI: `snapshot`, `list`, `diff`, `rollback`, `costs` (JSON output)
- Local read-only web dashboard: harness map, rationale, diffs, cost breakdown, search/filter/drill-down
- Vitest suite and CI (typecheck, build, tests on Node 20/22)
