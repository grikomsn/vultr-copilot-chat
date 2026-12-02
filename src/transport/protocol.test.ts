import assert from "node:assert/strict";
import test from "node:test";
import { VULTR_ENDPOINTS, extensionUserAgent, vultrHeaders, vultrPublicHeaders } from "./protocol";

test("pins the fixed inference and usage endpoints", () => {
  assert.equal(VULTR_ENDPOINTS.chat, "https://api.vultrinference.com/v1/chat/completions");
  assert.equal(VULTR_ENDPOINTS.usage, "https://api.vultrinference.com/v1/usage");
  assert.match(VULTR_ENDPOINTS.models, /^https:\/\/api\.vultrinference\.com\/v1\/models\?format=openrouter/);
});

test("identifies the extension and never puts a key on the public catalog", () => {
  assert.equal(extensionUserAgent("1.2.3", "1.125.0"), "vultr-copilot-chat/1.2.3 VSCode/1.125.0");
  assert.equal(vultrPublicHeaders("application/json", "ua").Authorization, undefined);
  assert.equal(vultrHeaders("secret", "application/json", "ua").Authorization, "Bearer secret");
});
