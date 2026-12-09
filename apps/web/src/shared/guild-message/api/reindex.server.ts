import { and, eq, isNull } from "drizzle-orm";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import { Array, Effect, Option } from "effect";

import { openGuildKeys } from "#/shared/crypto/index.server";
import { wrappedKeyOf } from "#/shared/db/index.server";
import { searchLedger } from "#/shared/guild-message/api/search-ledger.server";
import { SEQUENTIAL } from "#/shared/guild-message/lib/search-layout";
import { sealedTokens } from "#/shared/guild-message/lib/search-tokens.server";
import { guildMessage } from "#/shared/guild-message/model/guild-message.schema";

/** @hime5 web.shared.guild-message.api.reindex-server.reindex-batch */
const REINDEX_BATCH = 500;

/** @hime5 web.shared.guild-message.api.reindex-server.reindexing */
export type Reindexing = Readonly<{ store: DrizzleSqliteDODatabase; guildId: string }>;

/** @hime5 web.shared.guild-message.api.reindex-server.missing-row */
type MissingRow = Readonly<{ id: string; channelId: string; sealed: string }>;

/** @hime5 web.shared.guild-message.api.reindex-server.reindexed */
type Reindexed = Readonly<{ id: string; tokens: readonly number[] }>;

const missingRows = (store: DrizzleSqliteDODatabase): readonly MissingRow[] =>
  store
    .select({ id: guildMessage.id, channelId: guildMessage.channelId, sealed: guildMessage.sealed })
    .from(guildMessage)
    .where(isNull(guildMessage.tokens))
    .limit(REINDEX_BATCH)
    .all();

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

const storeTokens = (store: DrizzleSqliteDODatabase, indexed: readonly Reindexed[]): void => {
  const version = searchLedger(store).nextVersion();
  for (const { id, tokens } of indexed) {
    store
      .update(guildMessage)
      .set({ tokens, version })
      .where(and(eq(guildMessage.id, id), isNull(guildMessage.tokens)))
      .run();
  }
};

export const reindexMissing = (reindexing: Reindexing): Effect.Effect<boolean> => {
  const { store, guildId } = reindexing;
  const rows = missingRows(store);
  if (Array.isReadonlyArrayEmpty(rows)) {
    return Effect.succeed(false);
  }
  return wrappedKeyOf(guildId).pipe(
    Effect.flatMap(
      Option.match({
        onNone: () => Effect.succeed(false),
        onSome: (wrappedKey) =>
          tokensOf(reindexing, wrappedKey, rows).pipe(
            Effect.map((indexed) => {
              storeTokens(store, indexed);
              return rows.length === REINDEX_BATCH;
            }),
          ),
      }),
    ),
    Effect.withSpan("search.reindexMissing", { attributes: { guildId, rows: rows.length } }),
  );
};
