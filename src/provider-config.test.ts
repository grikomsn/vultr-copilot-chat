import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";

interface Manifest {
  readonly name: string;
  readonly publisher: string;
  readonly activationEvents: readonly string[];
  readonly contributes: {
    readonly commands: readonly { command: string; title: string }[];
    readonly configuration: { readonly properties: Readonly<Record<string, { default: unknown }>> };
    readonly languageModelChatProviders: readonly {
      vendor: string;
      configuration: { required: readonly string[]; properties: Record<string, { secret?: boolean }> };
    }[];
    readonly languageModelTools?: unknown;
  };
}

function readManifest(): Manifest {
  return JSON.parse(readFileSync(resolve("package.json"), "utf8")) as Manifest;
}

test("registers a native BYOK provider with a VS Code-owned secret", () => {
  const manifest = readManifest();
  const [provider] = manifest.contributes.languageModelChatProviders;
  assert.equal(provider?.vendor, "vultr");
  assert.deepEqual(provider?.configuration.required, ["apiKey"]);
  assert.equal(provider?.configuration.properties.apiKey.secret, true);
  assert.ok(manifest.activationEvents.includes("onLanguageModelChatProvider:vultr"));
});

test("publishes management commands under the vultrCopilot prefix", () => {
  const commands = readManifest().contributes.commands.map((entry) => entry.command);
  assert.ok(commands.every((command) => command.startsWith("vultrCopilot.")));
  assert.ok(commands.includes("vultrCopilot.testConnection"));
  assert.match(readManifest().contributes.commands.find((entry) => entry.command === "vultrCopilot.testConnection")?.title ?? "", /Test Inference/);
});

test("defaults reasoning effort to high and reserves no fixed output budget", () => {
  const properties = readManifest().contributes.configuration.properties;
  assert.equal(properties["vultrCopilot.reasoningEffort"].default, "high");
  assert.equal(properties["vultrCopilot.maxOutputTokens"].default, 0);
});

test("ships no language-model tools and no gateway or image settings", () => {
  const raw = JSON.stringify(readManifest());
  assert.equal(readManifest().contributes.languageModelTools, undefined);
  assert.ok(!raw.includes("imageEntry"));
  assert.ok(!raw.includes("gatewaySession"));
});
