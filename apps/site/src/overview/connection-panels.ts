import type { Html } from "effect/ui/html";

import type { ConnectedApp } from "#/contract/index.ts";
import type { Drawn } from "#/dashboard-api/index.ts";
import { LinkedAccountPanel } from "#/overview/linked-accounts/index.ts";

import { connectedAppPanels } from "./connected-app-panel.ts";

/** @stability experimental */
export const connectionPanels = (
  html: Html.H<never>,
  apps: readonly ConnectedApp[],
): readonly Drawn<never>[] => [...connectedAppPanels(html, apps), LinkedAccountPanel(html, {})];
