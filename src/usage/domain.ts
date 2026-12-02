import { normalizeTokenUsage, providerUsagePayload, type ProviderUsagePayload } from "../kit/usage-payload";
import type { ModelCost } from "../models/pricing";

export interface MonthlyModelUsage {
  readonly modelId: string;
  readonly inputTokens: number;
  readonly outputTokens: number;
}

export interface MonthlyUsage {
  readonly models: readonly MonthlyModelUsage[];
  readonly inputTokens: number;
  readonly outputTokens: number;
}

export interface AccountUsage {
  readonly currentMonth?: MonthlyUsage;
  readonly previousMonth?: MonthlyUsage;
}

export interface RequestUsage {
  readonly modelId: string;
  readonly recordedAt: number;
  readonly promptTokens?: number;
  readonly completionTokens?: number;
  readonly totalTokens?: number;
  readonly cachedTokens?: number;
  readonly reasoningTokens?: number;
  readonly cost?: number;
}
export interface TrackedUsage {
  readonly requests: number;
  readonly promptTokens: number;
  readonly completionTokens: number;
  readonly totalTokens: number;
  readonly cachedTokens: number;
  readonly reasoningTokens: number;
  readonly cost: number;
}
export interface VultrUsageSnapshot {
  readonly account?: AccountUsage;
  readonly lastRequest?: RequestUsage;
  readonly tracked?: TrackedUsage;
  readonly updatedAt?: number;
  readonly error?: string;
}
export interface UsageDisplayRow {
  readonly kind: "monthly" | "tracked" | "request" | "warning" | "empty";
  readonly label: string;
  readonly description: string;
  readonly detail?: string;
}

/** The `"usage"` data part for one response, including the reported request cost. */
export function toProviderUsagePayload(raw: Record<string, unknown>): ProviderUsagePayload | undefined {
  return providerUsagePayload(normalizeTokenUsage(raw));
}

/**
 * Parses the authenticated `GET /v1/usage` payload into this device's monthly
 * chat totals. Per-model rows are aggregated because the service reports input
 * and output tokens separately.
 */
export function accountUsageFromPayload(raw: unknown): AccountUsage | undefined {
  const usage = record(record(raw)?.usage);
  if (!usage) return undefined;
  const currentMonth = monthlyUsage(usage.current_month);
  const previousMonth = monthlyUsage(usage.previous_month);
  if (!currentMonth && !previousMonth) return undefined;
  return {
    ...(currentMonth ? { currentMonth } : {}),
    ...(previousMonth ? { previousMonth } : {}),
  };
}

export function mergeAccountUsage(current: VultrUsageSnapshot, raw: unknown, updatedAt = Date.now()): VultrUsageSnapshot {
  const account = accountUsageFromPayload(raw);
  return account
    ? { ...current, account, updatedAt, error: undefined }
    : {
        ...current,
        updatedAt,
        error: "Vultr Inference returned invalid usage data",
      };
}

export function recordRequestUsage(
  current: VultrUsageSnapshot,
  raw: Record<string, unknown>,
  modelId: string,
  recordedAt = Date.now(),
  prices?: ModelCost,
): VultrUsageSnapshot {
  const usage = normalizeTokenUsage(raw);
  const prompt = usage.promptTokens;
  const completion = usage.completionTokens;
  const cached = Math.min(usage.cachedTokens ?? 0, prompt ?? 0);
  // Billed input is prompt tokens minus the cached share, which is charged at
  // the cache-read rate when the catalog lists one.
  const cost = prices && prompt !== undefined && completion !== undefined
    ? ((prompt - cached) * prices.input + cached * (prices.cacheRead ?? prices.input) + completion * prices.output) / 1_000_000
    : undefined;
  const lastRequest: RequestUsage = {
    modelId,
    recordedAt,
    promptTokens: prompt,
    completionTokens: completion,
    totalTokens: usage.totalTokens,
    cachedTokens: cached,
    reasoningTokens: usage.reasoningTokens,
    ...(cost === undefined ? {} : { cost }),
  };
  const prior = current.tracked;
  return {
    ...current,
    lastRequest,
    updatedAt: recordedAt,
    tracked: {
      requests: (prior?.requests ?? 0) + 1,
      promptTokens: (prior?.promptTokens ?? 0) + (prompt ?? 0),
      completionTokens: (prior?.completionTokens ?? 0) + (completion ?? 0),
      totalTokens: (prior?.totalTokens ?? 0) + (usage.totalTokens ?? 0),
      cachedTokens: (prior?.cachedTokens ?? 0) + cached,
      reasoningTokens: (prior?.reasoningTokens ?? 0) + (lastRequest.reasoningTokens ?? 0),
      cost: (prior?.cost ?? 0) + (cost ?? 0),
    },
  };
}

export function formatUsageStatusBar(snapshot: VultrUsageSnapshot): string {
  if (snapshot.account?.currentMonth) {
    return `$(credit-card) Vultr ${formatCompactTokens(snapshot.account.currentMonth.inputTokens)} in`;
  }
  if (snapshot.tracked) return `$(graph) Vultr ${formatCompactTokens(snapshot.tracked.totalTokens)} tracked`;
  if (snapshot.error) return "$(warning) Vultr usage";
  return "$(cloud) Vultr";
}

