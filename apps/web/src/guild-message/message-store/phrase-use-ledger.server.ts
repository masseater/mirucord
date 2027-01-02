import { desc, eq } from "drizzle-orm";
import { Array, Effect, pipe } from "effect";

import { deleteIn, rowChunks } from "#/guild-message/bound-chunks.server.ts";
import { guildQuery } from "#/guild-message/guild-database.server.ts";
import type { GuildDatabase } from "#/guild-message/guild-database.server.ts";
import type { ExtractedPhrases } from "#/guild-message/store-types.ts";

import type { PhraseColumn } from "./message-store.server.ts";
import { phraseUse } from "./phrase-use.schema.ts";

const rowsOf = ({
  message,
  hashes,
}: ExtractedPhrases): readonly (typeof phraseUse.$inferInsert)[] =>
  pipe(
    hashes,
    Array.map(({ phrase, common }) => ({
      messageId: message.id,
      phrase,
      common,
      channelId: message.channelId,
      authorId: message.authorId,
      createdAt: message.createdAt,
    })),
  );

const record = (
  written: readonly ExtractedPhrases[],
): Effect.Effect<void, never, GuildDatabase> => {
  const latest = pipe(
    written,
    Array.reverse,
    Array.dedupeWith((left, right) => left.message.id === right.message.id),
  );
  const messageIds = pipe(
    latest,
    Array.map(({ message }) => message.id),
  );
  const rows = pipe(latest, Array.flatMap(rowsOf));
  const inserted = Effect.forEach(
    rowChunks(rows),
    (chunk) =>
      guildQuery((db) =>
        db
          .insert(phraseUse)
          .values([...chunk])
          .onConflictDoNothing(),
      ),
    { concurrency: 1, discard: true },
  );
  return deleteIn({ table: phraseUse, column: phraseUse.messageId, values: messageIds }).pipe(
    Effect.andThen(inserted),
  );
};

/** @hime5 web.shared.guild-message.api.phrase-use-ledger-server.phrase-use */
export type PhraseUse = Readonly<{ messageId: string; channelId: string; authorId: string }>;

/** @hime5 web.shared.guild-message.api.phrase-use-ledger-server.recent-uses */
export type RecentUses = Readonly<{
  phrase: string;
  channelIds: readonly string[];
  scan: number;
}>;

const recent = ({
  phrase,
  channelIds,
  scan,
}: RecentUses): Effect.Effect<readonly PhraseUse[], never, GuildDatabase> => {
  const visible = new Set(channelIds);
  return guildQuery((db) =>
    db
      .select({
        messageId: phraseUse.messageId,
        channelId: phraseUse.channelId,
        authorId: phraseUse.authorId,
      })
      .from(phraseUse)
      .where(eq(phraseUse.phrase, phrase))
      .orderBy(desc(phraseUse.createdAt))
      .limit(scan),
  ).pipe(Effect.map(Array.filter(({ channelId }) => visible.has(channelId))));
};

/** @hime5 web.shared.guild-message.api.phrase-use-ledger-server.phrase-use-ledger */
export type PhraseUseLedger = Readonly<{
  recent: (request: RecentUses) => Effect.Effect<readonly PhraseUse[], never, GuildDatabase>;
  record: (written: readonly ExtractedPhrases[]) => Effect.Effect<void, never, GuildDatabase>;
  forget: (
    column: PhraseColumn,
    values: readonly string[],
  ) => Effect.Effect<void, never, GuildDatabase>;
}>;

export const phraseUseLedger: PhraseUseLedger = {
  recent,
  record,
  forget: (column, values) => deleteIn({ table: phraseUse, column: phraseUse[column], values }),
};

export type { PhraseColumn } from "./message-store.server.ts";
