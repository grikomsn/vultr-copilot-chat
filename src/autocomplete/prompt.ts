/**
 * Prompt construction for the Vultr chat-completions completion engine.
 *
 * Vultr Inference exposes no fill-in-the-middle endpoint, so FIM is emitted as
 * inline delimiter text over the standard `/v1/chat/completions` route.
 * Reasoning is turned off: `none` is accepted by every chat route (verified
 * 2026-12-03, see models/efforts.ts) and keeps ghost-text latency low. A model
 * whose list somehow lacks `none` falls back to its lightest listed effort, and
 * a model with no reasoning control omits the field entirely.
 *
 * Pure and unit-tested.
 */

import type { ChatCompletionPrompt } from "../kit/autocomplete/chat-engine";
import { completionReasoningEffort, fimUserContent } from "../kit/autocomplete/postprocess";

export const COMPLETION_SYSTEM_PROMPT = "Return only the missing code at the cursor. No explanations, no markdown.";

export function buildCompletionPrompt(
  prefix: string,
  suffix: string,
  efforts?: readonly string[],
): ChatCompletionPrompt {
  const effort = completionReasoningEffort(efforts, "none");
  return {
    messages: [
      { role: "system", content: COMPLETION_SYSTEM_PROMPT },
      { role: "user", content: fimUserContent(prefix, suffix) },
    ],
    extra: effort ? { reasoning_effort: effort } : {},
  };
}
