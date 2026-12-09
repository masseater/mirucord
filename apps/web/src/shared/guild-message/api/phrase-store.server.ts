import { and, count, desc, eq, gte, inArray, lt, max } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import { Array, Duration, Option, Order, pipe } from "effect";

import { MessageStore } from "#/shared/guild-message/api/message-store.server";
import { phraseUseLedger } from "#/shared/guild-message/api/phrase-use-ledger.server";
import type {
  ExtractedPhrases,
  PhraseColumn,
  PhraseContext,
  PhraseExample,
  PhraseStatsLookup,
  PhraseTally,
  SavedStats,
  SealedMessage,
  UnphrasedMessage,
} from "#/shared/guild-message/api/store-types";
import { phraseTotals } from "#/shared/guild-message/lib/phrase-totals";
import { PHRASE_WINDOW_DAYS } from "#/shared/guild-message/lib/phrases.server";
import {
  BOUND_LIMIT,
  guildMessage,
  SEALED_COLUMNS,
} from "#/shared/guild-message/model/guild-message.schema";
import { phraseLedger, phraseStats } from "#/shared/guild-message/model/phrase-stats.schema";
import { phraseUse } from "#/shared/guild-message/model/phrase-use.schema";

/** @hime5 web.shared.guild-message.api.phrase-store-server.ledger */
export type Ledger = Readonly<{
  guildId: string | null;
  written: number;
  generation: number;
  backfillRequestedAt: number;
}>;

/** @hime5 web.shared.guild-message.api.phrase-store-server.ledger-id */
const LEDGER_ID = 1;
/** @hime5 web.shared.guild-message.api.phrase-store-server.nothing-written */
const NOTHING_WRITTEN = 0;
/** @hime5 web.shared.guild-message.api.phrase-store-server.next-generation */
const NEXT_GENERATION = 1;
/** @hime5 web.shared.guild-message.api.phrase-store-server.never */
const NEVER = 0;
const byUsesDescending = Order.flip(
  Order.mapInput(Order.Number, ({ uses }: Readonly<{ uses: number }>) => uses),
);
/** @hime5 web.shared.guild-message.api.phrase-store-server.min-uses */
const MIN_USES = 5;
/** @hime5 web.shared.guild-message.api.phrase-store-server.min-people */
const MIN_PEOPLE = 3;
/** @hime5 web.shared.guild-message.api.phrase-store-server.present-uses */
const PRESENT_USES = 2;
/** @hime5 web.shared.guild-message.api.phrase-store-server.presence-limit */
const PRESENCE_LIMIT = 500;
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
/** @hime5 web.shared.guild-message.api.phrase-store-server.phrase-window-ms */
const PHRASE_WINDOW_MS = Duration.toMillis(Duration.days(PHRASE_WINDOW_DAYS));

const EMPTY_LEDGER: Ledger = {
  guildId: Option.getOrNull(Option.none<string>()),
  written: NOTHING_WRITTEN,
  generation: NOTHING_WRITTEN,
  backfillRequestedAt: NEVER,
};

const inWindow = (now: number): SQL => gte(guildMessage.createdAt, now - PHRASE_WINDOW_MS);

export abstract class PhraseStore extends MessageStore {
  protected readonly uses = phraseUseLedger(this.db);

  protected ledgerOf(): Ledger {
    const found = this.db
      .select({
        guildId: phraseLedger.guildId,
        written: phraseLedger.written,
        generation: phraseLedger.generation,
        backfillRequestedAt: phraseLedger.backfillRequestedAt,
      })
      .from(phraseLedger)
      .where(eq(phraseLedger.id, LEDGER_ID))
      .get();
    return Option.getOrElse(Option.fromUndefinedOr(found), () => EMPTY_LEDGER);
  }

  protected saveLedger(ledger: Ledger): void {
    this.db
      .insert(phraseLedger)
      .values({ id: LEDGER_ID, ...ledger })
      .onConflictDoUpdate({ target: phraseLedger.id, set: ledger })
      .run();
  }

  protected override countWrites(written: number): void {
    const ledger = this.ledgerOf();
    this.saveLedger({ ...ledger, written: ledger.written + written });
  }

  protected override recordPhrases(written: readonly ExtractedPhrases[]): void {
    this.uses.record(written);
  }

  protected forgetStats(): void {
    this.db.delete(phraseStats).where(gte(phraseStats.computedAt, NEVER)).run();
    const ledger = this.ledgerOf();
    this.saveLedger({ ...ledger, generation: ledger.generation + NEXT_GENERATION });
  }

  protected override forgetPhrases(column: PhraseColumn, values: readonly string[]): void {
    this.forgetStats();
    this.uses.forget(column, values);
  }

  public unphrased(now: number, limit: number): readonly UnphrasedMessage[] {
    return this.db
      .select({ ...SEALED_COLUMNS, authorId: guildMessage.authorId })
      .from(guildMessage)
      .where(and(eq(guildMessage.phrases, "pending"), inWindow(now)))
      .orderBy(desc(guildMessage.createdAt))
      .limit(limit)
      .all();
  }

