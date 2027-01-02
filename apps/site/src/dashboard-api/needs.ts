import type { Router, View } from "effect/ui";

import type { DisconnectApp } from "./disconnect-app.ts";
import type { EraseMessages } from "./erase-messages.ts";
import type { LinkedAccountNeeds } from "./linked-accounts/index.ts";
import type { PurgeChannel } from "./purge-channel.ts";
import type { ReadForumPosts } from "./read-forum-posts.ts";
import type { RevokeConsent } from "./revoke-consent.ts";
import type { SaveConsent } from "./save-consent.ts";

/** @hime5 site.dashboard-api.needs.needs */
type Needs =
  | DisconnectApp
  | EraseMessages
  | LinkedAccountNeeds
  | PurgeChannel
  | ReadForumPosts
  | RevokeConsent
  | Router.Push
  | Router.Replace
  | SaveConsent;

/** @stability experimental */
export type Drawn<Msg> = View.Content<Msg, Needs>;
