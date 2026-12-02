import assert from "node:assert/strict";
import test from "node:test";
import { applyReasoningEffort, buildModelConfigurationSchema, modelEffortSpec, resolveReasoningEffort } from "./options";
import { contextSizeOptions } from "../kit/context-size";

// VS Code 1.141+ reads reasoningEffort from the model configuration schema,
// then filters the values through its agent-host tiers. Vultr lists `ultra`,
// which the SDK accepts, so every bridged value must round-trip unchanged.
const SDK_EFFORTS = new Set(["none", "minimal", "low", "medium", "high", "xhigh", "max", "ultra"]);

test("Copilot SDK BYOK discovers exactly the Vultr model's authoritative effort list", () => {
  const cases = [
    [["minimal", "low", "medium", "high", "xhigh", "max", "ultra"], "high"],
    [["minimal", "low", "high", "max"], "high"],
    [["low", "medium", "xhigh"], "medium"],
  ] as const;
  for (const [supported, defaultEffort] of cases) {
    const spec = modelEffortSpec(supported, defaultEffort);
    assert.ok(spec);
    for (const context of [undefined, contextSizeOptions(1_048_576)]) {
      const schema = buildModelConfigurationSchema(spec, context);
      const effortSchema = schema?.properties.reasoningEffort;
      assert.ok(effortSchema, "BYOK requires reasoningEffort");
      const bridged = (effortSchema.enum as unknown[]).filter((value): value is string => typeof value === "string");
      assert.deepEqual(bridged.filter((effort) => SDK_EFFORTS.has(effort)), supported);
      assert.equal(effortSchema.default, defaultEffort);
      for (const selected of bridged.filter((effort) => SDK_EFFORTS.has(effort))) {
        const effort = resolveReasoningEffort(spec, { reasoningEffort: selected }, "high");
        assert.equal(effort, selected);
        assert.deepEqual(applyReasoningEffort({}, effort), { reasoning_effort: selected });
      }
    }
  }
});

test("models without a reasoning control expose no effort picker or request field", () => {
  const contextOnly = buildModelConfigurationSchema(undefined, contextSizeOptions(262_144));
  assert.equal(contextOnly?.properties.reasoningEffort, undefined);
  assert.deepEqual(applyReasoningEffort({}, resolveReasoningEffort(undefined, { reasoningEffort: "high" }, "high")), {});
});

test("an SDK value the model does not accept falls back to the model default", () => {
  const spec = modelEffortSpec(["minimal", "low", "high", "max"], "high");
  assert.equal(resolveReasoningEffort(spec, { reasoningEffort: "ultra" }, "ultra"), "high");
});
