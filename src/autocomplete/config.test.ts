import assert from "node:assert/strict";
import test from "node:test";
import {
  CONFIG_SECTION,
  DEFAULT_INLINE_DEBOUNCE_MS,
  DEFAULT_INLINE_MAX_TOKENS,
  DEFAULT_INLINE_MODEL,
  DEFAULT_INLINE_PREFIX_LINES,
  DEFAULT_INLINE_SUFFIX_CHARS,
  DEFAULT_INLINE_SUGGESTIONS_CHAT_INPUT,
  DEFAULT_INLINE_TIMEOUT_MS,
  clampNumber,
  inlineModelId,
} from "./config";

test("keeps the configuration section and opt-in model stable", () => {
  assert.equal(CONFIG_SECTION, "vultrCopilot");
  assert.equal(DEFAULT_INLINE_MODEL, "deepseek-v4.1-flash-1017:free");
});

test("uses the documented inline suggestion defaults", () => {
  assert.equal(DEFAULT_INLINE_DEBOUNCE_MS, 300);
  assert.equal(DEFAULT_INLINE_TIMEOUT_MS, 3_000);
  assert.equal(DEFAULT_INLINE_MAX_TOKENS, 128);
  assert.equal(DEFAULT_INLINE_PREFIX_LINES, 10);
  assert.equal(DEFAULT_INLINE_SUFFIX_CHARS, 300);
  assert.equal(DEFAULT_INLINE_SUGGESTIONS_CHAT_INPUT, false);
});

test("the configured model trims and falls back to the default when empty", () => {
  assert.equal(inlineModelId(undefined), DEFAULT_INLINE_MODEL);
  assert.equal(inlineModelId("  "), DEFAULT_INLINE_MODEL);
  assert.equal(inlineModelId("  glm-5.3  "), "glm-5.3");
});

test("clampNumber ignores non-numbers and clamps the rest", () => {
  assert.equal(clampNumber(undefined, 300, 50, 2_000), 300);
  assert.equal(clampNumber("300", 300, 50, 2_000), 300);
  assert.equal(clampNumber(5, 300, 50, 2_000), 50);
  assert.equal(clampNumber(9_999, 300, 50, 2_000), 2_000);
  assert.equal(clampNumber(412.7, 300, 50, 2_000), 412);
});
