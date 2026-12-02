import assert from "node:assert/strict";
import Module from "node:module";
import test from "node:test";
import type * as vscode from "vscode";
import { VULTR_ENDPOINTS } from "./transport/protocol";

class TextPart { constructor(readonly value: string) {} }
class ToolCallPart { constructor(readonly callId: string, readonly name: string, readonly input: object) {} }
class ToolResultPart { constructor(readonly callId: string, readonly content: unknown[]) {} }
class DataPart { constructor(readonly data: Uint8Array, readonly mimeType: string) {} }
class EventEmitter {
  readonly event = (): vscode.Disposable => ({ dispose() {} });
  fire(): void {}
}

const loader = Module as unknown as { _load: (id: string, ...args: unknown[]) => unknown };
const originalLoad = loader._load;
const configurationValues = new Map<string, unknown>();
loader._load = function (id, ...args) {
  if (id === "vscode") return {
    EventEmitter,
    LanguageModelTextPart: TextPart,
    LanguageModelToolCallPart: ToolCallPart,
    LanguageModelToolResultPart: ToolResultPart,
    LanguageModelDataPart: DataPart,
    LanguageModelChatMessageRole: { User: 1, Assistant: 2 },
    LanguageModelChatToolMode: { Auto: 1, Required: 2 },
    workspace: { getConfiguration: () => ({ get: (key: string, fallback: unknown) => configurationValues.get(key) ?? fallback }) },
    window: { showWarningMessage: async () => undefined },
  };
  return originalLoad.call(this, id, ...args);
};
let Provider: typeof import("./provider").VultrProvider;
try { Provider = require("./provider").VultrProvider; } finally { loader._load = originalLoad; }

const token = { isCancellationRequested: false, onCancellationRequested: () => ({ dispose() {} }) } as vscode.CancellationToken;
const output = { appendLine: () => undefined } as unknown as vscode.OutputChannel;

function json(value: unknown): Response {
  return new Response(JSON.stringify(value), { headers: { "content-type": "application/json" } });
}

const EMPTY_USAGE = { usage: { current_month: { chat_usage: [] }, previous_month: { chat_usage: [] } } };

function setup(stream: string, catalog: unknown = { data: [{ id: "deepseek-v4.1-flash-1017" }] }, options: {
  holdOpen?: boolean; usageStatus?: number;
} = {}): {
  provider: InstanceType<typeof Provider>; requests: RequestInit[]; cancelled: () => boolean;
} {
  const requests: RequestInit[] = [];
  let cancelled = false;
  const fetchImpl: typeof fetch = async (url, init) => {
    if (url === VULTR_ENDPOINTS.usage) {
      if (options.usageStatus) return new Response("denied", { status: options.usageStatus });
      return json(EMPTY_USAGE);
    }
    if (url === VULTR_ENDPOINTS.models) return json(catalog);
    assert.equal(url, VULTR_ENDPOINTS.chat);
    requests.push(init ?? {});
    const bytes = new TextEncoder().encode(stream);
    return new Response(new ReadableStream<Uint8Array>({
      start(controller) { controller.enqueue(bytes); },
      cancel() { cancelled = true; },
      pull(controller) { if (!options.holdOpen) controller.close(); },
    }));
  };
  return { provider: new Provider(output, "fixture-agent", undefined, undefined, fetchImpl), requests,
    cancelled: () => cancelled };
}

async function nativeModel(provider: InstanceType<typeof Provider>): Promise<import("./provider").VultrModel> {
  const [model] = await provider.provideLanguageModelChatInformation(
    { configuration: { apiKey: "entry-fixture" } },
    token,
  );
  assert.ok(model);
  return model;
}

const userMessage = { role: 1, content: [new TextPart("public fixture")] } as unknown as vscode.LanguageModelChatRequestMessage;
const options: vscode.ProvideLanguageModelChatResponseOptions = { toolMode: 1, requestInitiator: "test" };

test("uses the native entry key and validates the streamed answer", async () => {
  const { provider, requests } = setup('data: {"choices":[{"delta":{"reasoning":"plan"}}]}\n\ndata: {"choices":[{"delta":{"content":"ok"},"finish_reason":"stop"}]}\r\n\r\n');
  const model = await nativeModel(provider);
  const parts: unknown[] = [];
  await provider.provideLanguageModelChatResponse(model, [userMessage], options, { report: (part) => parts.push(part) }, token);
  assert.equal((requests[0].headers as Record<string, string>).Authorization, "Bearer entry-fixture");
  assert.equal((parts.at(-1) as TextPart).value, "ok");
  const body = JSON.parse(String(requests[0].body));
  assert.equal(body.model, "deepseek-v4.1-flash-1017");
  assert.equal(body.reasoning_effort, "high");
  assert.equal(body.stream_options.include_usage, true);
});

