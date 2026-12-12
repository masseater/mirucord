import { Array, Effect, Option, pipe } from "effect";

import { guildQuery } from "./guild-database.server.ts";
import type { GuildDatabase } from "./guild-database.server.ts";
import { searchChannels } from "./search-channels.server.ts";
import { chunkKey, recentKey, shardKey } from "./search-files.server.ts";
import type { StoredFile } from "./search-files.server.ts";
import { searchLedger } from "./search-ledger.server.ts";
import type { Range, Segment } from "./search-ledger.server.ts";
import type { PieceRow, PieceSpec } from "./search-plan.server.ts";
import type { Flush } from "./search-recent.server.ts";
import { searchRows } from "./search-rows.server.ts";
import { searchSegment } from "./search-segment.schema.ts";
import { buildIndex, CHUNK_SIZE, encodeChunk, encodeRecent } from "./search-segment.ts";
import type { IndexRow } from "./search-segment.ts";

/** @hime5 web.shared.guild-message.api.search-build-server.no-channel */
const NO_CHANNEL = 0;

/** @hime5 web.shared.guild-message.api.search-build-server.publisher */
export type Publisher = Readonly<{
  bucket: Readonly<R2Bucket>;
  guildId: string;
  now: number;
  flush: Flush;
}>;

/** @hime5 web.shared.guild-message.api.search-build-server.built-piece */
export type BuiltPiece = Readonly<{
  entry: Readonly<{ name: string; count: number; shards: number }>;
  ids: readonly string[];
  range: Range;
  files: readonly StoredFile[];
}>;

const pieceName = ({ now }: Publisher, kind: Segment["kind"], range: Range): string =>
  `${kind}-${range.from}-${now}`;

/** @hime5 web.shared.guild-message.api.search-build-server.built-files */
type BuiltFiles = Readonly<{
  index: readonly Readonly<ArrayBuffer>[];
  chunks: readonly string[];
}>;

const filesOf = (
  publisher: Publisher,
  { name, kind }: Readonly<{ name: string; kind: Segment["kind"] }>,
  built: BuiltFiles,
): readonly StoredFile[] => {
  const segment = { guildId: publisher.guildId, segment: name };
  const keyOf: Record<Segment["kind"], (shard: number) => string> = {
    recent: () => recentKey(segment),
    sealed: (shard) => shardKey({ ...segment, shard }),
  };
  const index = pipe(
    built.index,
    Array.map((body, shard) => ({ key: keyOf[kind](shard), body })),
  );
  return [
    ...index,
    ...pipe(
      built.chunks,
      Array.map((body, chunk) => ({ key: chunkKey({ ...segment, chunk }), body })),
    ),
  ];
};

const indexRowsOf = (
  rows: readonly PieceRow[],
): Effect.Effect<readonly IndexRow[], never, GuildDatabase> =>
  searchChannels
    .positions(
      pipe(
        rows,
        Array.map(({ channelId }) => channelId),
      ),
    )
    .pipe(
      Effect.map((positions) =>
        pipe(
          rows,
          Array.map(({ channelId, createdAt, tokens }) => ({
            channel: positions.get(channelId) ?? NO_CHANNEL,
            createdAt,
            tokens,
          })),
        ),
      ),
    );

const indexFiles = (
  kind: Segment["kind"],
  rows: readonly IndexRow[],
): readonly Readonly<ArrayBuffer>[] => {
  if (kind === "recent") {
    return [encodeRecent(rows)];
  }
  return buildIndex(rows).shards;
};

/** @hime5 web.shared.guild-message.api.search-build-server.piece-build */
export type PieceBuild = Readonly<{
  publisher: Publisher;
  kind: Segment["kind"];
  piece: PieceSpec;
}>;

export const buildPiece = ({
  publisher,
  kind,
  piece: { range, rows },
}: PieceBuild): Effect.Effect<BuiltPiece, never, GuildDatabase> => {
  const name = pieceName(publisher, kind, range);
  const ids = pipe(
    rows,
    Array.map(({ id }) => id),
  );
  const chunked = Effect.forEach(
    Array.chunksOf(ids, CHUNK_SIZE),
    (chunk) => searchRows.entries(chunk).pipe(Effect.flatMap(encodeChunk)),
    { concurrency: 1 },
  );
  return Effect.all(
    {
      index: indexRowsOf(rows).pipe(Effect.map((indexRows) => indexFiles(kind, indexRows))),
      chunks: chunked,
    },
    { concurrency: 1 },
  ).pipe(
    Effect.map(({ index, chunks }) => ({
      entry: { name, count: rows.length, shards: index.length },
      ids,
      range,
      files: filesOf(publisher, { name, kind }, { index, chunks }),
    })),
  );
};

/** @hime5 web.shared.guild-message.api.search-build-server.recorded */
export type Recorded = Readonly<{
  publisher: Publisher;
  kind: Segment["kind"];
  pieces: readonly BuiltPiece[];
  built: number;
}>;

export const recordPieces = ({
  publisher: { now },
  kind,
  pieces,
  built,
}: Recorded): Effect.Effect<void, never, GuildDatabase> =>
  Effect.forEach(
    pieces,
    ({ entry, ids, range }) =>
      guildQuery((db) =>
        db.insert(searchSegment).values({
          name: entry.name,
          kind,
          fromCreatedAt: range.from,
          toCreatedAt: Option.getOrNull(range.to),
          builtThrough: built,
          builtAt: now,
          count: entry.count,
          shards: entry.shards,
          ids: [...ids],
        }),
      ).pipe(
        Effect.andThen(searchRows.changedSince(ids, built)),
        Effect.flatMap((changed) =>
          searchLedger.invalidate(
            pipe(
              changed,
              Array.map((ordinal) => ({ segment: entry.name, ordinal })),
            ),
            now,
          ),
        ),
      ),
    { concurrency: 1, discard: true },
  );
