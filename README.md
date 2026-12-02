<p align="center">
  <img src="https://raw.githubusercontent.com/grikomsn/vultr-copilot-chat/main/assets/cover.jpg" alt="Vultr Inference and GitHub Copilot" width="960">
</p>

<h1 align="center">Vultr Inference for GitHub Copilot Chat</h1>

<p align="center">Use Vultr Serverless Inference models directly from the GitHub Copilot Chat model picker in Visual Studio Code.</p>

<p align="center">
  <a href="https://marketplace.visualstudio.com/items?itemName=grikomsn.vultr-copilot-chat"><img src="https://img.shields.io/visual-studio-marketplace/v/grikomsn.vultr-copilot-chat?style=flat-square&logo=visualstudiocode&label=Marketplace" alt="Visual Studio Marketplace version"></a>
  <a href="https://github.com/grikomsn/vultr-copilot-chat/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/grikomsn/vultr-copilot-chat/ci.yml?branch=main&style=flat-square&label=CI" alt="CI status"></a>
  <a href="https://github.com/grikomsn/vultr-copilot-chat/blob/main/LICENSE"><img src="https://img.shields.io/github/license/grikomsn/vultr-copilot-chat?style=flat-square" alt="MIT license"></a>
</p>

This extension is a native VS Code `LanguageModelChatProvider`. It validates your Vultr Inference API key, discovers the hosted models available to it, and streams OpenAI-compatible chat completions directly from `https://api.vultrinference.com/v1` into Copilot Chat.

Vultr Inference for Copilot Chat is community-maintained and independent: it is not affiliated with, endorsed by, or supported by Vultr. See the [security model](docs/security.md) for the exact network surface.

## Highlights

- Direct Vultr Serverless Inference integration without a local proxy
- API keys owned by VS Code native provider configuration
- Multiple isolated entries, identified by their group names in Manage Language Models
- Public `/v1/models` discovery with durable per-credential catalog snapshots
- Streaming text, reasoning output, token usage, and parallel function-tool calls
- Per-model reasoning efforts from the live `supported_efforts` list, plus two probe-verified catalog corrections (adds `none`, drops an unusable `minimal`)
- Selectable context budgets, cancellation, and total/idle stream timeouts
- Bounded retries for pre-stream transient failures only
- Subscription usage from the authenticated `/v1/usage` endpoint, plus device-local spend estimates
- models.dev enrichment for capability metadata the live catalog omits
- Opt-in fill-in-the-middle inline suggestions with a measured-fast reasoning-off default

## Quick start

1. Install the extension. You need VS Code 1.125 or newer and GitHub Copilot Chat.
2. Create an API key in the [Vultr console](https://console.vultr.com/inference/), or run **Vultr Inference: Open API Keys**.
3. Open Copilot Chat, select **Manage Models**, add a **Vultr Inference** provider entry, name it, and enter the key.
4. Choose any model returned for that key.

To use more than one key, add another **Vultr Inference** entry with a different name. The entry name is its identity: VS Code namespaces each entry's models per group, stores the key securely, and offers key updates on the entry. Use **Vultr Inference: Manage Connection** to refresh models, test inference, or show usage. Deleting an entry removes its VS Code-owned credential.

Context token counts are estimates. Tool-result text, tool arguments, thinking, and image inputs are included in context budgeting. If the service rejects a full context window, run `/compact` in Copilot Chat, reduce attachments or tool output, or start a new chat.

## Documentation

- [Setup, settings, and troubleshooting](docs/setup.md)
- [Models, reasoning controls, and pricing](docs/models.md)
- [API key and security model](docs/security.md)
- [Development and releases](docs/development.md)

## Related projects

- [Ampersand Bridge for Copilot Chat](https://github.com/grikomsn/ampersand-bridge-copilot-chat) — Use ai& models in Copilot Chat with your own API key.
- [Codex Bridge for Copilot Chat](https://github.com/grikomsn/openai-oauth-copilot-chat) — Use OpenAI Codex models in Copilot Chat with a ChatGPT Plus or Pro subscription.
- [Grok for GitHub Copilot Chat](https://github.com/grikomsn/grok-copilot-chat) — Use xAI Grok models directly from the GitHub Copilot Chat model picker.
- [Inco for GitHub Copilot Chat](https://github.com/grikomsn/inco-copilot-chat) — Use Inco AI models directly from the GitHub Copilot Chat model picker.
- [Ollama Cloud for GitHub Copilot Chat](https://github.com/grikomsn/ollama-cloud-copilot-chat) — Use Ollama Cloud models with native thinking and tool support.
- [OpenCode for GitHub Copilot Chat](https://github.com/grikomsn/opencode-copilot-chat) — Use OpenCode Zen, Go, and Console models from the model picker.
- [Orvix for GitHub Copilot Chat](https://github.com/grikomsn/orvix-copilot-chat) — Use Orvix managed and BYOK models directly from the GitHub Copilot Chat model picker.

Unofficial project; not affiliated with Vultr, GitHub, or Microsoft. Vultr Inference usage limits and charges still apply. Licensed under [MIT](LICENSE).
