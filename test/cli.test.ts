import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CLI = "dist/cli/index.js";
const FIXTURE = "fixtures/sample-harness.json";
let dir: string;
let db: string;

function run(...args: string[]) {
  return JSON.parse(execFileSync("node", [CLI, ...args, "--db", db], { encoding: "utf8" }));
}

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "harnessmap-cli-"));
  db = join(dir, "test.db");
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("CLI", () => {
  it("snapshot saves and reports counts", () => {
    const out = run("snapshot", FIXTURE);
    expect(out.id).toBeGreaterThan(0);
    expect(out.counts.models).toBe(2);
    expect(out.annotations).toBeGreaterThan(0);
  });
  it("costs returns summary", () => {
    const out = run("costs", "1");
    expect(out.total).toBeGreaterThan(0);
    expect(out.breakdown.tools).toBeDefined();
  });
  it("costs with no argument defaults to latest snapshot", () => {
    const out = run("costs");
    expect(out.id).toBeGreaterThan(0);
    expect(out.total).toBeGreaterThan(0);
  });
  it("diff of identical snapshots has no changes", () => {
    const out = run("diff", "1", "1");
    expect(out.summary.changed).toBe(0);
  });
  it("rollback restores and verifies", () => {
    const out = run("rollback", "1", "--note", "test");
    expect(out.verified).toBe(true);
    expect(out.restoredFromId).toBe(1);
  });
  it("list returns saved snapshots", () => {
    const out = run("list");
    expect(Array.isArray(out)).toBe(true);
    expect(out.length).toBeGreaterThan(0);
  });
});
