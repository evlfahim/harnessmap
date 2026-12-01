import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openStore, type Store } from "../src/core/store.js";
import { loadHarnessSnapshotFile } from "../src/core/load.js";

let dir: string;
let store: Store;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "harnessmap-store-"));
  store = openStore(join(dir, "test.db"));
});
afterEach(() => {
  store.close();
  rmSync(dir, { recursive: true, force: true });
});

describe("local store", () => {
  it("saves and reads back a snapshot", () => {
    const snap = loadHarnessSnapshotFile("fixtures/sample-harness.json");
    const rec = store.saveSnapshot(snap);
    expect(rec.id).toBeGreaterThan(0);
    expect(rec.profile).toBe(snap.profile);
    expect(rec.data.models).toHaveLength(snap.models.length);
    const fetched = store.getSnapshot(rec.id);
    expect(fetched?.data).toEqual(snap);
  });

  it("lists snapshots newest first", () => {
    const snap = loadHarnessSnapshotFile("fixtures/sample-harness.json");
    store.saveSnapshot(snap);
    store.saveSnapshot({ ...snap, profile: "second" });
    const list = store.listSnapshots();
    expect(list).toHaveLength(2);
    expect(list[0].profile).toBe("second");
  });

  it("saves and lists diffs", () => {
    const rec = store.saveDiff({ fromSnapshotId: 1, toSnapshotId: 2, summary: "1 change", diff: { changes: [] } });
    expect(rec.id).toBeGreaterThan(0);
    const list = store.listDiffs();
    expect(list[0].summary).toBe("1 change");
    expect(list[0].diff).toEqual({ changes: [] });
  });

  it("records and lists rollbacks", () => {
    const rec = store.recordRollback({ snapshotId: 1, restoredFromId: 2, note: "test" });
    expect(rec.restoredFromId).toBe(2);
    const list = store.listRollbacks();
    expect(list).toHaveLength(1);
    expect(list[0].note).toBe("test");
  });

  it("returns null for missing snapshot", () => {
    expect(store.getSnapshot(999)).toBeNull();
  });
});
