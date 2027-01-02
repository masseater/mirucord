import { and, desc, eq, gte, inArray, lt } from "drizzle-orm";
import { Array, Duration, Effect, Option, pipe } from "effect";

import { guildQuery } from "#/guild-message/guild-database.server.ts";
import type { InGuild } from "#/guild-message/guild-database.server.ts";
import { BOUND_LIMIT, guildMessage, SEALED_COLUMNS } from "#/guild-message/guild-message.schema.ts";
import type {
  ExtractedPhrases,
  PhraseContext,
  PhraseStatsLookup,
  PhraseTally,
  SealedMessage,
} from "#/guild-message/store-types.ts";

import { MessageStore } from "./message-store.server.ts";
import { phraseLedgerStore } from "./phrase-ledger.server.ts";
import { phraseStats } from "./phrase-stats.schema.ts";
import type { PhraseColumn } from "./phrase-use-ledger.server.ts";
import { phraseUseLedger } from "./phrase-use-ledger.server.ts";

/** @hime5 web.shared.guild-message.api.store-types.phrase-example */
export type PhraseExample = Readonly<{ phrase: string; messageIds: readonly string[] }>;

/** @hime5 web.shared.guild-message.api.store-types.saved-stats */
export type SavedStats = Readonly<{
  body: string;
  written: number;
  generation: number;
  computedAt: number;
}>;

/** @hime5 web.shared.guild-message.api.phrase-store-server.next-generation */
const NEXT_GENERATION = 1;
/** @hime5 web.shared.guild-message.api.phrase-store-server.never */
const NEVER = 0;
/** @hime5 web.shared.guild-message.api.phrase-store-server.examples-per-phrase */
const EXAMPLES_PER_PHRASE = 2;
/** @hime5 web.shared.guild-message.api.phrase-store-server.example-scan */
const EXAMPLE_SCAN = 20;
/** @hime5 web.shared.guild-message.api.phrase-store-server.previous-messages */
const PREVIOUS_MESSAGES = 1;
/** @hime5 web.shared.guild-message.api.phrase-store-server.refresh-after-writes */
const REFRESH_AFTER_WRITES = 200;
/** @hime5 web.shared.guild-message.api.phrase-store-server.refresh-after-days */
const REFRESH_AFTER_DAYS = 1;
/** @hime5 web.shared.guild-message.api.phrase-store-server.backfill-retry-minutes */
const BACKFILL_RETRY_MINUTES = 10;
/** @hime5 web.shared.guild-message.api.phrase-store-server.refresh-after-ms */
const REFRESH_AFTER_MS = Duration.toMillis(Duration.days(REFRESH_AFTER_DAYS));
/** @hime5 web.shared.guild-message.api.phrase-store-server.backfill-retry-ms */
const BACKFILL_RETRY_MS = Duration.toMillis(Duration.minutes(BACKFILL_RETRY_MINUTES));

const previousOf = (message: SealedMessage): InGuild<readonly SealedMessage[]> =>
  guildQuery((db) =>
    db
      .select(SEALED_COLUMNS)
      .from(guildMessage)
      .where(
        and(
          eq(guildMessage.channelId, message.channelId),
          lt(guildMessage.createdAt, message.createdAt),
        ),
      )
      .orderBy(desc(guildMessage.createdAt))
      .limit(PREVIOUS_MESSAGES),
  );

const contextsOf = (messageIds: readonly string[]): InGuild<readonly PhraseContext[]> =>
  Effect.forEach(
    Array.chunksOf(messageIds, BOUND_LIMIT),
    (chunk) =>
      guildQuery((db) =>
        db
          .select(SEALED_COLUMNS)
          .from(guildMessage)
          .where(inArray(guildMessage.id, [...chunk])),
      ).pipe(
        Effect.flatMap((messages) =>
          Effect.forEach(
            messages,
            (message) =>
              previousOf(message).pipe(
                Effect.map((previous) => ({
                  messageId: message.id,
                  messages: [...previous, message],
                })),
              ),
            { concurrency: 1 },
          ),
        ),
      ),
    { concurrency: 1 },
  ).pipe(Effect.map(Array.flatten));

/** @hime5 web.shared.guild-message.api.phrase-store-server.cached-stats */
type CachedStats = Readonly<{
  written: number;
  now: number;
  cached: Readonly<{ written: number; computedAt: number; body: string }> | undefined;
}>;

const lookupOf = ({ written, now, cached }: CachedStats): PhraseStatsLookup => {
  const fresh = Option.fromUndefinedOr(cached).pipe(
    Option.filter(
      (found) =>
        written - found.written < REFRESH_AFTER_WRITES && now - found.computedAt < REFRESH_AFTER_MS,
    ),
  );
  return Option.match(fresh, {
    onNone: (): PhraseStatsLookup => ({ status: "stale" }),
    onSome: ({ body }): PhraseStatsLookup => ({ status: "fresh", body }),
  });
};

