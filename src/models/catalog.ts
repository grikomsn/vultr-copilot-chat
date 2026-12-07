import { modelCostFromApi, type ModelCost } from "./pricing";
import { sortReasoningEfforts, type ReasoningEffort } from "./options";
import type { ModelsDevModelMetadata } from "./metadata";
import { applyVerifiedEfforts } from "./efforts";

export const DEFAULT_MAX_INPUT_TOKENS = 262_144;
export const DEFAULT_MAX_OUTPUT_TOKENS = 32_768;

export interface VultrModelMetadata {
  readonly id: string;
  readonly name: string;
  readonly version: string;
  readonly contextLength: number;
  readonly maxOutputTokens: number;
  readonly imageInput: boolean;
  readonly toolCalling: boolean;
  /** Reasoning efforts the model accepts; undefined when it has no reasoning control. */
  readonly reasoningEfforts?: readonly ReasoningEffort[];
  /** The model's own default reasoning effort; must be a member of reasoningEfforts. */
  readonly defaultReasoningEffort?: ReasoningEffort;
  readonly description?: string;
  readonly releaseDate?: string;
  readonly cost?: ModelCost;
}

/**
 * Fallback per-model reasoning efforts captured from the live Vultr Inference
 * catalog (`GET /v1/models?format=openrouter` `reasoning.supported_efforts`).
 * The live response stays authoritative; these keep the picker accurate when
 * the catalog is unavailable. Models absent here have no reasoning control.
 */
const FALLBACK_REASONING_EFFORTS: Readonly<Record<string, {
  readonly efforts: readonly ReasoningEffort[];
  readonly defaultEffort: ReasoningEffort;
}>> = {
  "deepseek-v4.1-flash-1017": { efforts: ["none", "minimal", "low", "medium", "high", "xhigh", "max", "ultra"], defaultEffort: "high" },
  "deepseek-v4.1-flash-1017:free": { efforts: ["none", "minimal", "low", "medium", "high", "xhigh", "max", "ultra"], defaultEffort: "high" },
  "glm-5.3": { efforts: ["none", "minimal", "low", "medium", "high", "xhigh", "max", "ultra"], defaultEffort: "high" },
  "glm-5.3-flash": { efforts: ["none", "minimal", "low", "medium", "high", "xhigh", "max", "ultra"], defaultEffort: "high" },
  "kimi-k3.1-pro": { efforts: ["none", "minimal", "low", "medium", "high", "xhigh", "max", "ultra"], defaultEffort: "high" },
  "mimo-v2.6-flash": { efforts: ["none", "minimal", "low", "medium", "high", "xhigh", "max", "ultra"], defaultEffort: "high" },
  "mimo-v2.6-pro": { efforts: ["none", "minimal", "low", "medium", "high", "xhigh", "max", "ultra"], defaultEffort: "high" },
  "minimax-m3.1-flash": { efforts: ["none", "minimal", "low", "medium", "high", "xhigh", "max", "ultra"], defaultEffort: "high" },
  "nemotron-3-nano-omni": { efforts: ["none", "minimal", "low", "medium", "high", "xhigh", "max"], defaultEffort: "high" },
  "nemotron-3.5-content-safety": { efforts: ["none", "minimal", "low", "medium", "high", "xhigh", "max"], defaultEffort: "high" },
  "qwen3.8-27b": { efforts: ["none", "minimal", "low", "medium", "high", "xhigh", "max", "ultra"], defaultEffort: "high" },
  "qwen3.8-flash-next": { efforts: ["none", "minimal", "low", "medium", "high", "xhigh", "max", "ultra"], defaultEffort: "high" },
  "qwen3.8-flash-next:free": { efforts: ["none", "minimal", "low", "medium", "high", "xhigh", "max", "ultra"], defaultEffort: "high" },
  "raon-1-mini": { efforts: ["none", "low", "medium", "high", "xhigh", "max", "ultra"], defaultEffort: "high" },
};

/** Display names exactly as the live catalog reports them (verified 2026-12-03). */
const OFFICIAL_MODEL_NAMES: Readonly<Record<string, string>> = {
  "deepseek-v4.1-flash-1017": "DeepSeek V4.1 Flash 1017",
  "deepseek-v4.1-flash-1017:free": "DeepSeek V4.1 Flash 1017 (free)",
  "glm-5.3": "GLM 5.3",
  "glm-5.3-flash": "GLM 5.3 Flash",
  "kimi-k3.1-pro": "Kimi K3.1 Pro",
  "mimo-v2.6-flash": "MiMo V2.6 Flash",
  "mimo-v2.6-pro": "MiMo V2.6 Pro",
  "minimax-m3.1-flash": "MiniMax M3.1 Flash",
  "nemotron-3-nano-omni": "Nemotron 3 Nano Omni",
  "nemotron-3.5-content-safety": "Nemotron 3.5 Content Safety",
  "qwen3.8-27b": "Qwen 3.8 27B",
  "qwen3.8-flash-next": "Qwen 3.8 Flash Next",
  "qwen3.8-flash-next:free": "Qwen 3.8 Flash Next (free)",
  "raon-1-mini": "Raon-1 mini",
};

