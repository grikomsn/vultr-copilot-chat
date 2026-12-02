import * as vscode from "vscode";
import type { VultrProvider } from "../provider";
import { messageOf } from "../kit/errors";
import { API_BASE } from "../transport/protocol";
import { formatUsageRows } from "../usage/domain";

const CONSOLE = "https://console.vultr.com/inference";

export function registerCommands(
  provider: VultrProvider,
  output: vscode.OutputChannel,
  _status: vscode.StatusBarItem,
): vscode.Disposable[] {
  const command = (name: string, run: () => Promise<unknown>): vscode.Disposable =>
    vscode.commands.registerCommand(`vultrCopilot.${name}`, async () => {
      try { await run(); } catch (error) { void vscode.window.showErrorMessage(messageOf(error)); }
    });
  return [
    command("manage", async () => {
      await vscode.commands.executeCommand("workbench.action.chat.manageLanguageModels");
    }),
    command("refreshModels", async () => {
      const models = await provider.refreshModels();
      void vscode.window.showInformationMessage(`Vultr Inference: refreshed ${models.length} models.`);
    }),
    command("testConnection", async () => {
      const result = await vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title: "Testing Vultr Inference" },
        () => provider.testConnection());
      void vscode.window.showInformationMessage(`Vultr Inference connection verified using ${result.model}.`);
    }),
    command("openApiKeys", async () => vscode.env.openExternal(vscode.Uri.parse(`${CONSOLE}/`))),
    command("openUsage", async () => vscode.env.openExternal(vscode.Uri.parse(`${CONSOLE}/usage`))),
    command("showUsage", async () => {
      try {
        await provider.refreshUsage();
      } catch (error) {
        output.appendLine(`[usage] refresh failed: ${messageOf(error)}`);
      }
      const rows = formatUsageRows(provider.getSelectedUsageSnapshot());
      const items = [...rows.map((row) => ({ label: row.label, description: row.description, detail: row.detail, action: "" })),
        { label: "Open Vultr console usage", description: "Authoritative billing and monthly totals", detail: undefined, action: "dashboard" },
        { label: "Reset local usage", description: "Resets this entry's device-local counters", detail: undefined, action: "reset" }];
      const selected = await vscode.window.showQuickPick(items, { title: "Vultr Inference usage", matchOnDescription: true });
      if (selected?.action === "dashboard") await vscode.env.openExternal(vscode.Uri.parse(`${CONSOLE}/usage`));
      if (selected?.action === "reset") provider.clearUsage();
    }),
    command("diagnostics", async () => {
      output.appendLine(`[diagnostics] endpoint=${API_BASE} configured=${Boolean(provider.getFeatureApiKey())}`);
      output.show(true);
    }),
  ];
}
