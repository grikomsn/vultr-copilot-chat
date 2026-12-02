# Models, reasoning controls, and pricing

## Discovery and limits

`GET https://api.vultrinference.com/v1/models?format=openrouter&output_modalities=text` returns the public catalog in OpenRouter's shape. This endpoint needs no API key. Live names, context windows, prices, input modalities, and reasoning-effort lists override the bundled fallback. Model IDs are sent unchanged; VS Code namespaces them per provider-entry group.

The catalog currently lists fourteen chat routes across DeepSeek V4.1 Flash 1017 (paid and free), GLM 5.3, GLM 5.3 Flash, Kimi K3.1 Pro, MiMo V2.6 Flash and Pro, MiniMax M3.1 Flash, Nemotron 3 Nano Omni, Nemotron 3.5 Content Safety, Qwen 3.8 27B, Qwen 3.8 Flash Next (paid and free), and Raon-1 mini. Most advertise a 1,048,576-token context; the Nemotron, Qwen, and Raon routes advertise 131,072–262,144. Image input is enabled only when the live `architecture.input_modalities` includes `image`.

The extension requests up to 32,768 output tokens by default and caps that against each model's advertised maximum. Set `vultrCopilot.maxOutputTokens` to reserve a different budget; `0` keeps the default.

A successful empty catalog stays empty. An invalid key lists no models. Transient discovery failures use the per-key cached catalog or the bundled fallback snapshot. Public metadata is refreshed by `npm run refresh-models` and the weekly workflow.

## Reasoning efforts

Vultr exposes a per-model `reasoning.supported_efforts` list. The extension uses
that list as authoritative but applies **two probe-verified corrections**,
measured on **2026-12-03** by sending every effort to every chat route
(`npm run probe-models`):

1. `none` is accepted by **every** route and stops reasoning on DeepSeek, Kimi,
   MiMo, Qwen, Nemotron, and Raon, yet the catalog omits it everywhere. The
   extension adds `none` so a reasoning-off control (and fast inline
   completions) is possible.
2. `raon-1-mini` advertises `minimal`, but the API rejects it with HTTP 400; the
   extension removes it.

Nothing else is widened, and a newly added route is left exactly as its live
list says until it is probed. Corrections live in `src/models/efforts.ts` and
survive `npm run refresh-models`. The model picker shows a **Reasoning Effort**
selection restricted to the corrected list, defaulting to the workspace value
(`vultrCopilot.reasoningEffort`) when accepted, else the model's own default.

Observed behavior at `reasoning_effort` extremes:

- `none` disables reasoning on DeepSeek, Kimi, MiMo, Qwen, Nemotron, and Raon.
  GLM 5.3 and GLM 5.3 Flash accept `none`/`minimal` but still emit reasoning.
- `ultra` is the deepest tier; Nemotron 3 Nano Omni, Nemotron 3.5 Content
  Safety, and Raon-1 mini reject it with HTTP 400, so it is absent from their
  lists.
- Reasoning streams under `delta.reasoning`; non-stream replies put it in
  `message.reasoning`. `usage.completion_tokens_details.reasoning_tokens` counts
  it.

## Function tools

Structured function calls use the OpenAI `tools` shape. The live catalog marks support with `tools` in `supported_parameters`; the extension enables `capabilities.toolCalling` only for those routes. Nemotron 3.5 Content Safety advertises no `tools`, so a tool request against it fails fast with a clear message instead of a raw upstream HTTP 400 (`This model does not support tool calling`). `tool_choice: "required"` is validated after streaming and fails loudly if the model answers with text instead of a call.

## Copilot SDK sessions

The **Copilot** session runtime uses a separate model-discovery path from
ordinary **Local** chat. Its BYOK bridge discovers effort options specifically
from `configurationSchema.properties.reasoningEffort`. Keep that property
separate from Context Window and other controls, with the model's supported
values and a default from that list.

The SDK picker further restricts efforts to `none`, `minimal`, `low`, `medium`,
`high`, `xhigh`, `max`, and `ultra`. Each model exposes only the intersection
with its own corrected list, and selections translate to `reasoning_effort` on
the request. Vultr's `ultra` tier is within that set, so it reaches the API on
routes that accept it. Models without reasoning controls retain no effort picker
or request parameter.

## Pricing and usage

Vultr publishes input, cached-input, and output rates in USD per million tokens. Live prices appear in the model picker and feed device-local spend estimates; cached input is charged at the cache rate instead of being counted twice. Free routes show **Free**.

**Vultr Inference: Show Local Usage** combines two sources:

- The authenticated `GET /v1/usage` endpoint reports this subscription's per-model input/output tokens for the current and previous months. This is authoritative for the account and includes requests from other clients.
- Device-local counters, scoped per key fingerprint, track tokens and estimated spend for requests made from this extension.

The [Vultr console](https://console.vultr.com/inference/) is the authoritative billing source.

## Retries and failure handling

Retries are pre-stream only: HTTP `429`, `502`, `503`, and `504`, plus connection errors, retried a bounded number of times with `Retry-After` honored up to five seconds. A stream that has already started is never retried. A `400` with a context overflow is surfaced with a `/compact` hint. A failed stream that emitted reasoning closes it before the error reaches the UI.

## Inline completions

`vultrCopilot.inlineSuggestions` is opt-in and off by default. When enabled,
each keystroke debounces and sends a bounded fill-in-the-middle request (fixed
prefix lines and a bounded suffix) to `/v1/chat/completions` on the configured
model, with `reasoning_effort: "none"` so the answer is immediate. The free
DeepSeek flash route is the measured fastest default (~0.44s for a short
completion with zero reasoning tokens). At `minimal` that same model spends the
entire token budget thinking and returns empty ghost text, which is why
reasoning-off is required rather than merely preferred.

Hidden reasoning deltas are discarded so they can never leak into ghost text,
and upstream error bodies are never surfaced or logged. The default model and
other candidates are listed by **Vultr Inference: Set Inline Suggestions
Model**, which writes `vultrCopilot.inlineSuggestionsModel`; any model id is
accepted through that command's custom entry.

## References

- [Vultr Serverless Inference documentation](https://api.vultrinference.com/docs)
- [Models and prices](https://api.vultrinference.com/docs/models)
- [Reasoning](https://api.vultrinference.com/docs/concepts/reasoning)
