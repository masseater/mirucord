import { eq } from "drizzle-orm";
import { Array, DateTime, Effect, Option, pipe } from "effect";

import { query, message } from "#/db/index.server";
import type { Database } from "#/db/index.server";
import { guildStore } from "#/guild-message/index.server";

import { deleteAlong } from "./id-chunks.server.ts";

/** @hime5 web.shared.guild-ingest.message-rows-server.stored-message */
export type StoredMessage = Readonly<{
  id: string;
  editedAt: Option.Option<number>;
  describedWith: Option.Option<string>;
}>;

/** @hime5 web.shared.guild-ingest.message-rows-server.channel-ref */
export type ChannelRef = Readonly<{ guildId: string; channelId: string }>;

/** @hime5 web.shared.guild-ingest.message-rows-server.guild-messages */
export type GuildMessages = Readonly<{ guildId: string; ids: readonly string[] }>;

export const findStored = ({
  guildId,
  ids,
}: GuildMessages): Effect.Effect<readonly StoredMessage[]> =>
  Effect.promise(() => guildStore(guildId).stored(ids)).pipe(
    Effect.map((rows) =>
      pipe(
        rows,
        Array.map(({ id, editedAt, describedWith }) => ({
          id,
          editedAt: Option.fromNullOr(editedAt),
          describedWith: Option.fromNullOr(describedWith),
        })),
      ),
    ),
  );

/** @hime5 web.shared.guild-ingest.message-rows-server.no-bound */
const NO_BOUND = Option.getOrNull(Option.none<number>());

export const channelMessagesSince = ({
  guildId,
  channelId,
  since,
}: ChannelRef & Readonly<{ since: Option.Option<DateTime.DateTime> }>): Effect.Effect<
  readonly string[]
> => {
  const from = Option.getOrNull(since.pipe(Option.map(DateTime.toEpochMillis)));
  return Effect.promise(() => guildStore(guildId).idsBetween(channelId, { from, upTo: NO_BOUND }));
};

export const storedInChannel = ({
  guildId,
  channelId,
  ids,
}: ChannelRef & Readonly<{ ids: readonly string[] }>): Effect.Effect<readonly string[]> =>
  Effect.promise(() => guildStore(guildId).idsInChannel(channelId, ids));

export const forgetGuildMessages = (guildId: string): Effect.Effect<void> =>
  Effect.promise(() => guildStore(guildId).clear());

export const forgetChannelMessages = ({
  guildId,
  channelId,
}: ChannelRef): Effect.Effect<void, never, Database> =>
  Effect.all(
    [
      Effect.promise(() => guildStore(guildId).removeChannel(channelId)),
      query((db) => db.delete(message).where(eq(message.channelId, channelId))),
    ],
    { concurrency: 1, discard: true },
  );

export const deleteMessages = ({
  guildId,
  ids,
}: GuildMessages): Effect.Effect<void, never, Database> =>
  deleteAlong({
    table: message,
    ids,
    forget: Effect.promise(() => guildStore(guildId).remove(ids)),
  });
