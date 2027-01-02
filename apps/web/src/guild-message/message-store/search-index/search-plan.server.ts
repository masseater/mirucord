import { and, asc, desc, inArray, isNotNull, lt } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import { Array, Effect, Number, Option, Order, pipe } from "effect";

import { guildQuery } from "#/guild-message/guild-database.server.ts";
import type { InGuild } from "#/guild-message/guild-database.server.ts";
import { guildMessage } from "#/guild-message/guild-message.schema.ts";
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
  searchInvalid,
} from "#/guild-message/search-state/index.server.ts";
import type { Range, Segment } from "#/guild-message/search-state/index.server.ts";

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
/** @hime5 web.shared.guild-message.api.search-plan-server.first-row */
const FIRST_ROW = 0;

/** @hime5 web.shared.guild-message.api.search-plan-server.nothing-pending */
const NOTHING_PENDING = 0;

/** @hime5 web.shared.guild-message.api.search-plan-server.row-step */
const ROW_STEP = 1;

/** @hime5 web.shared.guild-message.api.search-plan-server.lookahead */
const LOOKAHEAD = 1;

/** @hime5 web.shared.guild-message.api.search-plan-server.newest-stamp */
const NEWEST_STAMP = -1;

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

const rowsIn = (range: Range): InGuild<readonly PieceRow[]> => {
  const indexedInRange = and(inRange(range), isNotNull(guildMessage.tokens));
  return guildQuery((db) =>
    db
      .select(PIECE_COLUMNS)
      .from(guildMessage)
      .where(indexedInRange)
      .orderBy(...NEWEST_FIRST),
  ).pipe(Effect.map(toPieceRows));
};

const cutIndex = (oldestFirst: readonly PieceRow[]): Option.Option<number> =>
  pipe(
    oldestFirst,
    Array.findFirstIndex(
      (row, index) =>
        index >= PIECE_TARGET &&
        row.createdAt !==
          Option.getOrElse(Option.fromUndefinedOr(oldestFirst[index - ROW_STEP]), () => row)
            .createdAt,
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
        const boundary = Option.fromUndefinedOr(oldestFirst[cut]).pipe(
          Option.map(({ createdAt }) => createdAt),
          Option.getOrElse(() => range.from),
        );
        return [
          {
            range: { from: range.from, to: Option.some(boundary) },
            rows: Array.reverse(oldestFirst.slice(FIRST_ROW, cut)),
          },
          ...splitPieces({ from: boundary, to: range.to }, Array.reverse(oldestFirst.slice(cut))),
        ];
      },
    }),
  );
};

const closedEnd = (stamps: readonly number[]): Option.Option<number> =>
  Option.fromUndefinedOr(stamps.at(NEWEST_STAMP)).pipe(
    Option.filter((tail) => stamps.length > PIECE_TARGET && tail !== stamps[FIRST_ROW]),
  );

const uncoveredStamps = (
  sealed: readonly Segment[],
  condition: SQL,
): InGuild<Option.Option<PieceSpec>> =>
  guildQuery((db) =>
    db
      .select({ createdAt: guildMessage.createdAt })
      .from(guildMessage)
      .where(and(condition, isNotNull(guildMessage.tokens)))
      .orderBy(asc(guildMessage.createdAt))
      .limit(PIECE_TARGET + LOOKAHEAD),
  ).pipe(
    Effect.flatMap((rows) => {
      const stamps = pipe(
        rows,
        Array.map(({ createdAt }) => createdAt),
      );
      if (Array.isReadonlyArrayEmpty(stamps)) {
        return Effect.succeedNone;
      }
      const range: Range = { from: uncoveredFrom(sealed), to: closedEnd(stamps) };
      return rowsIn(range).pipe(Effect.map((pieceRows) => Option.some({ range, rows: pieceRows })));
    }),
  );

const uncoveredPiece = (sealed: readonly Segment[]): InGuild<Option.Option<PieceSpec>> =>
  Option.match(uncoveredCondition(sealed), {
    onNone: () => Effect.succeedNone,
    onSome: (condition) => uncoveredStamps(sealed, condition),
  });

