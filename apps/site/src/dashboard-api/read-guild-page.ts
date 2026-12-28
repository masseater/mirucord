import { publicAccess, queryService } from "@r_masseater/plover";
import { dashboardSchemas } from "@repo/dashboard-util-contract";
import { Schema } from "effect";

import { DASHBOARD } from "./keys.ts";

/** @stability experimental */
export class ReadGuildPage extends queryService<ReadGuildPage>()({
  access: publicAccess(),
  args: { guildId: Schema.String },
  success: dashboardSchemas().GuildPage,
  staleTime: 0,
  reactivityKeys: () => [DASHBOARD],
}) {}
