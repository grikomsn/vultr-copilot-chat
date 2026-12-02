# Security model

Vultr Inference for Copilot Chat is an independent extension and is not affiliated with, endorsed by, or supported by Vultr. It talks only to the public Vultr Inference API endpoints listed below using your own Vultr Inference API key.

Vultr Inference API keys are owned by VS Code's native secret provider configuration. The extension keeps provisioned keys only in memory and never copies them into settings, files, extension logs, or this repository.

Entries are identified by the group name you type in **Manage Language Models**; VS Code namespaces each entry's model identifiers per group and never exposes the group name to the provider, so no entry identifiers are tracked by the extension. Catalogs and inference usage scopes include a one-way key fingerprint, and keeping or rotating a key re-scopes the entry automatically.

Account usage from `/v1/usage` is fetched live per credential and never persisted; only locally tracked inference activity (token and cost totals) survives restarts, scoped per key fingerprint.

Delete or update credentials through **Manage Language Models**. VS Code stores and updates the key, and removing an entry deletes its VS Code-owned credential; this does not revoke the remote API key.

Create dedicated API keys in the Vultr console and set per-key spend limits there. Rotate or revoke the key in the console when it is no longer needed.

## Network access

The extension contacts:

- `https://api.vultrinference.com/v1/models?format=openrouter&output_modalities=text` for public model discovery (no API key is sent)
- `https://api.vultrinference.com/v1/usage` for key validation and monthly chat totals
- `https://api.vultrinference.com/v1/chat/completions` for inference
- `https://models.dev/api.json` for best-effort capability metadata only
  (context/output limits and image input); no key, prompt, or response is sent

The live catalog remains authoritative; models.dev only fills fields the live
catalog omits (`src/models/metadata.ts`). Prompt and tool content is sent only to the model API for inference. The extension never sends API keys, prompts, or responses anywhere else.

## Logging

Debug logs contain model IDs, request state, retries, usage counters, and error summaries. They exclude API keys, authorization headers, prompts, tool arguments, and response text. Streamed API errors are reported without echoing upstream response bodies. Credential references are short one-way hashes used only to isolate in-memory and persisted model catalogs.
