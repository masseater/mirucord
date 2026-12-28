import { publicAccess, queryService } from "@r_masseater/plover";
import { dashboardSchemas } from "@repo/dashboard-util-contract";

import { LINKED_ACCOUNTS } from "./keys.ts";

/** @stability experimental */
export class ReadLinkedAccounts extends queryService<ReadLinkedAccounts>()({
  access: publicAccess(),

  success: dashboardSchemas().LinkedAccounts,
  staleTime: 0,
  reactivityKeys: () => [LINKED_ACCOUNTS],
}) {}
