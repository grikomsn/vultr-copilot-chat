# Development and releases

## Local workflow

Use Node.js 22+ and npm; `package-lock.json` is authoritative.

```bash
npm ci
npm run check
npm run package
```

Tests are colocated under `src/` and use `node:test`. Network and credential paths use injected fakes. `npm run package` validates the project and builds an installable VSIX. Install it with:

```bash
code --install-extension vultr-copilot-chat-<version>.vsix --force
```

Press F5 for an Extension Development Host. Provision a Vultr Inference key through Manage Language Models, test streaming and tool-result follow-ups, then cancellation, model controls, and usage. Unit and native fixtures use synthetic credentials; live upstream inference is a separate billed check.

## Live checks

The public catalog probe needs no key. A local `.env` may hold `VULTR_INFERENCE_API_KEY` for manual inference checks (it is git-ignored); the extension itself never loads `.env`.

## Capability probes

Run the explicit probe script with a local environment file. It sends tiny
synthetic requests to every chat route to record accepted reasoning efforts and
(when `--tools` is passed) tool-call behavior. It records only status codes,
booleans, and counts — never keys, prompts, response text, or tool arguments —
and this is a **billed** check.

```bash
npm run compile
node --env-file=.env scripts/probe-models.mjs --tools --report-file /tmp/vultr-probes.json
```

Two catalog errors found this way (add `none`, drop `minimal` for `raon-1-mini`)
are encoded in `src/models/efforts.ts` and applied by both discovery and
`npm run refresh-models`. Re-run the probe and update that file's date before
changing a table.

## Model resync

`npm run refresh-models` compares the bundled fallback against the live public catalog and reports drift. `--apply`/`--ci` rewrite the `FALLBACK_REASONING_EFFORTS`, `FALLBACK_MODEL_METADATA`, and `OFFICIAL_MODEL_COSTS` regions and write a Changeset. `--check` exits non-zero on any drift. The weekly workflow uses `--ci` to open a metadata PR. Account-specific availability never enters the public snapshot.

The script `require()`s compiled `out/` modules, so run `npm run compile` first or it recompiles automatically when sources are newer.

## Shared kit

`src/kit/` is the [copilot-chat-kit](https://github.com/grikomsn/copilot-chat-kit) git submodule shared by every Copilot Chat provider extension. It compiles and tests with this repository (`npm test` runs its colocated tests too), so a fresh clone needs `git clone --recurse-submodules` or `git submodule update --init`.

- Change shared behavior in the kit repository, push it, then run `git submodule update --remote src/kit` here and commit the bump.
- Keep provider quirks (auth, dialect extensions, cost tables, usage domains) in this repository; configure kit modules through their options instead of editing them in place.
- Dependabot proposes kit bumps weekly; CI checks out submodules.

## Architecture

```mermaid
flowchart TD
  subgraph VSCODE["VS Code"]
    UI[Chat UI] ---|prepareLanguageModelChat| PROV[VultrProvider]
    CMD[Commands<br/>vultrCopilot.*] --- PROV
    SB[Status Bar<br/>renderUsageStatus] ---|onDidChangeUsage| SNAP[VultrUsageSnapshot]
  end

  subgraph STATE["globalState (Memento)"]
    CAT[(vultrCopilot.entryCatalogs.v1)]
    USAGE[(vultrCopilot.entryUsage.v1)]
  end

  subgraph SERVICE["Vultr Inference API"]
    MODELS["GET /v1/models?format=openrouter"]
    CHAT["POST /v1/chat/completions<br/>SSE stream"]
    USAGEAPI["GET /v1/usage"]
  end

  PROV -->|"public, no key"| MODELS
  PROV -->|"Bearer API key"| USAGEAPI
  PROV -->|"Bearer API key, stream:true"| CHAT

  MODELS --> PARSE["modelCatalogFromApi"]
  PARSE --- CAT
  CHAT --> STREAM["ChatCompletionStreamParser<br/>text / reasoning / tool-call / usage"]
  STREAM --- SNAP
  SNAP --- USAGE
  SNAP --- SB
```

Key properties:

- Native provider entries carry only a VS Code-owned API key; the extension keeps provisioned keys only in memory and tracks no entry identifiers.
- The public catalog is fetched without a key. Each key is confirmed against `/v1/usage`; a refused key (HTTP 401) lists no models. The live catalog, including an empty directory, is authoritative for that credential and persisted per key fingerprint.
- Streaming is incremental. A request-scoped reporter emits reasoning before text, closes it before tools and at every terminal path, and assigns distinct fallback call IDs. The SSE parser joins indexed and ID-only fragments for parallel tools.
- The service streams reasoning under `delta.reasoning`; the kit parser accepts that and the `reasoning_content` spelling.
- Account usage is fetched live per entry and never persisted; only locally tracked token/cost activity survives restarts, scoped per credential.
- Retries are pre-stream only, on network errors and HTTP 429/502/503/504, and never retry cancellation or a started stream.

## Provider invariants

- Use the fixed endpoints from `src/transport/protocol.ts` with the extension's own user agent.
- Never send the API key to the public catalog endpoint.
- Treat a successful live catalog response as authoritative for that key, and list nothing when the service refuses the key.
- Never widen a live per-model reasoning-effort list with metadata, and never send an effort outside the list.
- Do not guess model prices or send undocumented request fields.
- Keep prompts, tool arguments, responses, and keys out of logs and fixtures.

## Release workflow

User-visible changes include a Changeset:

```bash
npm run changeset
```

Changesets maintains a version PR on `main`. Merging that PR publishes to the Visual Studio Marketplace using the repository's `VSCE_PAT` secret and attaches the VSIX to a GitHub release. Existing version tags prevent duplicate publication; the version command synchronizes the lockfile.

The package contains compiled runtime files, Marketplace metadata, the changelog, license, README, and icon. Source, tests, maps, repository automation, docs, secrets, and local artifacts are excluded by `.vscodeignore`.

## References

- [Vultr Serverless Inference documentation](https://api.vultrinference.com/docs)
- [Public model catalog](https://api.vultrinference.com/docs/models)
