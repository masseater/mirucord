import { and, eq } from "drizzle-orm";
import { Array, Effect, Order, pipe } from "effect";

import type { ForumPost, ForumPosts } from "#/contract";
import { channel, query } from "#/db/index.server";
import type { Database } from "#/db/index.server";
import type { DiscordRequestError } from "#/discord/index.server";
import { ingestOf } from "#/guild-ingest";
import { loadScope } from "#/guild-ingest/index.server";
import { guildStore } from "#/guild-message/index.server";

import { whenManaged } from "./managed-guild.server.ts";
import type { GuildMembership } from "./managed-guild.server.ts";

/** @hime5 web.shared.dashboard.forum-posts-server.no-messages */
const NO_MESSAGES = 0;

/** @hime5 web.shared.dashboard.forum-posts-server.forum-posts-request */
export type ForumPostsRequest = GuildMembership & Readonly<{ channelId: string }>;

const NewestFirst: Order.Order<ForumPost> = Order.flip(
  Order.mapInput(Order.BigInt, ({ id }: ForumPost) => BigInt(id)),
);

const loadForumPosts = ({
  guildId,
  channelId,
}: Omit<ForumPostsRequest, "userId">): Effect.Effect<readonly ForumPost[], never, Database> =>
  Effect.all(
    {
      scope: loadScope(guildId),
      rows: query((db) =>
        db
          .select({
            id: channel.id,
            name: channel.name,
            newest: channel.newestMessageId,
            backfill: channel.backfill,
            botAccess: channel.botAccess,
          })
          .from(channel)
          .where(and(eq(channel.guildId, guildId), eq(channel.parentId, channelId))),
      ),
    },
    { concurrency: "unbounded" },
  ).pipe(
    Effect.flatMap(({ scope, rows }) => {
      const channelIds = pipe(
        rows,
        Array.map(({ id }) => id),
      );
      return Effect.promise(() => guildStore(guildId).countByChannel(channelIds)).pipe(
        Effect.map((counts) => {
          const messagesOf = new Map(
            pipe(
              counts,
              Array.map((row) => [row.channelId, row.messages]),
            ),
          );
          return pipe(
            rows,
            Array.map((row): ForumPost => ({
              id: row.id,
              name: row.name,
              ingest: ingestOf(scope, row),
              messages: messagesOf.get(row.id) ?? NO_MESSAGES,
            })),
            (posts) => Array.sort(posts, NewestFirst),
          );
        }),
      );
    }),
  );

export const forumPosts = (
  request: ForumPostsRequest,
): Effect.Effect<ForumPosts, DiscordRequestError, Database> =>
  whenManaged({
    membership: request,
    denied: { status: "forbidden" },
    use: () =>
      loadForumPosts(request).pipe(Effect.map((posts): ForumPosts => ({ status: "ready", posts }))),
  });
