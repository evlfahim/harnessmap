/**
 * Snapshot parser: validates raw data into a typed HarnessSnapshot.
 * Framework-free: no Node-specific APIs, no UI imports.
 */
import {
  HarnessSnapshot,
  ModelEntry,
  ToolEntry,
  PromptEntry,
  PermissionEntry,
  CostEntry,
  SNAPSHOT_VERSION,
} from "./schema.js";

export class SnapshotValidationError extends Error {
  readonly issues: string[];
  constructor(issues: string[]) {
    super(`Invalid harness snapshot: ${issues.length} issue(s)\n${issues.map((i) => `  - ${i}`).join("\n")}`);
    this.name = "SnapshotValidationError";
    this.issues = issues;
  }
}

const PROMPT_ROLES = ["system", "user", "assistant", "tool"] as const;
const PERMISSION_EFFECTS = ["allow", "deny", "ask"] as const;
const COST_KINDS = ["model", "tool", "prompt", "total"] as const;

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function reqString(v: unknown, path: string, issues: string[]): string | undefined {
  if (typeof v !== "string" || v.length === 0) {
    issues.push(`${path}: expected a non-empty string`);
    return undefined;
  }
  return v;
}

function optString(v: unknown, path: string, issues: string[]): string | undefined {
  if (v === undefined || v === null) return undefined;
  if (typeof v !== "string") {
    issues.push(`${path}: expected a string`);
    return undefined;
  }
  return v;
}

function reqNumber(v: unknown, path: string, issues: string[]): number | undefined {
  if (typeof v !== "number" || !Number.isFinite(v)) {
    issues.push(`${path}: expected a finite number`);
    return undefined;
  }
  return v;
}

function optNumber(v: unknown, path: string, issues: string[]): number | undefined {
  if (v === undefined || v === null) return undefined;
  if (typeof v !== "number" || !Number.isFinite(v)) {
    issues.push(`${path}: expected a finite number`);
    return undefined;
  }
  return v;
}

function parseModel(v: unknown, path: string, issues: string[]): ModelEntry | undefined {
  if (!isRecord(v)) { issues.push(`${path}: expected an object`); return undefined; }
  const id = reqString(v.id, `${path}.id`, issues);
  const provider = reqString(v.provider, `${path}.provider`, issues);
  const name = reqString(v.name, `${path}.name`, issues);
  const contextWindow = reqNumber(v.contextWindow, `${path}.contextWindow`, issues);
  if (contextWindow !== undefined && contextWindow <= 0) {
    issues.push(`${path}.contextWindow: expected a positive number`);
    return undefined;
  }
  const maxOutputTokens = optNumber(v.maxOutputTokens, `${path}.maxOutputTokens`, issues);
  const inputCostPer1M = optNumber(v.inputCostPer1M, `${path}.inputCostPer1M`, issues);
  const outputCostPer1M = optNumber(v.outputCostPer1M, `${path}.outputCostPer1M`, issues);
  const rationale = optString(v.rationale, `${path}.rationale`, issues);
  if (id === undefined || provider === undefined || name === undefined || contextWindow === undefined) return undefined;
  const out: ModelEntry = { id, provider, name, contextWindow };
  if (maxOutputTokens !== undefined) out.maxOutputTokens = maxOutputTokens;
  if (inputCostPer1M !== undefined) out.inputCostPer1M = inputCostPer1M;
  if (outputCostPer1M !== undefined) out.outputCostPer1M = outputCostPer1M;
  if (rationale !== undefined) out.rationale = rationale;
  return out;
}

function parseTool(v: unknown, path: string, issues: string[]): ToolEntry | undefined {
  if (!isRecord(v)) { issues.push(`${path}: expected an object`); return undefined; }
  const id = reqString(v.id, `${path}.id`, issues);
  const name = reqString(v.name, `${path}.name`, issues);
  const category = reqString(v.category, `${path}.category`, issues);
  const description = reqString(v.description, `${path}.description`, issues);
  if (typeof v.enabled !== "boolean") { issues.push(`${path}.enabled: expected a boolean`); }
  const costPerCall = optNumber(v.costPerCall, `${path}.costPerCall`, issues);
  const rationale = optString(v.rationale, `${path}.rationale`, issues);
  if (id === undefined || name === undefined || category === undefined || description === undefined || typeof v.enabled !== "boolean") return undefined;
  const out: ToolEntry = { id, name, category, description, enabled: v.enabled };
  if (costPerCall !== undefined) out.costPerCall = costPerCall;
  if (rationale !== undefined) out.rationale = rationale;
  return out;
}

function parsePrompt(v: unknown, path: string, issues: string[]): PromptEntry | undefined {
  if (!isRecord(v)) { issues.push(`${path}: expected an object`); return undefined; }
  const id = reqString(v.id, `${path}.id`, issues);
  const name = reqString(v.name, `${path}.name`, issues);
  const preview = reqString(v.preview, `${path}.preview`, issues);
  if (typeof v.role !== "string" || !(PROMPT_ROLES as readonly string[]).includes(v.role)) {
    issues.push(`${path}.role: expected one of ${PROMPT_ROLES.join(", ")}`);
  }
  const tokens = optNumber(v.tokens, `${path}.tokens`, issues);
  const rationale = optString(v.rationale, `${path}.rationale`, issues);
  if (id === undefined || name === undefined || preview === undefined || typeof v.role !== "string") return undefined;
  const out: PromptEntry = { id, name, role: v.role as PromptEntry["role"], preview };
  if (tokens !== undefined) out.tokens = tokens;
  if (rationale !== undefined) out.rationale = rationale;
  return out;
}

