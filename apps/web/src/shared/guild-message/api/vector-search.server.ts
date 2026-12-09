import { Array, Effect, Number, Option, Order, pipe, Record } from "effect";

import type { Quantized } from "#/shared/ai";
import { openBytes } from "#/shared/crypto/index.server";
import { cachedBytes, withFileGate } from "#/shared/guild-message/api/search-cache.server";
import type { FileGate } from "#/shared/guild-message/api/search-cache.server";
import { centroidsKey, clusterKey, readHead } from "#/shared/guild-message/api/search-files.server";
import type {
  SearchHead,
  SegmentEntry,
  SegmentVectors,
} from "#/shared/guild-message/api/search-files.server";
import { loadPage } from "#/shared/guild-message/api/search-page.server";
import { nearestRows } from "#/shared/guild-message/lib/nearest";
import type { SealedEntry } from "#/shared/guild-message/lib/search-segment";
import { decodeBlock } from "#/shared/guild-message/lib/vector-block";
import type { VectorBlock } from "#/shared/guild-message/lib/vector-block";

/** @hime5 web.shared.guild-message.api.vector-search-server.probe-share */
const PROBE_SHARE = 0.05;
/** @hime5 web.shared.guild-message.api.vector-search-server.min-probes */
const MIN_PROBES = 1;
/** @hime5 web.shared.guild-message.api.vector-search-server.single-cluster */
const SINGLE_CLUSTER = 1;
/** @hime5 web.shared.guild-message.api.vector-search-server.first-cluster */
const FIRST_CLUSTER = 0;
/** @hime5 web.shared.guild-message.api.vector-search-server.one-file */
const ONE_FILE = 1;

/** @hime5 web.shared.guild-message.api.vector-search-server.similar-request */
export type SimilarRequest = Readonly<{
  guildId: string;
  key: CryptoKey;
  query: Quantized;
  channelIds: readonly string[];
  limit: number;
}>;

/** @hime5 web.shared.guild-message.api.vector-search-server.similar-entry */
export type SimilarEntry = SealedEntry & Readonly<{ score: number }>;

/** @hime5 web.shared.guild-message.api.vector-search-server.similar-result */
export type SimilarResult = Readonly<{
  entries: readonly SimilarEntry[];
  stats: Readonly<{ segments: number; files: number; vectors: number }>;
}>;

/** @hime5 web.shared.guild-message.api.vector-search-server.scored-hit */
type ScoredHit = Readonly<{ segment: string; ordinal: number; score: number }>;

/** @hime5 web.shared.guild-message.api.vector-search-server.vector-segment */
type VectorSegment = Readonly<{ entry: SegmentEntry; vectors: SegmentVectors }>;

/** @hime5 web.shared.guild-message.api.vector-search-server.scanned */
type Scanned = Readonly<{ hits: readonly ScoredHit[]; files: number; vectors: number }>;

const byScore = Order.flip(Order.mapInput(Number.Order, ({ score }: ScoredHit) => score));

const readBlock = (
  request: SimilarRequest,
  key: string,
): Effect.Effect<Option.Option<VectorBlock>, never, FileGate> =>
  cachedBytes(key).pipe(
    Effect.flatMap(({ bytes }) =>
      Option.match(bytes, {
        onNone: () => Effect.succeedNone,
        onSome: (found) =>
          openBytes({ bytes: new Uint8Array(found), key: request.key, context: key }).pipe(
            Effect.flatMap(decodeBlock),
            Effect.asSome,
          ),
      }),
    ),
  );

/** @hime5 web.shared.guild-message.api.vector-search-server.scan */
type Scan = Readonly<{
  request: SimilarRequest;
  segment: string;
  keep: (entry: Readonly<{ ordinal: number; channelId: string }>) => boolean;
}>;

const scoreBlock = ({ request, segment, keep }: Scan, block: VectorBlock): readonly ScoredHit[] =>
  pipe(
    nearestRows({
      query: request.query,
      block,
      keep: (row) =>
        keep({
          ordinal: block.ordinals[row] ?? FIRST_CLUSTER,
          channelId: block.channelIds[row] ?? "",
        }),
      limit: request.limit,
    }),
    Array.map(({ row, score }) => ({
      segment,
      ordinal: block.ordinals[row] ?? FIRST_CLUSTER,
      score,
    })),
  );

/** @hime5 web.shared.guild-message.api.vector-search-server.probe */
type Probe = Readonly<{ segment: VectorSegment; cluster: number }>;

const scanProbe = (
  request: SimilarRequest,
  head: SearchHead,
  { segment, cluster }: Probe,
): Effect.Effect<Scanned, never, FileGate> => {
  const invalid = new Set(Option.getOrElse(Record.get(head.invalid, segment.entry.name), () => []));
  const allowed = new Set(request.channelIds);
  const scan: Scan = {
    request,
    segment: segment.entry.name,
    keep: ({ ordinal, channelId }) => allowed.has(channelId) && !invalid.has(ordinal),
  };
  return readBlock(
    request,
    clusterKey({
      guildId: request.guildId,
      segment: segment.entry.name,
      through: segment.vectors.through,
      cluster,
    }),
  ).pipe(
    Effect.map((block) => {
      const found = Option.toArray(block);
      return {
        hits: pipe(
          found,
          Array.flatMap((opened) => scoreBlock(scan, opened)),
        ),
        files: ONE_FILE,
        vectors: Number.sumAll(
          pipe(
            found,
            Array.map(({ ordinals }) => ordinals.length),
          ),
        ),
      };
    }),
  );
};

