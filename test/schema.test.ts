import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { describe, it, expect } from "vitest";
import { isHarnessSnapshot, SNAPSHOT_VERSION } from "../src/core/index.js";

const here = dirname(fileURLToPath(import.meta.url));
const fixture = JSON.parse(readFileSync(join(here, "..", "fixtures", "sample-harness.json"), "utf8"));

describe("harness snapshot schema", () => {
  it("accepts the sample fixture", () => {
    expect(isHarnessSnapshot(fixture)).toBe(true);
  });
  it("has version 1", () => {
    expect(fixture.version).toBe(SNAPSHOT_VERSION);
  });
  it("rejects malformed values", () => {
    expect(isHarnessSnapshot(null)).toBe(false);
    expect(isHarnessSnapshot({})).toBe(false);
    expect(isHarnessSnapshot({ ...fixture, models: "nope" })).toBe(false);
  });
  it("fixture has all sections populated", () => {
    expect(fixture.models.length).toBeGreaterThan(0);
    expect(fixture.tools.length).toBeGreaterThan(0);
    expect(fixture.prompts.length).toBeGreaterThan(0);
    expect(fixture.permissions.length).toBeGreaterThan(0);
    expect(fixture.costs.length).toBeGreaterThan(0);
  });
});
