/**
 * Local SQLite store for snapshots, diffs and rollback history.
 * Framework-free core logic; better-sqlite3 is the only Node-ish dependency.
 */
import Database from "better-sqlite3";
import type { HarnessSnapshot } from "./schema.js";

export interface SnapshotRecord {
  id: number;
  takenAt: string;
  profile: string;
  version: number;
  data: HarnessSnapshot;
  createdAt: string;
}

export interface DiffRecord {
  id: number;
  fromSnapshotId: number | null;
  toSnapshotId: number | null;
  summary: string;
  diff: unknown;
  createdAt: string;
}

export interface RollbackRecord {
  id: number;
  snapshotId: number;
  restoredFromId: number | null;
  note: string | null;
  createdAt: string;
}

export interface Store {
  saveSnapshot(snapshot: HarnessSnapshot): SnapshotRecord;
  getSnapshot(id: number): SnapshotRecord | null;
  listSnapshots(limit?: number): SnapshotRecord[];
  saveDiff(input: { fromSnapshotId?: number | null; toSnapshotId?: number | null; summary: string; diff: unknown }): DiffRecord;
  listDiffs(limit?: number): DiffRecord[];
  recordRollback(input: { snapshotId: number; restoredFromId?: number | null; note?: string | null }): RollbackRecord;
  listRollbacks(limit?: number): RollbackRecord[];
  close(): void;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS snapshots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  taken_at TEXT NOT NULL,
  profile TEXT NOT NULL,
  version INTEGER NOT NULL,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS diffs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  from_snapshot_id INTEGER,
  to_snapshot_id INTEGER,
  summary TEXT NOT NULL,
  diff_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS rollbacks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  snapshot_id INTEGER NOT NULL,
  restored_from_id INTEGER,
  note TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_snapshots_profile ON snapshots(profile);
CREATE INDEX IF NOT EXISTS idx_rollbacks_snapshot ON rollbacks(snapshot_id);
`;

export function openStore(path: string): Store {
  const db = new Database(path);
  db.pragma("journal_mode = WAL");
  db.exec(SCHEMA);

  const now = () => new Date().toISOString();

  const insertSnapshot = db.prepare(
    "INSERT INTO snapshots (taken_at, profile, version, data, created_at) VALUES (?, ?, ?, ?, ?)"
  );
  const selectSnapshot = db.prepare("SELECT * FROM snapshots WHERE id = ?");
  const selectSnapshots = db.prepare("SELECT * FROM snapshots ORDER BY id DESC LIMIT ?");
  const insertDiff = db.prepare(
    "INSERT INTO diffs (from_snapshot_id, to_snapshot_id, summary, diff_json, created_at) VALUES (?, ?, ?, ?, ?)"
  );
  const selectDiffs = db.prepare("SELECT * FROM diffs ORDER BY id DESC LIMIT ?");
  const insertRollback = db.prepare(
    "INSERT INTO rollbacks (snapshot_id, restored_from_id, note, created_at) VALUES (?, ?, ?, ?)"
  );
  const selectRollbacks = db.prepare("SELECT * FROM rollbacks ORDER BY id DESC LIMIT ?");

  function rowToSnapshot(row: any): SnapshotRecord {
    return {
      id: row.id,
      takenAt: row.taken_at,
      profile: row.profile,
      version: row.version,
      data: JSON.parse(row.data) as HarnessSnapshot,
      createdAt: row.created_at,
    };
  }
  function rowToDiff(row: any): DiffRecord {
    return {
      id: row.id,
      fromSnapshotId: row.from_snapshot_id,
      toSnapshotId: row.to_snapshot_id,
      summary: row.summary,
      diff: JSON.parse(row.diff_json),
      createdAt: row.created_at,
    };
  }
  function rowToRollback(row: any): RollbackRecord {
    return {
      id: row.id,
      snapshotId: row.snapshot_id,
      restoredFromId: row.restored_from_id,
      note: row.note,
      createdAt: row.created_at,
    };
  }

  return {
    saveSnapshot(snapshot) {
      const ts = now();
      const info = insertSnapshot.run(snapshot.takenAt, snapshot.profile, snapshot.version, JSON.stringify(snapshot), ts);
      const rec = this.getSnapshot(Number(info.lastInsertRowid));
      if (!rec) throw new Error("failed to read back saved snapshot");
      return rec;
    },
    getSnapshot(id) {
      const row = selectSnapshot.get(id);
      return row ? rowToSnapshot(row) : null;
    },
    listSnapshots(limit = 50) {
      return (selectSnapshots.all(limit) as any[]).map(rowToSnapshot);
    },
    saveDiff(input) {
      const ts = now();
      const info = insertDiff.run(
        input.fromSnapshotId ?? null,
        input.toSnapshotId ?? null,
        input.summary,
        JSON.stringify(input.diff ?? null),
        ts
      );
      const row = db.prepare("SELECT * FROM diffs WHERE id = ?").get(Number(info.lastInsertRowid));
      return rowToDiff(row);
    },
    listDiffs(limit = 50) {
      return (selectDiffs.all(limit) as any[]).map(rowToDiff);
    },
    recordRollback(input) {
      const ts = now();
      const info = insertRollback.run(input.snapshotId, input.restoredFromId ?? null, input.note ?? null, ts);
      const row = db.prepare("SELECT * FROM rollbacks WHERE id = ?").get(Number(info.lastInsertRowid));
      return rowToRollback(row);
    },
    listRollbacks(limit = 50) {
      return (selectRollbacks.all(limit) as any[]).map(rowToRollback);
    },
    close() {
      db.close();
    },
  };
}
