import assert from "node:assert/strict";
import test from "node:test";
import { applyVerifiedEfforts } from "./efforts";

test("adds the accepted reasoning-off value the catalog omits", () => {
  assert.deepEqual(
    applyVerifiedEfforts("deepseek-v4.1-flash-1017", ["minimal", "low", "medium", "high", "xhigh", "max", "ultra"]),
    ["none", "minimal", "low", "medium", "high", "xhigh", "max", "ultra"],
  );
});

test("removes an advertised effort the API rejects", () => {
  assert.deepEqual(
    applyVerifiedEfforts("raon-1-mini", ["minimal", "low", "medium", "high", "xhigh", "max"]),
    ["none", "low", "medium", "high", "xhigh", "max"],
  );
});

test("leaves an unprobed route exactly as its live list says", () => {
  assert.deepEqual(applyVerifiedEfforts("brand-new-model", ["low", "high"]), ["low", "high"]);
});

test("preserves the canonical order and handles empty input", () => {
  assert.deepEqual(applyVerifiedEfforts("glm-5.3", ["ultra", "low", "high"]), ["none", "low", "high", "ultra"]);
  assert.equal(applyVerifiedEfforts("glm-5.3", undefined), undefined);
  assert.deepEqual(applyVerifiedEfforts("glm-5.3", []), []);
});
