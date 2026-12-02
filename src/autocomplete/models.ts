/**
 * Inline-completion model candidates, ordered fastest-first by cost class and
 * effort reachability rather than a live latency benchmark. Every candidate is
 * a chat route that accepts a light reasoning effort or has no reasoning
 * control, so ghost text stays fast. The **Set Inline Suggestions Model**
 * command renders this list and writes the chosen id to
 * `vultrCopilot.inlineSuggestionsModel`, so changes need no reload. Unknown ids
 * stay reachable through the command's custom entry and the raw setting.
 *
 * Pure and unit-tested.
 */

export interface InlineModelCandidate {
  readonly id: string;
  /** Short badge, e.g. "★ default · free tier". */
  readonly badge: string;
  /** One-line rationale shown under the model id. */
  readonly detail: string;
}

export const INLINE_MODEL_CANDIDATES: readonly InlineModelCandidate[] = [
  {
    id: "deepseek-v4.1-flash-1017:free",
    badge: "★ default · free tier",
    detail: "Zero-cost flash route; reasoning runs at the lightest listed effort.",
  },
  {
    id: "deepseek-v4.1-flash-1017",
    badge: "paid · low cost",
    detail: "Paid flash tier with the same speed profile as the free route.",
  },
  {
    id: "qwen3.8-flash-next:free",
    badge: "free tier",
    detail: "Free compact Qwen route; reasoning runs at the lightest listed effort.",
  },
  {
    id: "glm-5.3-flash",
    badge: "low cost",
    detail: "Cheapest GLM route; lightest effort keeps inline latency down.",
  },
  {
    id: "mimo-v2.6-flash",
    badge: "low cost",
    detail: "Compact MiMo route; lightest effort keeps inline latency down.",
  },
  {
    id: "raon-1-mini",
    badge: "low cost",
    detail: "Small Raon model; no ultra tier, lowest effort is minimal.",
  },
];

export interface InlineModelChoice {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  readonly detail: string;
}

/** Build QuickPick-shaped choices, pinning an unlisted current id to the top. */
export function inlineModelChoices(currentId: string): InlineModelChoice[] {
  const listed = INLINE_MODEL_CANDIDATES.map((candidate) => ({
    id: candidate.id,
    label: candidate.id === currentId ? `$(check) ${candidate.id}` : candidate.id,
    description: candidate.badge,
    detail: candidate.detail,
  }));
  const pinned = !INLINE_MODEL_CANDIDATES.some((candidate) => candidate.id === currentId)
    ? [{
      id: currentId,
      label: `$(check) ${currentId}`,
      description: "current value",
      detail: "Kept from your settings; not in the vetted list.",
    }]
    : [];
  return [...pinned, ...listed];
}
