import assert from "node:assert/strict";
import test from "node:test";
import {
  MODELS_DEV_API_URL,
  ModelsDevMetadata,
  canonicalModelsDevId,
  normalizeModelsDevSnapshot,
  type MetadataCache,
} from "./metadata";

class Cache implements MetadataCache {
  value: unknown;
  get<T>(): T | undefined {
    return this.value as T;
  }
  async update(_key: string, value: unknown): Promise<void> {
    this.value = value;
  }
}

const payload = {
  vultr: {
    models: {
      "deepseek-v4.1-flash": {
        id: "deepseek-v4.1-flash",
        name: "DeepSeek V4.1 Flash",
        limit: { context: 1_048_576, output: 384_000 },
        modalities: { input: ["text", "image"], output: ["text"] },
        tool_call: true,
        reasoning: true,
        reasoning_options: [{ type: "effort", values: ["low", "high", "max"] }],
        release_date: "2026-09-10",
      },
      "nemotron-3-nano-omni-30b-a3b-reasoning": {
        id: "nemotron-3-nano-omni-30b-a3b-reasoning",
        description: "Omni reasoning model",
        limit: { context: 262_144, output: 65_536 },
        modalities: { input: ["text", "image", "video", "audio"], output: ["text"] },
        tool_call: true,
        release_date: "2026-04-28",
      },
    },
  },
};

test("normalizes the models.dev Vultr provider onto canonical live ids", () => {
  const snapshot = normalizeModelsDevSnapshot(payload, 1);
  assert.deepEqual(snapshot.models["deepseek-v4.1-flash-1017"], {
    id: "deepseek-v4.1-flash-1017",
    contextLength: 1_048_576,
    maxOutputTokens: 384_000,
    imageInput: true,
    toolCalling: true,
    releaseDate: "2026-09-10",
  });
  assert.equal(snapshot.models["nemotron-3-nano-omni"]?.description, "Omni reasoning model");
  // models.dev is never treated as a reasoning-effort source.
  assert.equal("reasoningOptions" in (snapshot.models["deepseek-v4.1-flash-1017"] ?? {}), false);
});

test("maps aliased slugs and leaves exact ids unchanged", () => {
  assert.equal(canonicalModelsDevId("mimo-v2.6-pro-rl"), "mimo-v2.6-pro");
  assert.equal(canonicalModelsDevId("glm-5.3"), "glm-5.3");
});

test("rejects a payload without the Vultr provider", () => {
  assert.throws(() => normalizeModelsDevSnapshot({ aiand: { models: {} } }, 1), /no Vultr Inference model catalog/);
  assert.throws(() => normalizeModelsDevSnapshot({ vultr: { models: {} } }, 1), /no usable Vultr Inference models/);
});

test("persists metadata and falls back to the snapshot after a refresh failure", async () => {
  const cache = new Cache();
  const metadata = new ModelsDevMetadata(
    cache,
    async (input) => {
      assert.equal(String(input), MODELS_DEV_API_URL);
      return Response.json(payload);
    },
    () => 1,
  );
  assert.equal((await metadata.getOrRefresh()).models["deepseek-v4.1-flash-1017"]?.contextLength, 1_048_576);
  const stale = new ModelsDevMetadata(
    cache,
    async () => new Response("down", { status: 503 }),
    () => 99_999_999,
  );
  assert.equal((await stale.refresh()).models["deepseek-v4.1-flash-1017"]?.contextLength, 1_048_576);
});