/**
 * Bundled USD-per-1M-token prices captured from the public catalog on
 * 2026-12-03. Live pricing always wins; these only fill a fallback picker when
 * discovery is unavailable.
 */
const OFFICIAL_MODEL_COSTS: Readonly<Record<string, ModelCost>> = {
  "deepseek-v4.1-flash-1017": { input: 0.15, cacheRead: 0.06, output: 0.6 },
  "deepseek-v4.1-flash-1017:free": { input: 0, output: 0 },
  "glm-5.3": { input: 0.75, cacheRead: 0.52, output: 3 },
  "glm-5.3-flash": { input: 0.1, cacheRead: 0.07, output: 0.35 },
  "kimi-k3.1-pro": { input: 1.2, cacheRead: 0.3, output: 6 },
  "mimo-v2.6-flash": { input: 0.1, cacheRead: 0.05, output: 0.25 },
  "mimo-v2.6-pro": { input: 0.4, cacheRead: 0.25, output: 0.8 },
  "minimax-m3.1-flash": { input: 0.15, cacheRead: 0.1, output: 0.6 },
  "nemotron-3-nano-omni": { input: 0.1, output: 0.25 },
  "nemotron-3.5-content-safety": { input: 0.05, output: 0.15 },
  "qwen3.8-27b": { input: 0.15, cacheRead: 0.1, output: 1 },
  "qwen3.8-flash-next": { input: 0.1, cacheRead: 0.07, output: 0.2 },
  "qwen3.8-flash-next:free": { input: 0, output: 0 },
  "raon-1-mini": { input: 0.1, cacheRead: 0.05, output: 0.3 },
};

/**
 * Bundled public fallback metadata captured from the live text catalog on
 * 2026-12-03. Live discovery replaces these rows for the active credential, and
 * the resync automation refreshes them when the service drifts.
 */
export const FALLBACK_MODEL_METADATA: readonly VultrModelMetadata[] = [
  model("deepseek-v4.1-flash-1017", 1_048_576, 1_048_576, true),
  model("deepseek-v4.1-flash-1017:free", 1_048_576, 1_048_576, true),
  model("glm-5.3", 1_048_576, 1_048_576, true),
  model("glm-5.3-flash", 1_048_576, 1_048_576, true),
  model("kimi-k3.1-pro", 1_048_576, 1_048_576, true),
  model("mimo-v2.6-flash", 1_048_576, 1_048_576, true),
  model("mimo-v2.6-pro", 1_048_576, 1_048_576, true),
  model("minimax-m3.1-flash", 1_048_576, 1_048_576, true),
  model("nemotron-3-nano-omni", 262_144, 262_144, true),
  model("nemotron-3.5-content-safety", 131_072, 131_072, true, false),
  model("qwen3.8-27b", 262_144, 262_144, true),
  model("qwen3.8-flash-next", 262_144, 262_144, true),
  model("qwen3.8-flash-next:free", 262_144, 262_144, true),
  model("raon-1-mini", 262_144, 262_144, true),
];

export const FALLBACK_MODELS: readonly string[] = FALLBACK_MODEL_METADATA.map(({ id }) => id);

const PREFERRED_ORDER = new Map<string, number>(FALLBACK_MODELS.map((id, index) => [id, index]));
const FALLBACK_METADATA_BY_ID = new Map(FALLBACK_MODEL_METADATA.map((metadata) => [metadata.id, metadata]));

/**
 * Excludes the service's non-chat routes from a chat-completion picker. The
 * live catalog request already asks for text output only; this also filters
 * bundled, cached, and hand-typed ids.
 */
export function isVultrChatModel(id: string): boolean {
  const value = id.trim().toLowerCase();
  return Boolean(value) && !NON_CHAT_TOKENS.test(value);
}

const NON_CHAT_TOKENS =
  /(?:^|[-/:])(embed(?:ding)?s?|image|images|video|videos|audio|voice|voices|speech|transcription|transcriptions|whisper|asr|tts|rerank|reranker|music|alignment|aligner|decisions?|systemone)(?:[-/:. ]|$)/;

