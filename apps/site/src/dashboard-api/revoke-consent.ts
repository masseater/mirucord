import { commandService, confirmationSchema, publicAccess } from "@r_masseater/plover";
import { dashboardSchemas } from "@repo/dashboard-util-contract";

import { ActionFailed } from "./action-failed.ts";
import { messages } from "./messages.ts";
import { ReadDashboard } from "./read-dashboard.ts";
import { ReadForumPosts } from "./read-forum-posts.ts";
import { ReadGuildPage } from "./read-guild-page.ts";
import { snowflake } from "./snowflake.ts";

/** @hime5 site.dashboard-api.revoke-consent.timeout */
const TIMEOUT = "30 seconds";

/** @stability experimental */
export class RevokeConsent extends commandService<RevokeConsent>()({
  access: publicAccess(),
  impact: "destructive",
  args: { guildId: snowflake(), confirmation: confirmationSchema() },
  success: dashboardSchemas().RevokeResult,
  error: ActionFailed,
  optimistic: false,
  notice: { success: "none", failure: () => messages.text("revokeFailed") },
  limits: { timeout: TIMEOUT },
  invalidates: () => [ReadDashboard, ReadForumPosts, ReadGuildPage],
}) {}
