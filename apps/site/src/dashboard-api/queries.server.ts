import { askDashboard } from "./ask-dashboard.server.ts";
import { ReadLinkedAccounts } from "./linked-accounts/index.ts";
import { ReadDashboard } from "./read-dashboard.ts";
import { ReadForumPosts } from "./read-forum-posts.ts";
import { ReadGuildPage } from "./read-guild-page.ts";
import { ReadInvite } from "./read-invite.ts";

/**
 * @hime5 site.dashboard-api.server.read-dashboard-live
 * @stability experimental
 */
export const ReadDashboardLive = ReadDashboard.toLayer(() =>
  askDashboard((dashboard, caller) => dashboard.dashboard(caller)),
);

/**
 * @hime5 site.dashboard-api.server.read-guild-page-live
 * @stability experimental
 */
export const ReadGuildPageLive = ReadGuildPage.toLayer(({ guildId }) =>
  askDashboard((dashboard, caller) => dashboard.guildPage(caller, guildId)),
);

/**
 * @hime5 site.dashboard-api.server.read-forum-posts-live
 * @stability experimental
 */
export const ReadForumPostsLive = ReadForumPosts.toLayer((target) =>
  askDashboard((dashboard, caller) => dashboard.forumPosts(caller, target)),
);

/**
 * @hime5 site.dashboard-api.server.read-linked-accounts-live
 * @stability experimental
 */
export const ReadLinkedAccountsLive = ReadLinkedAccounts.toLayer(() =>
  askDashboard((dashboard, caller) => dashboard.linkedAccounts(caller)),
);

/**
 * @hime5 site.dashboard-api.server.read-invite-live
 * @stability experimental
 */
export const ReadInviteLive = ReadInvite.toLayer(() =>
  askDashboard((dashboard, caller) => dashboard.invite(caller)),
);
