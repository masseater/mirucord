import type { ConnectedApp } from "#/contract/index.ts";
import type { Drawn } from "#/dashboard-api/index.ts";
import { LinkedAccountPanel } from "#/linked-accounts/index.ts";
import type { Drawing } from "#/ui/index.ts";

import { connectedAppPanels } from "./connected-app-panel.ts";

/** @stability experimental */
export const connectionPanels = (
  html: Drawing<never>,
  apps: readonly ConnectedApp[],
): readonly Drawn<never>[] => [...connectedAppPanels(html, apps), LinkedAccountPanel(html, {})];
