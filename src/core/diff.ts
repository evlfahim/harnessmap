/**
 * Diff engine: compare two snapshots and produce a structured, explainable diff.
 *
 * Framework-free: no Node-specific APIs, no UI imports.
 */
import type { HarnessSnapshot } from "./schema.js";

export type DiffSection = "models" | "tools" | "prompts" | "permissions" | "costs";
export type ChangeKind = "added" | "removed" | "changed";

export interface FieldChange {
  field: string;
  before: unknown;
  after: unknown;
}

export interface SettingChange {
  section: DiffSection;
  id: string;
  kind: ChangeKind;
  changes: FieldChange[];
  /** Human-readable explanation of the change. */
  explanation: string;
}

export interface SnapshotDiff {
  from: { profile: string; takenAt: string };
  to: { profile: string; takenAt: string };
  changes: SettingChange[];
  summary: { added: number; removed: number; changed: number; unchanged: number };
}

function fmt(v: unknown): string {
  if (v === undefined) return "(unset)";
  if (typeof v === "string") return JSON.stringify(v);
  return String(v);
}

function diffEntries<T>(
  section: DiffSection,
  before: T[],
  after: T[],
  keyOf: (e: T) => string,
  idOf: (e: T) => string,
): SettingChange[] {
  const beforeMap = new Map(before.map((e) => [keyOf(e), e]));
  const afterMap = new Map(after.map((e) => [keyOf(e), e]));
  const changes: SettingChange[] = [];

  for (const [key, after] of afterMap) {
    const before = beforeMap.get(key);
    if (!before) {
      changes.push({
        section,
        id: idOf(after),
        kind: "added",
        changes: [],
        explanation: `${section.slice(0, -1)} "${idOf(after)}" added.`,
      });
      continue;
    }
    const fieldChanges: FieldChange[] = [];
    const b = before as Record<string, unknown>;
    const a = after as Record<string, unknown>;
    const fields = new Set([...Object.keys(b), ...Object.keys(a)]);
    for (const f of fields) {
      if (f === "id") continue;
      if (JSON.stringify(b[f]) !== JSON.stringify(a[f])) {
        fieldChanges.push({ field: f, before: b[f], after: a[f] });
      }
    }
    if (fieldChanges.length > 0) {
      const parts = fieldChanges.map((c) => `${c.field}: ${fmt(c.before)} → ${fmt(c.after)}`);
      changes.push({
        section,
        id: idOf(after),
        kind: "changed",
        changes: fieldChanges,
        explanation: `${section.slice(0, -1)} "${idOf(after)}" changed: ${parts.join("; ")}.`,
      });
    }
  }

  for (const [key, before] of beforeMap) {
    if (!afterMap.has(key)) {
      changes.push({
        section,
        id: idOf(before),
        kind: "removed",
        changes: [],
        explanation: `${section.slice(0, -1)} "${idOf(before)}" removed.`,
      });
    }
  }

  return changes;
}

function costKey(c: { subject: string; kind: string; date: string }): string {
  return `${c.kind}:${c.subject}:${c.date}`;
}

/** Compare two snapshots; returns a structured, explainable diff. */
export function diffSnapshots(from: HarnessSnapshot, to: HarnessSnapshot): SnapshotDiff {
  const changes: SettingChange[] = [
    ...diffEntries("models", from.models, to.models, (m) => m.id, (m) => m.id),
    ...diffEntries("tools", from.tools, to.tools, (t) => t.id, (t) => t.id),
    ...diffEntries("prompts", from.prompts, to.prompts, (p) => p.id, (p) => p.id),
    ...diffEntries("permissions", from.permissions, to.permissions, (p) => p.id, (p) => p.id),
    ...diffEntries("costs", from.costs, to.costs, costKey, (c) => `${c.kind}:${c.subject}@${c.date}`),
  ];

  const summary = { added: 0, removed: 0, changed: 0, unchanged: 0 };
  for (const c of changes) summary[c.kind]++;
  const toTotal =
    to.models.length + to.tools.length + to.prompts.length + to.permissions.length + to.costs.length;
  summary.unchanged = Math.max(0, toTotal - summary.added - summary.changed);

  return {
    from: { profile: from.profile, takenAt: from.takenAt },
    to: { profile: to.profile, takenAt: to.takenAt },
    changes,
    summary,
  };
}