const vectorSegments = (head: SearchHead): readonly VectorSegment[] =>
  pipe(
    head.segments,
    Array.flatMap((entry) =>
      Option.toArray(
        Option.map(Option.fromUndefinedOr(entry.vectors), (vectors) => ({ entry, vectors })),
      ),
    ),
  );

const probeCount = (clusters: number): number =>
  Math.max(MIN_PROBES, Math.ceil(clusters * PROBE_SHARE));

const nearestProbes = (
  request: SimilarRequest,
  clustered: readonly VectorSegment[],
  block: VectorBlock,
): readonly Probe[] => {
  const byName = new Map(
    pipe(
      clustered,
      Array.map((segment) => [segment.entry.name, segment]),
    ),
  );
  const totalClusters = Number.sumAll(
    pipe(
      clustered,
      Array.map(({ vectors }) => vectors.clusters),
    ),
  );
  const segmentAt = (row: number): Option.Option<VectorSegment> =>
    Option.fromUndefinedOr(byName.get(block.channelIds[row] ?? ""));
  return pipe(
    nearestRows({
      query: request.query,
      block,
      keep: (row) => Option.isSome(segmentAt(row)),
      limit: probeCount(totalClusters),
    }),
    Array.flatMap(({ row }) =>
      Option.toArray(
        Option.map(segmentAt(row), (segment) => ({
          segment,
          cluster: block.ordinals[row] ?? FIRST_CLUSTER,
        })),
      ),
    ),
  );
};

const clusteredProbes = (
  request: SimilarRequest,
  head: SearchHead,
  clustered: readonly VectorSegment[],
): Effect.Effect<readonly Probe[], never, FileGate> =>
  Option.match(Option.fromUndefinedOr(head.centroids), {
    onNone: () => Effect.succeed([]),
    onSome: (stamp) =>
      readBlock(request, centroidsKey({ guildId: request.guildId, stamp })).pipe(
        Effect.map(
          Option.match({
            onNone: () => [],
            onSome: (block) => nearestProbes(request, clustered, block),
          }),
        ),
      ),
  });

const probesOf = (
  request: SimilarRequest,
  head: SearchHead,
  segments: readonly VectorSegment[],
): Effect.Effect<readonly Probe[], never, FileGate> => {
  const isClustered = ({ vectors }: VectorSegment): boolean => vectors.clusters > SINGLE_CLUSTER;
  const flat = pipe(
    segments,
    Array.filter((segment) => !isClustered(segment)),
  );
  const clustered = pipe(
    segments,
    Array.filter((segment) => isClustered(segment)),
  );
  return clusteredProbes(request, head, clustered).pipe(
    Effect.map((probes) => [
      ...pipe(
        flat,
        Array.map((segment) => ({ segment, cluster: FIRST_CLUSTER })),
      ),
      ...probes,
    ]),
  );
};

const statsOf = (scans: readonly Scanned[], segments: number): SimilarResult["stats"] => ({
  segments,
  files: pipe(
    scans,
    Array.map(({ files }) => files),
    Number.sumAll,
  ),
  vectors: pipe(
    scans,
    Array.map(({ vectors }) => vectors),
    Number.sumAll,
  ),
});

export const searchSimilar = (request: SimilarRequest): Effect.Effect<SimilarResult> =>
  readHead(request.guildId).pipe(
    Effect.flatMap((head) => {
      const segments = vectorSegments(head);
      return probesOf(request, head, segments).pipe(
        Effect.flatMap((probes) =>
          Effect.forEach(probes, (probe) => scanProbe(request, head, probe), {
            concurrency: "unbounded",
          }),
        ),
        Effect.map((scans) => ({ scans, segments: segments.length })),
      );
    }),
    Effect.flatMap(({ scans, segments }) => {
      const top = pipe(
        scans,
        Array.flatMap(({ hits }) => hits),
        (rows) => Array.sort(rows, byScore),
        Array.take(request.limit),
      );
      const stats = statsOf(scans, segments);
      return loadPage({ guildId: request.guildId, page: top }).pipe(
        Effect.map(({ entries }) => ({
          entries: Array.zipWith(entries, top, (entry, { score }) => ({ ...entry, score })),
          stats,
        })),
      );
    }),
    withFileGate,
    Effect.catchTag("MissingFile", () =>
      Effect.succeed({
        entries: [],
        stats: { segments: FIRST_CLUSTER, files: FIRST_CLUSTER, vectors: FIRST_CLUSTER },
      }),
    ),
    Effect.tap(({ entries, stats }) =>
      Effect.logInfo("Similar search finished").pipe(
        Effect.annotateLogs({ guildId: request.guildId, found: entries.length, ...stats }),
      ),
    ),
    Effect.withSpan("search.similar", { attributes: { guildId: request.guildId } }),
  );