  protected lookupStats(visibility: string, now: number): PhraseStatsLookup {
    const { written } = this.ledgerOf();
    const fresh = Option.fromUndefinedOr(
      this.db.select().from(phraseStats).where(eq(phraseStats.visibility, visibility)).get(),
    ).pipe(
      Option.filter(
        (cached) =>
          written - cached.written < REFRESH_AFTER_WRITES &&
          now - cached.computedAt < REFRESH_AFTER_MS,
      ),
    );
    return Option.match(fresh, {
      onNone: (): PhraseStatsLookup => ({ status: "stale" }),
      onSome: ({ body }): PhraseStatsLookup => ({ status: "fresh", body }),
    });
  }

  protected claimBackfill(guildId: string, now: number): boolean {
    const ledger = this.ledgerOf();
    const due =
      now - ledger.backfillRequestedAt >= BACKFILL_RETRY_MS &&
      Array.isReadonlyArrayNonEmpty(this.unphrased(now, PREVIOUS_MESSAGES));
    if (due) {
      this.saveLedger({ ...ledger, guildId, backfillRequestedAt: now });
    }
    return due;
  }

  public phraseTally(channelIds: readonly string[], now: number): PhraseTally {
    const ledger = this.ledgerOf();
    const channels = new Set(channelIds);
    const rows = this.db
      .select({
        phrase: phraseUse.phrase,
        common: phraseUse.common,
        channelId: phraseUse.channelId,
        authorId: phraseUse.authorId,
        uses: count(),
        lastUsedAt: max(phraseUse.createdAt),
      })
      .from(phraseUse)
      .where(gte(phraseUse.createdAt, now - PHRASE_WINDOW_MS))
      .groupBy(phraseUse.phrase, phraseUse.common, phraseUse.channelId, phraseUse.authorId)
      .all();
    const totals = pipe(
      rows,
      Array.filter(({ channelId }) => channels.has(channelId)),
      phraseTotals,
    );
    return {
      written: ledger.written,
      generation: ledger.generation,
      candidates: pipe(
        totals,
        Array.filter(({ uses, people }) => uses >= MIN_USES && people >= MIN_PEOPLE),
      ),
      presence: pipe(
        totals,
        Array.filter(({ uses }) => uses >= PRESENT_USES),
        (present) => Array.sort(present, byUsesDescending),
        Array.take(PRESENCE_LIMIT),
        Array.map(({ common }) => common),
      ),
    };
  }

  public phraseExamples(
    phrases: readonly string[],
    channelIds: readonly string[],
  ): readonly PhraseExample[] {
    return pipe(
      phrases,
      Array.map((phrase) => {
        const messageIds = pipe(
          this.uses.recent({ phrase, channelIds, scan: EXAMPLE_SCAN }),
          Array.take(EXAMPLES_PER_PHRASE),
          Array.map(({ messageId }) => messageId),
        );
        return { phrase, messageIds };
      }),
    );
  }

  public savePhraseStats(visibility: string, { generation, ...stats }: SavedStats): void {
    if (this.ledgerOf().generation !== generation) {
      return;
    }
    this.db
      .insert(phraseStats)
      .values({ visibility, ...stats })
      .onConflictDoUpdate({ target: phraseStats.visibility, set: stats })
      .run();
  }

  protected previousOf(message: SealedMessage): readonly SealedMessage[] {
    return this.db
      .select(SEALED_COLUMNS)
      .from(guildMessage)
      .where(
        and(
          eq(guildMessage.channelId, message.channelId),
          lt(guildMessage.createdAt, message.createdAt),
        ),
      )
      .orderBy(desc(guildMessage.createdAt))
      .limit(PREVIOUS_MESSAGES)
      .all();
  }

  public phraseContexts(messageIds: readonly string[]): readonly PhraseContext[] {
    return pipe(
      Array.chunksOf(messageIds, BOUND_LIMIT),
      Array.flatMap((chunk) =>
        pipe(
          this.db
            .select(SEALED_COLUMNS)
            .from(guildMessage)
            .where(inArray(guildMessage.id, [...chunk]))
            .all(),
          Array.map((message) => ({
            messageId: message.id,
            messages: [...this.previousOf(message), message],
          })),
        ),
      ),
    );
  }

  protected markExtracted(messageIds: readonly string[]): ReadonlySet<string> {
    return pipe(
      Array.chunksOf(messageIds, BOUND_LIMIT),
      Array.flatMap((chunk) =>
        this.db
          .update(guildMessage)
          .set({ phrases: "extracted" })
          .where(inArray(guildMessage.id, [...chunk]))
          .returning({ id: guildMessage.id })
          .all(),
      ),
      Array.map(({ id }) => id),
      (ids) => new Set(ids),
    );
  }
}
