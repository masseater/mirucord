import { and, asc, desc, inArray, isNotNull, lt } from "drizzle-orm";
import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import { Array, Number, Option, Order, pipe } from "effect";

import {
  inRange,
  pendingCondition,
  rangeOf,
  sealedOf,
  segmentNames,
  searchLedger,
  staleCondition,
  uncoveredCondition,
  uncoveredFrom,
} from "#/shared/guild-message/api/search-ledger.server";
import type { Range, Segment } from "#/shared/guild-message/api/search-ledger.server";
import { guildMessage } from "#/shared/guild-message/model/guild-message.schema";
import { searchInvalid } from "#/shared/guild-message/model/search-segment.schema";

/** @hime5 web.shared.guild-message.api.search-plan-server.recent-limit */
const RECENT_LIMIT = 500;
/** @hime5 web.shared.guild-message.api.search-plan-server.recent-max */
const RECENT_MAX = 2000;
/** @hime5 web.shared.guild-message.api.search-plan-server.piece-target */
const PIECE_TARGET = 12_000;
/** @hime5 web.shared.guild-message.api.search-plan-server.split-above */
const SPLIT_ABOVE = 18_000;
/** @hime5 web.shared.guild-message.api.search-plan-server.purge-after-ms */
export const PURGE_AFTER_MS = 3_600_000;
/** @hime5 web.shared.guild-message.api.search-plan-server.none */
const NONE = 0;
/** @hime5 web.shared.guild-message.api.search-plan-server.next */
const NEXT = 1;
/** @hime5 web.shared.guild-message.api.search-plan-server.last */
const LAST = -1;

/** @hime5 web.shared.guild-message.api.search-plan-server.piece-row */
export type PieceRow = Readonly<{
  id: string;
  channelId: string;
  createdAt: number;
  tokens: readonly number[];
}>;

/** @hime5 web.shared.guild-message.api.search-plan-server.piece-spec */
export type PieceSpec = Readonly<{ range: Range; rows: readonly PieceRow[] }>;

/** @hime5 web.shared.guild-message.api.search-plan-server.plan */
export type Plan =
  | Readonly<{ status: "rebuild"; replaced: readonly Segment[]; pieces: readonly PieceSpec[] }>
  | Readonly<{ status: "recentOnly" }>;

const RECENT_ONLY: Plan = { status: "recentOnly" };

/** @hime5 web.shared.guild-message.api.search-plan-server.piece-columns */
const PIECE_COLUMNS = {
  id: guildMessage.id,
  channelId: guildMessage.channelId,
  createdAt: guildMessage.createdAt,
  tokens: guildMessage.tokens,
};

/** @hime5 web.shared.guild-message.api.search-plan-server.newest-first */
const NEWEST_FIRST = [desc(guildMessage.createdAt), desc(guildMessage.id)];

/** @hime5 web.shared.guild-message.api.search-plan-server.loaded-row */
type LoadedRow = Readonly<{
  id: string;
  channelId: string;
  createdAt: number;
  tokens: readonly number[] | null;
}>;

const toPieceRows = (rows: readonly LoadedRow[]): readonly PieceRow[] =>
  pipe(
    rows,
    Array.map(({ id, channelId, createdAt, tokens }) => ({
      id,
      channelId,
      createdAt,
      tokens: Option.getOrElse(Option.fromNullOr(tokens), (): readonly number[] => []),
    })),
  );

const rowsIn = (db: DrizzleSqliteDODatabase, range: Range): readonly PieceRow[] => {
  const indexedInRange = and(inRange(range), isNotNull(guildMessage.tokens));
  return toPieceRows(
    db
      .select(PIECE_COLUMNS)
      .from(guildMessage)
      .where(indexedInRange)
      .orderBy(...NEWEST_FIRST)
      .all(),
  );
};

const cutIndex = (oldestFirst: readonly PieceRow[]): Option.Option<number> =>
  pipe(
    oldestFirst,
    Array.findFirstIndex(
      (row, index) =>
        index >= PIECE_TARGET &&
        row.createdAt !==
          Option.getOrElse(Option.fromUndefinedOr(oldestFirst[index - NEXT]), () => row).createdAt,
    ),
  );

const splitPieces = (range: Range, rows: readonly PieceRow[]): readonly PieceSpec[] => {
  const oldestFirst = Array.reverse(rows);
  return pipe(
    cutIndex(oldestFirst),
    Option.filter(() => rows.length > SPLIT_ABOVE),
    Option.match({
      onNone: (): readonly PieceSpec[] => [{ range, rows }],
      onSome: (cut): readonly PieceSpec[] => {
        const boundary = Option.getOrElse(
          Option.map(Option.fromUndefinedOr(oldestFirst[cut]), ({ createdAt }) => createdAt),
          () => range.from,
        );
        return [
          {
            range: { from: range.from, to: Option.some(boundary) },
            rows: Array.reverse(oldestFirst.slice(NONE, cut)),
          },
          ...splitPieces({ from: boundary, to: range.to }, Array.reverse(oldestFirst.slice(cut))),
        ];
      },
    }),
  );
};

