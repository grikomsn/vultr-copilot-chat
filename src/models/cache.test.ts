import assert from "node:assert/strict";
import test from "node:test";
import { parseCatalogSnapshots } from "./cache";
import { modelFamily } from "./family";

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

test("keeps only complete persisted catalog snapshots", () => {
  assert.deepEqual(parseCatalogSnapshots({ ref: [valid] }), { ref: [valid] });
  assert.deepEqual(parseCatalogSnapshots({ ref: [{ ...valid, toolCalling: "yes" }] }), {});
  assert.deepEqual(parseCatalogSnapshots(undefined), {});
  assert.deepEqual(parseCatalogSnapshots({ ref: "not-an-array" }), {});
});

test("rejects snapshots with a non-positive context or output limit", () => {
  assert.deepEqual(parseCatalogSnapshots({ ref: [{ ...valid, contextLength: 0 }] }), {});
  assert.deepEqual(parseCatalogSnapshots({ ref: [{ ...valid, maxOutputTokens: -1 }] }), {});
});

test("accepts snapshots that omit the optional reasoning list", () => {
  const { reasoningEfforts: _omit, ...bare } = valid;
  assert.deepEqual(parseCatalogSnapshots({ ref: [bare] }), { ref: [bare] });
  assert.deepEqual(parseCatalogSnapshots({ ref: [{ ...valid, reasoningEfforts: ["low", 3] }] }), {});
});

test("drops the whole entry when any model row is malformed", () => {
  assert.deepEqual(parseCatalogSnapshots({ ref: [valid, { id: "broken" }] }), {});
});

test("names the family from the leading token", () => {
  assert.equal(modelFamily("deepseek-v4.1-flash-1017"), "deepseek");
  assert.equal(modelFamily("qwen3.8-27b"), "qwen3.8");
  assert.equal(modelFamily(""), "vultr");
});
