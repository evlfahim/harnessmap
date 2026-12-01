import { describe, it, expect } from "vitest";
import { aggregateCosts, costSummary, costTrend, toolPromptBreakdown } from "../src/core/index.js";
import type { HarnessSnapshot } from "../src/core/index.js";

const snap: HarnessSnapshot = {
  version: 1, takenAt: "2026-12-01T00:00:00.000Z", profile: "default",
  models: [], tools: [], prompts: [], permissions: [],
  costs: [
    { subject: "gpt-4o", kind: "model", amount: 1.24, date: "2026-11-28" },
    { subject: "shell.exec", kind: "tool", amount: 0.03, date: "2026-11-28" },
    { subject: "system.base", kind: "prompt", amount: 0.05, date: "2026-11-28" },
    { subject: "shell.exec", kind: "tool", amount: 0.02, date: "2026-11-30" },
    { subject: "gpt-4o", kind: "model", amount: 0.87, date: "2026-11-30" },
    { subject: "total", kind: "total", amount: 2.19, date: "2026-11-30" },
  ],
};

describe("cost attribution", () => {
  it("aggregates per-subject totals", () => {
    const agg = aggregateCosts(snap.costs);
    const shell = agg.find((a) => a.kind === "tool" && a.subject === "shell.exec");
    expect(shell?.total).toBeCloseTo(0.05);
    expect(shell?.count).toBe(2);
  });
  it("summarizes totals by kind", () => {
    const s = costSummary(snap);
    expect(s.byKind.model).toBeCloseTo(2.11);
    expect(s.byKind.tool).toBeCloseTo(0.05);
    expect(s.byKind.prompt).toBeCloseTo(0.05);
    expect(s.total).toBeCloseTo(2.21); // excludes the "total" kind to avoid double counting
  });
  it("builds a trend over dates", () => {
    const trend = costTrend(snap.costs);
    expect(trend.map((t) => t.date)).toEqual(["2026-11-28", "2026-11-30"]);
    expect(trend[0].entries).toBe(3);
    expect(trend[1].total).toBeCloseTo(0.89); // excludes the "total" kind
  });
  it("accepts an array of snapshots", () => {
    const trend = costTrend([snap, snap]);
    expect(trend).toHaveLength(2);
    expect(trend[0].entries).toBe(6);
  });
  it("breaks down tools and prompts", () => {
    const { tools, prompts } = toolPromptBreakdown(snap);
    expect(tools).toHaveLength(1);
    expect(prompts).toHaveLength(1);
    expect(prompts[0].subject).toBe("system.base");
  });
});

describe("cost edge cases", () => {
  it("aggregateCosts sorts by total descending", () => {
    const agg = aggregateCosts(snap.costs);
    for (let i = 1; i < agg.length; i++) expect(agg[i - 1].total).toBeGreaterThanOrEqual(agg[i].total);
  });
  it("costTrend with empty input returns []", () => {
    expect(costTrend([])).toEqual([]);
  });
  it("costSummary with no costs returns zeros", () => {
    const s = costSummary({ ...snap, costs: [] });
    expect(s.total).toBe(0);
    expect(s.byKind.model).toBe(0);
  });
  it("average is total/count", () => {
    const agg = aggregateCosts(snap.costs);
    const shell = agg.find((a) => a.subject === "shell.exec")!;
    expect(shell.average).toBeCloseTo(shell.total / shell.count);
  });
});
