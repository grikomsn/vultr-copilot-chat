/** Status bar rendering for Vultr Inference usage. */

import * as vscode from "vscode";
import { formatUsageStatusBar, formatUsageTooltip, type VultrUsageSnapshot } from "./domain";

export function renderUsageStatus(item: vscode.StatusBarItem, snapshot: VultrUsageSnapshot): void {
  item.text = formatUsageStatusBar(snapshot);
  item.tooltip = formatUsageTooltip(snapshot);
}
