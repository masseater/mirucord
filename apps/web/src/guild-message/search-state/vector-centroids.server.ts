import { eq } from "drizzle-orm";
import { Array, Effect, Option, pipe } from "effect";

import { openBytes, sealBytes } from "#/crypto/index.server";
import { guildQuery } from "#/guild-message/guild-database.server.ts";
import type { InGuild } from "#/guild-message/guild-database.server.ts";
import { vectorCentroid } from "#/guild-message/guild-message.schema.ts";
import { centroidsKey, deleteKeys, writeFiles } from "#/guild-message/search-files/index.server.ts";

import type { Keys } from "./guild-keys.ts";
import { searchLedger } from "./search-ledger.server.ts";
import type { Segment } from "./search-ledger.server.ts";
import { blockOf, decodeBlock, encodeBlock, entriesOf } from "./vector-block.ts";
import type { VectorEntry } from "./vector-block.ts";
import { vectorCentroidFile } from "./vector-centroid-file.schema.ts";

/** @hime5 web.shared.guild-message.api.vector-centroids-server.file-row */
const FILE_ROW = 1;
/** @hime5 web.shared.guild-message.api.vector-centroids-server.single-cluster */
const SINGLE_CLUSTER = 1;
/** @hime5 web.shared.guild-message.api.vector-centroids-server.next-stamp */
const NEXT_STAMP = 1;
/** @hime5 web.shared.guild-message.api.vector-centroids-server.no-stamp */
const NO_STAMP = 0;

/** @hime5 web.shared.guild-message.api.vector-centroids-server.centroid-target */
export type CentroidTarget = Readonly<{
  keys: Keys;
  bucket: Readonly<R2Bucket>;
}>;

/** @hime5 web.shared.guild-message.api.vector-centroids-server.saved-centroids */
export type SavedCentroids = CentroidTarget &
  Readonly<{
    segment: Segment;
    through: number;
    centroids: Option.Option<readonly VectorEntry[]>;
  }>;

type CentroidRow = typeof vectorCentroid.$inferSelect;

const centroidContext = ({ guildId }: Keys, segment: string): string =>
  `${guildId}/${segment}/centroids`;

const forgetCentroids = (segment: string): InGuild<void> =>
  guildQuery((db) => db.delete(vectorCentroid).where(eq(vectorCentroid.segment, segment)));

const insertCentroids = ({ segment, through, sealed }: CentroidRow): InGuild<void> =>
  guildQuery((db) =>
    db
      .insert(vectorCentroid)
      .values({ segment, through, sealed })
      .onConflictDoUpdate({ target: vectorCentroid.segment, set: { through, sealed } }),
  );

const storeCentroids =
  ({ keys, segment, through }: SavedCentroids) =>
  (entries: readonly VectorEntry[]): InGuild<void> =>
    encodeBlock(blockOf(entries)).pipe(
      Effect.flatMap((bytes) =>
        sealBytes({ bytes, key: keys.key, context: centroidContext(keys, segment.name) }),
      ),
      Effect.flatMap((sealed) => insertCentroids({ segment: segment.name, through, sealed })),
    );

const keepCentroids = (saved: SavedCentroids): InGuild<void> =>
  Option.match(saved.centroids, {
    onNone: () => forgetCentroids(saved.segment.name),
    onSome: storeCentroids(saved),
  });

export const centroidStamp: InGuild<Option.Option<number>> = guildQuery((db) =>
  db.select().from(vectorCentroidFile).where(eq(vectorCentroidFile.id, FILE_ROW)).get(),
).pipe(Effect.map((row) => Option.map(Option.fromUndefinedOr(row), ({ stamp }) => stamp)));

const clusteredThrough = (segment: Segment): Option.Option<number> =>
  Option.filter(
    Option.fromNullOr(segment.vectorThrough),
    () => (segment.vectorClusters ?? SINGLE_CLUSTER) > SINGLE_CLUSTER,
  );

