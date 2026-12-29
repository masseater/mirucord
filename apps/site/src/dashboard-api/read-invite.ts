import { publicAccess, queryService } from "@r_masseater/plover";
import { dashboardSchemas } from "@repo/dashboard-util-contract";

import { DASHBOARD } from "./keys.ts";

/** @stability experimental */
export class ReadInvite extends queryService<ReadInvite>()({
  access: publicAccess(),
  success: dashboardSchemas().Invite,
  staleTime: 0,
  reactivityKeys: () => [DASHBOARD],
}) {}
