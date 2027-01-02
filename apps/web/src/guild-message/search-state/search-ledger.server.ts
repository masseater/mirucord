import { and, asc, count, gt, gte, inArray, isNotNull, lt, max, or } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import { Array, Effect, Option, pipe } from "effect";

import { rowChunks } from "#/guild-message/bound-chunks.server.ts";
import { guildQuery } from "#/guild-message/guild-database.server.ts";
import type { InGuild } from "#/guild-message/guild-database.server.ts";
import { guildMessage } from "#/guild-message/guild-message.schema.ts";
import type { TrackedRow } from "#/guild-message/store-types.ts";

import { searchInvalid, searchSegment } from "./search-segment.schema.ts";

/** @hime5 web.shared.guild-message.api.search-ledger-server.earliest */
export const EARLIEST = 0;
/** @hime5 web.shared.guild-message.api.search-ledger-server.no-messages */
const NO_MESSAGES = 0;

/** @hime5 web.shared.guild-message.api.search-ledger-server.first-ordinal */
const FIRST_ORDINAL = 0;

/** @hime5 web.shared.guild-message.api.search-ledger-server.no-version */
const NO_VERSION = 0;
/** @hime5 web.shared.guild-message.api.search-ledger-server.next-version */
const NEXT_VERSION = 1;

export type Segment = typeof searchSegment.$inferSelect;

/** @hime5 web.shared.guild-message.api.search-ledger-server.position */
export type Position = Readonly<{ segment: string; ordinal: number }>;

/** @hime5 web.shared.guild-message.api.search-ledger-server.range */
export type Range = Readonly<{ from: number; to: Option.Option<number> }>;

const covers = ({ from, to }: Range, createdAt: number): boolean =>
  createdAt >= from &&
  Option.match(to, { onNone: () => true, onSome: (upper) => createdAt < upper });

export const rangeOf = (segment: Segment): Range => ({
  from: segment.fromCreatedAt,
  to: Option.fromNullOr(segment.toCreatedAt),
});

export const inRange = ({ from, to }: Range): SQL => {
  const lower = gte(guildMessage.createdAt, from);
  return Option.match(to, {
    onNone: () => lower,
    onSome: (upper) => and(lower, lt(guildMessage.createdAt, upper)) ?? lower,
  });
};

const segmentsOf: InGuild<readonly Segment[]> = guildQuery((db) =>
  db.select().from(searchSegment).orderBy(asc(searchSegment.fromCreatedAt)),
);

export const sealedOf = (segments: readonly Segment[]): readonly Segment[] =>
  pipe(
    segments,
    Array.filter(({ kind }) => kind === "sealed"),
  );

export const recentOf = (segments: readonly Segment[]): Option.Option<Segment> =>
  pipe(
    segments,
    Array.findFirst(({ kind }) => kind === "recent"),
  );

const coveredUpTo = (sealed: readonly Segment[]): Option.Option<Option.Option<number>> =>
  Option.map(Array.last(sealed), (segment) => rangeOf(segment).to);

export const uncoveredCondition = (sealed: readonly Segment[]): Option.Option<SQL> =>
  Option.match(coveredUpTo(sealed), {
    onNone: () => Option.some(gte(guildMessage.createdAt, EARLIEST)),
    onSome: Option.map((bound) => gte(guildMessage.createdAt, bound)),
  });

export const uncoveredFrom = (sealed: readonly Segment[]): number =>
  coveredUpTo(sealed).pipe(
    Option.flatten,
    Option.getOrElse(() => EARLIEST),
  );

export const staleCondition = (segment: Segment): SQL =>
  and(inRange(rangeOf(segment)), gt(guildMessage.version, segment.builtThrough)) ??
  inRange(rangeOf(segment));

export const pendingCondition = (sealed: readonly Segment[]): SQL => {
  const indexed = isNotNull(guildMessage.tokens);
  const stale = [
    ...pipe(
      sealed,
      Array.map((segment) => staleCondition(segment)),
    ),
    ...Option.toArray(uncoveredCondition(sealed)),
  ];
  return and(indexed, or(...stale)) ?? indexed;
};

/** @hime5 web.shared.guild-message.api.search-ledger-server.counting */
export type Counting = Readonly<{ condition: SQL; limit: number }>;

const countWhere = ({ condition, limit }: Counting): InGuild<number> =>
  guildQuery((db) => {
    const bounded = db
      .select({ id: guildMessage.id })
      .from(guildMessage)
      .where(condition)
      .limit(limit)
      .as("bounded");
    return db.select({ rows: count() }).from(bounded).get();
  }).pipe(
    Effect.map((counted) =>
      Option.match(Option.fromUndefinedOr(counted), {
        onNone: () => NO_MESSAGES,
        onSome: ({ rows }) => rows,
      }),
    ),
  );

