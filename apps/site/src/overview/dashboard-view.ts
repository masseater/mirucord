import { SIGN_IN_LANDING } from "@repo/shared-util-site";

import { SignInPanel } from "#/auth/index.ts";
import type { Dashboard } from "#/contract/index.ts";
import type { Drawn } from "#/dashboard-api/index.ts";
import type { Drawing } from "#/ui/index.ts";

import { AccountPanel } from "./account-panel.ts";
import { connectionPanels } from "./connection-panels.ts";
import { dashboardTip } from "./dashboard-tip.ts";
import { guidancePanel } from "./guidance-panel.ts";
import { managedGuildPanel, readableGuildPanels } from "./guild-panels.ts";

/** @stability experimental */
export const dashboardView = (
  html: Drawing<never>,
  dashboard: Dashboard,
): readonly Drawn<never>[] => {
  if (dashboard.status === "signedOut") {
    return SignInPanel(html, { to: SIGN_IN_LANDING });
  }
  return [
    dashboardTip(html, dashboard),
    guidancePanel(html, dashboard),
    ...readableGuildPanels(html, dashboard.readable),
    ...connectionPanels(html, dashboard.apps),
    AccountPanel(html, dashboard.name),
    managedGuildPanel(html, dashboard.guilds, dashboard.inviteUrl),
  ];
};
