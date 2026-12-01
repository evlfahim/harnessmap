/**
 * Node-side file loader for harness snapshots.
 * Kept separate from the pure parser so the parser stays framework-free.
 */
import { readFileSync } from "node:fs";
import { parseHarnessSnapshotJson } from "./parser.js";
import type { HarnessSnapshot } from "./schema.js";

export function loadHarnessSnapshotFile(path: string): HarnessSnapshot {
  const raw = readFileSync(path, "utf8");
  return parseHarnessSnapshotJson(raw);
}