export function formatUsageTooltip(snapshot: VultrUsageSnapshot): string {
  const lines = ["Vultr Inference usage for this subscription key"];
  if (snapshot.account?.currentMonth) {
    lines.push(
      `This month: ${snapshot.account.currentMonth.inputTokens.toLocaleString()} input · ${snapshot.account.currentMonth.outputTokens.toLocaleString()} output tokens`,
    );
  }
  if (snapshot.account?.previousMonth) {
    lines.push(
      `Last month: ${snapshot.account.previousMonth.inputTokens.toLocaleString()} input · ${snapshot.account.previousMonth.outputTokens.toLocaleString()} output tokens`,
    );
  }
  if (snapshot.tracked) {
    lines.push(
      `Tracked on this device: ${snapshot.tracked.totalTokens.toLocaleString()} tokens across ${snapshot.tracked.requests.toLocaleString()} requests`,
    );
  }
  if (snapshot.error) lines.push(`Last refresh failed: ${snapshot.error}`);
  if (snapshot.updatedAt) lines.push(`Updated: ${new Date(snapshot.updatedAt).toLocaleString()}`);
  lines.push("Click for details");
  return lines.join("\n");
}

export function formatUsageRows(snapshot: VultrUsageSnapshot): UsageDisplayRow[] {
  const rows: UsageDisplayRow[] = [];
  if (snapshot.account?.currentMonth) {
    const month = snapshot.account.currentMonth;
    rows.push({
      kind: "monthly",
      label: "This month",
      description: `${month.inputTokens.toLocaleString()} input · ${month.outputTokens.toLocaleString()} output tokens`,
      ...(month.models.length
        ? { detail: month.models.map((entry) => `${entry.modelId}: ${entry.inputTokens.toLocaleString()} in / ${entry.outputTokens.toLocaleString()} out`).join("\n") }
        : {}),
    });
  }
  if (snapshot.account?.previousMonth) {
    const month = snapshot.account.previousMonth;
    rows.push({
      kind: "monthly",
      label: "Last month",
      description: `${month.inputTokens.toLocaleString()} input · ${month.outputTokens.toLocaleString()} output tokens`,
    });
  }
  if (snapshot.tracked) {
    rows.push({
      kind: "tracked",
      label: "Tracked by this extension",
      description: `${snapshot.tracked.totalTokens.toLocaleString()} tokens across ${snapshot.tracked.requests.toLocaleString()} requests`,
      detail: `${snapshot.tracked.promptTokens.toLocaleString()} input · ${snapshot.tracked.completionTokens.toLocaleString()} output · $${formatMoney(
        snapshot.tracked.cost,
      )} estimated`,
    });
  }
  if (snapshot.lastRequest) {
    rows.push({
      kind: "request",
      label: "Last inference",
      description: `${(snapshot.lastRequest.totalTokens ?? 0).toLocaleString()} tokens`,
      detail: `${snapshot.lastRequest.modelId} · ${new Date(snapshot.lastRequest.recordedAt).toLocaleString()}`,
    });
  }
  if (snapshot.error) {
    rows.push({ kind: "warning", label: "Usage refresh failed", description: snapshot.error });
  }
  if (!rows.length) {
    rows.push({
      kind: "empty",
      label: "Usage not loaded",
      description: "Configure a Vultr Inference API key or refresh usage",
    });
  }
  return rows;
}

function monthlyUsage(raw: unknown): MonthlyUsage | undefined {
  const month = record(raw);
  if (!month) return undefined;
  const chat = Array.isArray(month.chat_usage) ? month.chat_usage : [];
  const models = chat.flatMap((entry) => {
    const row = record(entry);
    if (!row || typeof row.model !== "string") return [];
    return [{
      modelId: row.model,
      inputTokens: finiteNumber(row.input_tokens) ?? 0,
      outputTokens: finiteNumber(row.output_tokens) ?? 0,
    }];
  }).sort((left, right) => left.modelId.localeCompare(right.modelId));
  const inputTokens = models.reduce((sum, entry) => sum + entry.inputTokens, 0);
  const outputTokens = models.reduce((sum, entry) => sum + entry.outputTokens, 0);
  if (!models.length && !inputTokens && !outputTokens) return undefined;
  return { models, inputTokens, outputTokens };
}

function formatCompactTokens(value: number): string {
  if (value >= 1_000_000) return `${Number((value / 1_000_000).toFixed(1))}M`;
  if (value >= 1_000) return `${Number((value / 1_000).toFixed(1))}K`;
  return value.toLocaleString();
}

function formatMoney(value: number): string {
  return value.toFixed(6).replace(/\.?0+$/, "") || "0";
}

function finiteNumber(value: unknown): number | undefined {
  const parsed = typeof value === "string" ? Number(value) : value;
  return typeof parsed === "number" && Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
}

function record(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined;
}
