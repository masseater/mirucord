import { and, count, desc, eq, inArray, lt } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import { Array, Effect, Option, pipe } from "effect";

import {
  erasedAuthorIds,
  erasedAuthorList,
  restoreErasedAuthors,
} from "#/guild-message/erased-authors.server.ts";
import {
  atomicGuild,
  guildDatabaseLayer,
  guildQuery,
  migrateGuild,
} from "#/guild-message/guild-database.server.ts";
import type { InGuild } from "#/guild-message/guild-database.server.ts";
import {
  BOUND_LIMIT,
  guildMessage,
  SEALED_COLUMNS,
  TRACKED_COLUMNS,
} from "#/guild-message/guild-message.schema.ts";
import { searchHooks } from "#/guild-message/message-store/search-index/index.server.ts";
import type {
  ExtractedPhrases,
  IndexedMessage,
  SealedMessage,
  TrackedRow,
} from "#/guild-message/store-types.ts";
import { TracedDurableObject, tracedWith } from "#/observability/index.server";

import {
  authorsOf,
  byAuthor,
  countsByChannel,
  idsBetween,
  idsInChannel,
  oldestByChannel,
  storedStates,
  trackedRows,
} from "./message-queries.server.ts";
import type {
  AuthoredMessage,
  AuthorPage,
  ChannelCount,
  ChannelOldest,
  CreatedRange,
  StoredState,
} from "./message-queries.server.ts";
import { eraseAuthorId, latestPerId, writeMessages } from "./message-write.server.ts";

/** @hime5 web.shared.guild-message.api.store-types.phrase-column */
export type PhraseColumn = "messageId" | "authorId" | "channelId";

/** @hime5 web.shared.guild-message.api.store-types.read-page */
export type ReadPage = Readonly<{ before: string | null; limit: number }>;

/** @hime5 web.shared.guild-message.api.store-types.write-mode */
export type WriteMode = "overwrite" | "adopt";

/** @hime5 web.shared.guild-message.api.message-store-server.no-messages */
const NO_MESSAGES = 0;

const previousOf = (
  kept: readonly IndexedMessage[],
  mode: WriteMode,
): InGuild<readonly TrackedRow[]> => {
  if (mode === "adopt") {
    return Effect.succeed([]);
  }
  return trackedRows(
    pipe(
      kept,
      Array.map(({ row }) => row.id),
    ),
  );
};

const deleteWhere = (conditions: readonly SQL[]): InGuild<void> =>
  Effect.forEach(
    conditions,
    (condition) => guildQuery((db) => db.delete(guildMessage).where(condition)),
    { concurrency: 1, discard: true },
  );

const createdAtOf = (channelId: string, id: string): InGuild<Option.Option<number>> => {
  const target = and(eq(guildMessage.id, id), eq(guildMessage.channelId, channelId));
  return guildQuery((db) =>
    db.select({ createdAt: guildMessage.createdAt }).from(guildMessage).where(target).get(),
  ).pipe(
    Effect.map((found) => Option.map(Option.fromUndefinedOr(found), ({ createdAt }) => createdAt)),
  );
};

const storedChannelIds: InGuild<readonly string[]> = guildQuery((db) =>
  db.selectDistinct({ channelId: guildMessage.channelId }).from(guildMessage),
).pipe(Effect.map(Array.map(({ channelId }) => channelId)));

export abstract class MessageStore extends TracedDurableObject {
  protected readonly inGuild = tracedWith(guildDatabaseLayer(this.ctx.storage));

  protected readonly opened = this.ctx.blockConcurrencyWhile(() => this.inGuild(migrateGuild()));

  protected abstract recordPhrases(extracted: readonly ExtractedPhrases[]): InGuild<void>;

  protected abstract countWrites(written: number): InGuild<void>;

  protected abstract forgetPhrases(column: PhraseColumn, values: readonly string[]): InGuild<void>;

  protected readonly search = searchHooks({
    alarms: {
      current: () => this.ctx.storage.getAlarm(),
      set: (at) => this.ctx.storage.setAlarm(at),
    },
    bucket: this.env.SEARCH,
    guildId: Option.fromUndefinedOr(this.ctx.id.name),
  });

  protected atomically<Success>(effect: InGuild<Success>): Promise<Success> {
    return this.inGuild(atomicGuild(effect));
  }