const examplesOf = (recent: readonly Readonly<{ messageId: string }>[]): readonly string[] =>
  pipe(
    recent,
    Array.take(EXAMPLES_PER_PHRASE),
    Array.map(({ messageId }) => messageId),
  );

const markExtracted = (messageIds: readonly string[]): InGuild<ReadonlySet<string>> =>
  Effect.forEach(
    Array.chunksOf(messageIds, BOUND_LIMIT),
    (chunk) =>
      guildQuery((db) =>
        db
          .update(guildMessage)
          .set({ phrases: "extracted" })
          .where(inArray(guildMessage.id, [...chunk]))
          .returning({ id: guildMessage.id }),
      ),
    { concurrency: 1 },
  ).pipe(
    Effect.map(
      (rows): ReadonlySet<string> =>
        new Set(
          pipe(
            rows,
            Array.flatten,
            Array.map(({ id }) => id),
          ),
        ),
    ),
  );

export abstract class PhraseStore extends MessageStore {
  protected readonly uses = phraseUseLedger;

  protected readonly ledger = phraseLedgerStore;

  protected readonly markExtracted = markExtracted;

  protected override countWrites(written: number): InGuild<void> {
    return this.ledger.update((ledger) => ({ ...ledger, written: ledger.written + written }));
  }

  protected override recordPhrases(written: readonly ExtractedPhrases[]): InGuild<void> {
    return this.uses.record(written);
  }

  protected forgetStats(): InGuild<void> {
    const bumped = this.ledger.update((ledger) => ({
      ...ledger,
      generation: ledger.generation + NEXT_GENERATION,
    }));
    return guildQuery((db) =>
      db.delete(phraseStats).where(gte(phraseStats.computedAt, NEVER)),
    ).pipe(Effect.andThen(bumped));
  }

  protected override forgetPhrases(column: PhraseColumn, values: readonly string[]): InGuild<void> {
    return this.forgetStats().pipe(Effect.andThen(this.uses.forget(column, values)));
  }

  protected lookupStats(visibility: string, now: number): InGuild<PhraseStatsLookup> {
    return Effect.all(
      {
        ledger: this.ledger.of,
        cached: guildQuery((db) =>
          db.select().from(phraseStats).where(eq(phraseStats.visibility, visibility)).get(),
        ),
      },
      { concurrency: 1 },
    ).pipe(Effect.map(({ ledger: { written }, cached }) => lookupOf({ written, now, cached })));
  }

  protected claimBackfill(guildId: string, now: number): InGuild<boolean> {
    const { ledger } = this;
    return Effect.all(
      { current: ledger.of, unphrased: ledger.unphrased(now, PREVIOUS_MESSAGES) },
      { concurrency: 1 },
    ).pipe(
      Effect.flatMap(({ current, unphrased }) => {
        const due =
          now - current.backfillRequestedAt >= BACKFILL_RETRY_MS &&
          Array.isReadonlyArrayNonEmpty(unphrased);
        if (!due) {
          return Effect.succeed(false);
        }
        return ledger.save({ ...current, guildId, backfillRequestedAt: now }).pipe(Effect.as(true));
      }),
    );
  }

  public phraseTally(channelIds: readonly string[], now: number): Promise<PhraseTally> {
    return this.inGuild(this.ledger.tally(channelIds, now));
  }

  public phraseExamples(
    phrases: readonly string[],
    channelIds: readonly string[],
  ): Promise<readonly PhraseExample[]> {
    return this.inGuild(
      Effect.forEach(
        phrases,
        (phrase) =>
          this.uses
            .recent({ phrase, channelIds, scan: EXAMPLE_SCAN })
            .pipe(Effect.map((recent) => ({ phrase, messageIds: examplesOf(recent) }))),
        { concurrency: 1 },
      ),
    );
  }

  public savePhraseStats(visibility: string, { generation, ...stats }: SavedStats): Promise<void> {
    const saved = this.ledger.of.pipe(
      Effect.flatMap((ledger) => {
        if (ledger.generation !== generation) {
          return Effect.void;
        }
        return guildQuery((db) =>
          db
            .insert(phraseStats)
            .values({ visibility, ...stats })
            .onConflictDoUpdate({ target: phraseStats.visibility, set: stats }),
        );
      }),
    );
    return this.atomically(saved);
  }

  public phraseContexts(messageIds: readonly string[]): Promise<readonly PhraseContext[]> {
    return this.inGuild(contextsOf(messageIds));
  }
}
