/**
 * Configuration surface for experimental inline code suggestions.
 *
 * Suggestions are strictly opt-in: `vultrCopilot.inlineSuggestions` defaults
 * to false and the provider checks the setting live on every request, so
 * toggling needs no reload.
 */

export const CONFIG_SECTION = "vultrCopilot";

export const INLINE_SUGGESTIONS_SETTING = "inlineSuggestions";
export const INLINE_SUGGESTIONS_MODEL_SETTING = "inlineSuggestionsModel";
export const INLINE_SUGGESTIONS_CHAT_INPUT_SETTING = "inlineSuggestionsChatInput";
export const INLINE_DEBOUNCE_MS_SETTING = "inlineSuggestionsDebounceMs";
export const INLINE_TIMEOUT_MS_SETTING = "inlineSuggestionsTimeoutMs";
export const INLINE_MAX_TOKENS_SETTING = "inlineSuggestionsMaxTokens";
export const INLINE_PREFIX_LINES_SETTING = "inlineSuggestionsPrefixLines";
export const INLINE_SUFFIX_CHARS_SETTING = "inlineSuggestionsSuffixChars";

/**
 * Low-latency default: the free DeepSeek flash route, measured fastest at
 * reasoning-off (`reasoning_effort: "none"`) on 2026-12-03 (~0.44s total, zero
 * reasoning tokens). Reasoning-off matters: at `minimal` the same model spends
 * the whole 128-token budget thinking and returns empty ghost text.
 */
export const DEFAULT_INLINE_MODEL = "deepseek-v4.1-flash-1017:free";

export const DEFAULT_INLINE_DEBOUNCE_MS = 300;
export const DEFAULT_INLINE_TIMEOUT_MS = 3_000;
export const DEFAULT_INLINE_MAX_TOKENS = 128;
export const DEFAULT_INLINE_PREFIX_LINES = 10;
export const DEFAULT_INLINE_SUFFIX_CHARS = 300;
export const DEFAULT_INLINE_SUGGESTIONS_CHAT_INPUT = false;

/** The configured inline model, trimmed; empty falls back to the default. */
export function inlineModelId(configured: string | undefined): string {
  const id = configured?.trim();
  return id ? id : DEFAULT_INLINE_MODEL;
}

export function clampNumber(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(value)));
}
