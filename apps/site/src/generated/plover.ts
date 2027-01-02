/// <reference path="../../node_modules/.plover/site-config.d.ts" />

import type { DisconnectApp as service0 } from "#/dashboard-api/disconnect-app.ts";
import type { EraseMessages as service1 } from "#/dashboard-api/erase-messages.ts";
import type {
  SaveConsentLive as server0,
  RevokeConsentLive as server1,
  PurgeChannelLive as server2,
  EraseMessagesLive as server3,
  DisconnectAppLive as server4,
} from "#/dashboard-api/guild-commands.server.ts";
import type { DiscardLinkedAccounts as service2 } from "#/dashboard-api/linked-accounts/discard-linked-accounts.ts";
import type { ReadLinkedAccounts as service3 } from "#/dashboard-api/linked-accounts/index.ts";
import type {
  PublishLinkedAccountsLive as server5,
  DiscardLinkedAccountsLive as server6,
  WithdrawLinkedAccountsLive as server7,
} from "#/dashboard-api/linked-accounts/linked-account-commands.server.ts";
import type { PublishLinkedAccounts as service4 } from "#/dashboard-api/linked-accounts/publish-linked-accounts.ts";
import type { WithdrawLinkedAccounts as service5 } from "#/dashboard-api/linked-accounts/withdraw-linked-accounts.ts";
import type { PurgeChannel as service6 } from "#/dashboard-api/purge-channel.ts";
import type {
  ReadDashboardLive as server8,
  ReadGuildPageLive as server9,
  ReadForumPostsLive as server10,
  ReadLinkedAccountsLive as server11,
  ReadInviteLive as server12,
} from "#/dashboard-api/queries.server.ts";
import type { ReadDashboard as service7 } from "#/dashboard-api/read-dashboard.ts";
import type { ReadForumPosts as service8 } from "#/dashboard-api/read-forum-posts.ts";
import type { ReadGuildPage as service9 } from "#/dashboard-api/read-guild-page.ts";
import type { ReadInvite as service10 } from "#/dashboard-api/read-invite.ts";
import type { RevokeConsent as service11 } from "#/dashboard-api/revoke-consent.ts";
import type { SaveConsent as service12 } from "#/dashboard-api/save-consent.ts";
import type { SiteRoute as routes } from "#/routes.ts";

import type { app } from "#/app.ts";

import type { server } from "@r_masseater/plover/worker";

/** @stability experimental */
export type { Register } from "@r_masseater/plover/register";

declare module "@r_masseater/plover/register" {
  interface Register {
    readonly remote:
      | typeof service0
      | typeof service1
      | typeof service2
      | typeof service3
      | typeof service4
      | typeof service5
      | typeof service6
      | typeof service7
      | typeof service8
      | typeof service9
      | typeof service10
      | typeof service11
      | typeof service12;
    readonly server:
      | typeof server0
      | typeof server1
      | typeof server2
      | typeof server3
      | typeof server4
      | typeof server5
      | typeof server6
      | typeof server7
      | typeof server8
      | typeof server9
      | typeof server10
      | typeof server11
      | typeof server12;
    readonly routes: typeof routes;
  }
}

/** @stability experimental */
export type App = typeof app;

type ServerOptions = Parameters<typeof server>[0];

/** @internal */
export type NeedsServerEntry<
  Needed extends true = Readonly<Record<never, never>> extends ServerOptions ? true : false,
> = Needed;
