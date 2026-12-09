import { desc, eq } from "drizzle-orm";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import { Array, pipe } from "effect";

import { deleteIn, rowChunks } from "#/shared/guild-message/api/bound-chunks.server";
import type { ExtractedPhrases, PhraseColumn } from "#/shared/guild-message/api/store-types";
import { phraseUse } from "#/shared/guild-message/model/phrase-use.schema";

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

const record = (db: DrizzleSqliteDODatabase, written: readonly ExtractedPhrases[]): void => {
  const latest = pipe(
    written,
    Array.reverse,
    Array.dedupeWith((left, right) => left.message.id === right.message.id),
  );
  const messageIds = pipe(
    latest,
    Array.map(({ message }) => message.id),
  );
  deleteIn({ db, table: phraseUse, column: phraseUse.messageId, values: messageIds });
  const rows = pipe(latest, Array.flatMap(rowsOf));
  for (const chunk of rowChunks(rows)) {
    db.insert(phraseUse)
      .values([...chunk])
      .onConflictDoNothing()
      .run();
  }
};

/** @hime5 web.shared.guild-message.api.phrase-use-ledger-server.phrase-use */
export type PhraseUse = Readonly<{ messageId: string; channelId: string; authorId: string }>;

/** @hime5 web.shared.guild-message.api.phrase-use-ledger-server.recent-uses */
export type RecentUses = Readonly<{
  phrase: string;
  channelIds: readonly string[];
  scan: number;
}>;

const recent = (
  db: DrizzleSqliteDODatabase,
  { phrase, channelIds, scan }: RecentUses,
): readonly PhraseUse[] => {
  const visible = new Set(channelIds);
  return pipe(
    db
      .select({
        messageId: phraseUse.messageId,
        channelId: phraseUse.channelId,
        authorId: phraseUse.authorId,
      })
      .from(phraseUse)
      .where(eq(phraseUse.phrase, phrase))
      .orderBy(desc(phraseUse.createdAt))
      .limit(scan)
      .all(),
    Array.filter(({ channelId }) => visible.has(channelId)),
  );
};

/** @hime5 web.shared.guild-message.api.phrase-use-ledger-server.phrase-use-ledger */
export type PhraseUseLedger = Readonly<{
  recent: (request: RecentUses) => readonly PhraseUse[];
  record: (written: readonly ExtractedPhrases[]) => void;
  forget: (column: PhraseColumn, values: readonly string[]) => void;
}>;

export const phraseUseLedger = (db: DrizzleSqliteDODatabase): PhraseUseLedger => ({
  recent: (request) => recent(db, request),
  record: (written): void => {
    record(db, written);
  },
  forget: (column, values): void => {
    deleteIn({ db, table: phraseUse, column: phraseUse[column], values });
  },
});
