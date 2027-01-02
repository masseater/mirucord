import { commandService, publicAccess } from "@r_masseater/plover";
import { dashboardSchemas } from "@repo/dashboard-util-contract";

import { ActionFailed } from "#/dashboard-api/action-failed.ts";
import { messages } from "#/dashboard-api/messages.ts";

import { ReadLinkedAccounts } from "./read-linked-accounts.ts";

/** @hime5 site.dashboard-api.withdraw-linked-accounts.timeout */
const TIMEOUT = "30 seconds";

/** @stability experimental */
export class WithdrawLinkedAccounts extends commandService<WithdrawLinkedAccounts>()({
  access: publicAccess(),
  impact: "reversible",
  args: {},
  success: dashboardSchemas().DoneResult,
  error: ActionFailed,
  optimistic: false,
  notice: { success: "none", failure: () => messages.text("withdrawFailed") },
  limits: { timeout: TIMEOUT },
  invalidates: () => [ReadLinkedAccounts],
}) {}
