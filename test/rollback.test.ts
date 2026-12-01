import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openStore, rollback, RollbackError } from "../src/core/index.js";
import type { HarnessSnapshot } from "../src/core/index.js";

const sample: HarnessSnapshot = {
  version: 1,
  takenAt: "2026-12-01T00:00:00.000Z",
  profile: "default",
  models: [{ id: "m1", provider: "p", name: "M1", contextWindow: 1000 }],
  tools: [],
  prompts: [],
  permissions: [],
  costs: [],
};

let dir: string;
let store: ReturnType<typeof openStore>;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "hm-rollback-"));
  store = openStore(join(dir, "test.db"));
});
afterEach(() => {
  store.close();
  rmSync(dir, { recursive: true, force: true });
});

describe("rollback", () => {
  it("restores a prior snapshot and records the event", () => {
    const target = store.saveSnapshot(sample);
    const result = rollback(store, target.id, "test rollback");
    expect(result.verified).toBe(true);
    expect(result.rollback.restoredFromId).toBe(target.id);
    expect(result.rollback.note).toBe("test rollback");
    expect(result.restored.id).not.toBe(target.id);
    expect(result.restored.data.models).toEqual(target.data.models);
    expect(store.listRollbacks()).toHaveLength(1);
  });

  it("throws RollbackError for missing snapshot", () => {
    expect(() => rollback(store, 999)).toThrow(RollbackError);
  });

  it("restored snapshot differs from target only in takenAt", () => {
    const target = store.saveSnapshot(sample);
    const result = rollback(store, target.id);
    expect(result.restored.data.profile).toBe(target.data.profile);
    expect(result.restored.data.version).toBe(target.data.version);
  });
});

describe("rollback edge cases", () => {
  it("rollback of a snapshot created by rollback still verifies", () => {
    const target = store.saveSnapshot(sample);
    const first = rollback(store, target.id);
    const second = rollback(store, first.restored.id);
    expect(second.verified).toBe(true);
    expect(store.listRollbacks()).toHaveLength(2);
  });
  it("rollback without note stores null note", () => {
    const target = store.saveSnapshot(sample);
    const r = rollback(store, target.id);
    expect(r.rollback.note).toBeNull();
  });
});
