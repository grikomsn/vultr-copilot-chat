#!/usr/bin/env node
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const fields = ["contextLength", "maxOutputTokens", "imageInput", "toolCalling", "reasoningEfforts", "defaultReasoningEffort", "cost"];

/** Compares normalized public metadata without writing source files or opening a PR. */
export function compareCatalogs(bundled, live) {
  const baseline = new Map(bundled.map((model) => [model.id, model]));
  const discovered = new Map(live.map((model) => [model.id, model]));
  return {
    added: live.filter((model) => !baseline.has(model.id)).map((model) => model.id).sort(),
    absent: bundled.filter((model) => !discovered.has(model.id)).map((model) => model.id).sort(),
    changes: live.flatMap((model) => {
      const previous = baseline.get(model.id);
      return previous ? fields.flatMap((field) => isDeepStrictEqual(previous[field], model[field])
        ? [] : [{ id: model.id, field, before: previous[field], after: model[field] }]) : [];
    }),
  };
}

function cell(value) {
  return String(value === undefined ? "omitted" : typeof value === "string" ? value : JSON.stringify(value))
    .replace(/[\r\n]/g, " ").replace(/\|/g, "\\|").replace(/`/g, "'");
}

export function formatReport(comparison, source, date) {
  const rows = comparison.changes.map(({ id, field, before, after }) =>
    `| ${cell(id)} | ${cell(field)} | ${cell(before)} | ${cell(after)} |`);
  return [
    `# Vultr Inference model metadata comparison — ${date}`,
    "",
    `Source: ${source}. Public USD metadata only; account-specific availability and prices may differ.`,
    "New or absent IDs require maintainer review; this command never creates a PR.",
    "",
    `New IDs: ${comparison.added.map(cell).join(", ") || "none"}`,
    `Bundled IDs absent from the public catalog: ${comparison.absent.map(cell).join(", ") || "none"}`,
    "",
    ...(rows.length ? ["| Model | Field | Bundled | Public |", "| --- | --- | --- | --- |", ...rows]
      : ["No field drift detected among shared models."]),
    "",
  ].join("\n");
}

export async function fetchCatalog(fetchImpl = fetch, bundledIds = null) {
  const { VULTR_ENDPOINTS, extensionUserAgent } = requireBundled("out/transport/protocol.js");
  const manifest = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8"));
  const response = await fetchImpl(VULTR_ENDPOINTS.models, {
    headers: { accept: "application/json", "User-Agent": extensionUserAgent(manifest.version, manifest.engines.vscode.replace(/^\^/, "")) },
    redirect: "error",
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) {
    await response.body?.cancel().catch(() => undefined);
    throw new Error(`Public Vultr Inference catalog request failed (HTTP ${response.status})`);
  }
  const payload = await response.json();
  if (!Array.isArray(payload?.data) || payload.data.some((model) => !model || typeof model.id !== "string")) {
    throw new Error("Public Vultr Inference catalog has an invalid shape");
  }
  // A drift report must not silently substitute bundled values for missing live
  // fields. The strict schema applies to models the snapshot bundles; newly
  // added ids surface in the report's "New IDs" section for maintainer review.
  const complete = (model) => Number.isSafeInteger(model.context_length) && model.context_length > 0
    && typeof model.pricing === "object" && model.pricing !== null
    && typeof model.architecture === "object" && Array.isArray(model.architecture.input_modalities)
    && (model.reasoning === undefined || model.reasoning === null || Array.isArray(model.reasoning.supported_efforts));
  const bundled = bundledIds === null ? null : new Set(bundledIds);
  if (payload.data.some((model) => (bundled === null || bundled.has(model.id)) && !complete(model))) {
    throw new Error("Public Vultr Inference metadata is incomplete; review its schema before comparing the snapshot");
  }
  return payload;
}

/** Formats a number literal with thousands separators, matching the bundled style. */
function numericLiteral(value) {
  const text = String(value);
  return text.length >= 6 ? text.replace(/\B(?=(\d{3})+(?!\d))/g, "_") : text;
}

/** Loads a compiled module, recompiling first when any source is newer than out/. */
function requireBundled(relative) {
  const resolved = path.join(root, relative);
  if (!existsSync(resolved) || srcNewerThan(resolved)) {
    const compiled = spawnSync("npm", ["run", "compile"], { cwd: root, encoding: "utf8" });
    if (compiled.status) {
      console.error(compiled.stderr);
      process.exit(compiled.status ?? 1);
    }
  }
  return require(resolved);
}

/** True when any TypeScript source is newer than the compiled target. */
function srcNewerThan(target) {
  const compiled = statSync(target).mtimeMs;
  const stack = [path.join(root, "src")];
  while (stack.length) {
    const dir = stack.pop();
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) stack.push(full);
      else if (/\.(?:ts|mts)$/.test(entry.name) && statSync(full).mtimeMs > compiled) return true;
    }
  }
  return false;
}

/** Serializes one FALLBACK_MODEL_METADATA row; default flags are trimmed. */
function metadataRow(model) {
  // The tool flag is positional, so it always carries the image flag with it.
  const flags = model.toolCalling === false
    ? `, ${model.imageInput ? "true" : "false"}, false`
    : model.imageInput ? ", true" : "";
  return `  model(${JSON.stringify(model.id)}, ${numericLiteral(model.contextLength)}, ${numericLiteral(model.maxOutputTokens)}${flags}),`;
}

