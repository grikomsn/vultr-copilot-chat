import assert from "node:assert/strict";
import test from "node:test";
import { buildCompletionPrompt, COMPLETION_SYSTEM_PROMPT } from "./prompt";

test("builds a FIM prompt that turns reasoning off", () => {
  const prompt = buildCompletionPrompt("const a = ", "\nnext();", ["none", "minimal", "low", "high"]);
  assert.equal(prompt.messages[0]?.role, "system");
  assert.equal(prompt.messages[0]?.content, COMPLETION_SYSTEM_PROMPT);
  assert.equal(prompt.messages[1]?.role, "user");
  assert.match(prompt.messages[1]?.content ?? "", /const a = /);
  assert.match(prompt.messages[1]?.content ?? "", /next\(\);/);
  assert.equal(prompt.extra?.reasoning_effort, "none");
});

test("omits the reasoning field when the model has no control", () => {
  const prompt = buildCompletionPrompt("x", "y", undefined);
  assert.deepEqual(prompt.extra, {});
});

test("uses the listed lightest effort when none is unavailable", () => {
  const prompt = buildCompletionPrompt("x", "y", ["minimal", "low", "high", "max"]);
  assert.equal(prompt.extra?.reasoning_effort, "minimal");
});
