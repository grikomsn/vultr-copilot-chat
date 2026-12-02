import assert from "node:assert/strict";
import test from "node:test";
import {
  FALLBACK_MODEL_METADATA,
  advertisedModelLimits,
  formatModelName,
  isVultrChatModel,
  modelCatalogFromApi,
} from "./catalog";

test("bundled fallback preserves contexts, prices and reasoning controls", () => {
  assert.equal(FALLBACK_MODEL_METADATA.length, 14);
  const deepseek = FALLBACK_MODEL_METADATA.find((model) => model.id === "deepseek-v4.1-flash-1017")!;
  assert.equal(deepseek.contextLength, 1_048_576);
  assert.equal(deepseek.imageInput, true);
  assert.deepEqual(deepseek.reasoningEfforts, ["none", "minimal", "low", "medium", "high", "xhigh", "max", "ultra"]);
  assert.equal(deepseek.defaultReasoningEffort, "high");
  const safety = FALLBACK_MODEL_METADATA.find((model) => model.id === "nemotron-3.5-content-safety")!;
  assert.deepEqual(safety.reasoningEfforts, ["none", "minimal", "low", "medium", "high", "xhigh", "max"]);
  assert.equal(safety.toolCalling, false);
  // Efficient + catalog correction: raon-1-mini drops the rejected minimal.
  const raon = FALLBACK_MODEL_METADATA.find((model) => model.id === "raon-1-mini")!;
  assert.deepEqual(raon.reasoningEfforts, ["none", "low", "medium", "high", "xhigh", "max"]);
});

test("formats readable names and prefers the official catalog names", () => {
  assert.equal(formatModelName("deepseek-v4.1-flash-1017"), "DeepSeek V4.1 Flash 1017");
  assert.equal(formatModelName("deepseek-v4.1-flash-1017:free"), "DeepSeek V4.1 Flash 1017 (free)");
  assert.equal(formatModelName("qwen3.8-27b"), "Qwen 3.8 27B");
  // Unknown ids fall back to title-casing without a lookup table.
  assert.equal(formatModelName("synthetic-chat-model:fast"), "Synthetic Chat Model Fast");
});

test("filters the service's non-chat routes from the picker", () => {
  assert.equal(isVultrChatModel("deepseek-v4.1-flash-1017"), true);
  assert.equal(isVultrChatModel("deepseek-v4.1-flash-1017:free"), true);
  assert.equal(isVultrChatModel("qwen3-embedding-4b"), false);
  assert.equal(isVultrChatModel("qwen-image-2.1"), false);
  assert.equal(isVultrChatModel("whisper-large-v3-turbo"), false);
  assert.equal(isVultrChatModel("bge-reranker-v2-m3"), false);
});

test("parses the OpenRouter-shape catalog and scales per-token pricing", () => {
  const models = modelCatalogFromApi({ data: [
    {
      id: "synthetic-chat",
      name: "Synthetic Chat",
      context_length: 131_072,
      top_provider: { max_completion_tokens: 8192 },
      architecture: { input_modalities: ["text", "image"] },
      pricing: { prompt: "0.00000015", completion: "0.0000006", input_cache_read: "0.00000006" },
      supported_parameters: ["tools", "reasoning", "reasoning_effort"],
      reasoning: { supported_efforts: ["ultra", "low", "high"] },
      created: 1_800_000_000,
    },
    { id: "synthetic-embedding", context_length: 8192 },
  ] });
  assert.equal(models.length, 1);
  const [model] = models;
  assert.equal(model.id, "synthetic-chat");
  assert.equal(model.contextLength, 131_072);
  assert.equal(model.maxOutputTokens, 8192);
  assert.equal(model.imageInput, true);
  assert.equal(model.toolCalling, true);
  // Live efforts are kept, sorted to the canonical order, never widened.
  assert.deepEqual(model.reasoningEfforts, ["low", "high", "ultra"]);
  assert.deepEqual(model.cost, { input: 0.15, output: 0.6, cacheRead: 0.06 });
});

test("treats an empty successful catalog as authoritative", () => {
  assert.deepEqual(modelCatalogFromApi({ data: [] }), []);
  assert.throws(() => modelCatalogFromApi({ models: [] }), /invalid model catalog/);
});

test("separates output capability from the reserved response budget", () => {
  const limits = advertisedModelLimits({ contextLength: 131_072, maxOutputTokens: 32_768 }, 4096);
  assert.deepEqual(limits, { maxInputTokens: 126_976, maxOutputTokens: 4096 });
  const reserved = advertisedModelLimits({ contextLength: 131_072, maxOutputTokens: 32_768 });
  assert.deepEqual(reserved, { maxInputTokens: 98_304, maxOutputTokens: 32_768 });
});
