import { and, eq, isNull } from "drizzle-orm";
import { Array, Effect, Option } from "effect";

import { openGuildKeys } from "#/crypto/index.server";
import { wrappedKeyOf } from "#/db/index.server";
import type { Database } from "#/db/index.server";
import { guildQuery } from "#/guild-message/guild-database.server.ts";
import type { GuildDatabase } from "#/guild-message/guild-database.server.ts";
import { guildMessage } from "#/guild-message/guild-message.schema.ts";
import { searchLedger } from "#/guild-message/search-state/index.server.ts";
import { sealedTokens } from "#/guild-message/search-tokens.server.ts";

import { SEQUENTIAL } from "./sequential.ts";

/** @hime5 web.shared.guild-message.api.reindex-server.reindex-batch */
const REINDEX_BATCH = 500;

/** @hime5 web.shared.guild-message.api.reindex-server.reindexing */
export type Reindexing = Readonly<{ guildId: string }>;

/** @hime5 web.shared.guild-message.api.reindex-server.missing-row */
type MissingRow = Readonly<{ id: string; channelId: string; sealed: string }>;

/** @hime5 web.shared.guild-message.api.reindex-server.reindexed */
type Reindexed = Readonly<{ id: string; tokens: readonly number[] }>;

const missingRows: Effect.Effect<readonly MissingRow[], never, GuildDatabase> = guildQuery((db) =>
  db
    .select({
      id: guildMessage.id,
      channelId: guildMessage.channelId,
      sealed: guildMessage.sealed,
    })
    .from(guildMessage)
    .where(isNull(guildMessage.tokens))
    .limit(REINDEX_BATCH),
);

const tokensOf = (
  { guildId }: Reindexing,
  wrappedKey: string,
  rows: readonly MissingRow[],
): Effect.Effect<readonly Reindexed[]> =>
  openGuildKeys(wrappedKey).pipe(
    Effect.flatMap(({ key, searchKey }) =>
      Effect.forEach(
        rows,
        ({ id, channelId, sealed }) =>
          sealedTokens({
            sealed,
            keys: { key, searchKey },
            address: { guildId, channelId, messageId: id },
          }).pipe(Effect.map((tokens) => ({ id, tokens }))),
        { concurrency: SEQUENTIAL },
      ),
    ),
  );

const storeTokens = (indexed: readonly Reindexed[]): Effect.Effect<void, never, GuildDatabase> =>
  searchLedger.nextVersion.pipe(
    Effect.flatMap((version) =>
      Effect.forEach(
        indexed,
        ({ id, tokens }) =>
          guildQuery((db) =>
            db
              .update(guildMessage)
              .set({ tokens, version })
              .where(and(eq(guildMessage.id, id), isNull(guildMessage.tokens))),
          ),
        { concurrency: 1, discard: true },
      ),
    ),
  );

const reindexRows = (
  reindexing: Reindexing,
  rows: readonly MissingRow[],
): Effect.Effect<boolean, never, Database | GuildDatabase> =>
  wrappedKeyOf(reindexing.guildId).pipe(
    Effect.flatMap(
      Option.match({
        onNone: () => Effect.succeed(false),
        onSome: (wrappedKey) =>
          tokensOf(reindexing, wrappedKey, rows).pipe(
            Effect.flatMap(storeTokens),
            Effect.as(rows.length === REINDEX_BATCH),
          ),
      }),
    ),
    Effect.withSpan("search.reindexMissing", {
      attributes: { guildId: reindexing.guildId, rows: rows.length },
    }),
  );

export const reindexMissing = (
  reindexing: Reindexing,
): Effect.Effect<boolean, never, Database | GuildDatabase> =>
  missingRows.pipe(
    Effect.flatMap((rows) => {
      if (Array.isReadonlyArrayEmpty(rows)) {
        return Effect.succeed(false);
      }
      return reindexRows(reindexing, rows);
    }),
  );
