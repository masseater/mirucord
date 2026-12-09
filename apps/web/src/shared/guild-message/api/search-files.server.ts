import { env } from "cloudflare:workers";
import { Array, Effect, Option, pipe, Schema } from "effect";

import { chunkCountOf } from "#/shared/guild-message/lib/search-segment";

/** @hime5 web.shared.guild-message.api.search-files-server.write-concurrency */
const WRITE_CONCURRENCY = 16;
/** @hime5 web.shared.guild-message.api.search-files-server.delete-batch */
const DELETE_BATCH = 1000;

/** @hime5 web.shared.guild-message.api.search-files-server.segment-vectors-schema */
const SegmentVectorsSchema = Schema.Struct({ through: Schema.Int, clusters: Schema.Int });

/** @hime5 web.shared.guild-message.api.search-files-server.segment-entry-schema */
const SegmentEntrySchema = Schema.Struct({
  name: Schema.String,
  kind: Schema.Literals(["sealed", "recent"]),
  from: Schema.Finite,
  archived: Schema.Boolean,
  count: Schema.Int,
  shards: Schema.Int,
  vectors: Schema.optionalKey(SegmentVectorsSchema),
});

/** @hime5 web.shared.guild-message.api.search-files-server.archive-entry-schema */
const ArchiveEntrySchema = Schema.Struct({
  name: Schema.String,
  shards: Schema.Int,
  pieces: Schema.Array(Schema.Struct({ name: Schema.String, offset: Schema.Int })),
});

export type ArchiveEntry = typeof ArchiveEntrySchema.Type;

export type SegmentVectors = typeof SegmentVectorsSchema.Type;

export type SegmentEntry = typeof SegmentEntrySchema.Type;

/** @hime5 web.shared.guild-message.api.search-files-server.search-head-schema */
const SearchHeadSchema = Schema.Struct({
  segments: Schema.Array(SegmentEntrySchema),
  channels: Schema.Array(Schema.String),
  archive: Schema.optionalKey(ArchiveEntrySchema),
  invalid: Schema.Record(Schema.String, Schema.Array(Schema.Int)),
  centroids: Schema.optionalKey(Schema.Int),
});

export type SearchHead = typeof SearchHeadSchema.Type;

/** @hime5 web.shared.guild-message.api.search-files-server.search-head-json */
const SearchHeadJson = Schema.fromJsonString(SearchHeadSchema);
const decodeHead = Schema.decodeEffect(SearchHeadJson);
const encodeHead = Schema.encodeEffect(SearchHeadJson);

/** @hime5 web.shared.guild-message.api.search-files-server.segment-file */
export type SegmentFile = Readonly<{ guildId: string; segment: string }>;

const headKey = (guildId: string): string => `${guildId}/head`;
const inSegment = ({ guildId, segment }: SegmentFile, name: string): string =>
  `${guildId}/${segment}/${name}`;

export const recentKey = (file: SegmentFile): string => inSegment(file, "x");

export const shardKey = ({ shard, ...file }: SegmentFile & Readonly<{ shard: number }>): string =>
  inSegment(file, `i${shard}`);

export const archiveKey = ({
  guildId,
  archive,
  shard,
}: Readonly<{ guildId: string; archive: string; shard: number }>): string =>
  inSegment({ guildId, segment: archive }, `a${shard}`);

export const chunkKey = ({ chunk, ...file }: SegmentFile & Readonly<{ chunk: number }>): string =>
  inSegment(file, `b${chunk}`);

export const vectorFileKey = ({
  file,
  ...segment
}: SegmentFile & Readonly<{ file: string }>): string => inSegment(segment, file);

export const centroidsKey = ({
  guildId,
  stamp,
}: Readonly<{ guildId: string; stamp: number }>): string => `${guildId}/vc${stamp}`;

export const clusterKey = ({
  guildId,
  segment,
  through,
  cluster,
}: SegmentFile & Readonly<{ through: number; cluster: number }>): string =>
  vectorFileKey({ guildId, segment, file: `v${through}-${cluster}` });

const keysOfVectors = (
  guildId: string,
  segment: string,
  { through, clusters }: SegmentVectors,
): readonly string[] =>
  Array.makeBy(clusters, (cluster) => clusterKey({ guildId, segment, through, cluster }));

export const vectorsOfRow = ({
  vectorThrough,
  vectorClusters,
}: Readonly<{
  name: string;
  vectorThrough: number | null;
  vectorClusters: number | null;
}>): Option.Option<SegmentVectors> =>
  Option.all({
    through: Option.fromNullOr(vectorThrough),
    clusters: Option.fromNullOr(vectorClusters),
  });

