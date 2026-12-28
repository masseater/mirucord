import { commandService, confirmationSchema, publicAccess } from "@r_masseater/plover";
import { dashboardSchemas } from "@repo/dashboard-util-contract";
import { Schema } from "effect";

import { ActionFailed } from "./action-failed.ts";
import { ReadDashboard } from "./read-dashboard.ts";
import { ReadGuildPage } from "./read-guild-page.ts";

/** @hime5 site.dashboard-api.erase-messages.timeout */
const TIMEOUT = "30 seconds";

/** @stability experimental */
export class EraseMessages extends commandService<EraseMessages>()({
  access: publicAccess(),
  impact: "destructive",
  args: { guildId: Schema.String, confirmation: confirmationSchema() },
  success: dashboardSchemas().EraseResult,
  error: ActionFailed,
  limits: { timeout: TIMEOUT },
  invalidates: () => [ReadDashboard, ReadGuildPage],
}) {}
