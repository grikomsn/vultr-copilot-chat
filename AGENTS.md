# Repository guidance

## Scope and setup

- These instructions apply to the entire repository.
- This is a strict-TypeScript VS Code `LanguageModelChatProvider`. Use Node.js 22+ and npm; `package-lock.json` is authoritative.
- Install from a clean checkout with `npm ci`.
- The extension is **Vultr Inference for Copilot Chat** (independent, not affiliated with Vultr) and bridges VS Code to the public **Vultr Serverless Inference** service at `api.vultrinference.com`. Docs must keep that split: extension = Vultr Inference for Copilot Chat, service = Vultr Serverless Inference.
- `src/kit/` is the shared copilot-chat-kit git submodule. Clone with `--recurse-submodules` (or run `git submodule update --init`). Never edit kit files only here: commit and push the change to the kit repository (inside `src/kit` or in its own checkout), then commit the submodule bump with `git submodule update --remote src/kit`.

## Code map

- `src/extension.ts`: activation and dependency wiring.
- `src/kit/`: shared [copilot-chat-kit](https://github.com/grikomsn/copilot-chat-kit) git submodule (Unicode-safe JSON, errors, retry, request deadlines, SSE and Chat Completions parsing, message conversion, history trimming, response writing, usage payloads, pricing, context tiers, credentials, inline-suggestion shell, VS Code API augmentations). Provider quirks stay outside it and configure it through options.
- `src/commands/commands.ts`: commands, diagnostics, and connection workflows.
- `src/provider.ts`: VS Code provider integration, native-entry registration, model discovery, key validation, and request lifecycle.
- `src/provider/`: request construction for this service (message conversion, trimming, reporting, and retry come from the kit).
- `src/models/`: live catalog parsing, bundled fallback, persisted per-credential snapshots, reasoning-effort options, and pricing.
- `src/transport/`: fixed endpoints, request identity, and public-vs-authenticated headers.
- `src/usage/`: subscription usage parsing, local usage tracking, and status-bar rendering.
- `src/autocomplete/`: opt-in fill-in-the-middle inline suggestions.
- `src/models/efforts.ts`: probe-verified corrections to the live reasoning-effort lists.
- `scripts/refresh-models.mjs`: model-metadata resync automation (report/apply/check modes).
- `scripts/probe-models.mjs`: explicit, billed capability probes; logs metadata only.
- Tests are colocated as `src/**/*.test.ts` using `node:test`; `test/native/index.js` drives an end-to-end provider harness with injected VS Code fakes. `out/` and `*.vsix` are generated artifacts.

## Commands

- `npm run compile` — clean and type-check into `out/`.
- `npm test` or `npm run check` — compile and run all Node test files.
- `npm run package` — validate and build the installable VSIX.
- `npm run watch` — compile continuously; press F5 with the launch configuration for an Extension Development Host.
- `npm run refresh-models` — report hosted-model drift; `--apply` or `--ci` edits bundled metadata, `--check` exits non-zero on drift. The script `require()`s compiled `out/` modules, so run `npm run compile` first or it compiles automatically.

## Working agreements

- Keep changes focused and follow the existing strict TypeScript style: explicit public types, small helpers, double quotes, and two-space indentation.
- Add or update colocated `node:test` coverage for behavior changes. Network paths must use injected fakes rather than live services.
- API keys live only in VS Code-managed provider-entry configuration. Never log or commit keys, prompts, tool arguments, responses, or account data.
- Native entries carry only a VS Code-owned API key and a user-typed group name; the provider tracks no entry identifiers, and rotations re-scope catalogs and usage by key fingerprint.
- The public `/v1/models` endpoint ignores API keys: never send one to it, and validate each key against the authenticated `/v1/usage` endpoint. Treat the live catalog as authoritative. Persist per-credential snapshots for unavailable refreshes, list nothing when the service refuses a key, and never merge stale entries into a successful response.
- Requests must use the fixed endpoints from `src/transport/protocol.ts`; never redirect credentials through a workspace-configurable endpoint.
- Per-model reasoning-effort lists are authoritative. The only exceptions are the live-probe corrections in `src/models/efforts.ts` (the catalog omits the universally accepted `none`, and `raon-1-mini` advertises a `minimal` the API rejects); never widen a list with models.dev or other third-party metadata, and never send an effort a probe has not verified.
- Retry only pre-stream transient failures (429/502/503/504 and connection errors) and keep protocol-specific behavior covered by tests.
- Never let a module-init initializer (for example a map built via `modelEntry(...)`) reference a `const` declared later in the same file: TypeScript's CommonJS emit can reorder top-level declarations, so a later-read leaf lookup map triggers a "Cannot access … before initialization" TDZ crash at module load even though `tsc` is clean. Keep leaf lookup constants above the maps that consume them.
- models.dev metadata (`src/models/metadata.ts`) may only fill fields the live catalog omits (context/output limits, image input, descriptions); it is never a reasoning-effort or pricing source.
- Inline completions are opt-in and must request reasoning-off (`none`); at higher efforts a thinking model can exhaust the small inline token budget and return empty ghost text. Hidden reasoning deltas must never reach ghost text.
- When commands, settings, models, security behavior, or workflows change, keep `package.json`, tests, documentation, and Changesets synchronized.
- Do not commit generated `out/`, source maps, VSIX files, logs, or unrelated dependency churn.

## Before handing off

- Run the narrowest relevant test while iterating, then `npm run check`.
- Also run `npm run package` for manifest, packaging, or release-facing changes.
- Add a Changeset with `npm run changeset` for user-visible published-extension changes. Documentation, tests, and repository-maintenance-only changes do not require one.
