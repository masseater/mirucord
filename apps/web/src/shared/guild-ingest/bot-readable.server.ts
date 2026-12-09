import { Array, Effect, Option, pipe, Record } from "effect";

import { findMember } from "#/shared/discord/index.server";
import type {
  DiscordChannel,
  DiscordGuild,
  DiscordRequestError,
} from "#/shared/discord/index.server";
import { postableChannelIds, visibleChannelIds } from "#/shared/permissions";

/** @hime5 web.shared.guild-ingest.bot-readable-server.bot-view */
export type BotView = Readonly<{
  botUserId: string;
  discordGuild: DiscordGuild;
}>;

/** @hime5 web.shared.guild-ingest.bot-readable-server.bot-reader */
export type BotReader = (
  channels: readonly DiscordChannel[],
) => Readonly<{ readable: ReadonlySet<string>; postable: ReadonlySet<string> }>;

export const botReader = ({
  botUserId,
  discordGuild,
}: BotView): Effect.Effect<BotReader, DiscordRequestError> =>
  findMember(discordGuild.id, botUserId).pipe(
    Effect.map((member) => (channels: readonly DiscordChannel[]): ReturnType<BotReader> => {
      const snapshot = {
        guildId: discordGuild.id,
        ownerId: discordGuild.owner_id,
        rolePermissions: Record.fromEntries(
          pipe(
            discordGuild.roles,
            Array.map(({ id, permissions }) => [id, permissions]),
          ),
        ),
        channels: pipe(
          channels,
          Array.map((discordChannel) => ({
            id: discordChannel.id,
            parentId: Option.fromNullishOr(discordChannel.parent_id),
            type: discordChannel.type,
            permissionOverwrites: Option.getOrElse(
              Option.fromNullishOr(discordChannel.permission_overwrites),
              Array.empty,
            ),
          })),
        ),
      };
      const bot = member.pipe(Option.map(({ roles }) => ({ userId: botUserId, roleIds: roles })));
      return {
        readable: visibleChannelIds(snapshot, bot),
        postable: postableChannelIds(snapshot, bot),
      };
    }),
  );
