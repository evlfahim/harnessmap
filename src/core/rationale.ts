/**
 * 'Why this exists' annotation layer.
 *
 * Each setting in a snapshot carries a human-readable rationale. Resolution order:
 *   1. explicit rationale already present on the entry (source: "explicit")
 *   2. built-in/custom docs lookup by id/scope/category (source: "docs")
 *   3. heuristic generated from the entry's fields (source: "heuristic")
 *
 * Framework-free: no Node-specific APIs, no UI imports.
 */
import type { HarnessSnapshot, ModelEntry, ToolEntry, PromptEntry, PermissionEntry } from "./schema.js";

export type RationaleSource = "explicit" | "docs" | "heuristic";

export interface Rationale {
  text: string;
  source: RationaleSource;
}

export type DocsMap = Record<string, string>;

/** Built-in docs: well-known ids/scopes/categories with stable rationales. */
export const BUILTIN_DOCS: DocsMap = {
  "gpt-4o": "Primary coding model; strong balance of quality and cost.",
  "claude-sonnet-4": "Fallback for long-context refactors.",
  "fs.read": "Required to inspect code.",
  "fs.write": "Required to apply edits.",
  "shell.exec": "Runs tests and builds; gated by permissions.",
  "web.search": "Disabled by default to keep costs predictable.",
  "system.base": "Defines agent identity and tool-use rules.",
  "system.style": "Keeps edits minimal and reviewable.",
  "fs:read": "Read-only access is safe.",
  "shell:exec": "Shell commands can have side effects; ask first.",
  "net:outbound": "Disabled by default for privacy.",
};

function modelHeuristic(m: ModelEntry): string {
  const parts: string[] = [];
  if (m.contextWindow >= 128000) parts.push("large context window for long-running tasks");
  if (m.inputCostPer1M !== undefined && m.inputCostPer1M <= 3) parts.push("cost-efficient input pricing");
  if (m.maxOutputTokens !== undefined && m.maxOutputTokens >= 8192) parts.push("generous output budget");
  if (parts.length === 0) return `Model "${m.name}" (${m.provider}) provides ${m.contextWindow.toLocaleString()}-token context.`;
  return `Included for ${parts.join(" and ")}.`;
}

function toolHeuristic(t: ToolEntry): string {
  if (!t.enabled) return `Disabled by default (${t.category}) to reduce cost and attack surface.`;
  const parts: string[] = [`${t.category} tool`];
  if (t.costPerCall !== undefined && t.costPerCall > 0) parts.push(`costs $${t.costPerCall} per call`);
  return `${t.name}: ${parts.join(", ")}. ${t.description}.`;
}

function promptHeuristic(p: PromptEntry): string {
  const roleText: Record<PromptEntry["role"], string> = {
    system: "System prompt: sets agent identity and tool-use rules.",
    user: "User prompt: carries the task or instruction.",
    assistant: "Assistant prompt: shapes the model's response style.",
    tool: "Tool prompt: frames tool results for the model.",
  };
  return roleText[p.role];
}

function permissionHeuristic(p: PermissionEntry): string {
  const effectText: Record<PermissionEntry["effect"], string> = {
    allow: "Allowed: low-risk operation.",
    deny: "Denied: high-risk or unwanted operation.",
    ask: "Ask first: side effects or uncertainty warrant human approval.",
  };
  return `${effectText[p.effect]} Scope "${p.scope}": ${p.description}.`;
}

function lookupDocs(docs: DocsMap, keys: (string | undefined)[]): string | undefined {
  for (const k of keys) {
    if (k && docs[k]) return docs[k];
  }
  return undefined;
}

export function rationaleForModel(m: ModelEntry, docs: DocsMap = BUILTIN_DOCS): Rationale {
  if (m.rationale) return { text: m.rationale, source: "explicit" };
  const d = lookupDocs(docs, [m.id, m.name]);
  if (d) return { text: d, source: "docs" };
  return { text: modelHeuristic(m), source: "heuristic" };
}

export function rationaleForTool(t: ToolEntry, docs: DocsMap = BUILTIN_DOCS): Rationale {
  if (t.rationale) return { text: t.rationale, source: "explicit" };
  const d = lookupDocs(docs, [t.id, t.category]);
  if (d) return { text: d, source: "docs" };
  return { text: toolHeuristic(t), source: "heuristic" };
}

export function rationaleForPrompt(p: PromptEntry, docs: DocsMap = BUILTIN_DOCS): Rationale {
  if (p.rationale) return { text: p.rationale, source: "explicit" };
  const d = lookupDocs(docs, [p.id]);
  if (d) return { text: d, source: "docs" };
  return { text: promptHeuristic(p), source: "heuristic" };
}

export function rationaleForPermission(p: PermissionEntry, docs: DocsMap = BUILTIN_DOCS): Rationale {
  if (p.rationale) return { text: p.rationale, source: "explicit" };
  const d = lookupDocs(docs, [p.id, p.scope]);
  if (d) return { text: d, source: "docs" };
  return { text: permissionHeuristic(p), source: "heuristic" };
}

export interface AnnotatedSnapshot extends HarnessSnapshot {
  /** Keyed by "<section>:<id>" */
  annotations: Record<string, Rationale>;
}

/** Attach a rationale to every setting in the snapshot. */
export function annotateSnapshot(snapshot: HarnessSnapshot, docs: DocsMap = BUILTIN_DOCS): AnnotatedSnapshot {
  const annotations: Record<string, Rationale> = {};
  for (const m of snapshot.models) annotations[`models:${m.id}`] = rationaleForModel(m, docs);
  for (const t of snapshot.tools) annotations[`tools:${t.id}`] = rationaleForTool(t, docs);
  for (const p of snapshot.prompts) annotations[`prompts:${p.id}`] = rationaleForPrompt(p, docs);
  for (const p of snapshot.permissions) annotations[`permissions:${p.id}`] = rationaleForPermission(p, docs);
  return { ...snapshot, annotations };
}
