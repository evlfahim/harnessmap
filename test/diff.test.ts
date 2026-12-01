import { describe, it, expect } from "vitest";
import { diffSnapshots } from "../src/core/diff.js";
import type { HarnessSnapshot } from "../src/core/schema.js";

const base: HarnessSnapshot = {
  version: 1,
  takenAt: "2026-12-01T00:00:00Z",
  profile: "default",
  models: [{ id: "gpt-4o", provider: "openai", name: "GPT-4o", contextWindow: 128000 }],
  tools: [{ id: "fs.read", name: "FS Read", category: "filesystem", description: "Read files", enabled: true }],
  prompts: [{ id: "system.base", name: "Base", role: "system", preview: "You are..." }],
  permissions: [{ id: "fs:read", scope: "fs:read", effect: "allow", description: "Read files" }],
  costs: [{ subject: "gpt-4o", kind: "model", amount: 1.5, date: "2026-12-01" }],
};

describe("diffSnapshots", () => {
  it("reports no changes for identical snapshots", () => {
    const d = diffSnapshots(base, structuredClone(base));
    expect(d.changes).toHaveLength(0);
    expect(d.summary).toEqual({ added: 0, removed: 0, changed: 0, unchanged: 5 });
  });

  it("detects added, removed and changed entries", () => {
    const next = structuredClone(base);
    next.models[0].contextWindow = 200000;
    next.tools.push({ id: "shell.exec", name: "Shell", category: "shell", description: "Run", enabled: true });
    next.prompts = [];
    const d = diffSnapshots(base, next);
    const kinds = d.changes.map((c) => `${c.kind}:${c.section}:${c.id}`);
    expect(kinds).toContain("changed:models:gpt-4o");
    expect(kinds).toContain("added:tools:shell.exec");
    expect(kinds).toContain("removed:prompts:system.base");
    expect(d.summary.changed).toBe(1);
    expect(d.summary.added).toBe(1);
    expect(d.summary.removed).toBe(1);
    const modelChange = d.changes.find((c) => c.id === "gpt-4o")!;
    expect(modelChange.changes[0]).toMatchObject({ field: "contextWindow", before: 128000, after: 200000 });
    expect(modelChange.explanation).toContain("contextWindow");
  });

  it("diffs cost entries by subject/kind/date", () => {
    const next = structuredClone(base);
    next.costs[0].amount = 2.5;
    const d = diffSnapshots(base, next);
    expect(d.changes.some((c) => c.section === "costs" && c.kind === "changed")).toBe(true);
  });
});

describe("diff edge cases", () => {
  it("detects removed entries", () => {
    const d = diffSnapshots(base, { ...structuredClone(base), tools: [] });
    expect(d.changes.some((c) => c.kind === "removed" && c.section === "tools")).toBe(true);
  });
  it("reports unchanged count", () => {
    const d = diffSnapshots(base, structuredClone(base));
    expect(d.summary.unchanged).toBe(5);
  });
  it("handles empty snapshots", () => {
    const empty: HarnessSnapshot = { ...structuredClone(base), models: [], tools: [], prompts: [], permissions: [], costs: [] };
    const d = diffSnapshots(empty, empty);
    expect(d.changes).toHaveLength(0);
  });
});
