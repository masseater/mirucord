import { Array, Clock, Effect, Number, Option, pipe } from "effect";

import { archivedHits } from "#/shared/guild-message/api/search-archive-hits.server";
import { cachedBytes, withFileGate } from "#/shared/guild-message/api/search-cache.server";
import type { FileGate, FileRead } from "#/shared/guild-message/api/search-cache.server";
import {
  archiveKey,
  readHead,
  recentKey,
  shardKey,
} from "#/shared/guild-message/api/search-files.server";
import type { SearchHead, SegmentEntry } from "#/shared/guild-message/api/search-files.server";
import { loadPage, required } from "#/shared/guild-message/api/search-page.server";
import type { MissingFile } from "#/shared/guild-message/api/search-page.server";
import {
  allViews,
  invalidOf,
  matched,
  readShardSet,
} from "#/shared/guild-message/api/search-shard-set.server";
import type { ShardSet } from "#/shared/guild-message/api/search-shard-set.server";
import { decodeRecent, orderedHits } from "#/shared/guild-message/lib/search-query";
import type { RecentHits, SealedHits } from "#/shared/guild-message/lib/search-query";
import type { SealedEntry } from "#/shared/guild-message/lib/search-segment";

/** @hime5 web.shared.guild-message.api.search-messages-server.none */
const NONE = 0;
/** @hime5 web.shared.guild-message.api.search-messages-server.one-shard */
const ONE_SHARD = 1;

/** @hime5 web.shared.guild-message.api.search-messages-server.search-request */
export type SearchRequest = Readonly<{
  guildId: string;
  tokens: readonly number[];
  channelIds: readonly string[];
  offset: number;
  limit: number;
}>;

/** @hime5 web.shared.guild-message.api.search-messages-server.search-stats */
export type SearchStats = Readonly<{
  segments: number;
  filesRead: number;
  filesCached: number;
  bytesRead: number;
  headMs: number;
  indexMs: number;
  bodyMs: number;
}>;

/** @hime5 web.shared.guild-message.api.search-messages-server.search-result */
export type SearchResult = Readonly<{
  total: number;
  entries: readonly SealedEntry[];
  stats: SearchStats;
}>;

/** @hime5 web.shared.guild-message.api.search-messages-server.scope */
type Scope = Readonly<{
  request: SearchRequest;
  head: SearchHead;
  allowed: Option.Option<ReadonlySet<number>>;
}>;

type Scanned<Hits> = Readonly<{ hits: Hits; reads: readonly FileRead[] }>;

const ordinalsIn = (
  { request, head, allowed }: Scope,
  { segment, set }: Readonly<{ segment: string; set: ShardSet }>,
): readonly number[] => {
  const invalid = invalidOf({ head, segment });
  return matched({
    views: allViews({ set, tokens: request.tokens }),
    filter: { allowed, skipped: (ordinal) => invalid.has(ordinal) },
  });
};

const scanPiece = (
  scope: Scope,
  segment: SegmentEntry,
): Effect.Effect<Scanned<SealedHits>, MissingFile, FileGate> => {
  const { request } = scope;
  return readShardSet({
    tokens: request.tokens,
    shardCount: segment.shards,
    keyOf: (shard) => shardKey({ guildId: request.guildId, segment: segment.name, shard }),
  }).pipe(
    Effect.map(({ set, reads }) => ({
      hits: {
        segment: segment.name,
        from: segment.from,
        ordinals: ordinalsIn(scope, { segment: segment.name, set }),
      },
      reads,
    })),
  );
};

const scanRecent = (
  scope: Scope,
  segment: SegmentEntry,
): Effect.Effect<Scanned<RecentHits>, MissingFile, FileGate> => {
  const { request } = scope;
  return cachedBytes(recentKey({ guildId: request.guildId, segment: segment.name })).pipe(
    Effect.flatMap((read) =>
      required(read).pipe(Effect.map((bytes) => ({ read, file: decodeRecent(bytes) }))),
    ),
    Effect.map(({ read, file }) => ({
      hits: {
        segment: segment.name,
        createdAt: file.createdAt,
        ordinals: ordinalsIn(scope, {
          segment: segment.name,
          set: { count: ONE_SHARD, shardAt: () => Option.some(file.index) },
        }),
      },
      reads: [read],
    })),
  );
};

const scanArchive = (
  scope: Scope,
): Effect.Effect<Scanned<readonly SealedHits[]>, MissingFile, FileGate> =>
  Option.match(Option.fromUndefinedOr(scope.head.archive), {
    onNone: () => Effect.succeed({ hits: [], reads: [] }),
    onSome: (archive) =>
      readShardSet({
        tokens: scope.request.tokens,
        shardCount: archive.shards,
        keyOf: (shard) =>
          archiveKey({ guildId: scope.request.guildId, archive: archive.name, shard }),
      }).pipe(
        Effect.map(({ set, reads }) => ({
          hits: archivedHits({
            head: scope.head,
            archive,
            allowed: scope.allowed,
            views: allViews({ set, tokens: scope.request.tokens }),
          }),
          reads,
        })),
      ),
  });

