import { commandService, confirmationSchema, publicAccess } from "@r_masseater/plover";
import { dashboardSchemas } from "@repo/dashboard-util-contract";

import { ActionFailed } from "./action-failed.ts";
import { messages } from "./messages.ts";
import { ReadDashboard } from "./read-dashboard.ts";
import { ReadGuildPage } from "./read-guild-page.ts";
import { snowflake } from "./snowflake.ts";

/** @hime5 site.dashboard-api.erase-messages.timeout */
const TIMEOUT = "30 seconds";

/** @stability experimental */
export class EraseMessages extends commandService<EraseMessages>()({
  access: publicAccess(),
  impact: "destructive",
  args: { guildId: snowflake(), confirmation: confirmationSchema() },
  success: dashboardSchemas().EraseResult,
  error: ActionFailed,
  optimistic: false,
  notice: { success: "none", failure: () => messages.text("eraseFailed") },
  limits: { timeout: TIMEOUT },
  invalidates: () => [ReadDashboard, ReadGuildPage],
}) {}