const latestVersionWhere = (condition: Option.Option<SQL>): InGuild<number> =>
  guildQuery((db) => {
    const query = db.select({ latest: max(guildMessage.version) }).from(guildMessage);
    return Option.match(condition, {
      onNone: () => query.get(),
      onSome: (where) => query.where(where).get(),
    });
  }).pipe(
    Effect.map((found) =>
      Option.fromUndefinedOr(found).pipe(
        Option.flatMap(({ latest }) => Option.fromNullOr(latest)),
        Option.getOrElse(() => NO_VERSION),
      ),
    ),
  );

const ordinalIn = (segment: Segment, id: string): Option.Option<Position> =>
  Option.liftPredicate(segment.ids.indexOf(id), (ordinal) => ordinal >= FIRST_ORDINAL).pipe(
    Option.map((ordinal) => ({ segment: segment.name, ordinal })),
  );

const homeOf = (sealed: readonly Segment[], row: TrackedRow): Option.Option<Segment> =>
  pipe(
    sealed,
    Array.findFirst((segment) => covers(rangeOf(segment), row.createdAt)),
    Option.filter((segment) => row.version <= segment.builtThrough),
  );

const positionsIn = (
  segments: readonly Segment[],
  rows: readonly TrackedRow[],
): readonly Position[] => {
  const sealed = sealedOf(segments);
  const recent = recentOf(segments);
  return pipe(
    rows,
    Array.flatMap((row) =>
      homeOf(sealed, row).pipe(
        Option.match({
          onSome: (segment) => ordinalIn(segment, row.id),
          onNone: () => recent.pipe(Option.flatMap((segment) => ordinalIn(segment, row.id))),
        }),
        Option.toArray,
      ),
    ),
  );
};

const invalidate = (positions: readonly Position[], now: number): InGuild<boolean> => {
  const rows = pipe(
    positions,
    Array.map(({ segment, ordinal }) => ({ segment, ordinal, since: now })),
  );
  return Effect.forEach(
    rowChunks(rows),
    (chunk) =>
      guildQuery((db) =>
        db
          .insert(searchInvalid)
          .values([...chunk])
          .onConflictDoNothing(),
      ),
    { concurrency: 1, discard: true },
  ).pipe(Effect.as(Array.isReadonlyArrayNonEmpty(positions)));
};

const dropSegments = (segments: readonly Segment[]): InGuild<void> => {
  const names = pipe(
    segments,
    Array.map(({ name }) => name),
  );
  if (Array.isReadonlyArrayEmpty(names)) {
    return Effect.void;
  }
  return Effect.all(
    [
      guildQuery((db) => db.delete(searchSegment).where(inArray(searchSegment.name, [...names]))),
      guildQuery((db) =>
        db.delete(searchInvalid).where(inArray(searchInvalid.segment, [...names])),
      ),
    ],
    { concurrency: 1, discard: true },
  );
};

export const segmentNames = (segments: readonly Segment[]): readonly string[] =>
  pipe(
    segments,
    Array.map(({ name }) => name),
  );

const invalidSince = (names: readonly string[]): InGuild<Option.Option<number>> => {
  if (Array.isReadonlyArrayEmpty(names)) {
    return Effect.succeedNone;
  }
  return guildQuery((db) =>
    db
      .select({ since: searchInvalid.since })
      .from(searchInvalid)
      .where(inArray(searchInvalid.segment, [...names]))
      .orderBy(asc(searchInvalid.since))
      .get(),
  ).pipe(Effect.map((oldest) => Option.map(Option.fromUndefinedOr(oldest), ({ since }) => since)));
};

/** @hime5 web.shared.guild-message.api.search-ledger-server.search-ledger */
export type SearchLedger = Readonly<{
  segments: InGuild<readonly Segment[]>;
  count: (counting: Counting) => InGuild<number>;
  latestVersion: InGuild<number>;
  nextVersion: InGuild<number>;
  latestPending: (sealed: readonly Segment[]) => InGuild<number>;
  positions: (rows: readonly TrackedRow[]) => InGuild<readonly Position[]>;
  invalidate: (positions: readonly Position[], now: number) => InGuild<boolean>;
  oldestInvalid: (names: readonly string[]) => InGuild<Option.Option<number>>;
  drop: (segments: readonly Segment[]) => InGuild<void>;
}>;

export const searchLedger: SearchLedger = {
  segments: segmentsOf,
  count: countWhere,
  latestVersion: latestVersionWhere(Option.none()),
  nextVersion: latestVersionWhere(Option.none()).pipe(
    Effect.map((latest) => latest + NEXT_VERSION),
  ),
  latestPending: (sealed) => latestVersionWhere(Option.some(pendingCondition(sealed))),
  positions: (rows) => segmentsOf.pipe(Effect.map((segments) => positionsIn(segments, rows))),
  invalidate,
  oldestInvalid: invalidSince,
  drop: dropSegments,
};