const allowedOf = (
  head: SearchHead,
  channelIds: readonly string[],
): Option.Option<ReadonlySet<number>> => {
  const wanted = new Set(channelIds);
  const positions = pipe(
    head.channels,
    Array.flatMap((id, position) => Array.filter([position], () => wanted.has(id))),
  );
  return Option.liftPredicate(new Set(positions), (set) => set.size < head.channels.length);
};

const timed = <Value, Failure, Needs>(
  effect: Effect.Effect<Value, Failure, Needs>,
): Effect.Effect<readonly [Value, number], Failure, Needs> =>
  Effect.all([Clock.currentTimeMillis, effect, Clock.currentTimeMillis], { concurrency: 1 }).pipe(
    Effect.map(([started, value, finished]) => [value, finished - started] as const),
  );

const tallyOf = (
  reads: readonly FileRead[],
): Pick<SearchStats, "filesRead" | "filesCached" | "bytesRead"> => ({
  filesRead: reads.length,
  filesCached: pipe(
    reads,
    Array.filter(({ cached }) => cached),
  ).length,
  bytesRead: Number.sumAll(
    pipe(
      reads,
      Array.map(({ bytes }) =>
        Option.match(bytes, { onNone: () => NONE, onSome: (found) => found.byteLength }),
      ),
    ),
  ),
});

/** @hime5 web.shared.guild-message.api.search-messages-server.gathered */
type Gathered = Readonly<{
  recent: Option.Option<RecentHits>;
  sealed: readonly SealedHits[];
  reads: readonly FileRead[];
}>;

const gather = (scope: Scope): Effect.Effect<Gathered, MissingFile, FileGate> => {
  const recent = pipe(
    scope.head.segments,
    Array.filter(({ kind }) => kind === "recent"),
  );
  const pieces = pipe(
    scope.head.segments,
    Array.filter(({ kind, archived }) => kind === "sealed" && !archived),
  );
  return Effect.all(
    {
      recent: Effect.forEach(recent, (segment) => scanRecent(scope, segment), {
        concurrency: "unbounded",
      }),
      pieces: Effect.forEach(pieces, (segment) => scanPiece(scope, segment), {
        concurrency: "unbounded",
      }),
      archive: scanArchive(scope),
    },
    { concurrency: "unbounded" },
  ).pipe(
    Effect.map(({ recent: recentScans, pieces: pieceScans, archive }) => ({
      recent: Array.head(
        pipe(
          recentScans,
          Array.map(({ hits }) => hits),
        ),
      ),
      sealed: [
        ...pipe(
          pieceScans,
          Array.map(({ hits }) => hits),
        ),
        ...archive.hits,
      ],
      reads: pipe(
        [...recentScans, ...pieceScans, archive],
        Array.flatMap(({ reads }) => reads),
      ),
    })),
  );
};

const totalOf = ({ recent, sealed }: Gathered): number =>
  Number.sumAll([
    ...pipe(
      Option.toArray(recent),
      Array.map(({ ordinals }) => ordinals.length),
    ),
    ...pipe(
      sealed,
      Array.map(({ ordinals }) => ordinals.length),
    ),
  ]);

const searchOnce = (request: SearchRequest): Effect.Effect<SearchResult, MissingFile, FileGate> =>
  timed(readHead(request.guildId)).pipe(
    Effect.flatMap(([head, headMs]) =>
      timed(gather({ request, head, allowed: allowedOf(head, request.channelIds) })).pipe(
        Effect.flatMap(([gathered, indexMs]) => {
          const page = orderedHits({ ...gathered, offset: request.offset, limit: request.limit });
          return timed(loadPage({ guildId: request.guildId, page })).pipe(
            Effect.map(([loaded, bodyMs]) => ({
              total: totalOf(gathered),
              entries: loaded.entries,
              stats: {
                segments: head.segments.length,
                ...tallyOf([...gathered.reads, ...loaded.reads]),
                headMs,
                indexMs,
                bodyMs,
              },
            })),
          );
        }),
      ),
    ),
  );

const NO_STATS: SearchStats = {
  segments: NONE,
  filesRead: NONE,
  filesCached: NONE,
  bytesRead: NONE,
  headMs: NONE,
  indexMs: NONE,
  bodyMs: NONE,
};

export const searchMessages = (request: SearchRequest): Effect.Effect<SearchResult> =>
  searchOnce(request).pipe(
    Effect.catchTag("MissingFile", () => searchOnce(request)),
    withFileGate,
    Effect.catchTag("MissingFile", ({ key }) =>
      Effect.logError("Search file is missing").pipe(
        Effect.annotateLogs({ key }),
        Effect.as({ total: NONE, entries: [], stats: NO_STATS }),
      ),
    ),
    Effect.tap(({ total, stats }) =>
      Effect.logInfo("Search finished").pipe(
        Effect.annotateLogs({
          guildId: request.guildId,
          tokens: request.tokens.length,
          total,
          ...stats,
        }),
      ),
    ),
    Effect.withSpan("search.messages", { attributes: { guildId: request.guildId } }),
  );
