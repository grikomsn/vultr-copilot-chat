import * as vscode from "vscode";
import { registerInlineCompletions } from "./autocomplete";
import { registerCommands } from "./commands/commands";
import { VultrProvider } from "./provider";
import { extensionUserAgent } from "./transport/protocol";
import type { VultrUsageSnapshot } from "./usage/domain";
import { renderUsageStatus } from "./usage/presentation";

/** GlobalState key holding the persisted usage snapshot. */
const USAGE_STATE_KEY = "vultrCopilot.entryUsage.v1";

export function activate(context: vscode.ExtensionContext): void {
  const output = vscode.window.createOutputChannel("Vultr Inference");
  // Restore only entry-scoped inference activity; account usage stays in memory.
  const initialUsage = context.globalState.get<Record<string, VultrUsageSnapshot>>(USAGE_STATE_KEY) ?? {};
  const provider = new VultrProvider(
    output,
    extensionUserAgent(context.extension.packageJSON.version, vscode.version),
    context.globalState,
    initialUsage,
  );
  const usageStatus = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 90);
  usageStatus.name = "Vultr Inference API activity";
  usageStatus.command = "vultrCopilot.showUsage";
  renderUsageStatus(usageStatus, provider.getSelectedUsageSnapshot());
  updateUsageStatusVisibility(usageStatus);

  context.subscriptions.push(
    output,
    usageStatus,
    provider.onDidChangeUsage((usage) => {
      renderUsageStatus(usageStatus, usage);
      updateUsageStatusVisibility(usageStatus);
    }),
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (
        event.affectsConfiguration("vultrCopilot.reasoningEffort") ||
        event.affectsConfiguration("vultrCopilot.catalogCacheMinutes")
      ) {
        provider.fireDidChange();
      }
      if (event.affectsConfiguration("vultrCopilot.showUsageStatusBar")) {
        updateUsageStatusVisibility(usageStatus);
      }
    }),
    vscode.lm.registerLanguageModelChatProvider("vultr", provider),
    ...registerCommands(provider, output, usageStatus),
    registerInlineCompletions(context, {
      resolveApiKey: () => provider.getFeatureApiKey(),
      resolveReasoningEfforts: (modelId) => provider.reasoningEffortsFor(modelId),
      output,
      version: context.extension.packageJSON.version as string,
      vscodeVersion: vscode.version,
    }),
  );

  output.appendLine(
    `[activate] Vultr Inference for Copilot Chat ${context.extension.packageJSON.version} on VS Code ${vscode.version}`,
  );
}

/** Shows or hides the usage status bar based on the `showUsageStatusBar` setting. */
function updateUsageStatusVisibility(item: vscode.StatusBarItem): void {
  if (vscode.workspace.getConfiguration("vultrCopilot").get("showUsageStatusBar", true)) item.show();
  else item.hide();
}
