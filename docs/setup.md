# Setup and configuration

## Requirements

- VS Code 1.125 or newer
- GitHub Copilot Chat available in the same VS Code profile
- A Vultr Inference API key with available balance

## Add a provider entry

1. Create a key in the [Vultr console](https://console.vultr.com/inference/).
2. Open **Chat: Manage Language Models**, add **Vultr Inference**, name the group, and enter the key.
3. Select a model in Copilot Chat.
4. Run **Vultr Inference: Test Inference** for a live check.

VS Code owns the configured secret. Entry group names identify models in the host; no extra entry ID is needed. Each request uses its selected entry's exact key. Management commands use the most recently provisioned entry.

The public `/v1/models` catalog ignores API keys, so the extension confirms each key against the authenticated `/v1/usage` endpoint. A refused key (HTTP 401) lists no models and shows one warning instead of failing on every request.

## Commands

| Command | Purpose |
| --- | --- |
| Vultr Inference: Manage Connection | Open native provider configuration |
| Vultr Inference: Refresh Models | Refresh the active entry's catalog |
| Vultr Inference: Test Inference | Verify a short real response |
| Vultr Inference: Show Local Usage | Show subscription usage and device-local spend |
| Vultr Inference: Open Dashboard Usage | Open authoritative usage and billing |
| Vultr Inference: Open API Keys | Open the key dashboard |
| Vultr Inference: Show Diagnostics | Show endpoint and configuration status without secrets |

## Settings

| Setting | Default | Purpose |
| --- | --- | --- |
| `vultrCopilot.reasoningEffort` | `high` | Default supported effort; the picker overrides it |
| `vultrCopilot.maxOutputTokens` | `0` | Output request budget; `0` reserves up to 32,768 tokens |
| `vultrCopilot.requestTimeoutSeconds` | `600` | Total inference timeout; the service may queue for about two minutes |
| `vultrCopilot.streamIdleTimeoutSeconds` | `120` | Stream inactivity timeout |
| `vultrCopilot.catalogCacheMinutes` | `5` | Catalog refresh interval |
| `vultrCopilot.debugLogging` | `false` | Operational metadata without prompts, responses, or keys |
| `vultrCopilot.showUsageStatusBar` | `true` | Show monthly usage and device-local spend |

## Troubleshooting

Run **Vultr Inference: Refresh Models** after account changes. Check the [console usage page](https://console.vultr.com/inference/) for balance and monthly totals.

A `401` means an invalid or revoked key. A `402` means the model requires a funded account. A `429` means a per-model rate limit; the service sets `Retry-After` and the extension retries a pre-stream `429` before giving up. A `503` means the model's engine is unavailable; it is retried briefly. A `400` with `context_length_exceeded` is surfaced with a `/compact` hint. A successful empty catalog stays empty.

After sideloading an update, reload every open VS Code window so native model metadata refreshes.
