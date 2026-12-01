import { describe, it, expect } from "vitest";
import { parseHarnessSnapshotJson } from "../src/core/parser.js";
import { readFileSync } from "node:fs";
import {
  annotateSnapshot,
  rationaleForModel,
  rationaleForTool,
  rationaleForPrompt,
  rationaleForPermission,
  BUILTIN_DOCS,
} from "../src/core/rationale.js";

const fixture = parseHarnessSnapshotJson(readFileSync("fixtures/sample-harness.json", "utf8"));

describe("rationale layer", () => {
  it("annotates every setting in the fixture", () => {
    const ann = annotateSnapshot(fixture);
    for (const m of fixture.models) expect(ann.annotations[`models:${m.id}`].text.length).toBeGreaterThan(0);
    for (const t of fixture.tools) expect(ann.annotations[`tools:${t.id}`].text.length).toBeGreaterThan(0);
    for (const p of fixture.prompts) expect(ann.annotations[`prompts:${p.id}`].text.length).toBeGreaterThan(0);
    for (const p of fixture.permissions) expect(ann.annotations[`permissions:${p.id}`].text.length).toBeGreaterThan(0);
  });

  it("prefers explicit rationale", () => {
    const m = fixture.models[0];
    expect(rationaleForModel(m).source).toBe("explicit");
    expect(rationaleForModel(m).text).toBe(m.rationale);
  });

  it("falls back to docs lookup", () => {
    const m = { ...fixture.models[0], id: "gpt-4o", rationale: undefined };
    expect(rationaleForModel(m).source).toBe("docs");
    expect(rationaleForModel(m).text).toBe(BUILTIN_DOCS["gpt-4o"]);
  });

  it("falls back to heuristic when no docs match", () => {
    const m = { id: "unknown-model", provider: "x", name: "Unknown", contextWindow: 200000 };
    const r = rationaleForModel(m);
    expect(r.source).toBe("heuristic");
    expect(r.text.length).toBeGreaterThan(0);
  });

  it("heuristic for disabled tool mentions disabled", () => {
    const t = { id: "x", name: "X", category: "network", description: "d", enabled: false };
    expect(rationaleForTool(t).text).toMatch(/[Dd]isabled/);
  });

  it("heuristic for prompt reflects role", () => {
    const p = { id: "x", name: "X", role: "system" as const, preview: "p" };
    expect(rationaleForPrompt(p).text).toMatch(/System prompt/);
  });

  it("heuristic for permission reflects effect", () => {
    const p = { id: "x", scope: "net:unknown", effect: "ask" as const, description: "d" };
    expect(rationaleForPermission(p).text).toMatch(/Ask first/);
  });

  it("custom docs override builtin", () => {
    const m = { id: "gpt-4o", provider: "openai", name: "GPT-4o", contextWindow: 128000 };
    const r = rationaleForModel(m, { "gpt-4o": "custom rationale" });
    expect(r.text).toBe("custom rationale");
    expect(r.source).toBe("docs");
  });
});