const closedEnd = (stamps: readonly number[]): Option.Option<number> =>
  Option.fromUndefinedOr(stamps.at(LAST)).pipe(
    Option.filter((tail) => stamps.length > PIECE_TARGET && tail !== stamps[NONE]),
  );

const uncoveredPiece = (
  db: DrizzleSqliteDODatabase,
  sealed: readonly Segment[],
): Option.Option<PieceSpec> =>
  Option.flatMap(uncoveredCondition(sealed), (condition) => {
    const rows = db
      .select({ createdAt: guildMessage.createdAt })
      .from(guildMessage)
      .where(and(condition, isNotNull(guildMessage.tokens)))
      .orderBy(asc(guildMessage.createdAt))
      .limit(PIECE_TARGET + NEXT)
      .all();
    const stamps = pipe(
      rows,
      Array.map(({ createdAt }) => createdAt),
    );
    const range: Range = { from: uncoveredFrom(sealed), to: closedEnd(stamps) };
    return Option.map(
      Option.liftPredicate(stamps, Array.isReadonlyArrayNonEmpty),
      (): PieceSpec => ({ range, rows: rowsIn(db, range) }),
    );
  });

const overdueNames = (
  db: DrizzleSqliteDODatabase,
  sealed: readonly Segment[],
  now: number,
): ReadonlySet<string> => {
  const names = segmentNames(sealed);
  if (Array.isReadonlyArrayEmpty(names)) {
    return new Set();
  }
  const rows = db
    .selectDistinct({ segment: searchInvalid.segment })
    .from(searchInvalid)
    .where(
      and(
        lt(searchInvalid.since, now - PURGE_AFTER_MS),
        inArray(searchInvalid.segment, [...names]),
      ),
    )
    .all();
  return new Set(
    pipe(
      rows,
      Array.map(({ segment }) => segment),
    ),
  );
};

/** @hime5 web.shared.guild-message.api.search-plan-server.ranked-segment */
type RankedSegment = Readonly<{ segment: Segment; pending: number }>;

const byPendingDesc = Order.mapInput(
  Order.flip(Number.Order),
  ({ pending }: RankedSegment) => pending,
);

const stalestTarget = (
  db: DrizzleSqliteDODatabase,
  sealed: readonly Segment[],
  now: number,
): Option.Option<Segment> => {
  const overdue = overdueNames(db, sealed, now);
  const ledger = searchLedger(db);
  const ranked = pipe(
    sealed,
    Array.map((segment) => ({
      segment,
      pending: ledger.count({ condition: staleCondition(segment), limit: RECENT_LIMIT }),
    })),
    Array.filter(({ segment, pending }) => pending > NONE || overdue.has(segment.name)),
  );
  return Option.map(Array.head(Array.sort(ranked, byPendingDesc)), ({ segment }) => segment);
};

const rebuildOf = (db: DrizzleSqliteDODatabase, segment: Segment): Plan => ({
  status: "rebuild",
  replaced: [segment],
  pieces: splitPieces(rangeOf(segment), rowsIn(db, rangeOf(segment))),
});

const planOf = (db: DrizzleSqliteDODatabase, now: number): Plan => {
  const sealed = sealedOf(searchLedger(db).segments());
  const pending = searchLedger(db).count({
    condition: pendingCondition(sealed),
    limit: RECENT_LIMIT + NEXT,
  });
  if (pending <= RECENT_LIMIT && overdueNames(db, sealed, now).size === NONE) {
    return RECENT_ONLY;
  }
  const uncovered = uncoveredPiece(db, sealed).pipe(
    Option.filter(({ rows }) => Array.isReadonlyArrayEmpty(sealed) || rows.length > RECENT_LIMIT),
  );
  return Option.match(uncovered, {
    onSome: (piece): Plan => ({ status: "rebuild", replaced: [], pieces: [piece] }),
    onNone: () =>
      Option.match(stalestTarget(db, sealed, now), {
        onNone: () => RECENT_ONLY,
        onSome: (segment) => rebuildOf(db, segment),
      }),
  });
};

const recentRows = (db: DrizzleSqliteDODatabase, sealed: readonly Segment[]): readonly PieceRow[] =>
  toPieceRows(
    db
      .select(PIECE_COLUMNS)
      .from(guildMessage)
      .where(pendingCondition(sealed))
      .orderBy(...NEWEST_FIRST)
      .limit(RECENT_MAX)
      .all(),
  );

/** @hime5 web.shared.guild-message.api.search-plan-server.search-planner */
export type SearchPlanner = Readonly<{
  plan: (now: number) => Plan;
  recentRows: (sealed: readonly Segment[]) => readonly PieceRow[];
}>;

export const searchPlanner = (db: DrizzleSqliteDODatabase): SearchPlanner => ({
  plan: (now) => planOf(db, now),
  recentRows: (sealed) => recentRows(db, sealed),
});