  #recordExtracted(extracted: readonly ExtractedPhrases[]): InGuild<void> {
    if (Array.isReadonlyArrayNonEmpty(extracted)) {
      return this.recordPhrases(extracted).pipe(Effect.andThen(this.countWrites(extracted.length)));
    }
    return Effect.void;
  }

  #stored(latest: readonly IndexedMessage[], mode: WriteMode): InGuild<readonly TrackedRow[]> {
    return previousOf(latest, mode).pipe(
      Effect.tap((rows) =>
        this.search.nextVersion.pipe(
          Effect.flatMap((version) => writeMessages({ items: latest, previous: rows, version })),
          Effect.flatMap((extracted) => this.#recordExtracted(extracted)),
        ),
      ),
      atomicGuild,
    );
  }

  #writeKept(messages: readonly IndexedMessage[], mode: WriteMode): InGuild<void> {
    return erasedAuthorIds.pipe(
      Effect.flatMap((ids) => {
        const erased = new Set(ids);
        const kept = pipe(
          messages,
          Array.filter(({ row }) => !erased.has(row.authorId)),
        );
        if (Array.isReadonlyArrayEmpty(kept)) {
          return Effect.void;
        }
        return this.#stored(latestPerId(kept), mode).pipe(
          Effect.flatMap((previous) => this.search.forget(previous)),
          Effect.andThen(this.search.flushLater()),
        );
      }),
    );
  }

  public write(messages: readonly IndexedMessage[], mode: WriteMode): Promise<void> {
    return this.inGuild(this.#writeKept(messages, mode));
  }

  public publish(): Promise<void> {
    return this.inGuild(this.search.publish("now"));
  }

  public stored(ids: readonly string[]): Promise<readonly StoredState[]> {
    return this.inGuild(storedStates(ids));
  }

  public idsInChannel(channelId: string, ids: readonly string[]): Promise<readonly string[]> {
    return this.inGuild(idsInChannel(channelId, ids));
  }

  public idsBetween(channelId: string, range: CreatedRange): Promise<readonly string[]> {
    return this.inGuild(idsBetween(channelId, range));
  }

  #removeWhere(rows: readonly TrackedRow[], conditions: readonly SQL[]): InGuild<void> {
    return this.search.forget(rows).pipe(Effect.andThen(deleteWhere(conditions)));
  }

  protected removeIds(ids: readonly string[]): InGuild<void> {
    const listed = pipe(
      Array.chunksOf(ids, BOUND_LIMIT),
      Array.map((chunk) => inArray(guildMessage.id, [...chunk])),
    );
    return this.forgetPhrases("messageId", ids).pipe(
      Effect.andThen(trackedRows(ids)),
      Effect.flatMap((rows) => this.#removeWhere(rows, listed)),
    );
  }

  public remove(ids: readonly string[]): Promise<void> {
    return this.inGuild(this.removeIds(ids));
  }

  #removeMatching(column: Exclude<PhraseColumn, "messageId">, value: string): InGuild<void> {
    const matching = eq(guildMessage[column], value);
    return this.forgetPhrases(column, [value]).pipe(
      Effect.andThen(
        guildQuery((db) => db.select(TRACKED_COLUMNS).from(guildMessage).where(matching)),
      ),
      Effect.flatMap((rows) => this.#removeWhere(rows, [matching])),
    );
  }

  protected eraseAuthorRows(authorId: string): InGuild<void> {
    return eraseAuthorId(authorId).pipe(Effect.andThen(this.#removeMatching("authorId", authorId)));
  }

  public eraseAuthor(authorId: string): Promise<void> {
    return this.inGuild(this.eraseAuthorRows(authorId));
  }

  protected removeChannelRows(channelId: string): InGuild<void> {
    return this.#removeMatching("channelId", channelId);
  }

  public removeChannel(channelId: string): Promise<void> {
    return this.inGuild(this.removeChannelRows(channelId));
  }

  public clear(): Promise<void> {
    const wiped = Effect.promise(() => this.ctx.storage.deleteAll());
    const cleared = erasedAuthorList.pipe(
      Effect.flatMap((erased) =>
        this.search
          .clearFiles()
          .pipe(
            Effect.andThen(wiped),
            Effect.andThen(migrateGuild()),
            Effect.andThen(restoreErasedAuthors(erased)),
          ),
      ),
    );
    return this.inGuild(cleared);
  }

  public channels(): Promise<readonly string[]> {
    return this.inGuild(storedChannelIds);
  }

  public count(): Promise<number> {
    return this.inGuild(
      guildQuery((db) => db.select({ messages: count() }).from(guildMessage).get()).pipe(
        Effect.map((total) =>
          Option.match(Option.fromUndefinedOr(total), {
            onNone: () => NO_MESSAGES,
            onSome: ({ messages }) => messages,
          }),
        ),
      ),
    );
  }

  public countByChannel(channelIds: readonly string[]): Promise<readonly ChannelCount[]> {
    return this.inGuild(countsByChannel(channelIds));
  }

  public oldestByChannel(channelIds: readonly string[]): Promise<readonly ChannelOldest[]> {
    return this.inGuild(oldestByChannel(channelIds));
  }

  public authors(ids: readonly string[]): Promise<readonly AuthoredMessage[]> {
    return this.inGuild(authorsOf(ids));
  }

  public readByAuthor(page: AuthorPage): Promise<readonly SealedMessage[]> {
    return this.inGuild(byAuthor(page));
  }

  public read(channelId: string, { before, limit }: ReadPage): Promise<readonly SealedMessage[]> {
    const olderThan = Option.fromNullOr(before).pipe(
      Option.map((id) => createdAtOf(channelId, id)),
      Effect.transposeOption,
      Effect.map(Option.flatten),
    );
    const page = olderThan.pipe(
      Effect.flatMap((createdAt) => {
        const older = createdAt.pipe(Option.map((at) => lt(guildMessage.createdAt, at)));
        const conditions = [eq(guildMessage.channelId, channelId), ...Option.toArray(older)];
        return guildQuery((db) =>
          db
            .select(SEALED_COLUMNS)
            .from(guildMessage)
            .where(and(...conditions))
            .orderBy(desc(guildMessage.createdAt))
            .limit(limit),
        );
      }),
    );
    return this.inGuild(page);
  }
}
