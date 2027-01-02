import { eq, inArray } from "drizzle-orm";
import { Array, DateTime, Effect, Option, pipe } from "effect";

import { BOT_ACCESS, channel, query } from "#/db/index.server";
import type { Database } from "#/db/index.server";
import type { IngestRow } from "#/guild-ingest";
import {
  columnsOf,
  deleteAlong,
  inIdChunks,
  forgetChannelMessages,
} from "#/guild-ingest/index.server";
import type { ChannelSync } from "#/guild-ingest/index.server";

/** @hime5 web.features.ingest-messages.api.settle-channels-server.stored-row */
type StoredRow = Readonly<{
  id: string;
  parentId: string | null;
  botAccess: IngestRow["botAccess"];
}>;

/** @hime5 web.features.ingest-messages.api.settle-channels-server.settlement */
type Settlement = Readonly<{ departed: readonly string[]; orphaned: readonly string[] }>;

const isUnder = (parents: readonly string[], parentId: string | null): boolean =>
  Option.exists(Option.fromNullOr(parentId), (id) => parents.includes(id));

const settlementOf = (sync: ChannelSync, rows: readonly StoredRow[]): Settlement => {
  const current = new Set(
    pipe(
      sync.stored,
      Array.map(({ id }) => id),
    ),
  );
  const missing = pipe(
    rows,
    Array.filter(({ id }) => !current.has(id)),
  );
  return {
    departed: pipe(
      missing,
      Array.filter(({ parentId }) => !isUnder(sync.unlisted, parentId)),
      Array.map(({ id }) => id),
    ),
    orphaned: pipe(
      missing,
      Array.filter(
        ({ parentId, botAccess }) =>
          isUnder(sync.unlisted, parentId) && botAccess === BOT_ACCESS.readable,
      ),
      Array.map(({ id }) => id),
    ),
  };
};

const loadStored = (guildId: string): Effect.Effect<readonly StoredRow[], never, Database> =>
  query((db) =>
    db
      .select({ id: channel.id, parentId: channel.parentId, botAccess: channel.botAccess })
      .from(channel)
      .where(eq(channel.guildId, guildId)),
  );

const removeChannels = (
  guildId: string,
  ids: readonly string[],
): Effect.Effect<void, never, Database> =>
  deleteAlong({
    table: channel,
    ids,
    forget: Effect.forEach(ids, (channelId) => forgetChannelMessages({ guildId, channelId }), {
      concurrency: 1,
      discard: true,
    }),
  });

const pauseChannels = (ids: readonly string[]): Effect.Effect<void, never, Database> =>
  DateTime.now.pipe(
    Effect.flatMap((now) =>
      inIdChunks({
        ids,
        run: (chunk) =>
          query((db) =>
            db
              .update(channel)
              .set(columnsOf({ status: "hidden", since: now }))
              .where(inArray(channel.id, [...chunk])),
          ),
      }),
    ),
    Effect.asVoid,
  );

export const settleStoredChannels = (sync: ChannelSync): Effect.Effect<void, never, Database> =>
  loadStored(sync.discordGuild.id).pipe(
    Effect.map((rows) => settlementOf(sync, rows)),
    Effect.flatMap(({ departed, orphaned }) =>
      removeChannels(sync.discordGuild.id, departed).pipe(Effect.andThen(pauseChannels(orphaned))),
    ),
  );
