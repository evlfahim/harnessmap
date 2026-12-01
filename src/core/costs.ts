/**
 * Cost attribution: aggregate per-tool/per-prompt (and model/total) spend
 * and expose a trend query over time.
 *
 * Framework-free: no Node-specific APIs, no UI imports.
 */
import type { HarnessSnapshot, CostEntry } from "./schema.js";

export interface CostAggregate {
  kind: CostEntry["kind"];
  subject: string;
  total: number;
  count: number;
  /** Average per-entry amount in USD */
  average: number;
}

export interface CostSummary {
  total: number;
  byKind: Record<CostEntry["kind"], number>;
  aggregates: CostAggregate[];
}

export interface TrendPoint {
  date: string;
  total: number;
  byKind: Record<CostEntry["kind"], number>;
  entries: number;
}

const KINDS: CostEntry["kind"][] = ["model", "tool", "prompt", "total"];

function emptyByKind(): Record<CostEntry["kind"], number> {
  return { model: 0, tool: 0, prompt: 0, total: 0 };
}

/** Aggregate cost entries into per-subject totals. */
export function aggregateCosts(entries: CostEntry[]): CostAggregate[] {
  const map = new Map<string, CostAggregate>();
  for (const e of entries) {
    const key = `${e.kind}:${e.subject}`;
    const cur = map.get(key) ?? { kind: e.kind, subject: e.subject, total: 0, count: 0, average: 0 };
    cur.total += e.amount;
    cur.count += 1;
    map.set(key, cur);
  }
  const out = [...map.values()];
  for (const a of out) a.average = a.count > 0 ? a.total / a.count : 0;
  return out.sort((a, b) => b.total - a.total);
}

/** Full cost summary for a snapshot. */
export function costSummary(snapshot: HarnessSnapshot): CostSummary {
  const byKind = emptyByKind();
  let total = 0;
  for (const e of snapshot.costs) {
    byKind[e.kind] += e.amount;
    if (e.kind !== "total") total += e.amount;
  }
  return { total, byKind, aggregates: aggregateCosts(snapshot.costs) };
}

/** Trend of spend over time, grouped by date. Accepts entries or snapshots. */
export function costTrend(input: CostEntry[] | HarnessSnapshot[]): TrendPoint[] {
  const entries: CostEntry[] = Array.isArray(input) && input.length > 0 && "kind" in (input[0] as any)
    ? (input as CostEntry[])
    : (input as HarnessSnapshot[]).flatMap((s) => s.costs);
  const byDate = new Map<string, TrendPoint>();
  for (const e of entries) {
    const point = byDate.get(e.date) ?? { date: e.date, total: 0, byKind: emptyByKind(), entries: 0 };
    if (e.kind !== "total") point.total += e.amount;
    point.byKind[e.kind] += e.amount;
    point.entries += 1;
    byDate.set(e.date, point);
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

/** Per-tool and per-prompt spend breakdown (excludes model/total kinds). */
export function toolPromptBreakdown(snapshot: HarnessSnapshot): { tools: CostAggregate[]; prompts: CostAggregate[] } {
  const agg = aggregateCosts(snapshot.costs);
  return {
    tools: agg.filter((a) => a.kind === "tool"),
    prompts: agg.filter((a) => a.kind === "prompt"),
  };
}
