import { queryOptions } from "@tanstack/react-query";
import type { DataTag, UnusedSkipTokenOptions } from "@tanstack/react-query";
import { createServerFn } from "@tanstack/react-start";
import { Array, Duration, Option, pipe, Schema } from "effect";

import type { GuildIngest } from "#/guild-ingest";
import { runTraced } from "#/observability/index.server";

import { disconnectFor, eraseMessagesFor, loadDashboard } from "./dashboard.server.ts";
import type { Dashboard, DisconnectResult, EraseResult } from "./dashboard.server.ts";
import {
  consentTo,
  loadForumPosts,
  loadGuildPage,
  purgeFor,
  revokeFor,
} from "./guild-actions.server.ts";
import type { ChannelTarget, ConsentInput, GuildPage } from "./guild-actions.server.ts";
import type { ConsentResult, ForumPostsResult, PurgeResult, RevokeResult } from "./index.server.ts";
import type { SignedOut } from "./signed-in-account.server.ts";

/** @hime5 web.shared.dashboard.dashboard.guild-page-key */
export type GuildPageKey = readonly ["dashboard", string];

/** @hime5 web.shared.dashboard.dashboard.forum-posts-key */
export type ForumPostsKey = readonly ["dashboard", string, "forum", string];

/** @hime5 web.shared.dashboard.dashboard.busy-poll-seconds */
const BUSY_POLL_SECONDS = 5;
/** @hime5 web.shared.dashboard.dashboard.busy-poll */
const BUSY_POLL = Duration.seconds(BUSY_POLL_SECONDS);
const BUSY: ReadonlySet<GuildIngest> = new Set(["withdrawing", "waiting", "backfilling"]);

const pollWhileBusy = (dashboard: Option.Option<Dashboard>): number | false =>
  dashboard.pipe(
    Option.filter(
      (loaded) =>
        loaded.status === "ready" &&
        pipe(
          loaded.guilds,
          Array.some(({ ingest }) => BUSY.has(ingest)),
        ),
    ),
    Option.match({ onNone: () => false, onSome: () => Duration.toMillis(BUSY_POLL) }),
  );

/** @hime5 web.shared.dashboard.dashboard.guild-input */
const GuildInput = Schema.Struct({ guildId: Schema.String });

/** @hime5 web.shared.dashboard.dashboard.app-input */
const AppInput = Schema.Struct({ clientId: Schema.String });

/** @hime5 web.shared.dashboard.dashboard.channel-input */
const ChannelInput = Schema.Struct({ guildId: Schema.String, channelId: Schema.String });

/** @hime5 web.shared.dashboard.dashboard.consent-input-schema */
const ConsentInputSchema = Schema.Struct({
  guildId: Schema.String,
  noticeChannelId: Schema.String,
});

const getDashboard = createServerFn({ method: "GET" }).handler(() => runTraced(loadDashboard));

const getGuildPage = createServerFn({ method: "GET" })
  .validator(Schema.toStandardSchemaV1(GuildInput))
  .handler(({ data }) => runTraced(loadGuildPage(data.guildId)));

const getForumPosts = createServerFn({ method: "GET" })
  .validator(Schema.toStandardSchemaV1(ChannelInput))
  .handler(({ data }) => runTraced(loadForumPosts(data)));

const postConsent = createServerFn({ method: "POST" })
  .validator(Schema.toStandardSchemaV1(ConsentInputSchema))
  .handler(({ data }) => runTraced(consentTo(data)));

const postRevoke = createServerFn({ method: "POST" })
  .validator(Schema.toStandardSchemaV1(GuildInput))
  .handler(({ data }) => runTraced(revokeFor(data.guildId)));

const postPurge = createServerFn({ method: "POST" })
  .validator(Schema.toStandardSchemaV1(ChannelInput))
  .handler(({ data }) => runTraced(purgeFor(data)));

/** @hime5 web.shared.dashboard.dashboard.dashboard-query */
export const dashboardQuery = queryOptions({
  queryKey: ["dashboard"],
  queryFn: () => getDashboard(),
  refetchInterval: ({ state }) => pollWhileBusy(Option.fromUndefinedOr(state.data)),
});

export const guildPageQuery = (
  guildId: string,
): UnusedSkipTokenOptions<GuildPage, Error, GuildPage, GuildPageKey> &
  Readonly<{ queryKey: DataTag<GuildPageKey, GuildPage, Error> }> =>
  queryOptions({
    queryKey: ["dashboard", guildId] as const,
    queryFn: () => getGuildPage({ data: { guildId } }),
  });

/** @hime5 web.shared.dashboard.dashboard.forum-posts-outcome */
export type ForumPostsOutcome = ForumPostsResult | SignedOut;

export const forumPostsQuery = ({
  guildId,
  channelId,
}: ChannelTarget): UnusedSkipTokenOptions<
  ForumPostsOutcome,
  Error,
  ForumPostsOutcome,
  ForumPostsKey
> &
  Readonly<{ queryKey: DataTag<ForumPostsKey, ForumPostsOutcome, Error> }> =>
  queryOptions({
    queryKey: ["dashboard", guildId, "forum", channelId] as const,
    queryFn: () => getForumPosts({ data: { guildId, channelId } }),
  });

export const saveConsent = (input: ConsentInput): Promise<ConsentResult | SignedOut> =>
  postConsent({ data: input });

export const withdrawConsent = (guildId: string): Promise<RevokeResult | SignedOut> =>
  postRevoke({ data: { guildId } });

const postDisconnect = createServerFn({ method: "POST" })
  .validator(Schema.toStandardSchemaV1(AppInput))
  .handler(({ data }) => runTraced(disconnectFor(data.clientId)));

export const disconnectConnectedApp = (clientId: string): Promise<DisconnectResult> =>
  postDisconnect({ data: { clientId } });

const postEraseMessages = createServerFn({ method: "POST" })
  .validator(Schema.toStandardSchemaV1(GuildInput))
  .handler(({ data }) => runTraced(eraseMessagesFor(data.guildId)));

export const eraseMyMessages = (guildId: string): Promise<EraseResult | SignedOut> =>
  postEraseMessages({ data: { guildId } });

export const purgeStoredChannel = (
  input: typeof ChannelInput.Type,
): Promise<PurgeResult | SignedOut> => postPurge({ data: input });