const overdueNames = (sealed: readonly Segment[], now: number): InGuild<ReadonlySet<string>> => {
  const names = segmentNames(sealed);
  if (Array.isReadonlyArrayEmpty(names)) {
    return Effect.succeed(new Set());
  }
  return guildQuery((db) =>
    db
      .selectDistinct({ segment: searchInvalid.segment })
      .from(searchInvalid)
      .where(
        and(
          lt(searchInvalid.since, now - PURGE_AFTER_MS),
          inArray(searchInvalid.segment, [...names]),
        ),
      ),
  ).pipe(
    Effect.map(
      (rows): ReadonlySet<string> =>
        new Set(
          pipe(
            rows,
            Array.map(({ segment }) => segment),
          ),
        ),
    ),
  );
};

/** @hime5 web.shared.guild-message.api.search-plan-server.ranked-segment */
type RankedSegment = Readonly<{ segment: Segment; pending: number }>;

const byPendingDesc = Order.mapInput(
  Order.flip(Number.Order),
  ({ pending }: RankedSegment) => pending,
);

const stalestTarget = (sealed: readonly Segment[], now: number): InGuild<Option.Option<Segment>> =>
  Effect.all(
    {
      overdue: overdueNames(sealed, now),
      ranked: Effect.forEach(
        sealed,
        (segment) =>
          searchLedger
            .count({ condition: staleCondition(segment), limit: RECENT_LIMIT })
            .pipe(Effect.map((pending) => ({ segment, pending }))),
        { concurrency: 1 },
      ),
    },
    { concurrency: 1 },
  ).pipe(
    Effect.map(({ overdue, ranked }) => {
      const due = pipe(
        ranked,
        Array.filter(
          ({ segment, pending }) => pending > NOTHING_PENDING || overdue.has(segment.name),
        ),
      );
      return Option.map(Array.head(Array.sort(due, byPendingDesc)), ({ segment }) => segment);
    }),
  );

const rebuildOf = (segment: Segment): InGuild<Plan> =>
  rowsIn(rangeOf(segment)).pipe(
    Effect.map((rows): Plan => ({
      status: "rebuild",
      replaced: [segment],
      pieces: splitPieces(rangeOf(segment), rows),
    })),
  );

const rebuildPlan = (sealed: readonly Segment[], now: number): InGuild<Plan> =>
  uncoveredPiece(sealed).pipe(
    Effect.flatMap((found) => {
      const uncovered = found.pipe(
        Option.filter(
          ({ rows }) => Array.isReadonlyArrayEmpty(sealed) || rows.length > RECENT_LIMIT,
        ),
      );
      return Option.match(uncovered, {
        onSome: (piece) =>
          Effect.succeed<Plan>({ status: "rebuild", replaced: [], pieces: [piece] }),
        onNone: () =>
          stalestTarget(sealed, now).pipe(
            Effect.flatMap(
              Option.match({
                onNone: () => Effect.succeed(RECENT_ONLY),
                onSome: rebuildOf,
              }),
            ),
          ),
      });
    }),
  );

const planOf = (now: number): InGuild<Plan> =>
  searchLedger.segments.pipe(
    Effect.map(sealedOf),
    Effect.flatMap((sealed) =>
      Effect.all(
        {
          pending: searchLedger.count({
            condition: pendingCondition(sealed),
            limit: RECENT_LIMIT + LOOKAHEAD,
          }),
          overdue: overdueNames(sealed, now),
        },
        { concurrency: 1 },
      ).pipe(
        Effect.flatMap(({ pending, overdue }) => {
          if (pending <= RECENT_LIMIT && overdue.size === NOTHING_PENDING) {
            return Effect.succeed(RECENT_ONLY);
          }
          return rebuildPlan(sealed, now);
        }),
      ),
    ),
  );

const recentRows = (sealed: readonly Segment[]): InGuild<readonly PieceRow[]> =>
  guildQuery((db) =>
    db
      .select(PIECE_COLUMNS)
      .from(guildMessage)
      .where(pendingCondition(sealed))
      .orderBy(...NEWEST_FIRST)
      .limit(RECENT_MAX),
  ).pipe(Effect.map(toPieceRows));

/** @hime5 web.shared.guild-message.api.search-plan-server.search-planner */
export type SearchPlanner = Readonly<{
  plan: (now: number) => InGuild<Plan>;
  recentRows: (sealed: readonly Segment[]) => InGuild<readonly PieceRow[]>;
}>;

export const searchPlanner: SearchPlanner = { plan: planOf, recentRows };
