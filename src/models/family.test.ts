import assert from "node:assert/strict";
import test from "node:test";
import { modelFamily } from "./family";

test("names the family from the leading token", () => {
  assert.equal(modelFamily("deepseek-v4.1-flash-1017"), "deepseek");
  assert.equal(modelFamily("qwen3.8-27b"), "qwen3.8");
  assert.equal(modelFamily("glm-5.3-flash:free"), "glm");
});

test("falls back to the vendor name for empty ids", () => {
  assert.equal(modelFamily(""), "vultr");
  assert.equal(modelFamily("   "), "vultr");
});