export const vectorKeys = ({
  guildId,
  row,
}: Readonly<{
  guildId: string;
  row: Readonly<{
    name: string;
    vectorThrough: number | null;
    vectorClusters: number | null;
  }>;
}>): readonly string[] =>
  Option.match(vectorsOfRow(row), {
    onNone: () => [],
    onSome: (vectors) => keysOfVectors(guildId, row.name, vectors),
  });

const indexKeys = (
  guildId: string,
  { name, kind, shards }: Pick<SegmentEntry, "name" | "kind" | "shards">,
): readonly string[] => {
  if (kind === "recent") {
    return [recentKey({ guildId, segment: name })];
  }
  return Array.makeBy(shards, (shard) => shardKey({ guildId, segment: name, shard }));
};

const segmentKeys = (guildId: string, entry: SegmentEntry): readonly string[] => [
  ...Option.match(Option.fromUndefinedOr(entry.vectors), {
    onNone: () => [],
    onSome: (found) => keysOfVectors(guildId, entry.name, found),
  }),
  ...indexKeys(guildId, entry),
  ...Array.makeBy(chunkCountOf(entry.count), (chunk) =>
    chunkKey({ guildId, segment: entry.name, chunk }),
  ),
];

const EMPTY_HEAD: SearchHead = { segments: [], channels: [], invalid: {} };

export const readHead = (guildId: string): Effect.Effect<SearchHead> =>
  Effect.promise(() => env.SEARCH.get(headKey(guildId))).pipe(
    Effect.map(Option.fromNullOr),
    Effect.flatMap(
      Option.match({
        onNone: () => Effect.succeed(EMPTY_HEAD),
        onSome: (object) =>
          Effect.promise(() => object.text()).pipe(Effect.flatMap(decodeHead), Effect.orDie),
      }),
    ),
    Effect.withSpan("search.readHead"),
  );

/** @hime5 web.shared.guild-message.api.search-files-server.bucketed */
export type Bucketed = Readonly<{ bucket: Readonly<R2Bucket>; guildId: string }>;

export const writeHead = ({
  bucket,
  guildId,
  head,
}: Bucketed & Readonly<{ head: SearchHead }>): Effect.Effect<void> =>
  encodeHead(head).pipe(
    Effect.orDie,
    Effect.flatMap((json) => Effect.promise(() => bucket.put(headKey(guildId), json))),
    Effect.asVoid,
  );

/** @hime5 web.shared.guild-message.api.search-files-server.stored-file */
export type StoredFile = Readonly<{ key: string; body: Readonly<ArrayBuffer> | string }>;

export const writeFiles = ({
  bucket,
  files,
}: Readonly<{ bucket: Readonly<R2Bucket>; files: readonly StoredFile[] }>): Effect.Effect<void> =>
  Effect.forEach(files, ({ key, body }) => Effect.promise(() => bucket.put(key, body)), {
    concurrency: WRITE_CONCURRENCY,
    discard: true,
  }).pipe(Effect.withSpan("search.writeFiles", { attributes: { files: files.length } }));

export const deleteKeys = ({
  bucket,
  keys,
}: Readonly<{ bucket: Readonly<R2Bucket>; keys: readonly string[] }>): Effect.Effect<void> =>
  Effect.forEach(
    Array.chunksOf(keys, DELETE_BATCH),
    (batch) => Effect.promise(() => bucket.delete([...batch])),
    { concurrency: 1, discard: true },
  );

const sweepFrom = (
  { bucket, guildId }: Bucketed,
  cursor: Option.Option<string>,
): Effect.Effect<void> =>
  Effect.promise(() =>
    bucket.list({
      prefix: `${guildId}/`,
      ...Option.match(cursor, { onNone: () => ({}), onSome: (from) => ({ cursor: from }) }),
    }),
  ).pipe(
    Effect.tap((listed) =>
      deleteKeys({
        bucket,
        keys: pipe(
          listed.objects,
          Array.map(({ key }) => key),
        ),
      }),
    ),
    Effect.flatMap((listed) =>
      Option.match(
        Option.liftPredicate(listed, (page) => page.truncated),
        {
          onNone: () => Effect.void,
          onSome: (page) => sweepFrom({ bucket, guildId }, Option.some(page.cursor)),
        },
      ),
    ),
  );

export const deletePrefix = (target: Bucketed): Effect.Effect<void> =>
  sweepFrom(target, Option.none());

export const deleteSegments = ({
  bucket,
  guildId,
  segments,
}: Bucketed & Readonly<{ segments: readonly SegmentEntry[] }>): Effect.Effect<void> =>
  deleteKeys({
    bucket,
    keys: pipe(
      segments,
      Array.flatMap((segment) => segmentKeys(guildId, segment)),
    ),
  });
