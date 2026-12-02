import assert from "node:assert/strict";
import test from "node:test";
import {
  accountUsageFromPayload,
  formatUsageRows,
  formatUsageStatusBar,
  mergeAccountUsage,
  recordRequestUsage,
  toProviderUsagePayload,
} from "./domain";

const usagePayload = {
  usage: {
    current_month: {
      chat_usage: [
        { model: "glm-5.3-flash", input_tokens: 5744, output_tokens: 4372 },
        { model: "deepseek-v4.1-flash-1017", input_tokens: 100, output_tokens: 50 },
      ],
      tts: 0,
      chat: 0,
    },
    previous_month: { chat_usage: [], tts: 0, chat: 0 },
  },
};

test("aggregates the monthly per-model usage payload", () => {
  assert.deepEqual(accountUsageFromPayload(usagePayload), {
    currentMonth: {
      models: [
        { modelId: "deepseek-v4.1-flash-1017", inputTokens: 100, outputTokens: 50 },
        { modelId: "glm-5.3-flash", inputTokens: 5744, outputTokens: 4372 },
      ],
      inputTokens: 5844,
      outputTokens: 4422,
    },
  });
  assert.equal(accountUsageFromPayload({}), undefined);
});

test("merges account usage without dropping device activity", () => {
  const current = recordRequestUsage({}, { prompt_tokens: 10, completion_tokens: 5 }, "m");
  const merged = mergeAccountUsage(current, usagePayload, 1_000);
  assert.equal(merged.account?.currentMonth?.inputTokens, 5844);
  assert.equal(merged.tracked?.totalTokens, 15);
  assert.equal(merged.error, undefined);
});

test("records an invalid payload as an error instead of clearing totals", () => {
  const merged = mergeAccountUsage({ tracked: { requests: 1, promptTokens: 1, completionTokens: 1, totalTokens: 2, cachedTokens: 0, reasoningTokens: 0, cost: 0 } }, { usage: {} }, 5);
  assert.equal(merged.account, undefined);
  assert.match(merged.error ?? "", /invalid usage data/);
  assert.equal(merged.tracked?.requests, 1);
});

test("charges cached input at the cache rate and leaves unknown prices undefined", () => {
  const priced = recordRequestUsage({}, {
    prompt_tokens: 1_000_000,
    completion_tokens: 1_000_000,
    prompt_tokens_details: { cached_tokens: 0 },
    completion_tokens_details: { reasoning_tokens: 200 },
  }, "m", 0, { input: 0.15, output: 0.6, cacheRead: 0.06 });
  assert.equal(priced.tracked?.cost, 0.75);
  assert.equal(priced.lastRequest?.reasoningTokens, 200);
  const unpriced = recordRequestUsage({}, { prompt_tokens: 10, completion_tokens: 5 }, "m", 0);
  assert.equal(unpriced.tracked?.cost, 0);
});

test("projects usage into the Copilot data part", () => {
  assert.deepEqual(toProviderUsagePayload({ prompt_tokens: 3, completion_tokens: 4 }), {
    prompt_tokens: 3,
    completion_tokens: 4,
    total_tokens: 7,
  });
  assert.equal(toProviderUsagePayload({}), undefined);
});

test("renders the status bar and rows from live account usage", () => {
  const snapshot = mergeAccountUsage({}, usagePayload, 0);
  assert.equal(formatUsageStatusBar(snapshot), "$(credit-card) Vultr 5.8K in");
  const rows = formatUsageRows(snapshot);
  assert.equal(rows[0]?.label, "This month");
  assert.match(rows[0]?.detail ?? "", /glm-5\.3-flash/);
  assert.equal(formatUsageRows({})[0]?.kind, "empty");
});
