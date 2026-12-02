import type { ModelCost } from "../kit/pricing";

export type { ModelCost } from "../kit/pricing";

/**
 * Converts the OpenRouter-shape `pricing` block from
 * `GET /v1/models?format=openrouter` into per-million-token USD costs.
 * Vultr reports decimal USD *per token* (e.g. `"prompt": "0.00000015"`), so
 * every rate is scaled by 1,000,000.
 */
export function modelCostFromApi(value: unknown): ModelCost | undefined {
  const pricing = record(value);
  if (!pricing) return undefined;
  const input = perMillion(pricing.prompt ?? pricing.input);
  const output = perMillion(pricing.completion ?? pricing.output);
  if (input === undefined || output === undefined) return undefined;
  const cacheRead = perMillion(pricing.input_cache_read ?? pricing.cache_read ?? pricing.cached_prompt);
  return {
    input,
    output,
    ...(cacheRead === undefined ? {} : { cacheRead }),
  };
}

function perMillion(value: unknown): number | undefined {
  const number = typeof value === "number" ? value : typeof value === "string" ? Number(value) : Number.NaN;
  if (!Number.isFinite(number) || number < 0) return undefined;
  // Round away binary-float noise from scaling decimal strings.
  return Math.round(number * 1_000_000 * 1_000_000) / 1_000_000;
}

function record(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined;
}