export function orderModels(ids: readonly string[]): string[] {
  return [...new Set(ids.map(canonicalModelId))]
    .filter(isVultrChatModel)
    .sort((left, right) => {
      const leftRank = PREFERRED_ORDER.get(left) ?? Number.MAX_SAFE_INTEGER;
      const rightRank = PREFERRED_ORDER.get(right) ?? Number.MAX_SAFE_INTEGER;
      return leftRank - rightRank || left.localeCompare(right);
    });
}

export function getModelMetadata(id: string): VultrModelMetadata {
  const canonical = canonicalModelId(id);
  return (
    FALLBACK_METADATA_BY_ID.get(canonical) ?? model(canonical, DEFAULT_MAX_INPUT_TOKENS, DEFAULT_MAX_OUTPUT_TOKENS)
  );
}

export function resolveMaxOutputTokens(configured: number, advertised: number): number {
  return Number.isFinite(configured) && configured > 0 ? Math.min(Math.floor(configured), advertised) : advertised;
}

/** Parse a successful discovery separately from the fallback used on fetch failures. */
export function modelCatalogFromApi(
  payload: unknown,
  enrichment: Readonly<Record<string, ModelsDevModelMetadata>> = {},
): VultrModelMetadata[] {
  const body = record(payload);
  if (!Array.isArray(body?.data)) throw new Error("Vultr Inference returned an invalid model catalog");
  return orderModelMetadata(body.data, enrichment);
}

export function orderModelMetadata(
  models: readonly unknown[],
  enrichment: Readonly<Record<string, ModelsDevModelMetadata>> = {},
): VultrModelMetadata[] {
  const discovered = new Map<string, VultrModelMetadata>();
  for (const raw of models) {
    const candidate = record(raw);
    if (!candidate) continue;
    const metadata = modelMetadataFromApi(candidate, enrichment);
    if (metadata && !discovered.has(metadata.id)) discovered.set(metadata.id, metadata);
  }
  return orderModels([...discovered.keys()]).flatMap((id) => {
    const metadata = discovered.get(id);
    return metadata ? [metadata] : [];
  });
}

export function formatTokenLimit(tokens: number): string {
  if (tokens >= 1_000_000) return `${Math.round(tokens / 100_000) / 10}M`;
  if (tokens >= 1024) return `${Math.round(tokens / 1024)}K`;
  return `${tokens}`;
}

export function formatModelName(id: string): string {
  const canonical = canonicalModelId(id);
  const official = FALLBACK_METADATA_BY_ID.get(canonical)?.name;
  if (official) return official;
  return titleCase(canonical);
}

function modelMetadataFromApi(
  raw: Record<string, unknown>,
  enrichment: Readonly<Record<string, ModelsDevModelMetadata>> = {},
): VultrModelMetadata | undefined {
  if (typeof raw.id !== "string" || !isVultrChatModel(raw.id)) return undefined;
  const id = canonicalModelId(raw.id);
  const fallback = FALLBACK_METADATA_BY_ID.get(id);
  // models.dev only fills fields the live catalog omits; live values stay authoritative.
  const metadata = enrichment[id];
  const architecture = record(raw.architecture);
  const modalities = stringArray(architecture?.input_modalities) ?? stringArray(raw.input_modalities);
  const reasoning = record(raw.reasoning);
  const supportedParameters = stringArray(raw.supported_parameters);
  const topProvider = record(raw.top_provider);
  const rawName = typeof raw.name === "string" ? raw.name.trim() : "";
  // The live supported_efforts list is authoritative for what the model accepts.
  const liveEfforts = stringArray(reasoning?.supported_efforts);
  const liveList = liveEfforts !== undefined
    ? sortReasoningEfforts(liveEfforts.filter(isReasoningEffort))
    : reasoning === undefined ? fallback?.reasoningEfforts : undefined;
  // The live list is authoritative, minus two probe-verified catalog errors
  // (see models/efforts.ts): `none` is accepted everywhere, and raon-1-mini
  // does not accept `minimal`.
  const reasoningEfforts = applyVerifiedEfforts(id, liveList);
  const defaultReasoningEffort = reasoningEfforts?.length
    ? fallback?.defaultReasoningEffort && reasoningEfforts.includes(fallback.defaultReasoningEffort)
      ? fallback.defaultReasoningEffort
      : preferredDefault(reasoningEfforts)
    : undefined;
  const description = typeof raw.description === "string" && raw.description.trim()
    ? raw.description.trim()
    : metadata?.description;
  const releaseDate = unixDate(raw.created) ?? metadata?.releaseDate;
  return {
    id,
    name: rawName || fallback?.name || formatModelName(id),
    version: typeof raw.version === "string" && raw.version ? raw.version : "unknown",
    contextLength:
      positiveInteger(raw.context_length) ?? fallback?.contextLength ?? positiveInteger(metadata?.contextLength)
      ?? DEFAULT_MAX_INPUT_TOKENS,
    maxOutputTokens: positiveInteger(topProvider?.max_completion_tokens) ?? positiveInteger(raw.max_completion_tokens)
      ?? fallback?.maxOutputTokens ?? positiveInteger(metadata?.maxOutputTokens) ?? DEFAULT_MAX_OUTPUT_TOKENS,
    imageInput:
      (modalities?.some((value) => value.toLowerCase() === "image")
        ?? fallback?.imageInput ?? metadata?.imageInput ?? false),
    toolCalling:
      (supportedParameters === undefined ? undefined : supportedParameters.includes("tools"))
      ?? fallback?.toolCalling ?? metadata?.toolCalling ?? true,
    ...(reasoningEfforts?.length ? { reasoningEfforts } : {}),
    ...(reasoningEfforts?.length && defaultReasoningEffort ? { defaultReasoningEffort } : {}),
    ...(description ? { description } : {}),
    ...(releaseDate ? { releaseDate } : {}),
    cost: modelCostFromApi(raw.pricing),
  };
}

