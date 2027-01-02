import { and, count, desc, eq, gte, max } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import { Array, Duration, Effect, Option, Order, pipe } from "effect";

import { guildQuery } from "#/guild-message/guild-database.server.ts";
import type { InGuild } from "#/guild-message/guild-database.server.ts";
import { guildMessage, SEALED_COLUMNS } from "#/guild-message/guild-message.schema.ts";
import { PHRASE_WINDOW_DAYS } from "#/guild-message/phrases.server.ts";
import type { PhraseTally, UnphrasedMessage } from "#/guild-message/store-types.ts";

import { phraseLedger } from "./phrase-ledger.schema.ts";
import { phraseTotals } from "./phrase-totals.ts";
import type { TallyRow } from "./phrase-totals.ts";
import { phraseUse } from "./phrase-use.schema.ts";

/** @hime5 web.shared.guild-message.api.phrase-ledger-server.ledger */
export type Ledger = Readonly<{
  guildId: string | null;
  written: number;
  generation: number;
  backfillRequestedAt: number;
}>;

/** @hime5 web.shared.guild-message.api.phrase-ledger-server.ledger-id */
const LEDGER_ID = 1;
/** @hime5 web.shared.guild-message.api.phrase-ledger-server.nothing-written */
const NOTHING_WRITTEN = 0;
/** @hime5 web.shared.guild-message.api.phrase-ledger-server.never */
const NEVER = 0;
const byUsesDescending = Order.flip(
  Order.mapInput(Order.Number, ({ uses }: Readonly<{ uses: number }>) => uses),
);
/** @hime5 web.shared.guild-message.api.phrase-ledger-server.min-uses */
const MIN_USES = 5;
/** @hime5 web.shared.guild-message.api.phrase-ledger-server.min-people */
const MIN_PEOPLE = 3;
/** @hime5 web.shared.guild-message.api.phrase-ledger-server.present-uses */
const PRESENT_USES = 2;
/** @hime5 web.shared.guild-message.api.phrase-ledger-server.presence-limit */
const PRESENCE_LIMIT = 500;
/** @hime5 web.shared.guild-message.api.phrase-ledger-server.phrase-window-ms */
const PHRASE_WINDOW_MS = Duration.toMillis(Duration.days(PHRASE_WINDOW_DAYS));

const EMPTY_LEDGER: Ledger = {
  guildId: Option.getOrNull(Option.none<string>()),
  written: NOTHING_WRITTEN,
  generation: NOTHING_WRITTEN,
  backfillRequestedAt: NEVER,
};

const inWindow = (now: number): SQL => gte(guildMessage.createdAt, now - PHRASE_WINDOW_MS);

/** @hime5 web.shared.guild-message.api.phrase-ledger-server.ledger-columns */
const LEDGER_COLUMNS = {
  guildId: phraseLedger.guildId,
  written: phraseLedger.written,
  generation: phraseLedger.generation,
  backfillRequestedAt: phraseLedger.backfillRequestedAt,
};

const ledgerOf: InGuild<Ledger> = guildQuery((db) =>
  db.select(LEDGER_COLUMNS).from(phraseLedger).where(eq(phraseLedger.id, LEDGER_ID)).get(),
).pipe(Effect.map((found) => Option.getOrElse(Option.fromUndefinedOr(found), () => EMPTY_LEDGER)));

const saveLedger = (ledger: Ledger): InGuild<void> =>
  guildQuery((db) =>
    db
      .insert(phraseLedger)
      .values({ id: LEDGER_ID, ...ledger })
      .onConflictDoUpdate({ target: phraseLedger.id, set: ledger }),
  );

const updateLedger = (change: (ledger: Ledger) => Ledger): InGuild<void> =>
  ledgerOf.pipe(Effect.flatMap((ledger) => saveLedger(change(ledger))));

const unphrasedOf = (now: number, limit: number): InGuild<readonly UnphrasedMessage[]> =>
  guildQuery((db) =>
    db
      .select({ ...SEALED_COLUMNS, authorId: guildMessage.authorId })
      .from(guildMessage)
      .where(and(eq(guildMessage.phrases, "pending"), inWindow(now)))
      .orderBy(desc(guildMessage.createdAt))
      .limit(limit),
  );

const tallyOf = (
  ledger: Ledger,
  rows: readonly TallyRow[],
  channelIds: readonly string[],
): PhraseTally => {
  const channels = new Set(channelIds);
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
};

const tallyRows = (now: number): InGuild<readonly TallyRow[]> =>
  guildQuery((db) =>
    db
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
      .groupBy(phraseUse.phrase, phraseUse.common, phraseUse.channelId, phraseUse.authorId),
  );

/** @hime5 web.shared.guild-message.api.phrase-ledger-server.phrase-ledger-store */
export type PhraseLedgerStore = Readonly<{
  of: InGuild<Ledger>;
  save: (ledger: Ledger) => InGuild<void>;
  update: (change: (ledger: Ledger) => Ledger) => InGuild<void>;
  unphrased: (now: number, limit: number) => InGuild<readonly UnphrasedMessage[]>;
  tally: (channelIds: readonly string[], now: number) => InGuild<PhraseTally>;
}>;

export const phraseLedgerStore: PhraseLedgerStore = {
  of: ledgerOf,
  save: saveLedger,
  update: updateLedger,
  unphrased: unphrasedOf,
  tally: (channelIds, now) =>
    Effect.all({ ledger: ledgerOf, rows: tallyRows(now) }, { concurrency: 1 }).pipe(
      Effect.map(({ ledger, rows }) => tallyOf(ledger, rows, channelIds)),
    ),
};