const liveThrough: InGuild<ReadonlyMap<string, number>> = searchLedger.segments.pipe(
  Effect.map(
    (segments) =>
      new Map(
        pipe(
          segments,
          Array.flatMap((segment) =>
            clusteredThrough(segment).pipe(
              Option.map((through) => [segment.name, through] as const),
              Option.toArray,
            ),
          ),
        ),
      ),
  ),
);

const openCentroids =
  (keys: Keys) =>
  ({ segment, sealed }: CentroidRow): Effect.Effect<readonly VectorEntry[]> =>
    openBytes({ bytes: sealed, key: keys.key, context: centroidContext(keys, segment) }).pipe(
      Effect.flatMap(decodeBlock),
      Effect.map((block) =>
        pipe(
          entriesOf(block),
          Array.map(({ ordinal, vector }) => ({ ordinal, channelId: segment, vector })),
        ),
      ),
    );

const mergedEntries = ({ keys }: CentroidTarget): InGuild<readonly VectorEntry[]> =>
  Effect.all(
    {
      live: liveThrough,
      rows: guildQuery((db) => db.select().from(vectorCentroid)),
    },
    { concurrency: 1 },
  ).pipe(
    Effect.flatMap(({ live, rows }) => {
      const isLive = ({ segment, through }: CentroidRow): boolean => live.get(segment) === through;
      const stale = pipe(
        rows,
        Array.filter((row) => !isLive(row)),
      );
      const kept = pipe(rows, Array.filter(isLive));
      return Effect.forEach(stale, ({ segment }) => forgetCentroids(segment), {
        concurrency: 1,
        discard: true,
      }).pipe(
        Effect.andThen(Effect.forEach(kept, (row) => openCentroids(keys)(row), { concurrency: 1 })),
        Effect.map((lists) => Array.flatten(lists)),
      );
    }),
  );

const fileKeys = ({ keys }: CentroidTarget, stamp: Option.Option<number>): readonly string[] =>
  stamp.pipe(
    Option.map((last) => centroidsKey({ guildId: keys.guildId, stamp: last })),
    Option.toArray,
  );

const recordStamp = (stamp: number): InGuild<void> =>
  guildQuery((db) =>
    db
      .insert(vectorCentroidFile)
      .values({ id: FILE_ROW, stamp })
      .onConflictDoUpdate({ target: vectorCentroidFile.id, set: { stamp } }),
  );

const writeMerged = Effect.fnUntraced(function* writeMerged(
  target: CentroidTarget,
  entries: readonly VectorEntry[],
) {
  const previous = yield* centroidStamp;
  const stamp = Option.getOrElse(previous, () => NO_STAMP) + NEXT_STAMP;
  const key = centroidsKey({ guildId: target.keys.guildId, stamp });
  const bytes = yield* encodeBlock(blockOf(entries));
  const sealed = yield* sealBytes({ bytes, key: target.keys.key, context: key });
  yield* writeFiles({
    bucket: target.bucket,
    files: [{ key, body: Uint8Array.from(sealed).buffer }],
  });
  yield* recordStamp(stamp);
  yield* deleteKeys({ bucket: target.bucket, keys: fileKeys(target, previous) });
});

const dropMerged = (target: CentroidTarget): InGuild<void> =>
  centroidStamp.pipe(
    Effect.flatMap((stamp) => deleteKeys({ bucket: target.bucket, keys: fileKeys(target, stamp) })),
    Effect.andThen(
      guildQuery((db) => db.delete(vectorCentroidFile).where(eq(vectorCentroidFile.id, FILE_ROW))),
    ),
  );

const publishCentroids = Effect.fn(function* publishCentroids(target: CentroidTarget) {
  const entries = yield* mergedEntries(target);
  yield* Effect.annotateCurrentSpan({ centroids: entries.length });
  if (Array.isReadonlyArrayNonEmpty(entries)) {
    yield* writeMerged(target, entries);
    return;
  }
  yield* dropMerged(target);
});

export const saveCentroids = Effect.fnUntraced(function* saveCentroids(saved: SavedCentroids) {
  yield* keepCentroids(saved);
  if (saved.segment.kind !== "recent") {
    yield* publishCentroids(saved);
  }
});
