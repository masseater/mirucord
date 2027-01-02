import { commandService, lineSchema, publicAccess } from "@r_masseater/plover";
import { dashboardSchemas } from "@repo/dashboard-util-contract";

import { ActionFailed } from "./action-failed.ts";
import { messages } from "./messages.ts";
import { ReadDashboard } from "./read-dashboard.ts";

/** @hime5 site.dashboard-api.disconnect-app.timeout */
const TIMEOUT = "30 seconds";

/** @hime5 site.dashboard-api.disconnect-app.longest-client-id */
const LONGEST_CLIENT_ID = 2048;

/** @stability experimental */
export class DisconnectApp extends commandService<DisconnectApp>()({
  access: publicAccess(),
  impact: "reversible",
  args: { clientId: lineSchema({ max: LONGEST_CLIENT_ID }) },
  success: dashboardSchemas().DisconnectResult,
  error: ActionFailed,
  optimistic: false,
  notice: { success: "none", failure: () => messages.text("disconnectFailed") },
  limits: { timeout: TIMEOUT },
  invalidates: () => [ReadDashboard],
}) {}
