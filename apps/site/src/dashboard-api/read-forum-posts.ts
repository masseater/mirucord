import { publicAccess, queryService } from "@r_masseater/plover";
import { dashboardSchemas } from "@repo/dashboard-util-contract";
import { Schema } from "effect";

import { DASHBOARD } from "./keys.ts";

/** @stability experimental */
export class ReadForumPosts extends queryService<ReadForumPosts>()({
  access: publicAccess(),
  args: { guildId: Schema.String, channelId: Schema.String },
  success: dashboardSchemas().ForumPosts,
  staleTime: 0,
  reactivityKeys: () => [DASHBOARD],
}) {}
