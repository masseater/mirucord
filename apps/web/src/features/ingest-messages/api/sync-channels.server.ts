import { eq } from "drizzle-orm";
import { Array, Boolean, DateTime, Effect, Option, pipe } from "effect";

import { settleStoredChannels } from "#/features/ingest-messages/api/settle-channels.server";
import { channel, db } from "#/shared/db/index.server";
import type { DiscordChannel } from "#/shared/discord/index.server";
import { observeAccess } from "#/shared/guild-ingest";
import type { BotAccess } from "#/shared/guild-ingest";
import { accessOf, columnsOf } from "#/shared/guild-ingest/bot-access.server";
import type { ChannelSync } from "#/shared/guild-ingest/channel-listing.server";
import { refreshPendingIngest } from "#/shared/guild-ingest/consent-scope.server";

type ChannelRow = typeof channel.$inferInsert;

/** @hime5 web.features.ingest-messages.api.sync-channels-server.first-position */
const FIRST_POSITION = 0;
const READABLE: BotAccess = { status: "readable" };

const toChannelRow = (
  { discordGuild, archived, postable }: ChannelSync,
  discordChannel: DiscordChannel,
): ChannelRow => ({
  id: discordChannel.id,
  guildId: discordGuild.id,
  parentId: Option.getOrNull(Option.fromNullishOr(discordChannel.parent_id)),
  name: Option.getOrElse(Option.fromNullishOr(discordChannel.name), () => discordChannel.id),
  type: discordChannel.type,
  position: Option.getOrElse(Option.fromUndefinedOr(discordChannel.position), () => FIRST_POSITION),
  permissionOverwrites: Option.getOrElse(
    Option.fromNullishOr(discordChannel.permission_overwrites),
    Array.empty,
  ),
  botPost: Boolean.match(postable.includes(discordChannel.id), {
    onTrue: () => "allowed" as const,
    onFalse: () => "denied" as const,
  }),
  archive: Boolean.match(archived.includes(discordChannel.id), {
    onTrue: () => "archived" as const,
    onFalse: () => "open" as const,
  }),
});

const loadAccess = (guildId: string): Effect.Effect<ReadonlyMap<string, BotAccess>> =>
  Effect.promise(() =>
    db
      .select({ id: channel.id, botAccess: channel.botAccess, hiddenAt: channel.hiddenAt })
      .from(channel)
      .where(eq(channel.guildId, guildId)),
  ).pipe(
    Effect.map(
      (rows) =>
        new Map(
          pipe(
            rows,
            Array.map((row) => [row.id, accessOf(row)]),
          ),
        ),
    ),
  );

/** @hime5 web.features.ingest-messages.api.sync-channels-server.upsert-batch */
const UPSERT_BATCH = 50;

const upsertChannels = (sync: ChannelSync): Effect.Effect<void> =>
  Effect.all(
    {
      previous: loadAccess(sync.discordGuild.id),
      now: DateTime.now,
    },
    { concurrency: 1 },
  ).pipe(
    Effect.map(({ previous, now }) =>
      pipe(
        sync.stored,
        Array.map((discordChannel) => {
          const known = Option.fromUndefinedOr(previous.get(discordChannel.id));
          const access = observeAccess({
            readable: sync.readable.includes(discordChannel.id),
            previous: Option.getOrElse(known, () => READABLE),
            now,
          });
          const row = { ...toChannelRow(sync, discordChannel), ...columnsOf(access) };
          return db
            .insert(channel)
            .values(row)
            .onConflictDoUpdate({
              target: channel.id,
              set: {
                parentId: row.parentId,
                name: row.name,
                position: row.position,
                permissionOverwrites: row.permissionOverwrites,
                botAccess: row.botAccess,
                hiddenAt: row.hiddenAt,
                botPost: row.botPost,
                archive: row.archive,
              },
            });
        }),
      ),
    ),
    Effect.flatMap((statements) =>
      Effect.forEach(
        Array.chunksOf(statements, UPSERT_BATCH),
        (batch) => Effect.promise(() => db.batch(batch)),
        { concurrency: 1, discard: true },
      ),
    ),
  );

export const syncChannels = (sync: ChannelSync): Effect.Effect<void> =>
  settleStoredChannels(sync).pipe(
    Effect.andThen(upsertChannels(sync)),
    Effect.andThen(refreshPendingIngest(sync.discordGuild.id)),
  );
