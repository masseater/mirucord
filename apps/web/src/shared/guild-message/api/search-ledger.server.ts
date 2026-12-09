import { and, asc, count, gt, gte, inArray, isNotNull, lt, max, or } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import { Array, Option, pipe } from "effect";

import { rowChunks } from "#/shared/guild-message/api/bound-chunks.server";
import type { TrackedRow } from "#/shared/guild-message/api/store-types";
import { guildMessage } from "#/shared/guild-message/model/guild-message.schema";
import { searchInvalid, searchSegment } from "#/shared/guild-message/model/search-segment.schema";

/** @hime5 web.shared.guild-message.api.search-ledger-server.earliest */
export const EARLIEST = 0;
/** @hime5 web.shared.guild-message.api.search-ledger-server.none */
const NONE = 0;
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

const segmentsOf = (db: DrizzleSqliteDODatabase): readonly Segment[] =>
  db.select().from(searchSegment).orderBy(asc(searchSegment.fromCreatedAt)).all();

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
  Option.getOrElse(Option.flatten(coveredUpTo(sealed)), () => EARLIEST);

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

const countWhere = (db: DrizzleSqliteDODatabase, { condition, limit }: Counting): number => {
  const bounded = db
    .select({ id: guildMessage.id })
    .from(guildMessage)
    .where(condition)
    .limit(limit)
    .as("bounded");
  const counted = db.select({ rows: count() }).from(bounded).get();
  return Option.match(Option.fromUndefinedOr(counted), {
    onNone: () => NONE,
    onSome: ({ rows }) => rows,
  });
};

const latestVersionWhere = (db: DrizzleSqliteDODatabase, condition: Option.Option<SQL>): number => {
  const query = db.select({ latest: max(guildMessage.version) }).from(guildMessage);
  const found = Option.match(condition, {
    onNone: () => query.get(),
    onSome: (where) => query.where(where).get(),
  });
  return Option.getOrElse(
    Option.flatMap(Option.fromUndefinedOr(found), ({ latest }) => Option.fromNullOr(latest)),
    () => NO_VERSION,
  );
};

const ordinalIn = (segment: Segment, id: string): Option.Option<Position> =>
  Option.liftPredicate(segment.ids.indexOf(id), (ordinal) => ordinal >= NONE).pipe(
    Option.map((ordinal) => ({ segment: segment.name, ordinal })),
  );

const homeOf = (sealed: readonly Segment[], row: TrackedRow): Option.Option<Segment> =>
  pipe(
    sealed,
    Array.findFirst((segment) => covers(rangeOf(segment), row.createdAt)),
    Option.filter((segment) => row.version <= segment.builtThrough),
  );

const positionsOf = (
  db: DrizzleSqliteDODatabase,
  rows: readonly TrackedRow[],
): readonly Position[] => {
  const segments = segmentsOf(db);
  const sealed = sealedOf(segments);
  const recent = recentOf(segments);
  return pipe(
    rows,
    Array.flatMap((row) =>
      Option.toArray(
        Option.match(homeOf(sealed, row), {
          onSome: (segment) => ordinalIn(segment, row.id),
          onNone: () => recent.pipe(Option.flatMap((segment) => ordinalIn(segment, row.id))),
        }),
      ),
    ),
  );
};

const invalidate = (
  db: DrizzleSqliteDODatabase,
  positions: readonly Position[],
  now: number,
): boolean => {
  const rows = pipe(
    positions,
    Array.map(({ segment, ordinal }) => ({ segment, ordinal, since: now })),
  );
  for (const chunk of rowChunks(rows)) {
    db.insert(searchInvalid)
      .values([...chunk])
      .onConflictDoNothing()
      .run();
  }
  return Array.isReadonlyArrayNonEmpty(positions);
};

const dropSegments = (db: DrizzleSqliteDODatabase, segments: readonly Segment[]): void => {
  const names = pipe(
    segments,
    Array.map(({ name }) => name),
  );
  if (Array.isReadonlyArrayNonEmpty(names)) {
    db.delete(searchSegment)
      .where(inArray(searchSegment.name, [...names]))
      .run();
    db.delete(searchInvalid)
      .where(inArray(searchInvalid.segment, [...names]))
      .run();
  }
};

export const segmentNames = (segments: readonly Segment[]): readonly string[] =>
  pipe(
    segments,
    Array.map(({ name }) => name),
  );

const invalidSince = (
  db: DrizzleSqliteDODatabase,
  names: readonly string[],
): Option.Option<number> => {
  if (Array.isReadonlyArrayEmpty(names)) {
    return Option.none();
  }
  const oldest = db
    .select({ since: searchInvalid.since })
    .from(searchInvalid)
    .where(inArray(searchInvalid.segment, [...names]))
    .orderBy(asc(searchInvalid.since))
    .get();
  return Option.map(Option.fromUndefinedOr(oldest), ({ since }) => since);
};

/** @hime5 web.shared.guild-message.api.search-ledger-server.search-ledger */
export type SearchLedger = Readonly<{
  segments: () => readonly Segment[];
  count: (counting: Counting) => number;
  latestVersion: () => number;
  nextVersion: () => number;
  latestPending: (sealed: readonly Segment[]) => number;
  positions: (rows: readonly TrackedRow[]) => readonly Position[];
  invalidate: (positions: readonly Position[], now: number) => boolean;
  oldestInvalid: (names: readonly string[]) => Option.Option<number>;
  drop: (segments: readonly Segment[]) => void;
}>;

export const searchLedger = (db: DrizzleSqliteDODatabase): SearchLedger => ({
  segments: (): readonly Segment[] => segmentsOf(db),
  count: (counting: Counting): number => countWhere(db, counting),
  latestVersion: (): number => latestVersionWhere(db, Option.none()),
  nextVersion: (): number => latestVersionWhere(db, Option.none()) + NEXT_VERSION,
  latestPending: (sealed: readonly Segment[]): number =>
    latestVersionWhere(db, Option.some(pendingCondition(sealed))),
  positions: (rows: readonly TrackedRow[]): readonly Position[] => positionsOf(db, rows),
  invalidate: (positions: readonly Position[], now: number): boolean =>
    invalidate(db, positions, now),
  oldestInvalid: (names: readonly string[]): Option.Option<number> => invalidSince(db, names),
  drop: (segments: readonly Segment[]): void => {
    dropSegments(db, segments);
  },
});
