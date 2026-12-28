import { commandService, publicAccess } from "@r_masseater/plover";
import { dashboardSchemas } from "@repo/dashboard-util-contract";
import { Schema } from "effect";

import { ActionFailed } from "./action-failed.ts";
import { ReadLinkedAccounts } from "./read-linked-accounts.ts";

/** @hime5 site.dashboard-api.publish-linked-accounts.timeout */
const TIMEOUT = "30 seconds";

/** @stability experimental */
export class PublishLinkedAccounts extends commandService<PublishLinkedAccounts>()({
  access: publicAccess(),
  impact: "reversible",
  args: { selected: Schema.Array(dashboardSchemas().ConnectionKey) },
  success: dashboardSchemas().PublishResult,
  error: ActionFailed,
  limits: { timeout: TIMEOUT },
  invalidates: () => [ReadLinkedAccounts],
}) {}
