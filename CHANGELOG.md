# Changelog

## 0.2.0

### Minor Changes

- f9d83c3: Add opt-in inline suggestions, models.dev capability enrichment, a billed
  capability-probe script, and a fast failure for tool requests on routes that
  advertise no tool support.
  
  Also correct the reasoning-effort lists with live probes (2026-12-03): the
  catalog omits the universally accepted `none`, and `raon-1-mini` advertises a
  `minimal` the API rejects. Inline completions require reasoning-off, so without
  this a thinking model could spend its whole inline budget and return no
  completion.
- 1e73305: Initial release: a native VS Code language-model provider for Vultr Serverless
  Inference with public `/v1/models` discovery, per-model reasoning efforts,
  streaming text, reasoning, function-tool calls, token usage, and authenticated
  subscription usage.

## 0.1.0

- Initial release: native VS Code `LanguageModelChatProvider` for Vultr
  Serverless Inference with public `/v1/models` discovery, per-model reasoning
  efforts, streaming text, reasoning, function-tool calls, token usage, and
  authenticated `/v1/usage` account totals.