test("never sends the API key to the public catalog", async () => {
  const seen: { url: string; authorization: string | null }[] = [];
  const fetchImpl: typeof fetch = async (url, init) => {
    seen.push({ url: String(url), authorization: new Headers(init?.headers).get("Authorization") });
    if (url === VULTR_ENDPOINTS.usage) return json(EMPTY_USAGE);
    if (url === VULTR_ENDPOINTS.models) return json({ data: [{ id: "deepseek-v4.1-flash-1017" }] });
    throw new Error(`unexpected fetch ${String(url)}`);
  };
  const provider = new Provider(output, "fixture-agent", undefined, undefined, fetchImpl);
  await provider.provideLanguageModelChatInformation({ configuration: { apiKey: "entry-fixture" } }, token);
  const models = seen.find((entry) => entry.url === VULTR_ENDPOINTS.models);
  assert.equal(models?.authorization, null);
  assert.equal(seen.find((entry) => entry.url === VULTR_ENDPOINTS.usage)?.authorization, "Bearer entry-fixture");
});

test("required-tool validation is wired into the provider response lifecycle", async () => {
  const { provider } = setup('data: {"choices":[{"delta":{"content":"text only"},"finish_reason":"stop"}]}\n\n');
  const model = await nativeModel(provider);
  await assert.rejects(provider.provideLanguageModelChatResponse(model, [userMessage], {
    ...options,
    toolMode: 2,
    tools: [{ name: "echo", description: "Echo", inputSchema: { type: "object" } }],
  }, { report() {} }, token), /required tool call/);
});

test("cancels the response body when stream parsing fails", async () => {
  const { provider, cancelled } = setup('data: {"error":{"message":"private fixture"}}\n\n', undefined, { holdOpen: true });
  const model = await nativeModel(provider);
  await assert.rejects(provider.provideLanguageModelChatResponse(model, [userMessage], options, { report() {} }, token),
    /stream reported an API error/);
  assert.equal(cancelled(), true);
});

test("keeps a successful empty catalog across discovery calls", async () => {
  const { provider } = setup("", { data: [] });
  assert.deepEqual(await provider.provideLanguageModelChatInformation(
    { configuration: { apiKey: "entry-fixture" } }, token,
  ), []);
  assert.deepEqual(await provider.provideLanguageModelChatInformation(
    { configuration: { apiKey: "entry-fixture" } }, token,
  ), []);
});

test("lists no models when the service refuses the entry key", async () => {
  const { provider } = setup("", undefined, { usageStatus: 401 });
  const configuration = { configuration: { apiKey: "entry-fixture" } };
  assert.deepEqual(await provider.provideLanguageModelChatInformation(configuration, token), []);
  // The refused key stays refused across repeat queries within the cache window.
  assert.deepEqual(await provider.provideLanguageModelChatInformation(configuration, token), []);
});

test("never sends an unsupported effort and honors the picker selection", async () => {
  const { provider, requests } = setup(
    'data: {"choices":[{"delta":{"content":"ok"},"finish_reason":"stop"}]}\n\n',
    { data: [{ id: "nemotron-3.5-content-safety", reasoning: { supported_efforts: ["minimal", "low", "high"] } }] },
  );
  const model = await nativeModel(provider);
  // Probe-verified `none` is merged into the live list; nothing outside it is.
  assert.deepEqual(model.effortSpec?.efforts, ["none", "minimal", "low", "high"]);
  await provider.provideLanguageModelChatResponse(model, [userMessage], {
    ...options,
    modelConfiguration: { reasoningEffort: "ultra" },
  }, { report() {} }, token);
  assert.equal(JSON.parse(String(requests[0].body)).reasoning_effort, "high");
});

test("records inference usage and leaves an empty account month as an error", async () => {
  const { provider } = setup(
    'data: {"choices":[{"delta":{"content":"ok"},"finish_reason":"stop"}],"usage":{"prompt_tokens":10,"completion_tokens":5,"total_tokens":15}}\n\n',
  );
  const model = await nativeModel(provider);
  await provider.provideLanguageModelChatResponse(model, [userMessage], options, { report() {} }, token);
  assert.equal(provider.getUsageSnapshot(model.credentialRef).tracked?.requests, 1);
  assert.equal(provider.getUsageSnapshot(model.credentialRef).tracked?.totalTokens, 15);
  // An untouched month reports no rows, so the account block stays unknown.
  await provider.refreshUsage(model.credentialRef);
  assert.equal(provider.getUsageSnapshot(model.credentialRef).account, undefined);
  assert.match(provider.getUsageSnapshot(model.credentialRef).error ?? "", /invalid usage data/);
});
