import { eq } from "drizzle-orm";
import { Array, Effect, Option, pipe, Record } from "effect";

import { openGuildKeys } from "#/crypto/index.server";
import { query, guild, message } from "#/db/index.server";
import type { Database } from "#/db/index.server";
import { enqueueMigration, deleteByIds } from "#/guild-ingest/index.server";
import { guildStore, sealedTokens } from "#/guild-message/index.server";
import type { IndexedMessage, StoredRow } from "#/guild-message/index.server";

/** @hime5 web.features.ingest-messages.api.migrate-messages-server.migrate-batch */
const MIGRATE_BATCH = 200;
/** @hime5 web.features.ingest-messages.api.migrate-messages-server.any-row */
const ANY_ROW = 1;

/** @hime5 web.features.ingest-messages.api.migrate-messages-server.legacy-row */
type LegacyRow = StoredRow & Readonly<{ guildId: string; wrappedKey: string }>;

const loadBatch: Effect.Effect<readonly LegacyRow[], never, Database> = query((db) =>
  db
    .select({
      id: message.id,
      guildId: message.guildId,
      channelId: message.channelId,
      authorId: message.authorId,
      sealed: message.sealed,
      createdAt: message.createdAt,
      editedAt: message.editedAt,
      describedWith: message.describedWith,
      wrappedKey: guild.wrappedKey,
    })
    .from(message)
    .innerJoin(guild, eq(message.guildId, guild.id))
    .limit(MIGRATE_BATCH),
).pipe(
  Effect.map((rows) =>
    pipe(
      rows,
      Array.map(({ createdAt, editedAt, ...row }) => ({
        ...row,
        createdAt: createdAt.getTime(),
        editedAt: Option.fromNullOr(editedAt).pipe(
          Option.map((date) => date.getTime()),
          Option.getOrNull,
        ),
      })),
    ),
  ),
);

const indexRow = (
  keys: Readonly<{ key: CryptoKey; searchKey: CryptoKey }>,
  { guildId, id, channelId, authorId, sealed, createdAt, editedAt, describedWith }: LegacyRow,
): Effect.Effect<IndexedMessage> =>
  sealedTokens({ sealed, keys, address: { guildId, channelId, messageId: id } }).pipe(
    Effect.map((tokens) => ({
      row: { id, channelId, authorId, sealed, createdAt, editedAt, describedWith },
      tokens,
      phrases: { status: "pending" },
    })),
  );

const adoptGuild = (rows: Array.NonEmptyReadonlyArray<LegacyRow>): Effect.Effect<void> => {
  const [{ guildId, wrappedKey }] = rows;
  return openGuildKeys(wrappedKey).pipe(
    Effect.flatMap((keys) =>
      Effect.forEach(rows, (row) => indexRow(keys, row), { concurrency: 1 }),
    ),
    Effect.flatMap((indexed) => Effect.promise(() => guildStore(guildId).write(indexed, "adopt"))),
  );
};

export const migrateMessages: Effect.Effect<void, never, Database> = loadBatch.pipe(
  Effect.tap((rows) =>
    Effect.forEach(Record.values(Array.groupBy(rows, ({ guildId }) => guildId)), adoptGuild, {
      concurrency: 1,
      discard: true,
    }),
  ),
  Effect.tap((rows) =>
    deleteByIds({
      table: message,
      ids: pipe(
        rows,
        Array.map(({ id }) => id),
      ),
    }),
  ),
  Effect.flatMap((rows) => {
    if (rows.length < MIGRATE_BATCH) {
      return Effect.logInfo("Message migration finished");
    }
    return enqueueMigration;
  }),
);

export const startMigration: Effect.Effect<void, never, Database> = query((db) =>
  db.select({ id: message.id }).from(message).limit(ANY_ROW),
).pipe(
  Effect.flatMap((rows) => {
    if (Array.isReadonlyArrayEmpty(rows)) {
      return Effect.void;
    }
    return enqueueMigration;
  }),
);
