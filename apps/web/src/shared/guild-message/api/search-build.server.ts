import type { DrizzleSqliteDODatabase } from "drizzle-orm/durable-sqlite";
import { Array, Effect, Option, pipe } from "effect";

import { searchChannels } from "#/shared/guild-message/api/search-channels.server";
import { chunkKey, recentKey, shardKey } from "#/shared/guild-message/api/search-files.server";
import type { StoredFile } from "#/shared/guild-message/api/search-files.server";
import { searchLedger } from "#/shared/guild-message/api/search-ledger.server";
import type { Range, Segment } from "#/shared/guild-message/api/search-ledger.server";
import type { PieceRow, PieceSpec } from "#/shared/guild-message/api/search-plan.server";
import type { Flush } from "#/shared/guild-message/api/search-recent.server";
import { searchRows } from "#/shared/guild-message/api/search-rows.server";
import {
  buildIndex,
  CHUNK_SIZE,
  encodeChunk,
  encodeRecent,
} from "#/shared/guild-message/lib/search-segment";
import type { IndexRow } from "#/shared/guild-message/lib/search-segment";
import { searchSegment } from "#/shared/guild-message/model/search-segment.schema";

/** @hime5 web.shared.guild-message.api.search-build-server.no-channel */
const NO_CHANNEL = 0;

/** @hime5 web.shared.guild-message.api.search-build-server.publisher */
export type Publisher = Readonly<{
  db: DrizzleSqliteDODatabase;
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
  db: DrizzleSqliteDODatabase,
  rows: readonly PieceRow[],
): readonly IndexRow[] => {
  const positions = searchChannels(db).positions(
    pipe(
      rows,
      Array.map(({ channelId }) => channelId),
    ),
  );
  return pipe(
    rows,
    Array.map(({ channelId, createdAt, tokens }) => ({
      channel: positions.get(channelId) ?? NO_CHANNEL,
      createdAt,
      tokens,
    })),
  );
};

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
}: PieceBuild): Effect.Effect<BuiltPiece> => {
  const name = pieceName(publisher, kind, range);
  const ids = pipe(
    rows,
    Array.map(({ id }) => id),
  );
  const index = indexFiles(kind, indexRowsOf(publisher.db, rows));
  return Effect.forEach(
    Array.chunksOf(ids, CHUNK_SIZE),
    (chunk) => encodeChunk(searchRows(publisher.db).entries(chunk)),
    { concurrency: 1 },
  ).pipe(
    Effect.map((chunks) => ({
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

export const recordPieces = ({ publisher: { db, now }, kind, pieces, built }: Recorded): void => {
  for (const { entry, ids, range } of pieces) {
    db.insert(searchSegment)
      .values({
        name: entry.name,
        kind,
        fromCreatedAt: range.from,
        toCreatedAt: Option.getOrNull(range.to),
        builtThrough: built,
        builtAt: now,
        count: entry.count,
        shards: entry.shards,
        ids: [...ids],
      })
      .run();
    searchLedger(db).invalidate(
      pipe(
        searchRows(db).changedSince(ids, built),
        Array.map((ordinal) => ({ segment: entry.name, ordinal })),
      ),
      now,
    );
  }
};
