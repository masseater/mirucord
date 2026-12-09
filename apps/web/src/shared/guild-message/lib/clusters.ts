import { Array, Option, pipe, Record } from "effect";
import { kmeans } from "ml-kmeans";

import { dequantize, quantize } from "#/shared/ai";
import type { Quantized } from "#/shared/ai";
import { nearestRows } from "#/shared/guild-message/lib/nearest";
import { blockOf } from "#/shared/guild-message/lib/vector-block";
import type { VectorBlock, VectorEntry } from "#/shared/guild-message/lib/vector-block";

/** @hime5 web.shared.guild-message.lib.clusters.max-iterations */
const MAX_ITERATIONS = 20;
/** @hime5 web.shared.guild-message.lib.clusters.seed */
const SEED = 1;
/** @hime5 web.shared.guild-message.lib.clusters.min-clusters */
const MIN_CLUSTERS = 1;
/** @hime5 web.shared.guild-message.lib.clusters.max-clusters */
const MAX_CLUSTERS = 256;
/** @hime5 web.shared.guild-message.lib.clusters.flat-limit */
const FLAT_LIMIT = 4096;
/** @hime5 web.shared.guild-message.lib.clusters.sample-size */
const SAMPLE_SIZE = 1024;
/** @hime5 web.shared.guild-message.lib.clusters.first */
const FIRST = 0;
/** @hime5 web.shared.guild-message.lib.clusters.nearest */
const NEAREST = 1;

const clusterCountFor = (vectors: number): number => {
  const rootCount = Math.round(Math.sqrt(vectors));
  return Math.min(MAX_CLUSTERS, Math.max(MIN_CLUSTERS, rootCount));
};

const trainCentroids = ({
  sample,
  clusters,
}: Readonly<{ sample: readonly Quantized[]; clusters: number }>): readonly Quantized[] => {
  const points = pipe(
    sample,
    Array.map((vector) => [...dequantize(vector)]),
  );
  const { centroids } = kmeans(points, Math.min(clusters, sample.length), {
    initialization: "kmeans++",
    seed: SEED,
    maxIterations: MAX_ITERATIONS,
  });
  return pipe(
    centroids,
    Array.map((centroid) => quantize(centroid)),
  );
};

const centroidBlockOf = (centroids: readonly Quantized[]): VectorBlock =>
  blockOf(
    pipe(
      centroids,
      Array.map((vector, ordinal) => ({ ordinal, channelId: "", vector })),
    ),
  );

const nearestCentroids = ({
  vector,
  centroids,
  count,
}: Readonly<{ vector: Quantized; centroids: VectorBlock; count: number }>): readonly number[] =>
  pipe(
    nearestRows({ query: vector, block: centroids, keep: () => true, limit: count }),
    Array.map(({ row }) => row),
  );

/** @hime5 web.shared.guild-message.lib.clusters.grouped */
export type Grouped = Readonly<{
  centroids: Option.Option<readonly VectorEntry[]>;
  clusters: readonly (readonly VectorEntry[])[];
}>;

const sampleOf = (entries: readonly VectorEntry[]): readonly Quantized[] => {
  const stride = Math.max(NEAREST, Math.floor(entries.length / SAMPLE_SIZE));
  return pipe(
    pipe(
      entries,
      Array.filter((_entry, index) => index % stride === FIRST),
    ).slice(FIRST, SAMPLE_SIZE),
    Array.map(({ vector }) => vector),
  );
};

export const groupEntries = ({
  flat,
  entries,
}: Readonly<{ flat: boolean; entries: readonly VectorEntry[] }>): Grouped => {
  if (flat || entries.length <= FLAT_LIMIT) {
    return { centroids: Option.none(), clusters: [entries] };
  }
  const centroids = trainCentroids({
    sample: sampleOf(entries),
    clusters: clusterCountFor(entries.length),
  });
  const block = centroidBlockOf(centroids);
  const byCluster = Array.groupBy(entries, ({ vector }) =>
    String(
      Array.head(nearestCentroids({ vector, centroids: block, count: NEAREST })).pipe(
        Option.getOrElse(() => FIRST),
      ),
    ),
  );
  return {
    centroids: Option.some(
      pipe(
        centroids,
        Array.map((vector, ordinal) => ({ ordinal, channelId: "", vector })),
      ),
    ),
    clusters: pipe(
      centroids,
      Array.map((_centroid, cluster): readonly VectorEntry[] =>
        Option.getOrElse(Record.get(byCluster, String(cluster)), () => []),
      ),
    ),
  };
};
