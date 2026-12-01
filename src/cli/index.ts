#!/usr/bin/env node
/**
 * HarnessMap CLI — thin wrapper around src/core.
 * Commands: snapshot, diff, rollback, costs. All output is JSON.
 */
import { loadHarnessSnapshotFile } from "../core/load.js";
import { openStore } from "../core/store.js";
import { annotateSnapshot } from "../core/rationale.js";
import { diffSnapshots } from "../core/diff.js";
import { rollback } from "../core/rollback.js";
import { costSummary, costTrend, toolPromptBreakdown } from "../core/costs.js";
import type { HarnessSnapshot } from "../core/schema.js";

const DEFAULT_DB = process.env.HARNESSMAP_DB ?? "harnessmap.db";

function usage(): never {
  console.error(`HarnessMap CLI

Usage:
  harnessmap snapshot <file>            Load a snapshot file, save it, print JSON
  harnessmap diff <id|file> <id|file>   Diff two snapshots (ids or files), print JSON
  harnessmap rollback <id> [--note N]   Roll back to a prior snapshot, print JSON
  harnessmap costs [id|file]            Cost summary for a snapshot (default: latest), print JSON
  harnessmap list                       List saved snapshots, print JSON

Options:
  --db <path>   SQLite store path (default: $HARNESSMAP_DB or ./harnessmap.db)
  --trend       With costs: also include date-grouped trend
  --help        Show this help
`);
  process.exit(2);
}

function parseArgs(argv: string[]) {
  const args: string[] = [];
  let db = DEFAULT_DB;
  let note: string | undefined;
  let trend = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--db") db = argv[++i];
    else if (a === "--note") note = argv[++i];
    else if (a === "--trend") trend = true;
    else if (a === "--help" || a === "-h") usage();
    else args.push(a);
  }
  return { args, db, note, trend };
}

function print(obj: unknown) {
  console.log(JSON.stringify(obj, null, 2));
}

function loadRef(ref: string, store: ReturnType<typeof openStore>): { snapshot: HarnessSnapshot; id: number | null } {
  if (/^\d+$/.test(ref)) {
    const rec = store.getSnapshot(Number(ref));
    if (!rec) throw new Error(`snapshot ${ref} not found`);
    return { snapshot: rec.data, id: rec.id };
  }
  return { snapshot: loadHarnessSnapshotFile(ref), id: null };
}

async function main() {
  const { args, db, note, trend } = parseArgs(process.argv.slice(2));
  const cmd = args[0];
  if (!cmd || cmd === "--help") usage();
  const store = openStore(db);
  try {
    if (cmd === "snapshot") {
      const file = args[1];
      if (!file) usage();
      const snap = loadHarnessSnapshotFile(file);
      const rec = store.saveSnapshot(snap);
      const annotated = annotateSnapshot(snap);
      print({
        id: rec.id,
        profile: rec.profile,
        takenAt: rec.takenAt,
        counts: {
          models: snap.models.length,
          tools: snap.tools.length,
          prompts: snap.prompts.length,
          permissions: snap.permissions.length,
          costs: snap.costs.length,
        },
        annotations: Object.keys(annotated.annotations).length,
      });
    } else if (cmd === "diff") {
      const [a, b] = args.slice(1);
      if (!a || !b) usage();
      const from = loadRef(a, store);
      const to = loadRef(b, store);
      const diff = diffSnapshots(from.snapshot, to.snapshot);
      const rec = store.saveDiff({ fromSnapshotId: from.id, toSnapshotId: to.id, summary: `${diff.summary.added} added, ${diff.summary.removed} removed, ${diff.summary.changed} changed`, diff });
      print({ id: rec.id, ...diff });
    } else if (cmd === "rollback") {
      const id = Number(args[1]);
      if (!args[1] || !Number.isInteger(id)) usage();
      const result = rollback(store, id, note);
      print({
        restoredId: result.restored.id,
        restoredFromId: result.rollback.restoredFromId,
        verified: result.verified,
        note: result.rollback.note,
        takenAt: result.restored.takenAt,
      });
    } else if (cmd === "costs") {
      const ref = args[1];
      let snapshot: HarnessSnapshot;
      let id: number | null;
      if (ref) {
        ({ snapshot, id } = loadRef(ref, store));
      } else {
        const latest = store.listSnapshots(1)[0];
        if (!latest) throw new Error("no snapshots saved yet — run `harnessmap snapshot <file>` first");
        snapshot = latest.data;
        id = latest.id;
      }
      const summary = costSummary(snapshot);
      const breakdown = toolPromptBreakdown(snapshot);
      const out: Record<string, unknown> = { id, profile: snapshot.profile, ...summary, breakdown };
      if (trend) out.trend = costTrend(snapshot.costs);
      print(out);
    } else if (cmd === "list") {
      const snaps = store.listSnapshots(50);
      print(snaps.map((s) => ({ id: s.id, profile: s.profile, takenAt: s.takenAt, version: s.version })));
    } else {
      usage();
    }
  } finally {
    store.close();
  }
}

main().catch((err) => {
  console.error(JSON.stringify({ error: err.message }));
  process.exit(1);
});
