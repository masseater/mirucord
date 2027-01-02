import { commandService, lineSchema, publicAccess } from "@r_masseater/plover";
import { dashboardSchemas } from "@repo/dashboard-util-contract";
import { Schema } from "effect";

import { ActionFailed } from "#/dashboard-api/action-failed.ts";
import { messages } from "#/dashboard-api/messages.ts";

import { ReadLinkedAccounts } from "./read-linked-accounts.ts";

/** @hime5 site.dashboard-api.publish-linked-accounts.timeout */
const TIMEOUT = "30 seconds";

/** @hime5 site.dashboard-api.publish-linked-accounts.longest-key */
const LONGEST_KEY = 512;

/** @hime5 site.dashboard-api.publish-linked-accounts.key-part */
const keyPart = lineSchema({ max: LONGEST_KEY });

/** @stability experimental */
export class PublishLinkedAccounts extends commandService<PublishLinkedAccounts>()({
  access: publicAccess(),
  impact: "reversible",
  args: { selected: Schema.Array(Schema.Struct({ type: keyPart, name: keyPart })) },
  success: dashboardSchemas().PublishResult,
  error: ActionFailed,
  optimistic: false,
  notice: { success: "none", failure: () => messages.text("saveFailed") },
  limits: { timeout: TIMEOUT },
  invalidates: () => [ReadLinkedAccounts],
}) {}
