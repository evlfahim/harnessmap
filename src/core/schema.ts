/**
 * HarnessMap typed snapshot schema.
 * Framework-free: no UI imports, no Node-specific APIs.
 */

export interface ModelEntry {
  /** Unique model id, e.g. "gpt-4o" */
  id: string;
  /** Provider, e.g. "openai" */
  provider: string;
  /** Human-readable display name */
  name: string;
  /** Context window in tokens */
  contextWindow: number;
  /** Max output tokens */
  maxOutputTokens?: number;
  /** Cost per 1M input tokens, USD */
  inputCostPer1M?: number;
  /** Cost per 1M output tokens, USD */
  outputCostPer1M?: number;
  /** Free-form rationale (why this model is in the harness) */
  rationale?: string;
}

export interface ToolEntry {
  id: string;
  name: string;
  /** Category, e.g. "filesystem", "shell", "network" */
  category: string;
  description: string;
  /** Whether the tool is enabled */
  enabled: boolean;
  /** Per-call cost in USD, if any */
  costPerCall?: number;
  rationale?: string;
}

export interface PromptEntry {
  id: string;
  name: string;
  /** Role: system, user, assistant, tool */
  role: "system" | "user" | "assistant" | "tool";
  /** Short preview of the prompt text */
  preview: string;
  /** Token estimate */
  tokens?: number;
  rationale?: string;
}

export interface PermissionEntry {
  id: string;
  /** Permission scope, e.g. "fs:read", "shell:exec" */
  scope: string;
  /** Effect: allow, deny, ask */
  effect: "allow" | "deny" | "ask";
  description: string;
  rationale?: string;
}

export interface CostEntry {
  /** What the cost is attributed to: a model id, tool id, or prompt id */
  subject: string;
  /** Subject kind */
  kind: "model" | "tool" | "prompt" | "total";
  /** Amount in USD */
  amount: number;
  /** ISO date of the spend record */
  date: string;
  /** Optional note */
  note?: string;
}

export interface HarnessSnapshot {
  /** Snapshot schema version */
  version: 1;
  /** ISO timestamp of when the snapshot was taken */
  takenAt: string;
  /** Harness name/profile, e.g. "default" */
  profile: string;
  models: ModelEntry[];
  tools: ToolEntry[];
  prompts: PromptEntry[];
  permissions: PermissionEntry[];
  costs: CostEntry[];
}

export const SNAPSHOT_VERSION = 1 as const;

/** Lightweight runtime shape check (full validation lives in the parser). */
export function isHarnessSnapshot(value: unknown): value is HarnessSnapshot {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    v.version === 1 &&
    typeof v.takenAt === "string" &&
    typeof v.profile === "string" &&
    Array.isArray(v.models) &&
    Array.isArray(v.tools) &&
    Array.isArray(v.prompts) &&
    Array.isArray(v.permissions) &&
    Array.isArray(v.costs)
  );
}
