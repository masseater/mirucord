import { commandService, confirmationSchema, publicAccess } from "@r_masseater/plover";
import { dashboardSchemas } from "@repo/dashboard-util-contract";

import { ActionFailed } from "./action-failed.ts";
import { messages } from "./messages.ts";
import { ReadDashboard } from "./read-dashboard.ts";
import { ReadForumPosts } from "./read-forum-posts.ts";
import { ReadGuildPage } from "./read-guild-page.ts";
import { snowflake } from "./snowflake.ts";

/** @hime5 site.dashboard-api.purge-channel.timeout */
const TIMEOUT = "30 seconds";

/** @stability experimental */
export class PurgeChannel extends commandService<PurgeChannel>()({
  access: publicAccess(),
  impact: "destructive",
  args: { guildId: snowflake(), channelId: snowflake(), confirmation: confirmationSchema() },
  success: dashboardSchemas().PurgeResult,
  error: ActionFailed,
  optimistic: false,
  notice: { success: "none", failure: () => messages.text("purgeFailed") },
  limits: { timeout: TIMEOUT },
  invalidates: () => [ReadDashboard, ReadForumPosts, ReadGuildPage],
}) {}