/**
 * Serializes one FALLBACK_REASONING_EFFORTS entry, or undefined when the model
 * has no effort list. The live list is passed through the probe-verified
 * corrections (models/efforts.ts) so the bundled fallback keeps `none` and drops
 * the `minimal` raon-1-mini rejects; applying them here keeps resync from
 * silently undoing a verified correction.
 */
function effortsEntry(model, verifiedEfforts) {
  const efforts = verifiedEfforts(model.id, model.reasoningEfforts);
  if (!efforts?.length) return undefined;
  const defaultEffort = model.defaultReasoningEffort && efforts.includes(model.defaultReasoningEffort)
    ? model.defaultReasoningEffort
    : efforts.at(-1);
  return `  ${JSON.stringify(model.id)}: { efforts: [${efforts.map((effort) => JSON.stringify(effort)).join(", ")}], defaultEffort: ${JSON.stringify(defaultEffort)} },`;
}

/** Serializes one OFFICIAL_MODEL_COSTS row, or undefined when the model is unpriced. */
function costEntry(model) {
  if (!model.cost) return undefined;
  const cache = model.cost.cacheRead === undefined ? "" : `, cacheRead: ${model.cost.cacheRead}`;
  return `  ${JSON.stringify(model.id)}: { input: ${model.cost.input}${cache}, output: ${model.cost.output} },`;
}

/** Replaces a delimited source region between a start and end marker. */
function editRegion(source, startMarker, endMarker, next) {
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker, start);
  if (start < 0 || end < 0) throw new Error("Bundled metadata region not found; review the source layout");
  const interiorStart = start + startMarker.length;
  return source.slice(0, interiorStart) + next + source.slice(end);
}

/** Rewrites bundled fallback regions from live metadata; only listed bundled IDs change. */
export function applyCatalog(sourceCatalog, bundledIds, live, verifiedEfforts = (id, efforts) => efforts) {
  const listed = new Set(bundledIds);
  const models = live.filter((model) => listed.has(model.id));
  const efforts = models.map((model) => effortsEntry(model, verifiedEfforts)).filter((entry) => entry !== undefined).join("\n");
  const metadata = models.map(metadataRow).join("\n");
  const costs = models.map(costEntry).filter((entry) => entry !== undefined).join("\n");
  return editRegion(
    editRegion(
      editRegion(sourceCatalog,
        "const FALLBACK_REASONING_EFFORTS: Readonly<Record<string, {\n  readonly efforts: readonly ReasoningEffort[];\n  readonly defaultEffort: ReasoningEffort;\n}>> = {",
        "\n};",
        `\n${efforts}`),
      "export const FALLBACK_MODEL_METADATA: readonly VultrModelMetadata[] = [",
      "\n];",
      `\n${metadata}`),
    "const OFFICIAL_MODEL_COSTS: Readonly<Record<string, ModelCost>> = {",
    "\n};",
    `\n${costs}`);
}

const CHANGESET_SUMMARY = "Resync bundled model metadata with the live Vultr Inference catalog (contexts, output limits, image input, reasoning efforts, and USD pricing).";

function writeChangeset(date) {
  writeFileSync(path.join(root, ".changeset", `resync-model-metadata-${date}.md`),
    `---\n"vultr-copilot-chat": patch\n---\n\n${CHANGESET_SUMMARY}\n`);
}

/** Applies live metadata to the bundled region and writes the companion changeset. */
export function applyToSourceTree(live, date) {
  const catalogPath = path.join(root, "src/models/catalog.ts");
  const { FALLBACK_MODELS } = requireBundled("out/models/catalog.js");
  const { applyVerifiedEfforts } = requireBundled("out/models/efforts.js");
  const nextCatalog = applyCatalog(readFileSync(catalogPath, "utf8"), FALLBACK_MODELS, live, applyVerifiedEfforts);
  writeFileSync(catalogPath, nextCatalog);
  writeChangeset(date);
  return { catalog: nextCatalog };
}

export async function main(args = process.argv.slice(2)) {
  let reportFile;
  let check = false;
  let apply = false;
  for (let index = 0; index < args.length; index++) {
    if (args[index] === "--check") check = true;
    else if (args[index] === "--apply" || args[index] === "--ci") apply = true;
    else if (args[index] === "--report-file" && args[index + 1] && !args[index + 1].startsWith("--")) reportFile = args[++index];
    else throw new Error("Usage: npm run refresh-models -- [--check] [--apply] [--report-file path]");
  }
  const date = new Date().toISOString().slice(0, 10);
  const { FALLBACK_MODEL_METADATA, FALLBACK_MODELS, modelCatalogFromApi } = requireBundled("out/models/catalog.js");
  const { VULTR_ENDPOINTS } = requireBundled("out/transport/protocol.js");
  const live = modelCatalogFromApi(await fetchCatalog(undefined, FALLBACK_MODELS));
  const comparison = compareCatalogs(FALLBACK_MODEL_METADATA, live);
  let report = formatReport(comparison, VULTR_ENDPOINTS.models, date);
  if (apply && comparison.changes.length) {
    applyToSourceTree(live, date);
    report += "Applied bundled metadata changes for the drifted fields above; new and absent IDs still require maintainer review.\n";
  } else if (apply) {
    report += "No bundled metadata changes to apply.\n";
  }
  if (reportFile) writeFileSync(reportFile, report);
  process.stdout.write(report);
  if (check && (comparison.changes.length || comparison.added.length || comparison.absent.length)) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  await main().catch((error) => {
    console.error(error instanceof Error ? error.message : "Model comparison failed");
    process.exitCode = 1;
  });
}
