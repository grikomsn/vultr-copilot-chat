export function modelFamily(modelId: string): string {
  return modelId.trim().toLowerCase().split(/[-/:]/, 1)[0] || "vultr";
}
