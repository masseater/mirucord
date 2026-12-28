import { commandService, publicAccess } from "@r_masseater/plover";
import { dashboardSchemas } from "@repo/dashboard-util-contract";
import { Schema } from "effect";

import { ActionFailed } from "./action-failed.ts";
import { ReadDashboard } from "./read-dashboard.ts";
import { ReadForumPosts } from "./read-forum-posts.ts";
import { ReadGuildPage } from "./read-guild-page.ts";

/** @hime5 site.dashboard-api.save-consent.timeout */
const TIMEOUT = "30 seconds";

/** @stability experimental */
export class SaveConsent extends commandService<SaveConsent>()({
  access: publicAccess(),
  impact: "reversible",
  args: { guildId: Schema.String, noticeChannelId: Schema.String },
  success: dashboardSchemas().ConsentResult,
  error: ActionFailed,
  limits: { timeout: TIMEOUT },
  invalidates: () => [ReadDashboard, ReadForumPosts, ReadGuildPage],
}) {}
