/**
 * Probe-verified corrections to the live reasoning-effort list.
 *
 * The Vultr catalog's `reasoning.supported_efforts` is mostly accurate but
 * disagrees with the API in two ways, both verified on 2026-12-03 by sending
 * every effort to every chat route (`npm run probe-models`):
 *
 * 1. `none` is accepted by every route and does stop reasoning on the DeepSeek,
 *    Kimi, MiMo, Qwen, and Raon routes, yet the catalog omits it everywhere.
 *    Without this, there is no way to request a fast, reasoning-off completion,
 *    which inline suggestions need.
 * 2. `raon-1-mini` advertises `minimal` but the API rejects it with HTTP 400
 *    ("reasoning_effort must be one of none, high, low, max, medium, xhigh").
 *
 * Only these two deltas are applied. The live list stays authoritative for
 * everything else, and a model absent from both tables is left untouched — so
 * a newly added route behaves exactly as its live list says until it is probed.
 *
 * This is widening with *live probes*, not with third-party metadata: a
 * models.dev list is never used here. Re-run `npm run probe-models` and update
 * the date before changing a table.
 */

import { sortReasoningEfforts, type ReasoningEffort } from "./options";

/** Efforts accepted by the API though the live list omits them (verified 2026-12-03). */
const PROBE_VERIFIED_ADDITIONS: Readonly<Record<string, readonly ReasoningEffort[]>> = {
  "deepseek-v4.1-flash-1017": ["none"],
  "deepseek-v4.1-flash-1017:free": ["none"],
  "glm-5.3": ["none"],
  "glm-5.3-flash": ["none"],
  "kimi-k3.1-pro": ["none"],
  "mimo-v2.6-flash": ["none"],
  "mimo-v2.6-pro": ["none"],
  "minimax-m3.1-flash": ["none"],
  "nemotron-3-nano-omni": ["none"],
  "nemotron-3.5-content-safety": ["none"],
  "qwen3.8-27b": ["none"],
  "qwen3.8-flash-next": ["none"],
  "qwen3.8-flash-next:free": ["none"],
  "raon-1-mini": ["none"],
};

/** Efforts the live list advertises but the API rejects (verified 2026-12-03). */
const PROBE_VERIFIED_REMOVALS: Readonly<Record<string, readonly ReasoningEffort[]>> = {
  "raon-1-mini": ["minimal"],
};

/**
 * Applies the probe-verified additions and removals to a live effort list.
 * Returns the input unchanged for routes with no verified delta, and keeps the
 * canonical picker order.
 */
export function applyVerifiedEfforts(
  id: string,
  efforts: readonly ReasoningEffort[] | undefined,
): ReasoningEffort[] | undefined {
  if (!efforts?.length) return efforts ? [...efforts] : undefined;
  const key = id.trim().toLowerCase();
  const removed = new Set<ReasoningEffort>(PROBE_VERIFIED_REMOVALS[key] ?? []);
  const added = PROBE_VERIFIED_ADDITIONS[key] ?? [];
  const merged = sortReasoningEfforts([...efforts, ...added]).filter((effort) => !removed.has(effort));
  return merged.length ? merged : undefined;
}
