#!/usr/bin/env node
/**
 * Explicit, opt-in capability probe for Vultr Serverless Inference.
 *
 * Sends tiny synthetic requests to every chat route (or a `--models` subset)
 * to observe which reasoning efforts are accepted, whether `none` suppresses
 * reasoning, and whether structured tool calls round-trip. It records only
 * status codes, booleans, and counts — never keys, prompts, response text, or
 * tool arguments. Reports stay outside the repository unless
 * `--report-file` points inside it, which is the caller's choice.
 *
 * Usage:
 *   node --env-file=.env scripts/probe-models.mjs [--models id1,id2] [--report-file /tmp/vultr-probes.json]
 *   node --env-file=.env scripts/probe-models.mjs --tools   # include tool-call probes
 *
 * Requires VULTR_INFERENCE_API_KEY. This is a billed check.
 */
import { writeFile } from "node:fs/promises";

const apiKey = process.env.VULTR_INFERENCE_API_KEY;
if (!apiKey) throw new Error("Set VULTR_INFERENCE_API_KEY or launch Node with --env-file=.env");

const CHAT_URL = "https://api.vultrinference.com/v1/chat/completions";
const MODELS_URL = "https://api.vultrinference.com/v1/models?format=openrouter&output_modalities=text";
const USER_AGENT = "vultr-copilot-chat/capability-probe";

const argument = (name) => {
  const index = process.argv.indexOf(name);
  return index < 0 ? undefined : process.argv[index + 1];
};
const reportFile = argument("--report-file");
const selected = argument("--models")?.split(",").map((id) => id.trim()).filter(Boolean);
const includeTools = process.argv.includes("--tools");

const catalogResponse = await fetch(MODELS_URL, {
  headers: { Accept: "application/json", "User-Agent": USER_AGENT },
  signal: AbortSignal.timeout(30_000),
});
if (!catalogResponse.ok) throw new Error(`Public catalog returned HTTP ${catalogResponse.status}`);
const catalog = await catalogResponse.json();
if (!Array.isArray(catalog.data)) throw new Error("Invalid public model catalog");

const EFFORTS = ["none", "minimal", "low", "medium", "high", "xhigh", "max", "ultra"];
const tools = [{ type: "function", function: { name: "echo", description: "Echo a value", parameters: { type: "object", properties: { value: { type: "string" } } } } }];

const pending = catalog.data
  .filter((model) => Array.isArray(model.architecture?.output_modalities)
    ? model.architecture.output_modalities.includes("text")
    : true)
  .map((model) => model.id)
  .filter((id) => !selected || selected.includes(id))
  .sort();

const report = { date: new Date().toISOString(), endpoint: CHAT_URL, toolsProbed: includeTools, results: [] };
let reportWrites = Promise.resolve();
const persist = () => {
  if (!reportFile) return reportWrites;
  reportWrites = reportWrites.then(() => writeFile(reportFile, `${JSON.stringify(report, null, 2)}\n`, { mode: 0o600 }));
  return reportWrites;
};

async function probe(model, label, body) {
  const started = Date.now();
  try {
    const response = await fetch(CHAT_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "User-Agent": USER_AGENT },
      body: JSON.stringify({ model, max_completion_tokens: 256, stream: false, ...body }),
      signal: AbortSignal.timeout(30_000),
    });
    let parsed = {};
    try { parsed = await response.json(); } catch { parsed = {}; }
    const choice = parsed.choices?.[0];
    const message = choice?.message ?? {};
    const reasoning = message.reasoning ?? message.reasoning_content;
    const toolCalls = Array.isArray(message.tool_calls) ? message.tool_calls.length : 0;
    return {
      model,
      case: label,
      status: response.status,
      elapsedMs: Date.now() - started,
      reasoningChars: typeof reasoning === "string" ? reasoning.length : 0,
      toolCallCount: toolCalls,
      finishReason: choice?.finish_reason,
      ...(response.ok ? {} : { errorType: parsed.error?.metadata?.error_type, errorCode: parsed.error?.code }),
    };
  } catch (error) {
    return { model, case: label, status: 0, elapsedMs: Date.now() - started, errorType: error.name };
  }
}

async function runModel(model) {
  const cases = [["default", { messages: [{ role: "user", content: "Reply with the single word: ok" }] }]];
  for (const effort of EFFORTS) {
    cases.push([`effort:${effort}`, {
      messages: [{ role: "user", content: "Reply with the single word: ok" }],
      reasoning_effort: effort,
    }]);
  }
  if (includeTools) {
    cases.push(["tools:auto", {
      messages: [{ role: "user", content: "Call the echo tool with value 1" }],
      tools,
      tool_choice: "auto",
    }]);
    cases.push(["tools:required", {
      messages: [{ role: "user", content: "Call the echo tool with value 1" }],
      tools,
      tool_choice: "required",
    }]);
  }
  for (const [label, body] of cases) {
    let result = await probe(model, label, body);
    if (result.status === 0 || result.status >= 500) result = { ...(await probe(model, label, body)), firstAttemptStatus: result.status };
    report.results.push(result);
    await persist();
    console.log(JSON.stringify(result));
    // Missing permission or credit cannot establish a model's capabilities.
    if (label === "default" && [401, 402, 403, 404].includes(result.status)) break;
  }
}

// Two workers keep the probe quick without brushing the per-model concurrency cap.
const workers = [0, 1].map(async () => {
  while (pending.length) await runModel(pending.shift());
});
await Promise.all(workers);
await persist();

const summary = report.results.reduce((acc, row) => {
  acc[`${row.model}`] ??= { accepted: [], rejected: 0 };
  if (row.case.startsWith("effort:") && row.status === 200) acc[row.model].accepted.push(row.case.slice(7));
  return acc;
}, {});
console.log("\nAccepted efforts per model:");
for (const [model, info] of Object.entries(summary)) console.log(`  ${model}: ${info.accepted.join(", ") || "none"}`);
