import { commandService, confirmationSchema, publicAccess } from "@r_masseater/plover";
import { dashboardSchemas } from "@repo/dashboard-util-contract";
import { Schema } from "effect";

import { ActionFailed } from "./action-failed.ts";
import { ReadDashboard } from "./read-dashboard.ts";
import { ReadForumPosts } from "./read-forum-posts.ts";
import { ReadGuildPage } from "./read-guild-page.ts";

/** @hime5 site.dashboard-api.purge-channel.timeout */
const TIMEOUT = "30 seconds";

/** @stability experimental */
export class PurgeChannel extends commandService<PurgeChannel>()({
  access: publicAccess(),
  impact: "destructive",
  args: { guildId: Schema.String, channelId: Schema.String, confirmation: confirmationSchema() },
  success: dashboardSchemas().PurgeResult,
  error: ActionFailed,
  limits: { timeout: TIMEOUT },
  invalidates: () => [ReadDashboard, ReadForumPosts, ReadGuildPage],
}) {}
