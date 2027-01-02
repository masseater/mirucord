import { tellDashboard } from "#/dashboard-api/ask-dashboard.server.ts";

import { DiscardLinkedAccounts } from "./discard-linked-accounts.ts";
import { PublishLinkedAccounts } from "./publish-linked-accounts.ts";
import { WithdrawLinkedAccounts } from "./withdraw-linked-accounts.ts";

/**
 * @hime5 site.dashboard-api.server.publish-linked-accounts-live
 * @stability experimental
 */
export const PublishLinkedAccountsLive = PublishLinkedAccounts.toLayer(({ selected }) =>
  tellDashboard((dashboard, caller) => dashboard.publishLinkedAccounts(caller, selected)),
);

/**
 * @hime5 site.dashboard-api.server.discard-linked-accounts-live
 * @stability experimental
 */
export const DiscardLinkedAccountsLive = DiscardLinkedAccounts.toLayer(() =>
  tellDashboard((dashboard, caller) => dashboard.discardLinkedAccounts(caller)),
);

/**
 * @hime5 site.dashboard-api.server.withdraw-linked-accounts-live
 * @stability experimental
 */
export const WithdrawLinkedAccountsLive = WithdrawLinkedAccounts.toLayer(() =>
  tellDashboard((dashboard, caller) => dashboard.withdrawLinkedAccounts(caller)),
);
