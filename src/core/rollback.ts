/**
 * Rollback: restore a prior snapshot version, record the rollback event,
 * and verify the restored state.
 *
 * Framework-free: depends only on the Store interface.
 */
import type { Store, SnapshotRecord, RollbackRecord } from "./store.js";
import type { HarnessSnapshot } from "./schema.js";

export interface RollbackResult {
  /** The new snapshot record created by the rollback (the restored state). */
  restored: SnapshotRecord;
  /** The rollback event record. */
  rollback: RollbackRecord;
  /** True when the restored snapshot's data deep-equals the target snapshot's data. */
  verified: boolean;
}

export class RollbackError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RollbackError";
  }
}

function deepEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * Restore the snapshot with the given id. A new snapshot record is created
 * (takenAt = now) carrying the target's data, and a rollback event is recorded.
 * Throws RollbackError if the target snapshot does not exist.
 */
export function rollback(store: Store, targetSnapshotId: number, note?: string): RollbackResult {
  const target = store.getSnapshot(targetSnapshotId);
  if (!target) {
    throw new RollbackError(`snapshot ${targetSnapshotId} not found`);
  }
  const restoredData: HarnessSnapshot = JSON.parse(JSON.stringify(target.data));
  restoredData.takenAt = new Date().toISOString();
  const restored = store.saveSnapshot(restoredData);
  const rollbackRecord = store.recordRollback({
    snapshotId: restored.id,
    restoredFromId: target.id,
    note: note ?? null,
  });
  const { takenAt: _r, ...restoredRest } = restored.data;
  const { takenAt: _t, ...targetRest } = target.data;
  const verified = deepEqual(restoredRest, targetRest);
  return { restored, rollback: rollbackRecord, verified };
}