function parsePermission(v: unknown, path: string, issues: string[]): PermissionEntry | undefined {
  if (!isRecord(v)) { issues.push(`${path}: expected an object`); return undefined; }
  const id = reqString(v.id, `${path}.id`, issues);
  const scope = reqString(v.scope, `${path}.scope`, issues);
  const description = reqString(v.description, `${path}.description`, issues);
  if (typeof v.effect !== "string" || !(PERMISSION_EFFECTS as readonly string[]).includes(v.effect)) {
    issues.push(`${path}.effect: expected one of ${PERMISSION_EFFECTS.join(", ")}`);
  }
  const rationale = optString(v.rationale, `${path}.rationale`, issues);
  if (id === undefined || scope === undefined || description === undefined || typeof v.effect !== "string") return undefined;
  const out: PermissionEntry = { id, scope, effect: v.effect as PermissionEntry["effect"], description };
  if (rationale !== undefined) out.rationale = rationale;
  return out;
}

function parseCost(v: unknown, path: string, issues: string[]): CostEntry | undefined {
  if (!isRecord(v)) { issues.push(`${path}: expected an object`); return undefined; }
  const subject = reqString(v.subject, `${path}.subject`, issues);
  const amount = reqNumber(v.amount, `${path}.amount`, issues);
  const date = reqString(v.date, `${path}.date`, issues);
  if (date !== undefined && Number.isNaN(Date.parse(date))) {
    issues.push(`${path}.date: expected an ISO date string`);
  }
  if (typeof v.kind !== "string" || !(COST_KINDS as readonly string[]).includes(v.kind)) {
    issues.push(`${path}.kind: expected one of ${COST_KINDS.join(", ")}`);
  }
  const note = optString(v.note, `${path}.note`, issues);
  if (subject === undefined || amount === undefined || date === undefined || typeof v.kind !== "string") return undefined;
  const out: CostEntry = { subject, kind: v.kind as CostEntry["kind"], amount, date };
  if (note !== undefined) out.note = note;
  return out;
}

function parseArray<T>(v: unknown, path: string, parse: (x: unknown, p: string, i: string[]) => T | undefined, issues: string[]): T[] {
  if (!Array.isArray(v)) { issues.push(`${path}: expected an array`); return []; }
  const out: T[] = [];
  v.forEach((item, i) => {
    const parsed = parse(item, `${path}[${i}]`, issues);
    if (parsed !== undefined) out.push(parsed);
  });
  return out;
}

/** Validate raw data and return a typed snapshot. Throws SnapshotValidationError. */
export function parseHarnessSnapshot(data: unknown): HarnessSnapshot {
  const issues: string[] = [];
  if (!isRecord(data)) {
    throw new SnapshotValidationError(["root: expected an object"]);
  }
  if (data.version !== SNAPSHOT_VERSION) {
    issues.push(`version: expected ${SNAPSHOT_VERSION}, got ${JSON.stringify(data.version)}`);
  }
  const takenAt = reqString(data.takenAt, "takenAt", issues);
  if (takenAt !== undefined && Number.isNaN(Date.parse(takenAt))) {
    issues.push("takenAt: expected an ISO timestamp string");
  }
  const profile = reqString(data.profile, "profile", issues);

  const models = parseArray(data.models, "models", parseModel, issues);
  const tools = parseArray(data.tools, "tools", parseTool, issues);
  const prompts = parseArray(data.prompts, "prompts", parsePrompt, issues);
  const permissions = parseArray(data.permissions, "permissions", parsePermission, issues);
  const costs = parseArray(data.costs, "costs", parseCost, issues);

  // Cross-section uniqueness checks
  const seen = new Map<string, string>();
  for (const [section, items] of [["models", models], ["tools", tools], ["prompts", prompts], ["permissions", permissions]] as const) {
    for (const item of items) {
      const key = `${section}:${item.id}`;
      if (seen.has(key)) issues.push(`${section}: duplicate id "${item.id}"`);
      seen.set(key, key);
    }
  }

  if (issues.length > 0) throw new SnapshotValidationError(issues);

  return {
    version: SNAPSHOT_VERSION,
    takenAt: takenAt as string,
    profile: profile as string,
    models,
    tools,
    prompts,
    permissions,
    costs,
  };
}

/** Parse a JSON string into a typed snapshot. Throws SnapshotValidationError. */
export function parseHarnessSnapshotJson(json: string): HarnessSnapshot {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch (err) {
    throw new SnapshotValidationError([`JSON parse error: ${(err as Error).message}`]);
  }
  return parseHarnessSnapshot(data);
}
