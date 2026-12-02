import test from "node:test";
import assert from "node:assert/strict";
import { applyCatalog, compareCatalogs, formatReport } from "./refresh-models.mjs";

const bundled = [
  { id: "alpha", contextLength: 100, maxOutputTokens: 10, imageInput: false, toolCalling: true },
  { id: "beta", contextLength: 200, maxOutputTokens: 20, imageInput: true, toolCalling: true },
];

test("reports added, absent, and drifted models", () => {
  const live = [
    { id: "alpha", contextLength: 100, maxOutputTokens: 10, imageInput: false, toolCalling: true },
    { id: "beta", contextLength: 200, maxOutputTokens: 40, imageInput: true, toolCalling: true },
    { id: "gamma", contextLength: 300, maxOutputTokens: 30, imageInput: false, toolCalling: true },
  ];
  const comparison = compareCatalogs(bundled, live);
  assert.deepEqual(comparison.added, ["gamma"]);
  assert.deepEqual(comparison.absent, []);
  assert.deepEqual(comparison.changes, [{ id: "beta", field: "maxOutputTokens", before: 20, after: 40 }]);
});

test("flags bundled ids that leave the public catalog", () => {
  const comparison = compareCatalogs(bundled, [bundled[0]]);
  assert.deepEqual(comparison.absent, ["beta"]);
  assert.deepEqual(comparison.changes, []);
});

test("formats a stable markdown report", () => {
  const report = formatReport(compareCatalogs(bundled, bundled), "test://catalog", "2026-12-03");
  assert.match(report, /Vultr Inference model metadata comparison/);
  assert.match(report, /No field drift detected among shared models\./);
  assert.match(report, /New IDs: none/);
});

const source = [
  "const FALLBACK_REASONING_EFFORTS: Readonly<Record<string, {",
  "  readonly efforts: readonly ReasoningEffort[];",
  "  readonly defaultEffort: ReasoningEffort;",
  "}>> = {",
  "  old: { efforts: [\"low\"], defaultEffort: \"low\" },",
  "};",
  "",
  "export const FALLBACK_MODEL_METADATA: readonly VultrModelMetadata[] = [",
  "  model(\"alpha\", 100, 10),",
  "];",
  "",
  "const OFFICIAL_MODEL_COSTS: Readonly<Record<string, ModelCost>> = {",
  "  old: { input: 9, output: 9 },",
  "};",
].join("\n");

test("applies a verified-effort correction when regenerating entries", () => {
  const live = [{ id: "alpha", contextLength: 10, maxOutputTokens: 5, imageInput: false, toolCalling: true, reasoningEfforts: ["minimal", "high"] }];
  const verify = (id, efforts) => id === "alpha" ? ["none", ...(efforts ?? []).filter((e) => e !== "minimal")] : efforts;
  const next = applyCatalog(source, ["alpha"], live, verify);
  assert.match(next, /"alpha": \{ efforts: \["none", "high"\], defaultEffort: "high" \}/);
});

test("rewrites only the bundled ids and preserves the surrounding source", () => {
  const live = [
    { id: "alpha", contextLength: 1000, maxOutputTokens: 100, imageInput: true, toolCalling: true, reasoningEfforts: ["low", "high"], defaultReasoningEffort: "high", cost: { input: 0.15, output: 0.6 } },
    { id: "unbundled", contextLength: 5, maxOutputTokens: 5, imageInput: false, toolCalling: true },
  ];
  const next = applyCatalog(source, ["alpha"], live);
  assert.match(next, /"alpha": \{ efforts: \["low", "high"\], defaultEffort: "high" \}/);
  assert.match(next, /model\("alpha", 1000, 100, true\),/);
  assert.match(next, /"alpha": \{ input: 0\.15, output: 0\.6 \},/);
  assert.doesNotMatch(next, /unbundled/);
  assert.doesNotMatch(next, /old:/);
});
