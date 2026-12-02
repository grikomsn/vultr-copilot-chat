export const API_ORIGIN = "https://api.vultrinference.com";
export const API_BASE = `${API_ORIGIN}/v1`;

/**
 * Fixed endpoints. The model catalog is public and ignores API keys; usage is
 * authenticated and doubles as the key check, because a wrong key still lists
 * models but fails every inference request.
 */
export const VULTR_ENDPOINTS = {
  models: `${API_BASE}/models?format=openrouter&output_modalities=text`,
  chat: `${API_BASE}/chat/completions`,
  usage: `${API_BASE}/usage`,
} as const;

export function extensionUserAgent(version: string, vscodeVersion: string): string {
  return `vultr-copilot-chat/${version} VSCode/${vscodeVersion}`;
}

/** Inference headers: the catalog request deliberately omits the key. */
export function vultrHeaders(apiKey: string, accept: string, userAgent: string): Record<string, string> {
  return {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
    Accept: accept,
    "User-Agent": userAgent,
  };
}

export function vultrPublicHeaders(accept: string, userAgent: string): Record<string, string> {
  return {
    Accept: accept,
    "User-Agent": userAgent,
  };
}