function model(
  id: string,
  contextLength: number,
  maxOutputTokens: number,
  imageInput = false,
  toolCalling = true,
): VultrModelMetadata {
  const reasoning = FALLBACK_REASONING_EFFORTS[id];
  const cost = OFFICIAL_MODEL_COSTS[id];
  return {
    id,
    name: officialName(id),
    version: "unknown",
    contextLength,
    maxOutputTokens,
    imageInput,
    toolCalling,
    ...(reasoning
      ? { reasoningEfforts: reasoning.efforts, defaultReasoningEffort: reasoning.defaultEffort }
      : {}),
    ...(cost ? { cost } : {}),
  };
}

function officialName(id: string): string {
  return OFFICIAL_MODEL_NAMES[id] ?? titleCase(id);
}

/** Title-cases ids such as `deepseek-v4.1-flash-1017:free` without a model table. */
function titleCase(id: string): string {
  return id
    .split(/[-_:\s]+/)
    .filter(Boolean)
    .map((part) => {
      if (/^(ai|glm|kimi|mimo|qwen|oss|omni|pro|max|ultra|free|v\d+(?:\.\d+)?)$/i.test(part)) {
        return part === "free" ? "Free" : part.toUpperCase();
      }
      if (/^\d+[bkv]$/i.test(part)) return part.toUpperCase();
      return part.charAt(0).toUpperCase() + part.slice(1);
    })
    .join(" ")
    .trim();
}

function isReasoningEffort(value: unknown): value is ReasoningEffort {
  return typeof value === "string" && (["none", "minimal", "low", "medium", "high", "xhigh", "max", "ultra"] as readonly string[]).includes(value);
}

function preferredDefault(efforts: readonly ReasoningEffort[]): ReasoningEffort {
  for (const candidate of ["high", "medium", "low", "max", "ultra"] as const) {
    if (efforts.includes(candidate)) return candidate;
  }
  return efforts[0]!;
}

function canonicalModelId(id: string): string {
  return id.trim().toLowerCase();
}

function positiveInteger(value: unknown): number | undefined {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0 ? value : undefined;
}

function record(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function stringArray(value: unknown): string[] | undefined {
  return Array.isArray(value) && value.every((item) => typeof item === "string") ? value : undefined;
}

function unixDate(value: unknown): string | undefined {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return undefined;
  const date = new Date(value * 1_000);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString().slice(0, 10);
}

/** Separate output capability from the response budget reserved by the chat UI. */
export function advertisedModelLimits(
  model: Pick<VultrModelMetadata, "contextLength" | "maxOutputTokens">,
  configuredOutput = 0,
): { maxInputTokens: number; maxOutputTokens: number } {
  const requested = Number.isFinite(configuredOutput) && configuredOutput > 0
    ? Math.floor(configuredOutput)
    : DEFAULT_MAX_OUTPUT_TOKENS;
  const output = Math.max(1, Math.min(model.maxOutputTokens, requested, model.contextLength - 1));
  return { maxInputTokens: Math.max(1, model.contextLength - output), maxOutputTokens: output };
}
