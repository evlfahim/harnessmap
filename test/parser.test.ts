import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { describe, it, expect } from "vitest";
import {
  parseHarnessSnapshot,
  parseHarnessSnapshotJson,
  loadHarnessSnapshotFile,
  SnapshotValidationError,
} from "../src/core/index.js";

const here = dirname(fileURLToPath(import.meta.url));
const fixturePath = join(here, "..", "fixtures", "sample-harness.json");

describe("snapshot parser", () => {
  it("parses the sample fixture", () => {
    const snap = loadHarnessSnapshotFile(fixturePath);
    expect(snap.version).toBe(1);
    expect(snap.profile).toBe("default");
    expect(snap.models).toHaveLength(2);
    expect(snap.tools).toHaveLength(4);
    expect(snap.prompts).toHaveLength(2);
    expect(snap.permissions).toHaveLength(3);
    expect(snap.costs).toHaveLength(5);
  });

  it("parses from a JSON string", () => {
    const snap = parseHarnessSnapshotJson(readFileSync(fixturePath, "utf8"));
    expect(snap.models[0].id).toBe("gpt-4o");
  });

  it("rejects invalid JSON", () => {
    expect(() => parseHarnessSnapshotJson("{not json")).toThrow(SnapshotValidationError);
  });

  it("rejects wrong version", () => {
    const raw = JSON.parse(readFileSync(fixturePath, "utf8"));
    raw.version = 2;
    expect(() => parseHarnessSnapshot(raw)).toThrow(SnapshotValidationError);
  });

  it("rejects missing required fields with detailed issues", () => {
    const raw = JSON.parse(readFileSync(fixturePath, "utf8"));
    raw.models[0].contextWindow = "big";
    raw.tools[0].enabled = "yes";
    try {
      parseHarnessSnapshot(raw);
      expect.unreachable();
    } catch (err) {
      const e = err as SnapshotValidationError;
      expect(e.issues.some((i) => i.includes("contextWindow"))).toBe(true);
      expect(e.issues.some((i) => i.includes("enabled"))).toBe(true);
    }
  });

  it("rejects duplicate ids within a section", () => {
    const raw = JSON.parse(readFileSync(fixturePath, "utf8"));
    raw.tools.push({ ...raw.tools[0] });
    expect(() => parseHarnessSnapshot(raw)).toThrow(/duplicate id/);
  });

  it("rejects invalid enum values", () => {
    const raw = JSON.parse(readFileSync(fixturePath, "utf8"));
    raw.prompts[0].role = "wizard";
    raw.permissions[0].effect = "maybe";
    raw.costs[0].kind = "mystery";
    expect(() => parseHarnessSnapshot(raw)).toThrow(SnapshotValidationError);
  });

  it("rejects non-object root", () => {
    expect(() => parseHarnessSnapshot([1, 2, 3])).toThrow(SnapshotValidationError);
  });
});

describe("parser edge cases", () => {
  it("rejects empty costs array entries with missing amount", () => {
    const raw = JSON.parse(readFileSync(fixturePath, "utf8"));
    raw.costs[0] = { subject: "x", kind: "tool", date: "2026-12-01" };
    expect(() => parseHarnessSnapshot(raw)).toThrow(SnapshotValidationError);
  });
  it("rejects negative contextWindow", () => {
    const raw = JSON.parse(readFileSync(fixturePath, "utf8"));
    raw.models[0].contextWindow = -5;
    expect(() => parseHarnessSnapshot(raw)).toThrow(SnapshotValidationError);
  });
  it("rejects duplicate ids across sections is allowed (ids scoped per section)", () => {
    const raw = JSON.parse(readFileSync(fixturePath, "utf8"));
    raw.tools[0].id = raw.models[0].id; // same id in different section: fine
    expect(() => parseHarnessSnapshot(raw)).not.toThrow();
  });
});
