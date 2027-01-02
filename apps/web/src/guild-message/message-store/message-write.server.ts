import { Array, Effect, Option, pipe } from "effect";

import { rowChunks } from "#/guild-message/bound-chunks.server.ts";
import { erasedAuthor } from "#/guild-message/erased-author.schema.ts";
import { guildQuery } from "#/guild-message/guild-database.server.ts";
import type { GuildDatabase } from "#/guild-message/guild-database.server.ts";
import { guildMessage } from "#/guild-message/guild-message.schema.ts";
import type {
  ExtractedPhrases,
  IndexedMessage,
  StoredRow,
  TrackedRow,
} from "#/guild-message/store-types.ts";

/** @hime5 web.shared.guild-message.api.message-write-server.versioned */
type Versioned = StoredRow & Readonly<{ tokens: readonly number[]; version: number }>;

/** @hime5 web.shared.guild-message.api.message-write-server.writing */
export type Writing = Readonly<{
  items: readonly IndexedMessage[];
  previous: readonly TrackedRow[];
  version: number;
}>;

export const latestPerId = (items: readonly IndexedMessage[]): readonly IndexedMessage[] => {
  const keyed = pipe(
    items,
    Array.map((message): readonly [string, IndexedMessage] => [message.row.id, message]),
  );
  return Array.fromIterable(new Map(keyed).values());
};

const updateOne = (
  row: Versioned,
  phrases: IndexedMessage["phrases"],
): Effect.Effect<boolean, never, GuildDatabase> => {
  const changes = {
    sealed: row.sealed,
    editedAt: row.editedAt,
    describedWith: row.describedWith,
    phrases: phrases.status,
    tokens: row.tokens,
    version: row.version,
    vector: Option.getOrNull(Option.none<Uint8Array>()),
    vectorAt: Option.getOrNull(Option.none<number>()),
  };
  return guildQuery((db) =>
    db
      .insert(guildMessage)
      .values({ ...row, phrases: phrases.status })
      .onConflictDoUpdate({ target: guildMessage.id, set: changes })
      .returning({ seq: guildMessage.seq }),
  ).pipe(Effect.map(Array.isReadonlyArrayNonEmpty));
};

const insertMany = (
  items: readonly IndexedMessage[],
  version: number,
): Effect.Effect<ReadonlySet<string>, never, GuildDatabase> => {
  const rows = pipe(
    items,
    Array.map(({ row, tokens, phrases }) => ({ ...row, tokens, version, phrases: phrases.status })),
  );
  return Effect.forEach(
    rowChunks(rows),
    (chunk) =>
      guildQuery((db) =>
        db
          .insert(guildMessage)
          .values([...chunk])
          .onConflictDoNothing()
          .returning({ id: guildMessage.id }),
      ),
    { concurrency: 1 },
  ).pipe(
    Effect.map(
      (written): ReadonlySet<string> =>
        new Set(
          pipe(
            written,
            Array.flatten,
            Array.map(({ id }) => id),
          ),
        ),
    ),
  );
};

const extractedOf = (message: IndexedMessage, written: boolean): readonly ExtractedPhrases[] => {
  const { row, phrases } = message;
  if (written && phrases.status === "extracted") {
    return [{ message: row, hashes: phrases.hashes }];
  }
  return [];
};

export const writeMessages = ({
  items,
  previous,
  version,
}: Writing): Effect.Effect<readonly ExtractedPhrases[], never, GuildDatabase> => {
  const existing = new Set(
    pipe(
      previous,
      Array.map(({ id }) => id),
    ),
  );
  const fresh = pipe(
    items,
    Array.filter(({ row }) => !existing.has(row.id)),
  );
  const edited = pipe(
    items,
    Array.filter(({ row }) => existing.has(row.id)),
  );
  const inserts = insertMany(fresh, version).pipe(
    Effect.map((inserted) =>
      pipe(
        fresh,
        Array.flatMap((message) => extractedOf(message, inserted.has(message.row.id))),
      ),
    ),
  );
  const updates = Effect.forEach(
    edited,
    (message) =>
      updateOne({ ...message.row, tokens: message.tokens, version }, message.phrases).pipe(
        Effect.map((written) => extractedOf(message, written)),
      ),
    { concurrency: 1 },
  ).pipe(Effect.map(Array.flatten));
  return Effect.zipWith(inserts, updates, (inserted, updated) => [...inserted, ...updated]);
};

export const eraseAuthorId = (authorId: string): Effect.Effect<void, never, GuildDatabase> =>
  guildQuery((db) => db.insert(erasedAuthor).values({ id: authorId }).onConflictDoNothing());
