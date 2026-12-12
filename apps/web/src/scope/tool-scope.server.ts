import type { CallToolResult } from "@modelcontextprotocol/server";
import { Array, Effect, Option, pipe } from "effect";

import type { Database } from "#/db/index.server";
import { CATEGORY_TYPES, FORUM_TYPES } from "#/discord";
import { errorResult } from "#/mcp";
import { runTraced } from "#/observability/index.server";

import { READY, ingestStatus } from "./ingest-status.ts";
import type { IngestStatus } from "./ingest-status.ts";
import { resolveScope } from "./scope.server.ts";
import type { GuildScope, StoredChannel } from "./scope.server.ts";

/** @hime5 web.shared.scope.api.tool-scope-server.server-not-found */
const SERVER_NOT_FOUND = "Server not found";
/** @hime5 web.shared.scope.api.tool-scope-server.discord-unavailable */
export const DISCORD_UNAVAILABLE = "Discord did not answer; try again later";
/** @hime5 web.shared.scope.api.tool-scope-server.channel-not-found */
const CHANNEL_NOT_FOUND = "Channel not found";

/** @hime5 web.shared.scope.api.tool-scope-server.tool-request */
type ToolRequest = Readonly<{ guildId: string; discordUserId: string }>;
/** @hime5 web.shared.scope.api.tool-scope-server.within-scope */
type WithinScope = (scope: GuildScope) => Effect.Effect<CallToolResult, never, Database>;

const scoped = (
  request: ToolRequest,
  withinScope: WithinScope,
): Effect.Effect<CallToolResult, never, Database> =>
  resolveScope(request).pipe(
    Effect.flatMap(
      Option.match({
        onNone: () => Effect.succeed(errorResult(SERVER_NOT_FOUND)),
        onSome: withinScope,
      }),
    ),
    Effect.orElseSucceed(() => errorResult(DISCORD_UNAVAILABLE)),
  );

export const withScope =
  (request: Readonly<{ guildId: string; discordUserId: string }>) =>
  (withinScope: WithinScope): Promise<CallToolResult> =>
    runTraced(scoped(request, withinScope));

export const readableChannels = (scope: GuildScope): readonly StoredChannel[] =>
  pipe(
    scope.guild.channels,
    Array.filter(({ id, type }) => scope.visible.includes(id) && !CATEGORY_TYPES.has(type)),
  );

export const withChannel =
  ({ scope, channelId }: Readonly<{ scope: GuildScope; channelId: Option.Option<string> }>) =>
  (
    withinChannels: (
      channelIds: readonly string[],
    ) => Effect.Effect<CallToolResult, never, Database>,
  ): Effect.Effect<CallToolResult, never, Database> =>
    Option.match(channelId, {
      onNone: () =>
        withinChannels(
          pipe(
            readableChannels(scope),
            Array.map(({ id }) => id),
          ),
        ),
      onSome: (id) =>
        Option.match(
          Option.liftPredicate(id, (candidate) => scope.visible.includes(candidate)),
          {
            onNone: () => Effect.succeed(errorResult(CHANNEL_NOT_FOUND)),
            onSome: (visible) =>
              withinChannels([
                visible,
                ...pipe(
                  scope.guild.channels,
                  Array.filter(
                    ({ id: threadId, parentId }) =>
                      Option.contains(parentId, visible) && scope.visible.includes(threadId),
                  ),
                  Array.map(({ id: threadId }) => threadId),
                ),
              ]),
          },
        ),
    });

export const ingestOf = ({
  scope,
  stored,
}: Readonly<{ scope: GuildScope; stored: StoredChannel }>): IngestStatus => {
  const { consent, channels } = scope.guild;
  if (!FORUM_TYPES.has(stored.type)) {
    return ingestStatus({ consent, kind: "channel", progress: stored });
  }
  const posts = pipe(
    channels,
    Array.filter(({ parentId }) => Option.contains(parentId, stored.id)),
  );
  return ingestStatus({ consent, kind: "forum", posts });
};

export const ingestById = ({
  scope,
  channelId,
}: Readonly<{ scope: GuildScope; channelId: string }>): IngestStatus =>
  pipe(
    scope.guild.channels,
    Array.findFirst(({ id }) => id === channelId),
    Option.match({
      onNone: () => "waiting" as const,
      onSome: (stored) => ingestOf({ scope, stored }),
    }),
  );

export const notFullyIngested = ({
  scope,
  channelIds,
}: Readonly<{
  scope: GuildScope;
  channelIds: readonly string[];
}>): readonly Readonly<{ channelId: string; ingest: IngestStatus }>[] =>
  pipe(
    channelIds,
    Array.map((id) => ({ channelId: id, ingest: ingestById({ scope, channelId: id }) })),
    Array.filter(({ ingest }) => !READY.has(ingest)),
  );
