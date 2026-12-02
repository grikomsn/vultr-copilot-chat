# Models, reasoning controls, and pricing

## Discovery and limits

`GET https://api.vultrinference.com/v1/models?format=openrouter&output_modalities=text` returns the public catalog in OpenRouter's shape. This endpoint needs no API key. Live names, context windows, prices, input modalities, and reasoning-effort lists override the bundled fallback. Model IDs are sent unchanged; VS Code namespaces them per provider-entry group.

The catalog currently lists fourteen chat routes across DeepSeek V4.1 Flash 1017 (paid and free), GLM 5.3, GLM 5.3 Flash, Kimi K3.1 Pro, MiMo V2.6 Flash and Pro, MiniMax M3.1 Flash, Nemotron 3 Nano Omni, Nemotron 3.5 Content Safety, Qwen 3.8 27B, Qwen 3.8 Flash Next (paid and free), and Raon-1 mini. Most advertise a 1,048,576-token context; the Nemotron, Qwen, and Raon routes advertise 131,072–262,144. Image input is enabled only when the live `architecture.input_modalities` includes `image`.

The extension requests up to 32,768 output tokens by default and caps that against each model's advertised maximum. Set `vultrCopilot.maxOutputTokens` to reserve a different budget; `0` keeps the default.

A successful empty catalog stays empty. An invalid key lists no models. Transient discovery failures use the per-key cached catalog or the bundled fallback snapshot. Public metadata is refreshed by `npm run refresh-models` and the weekly workflow.

## Reasoning efforts

Vultr exposes a per-model `reasoning.supported_efforts` list. The extension uses that list verbatim, reordered to the canonical picker order (`none`, `minimal`, `low`, `medium`, `high`, `xhigh`, `max`, `ultra`) and never widened by guesses. The model picker shows a **Reasoning Effort** selection restricted to the list, with the workspace default (`vultrCopilot.reasoningEffort`) used when the model accepts it, else the model's own default.

Observed on **2026-12-03** against the live API:

- Every chat model accepts `reasoning_effort` values from its own list; an unsupported value returns HTTP 400 `Invalid reasoning effort`.
- `none` is accepted by every chat route and disables reasoning on DeepSeek, Kimi, MiMo, Qwen, Raon, and the Nemotron routes. GLM 5.3, GLM 5.3 Flash, and MiniMax M3.1 Flash accept `none` but still emit reasoning, so the live list omits it for those models.
- `ultra` is the deepest tier. Nemotron 3 Nano Omni, Nemotron 3.5 Content Safety, and Raon-1 mini reject `ultra`, so it is not in their lists.
- Reasoning streams under `delta.reasoning`; non-stream replies put it in `message.reasoning`. `usage.completion_tokens_details.reasoning_tokens` counts it.

Per-model effort lists come from the live catalog and are authoritative. The bundled fallback reproduces them for offline use.

## Function tools

Structured function calls use the OpenAI `tools` shape. The live catalog marks support with `tools` in `supported_parameters`; the extension enables `capabilities.toolCalling` only for those routes. Nemotron 3.5 Content Safety advertises no `tools`, so tool requests against it are not offered. `tool_choice: "required"` is validated after streaming and fails loudly if the model answers with text instead of a call.

## Pricing and usage

Vultr publishes input, cached-input, and output rates in USD per million tokens. Live prices appear in the model picker and feed device-local spend estimates; cached input is charged at the cache rate instead of being counted twice. Free routes show **Free**.

**Vultr Inference: Show Local Usage** combines two sources:

- The authenticated `GET /v1/usage` endpoint reports this subscription's per-model input/output tokens for the current and previous months. This is authoritative for the account and includes requests from other clients.
- Device-local counters, scoped per key fingerprint, track tokens and estimated spend for requests made from this extension.

The [Vultr console](https://console.vultr.com/inference/) is the authoritative billing source.

## Retries and failure handling

Retries are pre-stream only: HTTP `429`, `502`, `503`, and `504`, plus connection errors, retried a bounded number of times with `Retry-After` honored up to five seconds. A stream that has already started is never retried. A `400` with a context overflow is surfaced with a `/compact` hint. A failed stream that emitted reasoning closes it before the error reaches the UI.

## References

- [Vultr Serverless Inference documentation](https://api.vultrinference.com/docs)
- [Models and prices](https://api.vultrinference.com/docs/models)
- [Reasoning](https://api.vultrinference.com/docs/concepts/reasoning)
