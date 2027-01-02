import type { DiscardLinkedAccounts } from "./discard-linked-accounts.ts";
import type { PublishLinkedAccounts } from "./publish-linked-accounts.ts";
import type { ReadLinkedAccounts } from "./read-linked-accounts.ts";
import type { WithdrawLinkedAccounts } from "./withdraw-linked-accounts.ts";

/**
 * @stability experimental
 * @hime5 site.dashboard-api.linked-account-needs.linked-account-needs
 */
export type LinkedAccountNeeds =
  | DiscardLinkedAccounts
  | PublishLinkedAccounts
  | ReadLinkedAccounts
  | WithdrawLinkedAccounts;
