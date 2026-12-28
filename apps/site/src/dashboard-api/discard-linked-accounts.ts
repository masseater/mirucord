import { commandService, publicAccess } from "@r_masseater/plover";
import { dashboardSchemas } from "@repo/dashboard-util-contract";

import { ActionFailed } from "./action-failed.ts";
import { ReadLinkedAccounts } from "./read-linked-accounts.ts";

/** @hime5 site.dashboard-api.discard-linked-accounts.timeout */
const TIMEOUT = "30 seconds";

/** @stability experimental */
export class DiscardLinkedAccounts extends commandService<DiscardLinkedAccounts>()({
  access: publicAccess(),
  impact: "reversible",
  args: {},
  success: dashboardSchemas().DoneResult,
  error: ActionFailed,
  limits: { timeout: TIMEOUT },
  invalidates: () => [ReadLinkedAccounts],
}) {}
