import assert from "node:assert/strict";
import test from "node:test";
import { applyReasoningEffort, buildModelConfigurationSchema, modelEffortSpec, resolveReasoningEffort, sortReasoningEfforts, type ModelEffortSpec } from "./options";
import { contextSizeOptions } from "../kit/context-size";

const STANDARD: ModelEffortSpec = { efforts: ["low", "medium", "high"], defaultEffort: "medium" };
const WITH_ULTRA: ModelEffortSpec = { efforts: ["low", "high", "ultra"], defaultEffort: "high" };

test("builds an effort spec from a model's supported list and default", () => {
  assert.deepEqual(modelEffortSpec(["low", "high"], "high"), { efforts: ["low", "high"], defaultEffort: "high" });
  assert.deepEqual(modelEffortSpec(["low", "high", "ultra"], "high"), WITH_ULTRA);
  assert.deepEqual(modelEffortSpec(["low", "high", "ultra"], undefined)?.defaultEffort, "high");
  assert.equal(modelEffortSpec([], undefined), undefined);
  assert.equal(modelEffortSpec(undefined, undefined), undefined);
});

test("effort spec ignores unsupported values and prefers a sensible default", () => {
  assert.deepEqual(modelEffortSpec(["low", "bogus" as never, "high"], undefined), {
    efforts: ["low", "high"],
    defaultEffort: "high",
  });
});

test("sorts live efforts into the canonical picker order", () => {
  assert.deepEqual(sortReasoningEfforts(["ultra", "low", "high"]), ["low", "high", "ultra"]);
});

test("never sends an effort outside the model's list", () => {
  assert.equal(resolveReasoningEffort(STANDARD, undefined, "ultra"), "medium");
  assert.equal(resolveReasoningEffort(STANDARD, { reasoningEffort: "high" }, "low"), "high");
  assert.equal(resolveReasoningEffort(WITH_ULTRA, undefined, "ultra"), "ultra");
  assert.equal(resolveReasoningEffort(undefined, { reasoningEffort: "high" }, "high"), undefined);
});

test("applies the effort only when the model has a control", () => {
  assert.deepEqual(applyReasoningEffort({ model: "m" }, "high"), { model: "m", reasoning_effort: "high" });
  assert.deepEqual(applyReasoningEffort({ model: "m" }, undefined), { model: "m" });
});

test("exposes the model's own efforts alongside context tiers", () => {
  const schema = buildModelConfigurationSchema(STANDARD, contextSizeOptions(200_000));
  const reasoning = schema?.properties.reasoningEffort as Record<string, unknown>;
  assert.deepEqual(reasoning.enum, ["low", "medium", "high"]);
  assert.deepEqual(reasoning.enumItemLabels, ["Low", "Medium", "High"]);
  assert.equal(schema?.properties.contextSize.default, "auto");
  assert.equal(buildModelConfigurationSchema(undefined), undefined);
});
