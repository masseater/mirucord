import { commandService, publicAccess } from "@r_masseater/plover";
import { dashboardSchemas } from "@repo/dashboard-util-contract";
import { Schema } from "effect";

import { ActionFailed } from "./action-failed.ts";
import { ReadDashboard } from "./read-dashboard.ts";

/** @hime5 site.dashboard-api.disconnect-app.timeout */
const TIMEOUT = "30 seconds";

/** @stability experimental */
export class DisconnectApp extends commandService<DisconnectApp>()({
  access: publicAccess(),
  impact: "reversible",
  args: { clientId: Schema.String },
  success: dashboardSchemas().DisconnectResult,
  error: ActionFailed,
  limits: { timeout: TIMEOUT },
  invalidates: () => [ReadDashboard],
}) {}
