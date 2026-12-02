import assert from "node:assert/strict";
import test from "node:test";
import { modelFamily } from "./family";
import { parseCatalogSnapshots } from "./cache";

test("names the family from the leading token", () => {
  assert.equal(modelFamily("deepseek-v4.1-flash-1017"), "deepseek");
  assert.equal(modelFamily("qwen3.8-27b"), "qwen3.8");
});

test("keeps only complete persisted catalog snapshots", () => {
  const valid = {
    id: "deepseek-v4.1-flash-1017",
    name: "DeepSeek V4.1 Flash 1017",
    version: "unknown",
    contextLength: 1_048_576,
    maxOutputTokens: 1_048_576,
    imageInput: true,
    toolCalling: true,
    reasoningEfforts: ["low", "high"],
  };
  assert.deepEqual(parseCatalogSnapshots({ ref: [valid] }), { ref: [valid] });
  assert.deepEqual(parseCatalogSnapshots({ ref: [{ ...valid, toolCalling: "yes" }] }), {});
  assert.deepEqual(parseCatalogSnapshots(undefined), {});
});
