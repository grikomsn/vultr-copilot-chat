import assert from "node:assert/strict";
import test from "node:test";
import { modelCostFromApi } from "./pricing";

test("scales per-token decimal strings to per-million costs", () => {
  assert.deepEqual(
    modelCostFromApi({ prompt: "0.00000015", completion: "0.0000006", input_cache_read: "0.00000006" }),
    { input: 0.15, output: 0.6, cacheRead: 0.06 },
  );
});

test("accepts numeric rates and omits an absent cache rate", () => {
  assert.deepEqual(modelCostFromApi({ prompt: 0.0000012, completion: 0.000006 }), { input: 1.2, output: 6 });
});

test("rejects incomplete or invalid pricing", () => {
  assert.equal(modelCostFromApi(undefined), undefined);
  assert.equal(modelCostFromApi({ prompt: "0" }), undefined);
  assert.equal(modelCostFromApi({ prompt: "free", completion: "1" }), undefined);
});

test("preserves free models as zero-cost", () => {
  assert.deepEqual(modelCostFromApi({ prompt: "0", completion: "0" }), { input: 0, output: 0 });
});
